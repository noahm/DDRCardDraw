import {
  ActionIcon,
  Card,
  Loader,
  Pagination,
  Skeleton,
  Text,
} from "@mantine/core";
import { useState } from "react";
import {
  useStartggGroups,
  useStartggMatches,
  useStartggPhases,
} from "./startgg-gql";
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
  // a free-for-all group is also a set, but belongs to the gauntlet picker
  const matches = event?.sets?.nodes?.filter(
    (m) => m?.phaseGroup?.phase?.bracketType !== "ELIMINATION_ROUNDS",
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
  onPickMatch?(this: void, match: PickedMatch): void;
}) {
  const [resp, refetch] = useStartggPhases();
  const event = resp.data?.event;
  const phases = event?.phases?.filter(
    (p) => p?.bracketType === "CUSTOM_SCHEDULE",
  );
  const freeForAllIds =
    event?.phases?.flatMap((p) =>
      p?.bracketType === "ELIMINATION_ROUNDS" && p.id ? [p.id] : [],
    ) ?? [];
  const [page, setPage] = useState(1);
  const [groupsResp, refetchGroups] = useStartggGroups(freeForAllIds, page);
  const fetching = resp.fetching || groupsResp.fetching;
  const reloadButton = (
    <ActionIcon
      variant="default"
      size={36}
      aria-label="Refresh"
      onClick={() => {
        refetch({ requestPolicy: "network-only" });
        if (freeForAllIds.length) {
          refetchGroups({ requestPolicy: "network-only" });
        }
      }}
    >
      {fetching ? <Loader size={20} /> : <IconRefresh size={20} />}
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
  if (!phases.length && !freeForAllIds.length)
    return (
      <div>{reloadButton} no free-for-all or custom schedule phases found</div>
    );

  return (
    <div>
      {reloadButton}
      {!!freeForAllIds.length && (
        <FreeForAllGroups
          resp={groupsResp}
          page={page}
          onPageChange={setPage}
          onPickMatch={props.onPickMatch}
        />
      )}
      {phases
        .filter((p) => !!p)
        .map((phase) => (
          <GauntletCard
            key={phase.id!}
            id={phase.id!}
            title={phase.name || "???"}
            phaseName={phase.name || ""}
            players={
              phase.seeds?.nodes?.flatMap((seed) =>
                playersFromEntrant(seed?.entrant),
              ) || []
            }
            onPickMatch={props.onPickMatch}
          />
        ))}
    </div>
  );
}

function FreeForAllGroups(props: {
  resp: ReturnType<typeof useStartggGroups>[0];
  page: number;
  onPageChange(this: void, page: number): void;
  onPickMatch?(this: void, match: PickedMatch): void;
}) {
  const { data, error, fetching } = props.resp;
  const sets = data?.event?.sets;
  if (error) {
    return <div>couldn't load groups: {error.message}</div>;
  }
  if (!sets) {
    return fetching ? (
      <LoadingCard>loading content for a gauntlet</LoadingCard>
    ) : null;
  }
  // start.gg's own filter runs up to a minute behind, and still returns a group
  // that was only just completed (3)
  const groups =
    sets.nodes?.filter((s) => !!s).filter((s) => s.state !== 3) ?? [];
  // never fewer than the page being shown, so that finishing the last heats on
  // it still leaves a way back
  const totalPages = Math.max(sets.pageInfo?.totalPages ?? 1, props.page);
  return (
    <>
      {!groups.length && (
        <div>no unfinished groups found, is the bracket started?</div>
      )}
      {groups.map((group) => (
        <GauntletCard
          key={group.id!}
          id={group.id!}
          title={`${group.fullRoundText || "???"} - Group ${group.identifier}`}
          phaseName={group.phaseGroup?.phase?.name || ""}
          players={
            group.slots?.flatMap((slot) => playersFromEntrant(slot?.entrant)) ||
            []
          }
          // a slot fed by an earlier group stays empty until that one is final
          waiting={group.slots?.some(
            (slot) => slot?.prereqType === "set" && !slot.entrant,
          )}
          onPickMatch={props.onPickMatch}
        />
      ))}
      {totalPages > 1 && (
        <Pagination
          value={props.page}
          onChange={props.onPageChange}
          total={totalPages}
        />
      )}
    </>
  );
}

/** the player to list for a start.gg entrant, or none for an empty spot */
function playersFromEntrant(
  entrant:
    | ({ id?: string | null; name?: string | null } & Parameters<
        typeof inferPronouns
      >[0])
    | null
    | undefined,
): Player[] {
  if (!entrant?.id || !entrant.name) return [];
  return [
    {
      id: entrant.id,
      name: inferShortname(entrant.name),
      pronouns: inferPronouns(entrant),
    },
  ];
}

/** one start.gg heat, which can be drawn for once and only when it's full */
function GauntletCard(props: {
  id: string;
  title: string;
  phaseName: string;
  players: Player[];
  waiting?: boolean;
  onPickMatch?(this: void, match: PickedMatch): void;
}) {
  const { id, title, phaseName, players, waiting } = props;
  const used = useAppState(associatedMatchIds).includes(`startgg:${id}`);
  const disabled = used || waiting;
  const names = players.map((p) => p.name);
  if (waiting) names.push("waiting on earlier groups");
  return (
    <Card
      withBorder
      my="xs"
      padding="sm"
      style={{
        opacity: disabled ? 0.5 : undefined,
        cursor: disabled ? undefined : "pointer",
      }}
      onClick={
        disabled
          ? undefined
          : () =>
              props.onPickMatch?.({
                provider: "startgg",
                title,
                players,
                id,
                subtype: "gauntlet",
                phaseName,
              })
      }
    >
      <Text component="p" my={0}>
        <strong>{title}</strong> ({names.join(", ")})
      </Text>
    </Card>
  );
}
