import type { Middleware } from "@reduxjs/toolkit";
import {
  isPartyConnectionHealthy,
  reportBlockedAction,
} from "../party/connection-status";
import { isViewOnly } from "../party/access";
import { receivePartyState } from "./central";

/**
 * Drops locally-dispatched actions while the partykit websocket is down,
 * so local state can't silently drift from the shared room state. Drops them
 * for observers too: the server would refuse them anyway, but only after they
 * had flashed up on screen.
 */
export const partyGateMiddleware: Middleware = () => (next) => (action) => {
  const healthy = isPartyConnectionHealthy();
  if (healthy && !isViewOnly()) {
    return next(action);
  }
  // always let server-originated messages through, in case any arrive
  // before the reconnect handler flips the flag back
  if (
    receivePartyState.match(action) ||
    (action as { meta?: { source?: string } }).meta?.source === "partykit"
  ) {
    return next(action);
  }
  reportBlockedAction(healthy ? "view-only" : "disconnected");
};
