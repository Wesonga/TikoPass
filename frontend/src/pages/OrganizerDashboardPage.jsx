import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";

async function fetchOrganizerEvents() {
  const response = await api.get("/events/mine/");
  return response.data;
}

function toLocalDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function formatEventDate(value) {
  return value
    ? new Date(value).toLocaleString("en-KE", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Date not set";
}

function getErrorMessage(error) {
  const data = error.response?.data;
  if (typeof data === "string") return data;
  if (data?.status) {
    return Array.isArray(data.status) ? data.status.join(" ") : data.status;
  }
  if (data?.detail) return data.detail;
  return "Could not save your changes. Please try again.";
}

export default function OrganizerDashboardPage() {
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [poster, setPoster] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchOrganizerEvents(), api.get("/events/categories/")])
      .then(([eventData, categoryResponse]) => {
        if (!active) return;
        setEvents(eventData);
        setCategories(categoryResponse.data);
      })
      .catch(() => {
        if (active) setError("Could not load your events. Please refresh the page.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function startEditing(event) {
    setError("");
    setNotice("");
    setEditingEventId(event.id);
    setPoster(null);
    setEditForm({
      title: event.title,
      description: event.description,
      category: event.category || "",
      venue: event.venue,
      location_area: event.location_area || "",
      start_datetime: toLocalDateTime(event.start_datetime),
      end_datetime: toLocalDateTime(event.end_datetime),
      status: event.status,
    });
  }

  function updateEditForm(field, value) {
    setEditForm((current) => ({ ...current, [field]: value }));
  }

  async function saveEvent(event) {
    event.preventDefault();
    if (!editForm) return;
    setError("");
    setNotice("");

    if (
      !editForm.start_datetime ||
      !editForm.end_datetime ||
      new Date(editForm.end_datetime) <= new Date(editForm.start_datetime)
    ) {
      setError("The event end time must be after its start time.");
      return;
    }

    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("title", editForm.title.trim());
      payload.append("description", editForm.description.trim());
      payload.append("category", editForm.category);
      payload.append("venue", editForm.venue.trim());
      payload.append("location_area", editForm.location_area.trim());
      payload.append(
        "start_datetime",
        new Date(editForm.start_datetime).toISOString()
      );
      payload.append(
        "end_datetime",
        new Date(editForm.end_datetime).toISOString()
      );
      payload.append("status", editForm.status);
      if (poster) payload.append("poster", poster);

      await api.patch(`/events/${events.find((item) => item.id === editingEventId).slug}/`, payload);
      setEvents(await fetchOrganizerEvents());
      setEditingEventId(null);
      setEditForm(null);
      setPoster(null);
      setNotice("Event updated.");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }

  async function cancelEvent(event) {
    const confirmed = window.confirm(
      `Cancel "${event.title}"? This cannot be undone. Events with sold tickets or pending payments cannot be cancelled.`
    );
    if (!confirmed) return;

    setError("");
    setNotice("");
    setSaving(true);
    try {
      await api.patch(`/events/${event.slug}/`, { status: "CANCELLED" });
      setEvents(await fetchOrganizerEvents());
      setNotice(`"${event.title}" was cancelled.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }

    async function resubmitEvent(event) {
      setError("");
      setNotice("");
      setSaving(true);
      try {
        await api.patch(`/events/${event.slug}/`, {
          status: "PENDING_APPROVAL",
        });
        setEvents(await fetchOrganizerEvents());
        setNotice(`"${event.title}" was resubmitted for admin approval.`);
      } catch (requestError) {
        setError(getErrorMessage(requestError));
      } finally {
        setSaving(false);
      }
    }
  }

  if (loading) {
    return <p className="text-slate-600">Loading your events...</p>;
  }

  const publishedCount = events.filter(
    (event) => event.status === "PUBLISHED"
  ).length;
  const ticketsSold = events.reduce(
    (total, event) =>
      total +
      event.ticket_tiers.reduce(
        (eventTotal, tier) => eventTotal + tier.tickets_sold,
        0
      ),
    0
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-rose-700">Organizer tools</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-950">My events</h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage event details and visibility. Ticket tiers and existing bookings are preserved.
          </p>
        </div>
        <Link
          to="/organizer/events/new"
          className="rounded-full bg-rose-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-800"
        >
          Post an event
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total events</p>
          <p className="mt-2 text-3xl font-bold text-slate-950">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Published</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">{publishedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Tickets sold</p>
          <p className="mt-2 text-3xl font-bold text-rose-700">{ticketsSold}</p>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          {notice}
        </div>
      )}

      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-bold text-slate-900">No events yet</h2>
          <p className="mt-2 text-sm text-slate-600">
            Events you create will appear here so you can manage them.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((event) => (
            <article
              key={event.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-950">{event.title}</h2>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        event.status === "PUBLISHED"
                          ? "bg-emerald-50 text-emerald-800"
                          : event.status === "CANCELLED"
                            ? "bg-slate-100 text-slate-600"
                            : event.status === "PENDING_APPROVAL"
                              ? "bg-amber-100 text-amber-900"
                            : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {event.status === "PUBLISHED"
                        ? "Published"
                        : event.status === "CANCELLED"
                          ? "Cancelled"
                          : event.status === "PENDING_APPROVAL"
                            ? "Pending approval"
                            : "Draft"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    {formatEventDate(event.start_datetime)} · {event.venue}
                    {event.location_area ? `, ${event.location_area}` : ""}
                  </p>
                  {event.status === "DRAFT" && event.rejection_reason && (
                    <p className="mt-2 max-w-2xl rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                      <strong>Revision requested:</strong> {event.rejection_reason}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-500">
                    {event.ticket_tiers.length} ticket tier
                    {event.ticket_tiers.length === 1 ? "" : "s"}
                    {event.ticket_tiers.some((tier) => tier.tickets_sold > 0) &&
                      " · Tickets sold"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {event.status !== "CANCELLED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => startEditing(event)}
                        disabled={saving}
                        className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                      >
                        Edit details
                      </button>
                      {event.status === "DRAFT" && (
                        <button
                          type="button"
                          onClick={() => resubmitEvent(event)}
                          disabled={saving}
                          className="rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
                        >
                          Resubmit for approval
                        </button>
                      )}
                      {event.status === "PUBLISHED" && (
                        <Link
                          to={`/events/${event.slug}`}
                          className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-500"
                        >
                          View event
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => cancelEvent(event)}
                        disabled={saving}
                        className="rounded-full px-3 py-2 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
                      >
                        Cancel event
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editingEventId === event.id && editForm && (
                <form
                  onSubmit={saveEvent}
                  className="space-y-4 border-t border-slate-100 bg-slate-50 p-5 sm:p-6"
                >
                  <h3 className="font-bold text-slate-900">Edit event details</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-slate-700">
                      Event name
                      <input
                        required
                        maxLength={200}
                        value={editForm.title}
                        onChange={(e) => updateEditForm("title", e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      />
                    </label>
                    <label className="text-sm font-semibold text-slate-700">
                      Category
                      <select
                        value={editForm.category}
                        onChange={(e) => updateEditForm("category", e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      >
                        <option value="">No category</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block text-sm font-semibold text-slate-700">
                    Description
                    <textarea
                      required
                      rows={4}
                      value={editForm.description}
                      onChange={(e) => updateEditForm("description", e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-slate-700">
                      Venue
                      <input
                        required
                        maxLength={200}
                        value={editForm.venue}
                        onChange={(e) => updateEditForm("venue", e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      />
                    </label>
                    <label className="text-sm font-semibold text-slate-700">
                      Area / town
                      <input
                        maxLength={120}
                        value={editForm.location_area}
                        onChange={(e) => updateEditForm("location_area", e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-slate-700">
                      Starts
                      <input
                        required
                        type="datetime-local"
                        value={editForm.start_datetime}
                        onChange={(e) => updateEditForm("start_datetime", e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      />
                    </label>
                    <label className="text-sm font-semibold text-slate-700">
                      Ends
                      <input
                        required
                        type="datetime-local"
                        value={editForm.end_datetime}
                        onChange={(e) => updateEditForm("end_datetime", e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      />
                    </label>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="text-sm font-semibold text-slate-700">
                      Approval status
                      <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal text-slate-600">
                        {event.status === "PUBLISHED"
                          ? "Published"
                          : event.status === "PENDING_APPROVAL"
                            ? "Pending admin approval"
                            : event.status === "CANCELLED"
                              ? "Cancelled"
                              : "Draft"}
                      </div>
                    </div>
                    <label className="text-sm font-semibold text-slate-700">
                      Replace poster (optional)
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setPoster(e.target.files?.[0] || null)}
                        className="mt-1.5 w-full text-sm font-normal text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-rose-100 file:px-3 file:py-2 file:font-semibold file:text-rose-800"
                      />
                    </label>
                  </div>

                  {error && (
                    <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
                      {error}
                    </div>
                  )}
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEventId(null);
                        setEditForm(null);
                        setPoster(null);
                        setError("");
                      }}
                      disabled={saving}
                      className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-50"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-full bg-rose-700 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
