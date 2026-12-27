import { atom, getDefaultStore, useAtomValue } from "jotai";
import type { ReactNode } from "react";
import type { RoomAccess } from "./types";

/**
 * What this client may do in the room on screen, as the server last said.
 * `open` everywhere there is no room, so local mode is never held back.
 *
 * Hiding controls based on this is a courtesy. The server is what enforces it.
 */
export const roomAccessAtom = atom<RoomAccess>("open");

export function setRoomAccess(access: RoomAccess) {
  getDefaultStore().set(roomAccessAtom, access);
}

/** for code outside of react, i.e. store middleware */
export function isViewOnly() {
  return getDefaultStore().get(roomAccessAtom) === "observer";
}

export function useCanEdit() {
  return useAtomValue(roomAccessAtom) !== "observer";
}

export function EditorGated(props: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return useCanEdit() ? props.children : props.fallback || null;
}
