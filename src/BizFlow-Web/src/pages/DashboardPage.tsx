import { useI18n } from "../i18n";
import type { UserSession } from "../types/models";

type DashboardPageProps = {
  session: UserSession;
};

export function DashboardPage({ session }: DashboardPageProps) {
  const { t } = useI18n();

  return (
    <div className="grid three">
      <div className="card stat">
        <span className="muted">{t("dashboard.company")}</span>
        <strong>{session.companyCode || session.companyId}</strong>
        <span>{session.companyName}</span>
      </div>
      <div className="card stat">
        <span className="muted">{t("dashboard.flow")}</span>
        <strong>{t("dashboard.flowTitle")}</strong>
        <span>{t("dashboard.flowText")}</span>
      </div>
      <div className="card stat">
        <span className="muted">{t("dashboard.permissions")}</span>
        <strong>{session.permissions.length}</strong>
        <span>{t("dashboard.permissionText")}</span>
      </div>
    </div>
  );
}
