import { Notifications } from "@mantine/notifications";
import { useIsNarrow } from "./hooks/useMediaQuery";
import styles from "./notification-host.css";

/** where toasts from `notify` show up */
export function NotificationHost() {
  const isNarrow = useIsNarrow();
  return (
    <Notifications
      // iOS Safari tints its toolbar to match whatever is fixed to the bottom
      // edge of the page, and holds on to that color until the element is
      // removed. This one never is, so a toast there leaves its color behind.
      position={isNarrow ? "top-center" : "bottom-center"}
      classNames={{ root: styles.host }}
      // event operators can stack up a few of these (copy, sync, updates);
      // beyond a handful they'd cover the cards they're drawing from
      limit={4}
      autoClose={5000}
    />
  );
}
