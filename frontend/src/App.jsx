import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import api from "./api/client";
import SupportChatWidget from "./components/SupportChatWidget";
import TikoPassLogo from "./components/TikoPassLogo";
import CheckInPage from "./pages/CheckInPage";
import EventDetailPage from "./pages/EventDetailPage";
import EventsPage from "./pages/EventsPage";
import EventCreatePage from "./pages/EventCreatePage";
import LoginPage from "./pages/LoginPage";
import MyTicketsPage from "./pages/MyTicketsPage";
import OrganizerDashboardPage from "./pages/OrganizerDashboardPage";

const CHECK_IN_ROLES = ["GATE_STAFF", "ORGANIZER", "ADMIN"];
const EVENT_CREATION_ROLES = ["ORGANIZER", "ADMIN"];

function ProtectedRoute({ user, loading, allowedRoles, children }) {
  const location = useLocation();

  if (loading) {
    return (
      <div className="border border-indigo-900/60 bg-[#141226]/90 p-6 font-mono-tech text-xs uppercase tracking-wider text-indigo-200">
        Checking your session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (
    allowedRoles &&
    !user.is_superuser &&
    !allowedRoles.includes(user.role)
  ) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(localStorage.getItem("ticopass_access"))
  );

  useEffect(() => {
    const token = localStorage.getItem("ticopass_access");
    if (!token) {
      return;
    }

    api
      .get("/auth/me/")
      .then((res) => setUser(res.data))
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    function handleAuthExpired() {
      setUser(null);
    }

    window.addEventListener("ticopass:auth-expired", handleAuthExpired);
    return () =>
      window.removeEventListener("ticopass:auth-expired", handleAuthExpired);
  }, []);

  function handleLogout() {
    localStorage.removeItem("ticopass_access");
    localStorage.removeItem("ticopass_refresh");
    setUser(null);
  }

  const isOrganizer =
    Boolean(user) &&
    (user.is_superuser ||
      user.role === "ORGANIZER" ||
      user.role === "ADMIN");
  const isAttendee = Boolean(user) && user.role === "ATTENDEE";
  const isGateStaff =
    Boolean(user) &&
    (user.is_superuser ||
      user.role === "GATE_STAFF" ||
      user.role === "ORGANIZER" ||
      user.role === "ADMIN");

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#f8f8f7] text-slate-900">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-xl">
          <nav className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <Link to="/" aria-label="TikoPass Home">
              <TikoPassLogo />
            </Link>
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 text-xs sm:flex-nowrap sm:gap-6 sm:text-sm">
              <Link to="/" className="font-semibold text-slate-700 transition-colors hover:text-rose-700">
                Events
              </Link>
              {user && (
                <>
                  {isOrganizer && (
                    <Link to="/organizer/events" className="font-semibold text-slate-700 transition-colors hover:text-rose-700">
                      Organizer dashboard
                    </Link>
                  )}
                  {isAttendee && (
                    <Link to="/dashboard" className="font-semibold text-slate-700 transition-colors hover:text-rose-700">
                      Attendee dashboard
                    </Link>
                  )}
                  {isGateStaff && (
                    <Link to="/check-in" className="font-semibold text-slate-700 transition-colors hover:text-rose-700">
                      Gate Check-In
                    </Link>
                  )}
                </>
              )}
              {user ? (
                <>
                  <span className="hidden text-xs font-semibold text-slate-500 sm:inline">
                    @{user.username}
                  </span>
                  <button
                    onClick={handleLogout}
                    className="rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-700 hover:bg-rose-50 hover:text-rose-700 sm:px-4 sm:py-2 sm:text-sm"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="rounded-full bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-800 sm:px-5 sm:py-2 sm:text-sm"
                >
                  Sign in
                </Link>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <Routes>
            <Route path="/" element={<EventsPage />} />
            <Route path="/events/:slug" element={<EventDetailPage user={user} />} />
            <Route
              path="/organizer"
              element={
                <ProtectedRoute
                  user={user}
                  loading={authLoading}
                  allowedRoles={EVENT_CREATION_ROLES}
                >
                  <Navigate to="/organizer/events" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events"
              element={
                <ProtectedRoute
                  user={user}
                  loading={authLoading}
                  allowedRoles={EVENT_CREATION_ROLES}
                >
                  <OrganizerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/new"
              element={
                <ProtectedRoute
                  user={user}
                  loading={authLoading}
                  allowedRoles={EVENT_CREATION_ROLES}
                >
                  <EventCreatePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute
                  user={user}
                  loading={authLoading}
                  allowedRoles={["ATTENDEE"]}
                >
                  <MyTicketsPage user={user} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-tickets"
              element={
                <ProtectedRoute user={user} loading={authLoading}>
                  <Navigate to="/dashboard" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/check-in"
              element={
                <ProtectedRoute
                  user={user}
                  loading={authLoading}
                  allowedRoles={CHECK_IN_ROLES}
                >
                  <CheckInPage user={user} />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<LoginPage onLoginSuccess={setUser} />} />
          </Routes>
        </main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span className="font-semibold text-slate-700">TikoPass</span>
            <span>Discover events. Make memories.</span>
          </div>
        </footer>
        <SupportChatWidget />
      </div>
    </BrowserRouter>
  );
}
