import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import DateRangePicker from "../../components/Daterangepicker/Daterangepicker";
import { useI18n } from "../../i18n";
import type {
  Department,
  Product,
  ProductVariant,
  UserSession,
  Warehouse,
} from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type GrnLine = {
  id?: number;
  purchaseOrderLineId: number;
  lineNo: number;
  productVariantId: number;
  quantity: number;
  unitCost?: number;
  price?: number;
  remark?: string | null;
  productVariant?: ProductVariant & { product?: Product };
};

type GoodsReceipt = {
  id: number;
  documentNo: string;
  companyId: number;
  branchId: number;
  departmentId: number;
  warehouseId: number;
  purchaseOrderId: number;
  receiveDate: string;
  totalAmount: number;
  status: string;
  remark?: string | null;
  department?: Department;
  purchaseOrder?: { id: number; documentNo: string };
  lines: GrnLine[];
};

type AvailablePoLine = {
  id: number;
  lineNo: number;
  productVariantId: number;
  productCode: string;
  productName: string;
  variantCode: string;
  variantName?: string | null;
  orderedQuantity: number;
  receivedQuantity: number;
  remainingQuantity: number;
  price: number;
  remark?: string | null;
};

type AvailablePo = {
  id: number;
  documentNo: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  orderDate: string;
  totalAmount: number;
  lines: AvailablePoLine[];
};

type LineForm = {
  purchaseOrderLineId: number;
  productVariantId: number;
  productLabel: string;
  quantity: number;
  remainingQuantity?: number;
  price: number;
  remark: string;
};

type FormState = {
  departmentId: number;
  warehouseId: number;
  purchaseOrderId: number;
  documentDate: string;
  remark: string;
  lines: LineForm[];
};

type Props = {
  session: UserSession;
};

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = (): FormState => ({
  departmentId: 0,
  warehouseId: 0,
  purchaseOrderId: 0,
  documentDate: today(),
  remark: "",
  lines: [],
});

const amountText = (amount: number) =>
  Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const lineText = (document: GoodsReceipt) =>
  document.lines
    ?.map((line) => {
      const variant = line.productVariant;
      const product = variant?.product;
      return `${product?.code ?? variant?.variantCode ?? line.productVariantId} x ${line.quantity}`;
    })
    .join(", ") || "-";

export function GoodsReceiptPage({ session }: Props) {
  const { t, tt } = useI18n();
  const [documents, setDocuments] = useState<GoodsReceipt[]>([]);
  const [availablePos, setAvailablePos] = useState<AvailablePo[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [editingDocument, setEditingDocument] = useState<GoodsReceipt | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);

  const companyId = session.companyId ?? 0;
  const branchId = session.branchId ?? 0;

  const totalAmount = useMemo(
    () => form.lines.reduce((sum, line) => sum + line.quantity * line.price, 0),
    [form.lines],
  );

  const filteredDocuments = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return documents.filter((document) => {
      const documentDate = String(document.receiveDate ?? "").slice(0, 10);
      const matchDateFrom = !dateFrom || documentDate >= dateFrom;
      const matchDateTo = !dateTo || documentDate <= dateTo;
      const matchSearch =
        !keyword ||
        [
          document.documentNo,
          document.department?.code,
          document.department?.name,
          document.purchaseOrder?.documentNo,
          document.status,
          document.remark,
          lineText(document),
          amountText(document.totalAmount),
        ]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(keyword));
      return matchDateFrom && matchDateTo && matchSearch;
    });
  }, [dateFrom, dateTo, documents, searchText]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredDocuments.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleDocuments =
    pageSize === "all"
      ? filteredDocuments
      : filteredDocuments.slice(
          (safeCurrentPage - 1) * pageSize,
          safeCurrentPage * pageSize,
        );
  const startRecord =
    filteredDocuments.length === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all"
      ? filteredDocuments.length
      : Math.min(safeCurrentPage * pageSize, filteredDocuments.length);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const [documentRows, poRows] = await Promise.all([
        api.get("/Procurement/goods-receipts", { params: { companyId } }),
        api.get("/Procurement/purchase-orders/available-for-grn", {
          params: { companyId },
        }),
      ]);
      setDocuments(unwrap<GoodsReceipt[]>(documentRows));
      setAvailablePos(unwrap<AvailablePo[]>(poRows));
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Cannot load GRN");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [companyId, branchId]);

  useEffect(() => {
    if (!branchId) return;
    api
      .get(`/Admin/warehouses/${branchId}`)
      .then((response) => {
        const rows = unwrap<Warehouse[]>(response).filter((row) => row.active !== false);
        setWarehouses(rows);
        setForm((current) => ({
          ...current,
          warehouseId: current.warehouseId || rows[0]?.id || 0,
        }));
      })
      .catch((error) =>
        notifyError(error instanceof Error ? error.message : "Cannot load warehouses"),
      );
  }, [branchId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [dateFrom, dateTo, pageSize, searchText]);

  const openNew = () => {
    setEditingDocument(null);
    setForm({ ...emptyForm(), warehouseId: warehouses[0]?.id ?? 0 });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setEditingDocument(null);
    setForm(emptyForm());
    setIsModalOpen(false);
  };

  const selectPo = (purchaseOrderId: number) => {
    const po = availablePos.find((item) => item.id === purchaseOrderId);
    setForm((current) => ({
      ...current,
      purchaseOrderId,
      departmentId: po?.departmentId ?? 0,
      lines:
        po?.lines.map((line) => ({
          purchaseOrderLineId: line.id,
          productVariantId: line.productVariantId,
          productLabel: `${line.productCode} / ${line.variantCode}`,
          quantity: line.remainingQuantity,
          remainingQuantity: line.remainingQuantity,
          price: line.price,
          remark: line.remark ?? "",
        })) ?? [],
    }));
  };

  const openEdit = (document: GoodsReceipt) => {
    if (document.status !== "Draft") {
      notifyWarning("Only draft GRN can be edited");
      return;
    }

    setEditingDocument(document);
    setForm({
      departmentId: document.departmentId,
      warehouseId: document.warehouseId,
      purchaseOrderId: document.purchaseOrderId,
      documentDate: String(document.receiveDate).slice(0, 10),
      remark: document.remark ?? "",
      lines:
        document.lines?.map((line) => ({
          purchaseOrderLineId: line.purchaseOrderLineId,
          productVariantId: line.productVariantId,
          productLabel: line.productVariant
            ? `${line.productVariant.product?.code ?? ""} / ${line.productVariant.variantCode ?? ""}`
            : String(line.productVariantId),
          quantity: line.quantity,
          price: line.unitCost ?? line.price ?? 0,
          remark: line.remark ?? "",
        })) ?? [],
    });
    setIsModalOpen(true);
  };

  const updateLine = (index: number, next: Partial<LineForm>) => {
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) =>
        lineIndex === index ? { ...line, ...next } : line,
      ),
    }));
  };

  const removeLine = (index: number) => {
    setForm((current) => ({
      ...current,
      lines: current.lines.filter((_, lineIndex) => lineIndex !== index),
    }));
  };

  const save = async () => {
    if (!form.purchaseOrderId || !form.departmentId || !form.warehouseId) {
      notifyWarning("Approved PO and warehouse are required");
      return;
    }
    if (form.lines.length === 0) {
      notifyWarning("At least one item is required");
      return;
    }
    const overRemaining = form.lines.find(
      (line) =>
        line.remainingQuantity !== undefined &&
        line.quantity > line.remainingQuantity,
    );
    if (overRemaining) {
      notifyWarning("GRN quantity cannot exceed PO remaining quantity");
      return;
    }

    try {
      await api.post("/Procurement/goods-receipts", {
        id: editingDocument?.id ?? 0,
        companyId,
        branchId,
        departmentId: form.departmentId,
        warehouseId: form.warehouseId,
        purchaseOrderId: form.purchaseOrderId,
        documentDate: form.documentDate,
        remark: form.remark,
        userName: session.userName,
        lines: form.lines.map((line) => ({
          purchaseOrderLineId: line.purchaseOrderLineId,
          productVariantId: line.productVariantId,
          quantity: line.quantity,
          price: line.price,
          remark: line.remark,
        })),
      });
      notifySuccess(editingDocument ? "GRN updated" : "GRN saved");
      closeModal();
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Save failed");
    }
  };

  const confirm = async (document: GoodsReceipt) => {
    const confirmed = await confirmAction(
      `Confirm ${document.documentNo}?`,
      "Confirmed GRN cannot be edited.",
    );
    if (!confirmed) return;
    try {
      await api.post(`/Procurement/goods-receipts/${document.id}/confirm`);
      notifySuccess(`${document.documentNo} confirmed`);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Confirm failed");
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{t("menu.GRN")}</h2>
          <p>{tt("Receive goods from approved purchase orders.")}</p>
        </div>
      </div>

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search pr-search">
            <Search size={16} />
            <input
              className="input"
              placeholder={tt("Search")}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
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
          <button className="button" type="button" onClick={openNew}>
            <Plus size={16} /> {tt("Add")}
          </button>
        </div>
        <div className="company-table-meta">
          <span>
            {tt("Showing")} {startRecord}-{endRecord} {tt("of")}{" "}
            {filteredDocuments.length} {tt("records")}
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
                <th>{tt("No")}</th>
                <th>{tt("Date")}</th>
                <th>{tt("PO")}</th>
                <th>{tt("Department")}</th>
                <th>{tt("Status")}</th>
                <th>{tt("Amount")}</th>
                <th>{tt("Items")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="empty-row">
                    {tt("Loading")}
                  </td>
                </tr>
              ) : visibleDocuments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-row">
                    {tt("No records found.")}
                  </td>
                </tr>
              ) : (
                visibleDocuments.map((document) => (
                  <tr
                    key={document.id}
                    onDoubleClick={() => openEdit(document)}
                    style={{
                      cursor:
                        document.status === "Draft" ? "pointer" : "not-allowed",
                    }}
                  >
                    <td>
                      <span className="code-cell">{document.documentNo}</span>
                    </td>
                    <td>{String(document.receiveDate).slice(0, 10)}</td>
                    <td>{document.purchaseOrder?.documentNo ?? document.purchaseOrderId}</td>
                    <td>
                      {document.department?.code ?? document.departmentId}
                    </td>
                    <td>
                      <span
                        className={`flag-badge ${document.status === "Confirmed" ? "on" : ""}`}
                      >
                        {document.status}
                      </span>
                    </td>
                    <td>{amountText(document.totalAmount)}</td>
                    <td>{lineText(document)}</td>
                    <td>
                      <div className="row-actions">
                        {document.status === "Draft" && (
                          <>
                            <button
                              className="button secondary icon-button"
                              type="button"
                              title={tt("Edit")}
                              onClick={() => openEdit(document)}
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              className="button secondary icon-button"
                              type="button"
                              title={tt("Confirm")}
                              onClick={() => void confirm(document)}
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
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
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage(1)}
            >
              {tt("First")}
            </button>
            <button
              className="button secondary small"
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            >
              {tt("Prev")}
            </button>
            <span className="company-page-number">
              {tt("Page")} {safeCurrentPage} / {totalPages}
            </span>
            <button
              className="button secondary small"
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
            >
              {tt("Next")}
            </button>
            <button
              className="button secondary small"
              type="button"
              disabled={safeCurrentPage >= totalPages}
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
            className="company-modal product-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Goods receipt form"
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">GRN</span>
                <h2>{editingDocument ? tt("Edit GRN") : tt("Add GRN")}</h2>
                <p>{tt("Receive goods from approved purchase orders.")}</p>
              </div>
            </div>

            <div className="company-modal-body">
              <div className="company-form-sections">
                <fieldset className="legacy-fieldset">
                  <legend>{tt("GRN information")}</legend>
                  <div className="user-expanded-grid">
                    <label className="company-field span-2">
                      <span>{tt("Approved PO")}</span>
                      <select
                        className="company-modal-input"
                        value={form.purchaseOrderId}
                        disabled={Boolean(editingDocument)}
                        onChange={(event) => selectPo(Number(event.target.value))}
                      >
                        <option value={0}>{tt("Select")}</option>
                        {editingDocument?.purchaseOrderId &&
                          !availablePos.some(
                            (po) => po.id === editingDocument.purchaseOrderId,
                          ) && (
                            <option value={editingDocument.purchaseOrderId}>
                              {editingDocument.purchaseOrder?.documentNo ??
                                `PO #${editingDocument.purchaseOrderId}`}
                            </option>
                          )}
                        {availablePos.map((po) => (
                          <option key={po.id} value={po.id}>
                            {po.documentNo} - {po.departmentCode} -{" "}
                            {amountText(po.totalAmount)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="company-field">
                      <span>{tt("Date")}</span>
                      <input
                        className="company-modal-input"
                        type="date"
                        value={form.documentDate}
                        onChange={(event) =>
                          setForm({ ...form, documentDate: event.target.value })
                        }
                      />
                    </label>
                    <label className="company-field">
                      <span>{tt("Warehouse")}</span>
                      <select
                        className="company-modal-input"
                        value={form.warehouseId}
                        onChange={(event) =>
                          setForm({ ...form, warehouseId: Number(event.target.value) })
                        }
                      >
                        <option value={0}>{tt("Select")}</option>
                        {warehouses.map((warehouse) => (
                          <option key={warehouse.id} value={warehouse.id}>
                            {warehouse.code} - {warehouse.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="company-field span-2">
                      <span>{tt("Remark")}</span>
                      <input
                        className="company-modal-input"
                        value={form.remark}
                        onChange={(event) =>
                          setForm({ ...form, remark: event.target.value })
                        }
                      />
                    </label>
                  </div>
                </fieldset>

                <fieldset className="legacy-fieldset">
                  <legend>{tt("Item lines")}</legend>
                  <div className="procurement-line-table">
                    <table className="company-table">
                      <thead>
                        <tr>
                          <th>{tt("No")}</th>
                          <th>{tt("Product Variant")}</th>
                          <th>{tt("Qty")}</th>
                          <th>{tt("Remaining")}</th>
                          <th>{tt("Unit cost")}</th>
                          <th>{tt("Amount")}</th>
                          <th>{tt("Action")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.lines.map((line, index) => (
                          <tr key={`${line.purchaseOrderLineId}-${index}`}>
                            <td>{index + 1}</td>
                            <td>
                              <span className="code-cell">
                                {line.productLabel || line.productVariantId}
                              </span>
                            </td>
                            <td>
                              <input
                                className="company-modal-input table-input"
                                type="number"
                                value={line.quantity}
                                max={line.remainingQuantity}
                                onChange={(event) =>
                                  updateLine(index, {
                                    quantity: Number(event.target.value),
                                  })
                                }
                              />
                            </td>
                            <td>{amountText(line.remainingQuantity ?? 0)}</td>
                            <td>
                              <input
                                className="company-modal-input table-input"
                                type="number"
                                value={line.price}
                                onChange={(event) =>
                                  updateLine(index, {
                                    price: Number(event.target.value),
                                  })
                                }
                              />
                            </td>
                            <td>{amountText(line.quantity * line.price)}</td>
                            <td>
                              <button
                                className="button danger icon-button"
                                type="button"
                                title={tt("Delete")}
                                onClick={() => removeLine(index)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {form.lines.length === 0 && (
                          <tr>
                            <td colSpan={7} className="empty-row">
                              {tt("Select approved PO with remaining quantity.")}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </fieldset>
              </div>
            </div>

            <div className="company-modal-actions">
              <strong>
                {tt("Total")}: {amountText(totalAmount)}
              </strong>
              <div>
                <button
                  className="button secondary"
                  type="button"
                  onClick={closeModal}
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
