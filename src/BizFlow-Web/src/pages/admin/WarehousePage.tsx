import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { Branch, UserSession, Warehouse } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type warehouseForm = {
  id: number;
  branchId: number;
  Code: string;
  Name: string;
  Active: boolean;
};

type WarehousePageProps = {
  onWarehouseChanged?: () => void;
  session: UserSession;
};

const emptyWarehouseForm: warehouseForm = {
  id: 0,
  branchId: 0,
  Code: "",
  Name: "",
  Active: true,
};

export function WarehousePage({
  onWarehouseChanged,
  session,
}: WarehousePageProps) {
  const { t, tt } = useI18n();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [form, setForm] = useState<warehouseForm>(emptyWarehouseForm);
  const [message, setMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);

  const load = async () => {
    if (!session) return;

    setWarehouses(
      unwrap<Warehouse[]>(
        await api.get(`Admin/warehouses/${session.branchId}`),
      ),
    );
    setBranches(unwrap<Branch[]>(await api.get("Admin/branches")));
  };
  useEffect(() => {
    void load();
  }, [session?.branchId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, pageSize]);

  const filteredWarehouses = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) {
      return warehouses;
    }

    return warehouses.filter((warehouse) =>
      [warehouse.code, warehouse.name]
        .filter((value) => value !== undefined && value !== null)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [warehouses, searchText]);
  const filteredBranches = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) {
      return branches;
    }

    return branches.filter((branch) =>
      [branch.code, branch.name]
        .filter((value) => value !== undefined && value !== null)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [branches, searchText]);
  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredWarehouses.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleWarehouses =
    pageSize === "all"
      ? filteredWarehouses
      : filteredWarehouses.slice(
          (safeCurrentPage - 1) * pageSize,
          safeCurrentPage * pageSize,
        );
  const startRecord =
    filteredWarehouses.length === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all"
      ? filteredWarehouses.length
      : Math.min(safeCurrentPage * pageSize, filteredWarehouses.length);

  const openNew = () => {
    setForm({
      ...emptyWarehouseForm,
      branchId: 0, // Set the default branch ID or fetch it from context
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const edit = (warehouse: Warehouse) => {
    setForm({
      id: warehouse.id,
      branchId: warehouse.branchId,
      Code: warehouse.code,
      Name: warehouse.name,
      Active: warehouse.active,
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const save = async () => {
    if (!form.Code.trim()) {
      notifyWarning("Warehouse code is required");
      return;
    }
    if (!form.Name.trim()) {
      notifyWarning("Warehouse name is required");
      return;
    }

    await api.post("/Admin/warehouses", {
      ...form,
      code: form.Code.trim().toUpperCase(),
      branchId: session?.branchId || null,
      name: form.Name.trim(),
      active: form.Active,
    });
    notifySuccess("Warehouse saved");
    setIsModalOpen(false);
    await load();
    onWarehouseChanged?.();
  };

  const remove = async (warehouse: Warehouse) => {
    const confirmed = await confirmAction(
      `Delete warehouse ${warehouse.code}?`,
      "This action cannot be undone.",
    );
    if (!confirmed) return;
    try {
      await api.delete(
        `/Admin/warehouses/${encodeURIComponent(String(warehouse.id))}`,
      );
      notifySuccess("Warehouse deleted");
      await load();
      onWarehouseChanged?.();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  const parentBranches = branches.sort((a, b) => a.id - b.id);
  const branchById = new Map(branches.map((branch) => [branch.id, branch]));

  return (
    <div className="company-table-wrapper">
      <div className="company-page-header">
        <div>
          <h2>{t("page.warehouse.title")}</h2>
          <p>{t("page.warehouse.description")}</p>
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
            {filteredWarehouses.length} {tt("records")}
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
                <th>{tt("Name")}</th>
                <th>{tt("Branch")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleWarehouses.map((warehouse) => {
                const branch = branchById.get(warehouse.branchId);
                return (
                  <tr key={warehouse.id} onDoubleClick={() => edit(warehouse)}>
                    <td>
                      <span className="code-cell">{warehouse.code}</span>
                    </td>
                    <td>
                      <strong>{tt(warehouse.name)}</strong>
                    </td>
                    <td>
                      {branch
                        ? `${branch.code} - ${branch.name}`
                        : warehouse.branchId || "-"}
                    </td>
                    <td>
                      <span
                        className={`flag-badge ${warehouse.active ? "on" : ""}`}
                      >
                        {warehouse.active ? "Y" : "N"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="button secondary icon-button"
                          type="button"
                          onClick={() => edit(warehouse)}
                          title={tt("Edit")}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="button danger icon-button"
                          type="button"
                          onClick={() => void remove(warehouse)}
                          title={tt("Delete")}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleWarehouses.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-row">
                    {tt("No warehouse records found.")}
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
            aria-label={tt("Warehouse form")}
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">
                  {t("page.warehouse.title")}
                </span>
                <h2>{tt(form.id ? "Edit Warehouse" : "Add Warehouse")}</h2>
                <p>{t("page.warehouse.description")}</p>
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
                      value={form.Code}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          Code: event.target.value.toUpperCase(),
                        })
                      }
                    />
                  </label>

                  <label className="company-field span-2">
                    <span>{tt("Name")}</span>
                    <input
                      className="company-modal-input"
                      value={form.Name}
                      onChange={(event) =>
                        setForm({ ...form, Name: event.target.value })
                      }
                    />
                  </label>
                  <label className="company-field span">
                    <span>{tt("Branch")}</span>
                    <select
                      className="company-modal-input"
                      value={form.branchId}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          branchId: Number(event.target.value),
                        })
                      }
                    >
                      <option value={0}>{tt("Select")}</option>
                      {parentBranches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.code} - {branch.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="user-active-check">
                    <input
                      type="checkbox"
                      checked={form.Active}
                      onChange={(event) =>
                        setForm({ ...form, Active: event.target.checked })
                      }
                    />
                    <span>{tt("Active")}</span>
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
