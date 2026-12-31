import { applyMigrations } from "./migrations";
import { configSlice, type ConfigState } from "./config.slice";
import { reducer, type AppState } from "./root-reducer";

export const LOCAL_STATE_STORAGE_KEY = "ddrtools.classic.state";

/** where a saved session that couldn't be loaded is kept */
const UNREADABLE_STATE_STORAGE_KEY = `${LOCAL_STATE_STORAGE_KEY}.unreadable`;

/**
 * Starting over saves a new session in place of the old one right away, so
 * keep a copy of what couldn't be read, for a later version to recover.
 */
function setAsideUnreadableState(persisted: string) {
  try {
    localStorage.setItem(UNREADABLE_STATE_STORAGE_KEY, persisted);
  } catch {
    // no room to keep it
  }
}

/**
 * Read the saved local session. Called each time the local shell mounts, since
 * it can be left and returned to within one page load.
 */
export function loadLocalState(): AppState | undefined {
  let persisted: string | null = null;
  try {
    persisted = localStorage.getItem(LOCAL_STATE_STORAGE_KEY);
    if (!persisted) return undefined;
    const state = JSON.parse(persisted) as AppState | null;
    if (!state) return undefined;
    applyMigrations(state);
    return state;
  } catch (e) {
    console.error("failed to load the saved local session", e);
    if (persisted) setAsideUnreadableState(persisted);
    return undefined;
  }
}

/**
 * Add configs to the saved local session from outside of it. Only for while it
 * isn't on screen, since a mounted session saves over whatever is stored.
 */
export function addConfigsToLocalState(configs: ConfigState[]) {
  const next = reducer(loadLocalState(), configSlice.actions.setMany(configs));
  localStorage.setItem(LOCAL_STATE_STORAGE_KEY, JSON.stringify(next));
}
