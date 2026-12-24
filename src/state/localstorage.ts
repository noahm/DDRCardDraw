import { applyMigrations } from "./migrations";
import type { AppState } from "./root-reducer";

export const LOCAL_STATE_STORAGE_KEY = "ddrtools.classic.state";

/**
 * Read the saved local session. Called each time the local shell mounts, since
 * it can be left and returned to within one page load.
 */
export function loadLocalState(): AppState | undefined {
  try {
    const persisted = localStorage.getItem(LOCAL_STATE_STORAGE_KEY);
    if (!persisted) return undefined;
    const state = JSON.parse(persisted) as AppState | null;
    if (!state) return undefined;
    applyMigrations(state);
    return state;
  } catch {
    // unreadable or unavailable storage just means starting fresh
    return undefined;
  }
}
