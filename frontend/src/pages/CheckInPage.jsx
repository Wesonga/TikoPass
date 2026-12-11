import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";

export default function CheckInPage({ user }) {
  const [identifier, setIdentifier] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleCheckIn(e) {
    e.preventDefault();
    setErrorMsg("");
    setResult(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorMsg("Enter or paste a ticket code or QR token.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/orders/check-in/", { identifier: trimmed });
      setResult({ ok: true, ...res.data });
      setIdentifier("");
    } catch (err) {
      const data = err.response?.data;
      setResult({
        ok: false,
        detail: data?.detail || "Check-in rejected.",
        ticket: data?.ticket || null,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-lg font-bold text-slate-950">Gate staff sign-in required</h2>
        <p className="mb-4 text-sm text-slate-600">
          Sign in with a Gate Staff, Organizer, or Admin account to check in tickets.
        </p>
        <Link
          to="/login"
          className="inline-block rounded-full bg-rose-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-800"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-rose-700">Event staff</p>
        <h1 className="mb-1 mt-1 text-2xl font-bold text-slate-950">Gate check-in</h1>
        <p className="mb-5 text-sm text-slate-600">
          Scan a QR code into the input or type a ticket code (e.g. TKT-1A2B3C4D).
        </p>

        {errorMsg && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{errorMsg}</p>}

        <form onSubmit={handleCheckIn} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Ticket code or QR UUID"
            autoFocus
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-full bg-rose-700 px-5 py-2.5 font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Checking..." : "Check In"}
          </button>
        </form>
      </div>

      {result && (
        <div
          className={`rounded-xl border p-5 ${
            result.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <p className="font-bold text-base">
            {result.ok ? "APPROVED" : "DENIED"}: {result.detail}
          </p>
          {result.ticket && (
            <div className="mt-2 space-y-0.5 text-xs text-slate-700">
              <p>Event: {result.ticket.event_title}</p>
              <p>Attendee: {result.ticket.attendee_name}</p>
              <p>Code: {result.ticket.ticket_code}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
