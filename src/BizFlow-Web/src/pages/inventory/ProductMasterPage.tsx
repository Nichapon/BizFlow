import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import { mapProductMasterRow } from "../../models/product";
import type { ProductMasterRow, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

export type MasterType = "unit" | "size" | "color" | "category";
type ActiveFilter = "Y" | "N" | "ALL";

type MasterConfig = {
  title: string;
  description: string;
  titleKey: string;
  descriptionKey: string;
  listUrl: string;
  saveUrl: string;
  deleteUrl: string;
  hasHex?: boolean;
  hasParent?: boolean;
};
type PageSize = 10 | 25 | 50 | "all";
const configs: Record<MasterType, MasterConfig> = {
  unit: {
    title: "Product Unit",
    description: "Maintain product units such as EA, BOX, SET or PAIR.",
    titleKey: "page.master.unit.title",
    descriptionKey: "page.master.unit.description",
    listUrl: "/Inventory/product-units",
    saveUrl: "/Inventory/product-units",
    deleteUrl: "/Inventory/product-units",
  },
  size: {
    title: "Product Size",
    description: "Maintain size values such as S, M, L or custom dimensions.",
    titleKey: "page.master.size.title",
    descriptionKey: "page.master.size.description",
    listUrl: "/Inventory/product-sizes",
    saveUrl: "/Inventory/product-sizes",
    deleteUrl: "/Inventory/product-sizes",
  },
  color: {
    title: "Product Color",
    description: "Maintain product colors with optional hex swatches.",
    titleKey: "page.master.color.title",
    descriptionKey: "page.master.color.description",
    listUrl: "/Inventory/product-colors",
    saveUrl: "/Inventory/product-colors",
    deleteUrl: "/Inventory/product-colors",
    hasHex: true,
  },
  category: {
    title: "Product Category",
    description: "Maintain product category codes and parent category links.",
    titleKey: "page.master.category.title",
    descriptionKey: "page.master.category.description",
    listUrl: "/Inventory/product-categories",
    saveUrl: "/Inventory/product-categories",
    deleteUrl: "/Inventory/product-categories",
    hasParent: true,
  },
};

const emptyRow: ProductMasterRow = {
  code: "",
  name: "",
  active: true,
  sortOrder: 0,
  hexCode: "",
  parentCode: "",
};

type ProductMasterPageProps = {
  masterType: MasterType;
  session: UserSession;
};

export function ProductMasterPage({
  masterType,
  session,
}: ProductMasterPageProps) {
  const { t, tt } = useI18n();
  const [rows, setRows] = useState<ProductMasterRow[]>([]);
  const [form, setForm] = useState<ProductMasterRow | null>(null);
  const [editingCode, setEditingCode] = useState("");
  const [searchText, setSearchText] = useState("");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("ALL");

  const [loading, setLoading] = useState(false);
  const config = configs[masterType];
  const tableColumnCount =
    5 + (config.hasHex ? 1 : 0) + (config.hasParent ? 1 : 0);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const load = async () => {
    setLoading(true);
    try {
      const response = await api.get(config.listUrl, {
        params: {
          q: searchText.trim(),
          page: currentPage,
          pageSize: pageSize === "all" ? "ALL" : String(pageSize),
        },
      });
      setRows(
        unwrap<unknown[]>(response).map((row) =>
          mapProductMasterRow(row as Record<string, unknown>),
        ),
      );
      setTotal(
        typeof response.data?.total === "number"
          ? response.data.total
          : rows.length,
      );
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : `Cannot load ${config.title}`,
      );
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setForm(null);
    setEditingCode("");
    setSearchText("");
    setActiveFilter("ALL");
    void load();
  }, [masterType, pageSize, currentPage]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setCurrentPage(1);
      void load();
    }, 250);
    return () => window.clearTimeout(id);
  }, [searchText]);

  const totalPages = useMemo(
    () => (pageSize === "all" ? 1 : Math.max(1, Math.ceil(total / pageSize))),
    [pageSize, total],
  );
  const startRecord =
    total === 0 ? 0 : pageSize === "all" ? 1 : (currentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all" ? total : Math.min(currentPage * pageSize, total);

  /*const visibleRows = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesActive =
        activeFilter === "ALL" ||
        (activeFilter === "Y" ? row.active : !row.active);
      const matchesKeyword =
        !keyword ||
        row.code.toLowerCase().includes(keyword) ||
        row.name.toLowerCase().includes(keyword) ||
        (row.hexCode ?? "").toLowerCase().includes(keyword) ||
        (row.parentCode ?? "").toLowerCase().includes(keyword);
      return matchesActive && matchesKeyword;
    });
  }, [activeFilter, rows, searchText]);*/

  const openNew = () => {
    setEditingCode("");
    setForm(emptyRow);
  };

  const edit = (row: ProductMasterRow) => {
    setEditingCode(row.code);
    setForm({ ...emptyRow, ...row });
  };

  const save = async () => {
    if (!form) return;
    if (!form.code.trim()) {
      notifyWarning("Code is required");
      return;
    }
    if (!form.name.trim()) {
      notifyWarning("Name is required");
      return;
    }

    try {
      await api.post(config.saveUrl, {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        active: form.active,
        sortOrder: Number(form.sortOrder) || 0,
        hexCode: config.hasHex ? form.hexCode?.trim() || null : undefined,
        parentCode: config.hasParent
          ? form.parentCode?.trim().toUpperCase() || null
          : undefined,
      });
      notifySuccess(`${config.title} saved`);
      setForm(null);
      setEditingCode("");
      await load();
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "response" in error &&
        typeof (error as { response?: { data?: { message?: unknown } } })
          .response?.data?.message === "string"
          ? (error as { response: { data: { message: string } } }).response.data
              .message
          : error instanceof Error
            ? error.message
            : "Save failed";
      notifyError(message);
    }
  };

  const remove = async (row: ProductMasterRow) => {
    const confirmed = await confirmAction(
      `Delete ${config.title} ${row.code}?`,
      "If this master is already used, system will deactivate it instead.",
    );
    if (!confirmed) return;

    try {
      await api.delete(`${config.deleteUrl}/${encodeURIComponent(row.code)}`);
      notifySuccess(`${config.title} deleted`);
      await load();
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "response" in error &&
        typeof (error as { response?: { data?: { message?: unknown } } })
          .response?.data?.message === "string"
          ? (error as { response: { data: { message: string } } }).response.data
              .message
          : error instanceof Error
            ? error.message
            : "Delete failed";
      notifyError(message);
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{t(config.titleKey, config.title)}</h2>
          <p>{t(config.descriptionKey, config.description)}</p>
        </div>
      </div>

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search">
            <Search size={16} />
            <input
              className="input"
              placeholder={tt("Search code, name, color or parent")}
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
            {tt("Showing")} {startRecord}-{endRecord} {tt("of")} {total}{" "}
            {tt("records")}
          </span>
          <label className="company-page-size">
            <span>{tt("Show")}</span>
            <select
              className="select"
              value={pageSize}
              onChange={(event) => {
                setCurrentPage(1);
                setPageSize(
                  event.target.value === "all"
                    ? "all"
                    : (Number(event.target.value) as PageSize),
                );
              }}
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
          <table className="company-table product-master-table">
            <thead>
              <tr>
                <th>{tt("Code")}</th>
                <th>{tt("Name")}</th>
                {config.hasHex && <th>{tt("Color")}</th>}
                {config.hasParent && <th>{tt("Parent")}</th>}
                <th>{tt("Sort")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="empty-row" colSpan={tableColumnCount}>
                    {tt("Loading...")}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.code} onDoubleClick={() => edit(row)}>
                    <td>
                      <span className="code-cell">{row.code}</span>
                    </td>
                    <td>
                      <strong>{row.name}</strong>
                    </td>
                    {config.hasHex && (
                      <td>
                        <span
                          className="product-color-swatch"
                          style={{
                            backgroundColor: row.hexCode || "transparent",
                          }}
                        />
                        {row.hexCode || "-"}
                      </td>
                    )}
                    {config.hasParent && <td>{row.parentCode || "-"}</td>}
                    <td>{row.sortOrder}</td>
                    <td>
                      <span className={`flag-badge ${row.active ? "on" : ""}`}>
                        {row.active ? "Y" : "N"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="button secondary icon-button"
                          type="button"
                          title={tt("Edit")}
                          onClick={() => edit(row)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="button danger icon-button"
                          type="button"
                          title={tt("Delete")}
                          onClick={() => void remove(row)}
                        >
                          <Trash2 size={15} />
                        </button>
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
        <p>
          {tt(
            "Double click a row or use the action buttons to edit product data.",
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
      {form && (
        <ProductMasterModal
          config={config}
          title={t(config.titleKey, config.title)}
          description={t(config.descriptionKey, config.description)}
          tt={tt}
          editingCode={editingCode}
          form={form}
          onChange={setForm}
          onClose={() => setForm(null)}
          onSave={() => void save()}
        />
      )}
    </div>
  );
}

function ProductMasterModal({
  config,
  title,
  description,
  tt,
  editingCode,
  form,
  onChange,
  onClose,
  onSave,
}: {
  config: MasterConfig;
  title: string;
  description: string;
  tt: (text: string) => string;
  editingCode: string;
  form: ProductMasterRow;
  onChange: (row: ProductMasterRow) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="company-modal user-modal product-master-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`${title} form`}
      >
        <div className="company-modal-header">
          <div>
            <span className="company-page-kicker">{tt("Product Master")}</span>
            <h2>
              {editingCode ? `${tt("Edit")} ${title}` : `${tt("Add")} ${title}`}
            </h2>
            <p>{description}</p>
          </div>
        </div>
        <div className="company-modal-body">
          <fieldset className="legacy-fieldset">
            <legend>{tt("Master Information")}</legend>
            <div className="user-expanded-grid product-master-modal-grid">
              <label className="company-field">
                <span>{tt("Code")}</span>
                <input
                  className="company-modal-input"
                  value={form.code}
                  disabled={Boolean(editingCode)}
                  onChange={(event) =>
                    onChange({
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
                    onChange({ ...form, name: event.target.value })
                  }
                />
              </label>
              {config.hasHex && (
                <label className="company-field">
                  <span>{tt("Hex color")}</span>
                  <span className="product-color-input">
                    <input
                      className="company-modal-input"
                      value={form.hexCode ?? ""}
                      placeholder="#000000"
                      onChange={(event) =>
                        onChange({ ...form, hexCode: event.target.value })
                      }
                    />
                    <i
                      style={{ backgroundColor: form.hexCode || "transparent" }}
                    />
                  </span>
                </label>
              )}
              {config.hasParent && (
                <label className="company-field">
                  <span>{tt("Parent code")}</span>
                  <input
                    className="company-modal-input"
                    value={form.parentCode ?? ""}
                    onChange={(event) =>
                      onChange({
                        ...form,
                        parentCode: event.target.value.toUpperCase(),
                      })
                    }
                  />
                </label>
              )}
              <label className="company-field compact">
                <span>{tt("Sort")}</span>
                <input
                  className="company-modal-input"
                  type="number"
                  value={form.sortOrder}
                  onChange={(event) =>
                    onChange({
                      ...form,
                      sortOrder: Number(event.target.value) || 0,
                    })
                  }
                />
              </label>
              <label className="system-check product-master-active">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) =>
                    onChange({ ...form, active: event.target.checked })
                  }
                />
                <span>{tt("Active")}</span>
              </label>
            </div>
          </fieldset>
        </div>
        <div className="company-modal-actions">
          <span className="muted">{form.code || tt("New master code")}</span>
          <div>
            <button
              className="button secondary"
              type="button"
              onClick={onClose}
            >
              {tt("Cancel")}
            </button>{" "}
            <button className="button" type="button" onClick={onSave}>
              {tt("Save")}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
