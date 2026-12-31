// @ts-check
/**
 * Preloaded into an import script to answer its requests from the `routes` a
 * test wrote down, so that scripts run exactly as they do for real but never
 * reach the network. Anything not planned for gets a 404 and is logged.
 */
import { appendFileSync, readFileSync } from "node:fs";

const { ROUTES_FILE, UNEXPECTED_FILE } = process.env;
if (!ROUTES_FILE || !UNEXPECTED_FILE) {
  throw new Error("mock-fetch needs ROUTES_FILE and UNEXPECTED_FILE");
}

/** @type {Record<string, string>} url to the file with its response body */
const routes = JSON.parse(readFileSync(ROUTES_FILE, "utf-8"));

globalThis.fetch = async (input) => {
  const url = input instanceof Request ? input.url : String(input);
  const file = routes[url];
  if (!file) {
    appendFileSync(UNEXPECTED_FILE, `${url}\n`);
    return new Response("not found", { status: 404 });
  }
  return new Response(readFileSync(file));
};
