import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";

const initialForm = {
  title: "",
  description: "",
  category: "",
  venue: "",
  location_area: "",
  start_datetime: "",
  end_datetime: "",
  status: "PENDING_APPROVAL",
  planned_attendance: "",
  venue_capacity: "",
  security_plan: "",
  medical_plan: "",
  emergency_plan: "",
  accessibility_plan: "",
  transport_parking_plan: "",
  cancellation_plan: "",
  refund_policy: "",
  cost_summary: "",
  organizer_declaration: false,
};

const initialTier = { name: "General", price: "", total_quantity: "" };

function getErrorMessage(error) {
  const data = error.response?.data;
  if (!data) return "Could not create the event. Please try again.";
  if (typeof data === "string") return data;
  return Object.entries(data)
    .map(([field, messages]) => {
      const detail = Array.isArray(messages) ? messages.join(" ") : String(messages);
      return `${field}: ${detail}`;
    })
    .join(" ");
}

export default function EventCreatePage() {
  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [tiers, setTiers] = useState([initialTier]);
  const [poster, setPoster] = useState(null);
  const [evidence, setEvidence] = useState({
    venue_evidence: null,
    permit_evidence: null,
    insurance_evidence: null,
  });
  const [error, setError] = useState("");
  const [createdEvent, setCreatedEvent] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get("/events/categories/")
      .then((response) => setCategories(response.data))
      .catch(() => setCategoryError("Categories could not be loaded. You can still post without one."));
  }, []);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updateTier(index, field, value) {
    setTiers((current) =>
      current.map((tier, tierIndex) =>
        tierIndex === index ? { ...tier, [field]: value } : tier
      )
    );
  }

  function addTier() {
    setTiers((current) => [...current, { ...initialTier, name: "" }]);
  }

  function removeTier(index) {
    setTiers((current) => current.filter((_, tierIndex) => tierIndex !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setCreatedEvent(null);

    if (new Date(form.end_datetime) <= new Date(form.start_datetime)) {
      setError("The event end time must be after its start time.");
      return;
    }
    if (
      Number(form.planned_attendance) > Number(form.venue_capacity)
    ) {
      setError("Planned attendance cannot exceed the documented venue capacity.");
      return;
    }
    if (!form.organizer_declaration) {
      setError("You must confirm the organizer declaration.");
      return;
    }

    const tierNames = tiers.map((tier) => tier.name.trim().toLowerCase());
    if (new Set(tierNames).size !== tierNames.length) {
      setError("Ticket tier names must be unique.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append("title", form.title.trim());
      payload.append("description", form.description.trim());
      payload.append("venue", form.venue.trim());
      payload.append("location_area", form.location_area.trim());
      payload.append("start_datetime", new Date(form.start_datetime).toISOString());
      payload.append("end_datetime", new Date(form.end_datetime).toISOString());
      payload.append("status", form.status);
      if (form.category) payload.append("category", form.category);
      if (poster) payload.append("poster", poster);
      payload.append("planned_attendance", form.planned_attendance);
      payload.append("venue_capacity", form.venue_capacity);
      payload.append("security_plan", form.security_plan);
      payload.append("medical_plan", form.medical_plan);
      payload.append("emergency_plan", form.emergency_plan);
      payload.append("accessibility_plan", form.accessibility_plan);
      payload.append("transport_parking_plan", form.transport_parking_plan);
      payload.append("cancellation_plan", form.cancellation_plan);
      payload.append("refund_policy", form.refund_policy);
      payload.append("cost_summary", form.cost_summary);
      payload.append("organizer_declaration", form.organizer_declaration ? "true" : "false");
      if (evidence.venue_evidence) payload.append("venue_evidence", evidence.venue_evidence);
      if (evidence.permit_evidence) payload.append("permit_evidence", evidence.permit_evidence);
      if (evidence.insurance_evidence) payload.append("insurance_evidence", evidence.insurance_evidence);
      payload.append(
        "ticket_tiers",
        JSON.stringify(
          tiers.map((tier) => ({
            name: tier.name.trim(),
            price: tier.price,
            total_quantity: Number(tier.total_quantity),
          }))
        )
      );

      const response = await api.post("/events/", payload);
      setCreatedEvent(response.data);
      setForm(initialForm);
      setTiers([initialTier]);
      setPoster(null);
      setEvidence({
        venue_evidence: null,
        permit_evidence: null,
        insurance_evidence: null,
      });
      event.target.reset();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm font-semibold text-rose-700">Organizer tools</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-950">Post an event</h1>
        <p className="mt-2 text-sm text-slate-600">
          Add the event details and at least one ticket tier. Events require admin approval before they appear publicly.
        </p>
      </div>

      {createdEvent && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">
            “{createdEvent.title}” was submitted for admin approval.
          </p>
          <p className="mt-1">It remains private until an admin approves it.</p>
          <Link
            to="/organizer/events"
            className="mt-2 inline-block font-semibold underline"
          >
            View in my events
          </Link>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}
      {categoryError && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {categoryError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-950">Event details</h2>
          <div>
            <label htmlFor="event-title" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Event name
            </label>
            <input
              id="event-title"
              name="title"
              value={form.title}
              onChange={updateForm}
              maxLength={200}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
            />
          </div>

          <div>
            <label htmlFor="event-description" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Description
            </label>
            <textarea
              id="event-description"
              name="description"
              value={form.description}
              onChange={updateForm}
              rows={5}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-category" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Category (optional)
              </label>
              <select
                id="event-category"
                name="category"
                value={form.category}
                onChange={updateForm}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
              >
                <option value="">No category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="event-poster" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Poster (optional)
              </label>
              <input
                id="event-poster"
                type="file"
                accept="image/*"
                onChange={(event) => setPoster(event.target.files?.[0] || null)}
                className="w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-rose-50 file:px-3 file:py-2 file:font-semibold file:text-rose-800"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-venue" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Venue
              </label>
              <input
                id="event-venue"
                name="venue"
                value={form.venue}
                onChange={updateForm}
                maxLength={200}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
              />
            </div>
            <div>
              <label htmlFor="event-location" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Area / town (optional)
              </label>
              <input
                id="event-location"
                name="location_area"
                value={form.location_area}
                onChange={updateForm}
                maxLength={120}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="event-start" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Starts
              </label>
              <input
                id="event-start"
                name="start_datetime"
                type="datetime-local"
                value={form.start_datetime}
                onChange={updateForm}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
              />
            </div>
            <div>
              <label htmlFor="event-end" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Ends
              </label>
              <input
                id="event-end"
                name="end_datetime"
                type="datetime-local"
                value={form.end_datetime}
                onChange={updateForm}
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
              />
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Admin approval required</p>
            <p className="mt-1">This event will remain private until an admin reviews and publishes it.</p>
          </div>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-6">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Capacity and logistics questionnaire</h2>
            <p className="mt-1 text-sm text-slate-600">
              This information is private and helps TikoPass assess whether the event can safely host its stated attendance.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="planned-attendance" className="mb-1.5 block text-sm font-semibold text-slate-700">Planned attendance</label>
              <input id="planned-attendance" name="planned_attendance" type="number" min="1" value={form.planned_attendance} onChange={updateForm} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600" />
            </div>
            <div>
              <label htmlFor="venue-capacity" className="mb-1.5 block text-sm font-semibold text-slate-700">Documented venue capacity</label>
              <input id="venue-capacity" name="venue_capacity" type="number" min="1" value={form.venue_capacity} onChange={updateForm} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600" />
            </div>
          </div>

          {[
            ["security_plan", "Security and crowd-control plan"],
            ["medical_plan", "Medical, first-aid, and emergency medical plan"],
            ["emergency_plan", "Emergency evacuation, fire, and incident contacts"],
            ["accessibility_plan", "Accessibility and guest inclusion plan"],
            ["transport_parking_plan", "Transport, parking, and traffic plan"],
            ["cancellation_plan", "Cancellation and postponement plan"],
            ["refund_policy", "Refund and customer complaint policy"],
            ["cost_summary", "Summary of major costs and ticket-pricing basis"],
          ].map(([name, label]) => (
            <div key={name}>
              <label htmlFor={name} className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>
              <textarea id={name} name={name} value={form[name]} onChange={updateForm} rows={3} required={name !== "accessibility_plan" && name !== "transport_parking_plan" && name !== "cost_summary"} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-rose-600" />
            </div>
          ))}

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["venue_evidence", "Venue agreement or capacity evidence"],
              ["permit_evidence", "Permit or authorization (if required)"],
              ["insurance_evidence", "Insurance or liability evidence"],
            ].map(([name, label]) => (
              <label key={name} className="text-sm font-semibold text-slate-700">
                {label}
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" required={name === "venue_evidence"} onChange={(event) => setEvidence((current) => ({ ...current, [name]: event.target.files?.[0] || null }))} className="mt-1.5 w-full text-xs text-slate-700 file:mr-2 file:rounded-lg file:border-0 file:bg-rose-50 file:px-3 file:py-2 file:font-semibold file:text-rose-800" />
              </label>
            ))}
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <input type="checkbox" checked={form.organizer_declaration} onChange={(event) => setForm((current) => ({ ...current, organizer_declaration: event.target.checked }))} className="mt-1 h-4 w-4 accent-rose-700" />
            <span>
              <strong>Organizer declaration:</strong> I confirm that the submitted details and documents are accurate, the venue is legally usable for this event, and I accept responsibility for safety, refunds, cancellations, and guest experience.
            </span>
          </label>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Ticket tiers</h2>
              <p className="text-sm text-slate-600">Set price to 0 for free tickets.</p>
            </div>
            <button
              type="button"
              onClick={addTier}
              className="rounded-full border border-rose-700 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
            >
              Add tier
            </button>
          </div>

          {tiers.map((tier, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
              <div>
                <label htmlFor={`tier-name-${index}`} className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Tier name
                </label>
                <input
                  id={`tier-name-${index}`}
                  value={tier.name}
                  onChange={(event) => updateTier(index, "name", event.target.value)}
                  maxLength={100}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-600"
                />
              </div>
              <div>
                <label htmlFor={`tier-price-${index}`} className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Price (KES)
                </label>
                <input
                  id={`tier-price-${index}`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={tier.price}
                  onChange={(event) => updateTier(index, "price", event.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-600"
                />
              </div>
              <div>
                <label htmlFor={`tier-quantity-${index}`} className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Quantity
                </label>
                <input
                  id={`tier-quantity-${index}`}
                  type="number"
                  min="1"
                  step="1"
                  value={tier.total_quantity}
                  onChange={(event) => updateTier(index, "total_quantity", event.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-rose-600"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => removeTier(index)}
                  disabled={tiers.length === 1}
                  aria-label={`Remove ${tier.name || `tier ${index + 1}`}`}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </section>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-rose-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Posting event..." : "Post event"}
        </button>
      </form>
    </div>
  );
}
