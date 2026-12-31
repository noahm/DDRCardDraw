import { Button } from "@mantine/core";
import { IconDeviceGamepad, IconTrash } from "@tabler/icons-react";
import { useSetAtom } from "jotai";
import { useAppMode } from "../common-components/app-mode";
import { useIntl } from "../hooks/useIntl";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { useCanEdit } from "../party/access";
import { drawingsSlice } from "../state/drawings.slice";
import { useAppDispatch, useAppState } from "../state/store";
import { useInObs } from "../theme-toggle";
import { cabDrawerOpenAtom } from "./cab-management";
import styles from "./draws-toolbar.css";

/** what can be done with the draws as a whole */
export function DrawsToolbar() {
  const { t } = useIntl();
  const inObs = useInObs();
  const isNarrow = useIsNarrow();
  const isEvent = useAppMode() === "event";
  const dispatch = useAppDispatch();
  const openCabs = useSetAtom(cabDrawerOpenAtom);
  const canEdit = useCanEdit();
  const haveDrawings = useAppState(drawingsSlice.selectors.haveDrawings);
  const canClear = canEdit && haveDrawings;
  // wider screens keep the cabs in a panel beside the draws
  const showCabs = isEvent && isNarrow;

  if (inObs || (!showCabs && !canClear)) {
    return null;
  }

  function clearDrawings() {
    if (
      confirm(t(isEvent ? "clearDrawingsConfirmEvent" : "clearDrawingsConfirm"))
    ) {
      dispatch(drawingsSlice.actions.clearDrawings());
    }
  }

  return (
    <div className={styles.toolbar}>
      {showCabs && (
        <Button
          variant="default"
          size="xs"
          leftSection={<IconDeviceGamepad size={16} />}
          onClick={() => openCabs(true)}
        >
          {t("nav.cabs")}
        </Button>
      )}
      {canClear && (
        <Button
          className={styles.clear}
          variant="subtle"
          color="gray"
          size="xs"
          leftSection={<IconTrash size={16} />}
          onClick={clearDrawings}
        >
          {t("clearDrawings")}
        </Button>
      )}
    </div>
  );
}
