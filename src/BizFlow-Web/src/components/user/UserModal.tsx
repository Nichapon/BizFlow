import { useI18n } from "../../i18n";
import type { Branch, Company } from "../../types/models";

export type UserForm = {
  id: number;
  userName: string;
  password: string;
  fullName: string;
  role: string;
  active: boolean;
  companyCodes: string[];
  branchIds: number[];
  groupIds: number[];
};

type UserModalProps = {
  companies: Company[];
  branches: Branch[];
  form: UserForm;
  groups: any[];
  message: string;
  onClose: () => void;
  onFormChange: (form: UserForm) => void;
  onSave: () => void;
};

export const emptyUserForm: UserForm = {
  id: 0,
  userName: "",
  password: "",
  fullName: "",
  role: "User",
  active: true,
  companyCodes: [],
  branchIds: [],
  groupIds: [],
};

export function UserModal({
  companies,
  branches,
  form,
  groups,
  message,
  onClose,
  onFormChange,
  onSave,
}: UserModalProps) {
  const { tt } = useI18n();
  const setField = <K extends keyof UserForm>(key: K, value: UserForm[K]) =>
    onFormChange({ ...form, [key]: value });

  const toggleCompany = (company: Company) => {
    const value = String(company.id);
    const hasCompany = form.companyCodes.includes(value);
    const nextCompanyCodes = hasCompany
      ? form.companyCodes.filter((item) => item !== value)
      : [...form.companyCodes, value];
    const nextAllowedCompanyIds = new Set(nextCompanyCodes.map(Number));
    onFormChange({
      ...form,
      companyCodes: nextCompanyCodes,
      branchIds: form.branchIds.filter((branchId) => {
        const branch = branches.find((item) => item.id === branchId);
        return branch ? nextAllowedCompanyIds.has(branch.companyId) : false;
      }),
    });
  };

  const toggleBranch = (id: number) => {
    setField(
      "branchIds",
      form.branchIds.includes(id)
        ? form.branchIds.filter((item) => item !== id)
        : [...form.branchIds, id],
    );
  };

  const toggleGroup = (id: number) => {
    setField(
      "groupIds",
      form.groupIds.includes(id)
        ? form.groupIds.filter((item) => item !== id)
        : [...form.groupIds, id],
    );
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="company-modal user-modal"
        role="dialog"
        aria-modal="true"
        aria-label={tt("User form")}
      >
        <div className="company-modal-header">
          <div>
            <span className="company-page-kicker">{tt("User setup")}</span>
            <h2>{tt(form.id ? "Edit User" : "Add User")}</h2>
            <p>
              {tt(
                "Maintain login profile, company access and permission groups.",
              )}
            </p>
          </div>
        </div>

        <div className="company-modal-body">
          <div className="company-form-sections">
            <fieldset className="legacy-fieldset">
              <legend>{tt("User information")}</legend>
              <div className="user-expanded-grid">
                <label className="company-field">
                  <span>{tt("User name")}</span>
                  <input
                    className="company-modal-input"
                    value={form.userName}
                    disabled={form.id > 0}
                    onChange={(event) =>
                      setField("userName", event.target.value)
                    }
                  />
                </label>
                <label className="company-field">
                  <span>{tt("Password")}</span>
                  <input
                    className="company-modal-input"
                    type="password"
                    placeholder={
                      form.id ? tt("Leave blank to keep current") : ""
                    }
                    value={form.password}
                    onChange={(event) =>
                      setField("password", event.target.value)
                    }
                  />
                </label>
                <label className="company-field span-2">
                  <span>{tt("Full name")}</span>
                  <input
                    className="company-modal-input"
                    value={form.fullName}
                    onChange={(event) =>
                      setField("fullName", event.target.value)
                    }
                  />
                </label>
                <label className="company-field">
                  <span>{tt("Role")}</span>
                  <select
                    className="company-modal-input"
                    value={form.role}
                    onChange={(event) => setField("role", event.target.value)}
                  >
                    <option value="Admin">Admin</option>
                    <option value="User">User</option>
                  </select>
                </label>
                <label className="user-active-check">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) =>
                      setField("active", event.target.checked)
                    }
                  />
                  <span>{tt("Active")}</span>
                </label>
              </div>
            </fieldset>

            <fieldset className="legacy-fieldset">
              <legend>
                {tt("Company access")} - {tt("Branch access")}
              </legend>

              {companies.map((company) => (
                <fieldset
                  key={company.id}
                  className="legacy-fieldset"
                  disabled={!form.companyCodes.includes(String(company.id))}
                >
                  <legend>
                    <input
                      type="checkbox"
                      checked={form.companyCodes.includes(String(company.id))}
                      onChange={() => toggleCompany(company)}
                    />{" "}
                    {company.companyCode}
                  </legend>
                  <div className="user-check-grid">
                    {branches
                      .filter((branch) => branch.companyId === company.id)
                      .map((branch) => (
                        <label key={branch.id} className="user-check-item">
                          <input
                            type="checkbox"
                            checked={form.branchIds.includes(branch.id)}
                            onChange={() => toggleBranch(branch.id)}
                          />
                          <span>{branch.code}</span>
                          {branch.name && <small>{branch.name}</small>}
                        </label>
                      ))}
                    {branches.filter(
                      (branch) => branch.companyId === company.id,
                    ).length === 0 && (
                      <span className="muted">{tt("No branch available")}</span>
                    )}
                  </div>
                </fieldset>
              ))}
            </fieldset>

            <fieldset className="legacy-fieldset">
              <legend>{tt("Permission groups")}</legend>
              <div className="user-check-grid">
                {groups.map((group) => (
                  <label key={group.id} className="user-check-item">
                    <input
                      type="checkbox"
                      checked={form.groupIds.includes(group.id)}
                      onChange={() => toggleGroup(group.id)}
                    />
                    <span>{group.code}</span>
                    {group.name && <small>{group.name}</small>}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>

        <div className="company-modal-actions">
          <span className="muted">{message}</span>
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
