import { notifications, type NotificationData } from "@mantine/notifications";
import styles from "./notify.css";

/**
 * Semantic flavor of a notification. Unlike Mantine's `color`, an intent also
 * fills the whole notification surface (see notify.css), which is how these
 * read at a glance on a stream or from across a venue.
 */
export type Intent = "success" | "warning" | "danger";

const intentColors: Record<Intent, string> = {
  success: "green",
  warning: "orange",
  danger: "red",
};

const filledClassNames = {
  root: styles.filledRoot,
  icon: styles.filledIcon,
  title: styles.filledTitle,
  description: styles.filledDescription,
  closeButton: styles.filledCloseButton,
  loader: styles.filledLoader,
};

/**
 * Everything Mantine accepts for a notification, plus our `intent`. Prefer the
 * Mantine props directly (`title`, `loading`, `autoClose`, `allowClose`,
 * `icon`, `priority`, …) — this only adds the intent coloring on top.
 */
export interface NotifyOptions extends Omit<NotificationData, "color"> {
  intent?: Intent;
}

function toNotification({ intent, ...rest }: NotifyOptions): NotificationData {
  if (!intent) {
    return rest;
  }
  return {
    ...rest,
    color: intentColors[intent],
    classNames: filledClassNames,
  };
}

/**
 * Mantine ignores a notification whose id is already on screen, and updating
 * one in place doesn't restart its auto close. Ours stand for a kind of notice
 * ("the connection", "the last copy") whose latest news should always win, so
 * each showing gets a Mantine id of its own, kept here under ours.
 */
const shownIds = new Map<string, string>();
let showings = 0;

export const notify = {
  /**
   * show a notification; pass `id` to be able to update or hide it later. One
   * already showing under that id is replaced.
   */
  show(options: NotifyOptions) {
    const { id } = options;
    if (!id) {
      return notifications.show(toNotification(options));
    }
    notify.hide(id);
    const shownId = `${id}:${++showings}`;
    shownIds.set(id, shownId);
    notifications.show({ ...toNotification(options), id: shownId });
    return id;
  },
  /**
   * update a notification already on screen, in place. Handy for work that
   * starts pending and resolves later — the toast keeps its slot instead of
   * disappearing and popping back.
   */
  update(options: NotifyOptions & { id: string }) {
    return notifications.update({
      ...toNotification(options),
      id: shownIds.get(options.id) ?? options.id,
    });
  },
  /** hide one notification by id */
  hide(id: string) {
    notifications.hide(shownIds.get(id) ?? id);
    shownIds.delete(id);
  },
  /** hide everything, on screen and queued */
  clean() {
    notifications.clean();
    shownIds.clear();
  },
};
