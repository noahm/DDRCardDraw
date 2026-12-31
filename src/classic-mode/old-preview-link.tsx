import { useEffect, useRef } from "react";
import {
  type LoaderFunctionArgs,
  useLoaderData,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { getPartyState } from "../party/host";
import { applyMigrations } from "../state/migrations";
import type { AppState } from "../state/root-reducer";
import { useCopyConfigsToLocal } from "./use-copy-configs";

export async function loadPreviewedEvent({ params }: LoaderFunctionArgs) {
  const state = await getPartyState(params.roomName!);
  applyMigrations(state);
  return state;
}

/**
 * Where links to preview an event's configs used to lead. Those were given to
 * players to try the configs out, so that's what they still do. They can't go
 * to the event instead: for one without an admin key, that would hand every
 * player the means to change it.
 */
export function OldPreviewLink() {
  const state = useLoaderData() as AppState;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const copyConfigs = useCopyConfigsToLocal();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const copied = copyConfigs(state, {
      select: searchParams.get("configId") ?? undefined,
      replace: true,
    });
    // there's nothing to see here, even for someone who calls the copy off
    if (!copied) navigate("/", { replace: true });
  }, [state, searchParams, navigate, copyConfigs]);
  return null;
}
