import { DrawingList } from "../drawing-list";
import { SavedEventsStrip } from "./saved-events";

/** the landing page: ways back into events, then the local session's draws */
export function LocalMain() {
  return (
    <>
      <SavedEventsStrip />
      <DrawingList />
    </>
  );
}
