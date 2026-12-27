/**
 * Set in a socket's url by a client that holds an admin key and is about to
 * send it. The key itself stays out of the url, which ends up in request logs.
 *
 * The server serves such a client nothing until the key arrives, rather than
 * starting it off as an observer on every reconnect.
 */
export const AUTH_FLAG_PARAM = "auth";

const MIN_KEY_LENGTH = 16;
const MAX_KEY_LENGTH = 128;

export function isAcceptableAdminKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= MIN_KEY_LENGTH &&
    value.length <= MAX_KEY_LENGTH
  );
}

/** the only form in which a room keeps its key */
export async function hashAdminKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
