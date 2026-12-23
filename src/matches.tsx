import { ActionIcon, Card, Loader, Skeleton, Text } from "@mantine/core";
import { useStartggMatches, useStartggPhases } from "./startgg-gql";
import { createAppSelector, useAppState } from "./state/store";
import { inferShortname } from "./controls/player-names";
import { IconRefresh } from "@tabler/icons-react";
import { externalMatchKey, isExternalMeta, Player } from "./models/Drawing";

export interface PickedMatch {
  /** which bracket service this match came from */
  provider: "startgg" | "piu";
  title: string;
  players: Player[];
  id: string;
  subtype: "versus" | "gauntlet";
  phaseName: string;
  /** piu only: the Blame the Pads tournament this match belongs to */
  tourneyId?: string;
  /**
   * piu gauntlets only: points per finishing place, read off the round. Absent
   * for head to head matches, which score by per-chart wins instead.
   */
  pointsPerPlace?: number[];
}

/**
 * start.gg publishes pronouns per-user, so a team entrant can carry more than
 * one. Use the first pronoun anybody on the entrant has set, if any.
 */
function inferPronouns(entrant: {
  participants?: Array<{
    user?: { genderPronoun?: string | null } | null;
  } | null> | null;
}) {
  return (
    entrant.participants?.find((p) => p?.user?.genderPronoun)?.user
      ?.genderPronoun || undefined
  );
}

/**
 * Keys of every match already drawn for, so pickers can dim them. Namespaced by
 * provider because ids are only unique within one service.
 */
export const associatedMatchIds = createAppSelector(
  [(s) => s.drawings.entities],
  (entities) => {
    return Object.values(entities).flatMap((drawing) => {
      if (isExternalMeta(drawing.meta)) return externalMatchKey(drawing.meta);
      return [];
    });
  },
);

export function LoadingCard({ children }: { children: string }) {
  return (
    <Card withBorder my="xs">
      <Skeleton>
        <p>{children}</p>
      </Skeleton>
    </Card>
  );
}

export function MatchPicker(props: { onPickMatch?(match: PickedMatch): void }) {
  const [resp, refetch] = useStartggMatches();
  const existingMatches = useAppState(associatedMatchIds);
  const event = resp.data?.event;
  const matches = event?.sets?.nodes;
  const reloadButton = (
    <ActionIcon
      variant="default"
      size={36}
      aria-label="Refresh"
      onClick={() => refetch({ requestPolicy: "network-only" })}
    >
      {resp.fetching ? <Loader size={20} /> : <IconRefresh size={20} />}
    </ActionIcon>
  );
  if (!event) {
    return (
      <div>
        {reloadButton} startgg didn't have an event for the current slug
      </div>
    );
  }
  if (!matches) {
    if (resp.fetching) {
      return (
        <div>
          {reloadButton}
          <LoadingCard>loading content for a match</LoadingCard>
          <LoadingCard>loading content for a match</LoadingCard>
          <LoadingCard>loading content for a match</LoadingCard>
        </div>
      );
    } else {
      return <div>{reloadButton} startgg didn't respond matches</div>;
    }
  }
  if (!matches.length)
    return <div>{reloadButton} no un-settled matches found</div>;

  return (
    <div>
      {reloadButton}
      {matches
        .filter((m) => !!m)
        .map((match) => {
          const titlePieces: string[] = [match.fullRoundText || "???"];
          if ((match.phaseGroup?.phase?.groupCount || 0) > 1) {
            titlePieces.unshift(`Group ${match.phaseGroup?.displayIdentifier}`);
          }
          if (match.phaseGroup?.phase?.name) {
            titlePieces.unshift(match.phaseGroup.phase.name);
          }
          const title = titlePieces.join(" - ");

          const p1 = inferShortname(match.slots![0]?.entrant?.name);
          const p2 = inferShortname(match.slots![1]?.entrant?.name);
          const matchUsed = existingMatches.includes(`startgg:${match.id!}`);
          return (
            <Card
              key={match.id!}
              withBorder
              my="xs"
              padding="sm"
              style={{
                opacity: matchUsed ? 0.5 : undefined,
                cursor: matchUsed ? undefined : "pointer",
              }}
              onClick={
                matchUsed
                  ? undefined
                  : () =>
                      props.onPickMatch?.({
                        provider: "startgg",
                        title,
                        players: match.slots!.map((slot) => ({
                          id: slot!.entrant!.id!,
                          name: inferShortname(slot!.entrant!.name)!,
                          pronouns: inferPronouns(slot!.entrant!),
                        })),
                        id: match.id!,
                        subtype: "versus",
                        phaseName: match.phaseGroup?.phase?.name || "",
                      })
              }
            >
              <Text component="p" my={0}>
                <strong>{title}</strong> - {p1 || <em>TBD</em>} vs{" "}
                {p2 || <em>TBD</em>}
              </Text>
            </Card>
          );
        })}
    </div>
  );
}

export function GauntletPicker(props: {
  onPickMatch?(match: PickedMatch): void;
}) {
  const [resp, refetch] = useStartggPhases();
  const existingMatches = useAppState(associatedMatchIds);
  const event = resp.data?.event;
  const phases = event?.phases?.filter(
    (p) => p?.bracketType === "CUSTOM_SCHEDULE",
  );
  const reloadButton = (
    <ActionIcon
      variant="default"
      size={36}
      aria-label="Refresh"
      onClick={() => refetch({ requestPolicy: "network-only" })}
    >
      {resp.fetching ? <Loader size={20} /> : <IconRefresh size={20} />}
    </ActionIcon>
  );
  if (!event) {
    return (
      <div>
        {reloadButton} startgg didn't have an event for the current slug
      </div>
    );
  }
  if (!phases) {
    if (resp.fetching) {
      return (
        <div>
          {reloadButton}
          <LoadingCard>loading content for a gauntlet</LoadingCard>
          <LoadingCard>loading content for a gauntlet</LoadingCard>
          <LoadingCard>loading content for a gauntlet</LoadingCard>
        </div>
      );
    } else {
      return <div>{reloadButton} startgg didn't respond with phases</div>;
    }
  }
  if (!phases.length)
    return <div>{reloadButton} no phases with custom schedule found</div>;

  return (
    <div>
      {reloadButton}
      {phases
        .filter((p) => !!p)
        .map((phase) => {
          const title = phase.name || "???";
          const entrants =
            phase.seeds?.nodes?.flatMap((seed) => {
              if (
                !seed ||
                !seed.entrant ||
                !seed.entrant.name ||
                !seed.entrant.id
              ) {
                return [];
              }
              return {
                name: inferShortname(seed.entrant.name),
                id: seed.entrant.id,
                pronouns: inferPronouns(seed.entrant),
              };
            }) || [];
          const matchUsed = existingMatches.includes(`startgg:${phase.id!}`);
          return (
            <Card
              key={phase.id!}
              withBorder
              my="xs"
              padding="sm"
              style={{
                opacity: matchUsed ? 0.5 : undefined,
                cursor: matchUsed ? undefined : "pointer",
              }}
              onClick={
                matchUsed
                  ? undefined
                  : () =>
                      props.onPickMatch?.({
                        provider: "startgg",
                        title,
                        players: entrants,
                        id: phase.id!,
                        subtype: "gauntlet",
                        phaseName: phase.name || "",
                      })
              }
            >
              <Text component="p" my={0}>
                <strong>{title}</strong> (
                {entrants.map((e) => e.name).join(", ")})
              </Text>
            </Card>
          );
        })}
    </div>
  );
}
