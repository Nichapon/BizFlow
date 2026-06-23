import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import { useI18n } from "../../i18n";
import type { Department, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type ApprovalUser = {
  id: number;
  userName: string;
  fullName?: string | null;
  role?: string | null;
  active: boolean;
};

type ApprovalMatrixUser = {
  userId: number;
  user?: ApprovalUser;
};

type ApprovalMatrixLevel = {
  id?: number;
  levelNo: number;
  levelName: string;
  minAmount: number;
  maxAmount?: number | null;
  requireAllApprovers: boolean;
  users: ApprovalMatrixUser[];
};

type ApprovalMatrix = {
  id: number;
  companyId: number;
  departmentId: number;
  documentType: "PR" | "PO";
  active: boolean;
  department?: Department;
  levels: ApprovalMatrixLevel[];
};

type SetupData = {
  departments: Department[];
  users: ApprovalUser[];
};

type LevelForm = {
  levelNo: number;
  levelName: string;
  minAmount: number;
  maxAmount: string;
  requireAllApprovers: boolean;
  userIds: number[];
};

type FormState = {
  id: number;
  departmentId: number;
  documentType: "PR" | "PO";
  active: boolean;
  levels: LevelForm[];
};

type Props = {
  session: UserSession;
};

const emptyLevel = (levelNo: number): LevelForm => ({
  levelNo,
  levelName: `Level ${levelNo}`,
  minAmount: 0,
  maxAmount: "",
  requireAllApprovers: false,
  userIds: [],
});

const emptyForm = (): FormState => ({
  id: 0,
  departmentId: 0,
  documentType: "PR",
  active: true,
  levels: [emptyLevel(1)],
});

const amountText = (amount?: number | null) =>
  amount === null || amount === undefined
    ? "-"
    : Number(amount || 0).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

export function ApprovalMatrixPage({ session }: Props) {
  const { t, tt } = useI18n();
  const [rows, setRows] = useState<ApprovalMatrix[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<ApprovalUser[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [searchText, setSearchText] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const companyId = session.companyId ?? 0;

  const userName = (id: number) => {
    const user = users.find((item) => item.id === id);
    return user ? `${user.userName}${user.fullName ? ` - ${user.fullName}` : ""}` : String(id);
  };

  const filteredRows = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) return rows;
    return rows.filter((row) =>
      [
        row.documentType,
        row.department?.code,
        row.department?.name,
        row.levels?.map((level) => level.levelName).join(" "),
        row.levels
          ?.flatMap((level) =>
            level.users.map((item) => item.user?.userName ?? item.userId),
          )
          .join(" "),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [rows, searchText]);

  const load = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const [matrixRows, setupRows] = await Promise.all([
        api.get("/Procurement/approval-matrices", { params: { companyId } }),
        api.get("/Procurement/approval-matrices/setup", {
          params: { companyId },
        }),
      ]);
      setRows(unwrap<ApprovalMatrix[]>(matrixRows));
      const setup = unwrap<SetupData>(setupRows);
      setDepartments(setup.departments);
      setUsers(setup.users);
    } catch (error) {
      notifyError(
        error instanceof Error ? error.message : "Cannot load approval setup",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [companyId]);

  const openNew = () => {
    setForm(emptyForm());
    setIsModalOpen(true);
  };

  const edit = (row: ApprovalMatrix) => {
    setForm({
      id: row.id,
      departmentId: row.departmentId,
      documentType: row.documentType,
      active: row.active,
      levels:
        row.levels
          ?.sort((a, b) => a.levelNo - b.levelNo)
          .map((level) => ({
            levelNo: level.levelNo,
            levelName: level.levelName,
            minAmount: level.minAmount,
            maxAmount:
              level.maxAmount === null || level.maxAmount === undefined
                ? ""
                : String(level.maxAmount),
            requireAllApprovers: level.requireAllApprovers,
            userIds: level.users.map((item) => item.userId),
          })) ?? [emptyLevel(1)],
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(emptyForm());
  };

  const updateLevel = (index: number, next: Partial<LevelForm>) => {
    setForm((current) => ({
      ...current,
      levels: current.levels.map((level, levelIndex) =>
        levelIndex === index ? { ...level, ...next } : level,
      ),
    }));
  };

  const addLevel = () => {
    setForm((current) => ({
      ...current,
      levels: [...current.levels, emptyLevel(current.levels.length + 1)],
    }));
  };

  const removeLevel = (index: number) => {
    setForm((current) => ({
      ...current,
      levels: current.levels
        .filter((_, levelIndex) => levelIndex !== index)
        .map((level, levelIndex) => ({
          ...level,
          levelNo: levelIndex + 1,
          levelName: level.levelName || `Level ${levelIndex + 1}`,
        })),
    }));
  };

  const toggleLevelUser = (levelIndex: number, userId: number) => {
    const level = form.levels[levelIndex];
    const nextUserIds = level.userIds.includes(userId)
      ? level.userIds.filter((id) => id !== userId)
      : [...level.userIds, userId];
    updateLevel(levelIndex, { userIds: nextUserIds });
  };

  const save = async () => {
    if (!form.departmentId) {
      notifyWarning("Department is required");
      return;
    }
    if (form.levels.length === 0) {
      notifyWarning("At least one approval level is required");
      return;
    }
    if (form.levels.some((level) => level.userIds.length === 0)) {
      notifyWarning("Every approval level must have approver");
      return;
    }

    try {
      await api.post("/Procurement/approval-matrices", {
        id: form.id,
        companyId,
        departmentId: form.departmentId,
        documentType: form.documentType,
        active: form.active,
        userName: session.userName,
        levels: form.levels.map((level, index) => ({
          levelNo: index + 1,
          levelName: level.levelName.trim() || `Level ${index + 1}`,
          minAmount: Number(level.minAmount || 0),
          maxAmount:
            String(level.maxAmount).trim() === ""
              ? null
              : Number(level.maxAmount),
          requireAllApprovers: level.requireAllApprovers,
          userIds: level.userIds,
        })),
      });
      notifySuccess("Approval matrix saved");
      closeModal();
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Save failed");
    }
  };

  const deactivate = async (row: ApprovalMatrix) => {
    const confirmed = await confirmAction(
      `Deactivate ${row.documentType} approval matrix?`,
      "This matrix will no longer be used for new approval requests.",
    );
    if (!confirmed) return;
    try {
      await api.post("/Procurement/approval-matrices", {
        id: row.id,
        companyId,
        departmentId: row.departmentId,
        documentType: row.documentType,
        active: false,
        userName: session.userName,
        levels: row.levels.map((level) => ({
          levelNo: level.levelNo,
          levelName: level.levelName,
          minAmount: level.minAmount,
          maxAmount: level.maxAmount,
          requireAllApprovers: level.requireAllApprovers,
          userIds: level.users.map((item) => item.userId),
        })),
      });
      notifySuccess("Approval matrix deactivated");
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Deactivate failed");
    }
  };

  return (
    <div className="company-table-wrapper product-master-page">
      <div className="company-page-header">
        <div>
          <h2>{t("menu.APPROVAL_MATRIX", "Approval Matrix")}</h2>
          <p>{tt("Define approval levels by document and department.")}</p>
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
          <span>
            {tt("Showing")} {filteredRows.length} {tt("records")}
          </span>
        </div>
      </div>

      <div className="company-table-card">
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th>{tt("Document")}</th>
                <th>{tt("Department")}</th>
                <th>{tt("Levels")}</th>
                <th>{tt("Approvers")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="empty-row">
                    {tt("Loading")}
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-row">
                    {tt("No records found.")}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} onDoubleClick={() => edit(row)}>
                    <td>
                      <span className="code-cell">{row.documentType}</span>
                    </td>
                    <td>
                      {row.department?.code ?? row.departmentId} -{" "}
                      {row.department?.name ?? ""}
                    </td>
                    <td>
                      {row.levels
                        ?.sort((a, b) => a.levelNo - b.levelNo)
                        .map(
                          (level) =>
                            `L${level.levelNo} ${amountText(level.minAmount)}-${amountText(level.maxAmount)}`,
                        )
                        .join(", ") || "-"}
                    </td>
                    <td>
                      {row.levels
                        ?.sort((a, b) => a.levelNo - b.levelNo)
                        .map(
                          (level) =>
                            `L${level.levelNo}: ${level.users
                              .map(
                                (item) =>
                                  item.user?.userName ?? userName(item.userId),
                              )
                              .join(", ")}`,
                        )
                        .join(" | ") || "-"}
                    </td>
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
                          title={tt("Deactivate")}
                          onClick={() => void deactivate(row)}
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
        <p>{t("Double click to edit")}</p>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section
            className="company-modal product-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Approval matrix form"
          >
            <div className="company-modal-header">
              <div>
                <span className="company-page-kicker">APPROVAL</span>
                <h2>
                  {form.id ? tt("Edit Approval Matrix") : tt("Add Approval Matrix")}
                </h2>
                <p>{tt("Set amount ranges and approvers for each level.")}</p>
              </div>
            </div>

            <div className="company-modal-body">
              <div className="company-form-sections">
                <fieldset className="legacy-fieldset">
                  <legend>{tt("Approval information")}</legend>
                  <div className="user-expanded-grid">
                    <label className="company-field">
                      <span>{tt("Document")}</span>
                      <select
                        className="company-modal-input"
                        value={form.documentType}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            documentType: event.target.value as "PR" | "PO",
                          })
                        }
                      >
                        <option value="PR">PR</option>
                        <option value="PO">PO</option>
                      </select>
                    </label>
                    <label className="company-field">
                      <span>{tt("Department")}</span>
                      <select
                        className="company-modal-input"
                        value={form.departmentId}
                        onChange={(event) =>
                          setForm({
                            ...form,
                            departmentId: Number(event.target.value),
                          })
                        }
                      >
                        <option value={0}>{tt("Select")}</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.code} - {department.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="company-check-field">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={(event) =>
                          setForm({ ...form, active: event.target.checked })
                        }
                      />
                      <span>{tt("Active")}</span>
                    </label>
                  </div>
                </fieldset>

                <fieldset className="legacy-fieldset">
                  <legend>{tt("Approval levels")}</legend>
                  <div className="row-actions approval-level-toolbar">
                    <button
                      className="button secondary"
                      type="button"
                      onClick={addLevel}
                    >
                      <Plus size={16} /> {tt("Add level")}
                    </button>
                  </div>
                  <div className="approval-level-list">
                    {form.levels.map((level, index) => (
                      <div className="approval-level-panel" key={index}>
                        <div className="user-expanded-grid">
                          <label className="company-field">
                            <span>{tt("Level")}</span>
                            <input
                              className="company-modal-input"
                              value={index + 1}
                              disabled
                            />
                          </label>
                          <label className="company-field">
                            <span>{tt("Level name")}</span>
                            <input
                              className="company-modal-input"
                              value={level.levelName}
                              onChange={(event) =>
                                updateLevel(index, {
                                  levelName: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="company-field">
                            <span>{tt("Min amount")}</span>
                            <input
                              className="company-modal-input"
                              type="number"
                              value={level.minAmount}
                              onChange={(event) =>
                                updateLevel(index, {
                                  minAmount: Number(event.target.value),
                                })
                              }
                            />
                          </label>
                          <label className="company-field">
                            <span>{tt("Max amount")}</span>
                            <input
                              className="company-modal-input"
                              type="number"
                              value={level.maxAmount}
                              placeholder={tt("No limit")}
                              onChange={(event) =>
                                updateLevel(index, {
                                  maxAmount: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="company-check-field">
                            <input
                              type="checkbox"
                              checked={level.requireAllApprovers}
                              onChange={(event) =>
                                updateLevel(index, {
                                  requireAllApprovers: event.target.checked,
                                })
                              }
                            />
                            <span>{tt("Require all approvers")}</span>
                          </label>
                          <button
                            className="button danger"
                            type="button"
                            disabled={form.levels.length <= 1}
                            onClick={() => removeLevel(index)}
                          >
                            <Trash2 size={15} /> {tt("Delete")}
                          </button>
                        </div>
                        <div className="approval-user-picker">
                          <span>{tt("Approvers")}</span>
                          <div className="approval-user-grid">
                            {users.map((user) => (
                              <label
                                className="approval-user-option"
                                key={user.id}
                              >
                                <input
                                  type="checkbox"
                                  checked={level.userIds.includes(user.id)}
                                  onChange={() =>
                                    toggleLevelUser(index, user.id)
                                  }
                                />
                                <span>
                                  {user.userName}
                                  {user.fullName ? ` - ${user.fullName}` : ""}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </fieldset>
              </div>
            </div>

            <div className="company-modal-actions">
              <strong>
                {form.documentType} /{" "}
                {departments.find((item) => item.id === form.departmentId)
                  ?.code ?? tt("No department")}
              </strong>
              <div>
                <button
                  className="button secondary"
                  type="button"
                  onClick={closeModal}
                >
                  {tt("Cancel")}
                </button>{" "}
                <button
                  className="button"
                  type="button"
                  onClick={() => void save()}
                >
                  {tt("Save")}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
