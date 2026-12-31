import {
  ActionIcon,
  Button,
  Card,
  Group,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconEye, IconKey, IconSearch, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { FormModal } from "../common-components/form-modal";
import { useIntl } from "../hooks/useIntl";
import { adminLink, observerLink, observerPath } from "../party/links";
import {
  forgetEvent,
  useSavedEvents,
  type SavedEventEntry,
} from "../state/saved-events.atoms";
import { detectedLanguage } from "../utils";
import { copyPlainTextToClipboard } from "../utils/share";
import styles from "./saved-events.css";

const RECENT_COUNT = 3;

const dateFormat = new Intl.DateTimeFormat(detectedLanguage, {
  dateStyle: "medium",
});

function useEventText(event: SavedEventEntry) {
  const { t } = useIntl();
  let name = event.name;
  if (!name) {
    name = event.createdAt
      ? t("savedEvents.untitledFrom", {
          date: dateFormat.format(event.createdAt),
        })
      : t("savedEvents.untitled");
  }
  return {
    name,
    opened: t("savedEvents.lastOpened", {
      date: dateFormat.format(event.lastOpenedAt),
    }),
  };
}

/**
 * The way back into events this browser can administer. Works only from what's
 * stored here: asking the server about each one would wake every room.
 */
export function SavedEventsStrip() {
  const { t } = useIntl();
  const events = useSavedEvents();
  const [showAll, setShowAll] = useState(false);
  if (!events.length) return null;
  return (
    <section className={styles.strip} aria-label={t("savedEvents.title")}>
      <Title order={2} fz="md">
        {t("savedEvents.title")}
      </Title>
      {events.slice(0, RECENT_COUNT).map((event) => (
        <RecentEvent key={event.roomName} event={event} />
      ))}
      <Button
        variant="subtle"
        onClick={() => setShowAll(true)}
        data-umami-event="saved-events-open"
      >
        {t("savedEvents.all", { count: events.length })}
      </Button>
      <SavedEventsDialog isOpen={showAll} onClose={() => setShowAll(false)} />
    </section>
  );
}

function RecentEvent({ event }: { event: SavedEventEntry }) {
  const { name, opened } = useEventText(event);
  return (
    <Button
      component={Link}
      to={observerPath(event.roomName)}
      variant="default"
      h="auto"
      py={6}
      title={name}
      className={styles.recent}
    >
      <span className={styles.event}>
        <span className={styles.name}>{name}</span>
        <span className={styles.date}>{opened}</span>
      </span>
    </Button>
  );
}

export function SavedEventsDialog(props: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t } = useIntl();
  return (
    <FormModal
      opened={props.isOpen}
      onClose={props.onClose}
      title={t("savedEvents.title")}
      size="lg"
    >
      <SavedEventsList onOpenEvent={props.onClose} />
    </FormModal>
  );
}

function SavedEventsList({ onOpenEvent }: { onOpenEvent: () => void }) {
  const { t } = useIntl();
  const events = useSavedEvents();
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLocaleLowerCase();
  const matches = events.filter((e) =>
    e.name.toLocaleLowerCase().includes(query),
  );
  return (
    <Stack gap="sm">
      <Text>{t("savedEvents.explainer")}</Text>
      <TextInput
        type="search"
        leftSection={<IconSearch size={16} />}
        placeholder={t("savedEvents.filter")}
        aria-label={t("savedEvents.filter")}
        value={filter}
        onChange={(e) => setFilter(e.currentTarget.value)}
      />
      {matches.length ? (
        matches.map((event) => (
          <SavedEventRow
            key={event.roomName}
            event={event}
            onOpen={onOpenEvent}
          />
        ))
      ) : (
        <Text>{t("savedEvents.none")}</Text>
      )}
    </Stack>
  );
}

function SavedEventRow(props: { event: SavedEventEntry; onOpen: () => void }) {
  const { t } = useIntl();
  const { roomName, adminKey } = props.event;
  const { name, opened } = useEventText(props.event);
  return (
    <Card withBorder padding="xs">
      <Group justify="space-between" wrap="nowrap">
        <span className={styles.event}>
          <Link
            to={observerPath(roomName)}
            className={styles.name}
            title={name}
            onClick={props.onOpen}
          >
            {name}
          </Link>
          <span className={styles.date}>{opened}</span>
        </span>
        <Group gap={4} wrap="nowrap">
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            title={t("savedEvents.copyObserver")}
            aria-label={t("savedEvents.copyObserver")}
            onClick={() =>
              void copyPlainTextToClipboard(
                observerLink(roomName),
                t("savedEvents.copiedObserver"),
              )
            }
          >
            <IconEye size={18} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="lg"
            title={t("savedEvents.copyAdmin")}
            aria-label={t("savedEvents.copyAdmin")}
            onClick={() =>
              void copyPlainTextToClipboard(
                adminLink(roomName, adminKey),
                t("savedEvents.copiedAdmin"),
              )
            }
          >
            <IconKey size={18} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="red"
            size="lg"
            title={t("savedEvents.forget")}
            aria-label={t("savedEvents.forget")}
            onClick={() => {
              if (confirm(t("savedEvents.forgetConfirm", { name }))) {
                forgetEvent(roomName);
              }
            }}
          >
            <IconTrash size={18} />
          </ActionIcon>
        </Group>
      </Group>
    </Card>
  );
}
