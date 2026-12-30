import "normalize.css";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/notifications/styles.css";

import { MantineProvider } from "@mantine/core";

import { UpdateManager } from "./update-manager";
import { IntlProviderWrapper } from "./intl-provider";
import { ThemeSyncWidget, useTheme } from "./theme-toggle";
import { Provider } from "react-redux";
import { createClientStore, useAppState } from "./state/store";
import { PartySocketManager } from "./party/client";

import {
  createBrowserRouter,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  useParams,
  Link,
  type RouteObject,
} from "react-router-dom";
import { nanoid } from "nanoid";
import { ClassicModeShell } from "./classic-mode";
import { useMemo } from "react";
import { NotificationHost } from "./notification-host";
import { theme as mantineTheme } from "./theme";
import { LegacyConfigRedirect } from "./settings/legacy-redirect";
import { KeyMapListener } from "./keymap/keymap-listener";

const loadSettings = () => import("./settings");

/** the sections of the settings page that both modes have */
const settingsRoutes: RouteObject[] = [
  {
    path: "configs",
    lazy: async () => ({ Component: (await loadSettings()).ConfigsPage }),
    children: [
      {
        path: ":configId",
        lazy: async () => ({ Component: (await loadSettings()).ConfigPane }),
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await loadSettings()).ConfigForm,
            }),
          },
          {
            path: "charts",
            lazy: async () => ({
              Component: (await import("./eligible-charts")).default,
            }),
          },
        ],
      },
    ],
  },
  {
    path: "event",
    lazy: async () => ({
      Component: (await loadSettings()).EventSettingsPage,
    }),
  },
  {
    path: "browser",
    lazy: async () => ({
      Component: (await loadSettings()).LocalSettingsPage,
    }),
  },
];

const routes: RouteObject[] = [
  {
    path: "/",
    Component: () => {
      return (
        <div style={{ padding: "1em" }}>
          <h1>DDR Tools Event Mode</h1>
          <h2 style={{ fontStyle: "italic" }}>Alpha Preview</h2>
          <p>
            You need to pick an event first. Would you like to:{" "}
            <Link to={`/e/${nanoid()}`}>Create New Event?</Link>
          </p>
          <p>
            Or... perhaps just use the app in{" "}
            <Link to="/classic">Classic Mode</Link>
          </p>
          <p>
            No idea what this is?{" "}
            <a href="https://youtu.be/4Gpj9jTNcfM">Here's a video</a> trying to
            explain how to use it!
          </p>
        </div>
      );
    },
  },
  {
    path: "classic",
    Component: ClassicModeShell,
    children: [
      {
        index: true,
        lazy: async () => {
          const mod = await import("./drawing-list");
          return { Component: mod.DrawingList };
        },
      },
      {
        path: "settings",
        lazy: async () => ({
          Component: (await loadSettings()).SettingsLayout,
        }),
        children: settingsRoutes,
      },
      { path: "config/:configId?", Component: LegacyConfigRedirect },
    ],
  },
  {
    path: "preview/:roomName",
    async loader(f) {
      const { roomName } = f.params;
      const mod = await import("./preview-mode/shell");
      return mod.PreviewShell.loader(roomName);
    },
    lazy: async () => {
      const mod = await import("./preview-mode/shell");
      return { Component: mod.PreviewShell };
    },
    children: [
      {
        index: true,
        lazy: async () => {
          const mod = await import("./preview-mode/shell");
          return { Component: mod.PreviewView };
        },
      },
    ],
  },
  {
    path: "e/:roomName",
    lazy: async () => ({
      Component: (await import("./tournament-mode")).TournamentModeAppShell,
    }),
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import("./tournament-mode")).TournamentModeAppMain,
        }),
      },
      {
        path: "settings",
        lazy: async () => ({
          Component: (await loadSettings()).SettingsLayout,
        }),
        children: [
          ...settingsRoutes,
          {
            path: "integrations",
            lazy: async () => ({
              Component: (await loadSettings()).IntegrationsPage,
            }),
          },
        ],
      },
      { path: "config/:configId?", Component: LegacyConfigRedirect },
      {
        path: "dash",
        lazy: async () => {
          const { Dashboard } = await import("./tournament-mode/dashboard");
          return { Component: Dashboard };
        },
      },
    ],
  },
  {
    path: "e/:roomName/obs-globals/:labelId",
    element: <ObsSource />,
    children: [
      {
        index: true,
        lazy: async () => {
          const { GlobalLabel } = await import("./obs-sources/text");
          return { Component: GlobalLabel };
        },
      },
    ],
  },
  {
    path: "e/:roomName/source",
    element: <ObsSource />,
    children: [
      {
        // the layout segment is optional; `drawn-charts` alone is the grid
        path: "drawn-charts/:layout?",
        lazy: async () => {
          const { DrawnCharts } = await import("./obs-sources/drawn-charts");
          return { Component: DrawnCharts };
        },
      },
      {
        path: "remaining-charts/:layout?",
        lazy: async () => {
          const { RemainingCharts } =
            await import("./obs-sources/drawn-charts");
          return { Component: RemainingCharts };
        },
      },
    ],
  },
  {
    path: "e/:roomName/cab/:cabId/source",
    element: <ObsSource />,
    children: [
      {
        path: "cards",
        lazy: async () => {
          const { CabCards } = await import("./obs-sources/cards");
          return { Component: CabCards };
        },
      },
      {
        path: "standings",
        lazy: async () => {
          const { CabStandings } = await import("./obs-sources/standings");
          return { Component: CabStandings };
        },
      },
      {
        path: "phase",
        lazy: async () => {
          const { PhaseName } = await import("./obs-sources/text");
          return { Component: PhaseName };
        },
      },
      {
        path: "title",
        lazy: async () => {
          const { CabTitle } = await import("./obs-sources/text");
          return { Component: CabTitle };
        },
      },
      {
        path: "players",
        lazy: async () => {
          const { CabPlayers } = await import("./obs-sources/text");
          return { Component: CabPlayers };
        },
      },
      {
        // the trailing segment is a comma separated field list, so a single
        // source can carry any mix of a player's info
        path: "player/:playerIndex/:fields?",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          const { toPlayerFields } =
            await import("./obs-sources/player-fields");
          return {
            Component: function PlayerSource() {
              const { playerIndex, fields } = useParams();
              return (
                <CabPlayer p={+playerIndex!} fields={toPlayerFields(fields)} />
              );
            },
          };
        },
      },
      {
        path: "p1",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          return { element: <CabPlayer p={1} /> };
        },
      },
      {
        path: "p1-name",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          return { element: <CabPlayer p={1} fields={["name"]} /> };
        },
      },
      {
        path: "p1-score",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          return { element: <CabPlayer p={1} fields={["score"]} /> };
        },
      },
      {
        path: "p2",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          return { element: <CabPlayer p={2} /> };
        },
      },
      {
        path: "p2-name",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          return { element: <CabPlayer p={2} fields={["name"]} /> };
        },
      },
      {
        path: "p2-score",
        lazy: async () => {
          const { CabPlayer } = await import("./obs-sources/text");
          return { element: <CabPlayer p={2} fields={["score"]} /> };
        },
      },
    ],
  },
];

/**
 * Pages all scroll the document, so without this each would open at wherever
 * the last one was scrolled to. Going back returns to where you were.
 */
function RouterRoot() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

const router = createBrowserRouter([
  { Component: RouterRoot, children: routes },
]);

function ObsSource() {
  const params = useParams<"roomName" | "cabId">();
  const store = useMemo(() => createClientStore(), []);
  if (!params.roomName) {
    return null;
  }
  return (
    <Provider store={store}>
      <PartySocketManager roomName={params.roomName}>
        <ObsStyles />
        <Outlet />
      </PartySocketManager>
    </Provider>
  );
}

function ObsStyles() {
  const cssText = useAppState((s) => s.event.obsCss);
  return <style>{cssText}</style>;
}

export function App() {
  const theme = useTheme();
  return (
    <MantineProvider theme={mantineTheme} forceColorScheme={theme}>
      <IntlProviderWrapper>
        <ThemeSyncWidget />
        <KeyMapListener />
        <UpdateManager />
        <RouterProvider router={router} />
        <NotificationHost />
      </IntlProviderWrapper>
    </MantineProvider>
  );
}
