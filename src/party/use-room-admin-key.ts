import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useIntl } from "../hooks/useIntl";
import { saveEvent, useSavedEvent } from "../state/saved-events.atoms";
import { notify } from "../notify";
import { adminKeyFromHash } from "./links";
import type { RoomAccess } from "./types";

/**
 * Finds the admin key to connect to a room with: the one in the url if this is
 * an admin link, or else the one saved for the room.
 *
 * A key from a link is only saved once the server has accepted it, so that
 * following a mangled link can't replace a key that works. Either way it's
 * then taken out of the address bar, which leaves the observer link there for
 * anyone who shares the page by copying it.
 */
export function useRoomAdminKey(roomName: string) {
  const { t } = useIntl();
  const location = useLocation();
  const navigate = useNavigate();
  const linkKey = adminKeyFromHash(location.hash);
  const savedKey = useSavedEvent(roomName)?.adminKey;
  const adminKey = linkKey ?? savedKey;

  const onAccess = useCallback(
    (access: RoomAccess, eventName: string) => {
      if (access === "admin" && adminKey) {
        saveEvent(roomName, { name: eventName, adminKey });
      }
      if (!linkKey) return;
      if (access === "observer") {
        notify.show({
          id: "bad-admin-link",
          message: t("access.badAdminLink"),
          intent: "warning",
        });
      }
      navigate(
        { pathname: location.pathname, search: location.search, hash: "" },
        { replace: true, state: location.state },
      );
    },
    [adminKey, linkKey, roomName, location, navigate, t],
  );

  return { adminKey, onAccess };
}
