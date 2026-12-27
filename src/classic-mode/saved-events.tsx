import {
  AnchorButton,
  Button,
  ButtonGroup,
  Card,
  CardList,
  Dialog,
  DialogBody,
  InputGroup,
} from "@blueprintjs/core";
import { EyeOpen, Key, Search, Trash } from "@blueprintjs/icons";
import { useState } from "react";
import { Link, useHref, useNavigate } from "react-router-dom";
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
      <h2>{t("savedEvents.title")}</h2>
      {events.slice(0, RECENT_COUNT).map((event) => (
        <RecentEvent key={event.roomName} event={event} />
      ))}
      <Button
        variant="minimal"
        text={t("savedEvents.all", { count: events.length })}
        onClick={() => setShowAll(true)}
        data-umami-event="saved-events-open"
      />
      <SavedEventsDialog isOpen={showAll} onClose={() => setShowAll(false)} />
    </section>
  );
}

function RecentEvent({ event }: { event: SavedEventEntry }) {
  const { name, opened } = useEventText(event);
  const navigate = useNavigate();
  const path = observerPath(event.roomName);
  const href = useHref(path);
  return (
    <AnchorButton
      href={href}
      title={name}
      onClick={(e) => {
        // leave opening in a new tab to the browser
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(path);
      }}
    >
      <span className={styles.event}>
        <span className={styles.name}>{name}</span>
        <span className={styles.date}>{opened}</span>
      </span>
    </AnchorButton>
  );
}

export function SavedEventsDialog(props: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t } = useIntl();
  return (
    <Dialog
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={t("savedEvents.title")}
      style={{ width: "40em", maxWidth: "95vw" }}
    >
      <DialogBody>
        <SavedEventsList onOpenEvent={props.onClose} />
      </DialogBody>
    </Dialog>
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
    <>
      <p>{t("savedEvents.explainer")}</p>
      <InputGroup
        type="search"
        leftIcon={<Search />}
        placeholder={t("savedEvents.filter")}
        aria-label={t("savedEvents.filter")}
        value={filter}
        onChange={(e) => setFilter(e.currentTarget.value)}
      />
      {matches.length ? (
        <CardList compact className={styles.list}>
          {matches.map((event) => (
            <SavedEventRow
              key={event.roomName}
              event={event}
              onOpen={onOpenEvent}
            />
          ))}
        </CardList>
      ) : (
        <p style={{ marginTop: "1em" }}>{t("savedEvents.none")}</p>
      )}
    </>
  );
}

function SavedEventRow(props: { event: SavedEventEntry; onOpen: () => void }) {
  const { t } = useIntl();
  const { roomName, adminKey } = props.event;
  const { name, opened } = useEventText(props.event);
  return (
    <Card className={styles.row}>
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
      <ButtonGroup variant="minimal">
        <Button
          icon={<EyeOpen />}
          title={t("savedEvents.copyObserver")}
          aria-label={t("savedEvents.copyObserver")}
          onClick={() =>
            void copyPlainTextToClipboard(
              observerLink(roomName),
              t("savedEvents.copiedObserver"),
            )
          }
        />
        <Button
          icon={<Key />}
          title={t("savedEvents.copyAdmin")}
          aria-label={t("savedEvents.copyAdmin")}
          onClick={() =>
            void copyPlainTextToClipboard(
              adminLink(roomName, adminKey),
              t("savedEvents.copiedAdmin"),
            )
          }
        />
        <Button
          icon={<Trash />}
          intent="danger"
          title={t("savedEvents.forget")}
          aria-label={t("savedEvents.forget")}
          onClick={() => {
            if (confirm(t("savedEvents.forgetConfirm", { name }))) {
              forgetEvent(roomName);
            }
          }}
        />
      </ButtonGroup>
    </Card>
  );
}
