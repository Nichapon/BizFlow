import { useEffect, useState } from "react";
import { api, authExpiredEventName, unwrap } from "./api/client";
import { AppShell } from "./components/layout/AppShell";
import { toNavItems, type ViewKey } from "./config/navigation";
import { I18nProvider, useI18n, type Language } from "./i18n";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { ApprovalMatrixPage } from "./pages/admin/ApprovalMatrixPage";
import { CompanyPage } from "./pages/admin/CompanyPage";
import { MenuPage } from "./pages/admin/MenuPage";
import { PermissionPage } from "./pages/admin/PermissionPage";
import { UsersPage } from "./pages/admin/UsersPage";
import { ProductImportPage } from "./pages/inventory/ProductImportPage";
import { ProductMasterPage } from "./pages/inventory/ProductMasterPage";
import { ProductPage } from "./pages/inventory/ProductPage";
import { ReCostNowPage } from "./pages/inventory/ReCostNowPage";
import { ReCostPendingPage } from "./pages/inventory/ReCostPendingPage";
import { ReCostSchedulePage } from "./pages/inventory/ReCostSchedulePage";
import { GoodsReceiptPage } from "./pages/Purchase/GoodsReceiptPage";
import { PurchaseOrderPage } from "./pages/Purchase/PurchaseOrderPage";
import { PurchaseOrderApprovePage } from "./pages/Purchase/PurchaseOrderApprovePage";
import { PurchaseRequestPage } from "./pages/Purchase/PurchaseRequestPage";
import { PurchaseRequestApprovePage } from "./pages/Purchase/PurchaseRequestApprovePage";

import { ReportPage } from "./pages/inventory/ReportPage";
import { StockPage } from "./pages/inventory/StockPage";
import { StockMovementPage } from "./pages/inventory/StockMovementPage";
import { WarehousePage } from "./pages/admin/WarehousePage";
import { BranchPage } from "./pages/admin/BranchPage";
import type {
  BranchItem,
  CompanyWithBranches,
} from "./components/layout/AppShell";
import type {
  PermissionAction,
  PermissionMenu,
  UserSession,
  BranchChoice,
} from "./types/models";

export function App() {
  const [session, setSession] = useState<UserSession | null>(() => {
    const raw = localStorage.getItem("bizflow.session");
    return raw ? (JSON.parse(raw) as UserSession) : null;
  });
  const [language, setLanguage] = useState<Language>(() =>
    localStorage.getItem("bizflow.language") === "th" ? "th" : "en",
  );
  const [view, setView] = useState<ViewKey>(
    () => localStorage.getItem("bizflow.view") || "DASHBOARD",
  );
  const [profileRequestId, setProfileRequestId] = useState(0);
  const [menus, setMenus] = useState<PermissionMenu[]>([]);
  const [menuError, setMenuError] = useState("");
  const [companiesWithBranches, setCompaniesWithBranches] = useState<
    CompanyWithBranches[]
  >([]);
  useEffect(() => {
    if (session) {
      localStorage.setItem("bizflow.session", JSON.stringify(session));
    } else {
      localStorage.removeItem("bizflow.session");
      localStorage.removeItem("bizflow.view");
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      localStorage.setItem("bizflow.view", view);
    }
  }, [session, view]);

  useEffect(() => {
    if (!session) return;

    api
      .get(`Admin/branches/${session.companyId}`)
      .then(unwrap<BranchItem[]>)
      .then((branches) => {
        const current = session.companies?.find(
          (c) => c.companyId === session.companyId,
        );
        if (current) {
          setCompaniesWithBranches([
            {
              ...current,
              branches: branches.map((b) => ({
                // ← map field ให้ตรง
                id: b.id,
                code: b.code,
                name: b.name,
              })),
            },
          ]);
        }
      });
  }, [session?.companyId]);

  useEffect(() => {
    localStorage.setItem("bizflow.language", language);
  }, [language]);

  useEffect(() => {
    const clearExpiredSession = () => setSession(null);
    window.addEventListener(authExpiredEventName, clearExpiredSession);
    return () =>
      window.removeEventListener(authExpiredEventName, clearExpiredSession);
  }, []);

  const loadMenus = async () => {
    setMenuError("");
    const rows = unwrap<PermissionMenu[]>(await api.get("/Permission/menus"));
    setMenus(rows);
    return rows;
  };

  useEffect(() => {
    if (!session) {
      setMenus([]);
      setMenuError("");
      return;
    }

    const loadMenuContext = async () => {
      await loadMenus();
      const permissions = unwrap<PermissionAction[]>(
        await api.get(`/Permission/users/${session.id}/permissions`),
      );
      setSession((current) =>
        current?.id === session.id
          ? {
              ...current,
              permissions,
            }
          : current,
      );
    };

    loadMenuContext().catch((error) => {
      setMenus([]);
      setMenuError(
        error instanceof Error
          ? error.message
          : "Cannot load menu from database",
      );
    });
  }, [session?.id]);

  if (!session) {
    return (
      <I18nProvider language={language} setLanguage={setLanguage}>
        <LoginPage onLogin={setSession} />
      </I18nProvider>
    );
  }

  const navItems = toNavItems(menus, session);

  return (
    <I18nProvider language={language} setLanguage={setLanguage}>
      <AppShell
        session={session}
        navItems={navItems}
        view={view}
        onViewChange={setView}
        onLogout={() => {
          void api.post("/Auth/logout").finally(() => setSession(null));
        }}
        onProfile={() => {
          setView("ADMIN_USERS");
          setProfileRequestId((current) => current + 1);
        }}
        companies={companiesWithBranches}
        currentBranch={companiesWithBranches
          .flatMap((c) => c.branches)
          .find((b) => b.id === session.branchId)}
        onChangeBranch={(branch) => {
          setSession((prev) =>
            prev
              ? {
                  ...prev,
                  branchId: branch.id,
                  branchCode: branch.code,
                }
              : prev,
          );
        }}
      >
        <AppContent
          session={session}
          view={view}
          profileRequestId={profileRequestId}
          menuError={menuError}
          onMenuChanged={() => void loadMenus()}
        />
      </AppShell>
    </I18nProvider>
  );
}

function AppContent({
  session,
  view,
  profileRequestId,
  menuError,
  onMenuChanged,
}: {
  session: UserSession;
  view: ViewKey;
  profileRequestId: number;
  menuError: string;
  onMenuChanged: () => void;
}) {
  const { t } = useI18n();

  return (
    <>
      {menuError && (
        <div className="company-message">
          Cannot load menu from database: {menuError}
        </div>
      )}
      {view === "DASHBOARD" && <DashboardPage session={session} />}
      {view === "ADMIN_USERS" && (
        <UsersPage
          session={session}
          profileUserId={session.id}
          profileRequestId={profileRequestId}
        />
      )}
      {view === "ADMIN_COMPANY" && <CompanyPage session={session} />}
      {view === "ADMIN_MENU" && (
        <MenuPage session={session} onMenuChanged={onMenuChanged} />
      )}
      {view === "APPROVAL_MATRIX" && <ApprovalMatrixPage session={session} />}
      {view === "ADMIN_PERMISSION" && <PermissionPage session={session} />}
      {view === "ADMIN_BRANCH" && <BranchPage session={session} />}

      {view === "WAREHOUSE" && <WarehousePage session={session} />}
      {view === "PRODUCT" && <ProductPage session={session} />}
      {view === "PRODUCT_IMPORT" && <ProductImportPage session={session} />}
      {view === "PRODUCT_UNIT" && (
        <ProductMasterPage masterType="unit" session={session} />
      )}
      {view === "PRODUCT_SIZE" && (
        <ProductMasterPage masterType="size" session={session} />
      )}
      {view === "PRODUCT_COLOR" && (
        <ProductMasterPage masterType="color" session={session} />
      )}
      {view === "PRODUCT_CATEGORY" && (
        <ProductMasterPage masterType="category" session={session} />
      )}
      {view === "PR" && <PurchaseRequestPage session={session} />}
      {view === "PO" && <PurchaseOrderPage session={session} />}
      {view === "GRN" && <GoodsReceiptPage session={session} />}
      {view === "OPENING_BALANCE" && <StockMovementPage session={session} movementType="OB" />}
      {view === "TRN" && <StockMovementPage session={session} movementType="TRN" />}
      {view === "ADJ" && <StockMovementPage session={session} movementType="ADJ" />}
      {view === "RECOST_SCHEDULE" && <ReCostSchedulePage session={session} />}
      {view === "RECOST_NOW" && <ReCostNowPage session={session} />}
      {view === "RECOST_PENDING" && <ReCostPendingPage session={session} />}
      {view === "STOCK" && <StockPage session={session} />}
      {view === "REPORT" && <ReportPage session={session} />}
      {view === "PRAPPROVE" && <PurchaseRequestApprovePage session={session} />}
      {view === "POAPPROVE" && <PurchaseOrderApprovePage session={session} />}
      {!menuError &&
        view !== "DASHBOARD" &&
        view !== "ADMIN_USERS" &&
        view !== "ADMIN_COMPANY" &&
        view !== "ADMIN_BRANCH" &&
        view !== "WAREHOUSE" &&
        view !== "ADMIN_MENU" &&
        view !== "APPROVAL_MATRIX" &&
        view !== "ADMIN_PERMISSION" &&
        view !== "PRODUCT" &&
        view !== "PRODUCT_IMPORT" &&
        view !== "PRODUCT_MASTER" &&
        view !== "PRODUCT_UNIT" &&
        view !== "PRODUCT_SIZE" &&
        view !== "PRODUCT_COLOR" &&
        view !== "PRODUCT_CATEGORY" &&
        view !== "PRAPPROVE" &&
        view !== "POAPPROVE" &&
        view !== "PR" &&
        view !== "PO" &&
        view !== "GRN" &&
        view !== "OPENING_BALANCE" &&
        view !== "TRN" &&
        view !== "ADJ" &&
        view !== "RECOST_SCHEDULE" &&
        view !== "RECOST_NOW" &&
        view !== "RECOST_PENDING" &&
        view !== "STOCK" &&
        view !== "REPORT" && (
          <div className="card">
            <strong>{view}</strong>
            <p className="muted">{t("page.unassigned")}</p>
          </div>
        )}
    </>
  );
}
