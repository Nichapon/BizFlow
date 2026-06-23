import {
  AlertCircle,
  Boxes,
  Building2,
  GitBranch,
  Clock,
  ClipboardCheck,
  Package,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  ListTree,
  PackageCheck,
  RefreshCw,
  Settings,
  ShieldCheck,
  Truck,
  UserCog,
  type LucideIcon,
} from "lucide-react";
import type { PermissionMenu, UserSession } from "../types/models";

export type ViewKey = string;

export type NavItem = PermissionMenu & {
  parentLabel?: string;
  icon: LucideIcon;
};

const iconByCode: Record<string, LucideIcon> = {
  DASHBOARD: LayoutDashboard,
  ADMIN_USERS: UserCog,
  ADMIN_COMPANY: Building2,
  ADMIN_BRANCH: GitBranch,
  WAREHOUSE: Boxes,
  ADMIN_PERMISSION: ShieldCheck,
  APPROVAL_MATRIX: ClipboardCheck,
  ADMIN_MENU: ListTree,
  PRODUCT: Package,
  PRODUCT_IMPORT: FileSpreadsheet,
  PRODUCT_MASTER: PackageCheck,
  PRODUCT_UNIT: PackageCheck,
  PRODUCT_SIZE: PackageCheck,
  PRODUCT_COLOR: PackageCheck,
  PRODUCT_CATEGORY: PackageCheck,
  OPENING_BALANCE: PackageCheck,
  PR: FileText,
  PO: ClipboardCheck,
  GRN: PackageCheck,
  RECOST_SCHEDULE: Clock,
  RECOST_NOW: RefreshCw,
  RECOST_PENDING: AlertCircle,
  TRN: Truck,
  ADJ: Settings,
  CPS: Boxes,
  STOCK: Boxes,
  REPORT: FileBarChart,
};

export const getMenuIcon = (code: string) => iconByCode[code] ?? FileText;

const normalizeCode = (code?: string | null) => (code ?? "").trim().toUpperCase();

export const canViewMenu = (session: UserSession, code: string) =>
  session.permissions.some((permission) => normalizeCode(permission.menuCode) === normalizeCode(code) && permission.canView);

export const toNavItems = (menus: PermissionMenu[], session: UserSession): NavItem[] => {
  const activeMenus = menus
    .filter((menu) => menu.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code));
  const menuByCode = new Map(activeMenus.map((menu) => [normalizeCode(menu.code), menu]));
  const visibleCodes = new Set(
    activeMenus
      .filter((menu) => canViewMenu(session, menu.code))
      .map((menu) => normalizeCode(menu.code)),
  );

  for (const code of [...visibleCodes]) {
    let currentParentCode = normalizeCode(menuByCode.get(code)?.parentCode);
    while (currentParentCode) {
      visibleCodes.add(currentParentCode);
      currentParentCode = normalizeCode(menuByCode.get(currentParentCode)?.parentCode);
    }
  }

  const getVisibleParentCode = (parentCode?: string | null) => {
    let currentParentCode = normalizeCode(parentCode);
    while (currentParentCode) {
      if (visibleCodes.has(currentParentCode)) {
        return currentParentCode;
      }
      currentParentCode = normalizeCode(menuByCode.get(currentParentCode)?.parentCode);
    }
    return null;
  };

  return activeMenus
    .filter((menu) => visibleCodes.has(normalizeCode(menu.code)))
    .map((menu) => ({
      ...menu,
      code: normalizeCode(menu.code),
      parentCode: getVisibleParentCode(menu.parentCode),
      parentLabel: menu.parentCode ? menuByCode.get(normalizeCode(menu.parentCode))?.label : undefined,
      icon: getMenuIcon(menu.code),
    }));
};
