import { useLocation, useParams } from "react-router-dom";

/**
 * Root path of the event (or local session) currently on screen, for building
 * absolute links that work the same from any page beneath it. Only a prefix:
 * it's empty in the local session, so to link to the root itself use
 * `useAppHomePath`.
 */
export function useAppBasePath() {
  const { roomName } = useParams<"roomName">();
  const { pathname } = useLocation();
  if (!roomName) {
    return "";
  }
  // The name as it's spelled in the address, straight after the first segment
  // of every route that has one. The param is decoded, so a path built from it
  // wouldn't match the current one for names that need encoding.
  return `/e/${pathname.split("/")[2]}`;
}

/** path of the main view, the one with the draws, of whatever is on screen */
export function useAppHomePath() {
  return useAppBasePath() || "/";
}
