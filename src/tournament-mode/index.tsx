import { Provider as ReduxProvider } from "react-redux";
import { Outlet, useParams } from "react-router-dom";
import { Provider as UrqlProvider } from "urql";
import { Header } from "../header";
import { PartySocketManager } from "../party/client";
import { urqlClient } from "../startgg-gql";
import { CabManagement } from "./cab-management";
import { MainView } from "./main-view";
import { createClientStore } from "../state/store";
import { useMemo } from "react";
import { useRoomAdminKey } from "../party/use-room-admin-key";
import { EditorGated } from "../party/access";
import { CustomDataDialog } from "../custom-data-import";
import { DropHandler } from "../drop-handler";

export function TournamentModeAppShell() {
  const { roomName } = useParams<"roomName">();
  if (!roomName) {
    return null;
  }
  // keyed so that going straight from one event to another starts clean,
  // rather than showing the first one's contents until the second connects
  return <EventRoom key={roomName} roomName={roomName} />;
}

function EventRoom({ roomName }: { roomName: string }) {
  const store = useMemo(() => createClientStore(), []);
  const { adminKey, onAccess } = useRoomAdminKey(roomName);
  return (
    <ReduxProvider store={store}>
      <PartySocketManager
        // a different key means a new connection by choice, which shouldn't be
        // reported as having lost the old one
        key={adminKey}
        roomName={roomName}
        adminKey={adminKey}
        onAccess={onAccess}
      >
        <UrqlProvider value={urqlClient}>
          <Header />
          <Outlet />
          <CustomDataDialog />
          <EditorGated>
            <DropHandler />
          </EditorGated>
        </UrqlProvider>
      </PartySocketManager>
    </ReduxProvider>
  );
}

export function TournamentModeAppMain() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        justifyContent: "stretch",
        flex: "1 1 0px",
        overflow: "hidden",
      }}
    >
      <CabManagement />
      <MainView />
    </div>
  );
}
