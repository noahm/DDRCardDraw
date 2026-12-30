import { isObsBrowserSource } from "../theme-toggle";

/** the routes in app.tsx made for showing on a stream */
const SOURCE_PATH = /^\/e\/[^/]+\/(?:source|obs-globals|cab\/[^/]+\/source)\//;

/**
 * Whether this page is showing on a stream, so shouldn't change or put anything
 * on screen of its own accord. True for any page OBS is using as a browser
 * source, and for the source pages wherever they're open, since other streaming
 * software can use them too. An OBS dock is not one; somebody is working in it.
 */
export function isSourcePage() {
  return isObsBrowserSource() || SOURCE_PATH.test(window.location.pathname);
}
