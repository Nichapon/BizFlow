import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import { createEmptyProduct } from "../../models/product";
import type { Product, ProductVariant, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type ProductImportPageProps = {
  session: UserSession;
};

type ImportRow = Record<string, string>;

type PreviewRow = {
  productCode: string;
  productName: string;
  variantCount: number;
  mode: "Single" | "Variants";
  status: string;
};

const columns = [
  "ProductCode",
  "ProductName",
  "ProductName2",
  "ShopProductCode",
  "ProductGroupCode",
  "CategoryCode",
  "Location",
  "Active",
  "VariantCode",
  "VariantName",
  "Barcode",
  "SizeCode",
  "ColorCode",
  "UnitCode",
  "MinUnitCode",
  "BuyUnitCode",
  "SaleUnitCode",
  "ProductType",
  "CostPrice",
  "SalePrice",
  "GuidePrice",
  "EmployeePrice",
  "DriverPrice",
  "SmallBuyPrice",
  "WholesalePrice",
  "VatRate",
  "IsVat",
  "ReorderPoint",
  "MaxStock",
  "IsSetProduct",
  "LotBinTrk",
  "CanEditPrice",
  "ItemName",
  "Stones",
  "Weight",
  "GoldKt",
  "StoneCn",
  "Remark",
] as const;

const sampleRows: ImportRow[] = [
  {
    ProductCode: "SKU-NOVAR-001",
    ProductName: "Sample product without variants",
    ProductName2: "",
    ShopProductCode: "SHOP-001",
    ProductGroupCode: "GENERAL",
    CategoryCode: "GENERAL",
    Location: "A01",
    Active: "Y",
    VariantCode: "",
    VariantName: "",
    Barcode: "885100000001",
    SizeCode: "",
    ColorCode: "",
    UnitCode: "EA",
    MinUnitCode: "EA",
    BuyUnitCode: "EA",
    SaleUnitCode: "EA",
    ProductType: "PRODUCT",
    CostPrice: "80",
    SalePrice: "120",
    GuidePrice: "120",
    EmployeePrice: "115",
    DriverPrice: "110",
    SmallBuyPrice: "118",
    WholesalePrice: "100",
    VatRate: "7",
    IsVat: "Y",
    ReorderPoint: "5",
    MaxStock: "100",
    IsSetProduct: "N",
    LotBinTrk: "N",
    CanEditPrice: "N",
    ItemName: "",
    Stones: "",
    Weight: "",
    GoldKt: "",
    StoneCn: "",
    Remark: "No variant example: VariantCode blank will use ProductCode",
  },
  {
    ProductCode: "SKU-VAR-001",
    ProductName: "Sample product with variants",
    ProductName2: "",
    ShopProductCode: "SHOP-002",
    ProductGroupCode: "GENERAL",
    CategoryCode: "GENERAL",
    Location: "B01",
    Active: "Y",
    VariantCode: "SKU-VAR-001-S",
    VariantName: "Small / Black",
    Barcode: "885100000002",
    SizeCode: "S",
    ColorCode: "BLACK",
    UnitCode: "EA",
    MinUnitCode: "EA",
    BuyUnitCode: "EA",
    SaleUnitCode: "EA",
    ProductType: "PRODUCT",
    CostPrice: "90",
    SalePrice: "150",
    GuidePrice: "150",
    EmployeePrice: "145",
    DriverPrice: "140",
    SmallBuyPrice: "148",
    WholesalePrice: "130",
    VatRate: "7",
    IsVat: "Y",
    ReorderPoint: "10",
    MaxStock: "200",
    IsSetProduct: "N",
    LotBinTrk: "N",
    CanEditPrice: "N",
    ItemName: "",
    Stones: "",
    Weight: "",
    GoldKt: "",
    StoneCn: "",
    Remark: "Variant row 1",
  },
  {
    ProductCode: "SKU-VAR-001",
    ProductName: "Sample product with variants",
    ProductName2: "",
    ShopProductCode: "SHOP-002",
    ProductGroupCode: "GENERAL",
    CategoryCode: "GENERAL",
    Location: "B01",
    Active: "Y",
    VariantCode: "SKU-VAR-001-M",
    VariantName: "Medium / White",
    Barcode: "885100000003",
    SizeCode: "M",
    ColorCode: "WHITE",
    UnitCode: "EA",
    MinUnitCode: "EA",
    BuyUnitCode: "EA",
    SaleUnitCode: "EA",
    ProductType: "PRODUCT",
    CostPrice: "95",
    SalePrice: "160",
    GuidePrice: "160",
    EmployeePrice: "155",
    DriverPrice: "150",
    SmallBuyPrice: "158",
    WholesalePrice: "140",
    VatRate: "7",
    IsVat: "Y",
    ReorderPoint: "10",
    MaxStock: "200",
    IsSetProduct: "N",
    LotBinTrk: "N",
    CanEditPrice: "N",
    ItemName: "",
    Stones: "",
    Weight: "",
    GoldKt: "",
    StoneCn: "",
    Remark: "Variant row 2",
  },
];

const normalize = (value: string) => value.trim();
const upper = (value: string) => normalize(value).toUpperCase();
const numberValue = (value: string, fallback = 0) => {
  const parsed = Number(normalize(value));
  return Number.isFinite(parsed) ? parsed : fallback;
};
const boolValue = (value: string, fallback = true) => {
  const normalized = upper(value);
  if (!normalized) return fallback;
  return ["Y", "YES", "TRUE", "1", "ACTIVE"].includes(normalized);
};

const csvEscape = (value: string) => {
  const text = value ?? "";
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const toCsv = (rows: ImportRow[]) =>
  [
    columns.join(","),
    ...rows.map((row) =>
      columns.map((column) => csvEscape(row[column] ?? "")).join(","),
    ),
  ].join("\r\n");

const countReplacementCharacters = (text: string) =>
  (text.match(/\uFFFD/g) ?? []).length;

const decodeImportFile = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(bytes);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(bytes);
  }

  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (countReplacementCharacters(utf8) === 0) {
    return utf8;
  }

  try {
    const thai = new TextDecoder("windows-874").decode(bytes);
    return countReplacementCharacters(thai) <= countReplacementCharacters(utf8)
      ? thai
      : utf8;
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
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
      current = "";
    } else {
      current += char;
    }
  }

  row.push(current);
  if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  return rows;
};

const parseRows = (text: string): ImportRow[] => {
  const table = parseDelimited(text.replace(/^\uFEFF/, ""));
  if (table.length < 2) return [];
  const headers = table[0].map((cell) => normalize(cell));
  return table.slice(1).map((cells) =>
    headers.reduce<ImportRow>((row, header, index) => {
      row[header] = cells[index] ?? "";
      return row;
    }, {}),
  );
};

const rowValue = (row: ImportRow, key: string) => row[key] ?? "";

const rowToVariant = (
  row: ImportRow,
  productCode: string,
  productName: string,
  index: number,
): ProductVariant => ({
  variantCode: upper(rowValue(row, "VariantCode")) || productCode,
  variantName: normalize(rowValue(row, "VariantName")) || productName,
  barcode: normalize(rowValue(row, "Barcode")),
  sizeCode: upper(rowValue(row, "SizeCode")),
  colorCode: upper(rowValue(row, "ColorCode")),
  unitCode: upper(rowValue(row, "UnitCode")) || "EA",
  minUnitCode: upper(rowValue(row, "MinUnitCode")),
  buyUnitCode: upper(rowValue(row, "BuyUnitCode")),
  saleUnitCode: upper(rowValue(row, "SaleUnitCode")),
  productType: upper(rowValue(row, "ProductType")) || "PRODUCT",
  averageCostMethod: "A",
  vatType: "V",
  costPrice: numberValue(rowValue(row, "CostPrice")),
  salePrice: numberValue(rowValue(row, "SalePrice")),
  guidePrice: numberValue(rowValue(row, "GuidePrice")),
  employeePrice: numberValue(rowValue(row, "EmployeePrice")),
  driverPrice: numberValue(rowValue(row, "DriverPrice")),
  smallBuyPrice: numberValue(rowValue(row, "SmallBuyPrice")),
  wholesalePrice: numberValue(rowValue(row, "WholesalePrice")),
  vatRate: numberValue(rowValue(row, "VatRate"), 7),
  isVat: boolValue(rowValue(row, "IsVat"), true),
  reorderPoint: numberValue(rowValue(row, "ReorderPoint")),
  maxStock: numberValue(rowValue(row, "MaxStock")),
  isSetProduct: boolValue(rowValue(row, "IsSetProduct"), false),
  lotBinTrk: boolValue(rowValue(row, "LotBinTrk"), false),
  canEditPrice: boolValue(rowValue(row, "CanEditPrice"), false),
  itemName: normalize(rowValue(row, "ItemName")),
  stones: normalize(rowValue(row, "Stones")),
  weight: normalize(rowValue(row, "Weight")),
  goldKt: normalize(rowValue(row, "GoldKt")),
  stoneCn: normalize(rowValue(row, "StoneCn")),
  remark: normalize(rowValue(row, "Remark")),
  active: boolValue(rowValue(row, "Active"), true),
  sortOrder: index + 1,
  unitConversions: [],
  barcodes: [],
});

const rowsToProducts = (
  rows: ImportRow[],
  companyId: number,
  userName: string,
) => {
  const grouped = new Map<string, ImportRow[]>();
  for (const row of rows) {
    const code = upper(rowValue(row, "ProductCode"));
    if (!code) continue;
    grouped.set(code, [...(grouped.get(code) ?? []), row]);
  }

  return [...grouped.entries()].map(([code, productRows]) => {
    const first = productRows[0];
    const name = normalize(rowValue(first, "ProductName"));
    const product: Product = {
      ...createEmptyProduct(companyId, userName),
      companyId,
      code,
      name,
      name2: normalize(rowValue(first, "ProductName2")),
      shopProductCode: normalize(rowValue(first, "ShopProductCode")),
      productGroupCode: upper(rowValue(first, "ProductGroupCode")),
      categoryCode: upper(rowValue(first, "CategoryCode")),
      location: normalize(rowValue(first, "Location")),
      active: boolValue(rowValue(first, "Active"), true),
      createBy: userName,
      modifyBy: userName,
      variants: productRows.map((row, index) =>
        rowToVariant(row, code, name, index),
      ),
    };
    return product;
  });
};

export function ProductImportPage({ session }: ProductImportPageProps) {
  const { t, tt } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, label: "" });
  const companyId = session.companyId ?? session.companies?.[0]?.companyId ?? 0;
  // เพิ่ม state เก็บผลลัพธ์การ import แยกจาก preview เดิม
  const [importResults, setImportResults] = useState<
    Record<string, { status: "Ready" | "Success" | "Error"; remarks: string }>
  >({});
  const products = useMemo(
    () => rowsToProducts(rows, companyId, session.userName),
    [companyId, rows, session.userName],
  );
  const errors = useMemo(() => {
    const messages: string[] = [];
    const codes = new Set<string>();
    const barcodes = new Set<string>();
    rows.forEach((row, index) => {
      const line = index + 2;
      const productCode = upper(rowValue(row, "ProductCode"));
      const productName = normalize(rowValue(row, "ProductName"));
      const variantCode = upper(rowValue(row, "VariantCode")) || productCode;
      const barcode = normalize(rowValue(row, "Barcode"));
      if (!productCode) messages.push(`Line ${line}: ProductCode is required`);
      if (!productName) messages.push(`Line ${line}: ProductName is required`);
      if (variantCode) {
        const variantKey = `${productCode}|${variantCode}`;
        if (codes.has(variantKey))
          messages.push(`Line ${line}: VariantCode duplicated in product`);
        codes.add(variantKey);
      }
      if (barcode) {
        if (barcodes.has(barcode.toLowerCase()))
          messages.push(`Line ${line}: Barcode duplicated in file`);
        barcodes.add(barcode.toLowerCase());
      }
    });
    return messages;
  }, [rows]);

  const previewRows: PreviewRow[] = products.map((product) => {
    const result = importResults[product.code];
    return {
      productCode: product.code,
      productName: product.name,
      variantCount: product.variants?.length ?? 0,
      mode: (product.variants?.length ?? 0) > 1 ? "Variants" : "Single",
      status: result?.status ?? (product.name ? "Ready" : "Error"),
      remarks: result?.remarks ?? "",
    };
  });

  const downloadTemplate = () => {
    const blob = new Blob([`\uFEFF${toCsv(sampleRows)}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "product-import-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const readFile = async (file: File) => {
    setFileName(file.name);
    const text = decodeImportFile(await file.arrayBuffer());
    const parsed = parseRows(text);
    setRows(parsed);
    if (parsed.length === 0) {
      notifyWarning("No import rows found");
    }
  };

  const importProducts = async () => {
    if (!companyId) {
      notifyWarning("Company is required");
      return;
    }
    if (products.length === 0) {
      notifyWarning("No products to import");
      return;
    }
    if (errors.length > 0) {
      notifyWarning("Please fix import errors before saving");
      return;
    }
    const confirmed = await confirmAction(
      `Import ${products.length} products?`,
      "Existing product codes in this company will be updated.",
    );
    if (!confirmed) return;

    setImporting(true);
    setProgress({ current: 0, total: products.length, label: "" });
    setImportResults({});
    let success = 0;
    let failed = 0;
    const results: Record<
      string,
      { status: "Success" | "Error"; remarks: string }
    > = {};

    try {
      for (const product of products) {
        setProgress({
          current: success + failed,
          total: products.length,
          label: `${product.code} ${product.name}`,
        });

        try {
          const existingResponse = await api.get("/Inventory/products", {
            params: {
              companyId,
              q: product.code,
              page: 1,
              pageSize: "ALL",
              active: "ALL",
            },
          });
          const existingRows = unwrap<Product[]>(existingResponse);
          const existing = existingRows.find(
            (row) => row.code?.toUpperCase() === product.code.toUpperCase(),
          );

          const saveResponse = await api.post("/Inventory/products", {
            ...product,
            id: existing?.id ?? 0,
          });

          // เช็ค status จาก response ตรง ๆ (ไม่ผ่าน unwrap เพราะ unwrap อาจ throw ถ้า status=false)
          const payload = saveResponse.data as {
            status: boolean;
            message: string;
          };

          if (payload.status) {
            results[product.code] = {
              status: "Success",
              remarks: payload.message || "",
            };
            success += 1;
          } else {
            results[product.code] = {
              status: "Error",
              remarks: payload.message || "Save failed",
            };
            failed += 1;
          }
        } catch (rowError) {
          results[product.code] = {
            status: "Error",
            remarks:
              rowError instanceof Error ? rowError.message : "Unknown error",
          };
          failed += 1;
        }

        setImportResults({ ...results });
        setProgress({
          current: success + failed,
          total: products.length,
          label: `${product.code} ${product.name}`,
        });
      }

      if (failed > 0) {
        notifyWarning(`Imported ${success} products, ${failed} failed`);
      } else {
        notifySuccess(`Imported ${success} products`);
        setRows([]);
        setFileName("");
        if (fileRef.current) fileRef.current.value = "";
      }
    } finally {
      setImporting(false);
    }
  };

  const progressPercent =
    progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : 0;

  return (
    <div className="company-table-wrapper">
      <div className="company-page-header">
        <div>
          <h2>{t("page.productImport.title")}</h2>
          <p>{t("page.productImport.description")}</p>
        </div>
      </div>

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <button
            className="button secondary"
            type="button"
            onClick={downloadTemplate}
          >
            <Download size={16} /> {tt("Export template")}
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={() => fileRef.current?.click()}
          >
            <FileSpreadsheet size={16} /> {fileName || tt("Choose file")}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.txt,.tsv"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readFile(file);
            }}
          />
          <button
            className="button"
            type="button"
            disabled={importing || products.length === 0}
            onClick={() => void importProducts()}
          >
            <Upload size={16} /> {importing ? tt("Importing") : tt("Import")}
          </button>
        </div>
        <div className="company-table-meta">
          <span>
            {products.length} {tt("products")} / {rows.length} {tt("rows")}
          </span>
        </div>
      </div>

      {(importing || progress.current > 0) && (
        <div className="import-progress-card" role="status" aria-live="polite">
          <div className="import-progress-header">
            <strong>
              {importing ? tt("Importing") : tt("Import completed")}
            </strong>
            <span>
              {progress.current}/{progress.total} ({progressPercent}%)
            </span>
          </div>
          <div
            className="import-progress-track"
            aria-label={tt("Import progress")}
          >
            <div
              className="import-progress-bar"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p>{progress.label || tt("Preparing import")}</p>
        </div>
      )}

      {errors.length > 0 && (
        <div className="company-message">
          <strong>{tt("Import errors")}</strong>
          <div>
            {errors.slice(0, 6).join(" | ")}
            {errors.length > 6 ? ` ... +${errors.length - 6}` : ""}
          </div>
        </div>
      )}

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("Product code")}</th>
                <th>{tt("Product name")}</th>
                <th>{tt("Import mode")}</th>
                <th>{tt("Variants")}</th>
                <th>{tt("Status")}</th>
              </tr>
            </thead>
            <tbody>
              {previewRows.map((row) => (
                <tr key={row.productCode}>
                  <td>
                    <span className="code-cell">{row.productCode}</span>
                  </td>
                  <td>
                    <strong>{row.productName}</strong>
                  </td>
                  <td>{row.mode}</td>
                  <td>{row.variantCount}</td>
                  <td>
                    <span
                      className={`flag-badge ${row.status === "Ready" ? "on" : ""}`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
              {previewRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-row">
                    {tt(
                      "Download the template, fill product rows, then choose the file to preview.",
                    )}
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
            "Leave VariantCode blank for no-variant products. Use the same ProductCode on multiple rows for variants.",
          )}
        </p>
      </div>
    </div>
  );
}
