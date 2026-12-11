import axios from "axios";

const defaultApiBaseUrl = import.meta.env.DEV
  ? "http://127.0.0.1:8000/api"
  : "/api";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl;

const api = axios.create({
  baseURL: API_BASE_URL,
});

const refreshApi = axios.create({
  baseURL: API_BASE_URL,
});

let refreshPromise = null;

function clearSession() {
  localStorage.removeItem("ticopass_access");
  localStorage.removeItem("ticopass_refresh");
  window.dispatchEvent(new Event("ticopass:auth-expired"));
}

export function resolveMediaUrl(path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
  return new URL(path, apiOrigin).toString();
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ticopass_access");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const requestUrl = request?.url || "";
    const isAuthRequest =
      requestUrl.includes("/auth/login/") ||
      requestUrl.includes("/auth/refresh/");

    if (error.response?.status !== 401 || !request || isAuthRequest) {
      return Promise.reject(error);
    }

    if (request._retry) {
      clearSession();
      return Promise.reject(error);
    }

    const refreshToken = localStorage.getItem("ticopass_refresh");
    if (!refreshToken) {
      clearSession();
      return Promise.reject(error);
    }

    request._retry = true;
    if (!refreshPromise) {
      refreshPromise = refreshApi
        .post("/auth/refresh/", { refresh: refreshToken })
        .then(({ data }) => {
          if (!data.access) {
            clearSession();
            throw new Error("Token refresh response did not include an access token.");
          }

          localStorage.setItem("ticopass_access", data.access);
          if (data.refresh) {
            localStorage.setItem("ticopass_refresh", data.refresh);
          }
          return data.access;
        })
        .catch((refreshError) => {
          if (
            refreshError.response?.status === 400 ||
            refreshError.response?.status === 401
          ) {
            clearSession();
          }
          throw refreshError;
        })
        .finally(() => {
          refreshPromise = null;
        });
    }

    try {
      const accessToken = await refreshPromise;
      request.headers.Authorization = `Bearer ${accessToken}`;
      return api(request);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default api;
