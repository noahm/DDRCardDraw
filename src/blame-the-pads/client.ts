import { createClient } from "@supabase/supabase-js";
import { blameThePadsCredentials } from "./config";
import type { Database } from "./database.types";

/**
 * Read-only client for the Blame the Pads Supabase project.
 *
 * Credentials come from ./config, which is deliberately importable on its own:
 * this module pulls in @supabase/supabase-js, so it is only reached through a
 * lazily loaded chunk.
 *
 * Null when the build had no credentials, so the UI can say "not configured"
 * instead of throwing at import time.
 */
export const blameThePadsClient = buildClient();

function buildClient() {
  if (!blameThePadsCredentials) {
    return null;
  }
  const { url, anonKey } = blameThePadsCredentials;
  return createClient<Database>(url, anonKey, {
    // nothing in this app ever signs in to Blame the Pads, and persisting a
    // session would collide with the partykit client's storage keys
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
