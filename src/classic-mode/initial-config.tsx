import { useEffect } from "react";
import { useAppStore } from "../state/store";
import { configSlice } from "../state/config.slice";
import { buildStarterConfig } from "../state/thunks";
import { useSetLastConfigSelected } from "../state/config.atoms";
import { LOCAL_ROOM_NAME } from "../hooks/useRoomName";

/**
 * Gives a local session with no configs one to start from, so that someone
 * landing on the page can draw right away.
 */
export function InitialConfig() {
  const store = useAppStore();
  const setLastConfigSelected = useSetLastConfigSelected();
  useEffect(() => {
    const hasConfigs = () => !!store.getState().config.ids.length;
    if (hasConfigs()) return;
    let cancelled = false;
    void buildStarterConfig(LOCAL_ROOM_NAME).then((config) => {
      // the user may have left for an event room, or made a config, meanwhile
      if (cancelled || !config || hasConfigs()) return;
      store.dispatch(configSlice.actions.addOne(config));
      setLastConfigSelected(config.id);
    });
    return () => {
      cancelled = true;
    };
  }, [store, setLastConfigSelected]);
  return null;
}
