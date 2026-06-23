import { useState, type ChangeEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type {
  Product,
  ProductBarcode,
  ProductMasters,
  ProductUnitConversion,
  ProductVariant,
  UserSession,
} from "../../types/models";
import { createEmptyProduct, numberFrom } from "../../models/product";

type ProductModalProps = {
  product: Product | null;
  masters: ProductMasters;
  session: UserSession;
  onClose: () => void;
  onProductChange: (product: Product) => void;
  useProductVariant: boolean;
  onSave: () => void;
};

const textKeys: Array<keyof Product> = [
  "code",
  "shopProductCode",
  "name",
  "name2",
  "productGroupCode",
  "location",
  "categoryCode",
];

const priceText = (value: number | undefined) =>
  (value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ProductModal({ product, masters, session, onClose, onProductChange, useProductVariant, onSave }: ProductModalProps) {
  const form = product ?? createEmptyProduct(session.companyId ?? 0, session.userName);
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [editingVariantIndex, setEditingVariantIndex] = useState<number | null>(null);
  const [variantDraft, setVariantDraft] = useState<ProductVariant | null>(null);
  const variants = form.variants ?? [];
  const selectedVariant = variants[selectedVariantIndex];
  const singleVariant = variants[0];

  const setField = <K extends keyof Product>(key: K, value: Product[K]) =>
    onProductChange({ ...form, [key]: value });

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = event.target;
    const checked = "checked" in event.target ? event.target.checked : false;
    const key = name as keyof Product;
    if (type === "checkbox") {
      setField(key, checked as never);
    } else if (type === "number") {
      setField(key, numberFrom(value) as never);
    } else {
      setField(key, value as never);
    }
  };

  const field = (key: keyof Product, label: string, className = "", type = "text") => (
    <label className={`company-field ${className}`}>
      <span>{label}</span>
      <input
        className="company-modal-input"
        name={key}
        type={type}
        value={String(form[key] ?? "")}
        onChange={handleChange}
      />
    </label>
  );

  const selectField = (
    key: keyof Product,
    label: string,
    rows: Array<{ code: string; name: string }>,
    className = "",
  ) => (
    <label className={`company-field ${className}`}>
      <span>{label}</span>
      <select className="company-modal-input" name={key} value={String(form[key] ?? "")} onChange={handleChange}>
        <option value="">Not set</option>
        {rows.map((row) => (
          <option key={row.code} value={row.code}>
            {row.code} - {row.name}
          </option>
        ))}
      </select>
    </label>
  );

  const updateVariant = (index: number, key: keyof ProductVariant, value: string | number | boolean) => {
    const rows = [...(form.variants ?? [])];
    rows[index] = {
      ...rows[index],
      [key]: ["costPrice", "salePrice", "guidePrice", "employeePrice", "driverPrice", "smallBuyPrice", "wholesalePrice", "vatRate", "reorderPoint", "maxStock"].includes(String(key)) ? numberFrom(value) : value,
    };
    setField("variants", rows);
  };

  const addVariant = () => {
    const nextNumber = (form.variants?.length ?? 0) + 1;
    setEditingVariantIndex(null);
    setVariantDraft(createVariantDraft(nextNumber));
  };

  const createVariantDraft = (nextNumber: number): ProductVariant => ({
    variantCode: `${form.code || "SKU"}-${String(nextNumber).padStart(2, "0")}`,
    variantName: form.name,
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
    sortOrder: nextNumber,
    unitConversions: [],
    barcodes: [],
  });

  const openEditVariant = (index: number) => {
    setSelectedVariantIndex(index);
    setEditingVariantIndex(index);
    setVariantDraft({ ...variants[index] });
  };

  const updateVariantDraft = (key: keyof ProductVariant, value: string | number | boolean | ProductUnitConversion[] | ProductBarcode[]) => {
    if (!variantDraft) return;
    setVariantDraft({
      ...variantDraft,
      [key]: ["costPrice", "salePrice", "guidePrice", "employeePrice", "driverPrice", "smallBuyPrice", "wholesalePrice", "vatRate", "reorderPoint", "maxStock"].includes(String(key)) ? numberFrom(value) : value,
    });
  };

  const updateSingleVariant = (key: keyof ProductVariant, value: string | number | boolean | ProductUnitConversion[] | ProductBarcode[]) => {
    const baseVariant = singleVariant ?? createVariantDraft(1);
    const nextVariant = {
      ...baseVariant,
      variantCode: (form.code || baseVariant.variantCode || "").trim().toUpperCase(),
      variantName: form.name || baseVariant.variantName,
      active: form.active,
      [key]: ["costPrice", "salePrice", "guidePrice", "employeePrice", "driverPrice", "smallBuyPrice", "wholesalePrice", "vatRate", "reorderPoint", "maxStock"].includes(String(key)) ? numberFrom(value) : value,
    };
    setField("variants", [nextVariant]);
  };

  const singleField = (key: keyof ProductVariant, label: string, className = "", type = "text") => (
    <label className={`company-field ${className}`}>
      <span>{label}</span>
      <input
        className="company-modal-input"
        type={type}
        value={String(singleVariant?.[key] ?? "")}
        onChange={(event) => updateSingleVariant(key, type === "number" ? numberFrom(event.target.value) : event.target.value)}
      />
    </label>
  );

  const singleSelectField = (
    key: keyof ProductVariant,
    label: string,
    rows: Array<{ code: string; name: string }>,
    className = "",
  ) => (
    <label className={`company-field ${className}`}>
      <span>{label}</span>
      <select className="company-modal-input" value={String(singleVariant?.[key] ?? "")} onChange={(event) => updateSingleVariant(key, event.target.value)}>
        <option value="">Not set</option>
        {rows.map((row) => (
          <option key={row.code} value={row.code}>
            {row.code} - {row.name}
          </option>
        ))}
      </select>
    </label>
  );

  const updateSingleConversion = (index: number, key: keyof ProductUnitConversion, value: string | number | boolean) => {
    const rows = [...(singleVariant?.unitConversions ?? [])];
    rows[index] = { ...rows[index], [key]: key === "qtyPerBase" ? numberFrom(value) : value };
    updateSingleVariant("unitConversions", rows);
  };

  const updateSingleBarcode = (index: number, key: keyof ProductBarcode, value: string | boolean) => {
    const rows = (singleVariant?.barcodes ?? []).map((row, rowIndex) => {
      if (rowIndex !== index) return key === "isDefault" && value === true ? { ...row, isDefault: false } : row;
      return { ...row, [key]: value };
    });
    const defaultBarcode = rows.find((row) => row.isDefault)?.barcode;
    const baseVariant = singleVariant ?? createVariantDraft(1);
    setField("variants", [{ ...baseVariant, barcode: defaultBarcode || baseVariant.barcode, barcodes: rows }]);
  };

  const draftField = (key: keyof ProductVariant, label: string, className = "", type = "text") => (
    <label className={`company-field ${className}`}>
      <span>{label}</span>
      <input
        className="company-modal-input"
        type={type}
        value={String(variantDraft?.[key] ?? "")}
        onChange={(event) => updateVariantDraft(key, type === "number" ? numberFrom(event.target.value) : event.target.value)}
      />
    </label>
  );

  const draftSelectField = (
    key: keyof ProductVariant,
    label: string,
    rows: Array<{ code: string; name: string }>,
    className = "",
  ) => (
    <label className={`company-field ${className}`}>
      <span>{label}</span>
      <select className="company-modal-input" value={String(variantDraft?.[key] ?? "")} onChange={(event) => updateVariantDraft(key, event.target.value)}>
        <option value="">Not set</option>
        {rows.map((row) => (
          <option key={row.code} value={row.code}>
            {row.code} - {row.name}
          </option>
        ))}
      </select>
    </label>
  );

  const updateDraftConversion = (index: number, key: keyof ProductUnitConversion, value: string | number | boolean) => {
    if (!variantDraft) return;
    const rows = [...(variantDraft.unitConversions ?? [])];
    rows[index] = { ...rows[index], [key]: key === "qtyPerBase" ? numberFrom(value) : value };
    updateVariantDraft("unitConversions", rows);
  };

  const updateDraftBarcode = (index: number, key: keyof ProductBarcode, value: string | boolean) => {
    if (!variantDraft) return;
    const rows = (variantDraft.barcodes ?? []).map((row, rowIndex) => {
      if (rowIndex !== index) return key === "isDefault" && value === true ? { ...row, isDefault: false } : row;
      return { ...row, [key]: value };
    });
    const defaultBarcode = rows.find((row) => row.isDefault)?.barcode;
    setVariantDraft({ ...variantDraft, barcode: defaultBarcode || variantDraft.barcode, barcodes: rows });
  };

  const saveVariantDraft = () => {
    if (!variantDraft) return;
    const normalizedDraft = {
      ...variantDraft,
      variantCode: variantDraft.variantCode.trim().toUpperCase(),
      variantName: variantDraft.variantName?.trim() ?? "",
    };
    const nextRows = [...variants];
    if (editingVariantIndex === null) {
      nextRows.push(normalizedDraft);
      setSelectedVariantIndex(nextRows.length - 1);
    } else {
      nextRows[editingVariantIndex] = normalizedDraft;
      setSelectedVariantIndex(editingVariantIndex);
    }
    setField("variants", nextRows);
    setVariantDraft(null);
    setEditingVariantIndex(null);
  };

  const closeVariantModal = () => {
    setVariantDraft(null);
    setEditingVariantIndex(null);
  };

  const activeVariantCount = (form.variants ?? []).filter((row) => row.active !== false).length;

  return (
    <div className="modal-backdrop product-modal-backdrop" role="presentation">
      <section className="company-modal product-modal" role="dialog" aria-modal="true" aria-label="Product form">
        <div className="company-modal-header product-modal-header">
          <div className="product-title-block">
            <span className="company-page-kicker">Product</span>
            <h2>{form.id ? "Edit Product" : "Add Product"}</h2>
            <p>{form.code || "New product"} / {form.name || "Product information, pricing, units and variants"}</p>
          </div>
          <div className="product-header-stats" aria-label="Product summary">
            <div><strong>{selectedVariant?.unitCode || "EA"}</strong><span>Variant unit</span></div>
            <div><strong>{useProductVariant ? activeVariantCount : "1:1"}</strong><span>{useProductVariant ? "Variants" : "Single SKU"}</span></div>
            <div><strong>{form.active ? "Active" : "Inactive"}</strong><span>Status</span></div>
          </div>
        </div>

        <div className="company-modal-body product-modal-body">
          <div className="product-layout">
            <fieldset className="legacy-fieldset product-panel product-main-panel">
              <legend>Product Details</legend>
              <div className="company-expanded-grid product-identity-grid">
                {field("code", "Product code")}
                {field("shopProductCode", "Shop code")}
                {field("name", "Product name")}
                {field("name2", "Product name 2")}
              </div>
            </fieldset>

            <fieldset className="legacy-fieldset product-panel product-class-panel">
              <legend>Classification</legend>
              <div className="company-expanded-grid product-class-grid">
                {selectField("categoryCode", "Category", masters.categories)}
                {field("productGroupCode", "Product group")}
                {field("location", "Location")}
              </div>
            </fieldset>
          </div>

          {!useProductVariant && (
            <>
              <fieldset className="legacy-fieldset product-panel">
                <legend>Product Stock Detail</legend>
                <div className="company-expanded-grid product-variant-edit-grid">
                  <label className="company-field">
                    <span>Default barcode</span>
                    <input className="company-modal-input" value={singleVariant?.barcode ?? ""} onChange={(event) => updateSingleVariant("barcode", event.target.value)} />
                  </label>
                  {singleSelectField("sizeCode", "Size", masters.sizes)}
                  {singleSelectField("colorCode", "Color", masters.colors)}
                  {singleSelectField("unitCode", "Base unit", masters.units)}
                  {singleField("costPrice", "Cost price", "", "number")}
                  {singleField("salePrice", "Sale price", "", "number")}
                  {singleField("reorderPoint", "Reorder point", "", "number")}
                  {singleField("maxStock", "Max stock", "", "number")}
                </div>
              </fieldset>

              <fieldset className="legacy-fieldset product-panel">
                <legend>Status</legend>
                <div className="product-check-grid">
                  <label className="system-check"><input type="checkbox" checked={singleVariant?.active !== false} onChange={(event) => updateSingleVariant("active", event.target.checked)} /> Active</label>
                  <label className="system-check"><input type="checkbox" checked={Boolean(singleVariant?.isSetProduct)} onChange={(event) => updateSingleVariant("isSetProduct", event.target.checked)} /> Set product</label>
                  <label className="system-check"><input type="checkbox" checked={Boolean(singleVariant?.lotBinTrk)} onChange={(event) => updateSingleVariant("lotBinTrk", event.target.checked)} /> Lot/Bin tracking</label>
                  <label className="system-check"><input type="checkbox" checked={Boolean(singleVariant?.canEditPrice)} onChange={(event) => updateSingleVariant("canEditPrice", event.target.checked)} /> Editable price</label>
                </div>
                <div className="company-expanded-grid product-compact-grid">
                  <label className="company-field">
                    <span>Product type</span>
                    <select className="company-modal-input" value={singleVariant?.productType ?? "PRODUCT"} onChange={(event) => updateSingleVariant("productType", event.target.value)}>
                      <option value="PRODUCT">Product</option>
                      <option value="SERVICE">Service</option>
                    </select>
                  </label>
                  <label className="company-field">
                    <span>Cost method</span>
                    <select className="company-modal-input" value={singleVariant?.averageCostMethod ?? "A"} onChange={(event) => updateSingleVariant("averageCostMethod", event.target.value)}>
                      <option value="A">Average</option>
                      <option value="F">FIFO</option>
                      <option value="X">Fix cost</option>
                    </select>
                  </label>
                  <label className="company-field">
                    <span>VAT type</span>
                    <select className="company-modal-input" value={singleVariant?.vatType ?? "V"} onChange={(event) => updateSingleVariant("vatType", event.target.value)}>
                      <option value="V">VAT</option>
                      <option value="0">Zero rated</option>
                      <option value="N">No VAT</option>
                    </select>
                  </label>
                  {singleField("vatRate", "VAT %", "", "number")}
                </div>
              </fieldset>

              <fieldset className="legacy-fieldset product-panel">
                <legend>Price and Stock</legend>
                <div className="company-expanded-grid product-price-grid">
                  {singleField("guidePrice", "Guide price", "", "number")}
                  {singleField("employeePrice", "Employee price", "", "number")}
                  {singleField("driverPrice", "Driver price", "", "number")}
                  {singleField("smallBuyPrice", "Small buy price", "", "number")}
                  {singleField("wholesalePrice", "Wholesale price", "", "number")}
                  <label className="system-check product-vat-check"><input type="checkbox" checked={singleVariant?.isVat !== false} onChange={(event) => updateSingleVariant("isVat", event.target.checked)} /> Include VAT</label>
                  {singleSelectField("minUnitCode", "Minimum unit", masters.units)}
                  {singleSelectField("buyUnitCode", "Buy unit", masters.units)}
                  {singleSelectField("saleUnitCode", "Sale unit", masters.units)}
                </div>
              </fieldset>

              <div className="product-bottom-grid">
                <fieldset className="legacy-fieldset product-panel">
                  <legend>Unit Conversion</legend>
                  <div className="product-subtable-header product-tight-header">
                    <strong>Conversion rows</strong>
                    <button className="button secondary small" type="button" onClick={() => updateSingleVariant("unitConversions", [...(singleVariant?.unitConversions ?? []), { unitCode: "", baseUnitCode: singleVariant?.unitCode || "EA", qtyPerBase: 1, active: true, sortOrder: (singleVariant?.unitConversions?.length ?? 0) + 1 }])}>Add unit</button>
                  </div>
                  <div className="product-subtable-scroll">
                    <table className="company-table product-subtable">
                      <thead><tr><th>Unit</th><th>Qty</th><th>Base</th><th>Buy</th><th>Sale</th><th></th></tr></thead>
                      <tbody>
                        {(singleVariant?.unitConversions ?? []).map((row, index) => (
                          <tr key={`${row.unitCode}-${index}`}>
                            <td>{selectInline(row.unitCode, masters.units, (value) => updateSingleConversion(index, "unitCode", value))}</td>
                            <td><input className="company-modal-input numeric" type="number" value={row.qtyPerBase} onChange={(event) => updateSingleConversion(index, "qtyPerBase", event.target.value)} /></td>
                            <td>{selectInline(row.baseUnitCode, masters.units, (value) => updateSingleConversion(index, "baseUnitCode", value))}</td>
                            <td><input type="checkbox" checked={Boolean(row.isDefaultBuy)} onChange={(event) => updateSingleConversion(index, "isDefaultBuy", event.target.checked)} /></td>
                            <td><input type="checkbox" checked={Boolean(row.isDefaultSale)} onChange={(event) => updateSingleConversion(index, "isDefaultSale", event.target.checked)} /></td>
                            <td><button className="button danger small" type="button" onClick={() => updateSingleVariant("unitConversions", (singleVariant?.unitConversions ?? []).filter((_, rowIndex) => rowIndex !== index))}>Delete</button></td>
                          </tr>
                        ))}
                        {(singleVariant?.unitConversions ?? []).length === 0 && <tr><td colSpan={6} className="empty-row">No unit conversion.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </fieldset>

                <fieldset className="legacy-fieldset product-panel">
                  <legend>Barcode</legend>
                  <div className="product-subtable-header product-tight-header">
                    <strong>Barcode rows</strong>
                    <button className="button secondary small" type="button" onClick={() => updateSingleVariant("barcodes", [...(singleVariant?.barcodes ?? []), { barcode: "", manufacturer: "", supplierCode: "", remark: "", isDefault: (singleVariant?.barcodes ?? []).length === 0, active: true, sortOrder: (singleVariant?.barcodes?.length ?? 0) + 1 }])}>Add barcode</button>
                  </div>
                  <div className="product-subtable-scroll">
                    <table className="company-table product-subtable">
                      <thead><tr><th>Barcode</th><th>Manufacturer</th><th>Supplier</th><th>Default</th><th></th></tr></thead>
                      <tbody>
                        {(singleVariant?.barcodes ?? []).map((row, index) => (
                          <tr key={`${row.barcode}-${index}`}>
                            <td><input className="company-modal-input" value={row.barcode} onChange={(event) => updateSingleBarcode(index, "barcode", event.target.value)} /></td>
                            <td><input className="company-modal-input" value={row.manufacturer ?? ""} onChange={(event) => updateSingleBarcode(index, "manufacturer", event.target.value)} /></td>
                            <td><input className="company-modal-input" value={row.supplierCode ?? ""} onChange={(event) => updateSingleBarcode(index, "supplierCode", event.target.value)} /></td>
                            <td><input type="checkbox" checked={Boolean(row.isDefault)} onChange={(event) => updateSingleBarcode(index, "isDefault", event.target.checked)} /></td>
                            <td><button className="button danger small" type="button" onClick={() => updateSingleVariant("barcodes", (singleVariant?.barcodes ?? []).filter((_, rowIndex) => rowIndex !== index))}>Delete</button></td>
                          </tr>
                        ))}
                        {(singleVariant?.barcodes ?? []).length === 0 && <tr><td colSpan={5} className="empty-row">No barcode.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </fieldset>
              </div>

              <fieldset className="legacy-fieldset product-panel">
                <legend>Items / Stones</legend>
                <div className="company-expanded-grid product-stone-grid">
                  {singleField("itemName", "Items")}
                  {singleField("stones", "Stones")}
                  {singleField("weight", "Weight")}
                  {singleField("goldKt", "Gold KT")}
                  {singleField("stoneCn", "Stone CN", "span-2")}
                </div>
              </fieldset>
            </>
          )}

          {useProductVariant && <fieldset className="legacy-fieldset product-panel product-variant-panel">
            <legend>Product Variant</legend>
            <div className="product-variant-intro">
              <div>
                <strong>SKU variants</strong>
                <span>Use variants for size, color, barcode and price differences under the same product.</span>
              </div>
              <button className="button secondary small" type="button" onClick={addVariant}><Plus size={14} /> Add variant</button>
            </div>
            <div className="product-subtable-scroll">
              <table className="company-table product-subtable product-variant-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Name</th>
                    <th>Barcode</th>
                    <th>Size</th>
                    <th>Color</th>
                    <th>Unit</th>
                    <th>Cost</th>
                    <th>Sale</th>
                    <th>VAT</th>
                    <th>Reorder</th>
                    <th>Max</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((row, index) => (
                    <tr
                      key={`${row.variantCode}-${index}`}
                      className={index === selectedVariantIndex ? "selected" : ""}
                      onClick={() => setSelectedVariantIndex(index)}
                    >
                      <td><strong>{row.variantCode || "-"}</strong></td>
                      <td className="product-variant-name-cell">{row.variantName || "-"}</td>
                      <td>{row.barcode || "-"}</td>
                      <td>{row.sizeCode || "-"}</td>
                      <td>{row.colorCode || "-"}</td>
                      <td>{row.unitCode || "-"}</td>
                      <td className="number-cell">{priceText(row.costPrice)}</td>
                      <td className="number-cell">{priceText(row.salePrice)}</td>
                      <td>{row.isVat !== false ? `${row.vatRate ?? 7}%` : "-"}</td>
                      <td className="number-cell">{priceText(row.reorderPoint)}</td>
                      <td className="number-cell">{priceText(row.maxStock)}</td>
                      <td>{row.productType || "PRODUCT"}</td>
                      <td><span className={`flag-badge ${row.active !== false ? "on" : ""}`}>{row.active !== false ? "Y" : "N"}</span></td>
                      <td>
                        <div className="row-actions">
                          <button className="button secondary icon-button" type="button" onClick={(event) => {
                            event.stopPropagation();
                            openEditVariant(index);
                          }} title="Edit variant">
                            <Pencil size={14} />
                          </button>
                          <button className="button danger icon-button" type="button" onClick={(event) => {
                            event.stopPropagation();
                            const nextRows = variants.filter((_, rowIndex) => rowIndex !== index);
                            setField("variants", nextRows);
                            setSelectedVariantIndex(Math.max(0, Math.min(index, nextRows.length - 1)));
                          }} title="Delete variant">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {variants.length === 0 && <tr><td colSpan={14} className="empty-row">No product variant.</td></tr>}
                </tbody>
              </table>
            </div>
          </fieldset>}

        </div>

        {useProductVariant && variantDraft && (
          <div className="product-variant-modal-layer" role="presentation">
            <section className="company-modal product-variant-edit-modal" role="dialog" aria-modal="true" aria-label="Product variant form">
              <div className="company-modal-header">
                <div>
                  <span className="company-page-kicker">Variant</span>
                  <h2>{editingVariantIndex === null ? "Add Variant" : "Edit Variant"}</h2>
                  <p>{variantDraft.variantCode || "New SKU"}</p>
                </div>
              </div>
              <div className="company-modal-body product-variant-edit-body">
                <fieldset className="legacy-fieldset product-panel">
                  <legend>Variant Information</legend>
                  <div className="company-expanded-grid product-variant-edit-grid">
                    <label className="company-field">
                      <span>SKU</span>
                      <input className="company-modal-input" value={variantDraft.variantCode} onChange={(event) => updateVariantDraft("variantCode", event.target.value)} />
                    </label>
                    <label className="company-field">
                      <span>Name</span>
                      <input className="company-modal-input" value={variantDraft.variantName ?? ""} onChange={(event) => updateVariantDraft("variantName", event.target.value)} />
                    </label>
                    <label className="company-field">
                      <span>Default barcode</span>
                      <input className="company-modal-input" value={variantDraft.barcode ?? ""} onChange={(event) => updateVariantDraft("barcode", event.target.value)} />
                    </label>
                    <label className="company-field">
                      <span>Size</span>
                      <select className="company-modal-input" value={variantDraft.sizeCode ?? ""} onChange={(event) => updateVariantDraft("sizeCode", event.target.value)}>
                        <option value="">Not set</option>
                        {masters.sizes.map((row) => <option key={row.code} value={row.code}>{row.code} - {row.name}</option>)}
                      </select>
                    </label>
                    <label className="company-field">
                      <span>Color</span>
                      <select className="company-modal-input" value={variantDraft.colorCode ?? ""} onChange={(event) => updateVariantDraft("colorCode", event.target.value)}>
                        <option value="">Not set</option>
                        {masters.colors.map((row) => <option key={row.code} value={row.code}>{row.code} - {row.name}</option>)}
                      </select>
                    </label>
                    <label className="company-field">
                      <span>Unit</span>
                      <select className="company-modal-input" value={variantDraft.unitCode ?? ""} onChange={(event) => updateVariantDraft("unitCode", event.target.value)}>
                        <option value="">Not set</option>
                        {masters.units.map((row) => <option key={row.code} value={row.code}>{row.code} - {row.name}</option>)}
                      </select>
                    </label>
                    <label className="company-field">
                      <span>Cost price</span>
                      <input className="company-modal-input" type="number" value={variantDraft.costPrice} onChange={(event) => updateVariantDraft("costPrice", event.target.value)} />
                    </label>
                    <label className="company-field">
                      <span>Sale price</span>
                      <input className="company-modal-input" type="number" value={variantDraft.salePrice} onChange={(event) => updateVariantDraft("salePrice", event.target.value)} />
                    </label>
                    <label className="company-field">
                      <span>Reorder point</span>
                      <input className="company-modal-input" type="number" value={variantDraft.reorderPoint ?? 0} onChange={(event) => updateVariantDraft("reorderPoint", event.target.value)} />
                    </label>
                    <label className="company-field">
                      <span>Max stock</span>
                      <input className="company-modal-input" type="number" value={variantDraft.maxStock ?? 0} onChange={(event) => updateVariantDraft("maxStock", event.target.value)} />
                    </label>
                    <label className="system-check product-variant-edit-check">
                      <input type="checkbox" checked={variantDraft.active !== false} onChange={(event) => updateVariantDraft("active", event.target.checked)} />
                      Active
                    </label>
                  </div>
                </fieldset>
                <fieldset className="legacy-fieldset product-panel">
                  <legend>Status</legend>
                  <div className="product-check-grid">
                    <label className="system-check"><input type="checkbox" checked={variantDraft.active !== false} onChange={(event) => updateVariantDraft("active", event.target.checked)} /> Active</label>
                    <label className="system-check"><input type="checkbox" checked={Boolean(variantDraft.isSetProduct)} onChange={(event) => updateVariantDraft("isSetProduct", event.target.checked)} /> Set product</label>
                    <label className="system-check"><input type="checkbox" checked={Boolean(variantDraft.lotBinTrk)} onChange={(event) => updateVariantDraft("lotBinTrk", event.target.checked)} /> Lot/Bin tracking</label>
                    <label className="system-check"><input type="checkbox" checked={Boolean(variantDraft.canEditPrice)} onChange={(event) => updateVariantDraft("canEditPrice", event.target.checked)} /> Editable price</label>
                  </div>
                  <div className="company-expanded-grid product-compact-grid">
                    <label className="company-field">
                      <span>Product type</span>
                      <select className="company-modal-input" value={variantDraft.productType ?? "PRODUCT"} onChange={(event) => updateVariantDraft("productType", event.target.value)}>
                        <option value="PRODUCT">Product</option>
                        <option value="SERVICE">Service</option>
                      </select>
                    </label>
                    <label className="company-field">
                      <span>Cost method</span>
                      <select className="company-modal-input" value={variantDraft.averageCostMethod ?? "A"} onChange={(event) => updateVariantDraft("averageCostMethod", event.target.value)}>
                        <option value="A">Average</option>
                        <option value="F">FIFO</option>
                        <option value="X">Fix cost</option>
                      </select>
                    </label>
                    <label className="company-field">
                      <span>VAT type</span>
                      <select className="company-modal-input" value={variantDraft.vatType ?? "V"} onChange={(event) => updateVariantDraft("vatType", event.target.value)}>
                        <option value="V">VAT</option>
                        <option value="0">Zero rated</option>
                        <option value="N">No VAT</option>
                      </select>
                    </label>
                    {draftField("vatRate", "VAT %", "", "number")}
                  </div>
                </fieldset>
                <fieldset className="legacy-fieldset product-panel">
                  <legend>Price and Stock</legend>
                  <div className="company-expanded-grid product-price-grid">
                    {draftField("costPrice", "Cost price", "", "number")}
                    {draftField("salePrice", "Sale price", "", "number")}
                    {draftField("guidePrice", "Guide price", "", "number")}
                    {draftField("employeePrice", "Employee price", "", "number")}
                    {draftField("driverPrice", "Driver price", "", "number")}
                    {draftField("smallBuyPrice", "Small buy price", "", "number")}
                    {draftField("wholesalePrice", "Wholesale price", "", "number")}
                    <label className="system-check product-vat-check"><input type="checkbox" checked={variantDraft.isVat !== false} onChange={(event) => updateVariantDraft("isVat", event.target.checked)} /> Include VAT</label>
                    {draftSelectField("unitCode", "Base unit", masters.units)}
                    {draftSelectField("minUnitCode", "Minimum unit", masters.units)}
                    {draftSelectField("buyUnitCode", "Buy unit", masters.units)}
                    {draftSelectField("saleUnitCode", "Sale unit", masters.units)}
                    {draftField("reorderPoint", "Reorder point", "", "number")}
                    {draftField("maxStock", "Max stock", "", "number")}
                  </div>
                </fieldset>
                <div className="product-bottom-grid">
                  <fieldset className="legacy-fieldset product-panel">
                    <legend>Unit Conversion</legend>
                    <div className="product-subtable-header product-tight-header">
                      <strong>Conversion rows</strong>
                      <button
                        className="button secondary small"
                        type="button"
                        onClick={() =>
                          updateVariantDraft("unitConversions", [
                            ...(variantDraft.unitConversions ?? []),
                            { unitCode: "", baseUnitCode: variantDraft.unitCode || "EA", qtyPerBase: 1, active: true, sortOrder: (variantDraft.unitConversions?.length ?? 0) + 1 },
                          ])
                        }
                      >
                        Add unit
                      </button>
                    </div>
                    <div className="product-subtable-scroll">
                      <table className="company-table product-subtable">
                        <thead><tr><th>Unit</th><th>Qty</th><th>Base</th><th>Buy</th><th>Sale</th><th></th></tr></thead>
                        <tbody>
                          {(variantDraft.unitConversions ?? []).map((row, index) => (
                            <tr key={`${row.unitCode}-${index}`}>
                              <td>{selectInline(row.unitCode, masters.units, (value) => updateDraftConversion(index, "unitCode", value))}</td>
                              <td><input className="company-modal-input numeric" type="number" value={row.qtyPerBase} onChange={(event) => updateDraftConversion(index, "qtyPerBase", event.target.value)} /></td>
                              <td>{selectInline(row.baseUnitCode, masters.units, (value) => updateDraftConversion(index, "baseUnitCode", value))}</td>
                              <td><input type="checkbox" checked={Boolean(row.isDefaultBuy)} onChange={(event) => updateDraftConversion(index, "isDefaultBuy", event.target.checked)} /></td>
                              <td><input type="checkbox" checked={Boolean(row.isDefaultSale)} onChange={(event) => updateDraftConversion(index, "isDefaultSale", event.target.checked)} /></td>
                              <td><button className="button danger small" type="button" onClick={() => updateVariantDraft("unitConversions", (variantDraft.unitConversions ?? []).filter((_, rowIndex) => rowIndex !== index))}>Delete</button></td>
                            </tr>
                          ))}
                          {(variantDraft.unitConversions ?? []).length === 0 && <tr><td colSpan={6} className="empty-row">No unit conversion.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </fieldset>

                  <fieldset className="legacy-fieldset product-panel">
                    <legend>Barcode</legend>
                    <div className="product-subtable-header product-tight-header">
                      <strong>Barcode rows</strong>
                      <button
                        className="button secondary small"
                        type="button"
                        onClick={() =>
                          updateVariantDraft("barcodes", [
                            ...(variantDraft.barcodes ?? []),
                            { barcode: "", manufacturer: "", supplierCode: "", remark: "", isDefault: (variantDraft.barcodes ?? []).length === 0, active: true, sortOrder: (variantDraft.barcodes?.length ?? 0) + 1 },
                          ])
                        }
                      >
                        Add barcode
                      </button>
                    </div>
                    <div className="product-subtable-scroll">
                      <table className="company-table product-subtable">
                        <thead><tr><th>Barcode</th><th>Manufacturer</th><th>Supplier</th><th>Default</th><th></th></tr></thead>
                        <tbody>
                          {(variantDraft.barcodes ?? []).map((row, index) => (
                            <tr key={`${row.barcode}-${index}`}>
                              <td><input className="company-modal-input" value={row.barcode} onChange={(event) => updateDraftBarcode(index, "barcode", event.target.value)} /></td>
                              <td><input className="company-modal-input" value={row.manufacturer ?? ""} onChange={(event) => updateDraftBarcode(index, "manufacturer", event.target.value)} /></td>
                              <td><input className="company-modal-input" value={row.supplierCode ?? ""} onChange={(event) => updateDraftBarcode(index, "supplierCode", event.target.value)} /></td>
                              <td><input type="checkbox" checked={Boolean(row.isDefault)} onChange={(event) => updateDraftBarcode(index, "isDefault", event.target.checked)} /></td>
                              <td><button className="button danger small" type="button" onClick={() => updateVariantDraft("barcodes", (variantDraft.barcodes ?? []).filter((_, rowIndex) => rowIndex !== index))}>Delete</button></td>
                            </tr>
                          ))}
                          {(variantDraft.barcodes ?? []).length === 0 && <tr><td colSpan={5} className="empty-row">No barcode.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </fieldset>
                </div>
                <fieldset className="legacy-fieldset product-panel">
                  <legend>Items / Stones</legend>
                  <div className="company-expanded-grid product-stone-grid">
                    {draftField("itemName", "Items")}
                    {draftField("stones", "Stones")}
                    {draftField("weight", "Weight")}
                    {draftField("goldKt", "Gold KT")}
                    {draftField("stoneCn", "Stone CN", "span-2")}
                  </div>
                </fieldset>
              </div>
              <div className="company-modal-actions">
                <span className="muted">Variant details are saved into the selected product when you save the product.</span>
                <div>
                  <button className="button secondary" type="button" onClick={closeVariantModal}>Cancel</button>{" "}
                  <button className="button" type="button" onClick={saveVariantDraft}>Save Variant</button>
                </div>
              </div>
            </section>
          </div>
        )}

        <div className="company-modal-actions">
          <span className="muted">{textKeys.filter((key) => form[key]).length} product fields entered</span>
          <div>
            <button className="button secondary" type="button" onClick={onClose}>Cancel</button>{" "}
            <button className="button" type="button" onClick={onSave}>Save</button>
          </div>
        </div>
      </section>
    </div>
  );
}

function selectInline(
  value: string,
  rows: Array<{ code: string; name: string }>,
  onChange: (value: string) => void,
) {
  return (
    <select className="company-modal-input" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Select</option>
      {rows.map((row) => (
        <option key={row.code} value={row.code}>{row.code}</option>
      ))}
    </select>
  );
}
