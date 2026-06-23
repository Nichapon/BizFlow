import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { ProductVariantSelect } from "../../components/inventory/ProductVariantSelect";
import { useI18n } from "../../i18n";
import type { ProductVariantOption, UserSession, Warehouse } from "../../types/models";
import { confirmAction, notifyError, notifySuccess, notifyWarning } from "../../utils/feedback";

type BatchRow = {
  id: number;
  warehouseCode: string;
  productCode: string;
  variantCode: string;
  mode: string;
  status: string;
  message?: string | null;
  createBy?: string | null;
  createDate: string;
  completedAt?: string | null;
};

const today = () => new Date().toISOString().slice(0, 10);

export function ReCostNowPage({ session }: { session: UserSession }) {
  const { tt } = useI18n();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState(0);
  const [productVariantId, setProductVariantId] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariantOption | undefined>();
  const [reCostFromDate, setReCostFromDate] = useState(today());
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [running, setRunning] = useState(false);

  const companyId = session.companyId ?? 0;
  const branchId = session.branchId ?? 0;

  const load = async () => {
    const [warehouseRows, batchRows] = await Promise.all([
      api.get("/StockReCost/warehouses", { params: { companyId, branchId } }),
      api.get("/StockReCost/batches", { params: { companyId } }),
    ]);
    const nextWarehouses = unwrap<Warehouse[]>(warehouseRows).filter((row) => row.active !== false);
    setWarehouses(nextWarehouses);
    setWarehouseId((current) => current || nextWarehouses[0]?.id || 0);
    setBatches(unwrap<BatchRow[]>(batchRows));
  };

  useEffect(() => {
    if (!companyId || !branchId) return;
    load().catch((error) => notifyError(error instanceof Error ? error.message : "Cannot load ReCost data"));
  }, [companyId, branchId]);

  const run = async () => {
    if (!warehouseId || !productVariantId) {
      notifyWarning("Warehouse and product variant are required");
      return;
    }

    const confirmed = await confirmAction("Run ReCost now?", selectedVariant ? `${selectedVariant.productCode} / ${selectedVariant.variantCode}` : undefined);
    if (!confirmed) return;

    setRunning(true);
    try {
      const response = await api.post("/StockReCost/run", {
        companyId,
        branchId,
        warehouseId,
        productVariantId,
        reCostFromDate,
        mode: "Immediate",
        userName: session.userName,
      });
      notifySuccess(response.data?.message ?? "ReCost completed");
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "ReCost failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{tt("ReCost Now")}</h2>
          <p>{tt("Run ReCost immediately for a selected Product Variant.")}</p>
        </div>
      </div>

      <div className="company-table-card">
        <div className="company-modal-body">
          <fieldset className="legacy-fieldset">
            <legend>{tt("ReCost target")}</legend>
            <div className="user-expanded-grid">
              <label className="company-field">
                <span>{tt("Warehouse")}</span>
                <select className="company-modal-input" value={warehouseId} onChange={(event) => setWarehouseId(Number(event.target.value))}>
                  <option value={0}>{tt("Select")}</option>
                  {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</option>)}
                </select>
              </label>
              <label className="company-field">
                <span>{tt("ReCost from date")}</span>
                <input className="company-modal-input" type="date" value={reCostFromDate} onChange={(event) => setReCostFromDate(event.target.value)} />
              </label>
              <div className="span-2">
                <ProductVariantSelect
                  label={tt("Product Variant")}
                  value={productVariantId}
                  companyId={companyId}
                  onChange={(value, option) => {
                    setProductVariantId(value);
                    setSelectedVariant(option);
                  }}
                />
              </div>
            </div>
          </fieldset>
          <div className="company-modal-actions">
            <span />
            <button className="button" type="button" disabled={running} onClick={() => void run()}>
              <RefreshCw size={16} /> {running ? tt("Processing") : tt("Run ReCost")}
            </button>
          </div>
        </div>
      </div>

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("Date")}</th>
                <th>{tt("Warehouse")}</th>
                <th>{tt("Product Variant")}</th>
                <th>{tt("Mode")}</th>
                <th>{tt("Status")}</th>
                <th>{tt("Message")}</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td>{String(batch.createDate).slice(0, 19).replace("T", " ")}</td>
                  <td>{batch.warehouseCode}</td>
                  <td>{batch.productCode} / {batch.variantCode}</td>
                  <td>{batch.mode}</td>
                  <td><span className={`flag-badge ${batch.status === "Completed" ? "on" : ""}`}>{batch.status}</span></td>
                  <td>{batch.message}</td>
                </tr>
              ))}
              {batches.length === 0 && <tr><td colSpan={6} className="empty-row">{tt("No records found.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
