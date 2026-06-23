import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { PermissionMenu, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type MenuForm = {
  id: number;
  code: string;
  parentCode: string;
  label: string;
  path: string;
  level: number;
  sortOrder: number;
  isActive: boolean;
  isSystem: boolean;
};

type MenuPageProps = {
  onMenuChanged?: () => void;
  session: UserSession;
};

const emptyMenuForm: MenuForm = {
  id: 0,
  code: "",
  parentCode: "",
  label: "",
  path: "",
  level: 2,
  sortOrder: 10,
  isActive: true,
  isSystem: false,
};

export function MenuPage({ onMenuChanged, session }: MenuPageProps) {
  const { t, tt } = useI18n();
  const [menus, setMenus] = useState<PermissionMenu[]>([]);
  const [form, setForm] = useState<MenuForm>(emptyMenuForm);
  const [message, setMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);

  const load = async () =>
    setMenus(unwrap<PermissionMenu[]>(await api.get("/Permission/menus")));

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, pageSize]);

  const filteredMenus = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) {
      return menus;
    }

    return menus.filter((menu) =>
      [
        menu.code,
        menu.parentCode,
        menu.label,
        menu.path,
        menu.level,
        menu.sortOrder,
      ]
        .filter((value) => value !== undefined && value !== null)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [menus, searchText]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredMenus.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleMenus =
    pageSize === "all"
      ? filteredMenus
      : filteredMenus.slice(
          (safeCurrentPage - 1) * pageSize,
          safeCurrentPage * pageSize,
        );
  const startRecord =
    filteredMenus.length === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all"
      ? filteredMenus.length
      : Math.min(safeCurrentPage * pageSize, filteredMenus.length);

  const openNew = () => {
    setForm({
      ...emptyMenuForm,
      sortOrder: menus.length
        ? Math.max(...menus.map((menu) => menu.sortOrder)) + 1
        : 10,
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const edit = (menu: PermissionMenu) => {
    setForm({
      id: menu.id,
      code: menu.code,
      parentCode: menu.parentCode ?? "",
      label: menu.label,
      path: menu.path ?? "",
      level: menu.level,
      sortOrder: menu.sortOrder,
      isActive: menu.isActive,
      isSystem: menu.isSystem,
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const save = async () => {
    if (!form.code.trim()) {
      notifyWarning("Menu code is required");
      return;
    }
    if (!form.label.trim()) {
      notifyWarning("Menu label is required");
      return;
    }

    await api.post("/Permission/menus", {
      ...form,
      code: form.code.trim().toUpperCase(),
      parentCode: form.parentCode.trim() || null,
      label: form.label.trim(),
      path: form.path.trim() || null,
    });
    notifySuccess("Menu saved");
    setIsModalOpen(false);
    await load();
    onMenuChanged?.();
  };

  const remove = async (menu: PermissionMenu) => {
    const confirmed = await confirmAction(
      `Delete menu ${menu.code}?`,
      "This action cannot be undone.",
    );
    if (!confirmed) return;
    try {
      await api.delete(
        `/Permission/menus/${encodeURIComponent(String(menu.id))}`,
      );
      notifySuccess("Menu deleted");
      await load();
      onMenuChanged?.();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  const parentMenus = menus
    .filter((menu) => menu.code !== form.code)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="company-table-wrapper">
      <div className="company-page-header">
        <div>
          <h2>{t("page.menu.title")}</h2>
          <p>{t("page.menu.description")}</p>
        </div>
      </div>
      {message && <div className="company-message">{message}</div>}

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search">
            <Search size={16} />
            <input
              className="input"
              placeholder={tt("Search")}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
          <button className="button" type="button" onClick={openNew}>
            <Plus size={16} /> {tt("Add")}
          </button>
        </div>
        <div className="company-table-meta">
          <span>
            {tt("Showing")} {startRecord}-{endRecord} {tt("of")}{" "}
            {filteredMenus.length} {tt("records")}
          </span>
          <label className="company-page-size">
            <span>{tt("Show")}</span>
            <select
              className="select"
              value={pageSize}
              onChange={(event) =>
                setPageSize(
                  event.target.value === "all"
                    ? "all"
                    : Number(event.target.value),
                )
              }
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value="all">{tt("All")}</option>
            </select>
          </label>
        </div>
      </div>

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table menu-table">
            <thead>
              <tr>
                <th>{tt("Code")}</th>
                <th>{tt("Label")}</th>
                <th>{tt("Parent")}</th>
                <th>{tt("Path")}</th>
                <th>{tt("Level")}</th>
                <th>{tt("Sort")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("System")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleMenus.map((menu) => (
                <tr key={menu.id} onDoubleClick={() => edit(menu)}>
                  <td>
                    <span className="code-cell">{menu.code}</span>
                  </td>
                  <td>
                    <strong>{tt(menu.label)}</strong>
                  </td>
                  <td>{menu.parentCode || "-"}</td>
                  <td>{menu.path || "-"}</td>
                  <td>{menu.level}</td>
                  <td>{menu.sortOrder}</td>
                  <td>
                    <span className={`flag-badge ${menu.isActive ? "on" : ""}`}>
                      {menu.isActive ? "Y" : "N"}
                    </span>
                  </td>
                  <td>
                    <span className={`flag-badge ${menu.isSystem ? "on" : ""}`}>
                      {menu.isSystem ? "Y" : "N"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="button secondary icon-button"
                        type="button"
                        onClick={() => edit(menu)}
                        title={tt("Edit")}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="button danger icon-button"
                        type="button"
                        onClick={() => void remove(menu)}
                        disabled={menu.isSystem}
                        title={tt("Delete")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleMenus.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-row">
                    {tt("No menu records found.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="company-pagination">
        <p>{t("Double click to edit")}</p>
        {pageSize !== "all" && (
          <div className="row-actions">
            <button
              className="button secondary small"
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(1)}
            >
              {tt("First")}
            </button>
            <button
              className="button secondary small"
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            >
              {tt("Prev")}
            </button>
            <span className="company-page-number">
              {tt("Page")} {currentPage} / {totalPages}
            </span>
            <button
              className="button secondary small"
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
            >
              {tt("Next")}
            </button>
            <button
              className="button secondary small"
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(totalPages)}
              title={tt("Last page")}
            >
              {tt("Last")}
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="company-modal user-modal"
            role="dialog"
            aria-modal="true"
            aria-label={tt("Menu form")}
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">
                  {t("page.menu.title")}
                </span>
                <h2>{tt(form.id ? "Edit Menu" : "Add Menu")}</h2>
                <p>{t("page.menu.description")}</p>
              </div>
            </div>
            <div className="company-modal-body">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Menu information")}</legend>
                <div className="user-expanded-grid">
                  <label className="company-field">
                    <span>{tt("Code")}</span>
                    <input
                      className="company-modal-input"
                      value={form.code}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          code: event.target.value.toUpperCase(),
                        })
                      }
                    />
                  </label>
                  <label className="company-field">
                    <span>{tt("Parent")}</span>
                    <select
                      className="company-modal-input"
                      value={form.parentCode}
                      onChange={(event) =>
                        setForm({ ...form, parentCode: event.target.value })
                      }
                    >
                      <option value="">{tt("None")}</option>
                      {parentMenus.map((menu) => (
                        <option key={menu.code} value={menu.code}>
                          {menu.code} - {tt(menu.label)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="company-field span-2">
                    <span>{tt("Label")}</span>
                    <input
                      className="company-modal-input"
                      value={form.label}
                      onChange={(event) =>
                        setForm({ ...form, label: event.target.value })
                      }
                    />
                  </label>
                  <label className="company-field span-2">
                    <span>{tt("Path")}</span>
                    <input
                      className="company-modal-input"
                      value={form.path}
                      onChange={(event) =>
                        setForm({ ...form, path: event.target.value })
                      }
                    />
                  </label>
                  <label className="company-field">
                    <span>{tt("Level")}</span>
                    <input
                      className="company-modal-input"
                      type="number"
                      value={form.level}
                      onChange={(event) =>
                        setForm({ ...form, level: Number(event.target.value) })
                      }
                    />
                  </label>
                  <label className="company-field">
                    <span>{tt("Sort order")}</span>
                    <input
                      className="company-modal-input"
                      type="number"
                      value={form.sortOrder}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          sortOrder: Number(event.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="user-active-check">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) =>
                        setForm({ ...form, isActive: event.target.checked })
                      }
                    />
                    <span>{tt("Active")}</span>
                  </label>
                  <label className="user-active-check">
                    <input
                      type="checkbox"
                      checked={form.isSystem}
                      onChange={(event) =>
                        setForm({ ...form, isSystem: event.target.checked })
                      }
                    />
                    <span>{tt("System")}</span>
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
                  onClick={() => setIsModalOpen(false)}
                >
                  {tt("Cancel")}
                </button>{" "}
                <button
                  className="button"
                  type="button"
                  onClick={() => void save()}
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
