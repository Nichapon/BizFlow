import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { api, unwrap } from "../../api/client";
import DateRangePicker from "../../components/Daterangepicker/Daterangepicker";
import { ProductVariantSelect } from "../../components/inventory/ProductVariantSelect";
import { useI18n } from "../../i18n";
import type {
  Department,
  ProcurementDocument,
  ProductVariantOption,
  UserSession,
} from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";
import { printProcurementDocument } from "../../utils/procurementPrint";

type PurchaseOrderPageProps = {
  session: UserSession;
};

type LineForm = {
  purchaseRequestLineId?: number | null;
  productVariantId: number;
  productLabel: string;
  quantity: number;
  price: number;
  remainingQuantity?: number;
  remark: string;
};

type FormState = {
  departmentId: number;
  supplierId: number;
  sourceType: "Direct" | "FromPR";
  purchaseRequestId: number;
  documentDate: string;
  remark: string;
  line: LineForm;
  lines: LineForm[];
};

type AvailablePrLine = {
  id: number;
  lineNo: number;
  productVariantId: number;
  productCode: string;
  productName: string;
  variantCode: string;
  variantName?: string | null;
  quantity: number;
  usedQuantity: number;
  remainingQuantity: number;
  price: number;
  remark?: string | null;
};

type AvailablePr = {
  id: number;
  documentNo: string;
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  requestDate: string;
  totalAmount: number;
  lines: AvailablePrLine[];
};

const today = () => new Date().toISOString().slice(0, 10);

const createEmptyLine = (): LineForm => ({
  purchaseRequestLineId: null,
  productVariantId: 0,
  productLabel: "",
  quantity: 1,
  price: 0,
  remark: "",
});

const createEmptyForm = (): FormState => ({
  departmentId: 0,
  supplierId: 0,
  sourceType: "Direct",
  purchaseRequestId: 0,
  documentDate: today(),
  remark: "",
  line: createEmptyLine(),
  lines: [],
});

const amountText = (amount: number) =>
  Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const lineText = (document: ProcurementDocument) =>
  document.lines
    ?.map((line) => {
      const variant = line.productVariant;
      const product = variant?.product;
      return `${product?.code ?? variant?.variantCode ?? line.productVariantId} x ${line.quantity}`;
    })
    .join(", ") || "-";

export function PurchaseOrderPage({ session }: PurchaseOrderPageProps) {
  const { t, tt } = useI18n();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [documents, setDocuments] = useState<ProcurementDocument[]>([]);
  const [availablePrs, setAvailablePrs] = useState<AvailablePr[]>([]);
  const [form, setForm] = useState<FormState>(createEmptyForm());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [dateFrom, setDateFrom] = useState(today());
  const [dateTo, setDateTo] = useState(today());
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingDocument, setEditingDocument] =
    useState<ProcurementDocument | null>(null);

  const companyId = session.companyId ?? 0;
  const branchId = session.branchId ?? 0;
  const canApprovePo = session.permissions.some(
    (permission) =>
      permission.menuCode.toUpperCase() === "PO" && permission.canApprove,
  );
  const canPrintPo = session.permissions.some(
    (permission) =>
      permission.menuCode.toUpperCase() === "PO" && permission.canPrint,
  );

  const totalAmount = useMemo(
    () => form.lines.reduce((sum, line) => sum + line.quantity * line.price, 0),
    [form.lines],
  );

  const filteredDocuments = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return documents.filter((document) => {
      const documentDate = String(document.orderDate ?? "").slice(0, 10);
      const matchDateFrom = !dateFrom || documentDate >= dateFrom;
      const matchDateTo = !dateTo || documentDate <= dateTo;
      const matchSearch =
        !keyword ||
        [
          document.documentNo,
          document.department?.code,
          document.department?.name,
          document.status,
          document.sourceType,
          document.purchaseRequest?.documentNo,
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
      const [departmentRows, documentRows, prRows] = await Promise.all([
        api.get("/Procurement/departments", { params: { companyId } }),
        api.get("/Procurement/purchase-orders", { params: { companyId } }),
        api.get("/Procurement/purchase-requests/available-for-po", {
          params: { companyId },
        }),
      ]);
      setDepartments(unwrap<Department[]>(departmentRows));
      setDocuments(unwrap<ProcurementDocument[]>(documentRows));
      setAvailablePrs(unwrap<AvailablePr[]>(prRows));
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Cannot load PO");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [companyId, branchId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [dateFrom, dateTo, pageSize, searchText]);

  const openNew = () => {
    setEditingDocument(null);
    setForm(createEmptyForm());
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingDocument(null);
    setForm(createEmptyForm());
  };

  const openEdit = (document: ProcurementDocument) => {
    if (document.status !== "Draft") {
      notifyWarning("Only draft PO can be edited");
      return;
    }

    setEditingDocument(document);
    setForm({
      departmentId: document.departmentId,
      supplierId: document.supplierId ?? 0,
      sourceType: document.sourceType === "FromPR" ? "FromPR" : "Direct",
      purchaseRequestId: document.purchaseRequestId ?? 0,
      documentDate: String(document.orderDate).slice(0, 10),
      remark: document.remark ?? "",
      line: createEmptyLine(),
      lines:
        document.lines?.map((line) => ({
          purchaseRequestLineId: line.purchaseRequestLineId ?? null,
          productVariantId: line.productVariantId,
          productLabel: line.productVariant
            ? `${line.productVariant.product?.code ?? ""} / ${line.productVariant.variantCode ?? ""}`
            : String(line.productVariantId),
          quantity: line.quantity,
          price: line.unitPrice ?? line.price ?? 0,
          remark: line.remark ?? "",
        })) ?? [],
    });
    setIsModalOpen(true);
  };

  const updateLine = (next: Partial<LineForm>) =>
    setForm((current) => ({
      ...current,
      line: { ...current.line, ...next },
    }));

  const onVariantChange = (value: number, option?: ProductVariantOption) => {
    updateLine({
      productVariantId: value,
      productLabel: option
        ? `${option.productCode} / ${option.variantCode}`
        : "",
      price: option?.costPrice ?? 0,
    });
  };

  const changeSourceType = (sourceType: "Direct" | "FromPR") => {
    setForm((current) => ({
      ...current,
      sourceType,
      purchaseRequestId: 0,
      departmentId: sourceType === "FromPR" ? 0 : current.departmentId,
      line: createEmptyLine(),
      lines: [],
    }));
  };

  const selectPr = (purchaseRequestId: number) => {
    const pr = availablePrs.find((item) => item.id === purchaseRequestId);
    setForm((current) => ({
      ...current,
      purchaseRequestId,
      departmentId: pr?.departmentId ?? 0,
      lines:
        pr?.lines.map((line) => ({
          purchaseRequestLineId: line.id,
          productVariantId: line.productVariantId,
          productLabel: `${line.productCode} / ${line.variantCode}`,
          quantity: line.remainingQuantity,
          remainingQuantity: line.remainingQuantity,
          price: line.price,
          remark: line.remark ?? "",
        })) ?? [],
    }));
  };

  const addLine = () => {
    if (!form.line.productVariantId || form.line.quantity <= 0) {
      notifyWarning("Product variant and quantity are required");
      return;
    }

    setForm((current) => ({
      ...current,
      lines: [...current.lines, current.line],
      line: createEmptyLine(),
    }));
  };

  const updatePoLine = (index: number, next: Partial<LineForm>) => {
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
    if (!form.departmentId) {
      notifyWarning("Department is required");
      return;
    }
    if (!form.supplierId) {
      notifyWarning("Supplier is required");
      return;
    }
    if (form.sourceType === "FromPR" && !form.purchaseRequestId) {
      notifyWarning("Approved PR is required");
      return;
    }
    if (form.lines.length === 0) {
      notifyWarning("At least one item is required");
      return;
    }
    const overRemaining = form.lines.find(
      (line) =>
        form.sourceType === "FromPR" &&
        line.remainingQuantity !== undefined &&
        line.quantity > line.remainingQuantity,
    );
    if (overRemaining) {
      notifyWarning("PO quantity cannot exceed PR remaining quantity");
      return;
    }

    try {
      await api.post("/Procurement/purchase-orders", {
        id: editingDocument?.id ?? 0,
        companyId,
        branchId,
        departmentId: form.departmentId,
        supplierId: form.supplierId,
        sourceType: form.sourceType,
        purchaseRequestId:
          form.sourceType === "FromPR" ? form.purchaseRequestId : null,
        documentDate: form.documentDate,
        remark: form.remark,
        userName: session.userName,
        lines: form.lines.map((line) => ({
          purchaseRequestLineId:
            form.sourceType === "FromPR" ? line.purchaseRequestLineId : null,
          productVariantId: line.productVariantId,
          quantity: line.quantity,
          price: line.price,
          remark: line.remark,
        })),
      });
      notifySuccess(editingDocument ? "PO updated" : "PO saved");
      closeModal();
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Save failed");
    }
  };

  const submit = async (document: ProcurementDocument) => {
    const confirmed = await confirmAction(
      `Submit ${document.documentNo}?`,
      "Document will enter approval workflow.",
    );
    if (!confirmed) return;
    try {
      await api.post(`/Procurement/PO/${document.id}/submit`);
      notifySuccess(`${document.documentNo} submitted`);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Submit failed");
    }
  };

  const findApproval = async (
    document: ProcurementDocument,
  ): Promise<{ id: number } | null> => {
    const response = await api.get("/Procurement/approvals", {
      params: { documentType: "PO", documentId: document.id },
    });
    return unwrap<{ id: number } | null>(response);
  };

  const approve = async (document: ProcurementDocument) => {
    try {
      const instance = await findApproval(document);
      if (!instance) {
        notifyWarning("Approval instance not found");
        return;
      }
      await api.post(`/Procurement/approvals/${instance.id}/approve`, {
        comment: "",
      });
      notifySuccess(`${document.documentNo} approved`);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Approve failed");
    }
  };

  const reject = async (document: ProcurementDocument) => {
    const confirmed = await confirmAction(
      `Reject ${document.documentNo}?`,
      "Document will be marked as rejected.",
    );
    if (!confirmed) return;
    try {
      const instance = await findApproval(document);
      if (!instance) {
        notifyWarning("Approval instance not found");
        return;
      }
      await api.post(`/Procurement/approvals/${instance.id}/reject`, {
        comment: "",
      });
      notifySuccess(`${document.documentNo} rejected`);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Reject failed");
    }
  };

  const requestCancelApproval = async (document: ProcurementDocument) => {
    const confirmed = await confirmAction(
      `Request cancel approval ${document.documentNo}?`,
      "PO will be removed from approved status until cancellation is reviewed.",
    );
    if (!confirmed) return;
    try {
      await api.post(
        `/Procurement/purchase-orders/${document.id}/request-cancel-approval`,
      );
      notifySuccess(`${document.documentNo} cancel approval requested`);
      await load();
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : "Request cancel failed",
      );
    }
  };

  const approveCancelRequest = async (document: ProcurementDocument) => {
    const confirmed = await confirmAction(
      `Approve cancel request ${document.documentNo}?`,
      "PO will return to Draft status.",
    );
    if (!confirmed) return;
    try {
      await api.post(
        `/Procurement/purchase-orders/${document.id}/approve-cancel-request`,
      );
      notifySuccess(`${document.documentNo} returned to Draft`);
      await load();
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : "Approve cancel failed",
      );
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{t("menu.PO")}</h2>
          <p>{tt("Purchase order can be direct or from approved PR")}</p>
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
                <th>{tt("Department")}</th>
                <th>{tt("Source")}</th>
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
                    <td>{String(document.orderDate).slice(0, 10)}</td>
                    <td>
                      {document.department?.code ?? document.departmentId}
                    </td>
                    <td>
                      {document.sourceType === "FromPR"
                        ? document.purchaseRequest?.documentNo || "From PR"
                        : "Direct"}
                    </td>
                    <td>
                      <span
                        className={`flag-badge ${document.status === "Approved" ? "on" : ""}`}
                      >
                        {document.status}
                      </span>
                    </td>
                    <td>{amountText(document.totalAmount)}</td>
                    <td>{lineText(document)}</td>
                    <td>
                      <div className="row-actions">
                        {canPrintPo && (
                          <button
                            className="button secondary icon-button"
                            type="button"
                            title={tt("Print")}
                            onClick={() =>
                              printProcurementDocument("PO", document, session)
                            }
                          >
                            <Printer size={15} />
                          </button>
                        )}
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
                              title={tt("Submit")}
                              onClick={() => void submit(document)}
                            >
                              <Send size={15} />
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
            aria-label="Purchase order form"
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">PO</span>
                <h2>{editingDocument ? tt("Edit PO") : tt("Add PO")}</h2>
                <p>{tt("Create purchase order direct or from approved PR.")}</p>
              </div>
            </div>

            <div className="company-modal-body">
              <div className="company-form-sections">
                <fieldset className="legacy-fieldset">
                  <legend>{tt("PO information")}</legend>
                  <div className="user-expanded-grid">
                    <label className="company-field">
                      <span>{tt("Source type")}</span>
                      <select
                        className="company-modal-input"
                        value={form.sourceType}
                        onChange={(event) =>
                          changeSourceType(
                            event.target.value as "Direct" | "FromPR",
                          )
                        }
                      >
                        <option value="Direct">Direct</option>
                        <option value="FromPR">From PR</option>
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
                      <span>{tt("Supplier ID")}</span>
                      <input
                        className="company-modal-input"
                        type="number"
                        value={form.supplierId}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            supplierId: Number(event.target.value),
                          })
                        }
                      />
                    </label>
                    {form.sourceType === "Direct" ? (
                      <label className="company-field">
                        <span>{tt("Department")}</span>
                        <select
                          className="company-modal-input"
                          value={form.departmentId}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              departmentId: Number(event.target.value),
                            })
                          }
                        >
                          <option value={0}>{tt("Select")}</option>
                          {departments.map((department) => (
                            <option key={department.id} value={department.id}>
                              {department.code} - {department.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <label className="company-field span-2">
                        <span>{tt("Approved PR")}</span>
                        <select
                          className="company-modal-input"
                          value={form.purchaseRequestId}
                          onChange={(event) =>
                            selectPr(Number(event.target.value))
                          }
                        >
                          <option value={0}>{tt("Select")}</option>
                          {editingDocument?.purchaseRequestId &&
                            !availablePrs.some(
                              (pr) => pr.id === editingDocument.purchaseRequestId,
                            ) && (
                              <option value={editingDocument.purchaseRequestId}>
                                {editingDocument.purchaseRequest?.documentNo ??
                                  `PR #${editingDocument.purchaseRequestId}`}
                              </option>
                            )}
                          {availablePrs.map((pr) => (
                            <option key={pr.id} value={pr.id}>
                              {pr.documentNo} - {pr.departmentCode} -{" "}
                              {amountText(pr.totalAmount)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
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

                {form.sourceType === "Direct" && (
                  <fieldset className="legacy-fieldset">
                    <legend>{tt("Add item")}</legend>
                    <div className="user-expanded-grid">
                      <ProductVariantSelect
                        label={tt("Product Variant")}
                        value={form.line.productVariantId}
                        companyId={companyId}
                        onChange={onVariantChange}
                      />
                      <label className="company-field">
                        <span>{tt("Qty")}</span>
                        <input
                          className="company-modal-input"
                          type="number"
                          value={form.line.quantity}
                          onChange={(event) =>
                            updateLine({ quantity: Number(event.target.value) })
                          }
                        />
                      </label>
                      <label className="company-field">
                        <span>{tt("Unit price")}</span>
                        <input
                          className="company-modal-input"
                          type="number"
                          value={form.line.price}
                          onChange={(event) =>
                            updateLine({ price: Number(event.target.value) })
                          }
                        />
                      </label>
                      <button
                        className="button secondary"
                        type="button"
                        onClick={addLine}
                      >
                        <Plus size={16} /> {tt("Add line")}
                      </button>
                    </div>
                  </fieldset>
                )}

                <fieldset className="legacy-fieldset">
                  <legend>{tt("Item lines")}</legend>
                  <div className="procurement-line-table">
                    <table className="company-table">
                      <thead>
                        <tr>
                          <th>{tt("No")}</th>
                          <th>{tt("Product Variant")}</th>
                          <th>{tt("Qty")}</th>
                          {form.sourceType === "FromPR" && (
                            <th>{tt("Remaining")}</th>
                          )}
                          <th>{tt("Unit price")}</th>
                          <th>{tt("Amount")}</th>
                          <th>{tt("Action")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.lines.map((line, index) => (
                          <tr key={`${line.productVariantId}-${index}`}>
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
                                  updatePoLine(index, {
                                    quantity: Number(event.target.value),
                                  })
                                }
                              />
                            </td>
                            {form.sourceType === "FromPR" && (
                              <td>{amountText(line.remainingQuantity ?? 0)}</td>
                            )}
                            <td>
                              <input
                                className="company-modal-input table-input"
                                type="number"
                                value={line.price}
                                onChange={(event) =>
                                  updatePoLine(index, {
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
                            <td
                              colSpan={form.sourceType === "FromPR" ? 7 : 6}
                              className="empty-row"
                            >
                              {form.sourceType === "FromPR"
                                ? tt(
                                    "Select approved PR with remaining quantity.",
                                  )
                                : tt("No item lines.")}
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
