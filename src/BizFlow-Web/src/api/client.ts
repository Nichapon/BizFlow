import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

export const api = axios.create({
 
  baseURL: import.meta.env.VITE_API_URL || "https://localhost:7275/api",
  withCredentials: true,
});
console.log("API_URL:", import.meta.env.VITE_API_URL);
export const authExpiredEventName = "bizflow:auth-expired";

export const unwrap = <T>(response: { data: { data: T } }) => response.data.data;

let csrfToken = sessionStorage.getItem("bizflow.csrf") || "";
let csrfRequest: Promise<string> | null = null;

const unsafeMethods = new Set(["post", "put", "patch", "delete"]);

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _csrfRetry?: boolean;
};

export const clearCsrfToken = () => {
  csrfToken = "";
  sessionStorage.removeItem("bizflow.csrf");
};

export const getCsrfToken = async (forceRefresh = false) => {
  if (forceRefresh) {
    clearCsrfToken();
  }

  if (csrfToken && !forceRefresh) {
    return csrfToken;
  }

  csrfRequest ??= api
    .get<{ token: string }>("/Auth/csrf", { headers: { "X-Skip-CSRF": "1" } })
    .then((response) => {
      csrfToken = response.data.token;
      sessionStorage.setItem("bizflow.csrf", csrfToken);
      return csrfToken;
    })
    .finally(() => {
      csrfRequest = null;
    });

  return csrfRequest;
};

api.interceptors.request.use(async (config) => {
  const method = (config.method ?? "get").toLowerCase();
  const skipCsrf = config.headers?.["X-Skip-CSRF"];
  if (unsafeMethods.has(method) && !skipCsrf) {
    config.headers = config.headers ?? {};
    config.headers["X-CSRF-TOKEN"] = await getCsrfToken();
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string }>) => {
    const config = error.config as RetriableRequestConfig | undefined;
    const method = (config?.method ?? "get").toLowerCase();
    const isInvalidCsrf =
      error.response?.status === 400 &&
      String(error.response.data?.message ?? "").toLowerCase().includes("anti-forgery");

    if (config && unsafeMethods.has(method) && isInvalidCsrf && !config._csrfRetry) {
      config._csrfRetry = true;
      config.headers = config.headers ?? {};
      config.headers["X-CSRF-TOKEN"] = await getCsrfToken(true);
      return api(config);
    }

    if (error.response?.status === 401) {
      window.dispatchEvent(new Event(authExpiredEventName));
    }

    return Promise.reject(error);
  },
);
