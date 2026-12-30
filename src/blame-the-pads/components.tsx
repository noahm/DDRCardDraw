import {
  ActionIcon,
  Alert,
  Anchor,
  Button,
  Text,
  TextInput,
} from "@mantine/core";
import { IconEdit } from "@tabler/icons-react";
import { useAtom } from "jotai";
import React, { ReactNode, useCallback, useRef, useState } from "react";
import { useIntl } from "../hooks/useIntl";
import { blameThePadsClient } from "./client";
import {
  parseTourneyId,
  blameThePadsTourneyIdAtom,
  useBlameThePadsTourney,
} from ".";

/**
 * Renders children once a tournament is selected, and the selector otherwise.
 * Mirrors StartggApiKeyGated, but there are no user-supplied credentials here —
 * the anon key is baked in at build time and the data is world readable.
 */
export function BlameThePadsGated(props: { children: ReactNode }) {
  const { t } = useIntl();
  const [tourneyId] = useAtom(blameThePadsTourneyIdAtom);

  if (!blameThePadsClient) {
    return (
      <Alert color="orange">
        {t(
          "blameThePads.notConfigured",
          undefined,
          "This build has no Blame the Pads credentials. Set PIU_TOURNEY_SUPABASE_URL and PIU_TOURNEY_SUPABASE_ANON_KEY and rebuild.",
        )}
      </Alert>
    );
  }
  if (!tourneyId) {
    return <BlameThePadsPicker />;
  }
  return props.children;
}

/**
 * Accepts a Blame the Pads link or bare id, confirms it resolves to a real
 * tournament, and remembers it for this device.
 */
export function BlameThePadsPicker() {
  const { t, formatMessage } = useIntl();
  const [tourneyId, setTourneyId] = useAtom(blameThePadsTourneyIdAtom);
  const [parseError, setParseError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [tourney] = useBlameThePadsTourney(tourneyId);

  const save = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!inputRef.current) return;
      const parsed = parseTourneyId(inputRef.current.value);
      if (!parsed) {
        setParseError(
          t(
            "blameThePads.badId",
            undefined,
            "Expected a tournament link or a numeric id",
          ),
        );
        return;
      }
      setParseError(null);
      setTourneyId(parsed);
    },
    [setTourneyId, t],
  );

  let status: ReactNode = null;
  if (tourneyId && tourney.error) {
    status = (
      <Alert color="red">
        {t(
          "blameThePads.loadFailed",
          undefined,
          "Couldn't load that tournament",
        )}
        : {tourney.error}
      </Alert>
    );
  } else if (tourney.data) {
    status = (
      <Alert color="green">
        {tourney.data.name}
        {tourney.data.events?.name ? ` — ${tourney.data.events.name}` : ""}
      </Alert>
    );
  }

  return (
    <form onSubmit={save}>
      <Text component="p">
        {formatMessage(
          {
            id: "blameThePads.explainer",
          },
          {
            siteLink: (
              <Anchor href="https://www.blamethepads.com/">
                Blame the Pads
              </Anchor>
            ),
          },
        )}
      </Text>
      <TextInput
        label={t("blameThePads.idLabel")}
        mb="sm"
        defaultValue={tourneyId ? String(tourneyId) : undefined}
        ref={inputRef}
        error={parseError}
        placeholder="https://www.blamethepads.com/tourney/123"
        onChange={() => setParseError(null)}
        rightSectionWidth={70}
        rightSection={
          <Button type="submit" size="compact-sm" variant="light">
            {t("blameThePads.save", undefined, "Save")}
          </Button>
        }
      />
      {status}
    </form>
  );
}

/**
 * Compact "drawing from X" line shown above the match list, with a pencil to
 * pick a different tournament. `rightElement` is pushed to the far edge of the
 * same row, so a caller's own control shares this line rather than taking
 * another one.
 */
export function BlameThePadsHeader(props: { rightElement?: ReactNode }) {
  const { t } = useIntl();
  const [tourneyId, setTourneyId] = useAtom(blameThePadsTourneyIdAtom);
  const [tourney] = useBlameThePadsTourney(tourneyId);
  if (!tourneyId) return null;
  // the pencil replaces what used to be a "change" text button, so the label it
  // carried has to survive as the icon's accessible name
  const changeLabel = t("blameThePads.change", undefined, "change");
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "4px",
        marginBottom: "10px",
      }}
    >
      <strong>{tourney.data?.name || `#${tourneyId}`}</strong>
      <ActionIcon
        variant="subtle"
        color="gray"
        aria-label={changeLabel}
        title={changeLabel}
        onClick={() => setTourneyId(null)}
      >
        <IconEdit size={16} />
      </ActionIcon>
      {props.rightElement && (
        <div style={{ marginLeft: "auto" }}>{props.rightElement}</div>
      )}
    </div>
  );
}
