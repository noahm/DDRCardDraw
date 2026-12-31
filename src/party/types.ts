import { Action } from "@reduxjs/toolkit";
import { AppState } from "../state/store";

/**
 * What a connection may do in a room:
 * - `open`: the room has no admin key, so anyone may change it
 * - `admin`: the room has one, and this connection presented it
 * - `observer`: the room has one, and this connection didn't
 */
export type RoomAccess = "open" | "admin" | "observer";

/** reason on the {@link ActionReject} an observer gets for any action */
export const VIEW_ONLY_REJECTION = "view-only";

export interface Roomstate {
  type: "roomstate";
  state: AppState;
  /**
   * ids of recently applied actions, so reconnecting clients can drop
   * pending re-sends whose effects are already baked into `state`
   */
  recentActionIds?: string[];
  /** the seq of the last action baked into `state` */
  seq?: number;
  /**
   * how far the *durable* snapshot has advanced, which can trail `seq` when a
   * write is failing. Sent with the initial state so a fresh client starts
   * with the real lag rather than assuming zero.
   */
  persistedSeq?: number;
  /** what this client may do; absent from older servers, where rooms are open */
  access?: RoomAccess;
}

export interface ReduxAction {
  type: "action";
  action: Action;
  /** unique message id; when present the server confirms receipt with an ack */
  id?: string;
  /**
   * canonical order assigned by the server. Present on server broadcasts,
   * never on client sends. The server echoes a stamped copy of each action
   * back to its sender as the receipt confirmation.
   */
  seq?: number;
}

/** a server-ordered action: an id'd action that has been assigned its seq */
export type StampedAction = ReduxAction & { id: string; seq: number };

/** the server confirms it received and applied the action with this id */
export interface ActionAck {
  type: "ack";
  id: string;
}

/**
 * server → sender only: the action could not be applied, so it was never
 * ordered or broadcast. The sender rolls it back out of its display state.
 *
 * Without this the sender has no way to learn about a failure: the echo that
 * doubles as the ack is only sent for actions that applied, so a rejected
 * action would otherwise sit pending until the ack timeout gives up on it.
 */
export interface ActionReject {
  type: "reject";
  id: string;
  /** human-readable cause, for the toast and for logs */
  reason: string;
}

/**
 * client → server: a gap in `seq` was observed on a live socket. Asks the
 * server to replay every stamped action after `since` so the client can
 * repair its confirmed state without taking a whole fresh snapshot.
 */
export interface CatchupRequest {
  type: "catchup";
  /** the last seq the client has confirmed; it wants everything after it */
  since: number;
}

/**
 * server → client: the stamped actions filling a requested gap, ascending by
 * seq (all with seq > the request's `since`). When the gap reaches back
 * further than the server's retained tail, the server sends a {@link Roomstate}
 * instead and the client resyncs wholesale.
 */
export interface CatchupResponse {
  type: "catchup";
  actions: StampedAction[];
}

/** client → server: application-level heartbeat */
export interface Ping {
  type: "ping";
}

/** server → client: heartbeat reply, proving the room actor is still live */
export interface Pong {
  type: "pong";
}

/**
 * server → everyone: how far the durable snapshot has actually advanced.
 *
 * The action echo confirms only that the server *applied* an action. An action
 * that applies cleanly and then fails to persist is still confirmed to the
 * client with nothing to take it back, which is how a room can look healthy
 * for hours and then revert everyone to an old checkpoint on the next restart.
 * This closes that gap: clients compare `seq` against the actions they have
 * confirmed and can warn when the durable copy stops keeping up.
 *
 * Throttled server-side, so its absence is as meaningful as its arrival — a
 * client that stops hearing it while actions keep flowing is watching writes
 * fail. Clients must therefore evaluate the lag on their own timer rather than
 * only when a message lands.
 */
export interface Persisted {
  type: "persisted";
  /** highest seq confirmed written to at least one durable store */
  seq: number;
  /** the applied seq at the time, so the lag reads directly off one message */
  appliedSeq: number;
}

/**
 * client → server: the admin key, as the first message on a socket opened with
 * the `auth` flag. Answered with a {@link Roomstate}, whose `access` says
 * whether the key was the right one.
 */
export interface AuthRequest {
  type: "auth";
  key: string;
}

/**
 * client → server → everyone: stream sources should reload to pick up a new
 * version of the app, which they never do by themselves. The server passes it
 * along as is, back to the sender too, which is how it knows this went out.
 *
 * Not an action, because it's about the pages open right now. Replaying it to
 * a source that connects later would have that reload as well.
 */
export interface ReloadSourcesMessage {
  type: "reload-sources";
}

/** All messages a client may send to the server */
export type ClientMessage =
  | AuthRequest
  | ReduxAction
  | CatchupRequest
  | Ping
  | ReloadSourcesMessage;

/** All messages possibly sent by the server to clients */
export type Broadcast =
  | Roomstate
  | ReduxAction
  | ActionAck
  | ActionReject
  | CatchupResponse
  | Pong
  | Persisted
  | ReloadSourcesMessage;

/**
 * Body of `POST /parties/main/<room>`, which creates a room with contents.
 * Whatever is left out starts as it would in a brand new room.
 */
export interface CreateRoomRequest {
  eventName?: string;
  drawings?: AppState["drawings"];
  config?: AppState["config"];
  settings?: AppState["event"]["settings"];
  /**
   * Whoever presents this can change the room, and everyone else can only
   * watch. Without one, anyone can change it. The server keeps only a hash.
   */
  adminKey?: string;
}
