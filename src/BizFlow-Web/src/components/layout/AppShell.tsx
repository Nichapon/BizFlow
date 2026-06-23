import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  KeyRound,
  Languages,
  LogOut,
  Settings,
  UserPen,
  GitBranch,
  Building2,
  Check,
} from "lucide-react";
import type { NavItem, ViewKey } from "../../config/navigation";
import { useI18n } from "../../i18n";
import type { Branch, UserSession, BranchChoice } from "../../types/models";

type AppShellProps = {
  children: React.ReactNode;
  session: UserSession;
  navItems: NavItem[];
  view: ViewKey;
  onViewChange: (view: ViewKey) => void;
  onLogout: () => void;
  onProfile: () => void;
  companies: CompanyWithBranches[];
  currentBranch?: BranchItem;
  onChangeBranch: (branch: BranchItem) => void;
};
export type BranchItem = {
  id: number;
  code: string;
  name: string;
};
export type CompanyWithBranches = {
  companyId: number;
  companyCode: string;
  companyName: string;
  branches: BranchItem[];
};

export function AppShell({
  children,
  session,
  navItems,
  view,
  onViewChange,
  onLogout,
  onProfile,
  companies,
  currentBranch,
  onChangeBranch,
}: AppShellProps) {
  const { language, setLanguage, t, tt } = useI18n();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState<Set<string>>(new Set());
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const legacySession = session as UserSession & {
    CompanyCode?: string;
    CompanyId?: number;
    BranchCode?: string;
    BranchId?: number;
  };
  const companyCode =
    session.companyCode ||
    legacySession.CompanyCode ||
    session.companies?.find(
      (company) =>
        company.companyId === (session.companyId ?? legacySession.CompanyId),
    )?.companyCode ||
    "";
  const BranchCode = session.branchCode || legacySession.BranchCode || "";
  const closeUserMenu = () => setUserMenuOpen(false);
  const childrenByParent = navItems.reduce<Record<string, NavItem[]>>(
    (groups, item) => {
      const parentKey = item.parentCode || "__root__";
      groups[parentKey] = [...(groups[parentKey] ?? []), item];
      return groups;
    },
    {},
  );
  const rootItems = childrenByParent.__root__ ?? [];

  const toggleMenu = (code: string) => {
    setExpandedMenus((current) => {
      const next = new Set(current);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!userMenuOpen) {
      return;
    }

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!userMenuRef.current?.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [userMenuOpen]);
  const prevViewRef = useRef<ViewKey | null>(null);
  useEffect(() => {
    if (prevViewRef.current === view) {
      // navItems reference เปลี่ยนแต่ view เดิม ไม่ต้องไปยุ่งกับ expandedMenus ที่ผู้ใช้ toggle เอง
      return;
    }
    prevViewRef.current = view;

    const parentCodes = new Set<string>();
    const activeItem = navItems.find((item) => item.code === view);
    let parentCode = activeItem?.parentCode;
    while (parentCode) {
      parentCodes.add(parentCode);
      parentCode = navItems.find(
        (item) => item.code === parentCode,
      )?.parentCode;
    }
    setExpandedMenus(parentCodes);
  }, [navItems, view]);

  const renderNavItem = (item: NavItem, depth = 0): React.ReactNode => {
    const Icon = item.icon;
    const children = childrenByParent[item.code] ?? [];
    const hasChildren = children.length > 0;
    const isExpanded = expandedMenus.has(item.code);

    return (
      <div className="nav-tree-item" key={item.code}>
        <button
          className={`${view === item.code ? "active" : ""} ${depth > 0 ? "child" : ""}`}
          onClick={() =>
            hasChildren ? toggleMenu(item.code) : onViewChange(item.code)
          }
          style={{ "--nav-depth": depth } as React.CSSProperties}
          type="button"
        >
          <Icon size={17} />
          <span>{t(`menu.${item.code}`, tt(item.label))}</span>
          {hasChildren && (
            <span className="nav-caret">
              {isExpanded ? (
                <ChevronDown size={15} />
              ) : (
                <ChevronRight size={15} />
              )}
            </span>
          )}
        </button>
        {hasChildren && isExpanded && (
          <div className="nav-children">
            {children.map((child) => renderNavItem(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <strong>BizFlow</strong>
          <span className="muted">
            {companyCode} - {BranchCode}
          </span>
        </div>
        <nav className="nav">
          {rootItems.map((item) => renderNavItem(item))}
        </nav>
        <div className="sidebar-footer" ref={userMenuRef}>
          <strong className="sidebar-user">
            {session.fullName || session.userName}
          </strong>
          {userMenuOpen && (
            <div className="sidebar-user-menu" role="menu">
              <div
                className="sidebar-language"
                role="group"
                aria-label={t("shell.language")}
              >
                <span>
                  <Languages size={15} /> {t("shell.language")}
                </span>
                <div className="sidebar-language-options">
                  <button
                    className={language === "en" ? "active" : ""}
                    type="button"
                    onClick={() => setLanguage("en")}
                  >
                    {t("shell.english")}
                  </button>
                  <button
                    className={language === "th" ? "active" : ""}
                    type="button"
                    onClick={() => setLanguage("th")}
                  >
                    {t("shell.thai")}
                  </button>
                </div>
              </div>
              {/* ===== Branch dropdown แสดงทางขวา ===== */}
              <div className="sidebar-branch-dropdown">
                <button
                  type="button"
                  role="menuitem"
                  className={branchDropdownOpen ? "active" : ""}
                  onClick={() => setBranchDropdownOpen((o) => !o)}
                >
                  <GitBranch size={16} />
                  <span>{t("shell.selectbranch")}</span>
                  <ChevronRight size={13} className="branch-dropdown-caret" />
                </button>

                {branchDropdownOpen && (
                  <div className="branch-dropdown-flyout">
                    {companies
                      .flatMap((company) => company.branches)
                      .map((branch: BranchItem) => {
                        const isActive = branch.id === currentBranch?.id;
                        return (
                          <button
                            key={branch.id}
                            type="button"
                            className={`branch-dropdown-item ${isActive ? "active" : ""}`}
                            onClick={() => {
                              onChangeBranch(branch);
                              setBranchDropdownOpen(false);
                              closeUserMenu();
                            }}
                          >
                            <span className="branch-dropdown-item-name">
                              {branch.name}
                            </span>
                            <span className="branch-dropdown-item-code">
                              {branch.code}
                            </span>
                            {isActive && <Check size={13} />}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
              {/* ===== จบ Branch dropdown ===== */}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  closeUserMenu();
                  onProfile();
                }}
              >
                <UserPen size={16} /> {t("shell.profile")}
              </button>
              <button type="button" role="menuitem" onClick={closeUserMenu}>
                <KeyRound size={16} /> {t("shell.changePassword")}
              </button>
              <button type="button" role="menuitem" onClick={onLogout}>
                <LogOut size={16} /> {t("shell.logout")}
              </button>
            </div>
          )}
          <button
            className="button secondary sidebar-settings"
            type="button"
            onClick={() => setUserMenuOpen((open) => !open)}
            aria-expanded={userMenuOpen}
            aria-label={t("shell.userSettings")}
            title={t("shell.userSettings")}
          >
            <Settings size={16} />
          </button>
        </div>
      </aside>

      <main className="main">{children}</main>
    </div>
  );
}
