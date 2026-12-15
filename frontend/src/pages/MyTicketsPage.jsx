import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import api from "../api/client";

export default function MyTicketsPage({ user }) {
  const [ticketResult, setTicketResult] = useState({
    userId: null,
    tickets: [],
    error: "",
  });
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return undefined;

    let active = true;
    api.get("/orders/my-tickets/")
      .then((res) => {
        if (active) {
          setTicketResult({ userId, tickets: res.data, error: "" });
        }
      })
      .catch(() => {
        if (active) {
          setTicketResult({
            userId,
            tickets: [],
            error: "Could not load your tickets.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const isCurrentUserLoaded = ticketResult.userId === userId && Boolean(userId);
  const tickets = isCurrentUserLoaded ? ticketResult.tickets : [];
  const loading = Boolean(userId) && !isCurrentUserLoaded;
  const error = isCurrentUserLoaded ? ticketResult.error : "";

  if (!user) {
    return (
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-2 text-lg font-bold text-slate-950">Sign in required</h2>
        <p className="mb-4 text-sm text-slate-600">
          Log in to view your TikoPass tickets and QR codes.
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

  if (loading) return <p className="text-slate-600">Loading your tickets...</p>;
  if (error) return <p className="rounded-lg bg-rose-50 p-4 text-sm text-rose-800">{error}</p>;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold text-rose-700">Attendee dashboard</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="mt-1 text-2xl font-bold text-slate-950">My tickets</h1>
          <Link
            to="/"
            className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            Explore events
          </Link>
        </div>
      </div>
      {tickets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
          No tickets yet. Tickets appear here after your registration is complete.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tickets.map((tkt) => (
            <div
              key={tkt.id}
              className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row"
            >
              <div className="space-y-1">
                <div className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                  tkt.is_checked_in
                    ? "bg-slate-100 text-slate-600"
                    : "bg-emerald-50 text-emerald-800"
                }`}>
                  {tkt.is_checked_in ? "Checked in" : "Valid ticket"}
                </div>
                <h3 className="text-lg font-bold text-slate-950">{tkt.event_title}</h3>
                <p className="text-sm text-slate-600">{tkt.venue}</p>
                <p className="text-xs text-slate-600">
                  Tier: <span className="font-medium">{tkt.tier_name}</span> ·{" "}
                  {tkt.attendee_name}
                </p>
                <p className="pt-1 font-mono text-xs font-semibold text-rose-700">
                  Code: {tkt.ticket_code}
                </p>
              </div>

              <div className="rounded-lg bg-white p-3 shrink-0">
                <QRCodeSVG value={String(tkt.qr_token)} size={112} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
