import { Alert, Button, Group, Input, Stack, TextInput } from "@mantine/core";
import {
  IconAlertTriangle,
  IconCopy,
  IconUserShare,
} from "@tabler/icons-react";
import { useAtomValue } from "jotai";
import { useEffect, useId, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FormModal } from "../common-components/form-modal";
import { useIntl } from "../hooks/useIntl";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { useRoomName } from "../hooks/useRoomName";
import { roomAccessAtom } from "../party/access";
import { adminLink, observerLink } from "../party/links";
import { useSavedEvent } from "../state/saved-events.atoms";
import { copyPlainTextToClipboard } from "../utils/share";

/** router state that has a room greet whoever just created it with its links */
export const JUST_CREATED_STATE = { justCreated: true };

export function ShareEventButton() {
  const { t } = useIntl();
  const isNarrow = useIsNarrow();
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
        variant="default"
        onClick={() => setIsOpen(true)}
        data-umami-event="share-event-open"
        {...(isNarrow
          ? {
              "aria-label": t("shareEvent.button"),
              // square, like the settings button beside it
              w: "var(--button-height)",
              px: 0,
              children: <IconUserShare size={18} />,
            }
          : {
              leftSection: <IconUserShare size={18} />,
              children: t("shareEvent.button"),
            })}
      />
      <FormModal
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        title={t("shareEvent.title")}
      >
        <EventLinks />
      </FormModal>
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
    <Stack gap="md">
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
          <Alert color="orange" icon={<IconAlertTriangle />}>
            {t("shareEvent.keepAdminLink")}
          </Alert>
        </>
      )}
    </Stack>
  );
}

function LinkRow(props: { label: string; hint: string; href: string }) {
  const { t } = useIntl();
  const id = useId();
  return (
    <Input.Wrapper id={id} label={props.label} description={props.hint}>
      <Group gap="xs" wrap="nowrap">
        <TextInput
          id={id}
          style={{ flex: 1, minWidth: 0 }}
          readOnly
          value={props.href}
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          variant="default"
          style={{ flex: "none" }}
          leftSection={<IconCopy size={16} />}
          aria-label={`${t("shareEvent.copy")}: ${props.label}`}
          onClick={() =>
            void copyPlainTextToClipboard(props.href, t("shareEvent.copied"))
          }
        >
          {t("shareEvent.copy")}
        </Button>
      </Group>
    </Input.Wrapper>
  );
}
