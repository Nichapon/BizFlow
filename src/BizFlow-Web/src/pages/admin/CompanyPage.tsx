import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import {
  CompanyModal,
  emptyCompany,
} from "../../components/company/CompanyModal";
import { useI18n } from "../../i18n";
import type { Company, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";
type Props = {
  session: UserSession;
};
export function CompanyPage({ session }: Props) {
  const { t, tt } = useI18n();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [form, setForm] = useState<Company>(emptyCompany);
  const [message, setMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"company" | "system">("company");
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);

  const load = async () =>
    setCompanies(unwrap<Company[]>(await api.get("/Admin/companies")));

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, pageSize]);

  const filteredCompanies = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) {
      return companies;
    }

    return companies.filter((company) =>
      [
        company.companyCode,
        company.companyName,
        company.companyNameE,
        company.taxId,
        company.businessId,
        company.phone,
        company.fax,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [companies, searchText]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredCompanies.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleCompanies =
    pageSize === "all"
      ? filteredCompanies
      : filteredCompanies.slice(
          (safeCurrentPage - 1) * pageSize,
          safeCurrentPage * pageSize,
        );
  const startRecord =
    filteredCompanies.length === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all"
      ? filteredCompanies.length
      : Math.min(safeCurrentPage * pageSize, filteredCompanies.length);

  const openNew = () => {
    setForm(emptyCompany);
    setMessage("");
    setActiveTab("company");
    setIsModalOpen(true);
  };

  const edit = (company: Company) => {
    setForm({ ...emptyCompany, ...company, branches: [] });
    setMessage("");
    setActiveTab("company");
    setIsModalOpen(true);
  };

  const save = async () => {
    if (!form.companyCode?.trim()) {
      notifyWarning("Company code is required");
      return;
    }

    await api.post("/Admin/companies", {
      ...form,
      companyCode: form.companyCode.trim().toUpperCase(),
    });
    setForm(emptyCompany);
    notifySuccess("Company saved");
    setIsModalOpen(false);
    await load();
  };

  const remove = async (company: Company) => {
    const confirmed = await confirmAction(
      `Delete company ${company.companyCode || company.id}?`,
      "This action cannot be undone.",
    );
    if (!confirmed) return;
    try {
      await api.delete(
        `/Admin/companies/${encodeURIComponent(String(company.id))}`,
      );
      notifySuccess("Company deleted");
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  return (
    <div className="company-table-wrapper">
      <div className="company-page-header">
        <div>
          <h2>{t("page.company.title")}</h2>
          <p>{t("page.company.description")}</p>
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
            {filteredCompanies.length} {tt("records")}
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
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("Company Code")}</th>
                <th>{tt("Company Name")}</th>
                <th>{tt("Tax ID")}</th>
                <th>{tt("Phone")}</th>
                <th>{tt("VAT")}</th>
                <th>PR to PO</th>
                <th>PO to GRN</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleCompanies.map((company) => (
                <tr key={company.id} onDoubleClick={() => edit(company)}>
                  <td>
                    <span className="code-cell">
                      {company.companyCode || "-"}
                    </span>
                  </td>
                  <td>
                    <strong>{company.companyName || "-"}</strong>
                    {company.companyNameE && (
                      <span className="subtext">{company.companyNameE}</span>
                    )}
                  </td>
                  <td>{company.taxId || "-"}</td>
                  <td>{company.phone || "-"}</td>
                  <td>{company.vat ?? "-"}</td>
                  <td>
                    <span
                      className={`flag-badge ${company.prToPo === "Y" ? "on" : ""}`}
                    >
                      {company.prToPo || "N"}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`flag-badge ${company.poToGrn === "Y" ? "on" : ""}`}
                    >
                      {company.poToGrn || "N"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="button secondary icon-button"
                        type="button"
                        onClick={() => edit(company)}
                        title={tt("Edit")}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="button danger icon-button"
                        type="button"
                        onClick={() => void remove(company)}
                        title={tt("Delete")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleCompanies.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-row">
                    {tt("No company records found.")}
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
        <CompanyModal
          activeTab={activeTab}
          companies={companies}
          form={form}
          message={message}
          onClose={() => setIsModalOpen(false)}
          onFormChange={setForm}
          onSave={() => void save()}
          onTabChange={setActiveTab}
        />
      )}
    </div>
  );
}
