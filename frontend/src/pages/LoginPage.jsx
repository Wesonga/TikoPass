import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api/client";

export default function LoginPage({ onLoginSuccess }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const tokenRes = await api.post("/auth/login/", { username, password });
      localStorage.setItem("ticopass_access", tokenRes.data.access);
      localStorage.setItem("ticopass_refresh", tokenRes.data.refresh);

      const meRes = await api.get("/auth/me/");
      onLoginSuccess(meRes.data);
      const requestedPath = location.state?.from?.pathname;
      const safeRequestedPath =
        requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
          ? requestedPath
          : null;
      const isOrganizer =
        meRes.data.is_superuser ||
        meRes.data.role === "ORGANIZER" ||
        meRes.data.role === "ADMIN";
      const isGateStaff =
        meRes.data.role === "GATE_STAFF";

      navigate(
        safeRequestedPath ||
          (isOrganizer
            ? "/organizer/events"
            : isGateStaff
              ? "/check-in"
              : "/dashboard"),
        { replace: true }
      );
    } catch (err) {
      setError(
        err.response?.data?.detail || "Invalid username or password. Check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold text-rose-700">Welcome back</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold text-slate-950">Sign in to TikoPass</h1>
      {error && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-rose-700 py-3 font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
