import { createContext, useContext } from "react";

/**
 * Asks every stream source connected to this event to reload. Resolves to
 * whether the server passed that on; it doesn't know which clients are sources.
 */
export type ReloadSources = () => Promise<boolean>;

const reloadSourcesContext = createContext<ReloadSources>(() =>
  Promise.resolve(false),
);

export const ReloadSourcesProvider = reloadSourcesContext.Provider;
export const useReloadSources = () => useContext(reloadSourcesContext);
