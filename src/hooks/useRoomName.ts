import { useParams } from "react-router-dom";

/**
 * Stands in for a room name in the local-only session, mostly to key
 * per-room browser settings. Saved in people's localStorage, so don't change it.
 */
export const LOCAL_ROOM_NAME = "classic";

export function useRoomName() {
  const params = useParams<"roomName">();
  return params.roomName || LOCAL_ROOM_NAME;
}
