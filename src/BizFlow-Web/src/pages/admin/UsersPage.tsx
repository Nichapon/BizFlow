import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, unwrap } from "../../api/client";
import {
  UserModal,
  emptyUserForm,
  type UserForm,
} from "../../components/user/UserModal";
import { useI18n } from "../../i18n";
import type { Branch, Company, UserSession } from "../../types/models";
import {
  confirmAction,
  notifyError,
  notifySuccess,
  notifyWarning,
} from "../../utils/feedback";

type UserRow = {
  id: number;
  userName: string;
  fullName: string;
  role: string;
  active: boolean;
  companies?: Array<{
    companyId: number;
    companyCode?: string;
    companyName?: string;
  }>;
  branches?: Array<{
    branchId: number;
    companyId: number;
    branchCode?: string;
    branchName?: string;
  }>;
  groupIds?: number[];
};

type UsersPageProps = {
  profileUserId?: number;
  profileRequestId?: number;
  session: UserSession;
};

export function UsersPage({
  profileUserId,
  profileRequestId = 0,
  session,
}: UsersPageProps) {
  const { t, tt } = useI18n();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [form, setForm] = useState<UserForm>(emptyUserForm);
  const [message, setMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pageSize, setPageSize] = useState<number | "all">(10);
  const [currentPage, setCurrentPage] = useState(1);
  const handledProfileRequestRef = useRef(0);

  const load = async () => {
    const [userRows, companyRows, branchRows, groupRows] = await Promise.all([
      api.get("/Admin/users"),
      api.get("/Admin/companies"),
      api.get("/Admin/branches"),
      api.get("/Permission/groups"),
    ]);
    setUsers(unwrap<UserRow[]>(userRows));
    setCompanies(unwrap<Company[]>(companyRows));
    setBranches(unwrap<Branch[]>(branchRows));
    setGroups(unwrap<any[]>(groupRows));
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, pageSize]);

  useEffect(() => {
    if (
      !profileUserId ||
      users.length === 0 ||
      handledProfileRequestRef.current === profileRequestId
    ) {
      return;
    }

    const user = users.find((item) => item.id === profileUserId);
    if (user) {
      handledProfileRequestRef.current = profileRequestId;
      edit(user);
    }
  }, [profileRequestId, profileUserId, users]);

  const filteredUsers = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    if (!keyword) {
      return users;
    }

    return users.filter((user) =>
      [
        user.userName,
        user.fullName,
        user.role,
        user.companies
          ?.map(
            (company) =>
              `${company.companyCode ?? ""} ${company.companyName ?? ""}`,
          )
          .join(" "),
        user.branches
          ?.map(
            (branch) => `${branch.branchCode ?? ""} ${branch.branchName ?? ""}`,
          )
          .join(" "),
        user.groupIds?.join(" "),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword)),
    );
  }, [searchText, users]);

  const totalPages =
    pageSize === "all"
      ? 1
      : Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const visibleUsers =
    pageSize === "all"
      ? filteredUsers
      : filteredUsers.slice(
          (safeCurrentPage - 1) * pageSize,
          safeCurrentPage * pageSize,
        );
  const startRecord =
    filteredUsers.length === 0
      ? 0
      : pageSize === "all"
        ? 1
        : (safeCurrentPage - 1) * pageSize + 1;
  const endRecord =
    pageSize === "all"
      ? filteredUsers.length
      : Math.min(safeCurrentPage * pageSize, filteredUsers.length);

  const openNew = () => {
    setForm(emptyUserForm);
    setMessage("");
    setIsModalOpen(true);
  };

  const edit = (user: UserRow) => {
    setForm({
      ...emptyUserForm,
      id: user.id,
      userName: user.userName ?? "",
      fullName: user.fullName ?? "",
      role: user.role ?? "User",
      active: user.active ?? true,
      companyCodes:
        user.companies?.map((company) => String(company.companyId)) ?? [],
      branchIds: user.branches?.map((branch) => branch.branchId) ?? [],
      groupIds: user.groupIds ?? [],
    });
    setMessage("");
    setIsModalOpen(true);
  };

  const save = async () => {
    if (!form.userName.trim()) {
      notifyWarning("User name is required");
      return;
    }

    await api.post("/Admin/users", {
      ...form,
      userName: form.userName.trim(),
      fullName: form.fullName.trim(),
      role: form.role.trim() || "User",
    });
    notifySuccess("User saved");
    setIsModalOpen(false);
    setForm(emptyUserForm);
    await load();
  };

  const remove = async (user: UserRow) => {
    const confirmed = await confirmAction(
      `Delete user ${user.userName}?`,
      "This action cannot be undone.",
    );
    if (!confirmed) return;
    try {
      await api.delete(`/Admin/users/${encodeURIComponent(String(user.id))}`);
      notifySuccess("User deleted");
      await load();
    } catch (error) {
      notifyError(error instanceof Error ? error.message : "Delete failed");
    }
  };

  const companyText = (user: UserRow) =>
    user.companies
      ?.map(
        (company) =>
          company.companyCode || company.companyName || company.companyId,
      )
      .join(", ") || "-";

  const branchText = (user: UserRow) =>
    user.branches
      ?.map(
        (branch) => branch.branchCode || branch.branchName || branch.branchId,
      )
      .join(", ") || "-";

  return (
    <div className="company-table-wrapper">
      <div className="company-page-header">
        <div>
          <h2>{t("page.user.title")}</h2>
          <p>{t("page.user.description")}</p>
        </div>
      </div>
      {message && <div className="company-message">{message}</div>}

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
            {tt("Showing")} {startRecord}-{endRecord} {tt("of")}{" "}
            {filteredUsers.length} {tt("records")}
          </span>
          <label className="company-page-size">
            <span>{tt("Show")}</span>
            <select
              className="select"
              value={pageSize}
              onChange={(event) =>
                setPageSize(
                  event.target.value === "all"
                    ? "all"
                    : Number(event.target.value),
                )
              }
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
          <table className="company-table user-table">
            <thead>
              <tr>
                <th>{tt("User")}</th>
                <th>{tt("Name")}</th>
                <th>{tt("Role")}</th>
                <th>{tt("Companies")}</th>
                <th>{tt("Branches")}</th>
                <th>{tt("Groups")}</th>
                <th>{tt("Active")}</th>
                <th>{tt("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={user.id} onDoubleClick={() => edit(user)}>
                  <td>
                    <span className="code-cell">{user.userName}</span>
                  </td>
                  <td>
                    <strong>{user.fullName || "-"}</strong>
                  </td>
                  <td>{user.role || "-"}</td>
                  <td>{companyText(user)}</td>
                  <td>{branchText(user)}</td>
                  <td>{user.groupIds?.join(", ") || "-"}</td>
                  <td>
                    <span className={`flag-badge ${user.active ? "on" : ""}`}>
                      {user.active ? "Y" : "N"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="button secondary icon-button"
                        type="button"
                        onClick={() => edit(user)}
                        title={tt("Edit")}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="button danger icon-button"
                        type="button"
                        onClick={() => void remove(user)}
                        title={tt("Delete")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visibleUsers.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-row">
                    {tt("No user records found.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="company-pagination">
        <p>{t("Double click to edit")}</p>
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

      {isModalOpen && (
        <UserModal
          companies={companies}
          branches={branches}
          form={form}
          groups={groups}
          message={message}
          onClose={() => setIsModalOpen(false)}
          onFormChange={setForm}
          onSave={() => void save()}
        />
      )}
    </div>
  );
}
