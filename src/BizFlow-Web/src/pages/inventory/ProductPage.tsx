import { useEffect, useMemo, useState } from "react";
import {
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  ChevronFirst,
} from "lucide-react";
import { api, unwrap } from "../../api/client";
import { ProductModal } from "../../components/product/ProductModal";
import { useI18n } from "../../i18n";
import {
  createEmptyProduct,
  emptyProductMasters,
  mapProduct,
  mapProductMasterRow,
} from "../../models/product";
import type {
  Company,
  Product,
  ProductMasters,
  ProductVariant,
  UserSession,
} from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type PageSize = 10 | 25 | 50 | "all";
type ActiveFilter = "Y" | "N" | "ALL";

type ProductPageProps = {
  session: UserSession;
};

const ensureSingleVariant = (product: Product): Product => {
  const currentVariant = product.variants?.[0];
  const defaultVariant: ProductVariant = {
    variantCode: "",
    variantName: "",
    barcode: "",
    sizeCode: "",
    colorCode: "",
    unitCode: "EA",
    minUnitCode: "",
    buyUnitCode: "",
    saleUnitCode: "",
    productType: "PRODUCT",
    averageCostMethod: "A",
    vatType: "V",
    costPrice: 0,
    salePrice: 0,
    guidePrice: 0,
    employeePrice: 0,
    driverPrice: 0,
    smallBuyPrice: 0,
    wholesalePrice: 0,
    vatRate: 7,
    isVat: true,
    reorderPoint: 0,
    maxStock: 0,
    isSetProduct: false,
    lotBinTrk: false,
    canEditPrice: false,
    itemName: "",
    stones: "",
    weight: "",
    goldKt: "",
    stoneCn: "",
    remark: "",
    active: true,
    sortOrder: 0,
    unitConversions: [],
    barcodes: [],
  };
  const variant: ProductVariant = {
    ...defaultVariant,
    ...currentVariant,
    variantCode: product.code.trim().toUpperCase(),
    variantName: product.name,
    active: product.active,
    sortOrder: 1,
  };
  return { ...product, variants: [variant] };
};

export function ProductPage({ session }: ProductPageProps) {
  const { t, tt } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [masters, setMasters] = useState<ProductMasters>(emptyProductMasters);
  const [form, setForm] = useState<Product | null>(null);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("Y");
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [useProductVariant, setUseProductVariant] = useState(true);

  const companyId = session.companyId ?? session.companies?.[0]?.companyId ?? 0;

  const loadMasters = async () => {
    const response = await api.get("/Inventory/product-masters");
    const data = response.data ?? {};
    setMasters({
      units: Array.isArray(data.units)
        ? data.units.map(mapProductMasterRow)
        : [],
      sizes: Array.isArray(data.sizes)
        ? data.sizes.map(mapProductMasterRow)
        : [],
      colors: Array.isArray(data.colors)
        ? data.colors.map(mapProductMasterRow)
        : [],
      categories: Array.isArray(data.categories)
        ? data.categories.map(mapProductMasterRow)
        : [],
    });
  };

  const loadCompanySetting = async () => {
    if (!companyId) return;
    const response = await api.get("/Admin/companies");
    const companies = unwrap<Company[]>(response);
    const company = companies.find((row) => row.id === companyId);
    setUseProductVariant((company?.useProductVariant ?? "Y") === "Y");
  };

  const loadProducts = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const response = await api.get("/Inventory/products", {
        params: {
          companyId,
          q: searchText.trim(),
          page: currentPage,
          pageSize: pageSize === "all" ? "ALL" : String(pageSize),
          active: activeFilter,
        },
      });
      const rows = unwrap<unknown[]>(response).map((row) =>
        mapProduct(row as Record<string, unknown>),
      );
      setProducts(rows);
      setTotal(
        typeof response.data?.total === "number"
          ? response.data.total
          : rows.length,
      );
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : "Cannot load products",
      );
      setProducts([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMasters();
  }, []);

  useEffect(() => {
    void loadCompanySetting();
  }, [companyId]);

  useEffect(() => {
    void loadProducts();
  }, [companyId, currentPage, pageSize, activeFilter]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setCurrentPage(1);
      void loadProducts();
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

  const openNew = () => {
    const product = createEmptyProduct(companyId, session.userName);
    setForm(useProductVariant ? product : ensureSingleVariant(product));
  };

  const openEdit = (product: Product) => {
    const nextProduct = {
      ...createEmptyProduct(companyId, session.userName),
      ...product,
      companyId,
      modifyBy: session.userName,
    };
    setForm(useProductVariant ? nextProduct : ensureSingleVariant(nextProduct));
  };

  const save = async () => {
    if (!form) return;
    if (!form.code.trim()) {
      notifyWarning("Product code is required");
      return;
    }
    if (!form.name.trim()) {
      notifyWarning("Product name is required");
      return;
    }

    try {
      const {
        companyCode: _companyCode,
        createDate: _createDate,
        modifyDate: _modifyDate,
        ...payload
      } = form;
      const productToSave = useProductVariant
        ? form
        : ensureSingleVariant(form);
      await api.post("/Inventory/products", {
        ...payload,
        variants: productToSave.variants,
        companyId,
        code: form.code.trim().toUpperCase(),
        createBy: form.createBy || session.userName,
        modifyBy: session.userName,
      });
      notifySuccess("Product saved");
      setForm(null);
      await loadProducts();
    } catch (error) {
      const responseErrors =
        typeof error === "object" &&
        error !== null &&
        "response" in error &&
        typeof (error as { response?: { data?: { errors?: unknown } } })
          .response?.data?.errors === "object"
          ? Object.values(
              (
                error as {
                  response: { data: { errors: Record<string, string[]> } };
                }
              ).response.data.errors,
            )
              .flat()
              .join(" ")
          : "";
      const responseMessage =
        typeof error === "object" &&
        error !== null &&
        "response" in error &&
        typeof (error as { response?: { data?: { message?: unknown } } })
          .response?.data?.message === "string"
          ? (error as { response: { data: { message: string } } }).response.data
              .message
          : responseErrors
            ? responseErrors
            : error instanceof Error
              ? error.message
              : "Save product failed";
      notifyError(responseMessage);
    }
  };

  const remove = async (product: Product) => {
    const confirmed = await confirmAction(
      `Delete product ${product.code}?`,
      "If product is already used, system will deactivate it instead.",
    );
    if (!confirmed) return;
    try {
      await api.delete(
        `/Inventory/products/${encodeURIComponent(String(product.id))}`,
      );
      notifySuccess("Product deleted");
      await loadProducts();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  return (
    <div className="company-table-wrapper product-page">
      <div className="company-page-header">
        <div>
          <h2>{t("page.product.title")}</h2>
          <p>{t("page.product.description")}</p>
        </div>
      </div>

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
          <label className="company-page-size">
            <span>{tt("Active")}</span>
            <select
              className="select"
              value={activeFilter}
              onChange={(event) => {
                setCurrentPage(1);
                setActiveFilter(event.target.value as ActiveFilter);
              }}
            >
              <option value="Y">Y</option>
              <option value="N">N</option>
              <option value="ALL">{tt("All")}</option>
            </select>
          </label>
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
          <table className="company-table product-table">
            <thead>
              <tr>
                <th>{tt("Code")}</th>
                <th>{tt("Barcode")}</th>
                <th>{tt("Shop Code")}</th>
                <th>{tt("Name")}</th>
                <th>{tt("Group")}</th>
                <th>{tt("Category")}</th>
                <th>{tt("Unit")}</th>
                <th>{tt("Location")}</th>
                <th>{tt("Cost")}</th>
                <th>{tt("Sale")}</th>
                <th>{tt("VAT")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={13} className="empty-row">
                    {tt("Loading products...")}
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={13} className="empty-row">
                    {tt("No product records found.")}
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const primaryVariant =
                    product.variants?.find(
                      (variant) => variant.active !== false,
                    ) ?? product.variants?.[0];
                  return (
                    <tr
                      key={product.id}
                      onDoubleClick={() => openEdit(product)}
                    >
                      <td>
                        <span className="code-cell">
                          <Package size={14} /> {product.code}
                        </span>
                      </td>
                      <td>{primaryVariant?.barcode || "-"}</td>
                      <td>{product.shopProductCode || "-"}</td>
                      <td>
                        <strong>{product.name}</strong>
                        {product.name2 && (
                          <span className="subtext">{product.name2}</span>
                        )}
                      </td>
                      <td>{product.productGroupCode || "-"}</td>
                      <td>{product.categoryCode || "-"}</td>
                      <td>{primaryVariant?.unitCode || "-"}</td>
                      <td>{product.location || "-"}</td>
                      <td className="number-cell">
                        {(primaryVariant?.costPrice ?? 0).toLocaleString(
                          undefined,
                          { minimumFractionDigits: 2 },
                        )}
                      </td>
                      <td className="number-cell">
                        {(primaryVariant?.salePrice ?? 0).toLocaleString(
                          undefined,
                          { minimumFractionDigits: 2 },
                        )}
                      </td>
                      <td>
                        {primaryVariant?.isVat !== false
                          ? `${primaryVariant?.vatRate ?? 7}%`
                          : "-"}
                      </td>
                      <td>
                        <span
                          className={`flag-badge ${product.active ? "on" : ""}`}
                        >
                          {product.active ? "Y" : "N"}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="button secondary icon-button"
                            type="button"
                            onClick={() => openEdit(product)}
                            title={tt("Edit")}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="button danger icon-button"
                            type="button"
                            onClick={() => void remove(product)}
                            title={tt("Delete")}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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
        <ProductModal
          product={form}
          masters={masters}
          session={session}
          onClose={() => setForm(null)}
          onProductChange={setForm}
          useProductVariant={useProductVariant}
          onSave={() => void save()}
        />
      )}
    </div>
  );
}
