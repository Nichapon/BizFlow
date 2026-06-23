import { useState } from "react";
import { api, getCsrfToken } from "../api/client";
import type { BranchChoice, CompanyChoice, UserSession } from "../types/models";
import { notifyError } from "../utils/feedback";

type LoginResponse = {
  status: boolean;
  requireCompanySelection?: boolean;
  requireBranchSelection?: boolean;
  message?: string;
  user: Partial<UserSession> & { companies?: CompanyChoice[]; branches?: BranchChoice[] };
};

type LoginPageProps = {
  onLogin: (session: UserSession) => void;
};

export function LoginPage({ onLogin }: LoginPageProps) {
  const [userName, setUserName] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [companies, setCompanies] = useState<CompanyChoice[]>([]);
  const [branches, setBranches] = useState<BranchChoice[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const submit = async (companyId?: number, branchId?: number) => {
    setLoading(true);
    setMessage("");
    try {
      await getCsrfToken(true);
      const response = await api.post<LoginResponse>("/Auth/login", {
        userName,
        password,
        companyId,
        branchId,
      });
      if (response.data.requireCompanySelection) {
        setCompanies(response.data.user.companies ?? []);
        setBranches([]);
        setSelectedCompanyId(undefined);
        return;
      }
      if (response.data.requireBranchSelection) {
        setBranches(response.data.user.branches ?? []);
        setSelectedCompanyId(response.data.user.companyId ?? companyId);
        return;
      }

      onLogin(response.data.user as UserSession);
    } catch (error) {
      const nextMessage =
        error instanceof Error ? error.message : "Login failed";
      setMessage(nextMessage);
      notifyError(nextMessage, "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-panel">
        <h1>BizFlow Login</h1>
        <p className="muted">
          {branches.length
            ? "Select branch to continue"
            : companies.length
            ? "Select company to continue"
            : "Sign in to inventory workspace"}
        </p>

        {branches.length ? (
          <div className="company-list">
            {branches.map((branch) => (
              <button
                className="company-choice"
                key={branch.branchId}
                type="button"
                onClick={() => submit(selectedCompanyId, branch.branchId)}
              >
                <strong>{branch.branchCode || branch.branchId}</strong>
                <div className="muted">{branch.branchName}</div>
              </button>
            ))}
            <button
              className="button secondary"
              type="button"
              onClick={() => setBranches([])}
            >
              Back
            </button>
          </div>
        ) : companies.length ? (
          <div className="company-list">
            {companies.map((company) => (
              <button
                className="company-choice"
                key={company.companyId}
                type="button"
                onClick={() => {
                  setSelectedCompanyId(company.companyId);
                  void submit(company.companyId);
                }}
              >
                <strong>{company.companyCode || company.companyId}</strong>
                <div className="muted">{company.companyName}</div>
              </button>
            ))}
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setCompanies([]);
                setSelectedCompanyId(undefined);
              }}
            >
              Back
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <label className="field">
              <span>User</span>
              <input
                className="input"
                value={userName}
                onChange={(event) => setUserName(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {message && <p className="muted">{message}</p>}
            <button
              className="button"
              style={{ width: "100%", marginTop: 18 }}
              disabled={loading}
              type="submit"
            >
              {loading ? "Signing in..." : "Login"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
