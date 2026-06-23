import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { Branch, Company, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";
type Props = {
  session: UserSession;
};
type BranchForm = {
  id: number;
  companyId: number;
  code: string;
  name: string;
  costCalculateMode: string;
  active: boolean;
};

const emptyBranchForm: BranchForm = {
  id: 0,
  companyId: 0,
  code: "",
  name: "",
  costCalculateMode: "WAREHOUSE",
  active: true,
};

export function BranchPage({ session }: Props) {
  const { t, tt } = useI18n();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [form, setForm] = useState<BranchForm>(emptyBranchForm);
  const [message, setMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);

  const load = async () => {
    if (!session) return;
    const [branchRows, companyRows] = await Promise.all([
      api.get(`/Admin/branches/${session.companyId}`),
      api.get("/Admin/companies"),
    ]);
    setBranches(unwrap<Branch[]>(branchRows));
    setCompanies(unwrap<Company[]>(companyRows));
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [pageSize, searchText]);

  const companyById = useMemo(
    () => new Map(companies.map((company) => [company.id, company])),
    [companies],
  );

  const filteredBranches = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return branches;

    return branches.filter((branch) => {
      const company = companyById.get(branch.companyId);
      return [
        branch.code,
        branch.name,
        company?.companyCode,
        company?.companyName,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword));
    });
  }, [branches, companyById, searchText]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredBranches.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleBranches =
    pageSize === "all"
      ? filteredBranches
      : filteredBranches.slice(
          (safeCurrentPage - 1) * pageSize,
          safeCurrentPage * pageSize,
        );
  const startRecord =
    filteredBranches.length === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all"
      ? filteredBranches.length
      : Math.min(safeCurrentPage * pageSize, filteredBranches.length);

  const openNew = () => {
    setForm({
      ...emptyBranchForm,
      companyId: companies[0]?.id ?? 0,
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const edit = (branch: Branch) => {
    setForm({
      id: branch.id,
      companyId: branch.companyId,
      code: branch.code,
      name: branch.name,
      costCalculateMode: branch.costCalculateMode ?? "WAREHOUSE",
      active: branch.active,
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const save = async () => {
    if (!form.companyId) {
      notifyWarning("Company is required");
      return;
    }
    if (!form.code.trim()) {
      notifyWarning("Branch code is required");
      return;
    }
    if (!form.name.trim()) {
      notifyWarning("Branch name is required");
      return;
    }

    try {
      await api.post("/Admin/branches", {
        id: form.id,
        companyId: session?.companyId,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        costCalculateMode: form.costCalculateMode,
        active: form.active,
      });
      notifySuccess("Branch saved");
      setIsModalOpen(false);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Save failed");
    }
  };

  const remove = async (branch: Branch) => {
    const confirmed = await confirmAction(
      `Delete branch ${branch.code}?`,
      "This action cannot be undone.",
    );
    if (!confirmed) return;

    try {
      await api.delete(
        `/Admin/branches/${encodeURIComponent(String(branch.id))}`,
      );
      notifySuccess("Branch deleted");
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  return (
    <div className="company-table-wrapper">
      <div className="company-page-header">
        <div>
          <h2>{t("page.branch.title", tt("Branch"))}</h2>
          <p>
            {t(
              "page.branch.description",
              tt("Add, edit and delete branch records."),
            )}
          </p>
        </div>
      </div>
      {message && <div className="company-message">{message}</div>}

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search">
            <Search size={16} />
            <input
              className="input"
              placeholder={tt("Search branch code, name or company")}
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
            {filteredBranches.length} {tt("records")}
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
                <th>{tt("Company")}</th>
                <th>{tt("Cost calculation")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleBranches.map((branch) => {
                const company = companyById.get(branch.companyId);
                return (
                  <tr key={branch.id} onDoubleClick={() => edit(branch)}>
                    <td>
                      <span className="code-cell">{branch.code}</span>
                    </td>
                    <td>
                      <strong>{branch.name}</strong>
                    </td>
                    <td>
                      {company
                        ? `${company.companyCode || company.id} - ${company.companyName || ""}`
                        : branch.companyId}
                    </td>
                    <td>
                      <span className="flag-badge on">
                        {tt((branch.costCalculateMode ?? "WAREHOUSE") === "BRANCH" ? "Branch average cost" : "Warehouse cost")}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`flag-badge ${branch.active ? "on" : ""}`}
                      >
                        {branch.active ? "Y" : "N"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="button secondary icon-button"
                          type="button"
                          onClick={() => edit(branch)}
                          title={tt("Edit")}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="button danger icon-button"
                          type="button"
                          onClick={() => void remove(branch)}
                          title={tt("Delete")}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleBranches.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-row">
                    {tt("No branch records found.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="company-pagination">
        <p>
          {tt(
            "Double click a row or use the action buttons to edit branch data.",
          )}
        </p>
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
            aria-label={tt("Branch form")}
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">
                  {t("page.branch.title", tt("Branch"))}
                </span>
                <h2>{tt(form.id ? "Edit Branch" : "Add Branch")}</h2>
                <p>
                  {t(
                    "page.branch.description",
                    tt("Add, edit and delete branch records."),
                  )}
                </p>
              </div>
            </div>
            <div className="company-modal-body">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Branch information")}</legend>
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
                  <label className="company-field span-2">
                    <span>{tt("Name")}</span>
                    <input
                      className="company-modal-input"
                      value={form.name}
                      onChange={(event) =>
                        setForm({ ...form, name: event.target.value })
                      }
                    />
                  </label>
                  <label className="company-field">
                    <span>{tt("Cost calculation")}</span>
                    <select
                      className="company-modal-input"
                      value={form.costCalculateMode}
                      onChange={(event) =>
                        setForm({ ...form, costCalculateMode: event.target.value })
                      }
                    >
                      <option value="WAREHOUSE">{tt("Warehouse cost")}</option>
                      <option value="BRANCH">{tt("Branch average cost")}</option>
                    </select>
                  </label>
                  <label className="user-active-check">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={(event) =>
                        setForm({ ...form, active: event.target.checked })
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
