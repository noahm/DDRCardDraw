import * as OfflinePluginRuntime from "@lcdp/offline-plugin/runtime";
import { useEffect } from "react";
import { Button, Stack } from "@mantine/core";
import { notify } from "./notify";
import { useIntl } from "./hooks/useIntl";
import { IconHistory } from "@tabler/icons-react";
import { isSourcePage } from "./obs-sources/is-source-page";

const UPDATE_NOTIFICATION = "app-update";

/** coming back to the app checks for an update, at most this often */
const MIN_CHECK_INTERVAL = 5 * 60 * 1000;

/** a page that's left open checks for an update this often */
const CHECK_INTERVAL = 15 * 60 * 1000;

/** the entry script's name has a hash covering everything in the build */
const ENTRY_SCRIPT = /\/main\.\w+\.js/;

function getRunningBuild() {
  for (const script of document.scripts) {
    const match = ENTRY_SCRIPT.exec(script.src);
    if (match) return match[0];
  }
}

/**
 * The build a reload would get, or undefined if that can't be determined. The
 * service worker keeps this page as `/`, so asking for it by name always goes
 * to the network rather than getting an old copy back.
 */
async function getDeployedBuild() {
  try {
    const response = await fetch("/index.html", { cache: "no-store" });
    if (!response.ok) return;
    return ENTRY_SCRIPT.exec(await response.text())?.[0];
  } catch {
    // offline, so there's nothing newer to offer
  }
}

/**
 * Offers a reload once there's a newer build than the one that's running.
 *
 * A new service worker isn't enough to go on. It's network-first, so a page
 * that was just loaded is already the latest, and the worker that installs
 * behind it is only there to keep a copy for offline use.
 */
export function UpdateManager() {
  const { t } = useIntl();
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;

    const runningBuild = getRunningBuild();
    let offeredBuild = runningBuild;
    let lastCheck = Date.now();

    async function offerNewBuild() {
      // a stream source only updates when somebody asks for it on the stream
      // dashboard, which reaches it through the event's connection
      if (isSourcePage()) return;
      const build = await getDeployedBuild();
      // each build is only offered once, so dismissing it sticks
      if (!runningBuild || !build || build === offeredBuild) return;
      offeredBuild = build;
      // rolled back to what's already running
      if (build === runningBuild) {
        notify.hide(UPDATE_NOTIFICATION);
        return;
      }
      notify.show({
        id: UPDATE_NOTIFICATION,
        intent: "success",
        icon: <IconHistory />,
        autoClose: false,
        message: (
          <Stack gap="xs" align="flex-start">
            <span>{t("updateReady")}</span>
            <Button
              size="compact-sm"
              variant="white"
              color="green"
              onClick={() => window.location.reload()}
            >
              {t("applyUpdate")}
            </Button>
          </Stack>
        ),
      });
    }

    OfflinePluginRuntime.install({
      onUpdateReady: () => OfflinePluginRuntime.applyUpdate(),
      // the plugin's `autoUpdate` looks for a new worker every hour
      onUpdated: () => void offerNewBuild(),
    });

    // The worker only announces a build once, and the check that follows can
    // fail or be served the old page. An OBS dock never goes out of view, so
    // without another look it would stay on the old build.
    const checkTimer = setInterval(() => void offerNewBuild(), CHECK_INTERVAL);

    // timers don't run while a phone is asleep or the app is in the background,
    // so an hourly check alone can miss an update for as long as that lasts
    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastCheck < MIN_CHECK_INTERVAL) return;
      lastCheck = Date.now();
      OfflinePluginRuntime.update();
      void offerNewBuild();
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(checkTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);

  return null;
}
