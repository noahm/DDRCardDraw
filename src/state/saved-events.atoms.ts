import { atom, getDefaultStore, useAtomValue } from "jotai";
import { atomWithStorage } from "jotai/utils";

const SAVED_EVENTS_KEY = "ddrtools.savedEvents";

/** an event this browser can administer */
export interface SavedEvent {
  name: string;
  /** the only copy there is, besides admin links someone kept */
  adminKey: string;
  /** epoch ms; absent when the event was added by opening an admin link */
  createdAt?: number;
  /** epoch ms */
  lastOpenedAt: number;
}

export type SavedEventEntry = SavedEvent & { roomName: string };

type SavedEvents = Record<string, SavedEvent>;

const savedEventsAtom = atomWithStorage<SavedEvents>(
  SAVED_EVENTS_KEY,
  {},
  undefined,
  { getOnInit: true },
);

/** most recently opened first */
const savedEventListAtom = atom((get): SavedEventEntry[] =>
  Object.entries(get(savedEventsAtom))
    .map(([roomName, event]) => ({ roomName, ...event }))
    .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
);

export function useSavedEvents() {
  return useAtomValue(savedEventListAtom);
}

export function useSavedEvent(roomName: string): SavedEvent | undefined {
  return useAtomValue(savedEventsAtom)[roomName];
}

/**
 * Change the list starting from what's stored right now, not from this tab's
 * copy: a tab that hasn't caught up with another one would otherwise write
 * back a list missing the other's events, and their keys with them.
 */
function updateSavedEvents(update: (events: SavedEvents) => SavedEvents) {
  const store = getDefaultStore();
  let current = store.get(savedEventsAtom);
  try {
    const stored = localStorage.getItem(SAVED_EVENTS_KEY);
    current = stored ? (JSON.parse(stored) as SavedEvents) : {};
  } catch {
    // storage is unavailable, so this tab's copy is all there is
  }
  try {
    store.set(savedEventsAtom, update(current));
  } catch (e) {
    // the atom has the change regardless, so it lasts as long as this page
    console.warn("couldn't store the event list", e);
  }
}

/** add an event, or refresh one that's already there */
export function saveEvent(
  roomName: string,
  event: Pick<SavedEvent, "name" | "adminKey" | "createdAt">,
) {
  updateSavedEvents((events) => ({
    ...events,
    [roomName]: {
      name: event.name,
      adminKey: event.adminKey,
      createdAt: event.createdAt ?? events[roomName]?.createdAt,
      lastOpenedAt: Date.now(),
    },
  }));
}

/** discards the event's admin key along with it */
export function forgetEvent(roomName: string) {
  updateSavedEvents(({ [roomName]: _forgotten, ...rest }) => rest);
}
