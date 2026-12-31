import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { LOCAL_ROOM_NAME } from "../hooks/useRoomName";
import { useIntl } from "../hooks/useIntl";
import { notify } from "../notify";
import { setLastConfigSelected } from "../state/config.atoms";
import {
  configSlice,
  type ConfigState,
  isConfigHidden,
} from "../state/config.slice";
import { addConfigsToLocalState, loadLocalState } from "../state/localstorage";
import type { AppState } from "../state/root-reducer";

/** a config along with any others that its multi-draws are made from */
function withLinkedConfigs(all: ConfigState[], id: string): ConfigState[] {
  const wanted = new Set([id]);
  // a set visits what's added to it along the way
  for (const wantedId of wanted) {
    const config = all.find((c) => c.id === wantedId);
    for (const linked of config?.multiDraws?.configs ?? []) wanted.add(linked);
  }
  return all.filter((c) => wanted.has(c.id));
}

/**
 * Lets someone make draws of their own from an event's configs, by copying them
 * to the local session and going there. From there it's also how they'd get
 * into an event of their own.
 *
 * Configs keep their ids, so that copying again updates them instead of piling
 * up duplicates. That also means a copy can land on one that was changed here
 * (or that the event itself was made from), which is only replaced if they
 * agree to it. The callback returns whether it went ahead.
 */
export function useCopyConfigsToLocal() {
  const { t } = useIntl();
  const navigate = useNavigate();

  return useCallback(
    (
      state: Pick<AppState, "config">,
      opts: {
        /** copy just this one, and what it needs */
        only?: string;
        /** which to have selected afterwards, when copying them all */
        select?: string;
        /** take the place of the current page in the history */
        replace?: boolean;
      } = {},
    ): boolean => {
      const all = configSlice.selectors.selectAll(state);
      const configs = opts.only ? withLinkedConfigs(all, opts.only) : all;
      const local = loadLocalState()?.config.entities ?? {};
      const changed = configs.filter(
        ({ id }) =>
          local[id] &&
          JSON.stringify(local[id]) !==
            JSON.stringify(state.config.entities[id]),
      );
      if (
        changed.length &&
        !confirm(
          t("tryConfigs.replaceConfirm", {
            count: changed.length,
            names: changed.map((c) => c.name).join(", "),
          }),
        )
      ) {
        return false;
      }
      if (configs.length) {
        try {
          addConfigsToLocalState(configs);
        } catch (e) {
          console.error("couldn't copy configs to the local session", e);
          notify.show({ intent: "danger", message: t("tryConfigs.failed") });
          return false;
        }
        const offered = configs.filter((c) => !isConfigHidden(c));
        const wanted = opts.only ?? opts.select;
        const selected =
          offered.find((c) => c.id === wanted) ?? offered[0] ?? configs[0];
        setLastConfigSelected(LOCAL_ROOM_NAME, selected.id);
        notify.show({
          intent: "success",
          message: t("tryConfigs.copied", { count: configs.length }),
        });
      }
      navigate("/", { replace: opts.replace });
      return true;
    },
    [t, navigate],
  );
}
