import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { Branch, UserSession, Warehouse } from "../../types/models";
import { notifyError, notifySuccess, notifyWarning } from "../../utils/feedback";

type ReCostWarehouse = Warehouse & {
  branchCode?: string;
  branchName?: string;
};

type ScheduleRow = {
  id: number;
  companyId: number;
  branchId?: number | null;
  warehouseId?: number | null;
  dayOfMonth: number;
  runTime: string;
  active: boolean;
  remark?: string | null;
  branch?: Branch | null;
  warehouse?: Warehouse | null;
};

type FormState = {
  id: number;
  branchId: number;
  warehouseId: number;
  dayOfMonth: number;
  runTime: string;
  active: boolean;
  remark: string;
};

const emptyForm: FormState = {
  id: 0,
  branchId: 0,
  warehouseId: 0,
  dayOfMonth: 1,
  runTime: "00:00",
  active: true,
  remark: "",
};

export function ReCostSchedulePage({ session }: { session: UserSession }) {
  const { tt } = useI18n();
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [warehouses, setWarehouses] = useState<ReCostWarehouse[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [searchText, setSearchText] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const companyId = session.companyId ?? 0;

  const load = async () => {
    if (!companyId) return;
    const [scheduleRows, warehouseRows] = await Promise.all([
      api.get("/StockReCost/schedules", { params: { companyId } }),
      api.get("/StockReCost/warehouses", { params: { companyId } }),
    ]);
    setRows(unwrap<ScheduleRow[]>(scheduleRows));
    setWarehouses(unwrap<ReCostWarehouse[]>(warehouseRows));
    const nextWarehouses = unwrap<ReCostWarehouse[]>(warehouseRows);
    const branchMap = new Map<number, Branch>();
    nextWarehouses.forEach((warehouse) => {
      if (!branchMap.has(warehouse.branchId)) {
        branchMap.set(warehouse.branchId, {
          id: warehouse.branchId,
          companyId,
          companyCode: "",
          code: warehouse.branchCode ?? "",
          name: warehouse.branchName ?? "",
          active: true,
          warehouses: [],
        });
      }
    });
    setBranches([...branchMap.values()]);
  };

  useEffect(() => {
    load().catch((error) => notifyError(error instanceof Error ? error.message : "Cannot load ReCost schedule"));
  }, [companyId]);

  const visibleRows = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return rows;
    return rows.filter((row) =>
      [
        row.branch?.code,
        row.branch?.name,
        row.warehouse?.code,
        row.warehouse?.name,
        row.dayOfMonth,
        row.runTime,
        row.remark,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [rows, searchText]);

  const filteredWarehouses = warehouses.filter((warehouse) => !form.branchId || warehouse.branchId === form.branchId);

  const openNew = () => {
    setForm({
      ...emptyForm,
      branchId: session.branchId ?? 0,
    });
    setIsModalOpen(true);
  };

  const openEdit = (row: ScheduleRow) => {
    setForm({
      id: row.id,
      branchId: row.branchId ?? 0,
      warehouseId: row.warehouseId ?? 0,
      dayOfMonth: row.dayOfMonth,
      runTime: String(row.runTime ?? "00:00").slice(0, 5),
      active: row.active,
      remark: row.remark ?? "",
    });
    setIsModalOpen(true);
  };

  const save = async () => {
    if (form.dayOfMonth < 1 || form.dayOfMonth > 31) {
      notifyWarning("Day of month must be 1-31");
      return;
    }

    try {
      await api.post("/StockReCost/schedules", {
        ...form,
        companyId,
        userName: session.userName,
      });
      notifySuccess("ReCost schedule saved");
      setIsModalOpen(false);
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Save failed");
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{tt("ReCost Schedule")}</h2>
          <p>{tt("Set monthly date and time for stock ReCost.")}</p>
        </div>
      </div>

      <div className="company-table-toolbar">
        <div className="company-search-actions">
          <div className="company-search pr-search">
            <Search size={16} />
            <input className="input" placeholder={tt("Search")} value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          </div>
          <button className="button" type="button" onClick={openNew}>
            <Plus size={16} /> {tt("Add")}
          </button>
        </div>
      </div>

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("Branch")}</th>
                <th>{tt("Warehouse")}</th>
                <th>{tt("Day")}</th>
                <th>{tt("Time")}</th>
                <th>{tt("Status")}</th>
                <th>{tt("Remark")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id} onDoubleClick={() => openEdit(row)}>
                  <td>{row.branch ? `${row.branch.code} ${row.branch.name}` : tt("All")}</td>
                  <td>{row.warehouse ? `${row.warehouse.code} ${row.warehouse.name}` : tt("All")}</td>
                  <td>{row.dayOfMonth}</td>
                  <td>{String(row.runTime).slice(0, 5)}</td>
                  <td><span className={`flag-badge ${row.active ? "on" : ""}`}>{row.active ? "Active" : "Inactive"}</span></td>
                  <td>{row.remark}</td>
                  <td>
                    <button className="button secondary icon-button" type="button" onClick={() => openEdit(row)}>
                      <Pencil size={15} />
                    </button>
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr><td colSpan={7} className="empty-row">{tt("No records found.")}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="company-modal product-modal" role="dialog" aria-modal="true">
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">RECOST</span>
                <h2>{form.id ? tt("Edit schedule") : tt("Add schedule")}</h2>
              </div>
            </div>
            <div className="company-modal-body">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Schedule")}</legend>
                <div className="user-expanded-grid">
                  <label className="company-field">
                    <span>{tt("Branch")}</span>
                    <select className="company-modal-input" value={form.branchId} onChange={(event) => setForm({ ...form, branchId: Number(event.target.value), warehouseId: 0 })}>
                      <option value={0}>{tt("All")}</option>
                      {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.code} - {branch.name}</option>)}
                    </select>
                  </label>
                  <label className="company-field">
                    <span>{tt("Warehouse")}</span>
                    <select className="company-modal-input" value={form.warehouseId} onChange={(event) => setForm({ ...form, warehouseId: Number(event.target.value) })}>
                      <option value={0}>{tt("All")}</option>
                      {filteredWarehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code} - {warehouse.name}</option>)}
                    </select>
                  </label>
                  <label className="company-field">
                    <span>{tt("Day of month")}</span>
                    <input className="company-modal-input" type="number" min={1} max={31} value={form.dayOfMonth} onChange={(event) => setForm({ ...form, dayOfMonth: Number(event.target.value) })} />
                  </label>
                  <label className="company-field">
                    <span>{tt("Run time")}</span>
                    <input className="company-modal-input" type="time" value={form.runTime} onChange={(event) => setForm({ ...form, runTime: event.target.value })} />
                  </label>
                  <label className="system-check">
                    <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />
                    Active
                  </label>
                  <label className="company-field span-2">
                    <span>{tt("Remark")}</span>
                    <input className="company-modal-input" value={form.remark} onChange={(event) => setForm({ ...form, remark: event.target.value })} />
                  </label>
                </div>
              </fieldset>
            </div>
            <div className="company-modal-actions">
              <span />
              <div>
                <button className="button secondary" type="button" onClick={() => setIsModalOpen(false)}>{tt("Cancel")}</button>{" "}
                <button className="button" type="button" onClick={() => void save()}>{tt("Save")}</button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
