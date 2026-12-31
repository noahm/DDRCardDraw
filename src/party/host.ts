import type { AppState } from "../state/root-reducer";
import type { CreateRoomRequest } from "./types";

/** where the event-mode sync Worker is served, set at build time by webpack */
export const PARTY_HOST = process.env.PARTY_HOST as string;

const ENDPOINT_PROTOCOL = /^(localhost|127\.0\.0\.1)(:|$)/.test(PARTY_HOST)
  ? "http"
  : "https";

export function partyEndpoint(roomName: string) {
  return `${ENDPOINT_PROTOCOL}://${PARTY_HOST}/parties/main/${roomName}`;
}

export async function getPartyState(roomName: string): Promise<AppState> {
  const req = await fetch(partyEndpoint(roomName));
  return await req.json();
}

/** create a room with the given contents; throws if it can't be, or already exists */
export async function createRoom(
  roomName: string,
  contents: CreateRoomRequest,
  signal?: AbortSignal,
) {
  const res = await fetch(partyEndpoint(roomName), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contents),
    signal,
  });
  if (!res.ok) {
    throw new Error(`couldn't create event room (HTTP ${res.status})`);
  }
}
