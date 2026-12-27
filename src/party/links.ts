import { nanoid } from "nanoid";

const ADMIN_FRAGMENT = "#admin=";

export function newAdminKey() {
  return nanoid(32);
}

/** the admin key in a link's fragment, if it is an admin link */
export function adminKeyFromHash(hash: string): string | undefined {
  if (!hash.startsWith(ADMIN_FRAGMENT)) return undefined;
  return hash.slice(ADMIN_FRAGMENT.length) || undefined;
}

export function observerPath(roomName: string) {
  return `/e/${encodeURIComponent(roomName)}`;
}

export function observerLink(roomName: string) {
  return new URL(observerPath(roomName), document.location.origin).href;
}

/**
 * The key goes in the fragment because browsers keep that to themselves: it
 * isn't in the request for the page, or in a referrer.
 */
export function adminLink(roomName: string, adminKey: string, subpath = "") {
  return `${observerLink(roomName)}${subpath}${ADMIN_FRAGMENT}${adminKey}`;
}
