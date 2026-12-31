import {
  Alert,
  Button,
  Checkbox,
  Group,
  Input,
  List,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { nanoid } from "nanoid";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FormModal } from "../common-components/form-modal";
import { LOCAL_ROOM_NAME } from "../hooks/useRoomName";
import { useIntl } from "../hooks/useIntl";
import { useIsNarrow } from "../hooks/useMediaQuery";
import { createRoom } from "../party/host";
import { newAdminKey, observerPath } from "../party/links";
import type { CreateRoomRequest } from "../party/types";
import {
  setLastConfigSelected,
  useLastConfigSelected,
} from "../state/config.atoms";
import {
  getLastGameSelected,
  setLastGameSelected,
} from "../state/game-data.atoms";
import { copyLocalSettings } from "../state/local-settings.atoms";
import { useAppState, useAppStore } from "../state/store";
import { saveEvent } from "../state/saved-events.atoms";
import { JUST_CREATED_STATE } from "../tournament-mode/share-event-dialog";
import { buildStarterConfig } from "../state/thunks";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateEventRoomDialog({ isOpen, onClose }: Props) {
  const { t } = useIntl();
  const request = useRef<AbortController>(undefined);
  // leaving the page or closing the dialog calls the whole thing off, rather
  // than pulling the user into a room some time after they moved on
  useEffect(() => () => request.current?.abort(), []);

  function startRequest() {
    request.current = new AbortController();
    return request.current.signal;
  }

  function handleClose() {
    request.current?.abort();
    onClose();
  }

  return (
    <FormModal
      opened={isOpen}
      onClose={handleClose}
      title={t("createRoom.title")}
    >
      <CreateEventRoomForm onClose={handleClose} startRequest={startRequest} />
    </FormModal>
  );
}

/**
 * The one way into event mode, whether the local session is the setup for an
 * event or has nothing to do with it. Contents are copied, never moved: the
 * local session is left exactly as it was.
 */
function CreateEventRoomForm({
  onClose,
  startRequest,
}: {
  onClose: () => void;
  /** the signal returned aborts if the dialog is closed */
  startRequest: () => AbortSignal;
}) {
  const { t } = useIntl();
  const isNarrow = useIsNarrow();
  const store = useAppStore();
  const navigate = useNavigate();
  const lastConfigSelected = useLastConfigSelected();
  const drawCount = useAppState((s) => s.drawings.ids.length);
  const configCount = useAppState((s) => s.config.ids.length);
  const [name, setName] = useState("");
  const [wantDraws, setWantDraws] = useState(true);
  const [wantConfigs, setWantConfigs] = useState(true);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const copyDraws = wantDraws && !!drawCount;
  const copyConfigs = wantConfigs && !!configCount;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (creating) return;
    const signal = startRequest();
    setCreating(true);
    setFailed(false);
    try {
      // a new id each attempt, in case a failed one did reach the server
      const roomName = nanoid();
      const { drawings, config, event } = store.getState();
      const eventName = name.trim();
      const adminKey = newAdminKey();
      const contents: CreateRoomRequest = { eventName, adminKey };
      if (copyDraws) contents.drawings = drawings;
      let selectedConfig = lastConfigSelected;
      if (copyConfigs) {
        contents.config = config;
        contents.settings = event.settings;
      } else {
        const starter = await buildStarterConfig(LOCAL_ROOM_NAME);
        selectedConfig = starter?.id;
        if (starter) {
          contents.config = {
            ids: [starter.id],
            entities: { [starter.id]: starter },
          };
        }
      }
      await createRoom(roomName, contents, signal);
      // before anything can call this off: the room exists now, and nothing
      // else has its key
      saveEvent(roomName, {
        name: eventName,
        adminKey,
        createdAt: Date.now(),
      });
      signal.throwIfAborted();
      // what this browser remembers about a room is keyed by the room's name
      try {
        setLastConfigSelected(roomName, selectedConfig);
        setLastGameSelected(roomName, getLastGameSelected(LOCAL_ROOM_NAME));
        copyLocalSettings(LOCAL_ROOM_NAME, roomName);
      } catch (err) {
        // storage is full or blocked, but the room is there all the same
        console.warn("couldn't save this browser's settings for the room", err);
      }
      navigate(observerPath(roomName), { state: JUST_CREATED_STATE });
    } catch (err) {
      setCreating(false);
      if (signal.aborted) return;
      console.error("failed to create event room", err);
      setFailed(true);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="sm">
        <Text>{t("createRoom.explainer")}</Text>
        <List>
          <List.Item>{t("createRoom.benefitShare")}</List.Item>
          <List.Item>{t("createRoom.benefitObs")}</List.Item>
          <List.Item>{t("createRoom.benefitBrackets")}</List.Item>
        </List>
        <Text>{t("createRoom.access")}</Text>
        <TextInput
          label={`${t("createRoom.nameLabel")} ${t("createRoom.optional")}`}
          // not on phones, where it would bring the on-screen keyboard up over
          // the explanation
          data-autofocus={isNarrow ? undefined : true}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <Input.Wrapper
          labelElement="div"
          label={t("createRoom.copyLabel")}
          description={t("createRoom.copyHint")}
        >
          <Stack gap="xs" my="xs">
            <Checkbox
              checked={copyDraws}
              disabled={!drawCount}
              onChange={(e) => setWantDraws(e.currentTarget.checked)}
              label={t("createRoom.copyDraws", { count: drawCount })}
            />
            <Checkbox
              checked={copyConfigs}
              disabled={!configCount}
              onChange={(e) => setWantConfigs(e.currentTarget.checked)}
              label={t("createRoom.copyConfigs", { count: configCount })}
            />
          </Stack>
        </Input.Wrapper>
        {copyDraws && !copyConfigs && (
          <Alert color="orange">{t("createRoom.drawsWithoutConfigs")}</Alert>
        )}
        {failed && <Alert color="red">{t("createRoom.failed")}</Alert>}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose}>
            {t("createRoom.cancel")}
          </Button>
          <Button
            type="submit"
            loading={creating}
            data-umami-event="create-room-submit"
          >
            {t("createRoom.submit")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
