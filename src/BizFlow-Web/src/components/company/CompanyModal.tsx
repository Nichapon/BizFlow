import { useI18n } from "../../i18n";
import type { Company } from "../../types/models";

export const emptyCompany: Company = {
  id: 0,
  companyCode: "",
  companyName: "",
  address1: "",
  address2: "",
  address3: "",
  companyNameE: "",
  address1E: "",
  address2E: "",
  address3E: "",
  phone: "",
  fax: "",
  taxId: "",
  businessId: "",
  vat: 7,
  icCostType: "A",
  arDocAll: "Y",
  usePoCost: "N",
  useProductVariant: "Y",
  icMastRunDigit: 0,
  icMastRunLen: 0,
  posPromotion: "N",
  docNoFormat: "",
  posReceiptLanguage: "1",
  posReceiptCopy: 1,
  icRecordType: "1",
  warehouseFlag: "Y",
  prToPo: "N",
  poToGrn: "N",
  recostWarehouse: "N",
  prApprove: "Y",
  poApprove: "Y",
  checkCostPrice: "",
  defaultWarehouse: "",
  navServerIp: "",
  regWarehouse: "N",
  zIcGroup: "",
  branchIdNo: "",
  companyUid: "",
  active: true,
  branches: [],
};

type CompanyModalProps = {
  activeTab: "company" | "system";
  companies: Company[];
  form: Company;
  message: string;
  onClose: () => void;
  onSave: () => void;
  onTabChange: (tab: "company" | "system") => void;
  onFormChange: (form: Company) => void;
};

export function CompanyModal({
  activeTab,
  companies,
  form,
  message,
  onClose,
  onSave,
  onTabChange,
  onFormChange,
}: CompanyModalProps) {
  const { tt } = useI18n();
  const setField = <K extends keyof Company>(key: K, value: Company[K]) =>
    onFormChange({ ...form, [key]: value });

  const textField = (key: keyof Company, label: string, maxLength?: number, className = "") => (
    <label className={`company-modal-row ${className}`}>
      <span>{tt(label)}</span>
      <input
        className="company-modal-input"
        maxLength={maxLength}
        value={String(form[key] ?? "")}
        onChange={(event) => setField(key, event.target.value as never)}
      />
    </label>
  );

  const numberField = (key: keyof Company, label: string, suffix = "") => (
    <label className="company-modal-row short">
      <span>{tt(label)}</span>
      <span className="inline-control">
        <input
          className="company-modal-input"
          type="number"
          value={Number(form[key] ?? 0)}
          onChange={(event) => setField(key, Number(event.target.value) as never)}
        />
        {suffix && <span>{suffix}</span>}
      </span>
    </label>
  );

  const checkField = (key: keyof Company, label: string) => (
    <label className="system-check">
      <input
        type="checkbox"
        checked={String(form[key] ?? "N") === "Y"}
        onChange={(event) => setField(key, (event.target.checked ? "Y" : "N") as never)}
      />
      <span>{tt(label)}</span>
    </label>
  );

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="company-modal" role="dialog" aria-modal="true" aria-label={tt("Company form")}>
        <div className="company-modal-header">
          <div>
            <span className="company-page-kicker">{tt("Company setup")}</span>
            <h2>{tt(form.id ? "Edit Company" : "Add Company")}</h2>
            <p>{tt("Maintain company details and inventory document settings.")}</p>
          </div>
        </div>

        <div className="company-modal-tabs">
          <button className={activeTab === "company" ? "active" : ""} type="button" onClick={() => onTabChange("company")}>
            {tt("Company Detail")}
          </button>
          <button className={activeTab === "system" ? "active" : ""} type="button" onClick={() => onTabChange("system")}>
            {tt("System Detail")}
          </button>
        </div>

        <div className="company-modal-body">
          {activeTab === "company" ? (
            <div className="company-form-sections">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Company information")}</legend>
                <div className="company-expanded-grid">
                  <label className="company-field compact">
                    <span>{tt("Company code")}</span>
                    <input
                      className="company-modal-input"
                      maxLength={10}
                      value={form.companyCode ?? ""}
                      disabled={companies.some((company) => company.id !== form.id && company.companyCode === form.companyCode)}
                      onChange={(event) => setField("companyCode", event.target.value.toUpperCase())}
                    />
                  </label>
                  <label className="company-field span-2">
                    <span>{tt("Thai name")}</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.companyName ?? "")} onChange={(event) => setField("companyName", event.target.value)} />
                  </label>
                  <label className="company-field span-2">
                    <span>{tt("English name")}</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.companyNameE ?? "")} onChange={(event) => setField("companyNameE", event.target.value)} />
                  </label>
                  <label className="company-field compact">
                    <span>{tt("VAT")}</span>
                    <span className="inline-control">
                      <input className="company-modal-input" type="number" value={Number(form.vat ?? 0)} onChange={(event) => setField("vat", Number(event.target.value) as never)} />
                      <span>%</span>
                    </span>
                  </label>
                </div>
              </fieldset>

              <fieldset className="legacy-fieldset">
                <legend>{tt("Address")}</legend>
                <div className="company-expanded-grid">
                  <label className="company-field span-3">
                    <span>{tt("Address 1")}</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.address1 ?? "")} onChange={(event) => setField("address1", event.target.value)} />
                  </label>
                  <label className="company-field span-3">
                    <span>{tt("Address 2")}</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.address2 ?? "")} onChange={(event) => setField("address2", event.target.value)} />
                  </label>
                  <label className="company-field span-3">
                    <span>{tt("Address 3")}</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.address3 ?? "")} onChange={(event) => setField("address3", event.target.value)} />
                  </label>
                  <label className="company-field span-3">
                    <span>Address1E</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.address1E ?? "")} onChange={(event) => setField("address1E", event.target.value)} />
                  </label>
                  <label className="company-field span-3">
                    <span>Address2E</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.address2E ?? "")} onChange={(event) => setField("address2E", event.target.value)} />
                  </label>
                  <label className="company-field span-3">
                    <span>Address3E</span>
                    <input className="company-modal-input" maxLength={100} value={String(form.address3E ?? "")} onChange={(event) => setField("address3E", event.target.value)} />
                  </label>
                </div>
              </fieldset>

              <fieldset className="legacy-fieldset">
                <legend>{tt("Contact / registration")}</legend>
                <div className="company-expanded-grid">
                  <label className="company-field">
                    <span>{tt("Phone")}</span>
                    <input className="company-modal-input" maxLength={50} value={String(form.phone ?? "")} onChange={(event) => setField("phone", event.target.value)} />
                  </label>
                  <label className="company-field">
                    <span>{tt("Fax")}</span>
                    <input className="company-modal-input" maxLength={50} value={String(form.fax ?? "")} onChange={(event) => setField("fax", event.target.value)} />
                  </label>
                  <label className="company-field">
                    <span>{tt("Tax ID")}</span>
                    <input className="company-modal-input" maxLength={13} value={String(form.taxId ?? "")} onChange={(event) => setField("taxId", event.target.value)} />
                  </label>
                  <label className="company-field">
                    <span>{tt("Business ID")}</span>
                    <input className="company-modal-input" maxLength={13} value={String(form.businessId ?? "")} onChange={(event) => setField("businessId", event.target.value)} />
                  </label>
                </div>
              </fieldset>
            </div>
          ) : (
            <div className="system-detail-grid">
              <fieldset className="legacy-fieldset">
                <legend>{tt("Cost / account")}</legend>
                <div className="radio-row">
                  <span>{tt("Cost method")}</span>
                  <label><input type="radio" checked={form.icCostType === "A"} onChange={() => setField("icCostType", "A")} /> {tt("Average")}</label>
                  <label><input type="radio" checked={form.icCostType === "F"} onChange={() => setField("icCostType", "F")} /> FIFO</label>
                  <label><input type="radio" checked={form.icCostType === "X"} onChange={() => setField("icCostType", "X")} /> {tt("FIX Cost")}</label>
                </div>
                {checkField("recostWarehouse", "Cost by warehouse")}
                {checkField("useProductVariant", "Use Product Variant")}
                <label className="company-modal-row select-row">
                  <span>{tt("Inventory account type")}</span>
                  <select className="company-modal-input" value={form.icRecordType ?? "1"} onChange={(event) => setField("icRecordType", event.target.value)}>
                    <option value="1">1 : Perpetual</option>
                    <option value="2">2 : Periodic</option>
                  </select>
                </label>
                {numberField("icMastRunDigit", "Auto item code prefix digit", "digits")}
                {numberField("icMastRunLen", "Auto item code running length", "digits")}
              </fieldset>

              <fieldset className="legacy-fieldset">
                <legend>{tt("Document")}</legend>
                {checkField("arDocAll", "Issue documents as set")}
                {checkField("usePoCost", "Use PO cost before receiving")}
                <label className="company-modal-row select-row">
                  <span>{tt("Document number format")}</span>
                  <select className="company-modal-input" value={form.docNoFormat ?? ""} onChange={(event) => setField("docNoFormat", event.target.value)}>
                    <option value="">Default</option>
                    <option value="3">3. YYMMxxxx (B.E.)</option>
                    <option value="2">2. YYMMxxxx</option>
                  </select>
                </label>
              </fieldset>

              <fieldset className="legacy-fieldset">
                <legend>{tt("POS")}</legend>
                <label className="company-modal-row select-row">
                  <span>{tt("Receipt language")}</span>
                  <select className="company-modal-input" value={form.posReceiptLanguage ?? "1"} onChange={(event) => setField("posReceiptLanguage", event.target.value)}>
                    <option value="1">1</option>
                    <option value="T">T</option>
                    <option value="E">E</option>
                  </select>
                </label>
                {numberField("posReceiptCopy", "Receipt copy")}
                {checkField("posPromotion", "Promotion")}
              </fieldset>

              <fieldset className="legacy-fieldset">
                <legend>{tt("Stock document")}</legend>
                {checkField("prToPo", "PO must be created from PR only")}
                {checkField("poToGrn", "GRN must be created from PO only")}
                {checkField("prApprove", "PR requires APPROVE")}
                {checkField("poApprove", "PO requires APPROVE")}
              </fieldset>
            </div>
          )}
        </div>

        <div className="company-modal-actions">
          <span className="muted">{message}</span>
          <div>
            <button className="button secondary" type="button" onClick={onClose}>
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
