import { Provider as ReduxProvider } from "react-redux";
import { Header } from "../header";
import { createClientStore } from "../state/store";
import { Outlet } from "react-router-dom";
import { ClassicModeContext } from "../common-components/app-mode";
import { LocalStorageManager } from "./localstorage-manager";
import { InitialConfig } from "./initial-config";
import { useMemo } from "react";
import { loadLocalState } from "../state/localstorage";
import { CustomDataDialog } from "../custom-data-import";
import { DropHandler } from "../drop-handler";

export function ClassicModeShell() {
  const store = useMemo(() => createClientStore(loadLocalState()), []);
  return (
    <ReduxProvider store={store}>
      <LocalStorageManager />
      <InitialConfig />
      <ClassicModeContext>
        <Header />
        <Outlet />
        <CustomDataDialog />
        <DropHandler />
      </ClassicModeContext>
    </ReduxProvider>
  );
}
