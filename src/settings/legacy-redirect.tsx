import { Navigate, useParams } from "react-router-dom";
import { useAppBasePath } from "../hooks/useAppBasePath";

/** keeps links to the old `config/:configId?` page working */
export function LegacyConfigRedirect() {
  const { configId } = useParams<"configId">();
  const root = `${useAppBasePath()}/settings`;
  if (!configId) {
    return <Navigate to={root} replace />;
  }
  // the event's settings used to sit among the configs under this id
  if (configId === "global") {
    return <Navigate to={`${root}/event`} replace />;
  }
  return <Navigate to={`${root}/configs/${configId}`} replace />;
}
