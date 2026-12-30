import { Accordion } from "@mantine/core";
import { lazy, Suspense, useState } from "react";
import { DelayedSpinner } from "../common-components/delayed-spinner";
import { useAtomValue } from "jotai";
import { startggEventSlug, startggKeyAtom } from "../startgg-gql";
import { StartggCredsManager } from "../startgg-gql/components";
import { blameThePadsEnabled } from "../blame-the-pads/config";

// shares the Blame the Pads chunk with the New Draw dialog's tab, so neither
// pulls @supabase/supabase-js into the main bundle
const BlameThePadsPicker = lazy(() =>
  import("../blame-the-pads/components").then((m) => ({
    default: m.BlameThePadsPicker,
  })),
);

export function PlayerNamesControls() {
  const apiKey = useAtomValue(startggKeyAtom);
  const eventSlug = useAtomValue(startggEventSlug);
  // Accordion.Panel keeps its children mounted once rendered, so gate the
  // Blame the Pads on the section actually being opened rather than let it
  // pull down the supabase chunk for anyone who visits this page.
  const [openSection, setOpenSection] = useState<string | null>(
    !apiKey || !eventSlug ? "creds" : null,
  );
  return (
    <Accordion
      variant="contained"
      value={openSection}
      onChange={setOpenSection}
      style={{ maxWidth: "50em" }}
    >
      <Accordion.Item value="creds">
        <Accordion.Control>start.gg</Accordion.Control>
        <Accordion.Panel>
          <StartggCredsManager />
        </Accordion.Panel>
      </Accordion.Item>
      {blameThePadsEnabled && (
        <Accordion.Item value="blame-the-pads">
          <Accordion.Control>Blame the Pads</Accordion.Control>
          <Accordion.Panel>
            {openSection === "blame-the-pads" && (
              <Suspense fallback={<DelayedSpinner />}>
                <BlameThePadsPicker />
              </Suspense>
            )}
          </Accordion.Panel>
        </Accordion.Item>
      )}
    </Accordion>
  );
}

export function inferShortname(name: string): string;
export function inferShortname(
  name: string | null | undefined,
): string | undefined;
export function inferShortname(name: string | null | undefined) {
  if (!name) return;
  const namePieces = name.split(" | ");
  return namePieces.length >= 1 ? namePieces[namePieces.length - 1] : undefined;
}
