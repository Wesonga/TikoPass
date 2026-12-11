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
import TikoPassLogo from "./components/TikoPassLogo";
import CheckInPage from "./pages/CheckInPage";
import EventDetailPage from "./pages/EventDetailPage";
import EventsPage from "./pages/EventsPage";
import LoginPage from "./pages/LoginPage";
import MyTicketsPage from "./pages/MyTicketsPage";

const CHECK_IN_ROLES = ["GATE_STAFF", "ORGANIZER", "ADMIN"];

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

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#f8f8f7] text-slate-900">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <Link to="/" aria-label="TikoPass Home">
              <TikoPassLogo />
            </Link>
            <div className="flex items-center gap-3 text-sm sm:gap-6">
              <Link to="/" className="font-semibold text-slate-700 transition hover:text-rose-700">
                Events
              </Link>
              {user && (
                <>
                  <Link to="/my-tickets" className="font-semibold text-slate-700 transition hover:text-rose-700">
                    My Tickets
                  </Link>
                  {(user.role === "GATE_STAFF" ||
                    user.role === "ORGANIZER" ||
                    user.role === "ADMIN" ||
                    user.is_superuser) && (
                    <Link to="/check-in" className="font-semibold text-slate-700 transition hover:text-rose-700">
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
                    className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-rose-700 hover:text-rose-700"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="rounded-full bg-rose-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-rose-800"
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
              path="/my-tickets"
              element={
                <ProtectedRoute user={user} loading={authLoading}>
                  <MyTicketsPage user={user} />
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
      </div>
    </BrowserRouter>
  );
}
