import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { PermissionAction, PermissionMenu, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type PermissionActionKey = Exclude<keyof PermissionAction, "menuCode">;
type Props = {
  session: UserSession;
};
const actionColumns: Array<{ key: PermissionActionKey; label: string }> = [
  { key: "canView", label: "View" },
  { key: "canCreate", label: "Create" },
  { key: "canEdit", label: "Edit" },
  { key: "canDelete", label: "Delete" },
  { key: "canApprove", label: "Approve" },
  { key: "canSearch", label: "Search" },
  { key: "canPrint", label: "Print" },
  { key: "canExport", label: "Export" },
];

type PermissionGroup = {
  id: number;
  code: string;
  name: string;
  description?: string;
  active: boolean;
  menus?: PermissionAction[];
};

type PermissionGroupPayload = PermissionGroup & {
  Id?: number;
  Code?: string;
  Name?: string;
  Description?: string;
  Active?: boolean;
  Menus?: unknown[];
};

type GroupForm = {
  id: number;
  code: string;
  name: string;
  description: string;
  active: boolean;
};

const emptyGroupForm: GroupForm = {
  id: 0,
  code: "",
  name: "",
  description: "",
  active: true,
};

const emptyPermission = (menuCode: string): PermissionAction => ({
  menuCode,
  canView: false,
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canApprove: false,
  canSearch: false,
  canPrint: false,
  canExport: false,
});

const readBool = (
  source: Record<string, unknown>,
  camelKey: PermissionActionKey,
  pascalKey: string,
) => Boolean(source[camelKey] ?? source[pascalKey]);

const normalizePermission = (source: unknown): PermissionAction => {
  const item = (source ?? {}) as Record<string, unknown>;
  return {
    menuCode: String(item.menuCode ?? item.MenuCode ?? "")
      .trim()
      .toUpperCase(),
    canView: readBool(item, "canView", "CanView"),
    canCreate: readBool(item, "canCreate", "CanCreate"),
    canEdit: readBool(item, "canEdit", "CanEdit"),
    canDelete: readBool(item, "canDelete", "CanDelete"),
    canApprove: readBool(item, "canApprove", "CanApprove"),
    canSearch: readBool(item, "canSearch", "CanSearch"),
    canPrint: readBool(item, "canPrint", "CanPrint"),
    canExport: readBool(item, "canExport", "CanExport"),
  };
};

const normalizeGroup = (source: unknown): PermissionGroup => {
  const item = (source ?? {}) as PermissionGroupPayload;
  const menus = (item.menus ?? item.Menus ?? []).map(normalizePermission);
  return {
    id: Number(item.id ?? item.Id ?? 0),
    code: String(item.code ?? item.Code ?? ""),
    name: String(item.name ?? item.Name ?? ""),
    description: item.description ?? item.Description ?? "",
    active: Boolean(item.active ?? item.Active ?? true),
    menus,
  };
};

function PermissionCheckbox({
  checked,
  indeterminate,
  onChange,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input ref={ref} type="checkbox" checked={checked} onChange={onChange} />
  );
}

export function PermissionPage({ session }: Props) {
  const { t, tt } = useI18n();
  const [menus, setMenus] = useState<PermissionMenu[]>([]);
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState(0);
  const [permissions, setPermissions] = useState<
    Record<string, PermissionAction>
  >({});
  const [groupForm, setGroupForm] = useState<GroupForm>(emptyGroupForm);
  const [groupSearch, setGroupSearch] = useState("");
  const [menuSearch, setMenuSearch] = useState("");
  const [collapsedMenuCodes, setCollapsedMenuCodes] = useState<Set<string>>(
    new Set(),
  );
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [message, setMessage] = useState("");

  const childrenByParent = useMemo(() => {
    const map = new Map<string, PermissionMenu[]>();
    menus
      .filter((menu) => menu.isActive)
      .forEach((menu) => {
        const key = menu.parentCode || "";
        map.set(key, [...(map.get(key) ?? []), menu]);
      });
    map.forEach((items) =>
      items.sort(
        (a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label),
      ),
    );
    return map;
  }, [menus]);

  const selectedGroup = useMemo(
    () => groups.find((group) => group.id === selectedGroupId) ?? null,
    [groups, selectedGroupId],
  );

  const visibleGroups = useMemo(() => {
    const keyword = groupSearch.trim().toLowerCase();
    if (!keyword) return groups;
    return groups.filter((group) =>
      `${group.code} ${group.name} ${group.description ?? ""}`
        .toLowerCase()
        .includes(keyword),
    );
  }, [groupSearch, groups]);

  const load = async () => {
    const [menuRows, groupRows] = await Promise.all([
      api.get("/Permission/menus"),
      api.get("/Permission/groups"),
    ]);
    const nextMenus = unwrap<PermissionMenu[]>(menuRows);
    const nextGroups = unwrap<unknown[]>(groupRows).map(normalizeGroup);
    setMenus(nextMenus);
    setGroups(nextGroups);
    if (!selectedGroupId && nextGroups[0]) {
      setSelectedGroupId(nextGroups[0].id);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!selectedGroupId) return;
    api.get(`/Permission/groups/${selectedGroupId}`).then((response) => {
      const group = normalizeGroup(response.data.data);
      setGroupForm({
        id: group.id,
        code: group.code,
        name: group.name,
        description: group.description ?? "",
        active: group.active,
      });
      const nextPermissions: Record<string, PermissionAction> = {};
      (group.menus ?? []).map(normalizePermission).forEach((permission) => {
        if (!permission.menuCode) return;
        nextPermissions[permission.menuCode] = permission;
      });
      setPermissions(nextPermissions);
    });
  }, [selectedGroupId]);

  const getDescendantCodes = (menuCode: string): string[] => {
    const children = childrenByParent.get(menuCode) ?? [];
    return children.flatMap((child) => [
      child.code,
      ...getDescendantCodes(child.code),
    ]);
  };

  const getMenuPermissionState = (
    current: Record<string, PermissionAction>,
    menuCode: string,
    key: PermissionActionKey,
  ) => {
    const descendantCodes = getDescendantCodes(menuCode);
    const directChecked = Boolean(current[menuCode]?.[key]);
    const checkedDescendantCount = descendantCodes.filter((code) =>
      Boolean(current[code]?.[key]),
    ).length;
    const hasCheckedDescendant = checkedDescendantCount > 0;
    const allDescendantsChecked =
      descendantCodes.length > 0 &&
      checkedDescendantCount === descendantCodes.length;
    const checked =
      descendantCodes.length > 0
        ? directChecked || allDescendantsChecked
        : directChecked;

    return {
      checked,
      indeterminate:
        descendantCodes.length > 0 && hasCheckedDescendant && !checked,
    };
  };

  const buildPermissionPayload = () =>
    menus
      .filter((menu) => menu.isActive)
      .map((menu) => permissions[menu.code] ?? emptyPermission(menu.code));

  const togglePermission = (menuCode: string, key: PermissionActionKey) => {
    const targetCodes = [menuCode, ...getDescendantCodes(menuCode)];
    setPermissions((current) => {
      const state = getMenuPermissionState(current, menuCode, key);
      const nextValue = !(state.checked || state.indeterminate);
      const nextPermissions = { ...current };
      targetCodes.forEach((code) => {
        const next = {
          ...(nextPermissions[code] ?? emptyPermission(code)),
          [key]: nextValue,
        } as PermissionAction;
        if (key !== "canView" && nextValue) next.canView = true;
        if (key === "canView" && !nextValue) {
          actionColumns.forEach((column) => {
            next[column.key] = false as never;
          });
        }
        nextPermissions[code] = next;
      });
      return nextPermissions;
    });
  };

  const toggleCollapse = (menuCode: string) => {
    setCollapsedMenuCodes((current) => {
      const next = new Set(current);
      if (next.has(menuCode)) {
        next.delete(menuCode);
      } else {
        next.add(menuCode);
      }
      return next;
    });
  };

  const expandAllMenus = () => setCollapsedMenuCodes(new Set());
  const collapseAllMenus = () =>
    setCollapsedMenuCodes(
      new Set(
        menus
          .filter((menu) => childrenByParent.has(menu.code))
          .map((menu) => menu.code),
      ),
    );

  const openNewGroup = () => {
    setGroupForm(emptyGroupForm);
    setMessage("");
    setIsGroupModalOpen(true);
  };

  const openEditGroup = (group: PermissionGroup) => {
    setGroupForm({
      id: group.id,
      code: group.code,
      name: group.name,
      description: group.description ?? "",
      active: group.active,
    });
    setMessage("");
    setIsGroupModalOpen(true);
  };

  const saveGroup = async () => {
    if (!groupForm.code.trim()) {
      notifyWarning("Group code is required");
      return;
    }
    if (!groupForm.name.trim()) {
      notifyWarning("Group name is required");
      return;
    }

    await api.post("/Permission/groups", {
      ...groupForm,
      code: groupForm.code.trim().toUpperCase(),
      name: groupForm.name.trim(),
      permissions: buildPermissionPayload(),
    });
    notifySuccess("Permission group saved");
    setIsGroupModalOpen(false);
    await load();
  };

  const savePermissions = async () => {
    if (!selectedGroup) {
      notifyWarning("Please select permission group");
      return;
    }

    await api.post("/Permission/groups", {
      id: selectedGroup.id,
      code: selectedGroup.code,
      name: selectedGroup.name,
      description: selectedGroup.description ?? "",
      active: selectedGroup.active,
      permissions: buildPermissionPayload(),
    });
    notifySuccess("Permission saved");
    await load();
  };

  const deleteGroup = async (group: PermissionGroup) => {
    const confirmed = await confirmAction(
      `Delete permission group ${group.code}?`,
      "This action cannot be undone.",
    );
    if (!confirmed) return;
    try {
      await api.delete(
        `/Permission/groups/${encodeURIComponent(String(group.id))}`,
      );
      notifySuccess("Permission group deleted");
      setSelectedGroupId(0);
      setPermissions({});
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  const renderMenuRows = (parentCode = "", depth = 0): React.ReactNode[] => {
    const keyword = menuSearch.trim().toLowerCase();
    const isSearching = Boolean(keyword);
    const rows: React.ReactNode[] = [];

    for (const menu of childrenByParent.get(parentCode) ?? []) {
      const childRows = renderMenuRows(menu.code, depth + 1);
      const hasChildren = (childrenByParent.get(menu.code) ?? []).length > 0;
      const matches =
        `${menu.code} ${menu.label} ${t(`menu.${menu.code}`, menu.label)} ${menu.path ?? ""}`
          .toLowerCase()
          .includes(keyword);
      const shouldShow = !isSearching || matches || childRows.length > 0;
      if (!shouldShow) continue;

      const isCollapsed = collapsedMenuCodes.has(menu.code) && !isSearching;
      rows.push(
        <tr key={menu.code}>
          <td
            className="permission-menu-cell"
            style={{ "--permission-depth": depth } as React.CSSProperties}
          >
            <button
              className="permission-tree-toggle"
              type="button"
              disabled={!hasChildren}
              onClick={() => toggleCollapse(menu.code)}
            >
              {hasChildren ? (
                isCollapsed ? (
                  <ChevronRight size={15} />
                ) : (
                  <ChevronDown size={15} />
                )
              ) : (
                <span />
              )}
            </button>
            <div>
              <strong>{t(`menu.${menu.code}`, tt(menu.label))}</strong>
              <span>{menu.code}</span>
            </div>
          </td>
          {actionColumns.map((column) => {
            const { checked, indeterminate } = getMenuPermissionState(
              permissions,
              menu.code,
              column.key,
            );

            return (
              <td key={column.key} className="permission-check-cell">
                <PermissionCheckbox
                  checked={checked}
                  indeterminate={indeterminate}
                  onChange={() => togglePermission(menu.code, column.key)}
                />
              </td>
            );
          })}
        </tr>,
      );

      if (!isCollapsed) {
        rows.push(...childRows);
      }
    }

    return rows;
  };

  return (
    <div className="permission-page">
      <div className="company-page-header">
        <div>
          <h2>{t("page.permission.title")}</h2>
          <p>{t("page.permission.description")}</p>
        </div>
      </div>
      {message && <div className="company-message">{message}</div>}

      <div className="permission-layout">
        <section className="permission-panel">
          <div className="permission-panel-header">
            <h3>{t("page.permission.group")}</h3>
            <button
              className="button small"
              type="button"
              onClick={openNewGroup}
            >
              <Plus size={14} /> {tt("Add")}
            </button>
          </div>
          <div className="company-search permission-search">
            <Search size={16} />
            <input
              className="input"
              placeholder={tt("Search")}
              value={groupSearch}
              onChange={(event) => setGroupSearch(event.target.value)}
            />
          </div>
          <div className="permission-group-list">
            {visibleGroups.map((group) => (
              <div
                className={`permission-group-card ${selectedGroupId === group.id ? "active" : ""}`}
                key={group.id}
              >
                <button
                  type="button"
                  onClick={() => setSelectedGroupId(group.id)}
                >
                  <span>
                    <strong>{group.code}</strong>
                    <small>{group.name}</small>
                  </span>
                  <span className={`flag-badge ${group.active ? "on" : ""}`}>
                    {tt(group.active ? "Active" : "Inactive")}
                  </span>
                </button>
                <button
                  className="button secondary icon-button"
                  type="button"
                  onClick={() => openEditGroup(group)}
                  title={tt("Edit group")}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="button danger icon-button"
                  type="button"
                  onClick={() => void deleteGroup(group)}
                  title={tt("Delete group")}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {visibleGroups.length === 0 && (
              <div className="empty-row">
                {tt("No permission groups found.")}
              </div>
            )}
          </div>
        </section>

        <section className="permission-table-card">
          <div className="permission-table-header">
            <div>
              <h3>
                {t("page.permission.title")}{" "}
                {selectedGroup ? `: ${selectedGroup.code}` : ""}
              </h3>
              <p>{t("page.permission.description")}</p>
            </div>
            <div className="permission-actions">
              <div className="company-search permission-menu-search">
                <Search size={16} />
                <input
                  className="input"
                  placeholder={tt("Search")}
                  value={menuSearch}
                  onChange={(event) => setMenuSearch(event.target.value)}
                />
              </div>
              <button
                className="button secondary small"
                type="button"
                onClick={expandAllMenus}
              >
                {t("page.permission.expand")}
              </button>
              <button
                className="button secondary small"
                type="button"
                onClick={collapseAllMenus}
              >
                {t("page.permission.collapse")}
              </button>
              <button
                className="button small"
                type="button"
                disabled={!selectedGroupId}
                onClick={() => void savePermissions()}
              >
                {tt("Save")}
              </button>
            </div>
          </div>

          <div className="permission-table-scroll">
            <table className="permission-table">
              <thead>
                <tr>
                  <th>{tt("Menu")}</th>
                  {actionColumns.map((column) => (
                    <th key={column.key}>{tt(column.label)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renderMenuRows()}
                {menus.length === 0 && (
                  <tr>
                    <td
                      colSpan={actionColumns.length + 1}
                      className="empty-row"
                    >
                      {tt("No menu records found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {isGroupModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="company-modal user-modal"
            role="dialog"
            aria-modal="true"
            aria-label={tt("Permission group form")}
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">
                  {tt("Permission group")}
                </span>
                <h2>
                  {tt(
                    groupForm.id
                      ? "Edit Permission Group"
                      : "Add Permission Group",
                  )}
                </h2>
                <p>{tt("Maintain group code, name and active status.")}</p>
              </div>
            </div>
            <div className="company-modal-body">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Group information")}</legend>
                <div className="user-expanded-grid">
                  <label className="company-field">
                    <span>{tt("Code")}</span>
                    <input
                      className="company-modal-input"
                      value={groupForm.code}
                      onChange={(event) =>
                        setGroupForm({
                          ...groupForm,
                          code: event.target.value.toUpperCase(),
                        })
                      }
                    />
                  </label>
                  <label className="company-field span-2">
                    <span>{tt("Name")}</span>
                    <input
                      className="company-modal-input"
                      value={groupForm.name}
                      onChange={(event) =>
                        setGroupForm({ ...groupForm, name: event.target.value })
                      }
                    />
                  </label>
                  <label className="user-active-check">
                    <input
                      type="checkbox"
                      checked={groupForm.active}
                      onChange={(event) =>
                        setGroupForm({
                          ...groupForm,
                          active: event.target.checked,
                        })
                      }
                    />
                    <span>{tt("Active")}</span>
                  </label>
                  <label className="company-field span-3">
                    <span>{tt("Description")}</span>
                    <textarea
                      className="company-modal-input permission-description"
                      value={groupForm.description}
                      onChange={(event) =>
                        setGroupForm({
                          ...groupForm,
                          description: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
              </fieldset>
            </div>
            <div className="company-modal-actions">
              <span className="muted">{message}</span>
              <div>
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setIsGroupModalOpen(false)}
                >
                  {tt("Cancel")}
                </button>{" "}
                <button
                  className="button"
                  type="button"
                  onClick={() => void saveGroup()}
                >
                  {tt("Save")}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
