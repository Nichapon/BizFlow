import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Download, PackageCheck, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { ProductVariantSelect } from "../../components/inventory/ProductVariantSelect";
import DateRangePicker from "../../components/Daterangepicker/Daterangepicker";
import { useI18n } from "../../i18n";
import type { Product, ProductVariant, ProductVariantOption, UserSession, Warehouse } from "../../types/models";
import { confirmAction, notifyError, notifySuccess, notifyWarning } from "../../utils/feedback";

type MovementType = "TRN" | "ADJ" | "OB";

type MovementLine = {
  id?: number;
  lineNo: number;
  productVariantId: number;
  quantity: number;
  unitCost: number;
  remark?: string | null;
  productVariant?: ProductVariant & { product?: Product };
};

type MovementDocument = {
  id: number;
  documentNo: string;
  companyId: number;
  branchId: number;
  fromWarehouseId?: number;
  toWarehouseId?: number;
  warehouseId?: number;
  transferDate?: string;
  adjustmentDate?: string;
  openingDate?: string;
  status: string;
  remark?: string | null;
  shipBy?: string | null;
  shipDate?: string | null;
  receiveBy?: string | null;
  receiveDate?: string | null;
  fromWarehouse?: Warehouse;
  toWarehouse?: Warehouse;
  warehouse?: Warehouse;
  lines: MovementLine[];
};

type FormLine = {
  productVariantId: number;
  productLabel: string;
  quantity: number;
  unitCost: number;
  remark: string;
};

type FormState = {
  documentDate: string;
  fromWarehouseId: number;
  toWarehouseId: number;
  warehouseId: number;
  remark: string;
  lines: FormLine[];
};

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = (): FormState => ({
  documentDate: today(),
  fromWarehouseId: 0,
  toWarehouseId: 0,
  warehouseId: 0,
  remark: "",
  lines: [],
});

const amountText = (amount: number) =>
  Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const openingBalanceColumns = ["ProductCode", "VariantCode", "Quantity", "UnitCost", "Remark"] as const;
type ImportRow = Record<string, string>;

const csvEscape = (value: string) => /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

const toCsv = (rows: ImportRow[]) =>
  [
    openingBalanceColumns.join(","),
    ...rows.map((row) => openingBalanceColumns.map((column) => csvEscape(row[column] ?? "")).join(",")),
  ].join("\r\n");

const countReplacementCharacters = (text: string) => (text.match(/\uFFFD/g) ?? []).length;

const decodeImportFile = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (countReplacementCharacters(utf8) === 0) return utf8;
  try {
    const thai = new TextDecoder("windows-874").decode(bytes);
    return countReplacementCharacters(thai) <= countReplacementCharacters(utf8) ? thai : utf8;
  } catch {
    return utf8;
  }
};

const parseDelimited = (text: string) => {
  const delimiter = text.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let current = "";
  let row: string[] = [];
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"') {
      if (quoted && next === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      row.push(current);
      current = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      current = "";
    } else {
      current += char;
    }
  }
  row.push(current);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
};

const parseImportRows = (text: string): ImportRow[] => {
  const rows = parseDelimited(text);
  const headers = rows[0]?.map((header) => header.trim().replace(/^\uFEFF/, "")) ?? [];
  return rows.slice(1).map((values) =>
    headers.reduce<ImportRow>((row, header, index) => {
      row[header] = values[index]?.trim() ?? "";
      return row;
    }, {}),
  );
};

const numberValue = (value: string) => {
  const parsed = Number(String(value ?? "").replace(/,/g, "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

const lineText = (document: MovementDocument) =>
  document.lines?.map((line) => {
    const variant = line.productVariant;
    return `${variant?.product?.code ?? variant?.variantCode ?? line.productVariantId} x ${line.quantity}`;
  }).join(", ") || "-";

export function StockMovementPage({ session, movementType }: { session: UserSession; movementType: MovementType }) {
  const { t, tt } = useI18n();
  const [documents, setDocuments] = useState<MovementDocument[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [editingDocument, setEditingDocument] = useState<MovementDocument | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const companyId = session.companyId ?? 0;
  const branchId = session.branchId ?? 0;
  const isTransfer = movementType === "TRN";
  const isOpening = movementType === "OB";
  const listUrl = isTransfer ? "/StockMovement/transfer-notes" : isOpening ? "/StockMovement/opening-balances" : "/StockMovement/stock-adjustments";
  const confirmPath = isTransfer ? "transfer-notes" : isOpening ? "opening-balances" : "stock-adjustments";

  const totalAmount = useMemo(() => form.lines.reduce((sum, line) => sum + Math.abs(line.quantity) * line.unitCost, 0), [form.lines]);

  const filteredDocuments = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return documents.filter((document) => {
      const documentDate = String(isTransfer ? document.transferDate : isOpening ? document.openingDate : document.adjustmentDate).slice(0, 10);
      const matchDate = (!dateFrom || documentDate >= dateFrom) && (!dateTo || documentDate <= dateTo);
      const matchSearch = !keyword || [
        document.documentNo,
        document.status,
        document.remark,
        document.fromWarehouse?.code,
        document.toWarehouse?.code,
        document.warehouse?.code,
        lineText(document),
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(keyword));
      return matchDate && matchSearch;
    });
  }, [dateFrom, dateTo, documents, isTransfer, searchText]);

  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(filteredDocuments.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleDocuments = pageSize === "all" ? filteredDocuments : filteredDocuments.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize);

  const load = async () => {
    if (!companyId || !branchId) return;
    const [documentRows, warehouseRows] = await Promise.all([
      api.get(listUrl, { params: { companyId } }),
      api.get("/StockReCost/warehouses", { params: { companyId, branchId } }),
    ]);
    const nextWarehouses = unwrap<Warehouse[]>(warehouseRows);
    setDocuments(unwrap<MovementDocument[]>(documentRows));
    setWarehouses(nextWarehouses);
    setForm((current) => ({
      ...current,
      fromWarehouseId: current.fromWarehouseId || nextWarehouses[0]?.id || 0,
      toWarehouseId: current.toWarehouseId || nextWarehouses[1]?.id || 0,
      warehouseId: current.warehouseId || nextWarehouses[0]?.id || 0,
    }));
  };

  useEffect(() => {
    load().catch((error) => notifyError(error instanceof Error ? error.message : "Cannot load document"));
  }, [companyId, branchId, movementType]);

  useEffect(() => setCurrentPage(1), [dateFrom, dateTo, pageSize, searchText]);

  const openNew = () => {
    setEditingDocument(null);
    setForm({
      ...emptyForm(),
      fromWarehouseId: warehouses[0]?.id ?? 0,
      toWarehouseId: warehouses[1]?.id ?? 0,
      warehouseId: warehouses[0]?.id ?? 0,
    });
    setIsModalOpen(true);
  };

  const openEdit = (document: MovementDocument) => {
    if (document.status !== "Draft") {
      notifyWarning(`Only draft ${movementType} can be edited`);
      return;
    }
    setEditingDocument(document);
    setForm({
      documentDate: String(isTransfer ? document.transferDate : isOpening ? document.openingDate : document.adjustmentDate).slice(0, 10),
      fromWarehouseId: document.fromWarehouseId ?? 0,
      toWarehouseId: document.toWarehouseId ?? 0,
      warehouseId: document.warehouseId ?? 0,
      remark: document.remark ?? "",
      lines: document.lines?.map((line) => ({
        productVariantId: line.productVariantId,
        productLabel: line.productVariant ? `${line.productVariant.product?.code ?? ""} / ${line.productVariant.variantCode ?? ""}` : String(line.productVariantId),
        quantity: line.quantity,
        unitCost: line.unitCost,
        remark: line.remark ?? "",
      })) ?? [],
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingDocument(null);
    setForm(emptyForm());
    setIsModalOpen(false);
  };

  const addLine = () => {
    setForm((current) => ({ ...current, lines: [...current.lines, { productVariantId: 0, productLabel: "", quantity: isTransfer ? 1 : 0, unitCost: 0, remark: "" }] }));
  };

  const updateLine = (index: number, next: Partial<FormLine>) => {
    setForm((current) => ({ ...current, lines: current.lines.map((line, i) => i === index ? { ...line, ...next } : line) }));
  };

  const removeLine = (index: number) => {
    setForm((current) => ({ ...current, lines: current.lines.filter((_, i) => i !== index) }));
  };

  const exportOpeningTemplate = () => {
    const csv = toCsv([
      { ProductCode: "SKU-001", VariantCode: "SKU-001", Quantity: "100", UnitCost: "80", Remark: "Opening stock" },
      { ProductCode: "SKU-002", VariantCode: "SKU-002-BLACK", Quantity: "50", UnitCost: "95", Remark: "FIFO layer" },
    ]);
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "opening-balance-template.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const resolveVariant = async (row: ImportRow) => {
    const variantCode = String(row.VariantCode ?? "").trim();
    const productCode = String(row.ProductCode ?? "").trim();
    const keyword = variantCode || productCode;
    if (keyword.length < 3) {
      throw new Error(`ProductCode/VariantCode is required: ${JSON.stringify(row)}`);
    }

    const response = await api.get("/Procurement/product-variants", { params: { companyId, q: keyword } });
    const options = unwrap<ProductVariantOption[]>(response);
    const matched = options.find((option) =>
      option.variantCode.toLowerCase() === variantCode.toLowerCase() ||
      (!variantCode && option.productCode.toLowerCase() === productCode.toLowerCase()) ||
      (`${option.productCode}/${option.variantCode}`).toLowerCase() === keyword.toLowerCase(),
    );
    if (!matched) {
      throw new Error(`Product variant not found: ${keyword}`);
    }
    return matched;
  };

  const importOpeningFile = async (file: File) => {
    setImporting(true);
    try {
      const text = decodeImportFile(await file.arrayBuffer());
      const rows = parseImportRows(text).filter((row) => row.ProductCode || row.VariantCode);
      if (rows.length === 0) {
        notifyWarning("No import rows found");
        return;
      }

      const importedLines: FormLine[] = [];
      for (const row of rows) {
        const option = await resolveVariant(row);
        const quantity = numberValue(row.Quantity);
        if (quantity <= 0) {
          throw new Error(`Quantity must be greater than zero: ${option.variantCode}`);
        }
        importedLines.push({
          productVariantId: option.id,
          productLabel: `${option.productCode} / ${option.variantCode}`,
          quantity,
          unitCost: numberValue(row.UnitCost) || option.costPrice || 0,
          remark: row.Remark ?? "",
        });
      }

      setForm((current) => ({ ...current, lines: importedLines }));
      notifySuccess(`Imported ${importedLines.length} opening rows`);
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Import failed");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const save = async () => {
    if (isTransfer && (!form.fromWarehouseId || !form.toWarehouseId || form.fromWarehouseId === form.toWarehouseId)) {
      notifyWarning("From and to warehouse are required");
      return;
    }
    if (!isTransfer && !form.warehouseId) {
      notifyWarning("Warehouse is required");
      return;
    }
    if (form.lines.some((line) => !line.productVariantId || line.quantity === 0 || (isOpening && line.quantity < 0))) {
      notifyWarning("Product variant and quantity are required");
      return;
    }

    try {
      const payload = {
        id: editingDocument?.id ?? 0,
        companyId,
        branchId,
        documentDate: form.documentDate,
        remark: form.remark,
        userName: session.userName,
        lines: form.lines.map((line) => ({ productVariantId: line.productVariantId, quantity: line.quantity, unitCost: line.unitCost, remark: line.remark })),
      };
      await api.post(listUrl, isTransfer ? { ...payload, fromWarehouseId: form.fromWarehouseId, toWarehouseId: form.toWarehouseId } : { ...payload, warehouseId: form.warehouseId });
      notifySuccess(editingDocument ? `${movementType} updated` : `${movementType} saved`);
      closeModal();
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Save failed");
    }
  };

  const confirm = async (document: MovementDocument) => {
    const actionText = isTransfer ? "Ship" : "Confirm";
    const ok = await confirmAction(`${actionText} ${document.documentNo}?`, isTransfer ? "Stock will be deducted from the source warehouse." : `Confirmed ${movementType} cannot be edited.`);
    if (!ok) return;
    try {
      await api.post(`/StockMovement/${confirmPath}/${document.id}/confirm`);
      notifySuccess(isTransfer ? `${document.documentNo} shipped` : `${document.documentNo} confirmed`);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Confirm failed");
    }
  };

  const receive = async (document: MovementDocument) => {
    const ok = await confirmAction(`Receive ${document.documentNo}?`, "Stock will be added to the destination warehouse.");
    if (!ok) return;
    try {
      await api.post(`/StockMovement/transfer-notes/${document.id}/receive`);
      notifySuccess(`${document.documentNo} received`);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Receive failed");
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{isOpening ? tt("Opening Balance") : t(`menu.${movementType}`)}</h2>
          <p>{isTransfer ? tt("Transfer stock between warehouses.") : isOpening ? tt("Enter beginning stock before go live.") : tt("Adjust stock quantity in warehouse.")}</p>
        </div>
      </div>

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search pr-search">
            <Search size={16} />
            <input className="input" placeholder={tt("Search")} value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          </div>
          <DateRangePicker label={tt("Date range")} dateFrom={dateFrom} dateTo={dateTo} onChange={(from, to) => { setDateFrom(from); setDateTo(to); }} />
          {isOpening && (
            <button className="button secondary" type="button" onClick={exportOpeningTemplate}>
              <Download size={16} /> {tt("Export template")}
            </button>
          )}
          <button className="button" type="button" onClick={openNew}><Plus size={16} /> {tt("Add")}</button>
        </div>
        <label className="company-page-size">
          <span>{tt("Show")}</span>
          <select className="select" value={pageSize} onChange={(event) => setPageSize(event.target.value === "all" ? "all" : Number(event.target.value))}>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value="all">{tt("All")}</option>
          </select>
        </label>
      </div>

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("No")}</th>
                <th>{tt("Date")}</th>
                <th>{isTransfer ? tt("From") : tt("Warehouse")}</th>
                {isTransfer && <th>{tt("To")}</th>}
                <th>{tt("Status")}</th>
                {isTransfer && <th>{tt("Ship/Receive")}</th>}
                <th>{tt("Items")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleDocuments.map((document) => (
                <tr key={document.id} onDoubleClick={() => openEdit(document)} style={{ cursor: document.status === "Draft" ? "pointer" : "not-allowed" }}>
                  <td><span className="code-cell">{document.documentNo}</span></td>
                  <td>{String(isTransfer ? document.transferDate : isOpening ? document.openingDate : document.adjustmentDate).slice(0, 10)}</td>
                  <td>{isTransfer ? `${document.fromWarehouse?.code ?? document.fromWarehouseId}` : `${document.warehouse?.code ?? document.warehouseId}`}</td>
                  {isTransfer && <td>{document.toWarehouse?.code ?? document.toWarehouseId}</td>}
                  <td><span className={`flag-badge ${["Confirmed", "Received", "InTransit"].includes(document.status) ? "on" : ""}`}>{document.status}</span></td>
                  {isTransfer && <td>{document.shipDate ? `Ship ${String(document.shipDate).slice(0, 10)}` : "-"}{document.receiveDate ? ` / Receive ${String(document.receiveDate).slice(0, 10)}` : ""}</td>}
                  <td>{lineText(document)}</td>
                  <td>
                    <div className="row-actions">
                      {document.status === "Draft" && (
                        <>
                        <button className="button secondary icon-button" type="button" onClick={() => openEdit(document)}><Pencil size={15} /></button>
                        <button className="button secondary icon-button" type="button" title={isTransfer ? tt("Ship") : tt("Confirm")} onClick={() => void confirm(document)}><CheckCircle2 size={15} /></button>
                        </>
                      )}
                      {isTransfer && document.status === "InTransit" && (
                        <button className="button secondary icon-button" type="button" title={tt("Receive")} onClick={() => void receive(document)}><PackageCheck size={15} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visibleDocuments.length === 0 && <tr><td colSpan={isTransfer ? 8 : 6} className="empty-row">{tt("No records found.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="company-modal product-modal" role="dialog" aria-modal="true">
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">{movementType}</span>
                <h2>{editingDocument ? tt(`Edit ${movementType}`) : tt(`Add ${movementType}`)}</h2>
              </div>
            </div>
            <div className="company-modal-body">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Document information")}</legend>
                <div className="user-expanded-grid">
                  <label className="company-field">
                    <span>{tt("Date")}</span>
                    <input className="company-modal-input" type="date" value={form.documentDate} onChange={(event) => setForm({ ...form, documentDate: event.target.value })} />
                  </label>
                  {isTransfer ? (
                    <>
                      <label className="company-field">
                        <span>{tt("From warehouse")}</span>
                        <select className="company-modal-input" value={form.fromWarehouseId} onChange={(event) => setForm({ ...form, fromWarehouseId: Number(event.target.value) })}>
                          <option value={0}>{tt("Select")}</option>
                          {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</option>)}
                        </select>
                      </label>
                      <label className="company-field">
                        <span>{tt("To warehouse")}</span>
                        <select className="company-modal-input" value={form.toWarehouseId} onChange={(event) => setForm({ ...form, toWarehouseId: Number(event.target.value) })}>
                          <option value={0}>{tt("Select")}</option>
                          {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</option>)}
                        </select>
                      </label>
                    </>
                  ) : (
                    <label className="company-field">
                      <span>{tt("Warehouse")}</span>
                      <select className="company-modal-input" value={form.warehouseId} onChange={(event) => setForm({ ...form, warehouseId: Number(event.target.value) })}>
                        <option value={0}>{tt("Select")}</option>
                        {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</option>)}
                      </select>
                    </label>
                  )}
                  <label className="company-field span-2">
                    <span>{tt("Remark")}</span>
                    <input className="company-modal-input" value={form.remark} onChange={(event) => setForm({ ...form, remark: event.target.value })} />
                  </label>
                </div>
              </fieldset>

              <fieldset className="legacy-fieldset">
                <legend>{tt("Item lines")}</legend>
                <div className="row-actions">
                  <button className="button secondary small" type="button" onClick={addLine}><Plus size={15} /> {tt("Add")}</button>
                  {isOpening && (
                    <>
                      <button className="button secondary small" type="button" disabled={importing} onClick={() => fileInputRef.current?.click()}>
                        <Upload size={15} /> {importing ? tt("Importing") : tt("Import")}
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,.txt,.tsv"
                        style={{ display: "none" }}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) void importOpeningFile(file);
                        }}
                      />
                    </>
                  )}
                </div>
                <div className="procurement-line-table">
                  <table className="company-table">
                    <thead>
                      <tr>
                        <th>{tt("No")}</th>
                        <th>{tt("Product Variant")}</th>
                        <th>{tt("Qty")}</th>
                        <th>{tt("Unit cost")}</th>
                        <th>{tt("Remark")}</th>
                        <th>{tt("Action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {form.lines.map((line, index) => (
                        <tr key={index}>
                          <td>{index + 1}</td>
                          <td style={{ minWidth: 320 }}>
                            <ProductVariantSelect
                              label=""
                              value={line.productVariantId}
                              companyId={companyId}
                              onChange={(value, option?: ProductVariantOption) => updateLine(index, { productVariantId: value, productLabel: option ? `${option.productCode} / ${option.variantCode}` : "", unitCost: option?.costPrice ?? line.unitCost })}
                            />
                          </td>
                          <td><input className="company-modal-input table-input" type="number" value={line.quantity} onChange={(event) => updateLine(index, { quantity: Number(event.target.value) })} /></td>
                          <td><input className="company-modal-input table-input" type="number" value={line.unitCost} onChange={(event) => updateLine(index, { unitCost: Number(event.target.value) })} /></td>
                          <td><input className="company-modal-input table-input" value={line.remark} onChange={(event) => updateLine(index, { remark: event.target.value })} /></td>
                          <td><button className="button danger icon-button" type="button" onClick={() => removeLine(index)}><Trash2 size={15} /></button></td>
                        </tr>
                      ))}
                      {form.lines.length === 0 && <tr><td colSpan={6} className="empty-row">{tt("No product variant.")}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </fieldset>
            </div>
            <div className="company-modal-actions">
              <strong>{tt("Total")}: {amountText(totalAmount)}</strong>
              <div>
                <button className="button secondary" type="button" onClick={closeModal}>{tt("Cancel")}</button>{" "}
                <button className="button" type="button" onClick={() => void save()}>{tt("Save")}</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
