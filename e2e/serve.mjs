// @ts-check
/**
 * Serves the production build in dist-e2e the way hosting does: real files as
 * they are, and index.html for every page url.
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../dist-e2e", import.meta.url));
const PORT = Number(process.env.PORT || 8090);

/** @type {Record<string, string>} */
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

createServer(async (req, res) => {
  const pathname = decodeURIComponent(
    new URL(req.url || "/", "http://localhost").pathname,
  );
  let file = join(ROOT, normalize(pathname));
  const isFile = await stat(file).then(
    (s) => s.isFile(),
    () => false,
  );
  if (!isFile) {
    if (extname(pathname)) {
      res.writeHead(404).end();
      return;
    }
    file = join(ROOT, "index.html");
  }
  res.writeHead(200, {
    "content-type": TYPES[extname(file)] || "application/octet-stream",
    // Not `no-store`: the service worker requests everything before reading any
    // of it, and unread responses only make way for more if they can be cached.
    "cache-control": "no-cache",
  });
  createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`serving ${ROOT} on :${PORT}`));
