/**
 * Shared between the Worker entry and the room: how a caller proves it may
 * change a protected room. Only the key's hash ever reaches the room, its
 * storage, or R2.
 */

/** query param a client puts its admin key in when opening a room's socket */
export const ADMIN_KEY_PARAM = "key";

/**
 * Carries the presented key's hash from the Worker to the room. Only
 * trustworthy because {@link withHashedAdminKey} always discards whatever the
 * client sent under this name.
 */
export const ADMIN_KEY_HASH_HEADER = "x-ddr-admin-key-hash";

const MIN_KEY_LENGTH = 16;
const MAX_KEY_LENGTH = 128;

export function isAcceptableAdminKey(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= MIN_KEY_LENGTH &&
    value.length <= MAX_KEY_LENGTH
  );
}

export async function hashAdminKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Swap the admin key in a socket request's url for its hash in a header.
 *
 * Done out here, before the room sees the request, because hashing is async
 * and the room's `onConnect` must not be: a broadcast slipping in during an
 * await would reach the client ahead of its roomstate.
 */
export async function withHashedAdminKey(request: Request): Promise<Request> {
  const url = new URL(request.url);
  const key = url.searchParams.get(ADMIN_KEY_PARAM);
  url.searchParams.delete(ADMIN_KEY_PARAM);
  const forwarded = new Request(url, request);
  forwarded.headers.delete(ADMIN_KEY_HASH_HEADER);
  if (isAcceptableAdminKey(key)) {
    forwarded.headers.set(ADMIN_KEY_HASH_HEADER, await hashAdminKey(key));
  }
  return forwarded;
}
