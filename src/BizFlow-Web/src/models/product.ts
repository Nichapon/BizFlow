import type { Product, ProductBarcode, ProductMasterRow, ProductMasters, ProductUnitConversion, ProductVariant } from "../types/models";

export const emptyProductMasters: ProductMasters = {
  units: [],
  sizes: [],
  colors: [],
  categories: [],
};

const valueFrom = (source: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
};

export const boolFrom = (value: unknown) =>
  value === true || value === 1 || String(value).toLowerCase() === "true";

const boolFromDefault = (value: unknown, defaultValue: boolean) =>
  value === undefined || value === null || value === "" ? defaultValue : boolFrom(value);

const stringOrNull = (value: unknown) => {
  const stringValue = String(value ?? "");
  return stringValue === "" ? null : stringValue;
};

export const numberFrom = (value: unknown) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

export const mapProductMasterRow = (source: Record<string, unknown>): ProductMasterRow => ({
  code: String(valueFrom(source, ["code", "Code"])),
  name: String(valueFrom(source, ["name", "Name"])),
  active: boolFromDefault(valueFrom(source, ["active", "Active"]), true),
  sortOrder: Number(valueFrom(source, ["sortOrder", "SortOrder"])) || 0,
  hexCode: String(valueFrom(source, ["hexCode", "HexCode"])),
  parentCode: String(valueFrom(source, ["parentCode", "ParentCode"])),
});

const mapUnitConversion = (source: Record<string, unknown>): ProductUnitConversion => ({
  id: Number(valueFrom(source, ["id", "Id"])) || 0,
  productId: Number(valueFrom(source, ["productId", "ProductId"])) || 0,
  unitCode: String(valueFrom(source, ["unitCode", "UnitCode"])),
  baseUnitCode: String(valueFrom(source, ["baseUnitCode", "BaseUnitCode"])),
  qtyPerBase: numberFrom(valueFrom(source, ["qtyPerBase", "QtyPerBase"])),
  isDefaultBuy: boolFrom(valueFrom(source, ["isDefaultBuy", "IsDefaultBuy"])),
  isDefaultSale: boolFrom(valueFrom(source, ["isDefaultSale", "IsDefaultSale"])),
  active: boolFromDefault(valueFrom(source, ["active", "Active"]), true),
  sortOrder: Number(valueFrom(source, ["sortOrder", "SortOrder"])) || 0,
});

const mapProductBarcode = (source: Record<string, unknown>): ProductBarcode => ({
  id: Number(valueFrom(source, ["id", "Id"])) || 0,
  productId: Number(valueFrom(source, ["productId", "ProductId"])) || 0,
  barcode: String(valueFrom(source, ["barcode", "Barcode"])),
  manufacturer: String(valueFrom(source, ["manufacturer", "Manufacturer"])),
  supplierCode: String(valueFrom(source, ["supplierCode", "SupplierCode"])),
  remark: String(valueFrom(source, ["remark", "Remark"])),
  isDefault: boolFrom(valueFrom(source, ["isDefault", "IsDefault"])),
  active: boolFromDefault(valueFrom(source, ["active", "Active"]), true),
  sortOrder: Number(valueFrom(source, ["sortOrder", "SortOrder"])) || 0,
});

const mapProductVariant = (source: Record<string, unknown>): ProductVariant => ({
  id: Number(valueFrom(source, ["id", "Id"])) || 0,
  productId: Number(valueFrom(source, ["productId", "ProductId"])) || 0,
  variantCode: String(valueFrom(source, ["variantCode", "VariantCode"])),
  variantName: String(valueFrom(source, ["variantName", "VariantName"])),
  barcode: String(valueFrom(source, ["barcode", "Barcode"])),
  sizeCode: String(valueFrom(source, ["sizeCode", "SizeCode"])),
  colorCode: String(valueFrom(source, ["colorCode", "ColorCode"])),
  unitCode: String(valueFrom(source, ["unitCode", "UnitCode"])),
  minUnitCode: String(valueFrom(source, ["minUnitCode", "MinUnitCode"])),
  buyUnitCode: String(valueFrom(source, ["buyUnitCode", "BuyUnitCode"])),
  saleUnitCode: String(valueFrom(source, ["saleUnitCode", "SaleUnitCode"])),
  productType: String(valueFrom(source, ["productType", "ProductType"])) || "PRODUCT",
  averageCostMethod: String(valueFrom(source, ["averageCostMethod", "AverageCostMethod"])) || "A",
  vatType: String(valueFrom(source, ["vatType", "VatType"])) || "V",
  costPrice: numberFrom(valueFrom(source, ["costPrice", "CostPrice"])),
  salePrice: numberFrom(valueFrom(source, ["salePrice", "SalePrice"])),
  guidePrice: numberFrom(valueFrom(source, ["guidePrice", "GuidePrice"])),
  employeePrice: numberFrom(valueFrom(source, ["employeePrice", "EmployeePrice"])),
  driverPrice: numberFrom(valueFrom(source, ["driverPrice", "DriverPrice"])),
  smallBuyPrice: numberFrom(valueFrom(source, ["smallBuyPrice", "SmallBuyPrice"])),
  wholesalePrice: numberFrom(valueFrom(source, ["wholesalePrice", "WholesalePrice"])),
  vatRate: numberFrom(valueFrom(source, ["vatRate", "VatRate"])) || 7,
  isVat: boolFromDefault(valueFrom(source, ["isVat", "IsVat"]), true),
  reorderPoint: numberFrom(valueFrom(source, ["reorderPoint", "ReorderPoint"])),
  maxStock: numberFrom(valueFrom(source, ["maxStock", "MaxStock"])),
  isSetProduct: boolFrom(valueFrom(source, ["isSetProduct", "IsSetProduct"])),
  lotBinTrk: boolFrom(valueFrom(source, ["lotBinTrk", "LotBinTrk"])),
  canEditPrice: boolFrom(valueFrom(source, ["canEditPrice", "CanEditPrice"])),
  itemName: String(valueFrom(source, ["itemName", "ItemName"])),
  stones: String(valueFrom(source, ["stones", "Stones"])),
  weight: String(valueFrom(source, ["weight", "Weight"])),
  goldKt: String(valueFrom(source, ["goldKt", "GoldKt"])),
  stoneCn: String(valueFrom(source, ["stoneCn", "StoneCn"])),
  remark: String(valueFrom(source, ["remark", "Remark"])),
  active: boolFromDefault(valueFrom(source, ["active", "Active"]), true),
  sortOrder: Number(valueFrom(source, ["sortOrder", "SortOrder"])) || 0,
  unitConversions: Array.isArray(valueFrom(source, ["unitConversions", "UnitConversions"]))
    ? (valueFrom(source, ["unitConversions", "UnitConversions"]) as Record<string, unknown>[]).map(mapUnitConversion)
    : [],
  barcodes: Array.isArray(valueFrom(source, ["barcodes", "Barcodes"]))
    ? (valueFrom(source, ["barcodes", "Barcodes"]) as Record<string, unknown>[]).map(mapProductBarcode)
    : [],
});

export const createEmptyProduct = (companyId = 0, userName = ""): Product => ({
  id: 0,
  companyId,
  code: "",
  name: "",
  name2: "",
  shopProductCode: "",
  productGroupCode: "",
  categoryCode: "",
  location: "",
  active: true,
  createBy: userName,
  modifyBy: userName,
  variants: [],
});

export const mapProduct = (source: Record<string, unknown>): Product => ({
  ...createEmptyProduct(),
  id: Number(valueFrom(source, ["id", "Id"])) || 0,
  companyId: Number(valueFrom(source, ["companyId", "CompanyId"])) || 0,
  code: String(valueFrom(source, ["code", "Code"])),
  name: String(valueFrom(source, ["name", "Name"])),
  name2: String(valueFrom(source, ["name2", "Name2"])),
  shopProductCode: String(valueFrom(source, ["shopProductCode", "ShopProductCode"])),
  productGroupCode: String(valueFrom(source, ["productGroupCode", "ProductGroupCode"])),
  categoryCode: String(valueFrom(source, ["categoryCode", "CategoryCode"])),
  location: String(valueFrom(source, ["location", "Location"])),
  active: boolFromDefault(valueFrom(source, ["active", "Active"]), true),
  createBy: stringOrNull(valueFrom(source, ["createBy", "CreateBy"])),
  createDate: stringOrNull(valueFrom(source, ["createDate", "CreateDate"])),
  modifyBy: stringOrNull(valueFrom(source, ["modifyBy", "ModifyBy"])),
  modifyDate: stringOrNull(valueFrom(source, ["modifyDate", "ModifyDate"])),
  variants: Array.isArray(valueFrom(source, ["variants", "Variants"]))
    ? (valueFrom(source, ["variants", "Variants"]) as Record<string, unknown>[]).map(mapProductVariant)
    : [],
});
