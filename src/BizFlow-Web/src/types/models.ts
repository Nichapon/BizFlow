export type PermissionAction = {
  menuCode: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canSearch: boolean;
  canPrint: boolean;
  canExport: boolean;
};

export type PermissionMenu = {
  id: number;
  code: string;
  parentCode?: string | null;
  label: string;
  path?: string | null;
  level: number;
  sortOrder: number;
  isActive: boolean;
  isSystem: boolean;
};

export type CompanyChoice = {
  companyId: number;
  companyCode: string;
  companyName: string;
};

export type BranchChoice = {
  branchId: number;
  companyId: number;
  branchCode: string;
  branchName: string;
};

export type UserSession = {
  id: number;
  userName: string;
  fullName: string;
  role: string;
  companyId?: number;
  companyCode: string;
  companyName: string;
  branchId?: number;
  branchCode?: string;
  branchName?: string;
  companies: CompanyChoice[];
  branches?: BranchChoice[];
  permissions: PermissionAction[];
};

export type Company = {
  id: number;
  companyCode: string;
  companyName: string;
  address1: string;
  address2: string;
  address3: string;
  companyNameE: string;
  address1E: string;
  address2E: string;
  address3E: string;
  phone: string;
  fax: string;
  taxId: string;
  businessId: string;
  vat: number;
  icCostType: string;
  arDocAll: string;
  usePoCost: string;
  useProductVariant: string;
  icMastRunDigit: number;
  icMastRunLen: number;
  posPromotion: string;
  docNoFormat: string;
  posReceiptLanguage: string;
  posReceiptCopy: number;
  icRecordType: string;
  warehouseFlag: string;
  prToPo: string;
  poToGrn: string;
  recostWarehouse: string;
  prApprove: string;
  poApprove: string;
  checkCostPrice: string;
  defaultWarehouse: string;
  navServerIp: string;
  regWarehouse: string;
  zIcGroup: string;
  branchIdNo: string;
  companyUid: string;
  active: boolean;
  branches: Branch[];
};

export type Branch = {
  id: number;
  companyId: number;
  companyCode: string;
  code: string;
  name: string;
  costCalculateMode?: string;
  active: boolean;
  warehouses: Warehouse[];
};

export type Warehouse = {
  id: number;
  branchId: number;
  code: string;
  name: string;
  active: boolean;
  locations: LocationBin[];
};

export type LocationBin = {
  id: number;
  warehouseId: number;
  code: string;
  name: string;
  bin?: string;
  shelf?: string;
  active: boolean;
};

export type Product = {
  id: number;
  companyId: number;
  companyCode?: string;
  code: string;
  name: string;
  name2?: string | null;
  shopProductCode?: string | null;
  productGroupCode?: string | null;
  categoryCode?: string | null;
  location?: string | null;
  active: boolean;
  createBy?: string | null;
  createDate?: string | null;
  modifyBy?: string | null;
  modifyDate?: string | null;
  variants?: ProductVariant[];
};

export type ProductMasterRow = {
  code: string;
  name: string;
  active: boolean;
  sortOrder: number;
  hexCode?: string | null;
  parentCode?: string | null;
};

export type ProductMasters = {
  units: ProductMasterRow[];
  sizes: ProductMasterRow[];
  colors: ProductMasterRow[];
  categories: ProductMasterRow[];
};

export type ProductUnitConversion = {
  id?: number;
  productId?: number;
  unitCode: string;
  baseUnitCode: string;
  qtyPerBase: number;
  isDefaultBuy?: boolean;
  isDefaultSale?: boolean;
  active?: boolean;
  sortOrder?: number;
};

export type ProductBarcode = {
  id?: number;
  productId?: number;
  barcode: string;
  manufacturer?: string | null;
  supplierCode?: string | null;
  remark?: string | null;
  isDefault?: boolean;
  active?: boolean;
  sortOrder?: number;
};

export type ProductVariant = {
  id?: number;
  productId?: number;
  variantCode: string;
  variantName?: string | null;
  barcode?: string | null;
  sizeCode?: string | null;
  colorCode?: string | null;
  unitCode?: string | null;
  minUnitCode?: string | null;
  buyUnitCode?: string | null;
  saleUnitCode?: string | null;
  productType?: string | null;
  averageCostMethod?: string | null;
  vatType?: string | null;
  costPrice: number;
  salePrice: number;
  guidePrice?: number;
  employeePrice?: number;
  driverPrice?: number;
  smallBuyPrice?: number;
  wholesalePrice?: number;
  vatRate?: number;
  isVat?: boolean;
  reorderPoint?: number;
  maxStock?: number;
  isSetProduct?: boolean;
  lotBinTrk?: boolean;
  canEditPrice?: boolean;
  itemName?: string | null;
  stones?: string | null;
  weight?: string | null;
  goldKt?: string | null;
  stoneCn?: string | null;
  remark?: string | null;
  active?: boolean;
  sortOrder?: number;
  unitConversions?: ProductUnitConversion[];
  barcodes?: ProductBarcode[];
};

export type InventoryDocumentType = "PR" | "PO" | "GRN" | "TRN" | "ADJ" | "CPS";

export type ProcurementDocumentType = "PR" | "PO";

export type Department = {
  id: number;
  companyId: number;
  code: string;
  name: string;
  active: boolean;
};

export type ProductVariantOption = {
  id: number;
  productId: number;
  productCode: string;
  productName: string;
  variantCode: string;
  variantName?: string | null;
  barcode?: string | null;
  unitCode?: string | null;
  costPrice: number;
  salePrice: number;
};

export type ProcurementLine = {
  id?: number;
  purchaseRequestLineId?: number | null;
  lineNo: number;
  productVariantId: number;
  quantity: number;
  estimatedPrice?: number;
  unitPrice?: number;
  price?: number;
  remark?: string | null;
  productVariant?: ProductVariant & { product?: Product };
};

export type ProcurementDocument = {
  id: number;
  documentNo: string;
  companyId: number;
  branchId: number;
  departmentId: number;
  supplierId?: number;
  sourceType?: "Direct" | "FromPR";
  purchaseRequestId?: number | null;
  requestDate?: string;
  orderDate?: string;
  totalAmount: number;
  status: string;
  remark?: string | null;
  canRequestCancelApproval?: boolean;
  department?: Department;
  purchaseRequest?: ProcurementDocument;
  lines: ProcurementLine[];
};
