import { getDefaultStore, useAtomValue, useSetAtom } from "jotai";
import { atomFamily, atomWithStorage } from "jotai/utils";
import { useRoomName } from "../hooks/useRoomName";

const lastConfigSelectedByEvent = atomFamily((roomName: string) =>
  atomWithStorage<string | undefined>(
    `ddrtools.lastConfigSelected:${roomName}`,
    undefined,
    undefined,
    { getOnInit: true },
  ),
);

export function useLastConfigSelected() {
  const roomName = useRoomName();
  return useAtomValue(lastConfigSelectedByEvent(roomName));
}

export function useSetLastConfigSelected() {
  const roomName = useRoomName();
  return useSetAtom(lastConfigSelectedByEvent(roomName));
}

/** for a room other than the one on screen, e.g. one just created */
export function setLastConfigSelected(
  roomName: string,
  value: string | undefined,
) {
  getDefaultStore().set(lastConfigSelectedByEvent(roomName), value);
}
