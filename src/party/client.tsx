import usePartySocket from "partysocket/react";
import {
  VIEW_ONLY_REJECTION,
  type AuthRequest,
  type Broadcast,
  type ReloadSourcesMessage,
  type RoomAccess,
} from "./types";
import { AUTH_FLAG_PARAM } from "./admin-key";
import { setRoomAccess } from "./access";
import { useAppDispatch } from "../state/store";
import { receivePartyState } from "../state/central";
import { startAppListening } from "../state/listener-middleware";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { Button, Card, Loader, Stack } from "@mantine/core";
import { IconActivityHeartbeat, IconWifiOff } from "@tabler/icons-react";
import { EmptyState } from "../common-components/empty-state";
import { DelayRender } from "../utils/delay-render";
import { applyMigrations } from "../state/migrations";
import { PARTY_HOST } from "./host";
import { notify, type Intent } from "../notify";
import { useIntl } from "../hooks/useIntl";
import { useInObs } from "../theme-toggle";
import { isSourcePage } from "../obs-sources/is-source-page";
import { ReloadSourcesProvider } from "./reload-sources";
import {
  setBlockedActionHandler,
  setPartyConnectionHealthy,
} from "./connection-status";
import { SyncManager } from "./sync-manager";
import { logDiagnostic, setPendingActionsProvider } from "./diagnostics";
import { isReuseRejection } from "../state/reuse-invariant";
import {
  diagnosticsDialogOpen,
  openDiagnosticsDialog,
} from "./diagnostics.atoms";

const HEALTH_TOAST_KEY = "party-connection-health";
const BLOCKED_TOAST_KEY = "party-action-blocked";
const SEND_FAILED_TOAST_KEY = "party-action-send-failed";
const VIEW_ONLY_TOAST_KEY = "party-view-only";
const REJECTED_TOAST_KEY = "party-action-rejected";
const NOT_SAVING_TOAST_KEY = "party-not-saving";

/** how often to ping the server to prove the socket is really alive */
const HEARTBEAT_INTERVAL_MS = 10000;
/** consecutive unanswered pings that mean a stalled (half-open) connection */
const MAX_MISSED_PONGS = 2;
/** how often to re-check whether the server's durable snapshot is keeping up */
const DURABILITY_POLL_MS = 5000;
/**
 * Consecutive polls that must agree before the durability warning shows.
 * Remote snapshot writes coalesce, so a burst of actions can briefly sit ahead
 * of the durable copy on a perfectly healthy room; requiring the lag to still
 * be there a poll later keeps that from raising a scary toast for two seconds.
 */
const DURABILITY_STALL_POLLS = 2;
/** how long the server has to pass on a request for sources to reload */
const RELOAD_SOURCES_TIMEOUT_MS = 5000;

export function PartySocketManager(props: {
  roomName?: string;
  /** proves to the server that this client may change a protected room */
  adminKey?: string;
  /** called on every (re)connect with what the server lets this client do */
  onAccess?: (access: RoomAccess, eventName: string) => void;
  children: React.ReactNode;
}) {
  const dispatch = useAppDispatch();
  const { t } = useIntl();
  const inObs = useInObs();
  // TODO move this state to redux???
  const [ready, setReady] = useState(false);
  // tracks if the user has been notified of a dead connection,
  // so we only announce a reconnect after announcing a disconnect
  const disconnectedRef = useRef(false);
  const syncRef = useRef<SyncManager | null>(null);
  // consecutive heartbeats sent without a pong back; a stalled-but-open
  // socket (server frozen, half-open TCP) is otherwise invisible
  const missedPongsRef = useRef(0);
  // keeps the sync manager's give-up toast bound to the current locale
  // without recreating it (which would drop pending actions)
  const sendFailedToast = useRef(() => {});
  // same, for an action the server refused outright
  const rejectedToast = useRef((_reason: string) => {});
  // whether the server is currently failing to save; kept in a ref so the
  // toast can be put back after a trip through the diagnostics dialog
  const notSavingRef = useRef(false);
  // re-show callbacks for toasts that were dismissed on their way into the
  // diagnostics dialog but describe a problem that is still happening
  const restoreOnClose = useRef(new Map<string, () => void>());

  // settles a request made from here for sources to reload
  const onSourcesReloading = useRef<() => void>(undefined);

  /** dismiss a toast for good, cancelling any pending re-show */
  const clearToast = useCallback((key: string) => {
    restoreOnClose.current.delete(key);
    notify.hide(key);
  }, []);

  /**
   * Show a toast about a sync problem. Every one of them offers a way into the
   * diagnostics dialog, since "something is wrong with the connection" is only
   * actionable once you can see what the connection has been doing.
   *
   * Following the action dismisses the toast, which is right for a one-off
   * notice but wrong for an `ongoing` problem — those toasts are put back once
   * the dialog is closed.
   */
  const showProblemToast = useCallback(
    (
      key: string,
      message: string,
      opts: {
        icon?: React.JSX.Element;
        intent?: Intent;
        ongoing?: boolean;
      } = {},
    ) => {
      if (inObs) return;
      const intent = opts.intent ?? "danger";
      function show() {
        notify.show({
          id: key,
          icon: opts.icon,
          intent,
          // an unresolved problem shouldn't time out from under the organizer
          autoClose: opts.ongoing ? false : undefined,
          message: (
            <Stack gap="xs" align="flex-start">
              <span>{message}</span>
              <Button
                size="compact-sm"
                variant="white"
                color={intent === "warning" ? "orange" : "red"}
                leftSection={<IconActivityHeartbeat size={14} />}
                onClick={() => {
                  if (opts.ongoing) {
                    restoreOnClose.current.set(key, show);
                  }
                  notify.hide(key);
                  openDiagnosticsDialog();
                }}
              >
                {t("party.diagnostics.toastAction")}
              </Button>
            </Stack>
          ),
        });
      }
      show();
    },
    [t, inObs],
  );

  const showViewOnlyToast = useCallback(() => {
    if (inObs) return;
    notify.show({
      id: VIEW_ONLY_TOAST_KEY,
      message: t("access.viewOnlyBlocked"),
      intent: "warning",
    });
  }, [t, inObs]);

  const socket = usePartySocket({
    room: props.roomName,
    host: PARTY_HOST,
    query: props.adminKey ? { [AUTH_FLAG_PARAM]: "1" } : {},
    onOpen(evt) {
      // has to be the first thing sent; the server answers with the roomstate
      if (props.adminKey) {
        const auth: AuthRequest = { type: "auth", key: props.adminKey };
        (evt.target as WebSocket).send(JSON.stringify(auth));
      }
    },
    onMessage(evt) {
      try {
        const data: Broadcast = JSON.parse(evt.data);
        switch (data.type) {
          case "roomstate": {
            applyMigrations(data.state);
            logDiagnostic(
              disconnectedRef.current ? "reconnected" : "connected",
              `received room state (seq ${data.seq ?? "n/a"})`,
            );
            // adopt the server state as confirmed, rebasing anything that
            // went unconfirmed before this (re)connect on top of it
            dispatch(
              receivePartyState(
                syncRef.current?.handleRoomstate(data) ?? data.state,
              ),
            );
            // dispatch stays blocked until the resync above is complete
            missedPongsRef.current = 0;
            setPartyConnectionHealthy(true);
            if (disconnectedRef.current) {
              disconnectedRef.current = false;
              // the problems these stood for are over, so cancel any re-show
              // waiting on the diagnostics dialog before replacing them
              clearToast(BLOCKED_TOAST_KEY);
              clearToast(HEALTH_TOAST_KEY);
              if (!inObs) {
                notify.show({
                  id: HEALTH_TOAST_KEY,
                  message: t("party.reconnected"),
                  intent: "success",
                });
              }
            }
            // a server that doesn't say predates protected rooms
            const access = data.access ?? "open";
            setRoomAccess(access);
            props.onAccess?.(access, data.state.event.eventName);
            setReady(true);
            break;
          }
          case "action":
            syncRef.current?.handleRemoteAction(data);
            break;
          case "catchup":
            logDiagnostic(
              "catch-up",
              `server replayed ${data.actions.length} missed change(s)`,
            );
            syncRef.current?.handleCatchup(data.actions);
            break;
          case "ack":
            syncRef.current?.handleAck(data.id);
            break;
          case "reject":
            logDiagnostic("action-rejected", `server refused: ${data.reason}`);
            syncRef.current?.handleReject(data.id, data.reason);
            break;
          case "pong":
            missedPongsRef.current = 0;
            break;
          case "persisted":
            syncRef.current?.handlePersisted(data.seq);
            break;
          case "reload-sources":
            onSourcesReloading.current?.();
            if (isSourcePage()) window.location.reload();
            break;
        }
      } catch (e) {
        console.warn("failed to handle party socket message", e);
      }
    },
    onClose() {
      setPartyConnectionHealthy(false);
      const stillPending = syncRef.current?.pendingCount ?? 0;
      logDiagnostic(
        "disconnected",
        stillPending
          ? `lost connection with ${stillPending} unsent change(s)`
          : "lost connection",
      );
      // before first sync the full-page "Connecting..." state covers this
      if (!ready || disconnectedRef.current) {
        return;
      }
      disconnectedRef.current = true;
      showProblemToast(HEALTH_TOAST_KEY, t("party.disconnected"), {
        icon: <IconWifiOff />,
        ongoing: true,
      });
    },
  });

  const reloadSources = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        // sent now or not at all: the socket would hold it until it reconnects,
        // which could be any time later
        if (socket.readyState !== WebSocket.OPEN) {
          resolve(false);
          return;
        }
        const timeout = setTimeout(
          () => resolve(false),
          RELOAD_SOURCES_TIMEOUT_MS,
        );
        onSourcesReloading.current = () => {
          clearTimeout(timeout);
          resolve(true);
        };
        const message: ReloadSourcesMessage = { type: "reload-sources" };
        socket.send(JSON.stringify(message));
      }),
    [socket],
  );

  useEffect(() => {
    setBlockedActionHandler((blockedBecause) => {
      if (blockedBecause === "view-only") {
        showViewOnlyToast();
        return;
      }
      logDiagnostic("action-blocked", "change discarded while disconnected");
      showProblemToast(BLOCKED_TOAST_KEY, t("party.actionBlocked"), {
        intent: "warning",
      });
    });
    sendFailedToast.current = () => {
      showProblemToast(SEND_FAILED_TOAST_KEY, t("party.sendFailed"));
    };
    rejectedToast.current = (reason: string) => {
      // the reason is server-side detail; log it for debugging but keep the
      // toast to something a tournament organizer can act on
      console.warn("event server rejected an action:", reason);
      if (reason === VIEW_ONLY_REJECTION) {
        showViewOnlyToast();
        return;
      }
      if (isReuseRejection(reason)) {
        // losing a race for a chart is a normal thing to happen mid-event, not
        // a sync fault: name it as such, and offer no diagnostics link, which
        // would only send an organizer looking for a connection problem that
        // isn't there
        if (inObs) return;
        notify.show({
          id: REJECTED_TOAST_KEY,
          message: t("party.chartAlreadyDrawn"),
          intent: "danger",
        });
        return;
      }
      showProblemToast(REJECTED_TOAST_KEY, t("party.actionRejected"));
    };
    return () => {
      setBlockedActionHandler(undefined);
    };
  }, [t, inObs, showProblemToast, showViewOnlyToast]);

  // Opening the diagnostics dialog from a toast's action dismisses that toast,
  // so put back the ones that describe a problem which is still happening once
  // the dialog is closed again.
  const diagnosticsOpen = useAtomValue(diagnosticsDialogOpen);
  useEffect(() => {
    if (diagnosticsOpen) return;
    const restores = restoreOnClose.current;
    if (!restores.size) return;
    for (const restore of restores.values()) restore();
    restores.clear();
  }, [diagnosticsOpen]);

  useEffect(() => {
    // when leaving a party session, unblock dispatch for other app modes
    return () => {
      setPartyConnectionHealthy(true);
      setRoomAccess("open");
      notify.hide(VIEW_ONLY_TOAST_KEY);
      notify.hide(HEALTH_TOAST_KEY);
      notify.hide(BLOCKED_TOAST_KEY);
      notify.hide(SEND_FAILED_TOAST_KEY);
      notify.hide(REJECTED_TOAST_KEY);
      notify.hide(NOT_SAVING_TOAST_KEY);
    };
  }, []);

  // Durability watchdog.
  //
  // The server reports how far its durable snapshot has advanced, throttled —
  // so the signal that matters is the *absence* of progress while actions keep
  // flowing, which only a timer can notice. Without this an organizer has no
  // way to learn the room stopped saving until a restart reverts everyone to
  // an old checkpoint, which is exactly how an event lost a dozen draws.
  useEffect(() => {
    if (!ready) return;
    let stalledPolls = 0;
    const timer = setInterval(() => {
      const sync = syncRef.current;
      if (!sync) return;
      // a dead socket has its own, louder toast; the lag is frozen anyway
      if (socket.readyState !== WebSocket.OPEN) return;
      stalledPolls = sync.durabilityStalled ? stalledPolls + 1 : 0;
      const stalled = stalledPolls >= DURABILITY_STALL_POLLS;
      if (stalled === notSavingRef.current) return;
      notSavingRef.current = stalled;
      if (stalled) {
        logDiagnostic(
          "not-saving",
          `${sync.durabilityLag} change(s) applied but not saved on the server`,
        );
        showProblemToast(NOT_SAVING_TOAST_KEY, t("party.notSaving"), {
          ongoing: true,
        });
      } else {
        logDiagnostic("saving-recovered", "the server is saving changes again");
        clearToast(NOT_SAVING_TOAST_KEY);
      }
    }, DURABILITY_POLL_MS);
    return () => clearInterval(timer);
  }, [ready, socket, t, showProblemToast, clearToast]);

  useEffect(() => {
    const sync = new SyncManager(socket, {
      dispatchForeign(action) {
        // mark the source so the listener below doesn't send it back out
        dispatch({ ...action, meta: { source: "partykit" } });
      },
      applyState(state) {
        dispatch(receivePartyState(state));
      },
      requestCatchup(since) {
        socket.send(JSON.stringify({ type: "catchup", since }));
      },
      resync() {
        logDiagnostic(
          "resync",
          "missed changes could not be replayed in place",
        );
        socket.reconnect();
      },
      onGiveUp(action) {
        logDiagnostic(
          "action-abandoned",
          `gave up delivering ${String(action.type)} after repeated attempts`,
        );
        sendFailedToast.current();
      },
      onReject(action, reason) {
        logDiagnostic(
          "action-rolled-back",
          `${String(action.type)} was undone (${reason})`,
        );
        rejectedToast.current(reason);
      },
    });
    syncRef.current = sync;
    // let the diagnostics panel read the live pending list without copying it
    setPendingActionsProvider(() => sync.pendingActions);
    const stopListening = startAppListening({
      predicate(action) {
        // @ts-expect-error i don't know how to type action meta properties yet
        if (action.meta?.source === "partykit") {
          return false;
        }

        if (receivePartyState.match(action)) {
          return false;
        }

        return true;
      },
      effect(action) {
        sync.send(action);
      },
    });
    return () => {
      stopListening();
      sync.dispose();
      syncRef.current = null;
      setPendingActionsProvider(undefined);
    };
  }, [socket, dispatch]);

  // mark where a session begins, so a log covering several rooms or a page
  // reload is readable
  useEffect(() => {
    logDiagnostic("session-started", `room ${props.roomName ?? "(none)"}`);
  }, [props.roomName]);

  // Application-level heartbeat: a websocket can stay OPEN while the server is
  // frozen or the TCP link is half-open, in which case nothing surfaces the
  // dead connection until an ack times out. Ping periodically and force a
  // reconnect once too many pongs go unanswered.
  useEffect(() => {
    missedPongsRef.current = 0;
    const interval = setInterval(() => {
      if (socket.readyState !== WebSocket.OPEN) return;
      if (missedPongsRef.current >= MAX_MISSED_PONGS) {
        missedPongsRef.current = 0;
        logDiagnostic(
          "heartbeat-lost",
          `no reply to ${MAX_MISSED_PONGS} pings; forcing a reconnect`,
        );
        socket.reconnect();
        return;
      }
      missedPongsRef.current += 1;
      socket.send(JSON.stringify({ type: "ping" }));
    }, HEARTBEAT_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [socket]);

  if (!ready) {
    return (
      <section
        style={{ display: "flex", justifyContent: "center", marginTop: "15vh" }}
      >
        <DelayRender>
          <Card withBorder shadow="md" style={{ maxWidth: "30rem" }}>
            <EmptyState icon={<Loader />} title="Connecting..." />
          </Card>
        </DelayRender>
      </section>
    );
  }
  return (
    <ReloadSourcesProvider value={reloadSources}>
      {props.children}
    </ReloadSourcesProvider>
  );
}
