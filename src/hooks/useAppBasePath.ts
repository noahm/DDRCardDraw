import { useLocation, useParams } from "react-router-dom";

/**
 * Root path of the event (or classic mode) currently on screen, for building
 * absolute links that work the same from any page beneath it.
 */
export function useAppBasePath() {
  const { roomName } = useParams<"roomName">();
  const { pathname } = useLocation();
  if (!roomName) {
    return "/classic";
  }
  // The name as it's spelled in the address, straight after the first segment
  // of every route that has one. The param is decoded, so a path built from it
  // wouldn't match the current one for names that need encoding.
  return `/e/${pathname.split("/")[2]}`;
}
