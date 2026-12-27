import { routePartykitRequest } from "partyserver";
import { withHashedAdminKey } from "./admin-key";
import { routeApiRequest } from "./api";

export { Main } from "./server";

declare global {
  // augmenting the workers runtime's own global namespace, which partyserver
  // reads the env type from
  // oxlint-disable-next-line typescript/no-namespace
  namespace Cloudflare {
    interface Env {
      Main: DurableObjectNamespace<import("./server").Main>;
      /** off-box room snapshots, see `snapshot-store.ts` */
      SNAPSHOTS?: R2Bucket;
    }
  }
  type Env = Cloudflare.Env;
}

/** the web app is served from another origin, and creates rooms with a JSON POST */
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (
      (await routeApiRequest(request, env)) ??
      (await routePartykitRequest(request, env, {
        cors: CORS_HEADERS,
        onBeforeConnect: withHashedAdminKey,
      })) ??
      new Response("Not found", { status: 404 })
    );
  },
} satisfies ExportedHandler<Env>;
