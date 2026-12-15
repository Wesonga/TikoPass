import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { resolveMediaUrl } from "../api/client";

function formatStartingPrice(tiers) {
  if (!Array.isArray(tiers) || tiers.length === 0) return null;
  const prices = tiers
    .map((t) => Number(t.price))
    .filter((n) => !Number.isNaN(n));
  if (prices.length === 0) return null;
  return Math.min(...prices);
}

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/events/")
      .then((res) => setEvents(res.data))
      .catch(() => setError("Failed to load events from Django."))
      .finally(() => setLoading(false));
  }, []);

  const filteredEvents = events.filter((event) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [
      event.title,
      event.venue,
      event.location_area,
      event.category_detail?.name,
    ].some((value) => value?.toLowerCase().includes(query));
  });

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600 shadow-sm">
        Finding events near you...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-9">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-800 via-rose-700 to-orange-600 px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
        <div className="relative z-10 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-rose-100">
            Good times are closer than you think
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Find your next <span className="text-amber-200">great moment.</span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-rose-50 sm:text-base">
            Discover live music, campus experiences, festivals, and more happening around Kenya.
          </p>
          <label className="mt-7 flex max-w-xl items-center gap-3 rounded-xl bg-white p-2 pl-4 shadow-xl">
            <span className="text-xl text-rose-700" aria-hidden="true">⌕</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search events, venues, or locations"
              aria-label="Search events, venues, or locations"
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
            <span className="hidden rounded-lg bg-rose-700 px-5 py-3 text-sm font-semibold text-white sm:inline-block">
              Explore
            </span>
          </label>
        </div>
        <div className="pointer-events-none absolute -right-10 -top-20 h-72 w-72 rounded-full border-[40px] border-white/10 sm:right-6 sm:top-4" />
      </section>

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-rose-700">Make a plan</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
              Events worth stepping out for
            </h2>
          </div>
          <span className="text-sm text-slate-500">
            {filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"}
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-2xl text-rose-700" aria-hidden="true">
              ✦
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">New experiences are on the way</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
              There are no published events right now. Check back soon for something to look forward to.
            </p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
            <h3 className="font-bold text-slate-900">No matching events</h3>
            <p className="mt-2 text-sm text-slate-600">Try another event name, venue, or location.</p>
          </div>
      ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((event) => {
              const minPrice = formatStartingPrice(event.ticket_tiers);
              const poster = event.poster ? resolveMediaUrl(event.poster) : "";

              return (
                <Link
                  key={event.id}
                  to={`/events/${event.slug}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100">
                    {poster && (
                      <img
                        src={poster}
                        alt={event.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    )}
                    <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-rose-800 shadow-sm">
                      {event.category_detail?.name || "Featured event"}
                    </span>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-rose-700">
                      {event.start_datetime
                        ? new Date(event.start_datetime).toLocaleDateString("en-KE", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })
                        : "Date to be announced"}
                    </p>
                    <h3 className="mt-2 line-clamp-2 text-lg font-bold leading-snug text-slate-950 group-hover:text-rose-700">
                      {event.title}
                    </h3>
                    <p className="mt-2 truncate text-sm text-slate-600">
                      {event.venue || "Venue to be announced"}
                      {event.location_area ? ` · ${event.location_area}` : ""}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-sm font-semibold text-slate-900">
                        {minPrice === 0
                          ? "Free tickets available"
                          : minPrice !== null
                            ? `From KES ${minPrice.toLocaleString()}`
                            : "See ticket options"}
                      </span>
                      <span className="text-sm font-bold text-rose-700">View event <span aria-hidden="true">→</span></span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
