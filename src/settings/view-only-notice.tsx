import { IconEye } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { EmptyState } from "../common-components/empty-state";
import { useAppHomePath } from "../hooks/useAppBasePath";
import { useIntl } from "../hooks/useIntl";

/** what an observer finds at the address of a page that's all about editing */
export function ViewOnlyNotice() {
  const { t } = useIntl();
  return (
    <EmptyState
      icon={<IconEye size={48} />}
      title={t("access.viewOnly")}
      description={t("access.viewOnlySettings")}
      action={<Link to={useAppHomePath()}>{t("access.backToEvent")}</Link>}
    />
  );
}
