import {
  Button,
  Callout,
  Checkbox,
  Dialog,
  DialogBody,
  DialogFooter,
  FormGroup,
  InputGroup,
} from "@blueprintjs/core";
import { nanoid } from "nanoid";
import { FormEvent, useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LOCAL_ROOM_NAME } from "../hooks/useRoomName";
import { useIntl } from "../hooks/useIntl";
import { newAdminKey, observerPath } from "../party/links";
import { createRoom } from "../party/host";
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
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t("createRoom.title")}>
      <CreateEventRoomForm onClose={onClose} />
    </Dialog>
  );
}

/**
 * The one way into event mode, whether the local session is the setup for an
 * event or has nothing to do with it. Contents are copied, never moved: the
 * local session is left exactly as it was.
 */
function CreateEventRoomForm({ onClose }: { onClose: () => void }) {
  const { t } = useIntl();
  const formId = useId();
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
      await createRoom(roomName, contents);
      saveEvent(roomName, {
        name: eventName,
        adminKey,
        createdAt: Date.now(),
      });
      // what this browser remembers about a room is keyed by the room's name
      setLastConfigSelected(roomName, selectedConfig);
      setLastGameSelected(roomName, getLastGameSelected(LOCAL_ROOM_NAME));
      copyLocalSettings(LOCAL_ROOM_NAME, roomName);
      navigate(observerPath(roomName), { state: JUST_CREATED_STATE });
    } catch (err) {
      console.error("failed to create event room", err);
      setFailed(true);
      setCreating(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogBody>
        <p>{t("createRoom.explainer")}</p>
        <ul>
          <li>{t("createRoom.benefitShare")}</li>
          <li>{t("createRoom.benefitObs")}</li>
          <li>{t("createRoom.benefitBrackets")}</li>
        </ul>
        <p>{t("createRoom.access")}</p>
        <FormGroup
          label={t("createRoom.nameLabel")}
          labelInfo={t("createRoom.optional")}
          labelFor={`${formId}-name`}
        >
          <InputGroup
            id={`${formId}-name`}
            autoFocus
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
        </FormGroup>
        <FormGroup
          label={t("createRoom.copyLabel")}
          helperText={t("createRoom.copyHint")}
        >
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
        </FormGroup>
        {copyDraws && !copyConfigs && (
          <Callout compact intent="warning">
            {t("createRoom.drawsWithoutConfigs")}
          </Callout>
        )}
        {failed && (
          <Callout compact intent="danger">
            {t("createRoom.failed")}
          </Callout>
        )}
      </DialogBody>
      <DialogFooter
        actions={
          <>
            <Button onClick={onClose} text={t("createRoom.cancel")} />
            <Button
              type="submit"
              intent="primary"
              loading={creating}
              text={t("createRoom.submit")}
              data-umami-event="create-room-submit"
            />
          </>
        }
      />
    </form>
  );
}
