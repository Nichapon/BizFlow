import { useEffect, useMemo, useState } from "react";
import { Download, Printer, Search } from "lucide-react";
import { api, unwrap } from "../../api/client";
import DateRangePicker from "../../components/Daterangepicker/Daterangepicker";
import { useI18n } from "../../i18n";
import type { UserSession, Warehouse } from "../../types/models";
import { notifyError } from "../../utils/feedback";

type MovementReportRow = {
  id: number;
  warehouseId: number;
  warehouseCode: string;
  warehouseName: string;
  productCode: string;
  productName: string;
  variantCode: string;
  variantName?: string | null;
  documentNo: string;
  type: string;
  documentDate: string;
  quantityIn: number;
  amountIn: number;
  quantityOut: number;
  amountOut: number;
  unitCost: number;
  balanceQuantity: number;
  balanceAmount: number;
};

const today = () => new Date().toISOString().slice(0, 10);

const numberText = (value: number, digits = 2) =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const dateText = (value: string) => String(value ?? "").slice(0, 10);

const typeText = (type: string | number) => (String(type) === "7" ? "POS" : String(type));

const documentLabel = (row: MovementReportRow) =>
  `${dateText(row.documentDate)} ${row.documentNo} ${row.warehouseCode} ${typeText(row.type)}`;

const htmlEscape = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const excelCell = (value: unknown, className = "") =>
  `<td${className ? ` class="${className}"` : ""}>${htmlEscape(value)}</td>`;

export function ReportPage({ session }: { session: UserSession }) {
  const { tt } = useI18n();
  const [rows, setRows] = useState<MovementReportRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [searchText, setSearchText] = useState("");
  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  const [warehouseId, setWarehouseId] = useState(0);
  const [loading, setLoading] = useState(false);

  const companyId = session.companyId ?? 0;
  const branchId = session.branchId ?? 0;

  const groupedRows = useMemo(() => {
    const groups = new Map<string, MovementReportRow[]>();
    rows.forEach((row) => {
      const key = `${row.productCode}|${row.variantCode}`;
      groups.set(key, [...(groups.get(key) ?? []), row]);
    });
    return Array.from(groups.values());
  }, [rows]);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const [reportResponse, warehouseResponse] = await Promise.all([
        api.get("/Inventory/report/product-movement", {
          params: {
            companyId,
            dateFrom,
            dateTo,
            warehouseId,
            q: searchText.trim(),
          },
        }),
        branchId
          ? api.get("/StockReCost/warehouses", { params: { companyId, branchId } })
          : Promise.resolve({ data: { data: [] } }),
      ]);
      setRows(unwrap<MovementReportRow[]>(reportResponse));
      setWarehouses(unwrap<Warehouse[]>(warehouseResponse));
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Cannot load report");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [companyId, branchId, dateFrom, dateTo, warehouseId]);

  const handleSearch = () => void load();

  const printReport = () => {
    window.print();
  };

  const exportExcel = () => {
    const tableRows = groupedRows
      .map((group) => {
        const first = group[0];
        const totals = group.reduce(
          (sum, row) => ({
            inQty: sum.inQty + row.quantityIn,
            inAmount: sum.inAmount + row.amountIn,
            outQty: sum.outQty + row.quantityOut,
            outAmount: sum.outAmount + row.amountOut,
          }),
          { inQty: 0, inAmount: 0, outQty: 0, outAmount: 0 },
        );
        const last = group[group.length - 1];
        const detailRows = group
          .map((row) =>
            `<tr>${[
              excelCell(dateText(row.documentDate)),
              excelCell(row.documentNo),
              excelCell(typeText(row.type)),
              excelCell(documentLabel(row)),
              excelCell(row.quantityIn ? numberText(row.quantityIn) : "", "num"),
              excelCell(row.quantityIn ? numberText(row.unitCost, 4) : "", "num"),
              excelCell(row.amountIn ? numberText(row.amountIn, 4) : "", "num"),
              excelCell(row.quantityOut ? numberText(row.quantityOut) : "", "num"),
              excelCell(row.quantityOut ? numberText(row.unitCost, 4) : "", "num"),
              excelCell(row.amountOut ? numberText(row.amountOut, 4) : "", "num"),
              excelCell(numberText(row.balanceQuantity), "num"),
              excelCell(row.balanceQuantity ? numberText(row.balanceAmount / row.balanceQuantity, 4) : "0.0000", "num"),
              excelCell(numberText(row.balanceAmount, 4), "num"),
            ].join("")}</tr>`,
          )
          .join("");
        return `
          <tr class="product"><td colspan="13"><b>${htmlEscape(first.productCode)}</b> ${htmlEscape(first.productName)}</td></tr>
          ${detailRows}
          <tr class="total">
            <td colspan="4">${htmlEscape(tt("Total"))} ${htmlEscape(first.productCode)} ${group.length} ${htmlEscape(tt("records"))}</td>
            ${excelCell(numberText(totals.inQty), "num")}<td></td>${excelCell(numberText(totals.inAmount, 4), "num")}
            ${excelCell(numberText(totals.outQty), "num")}<td></td>${excelCell(numberText(totals.outAmount, 4), "num")}
            ${excelCell(numberText(last.balanceQuantity), "num")}
            ${excelCell(last.balanceQuantity ? numberText(last.balanceAmount / last.balanceQuantity, 4) : "0.0000", "num")}
            ${excelCell(numberText(last.balanceAmount, 4), "num")}
          </tr>`;
      })
      .join("");

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    table { border-collapse: collapse; font-family: Arial, Tahoma, sans-serif; font-size: 11px; }
    th, td { border: 1px solid #111827; padding: 4px 6px; }
    th { background: #f1f5f9; text-align: center; }
    .num { mso-number-format:"\\#\\,\\#\\#0\\.0000"; text-align: right; }
    .title { font-size: 18px; font-weight: 700; color: #2d2376; text-align: center; }
    .product { color: #b91c1c; font-weight: 700; }
    .total { font-weight: 700; }
  </style>
</head>
<body>
  <table>
    <tr><td colspan="13" class="title">${htmlEscape(tt("Stock Movement Report"))}</td></tr>
    <tr><td colspan="13">${htmlEscape(session.companyCode)} ${htmlEscape(tt("From"))} ${htmlEscape(dateFrom)} ${htmlEscape(tt("To"))} ${htmlEscape(dateTo)}</td></tr>
    <tr>
      <th rowspan="2">${htmlEscape(tt("Date"))}</th>
      <th rowspan="2">${htmlEscape(tt("Document No"))}</th>
      <th rowspan="2">${htmlEscape(tt("Type"))}</th>
      <th rowspan="2">${htmlEscape(tt("Reference"))}</th>
      <th colspan="3">${htmlEscape(tt("Incoming"))}</th>
      <th colspan="3">${htmlEscape(tt("Outgoing"))}</th>
      <th colspan="3">${htmlEscape(tt("Balance"))}</th>
    </tr>
    <tr>
      <th>${htmlEscape(tt("Qty"))}</th><th>${htmlEscape(tt("Unit price"))}</th><th>${htmlEscape(tt("Amount"))}</th>
      <th>${htmlEscape(tt("Qty"))}</th><th>${htmlEscape(tt("Unit price"))}</th><th>${htmlEscape(tt("Amount"))}</th>
      <th>${htmlEscape(tt("Qty"))}</th><th>${htmlEscape(tt("Unit price"))}</th><th>${htmlEscape(tt("Amount"))}</th>
    </tr>
    ${tableRows || `<tr><td colspan="13">${htmlEscape(tt("No records found."))}</td></tr>`}
  </table>
</body>
</html>`;

    const blob = new Blob(["\uFEFF", html], { type: "application/vnd.ms-excel;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `stock-movement-${dateFrom}-${dateTo}.xls`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="stock-card-report-page">
      <div className="company-page-header no-print">
        <div>
          <h2>{tt("Stock Movement Report")}</h2>
          <p>{tt("Product movement by document with running stock balance.")}</p>
        </div>
        <div className="row-actions">
          <button className="button secondary" type="button" onClick={exportExcel}>
            <Download size={16} /> {tt("Export Excel")}
          </button>
          <button className="button" type="button" onClick={printReport}>
            <Printer size={16} /> {tt("Print")}
          </button>
        </div>
      </div>

      <div className="company-table-toolbar no-print">
        <div className="company-search-actions">
          <div className="company-search pr-search">
            <Search size={16} />
            <input
              className="input"
              placeholder={tt("Search")}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleSearch();
              }}
            />
          </div>
          <DateRangePicker
            label={tt("Date range")}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onChange={(from, to) => {
              setDateFrom(from);
              setDateTo(to);
            }}
          />
          <label className="company-page-size stock-report-warehouse">
            <span>{tt("Warehouse")}</span>
            <select
              className="select"
              value={warehouseId}
              onChange={(event) => setWarehouseId(Number(event.target.value))}
            >
              <option value={0}>{tt("All")}</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} - {warehouse.name}
                </option>
              ))}
            </select>
          </label>
          <button className="button secondary" type="button" onClick={handleSearch}>
            {tt("Search")}
          </button>
        </div>
      </div>

      <section className="stock-card-paper">
        <div className="stock-card-title">
          <div className="stock-card-company">{session.companyCode || "OCC"}</div>
          <div>
            <h1>{tt("Stock Movement Report")}</h1>
            <p>
              {tt("From")} <strong>{dateText(dateFrom)}</strong> {tt("To")}{" "}
              <strong>{dateText(dateTo)}</strong>
            </p>
          </div>
          <div className="stock-card-print-meta">
            <span>{tt("Print date")} {dateText(new Date().toISOString())}</span>
            <span>{tt("Page")} 1</span>
          </div>
        </div>

        <div className="stock-card-system">[BizFlow]</div>

        <div className="stock-card-table-wrap">
          <table className="stock-card-table">
            <thead>
              <tr>
                <th rowSpan={2}>{tt("Date")}</th>
                <th rowSpan={2}>{tt("Document No")}</th>
                <th rowSpan={2}>{tt("Type")}</th>
                <th rowSpan={2}>{tt("Reference")}</th>
                <th colSpan={3}>{tt("Incoming")}</th>
                <th colSpan={3}>{tt("Outgoing")}</th>
                <th colSpan={3}>{tt("Balance")}</th>
              </tr>
              <tr>
                <th>{tt("Qty")}</th>
                <th>{tt("Unit price")}</th>
                <th>{tt("Amount")}</th>
                <th>{tt("Qty")}</th>
                <th>{tt("Unit price")}</th>
                <th>{tt("Amount")}</th>
                <th>{tt("Qty")}</th>
                <th>{tt("Unit price")}</th>
                <th>{tt("Amount")}</th>
              </tr>
            </thead>
            <tbody>
              {groupedRows.map((group) => {
                const first = group[0];
                const totals = group.reduce(
                  (sum, row) => ({
                    inQty: sum.inQty + row.quantityIn,
                    inAmount: sum.inAmount + row.amountIn,
                    outQty: sum.outQty + row.quantityOut,
                    outAmount: sum.outAmount + row.amountOut,
                  }),
                  { inQty: 0, inAmount: 0, outQty: 0, outAmount: 0 },
                );
                const last = group[group.length - 1];
                return (
                  <FragmentGroup
                    key={`${first.productCode}-${first.variantCode}`}
                    first={first}
                    group={group}
                    totals={totals}
                    last={last}
                    totalText={tt("Total")}
                    recordsText={tt("records")}
                  />
                );
              })}
              {!loading && groupedRows.length === 0 && (
                <tr>
                  <td className="empty-row" colSpan={13}>
                    {tt("No records found.")}
                  </td>
                </tr>
              )}
              {loading && (
                <tr>
                  <td className="empty-row" colSpan={13}>
                    {tt("Loading")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function FragmentGroup({
  first,
  group,
  totals,
  last,
  totalText,
  recordsText,
}: {
  first: MovementReportRow;
  group: MovementReportRow[];
  totals: { inQty: number; inAmount: number; outQty: number; outAmount: number };
  last: MovementReportRow;
  totalText: string;
  recordsText: string;
}) {
  return (
    <>
      <tr className="stock-card-product-row">
        <td colSpan={13}>
          <strong>{first.productCode}</strong>{" "}
          <span>
            {first.productName}
            {first.variantCode && first.variantCode !== first.productCode
              ? ` / ${first.variantCode}`
              : ""}
          </span>
        </td>
      </tr>
      {group.map((row) => (
        <tr key={row.id}>
          <td>{dateText(row.documentDate)}</td>
          <td>{row.documentNo}</td>
          <td>{typeText(row.type)}</td>
          <td>{documentLabel(row)}</td>
          <td className="num">{row.quantityIn ? numberText(row.quantityIn) : ""}</td>
          <td className="num">{row.quantityIn ? numberText(row.unitCost, 4) : ""}</td>
          <td className="num">{row.amountIn ? numberText(row.amountIn, 4) : ""}</td>
          <td className="num">{row.quantityOut ? numberText(row.quantityOut) : ""}</td>
          <td className="num">{row.quantityOut ? numberText(row.unitCost, 4) : ""}</td>
          <td className="num">{row.amountOut ? numberText(row.amountOut, 4) : ""}</td>
          <td className="num">{numberText(row.balanceQuantity)}</td>
          <td className="num">
            {row.balanceQuantity ? numberText(row.balanceAmount / row.balanceQuantity, 4) : "0.0000"}
          </td>
          <td className="num">{numberText(row.balanceAmount, 4)}</td>
        </tr>
      ))}
      <tr className="stock-card-total-row">
        <td colSpan={4}>
          {totalText} {first.productCode} {group.length} {recordsText}
        </td>
        <td className="num">{numberText(totals.inQty)}</td>
        <td />
        <td className="num">{numberText(totals.inAmount, 4)}</td>
        <td className="num">{numberText(totals.outQty)}</td>
        <td />
        <td className="num">{numberText(totals.outAmount, 4)}</td>
        <td className="num">{numberText(last.balanceQuantity)}</td>
        <td className="num">
          {last.balanceQuantity ? numberText(last.balanceAmount / last.balanceQuantity, 4) : "0.0000"}
        </td>
        <td className="num">{numberText(last.balanceAmount, 4)}</td>
      </tr>
    </>
  );
}
