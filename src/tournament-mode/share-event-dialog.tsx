import {
  Button,
  Callout,
  ControlGroup,
  Dialog,
  DialogBody,
  FormGroup,
  InputGroup,
} from "@blueprintjs/core";
import { Duplicate, Share } from "@blueprintjs/icons";
import { useAtomValue } from "jotai";
import { useEffect, useId, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useIntl } from "../hooks/useIntl";
import { useRoomName } from "../hooks/useRoomName";
import { roomAccessAtom } from "../party/access";
import { adminLink, observerLink } from "../party/links";
import { useSavedEvent } from "../state/saved-events.atoms";
import { copyPlainTextToClipboard } from "../utils/share";

/** router state that has a room greet whoever just created it with its links */
export const JUST_CREATED_STATE = { justCreated: true };

export function ShareEventButton() {
  const { t } = useIntl();
  const location = useLocation();
  const navigate = useNavigate();
  const justCreated = !!(location.state as { justCreated?: boolean } | null)
    ?.justCreated;
  const [isOpen, setIsOpen] = useState(justCreated);

  // it's kept in the browser's history, so would greet them on every reload
  useEffect(() => {
    if (justCreated) navigate(location, { replace: true, state: null });
  }, [justCreated, location, navigate]);

  return (
    <>
      <Button
        icon={<Share />}
        text={t("shareEvent.button")}
        style={{ marginLeft: 10 }}
        onClick={() => setIsOpen(true)}
        data-umami-event="share-event-open"
      />
      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={t("shareEvent.title")}
      >
        <DialogBody>
          <EventLinks />
        </DialogBody>
      </Dialog>
    </>
  );
}

function EventLinks() {
  const { t } = useIntl();
  const roomName = useRoomName();
  const access = useAtomValue(roomAccessAtom);
  const adminKey = useSavedEvent(roomName)?.adminKey;

  if (access === "open") {
    return (
      <LinkRow
        label={t("shareEvent.openLink")}
        hint={t("shareEvent.openHint")}
        href={observerLink(roomName)}
      />
    );
  }
  return (
    <>
      <LinkRow
        label={t("shareEvent.observerLink")}
        hint={t("shareEvent.observerHint")}
        href={observerLink(roomName)}
      />
      {access === "admin" && adminKey && (
        <>
          <LinkRow
            label={t("shareEvent.adminLink")}
            hint={t("shareEvent.adminHint")}
            href={adminLink(roomName, adminKey)}
          />
          <Callout compact intent="warning">
            {t("shareEvent.keepAdminLink")}
          </Callout>
        </>
      )}
    </>
  );
}

function LinkRow(props: { label: string; hint: string; href: string }) {
  const { t } = useIntl();
  const id = useId();
  return (
    <FormGroup label={props.label} helperText={props.hint} labelFor={id}>
      <ControlGroup fill>
        <InputGroup
          id={id}
          readOnly
          value={props.href}
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          style={{ flex: "0 0 auto" }}
          icon={<Duplicate />}
          text={t("shareEvent.copy")}
          aria-label={`${t("shareEvent.copy")}: ${props.label}`}
          onClick={() =>
            void copyPlainTextToClipboard(props.href, t("shareEvent.copied"))
          }
        />
      </ControlGroup>
    </FormGroup>
  );
}
