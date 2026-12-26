import { generatePath, useParams } from "react-router-dom";

/**
 * Root path of the event (or classic mode) currently on screen, for building
 * absolute links that work the same from any page beneath it.
 */
export function useAppBasePath() {
  const { roomName } = useParams<"roomName">();
  return roomName ? generatePath("/e/:roomName", { roomName }) : "/classic";
}
