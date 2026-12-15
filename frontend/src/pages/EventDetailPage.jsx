import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api, { resolveMediaUrl } from "../api/client";

export default function EventDetailPage({ user }) {
  const { slug } = useParams();
  const [eventResult, setEventResult] = useState({
    slug: null,
    event: null,
    error: "",
  });
  const [selectedTierId, setSelectedTierId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || "");
  const [phoneNumberEdited, setPhoneNumberEdited] = useState(false);
  const [errorState, setErrorState] = useState({ slug: null, message: "" });
  const [statusMsg, setStatusMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [paymentTransaction, setPaymentTransaction] = useState(null);
  const [ticketsReady, setTicketsReady] = useState(false);

  const currentEventResult = eventResult.slug === slug ? eventResult : null;
  const event = currentEventResult?.event || null;
  const loading = !currentEventResult;
  const loadError = currentEventResult?.error || "";
  const error = errorState.slug === slug ? errorState.message : "";
  const phoneNumberValue = phoneNumberEdited
    ? phoneNumber
    : user?.phone_number || phoneNumber;

  const setError = useCallback(
    (message) => setErrorState({ slug, message }),
    [slug]
  );

  useEffect(() => {
    let active = true;
    api
      .get(`/events/${slug}/`)
      .then((res) => {
        if (!active) return;
        setEventResult({ slug, event: res.data, error: "" });
        if (res.data.ticket_tiers?.length > 0) {
          setSelectedTierId(String(res.data.ticket_tiers[0].id));
        }
      })
      .catch(() => {
        if (active) {
          setEventResult({
            slug,
            event: null,
            error: "Could not load event details.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    const checkoutRequestId = paymentTransaction?.checkout_request_id;
    if (!checkoutRequestId) return undefined;

    let active = true;
    let timeoutId;
    let attempts = 0;
    const maxAttempts = 30;

    async function checkPaymentStatus() {
      try {
        const response = await api.get(
          `/payments/status/${encodeURIComponent(checkoutRequestId)}/`
        );
        if (!active) return;

        const transaction = response.data;
        if (transaction.status === "SUCCESS") {
          setTicketsReady(true);
          setStatusMsg(
            `Payment confirmed${transaction.mpesa_receipt_number ? ` (receipt ${transaction.mpesa_receipt_number})` : ""}. Your tickets are ready.`
          );
          setPaymentTransaction(null);
          return;
        }

        if (transaction.status === "FAILED" || transaction.status === "CANCELLED") {
          setError(
            `Payment ${transaction.status.toLowerCase()}: ${transaction.result_desc || "Please try checkout again."}`
          );
          setPaymentTransaction(null);
          return;
        }
      } catch {
        if (active) {
          setError("Could not check payment status. Refresh My Tickets later to see whether it completed.");
          setPaymentTransaction(null);
        }
        return;
      }

      attempts += 1;
      if (attempts >= maxAttempts) {
        setStatusMsg(
          "Payment is still awaiting confirmation. If you were charged, keep the M-Pesa receipt and contact support; do not pay again until the status is checked."
        );
        setPaymentTransaction(null);
        return;
      }
      timeoutId = window.setTimeout(checkPaymentStatus, 2000);
    }

    timeoutId = window.setTimeout(checkPaymentStatus, 2000);
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [paymentTransaction, setError]);

  const selectedTier = event?.ticket_tiers?.find(
    (t) => String(t.id) === String(selectedTierId)
  );
  const isFreeTier = Number(selectedTier?.price) === 0;
  const estimatedTotal = selectedTier
    ? Number(selectedTier.price) * Number(quantity || 1)
    : 0;

  const rawImage =
    event?.poster || event?.banner || event?.image || event?.banner_image || "";
  const imageUrl = rawImage ? resolveMediaUrl(rawImage) : "";

  async function handleCheckout(e) {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    setTicketsReady(false);

    if (!user) {
      setError("Please sign in first before placing an order.");
      return;
    }
    if (!selectedTierId) {
      setError("Please select a ticket tier.");
      return;
    }

    setSubmitting(true);
    try {
      const orderRes = await api.post("/orders/", {
        ticket_tier_id: Number(selectedTierId),
        quantity: Number(quantity),
      });
      const order = orderRes.data;

      if (order.status === "PAID") {
        setTicketsReady(true);
        setStatusMsg("Free registration complete. Your tickets are ready.");
        return;
      }

      const stkRes = await api.post("/payments/stk-push/", {
        order_id: order.id,
        phone_number: phoneNumberValue,
      });

      setStatusMsg(
        `Order ${order.reference} created (KES ${order.total_amount}). ${stkRes.data.detail} Waiting for payment confirmation...`
      );
      setPaymentTransaction(stkRes.data.transaction);
    } catch (err) {
      const data = err.response?.data;
      if (typeof data === "string") {
        setError(data);
      } else if (data?.detail) {
        setError(data.detail);
      } else if (data) {
        setError(JSON.stringify(data));
      } else {
        setError("Checkout request failed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600 shadow-sm">
        Loading event details...
      </div>
    );
  }

  if (loadError && !event) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {loadError}
      </div>
    );
  }

  if (!event) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-sm font-semibold text-rose-700 transition hover:text-rose-900">
          <span aria-hidden="true">←</span> Back to events
        </Link>
        <span className="text-sm text-slate-500">Discover something memorable</span>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={event.title}
              className="max-h-[28rem] w-full bg-slate-100 object-cover"
            />
          ) : (
            <div className="h-48 bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 sm:h-64" />
          )}

          <div className="p-6 sm:p-8">
            {event.category_detail?.name && (
              <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800">
                {event.category_detail.name}
              </span>
            )}
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              {event.title}
            </h1>

            <div className="mt-5 grid gap-3 border-y border-slate-100 py-4 text-sm text-slate-700 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Date & time</p>
                <p className="mt-1 font-medium">
                  {event.start_datetime
                    ? new Date(event.start_datetime).toLocaleString("en-KE", {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : "To be announced"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Venue</p>
                <p className="mt-1 font-medium">{event.venue || "To be announced"}</p>
                {event.location_area && <p className="text-slate-500">{event.location_area}</p>}
              </div>
            </div>

            <h2 className="mt-6 text-lg font-bold text-slate-900">About this event</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
              {event.description}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-5">
          <div className="border-b border-slate-100 px-6 py-5">
            <p className="text-sm font-semibold text-rose-700">Tickets</p>
            <h2 className="mt-1 text-xl font-bold text-slate-950">Book your place</h2>
          </div>

          <div className="p-6">
            {!user && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Sign in before checkout.{" "}
                <Link
                  to="/login"
                  className="font-semibold text-rose-700 underline hover:text-rose-900"
                >
                  Sign in
                </Link>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {error}
              </div>
            )}

            {statusMsg && (
              <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                {statusMsg}
                {ticketsReady && (
                  <Link
                    to="/my-tickets"
                    className="ml-2 inline-block font-semibold text-rose-700 underline hover:text-rose-900"
                  >
                    View My Tickets
                  </Link>
                )}
              </div>
            )}

            {event.ticket_tiers?.length === 0 ? (
              <p className="text-sm text-slate-600">
                No ticket tiers configured for this event.
              </p>
            ) : (
              <form onSubmit={handleCheckout} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Ticket type
                  </label>
                  <select
                    value={selectedTierId}
                    onChange={(e) => setSelectedTierId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                  >
                    {event.ticket_tiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.name} — {Number(tier.price) === 0 ? "Free" : `KES ${tier.price}`} ({tier.remaining_quantity} left)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={selectedTier?.remaining_quantity || 10}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                  />
                </div>

                {!isFreeTier && (
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                      M-Pesa phone number
                    </label>
                    <input
                      type="text"
                      value={phoneNumberValue}
                      onChange={(e) => {
                        setPhoneNumber(e.target.value);
                        setPhoneNumberEdited(true);
                      }}
                      placeholder="254712345678"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-sm font-medium text-slate-600">
                    Total
                  </span>
                  <span className="text-xl font-bold text-slate-950">
                    {isFreeTier ? "FREE" : `KES ${estimatedTotal.toLocaleString()}`}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-rose-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? isFreeTier ? "Registering..." : "Sending payment request..."
                    : isFreeTier ? "Get free ticket" : "Pay with M-Pesa"}
                </button>
                <p className="text-center text-xs text-slate-500">
                  {isFreeTier
                    ? "Complete your free registration to receive your ticket."
                    : "A secure M-Pesa prompt will be sent to your phone."}
                </p>
              </form>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
