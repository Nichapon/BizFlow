import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { UserSession } from "../../types/models";
import { confirmAction, notifyError, notifySuccess } from "../../utils/feedback";

type PendingRow = {
  id: number;
  companyId: number;
  branchId?: number | null;
  warehouseId: number;
  warehouseCode: string;
  warehouseName: string;
  productVariantId: number;
  productCode: string;
  productName: string;
  variantCode: string;
  variantName?: string | null;
  periodYear: number;
  periodMonth: number;
  reCostFromDate: string;
  reason: string;
  status: string;
  sourceDocumentNo?: string | null;
  sourceDocumentType?: string | null;
  createDate: string;
  reCostedAt?: string | null;
};

export function ReCostPendingPage({ session }: { session: UserSession }) {
  const { tt } = useI18n();
  const [rows, setRows] = useState<PendingRow[]>([]);
  const [searchText, setSearchText] = useState("");
  const [status, setStatus] = useState("Pending");
  const [runningId, setRunningId] = useState<number | null>(null);

  const companyId = session.companyId ?? 0;

  const load = async () => {
    const response = await api.get("/StockReCost/pending-periods", { params: { companyId, status } });
    setRows(unwrap<PendingRow[]>(response));
  };

  useEffect(() => {
    if (!companyId) return;
    load().catch((error) => notifyError(error instanceof Error ? error.message : "Cannot load pending ReCost"));
  }, [companyId, status]);

  const visibleRows = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return rows;
    return rows.filter((row) =>
      [
        row.warehouseCode,
        row.warehouseName,
        row.productCode,
        row.productName,
        row.variantCode,
        row.variantName,
        row.sourceDocumentNo,
        row.reason,
        `${row.periodYear}-${row.periodMonth}`,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [rows, searchText]);

  const runRow = async (row: PendingRow) => {
    const confirmed = await confirmAction(`Run ReCost ${row.periodYear}-${String(row.periodMonth).padStart(2, "0")}?`, `${row.productCode} / ${row.variantCode}`);
    if (!confirmed) return;

    setRunningId(row.id);
    try {
      const startDate = `${row.periodYear}-${String(row.periodMonth).padStart(2, "0")}-01`;
      await api.post("/StockReCost/run", {
        companyId,
        branchId: row.branchId,
        warehouseId: row.warehouseId,
        productVariantId: row.productVariantId,
        periodYear: row.periodYear,
        periodMonth: row.periodMonth,
        reCostFromDate: startDate,
        mode: "PendingPeriod",
        userName: session.userName,
      });
      notifySuccess("ReCost completed");
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "ReCost failed");
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{tt("Pending ReCost")}</h2>
          <p>{tt("Months with backdated stock documents waiting for ReCost.")}</p>
        </div>
      </div>

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search pr-search">
            <Search size={16} />
            <input className="input" placeholder={tt("Search")} value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          </div>
          <select className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
            <option value="ALL">{tt("All")}</option>
          </select>
        </div>
        <div className="company-table-meta">
          <span>{visibleRows.length} {tt("records")}</span>
        </div>
      </div>

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("Period")}</th>
                <th>{tt("Warehouse")}</th>
                <th>{tt("Product Variant")}</th>
                <th>{tt("From date")}</th>
                <th>{tt("Source")}</th>
                <th>{tt("Reason")}</th>
                <th>{tt("Status")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.periodYear}-{String(row.periodMonth).padStart(2, "0")}</td>
                  <td>{row.warehouseCode} {row.warehouseName}</td>
                  <td>{row.productCode} / {row.variantCode} {row.variantName}</td>
                  <td>{String(row.reCostFromDate).slice(0, 10)}</td>
                  <td>{row.sourceDocumentType} {row.sourceDocumentNo}</td>
                  <td>{row.reason}</td>
                  <td><span className={`flag-badge ${row.status === "Completed" ? "on" : ""}`}>{row.status}</span></td>
                  <td>
                    {row.status === "Pending" && (
                      <button className="button secondary small" type="button" disabled={runningId === row.id} onClick={() => void runRow(row)}>
                        <RefreshCw size={15} /> {runningId === row.id ? tt("Processing") : tt("ReCost")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && <tr><td colSpan={8} className="empty-row">{tt("No records found.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
