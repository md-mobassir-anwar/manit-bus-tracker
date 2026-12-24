import { useCallback, useEffect, useState } from "react";
import LiveMapPage from "./pages/public/LiveMapPage";
import RoutesAndStopsPage from "./pages/public/RoutesAndStopsPage";
import BusTimingsPage from "./pages/public/BusTimingsPage";
import DriverLoginPage from "./pages/driver/DriverLoginPage";
import DriverHomePage from "./pages/driver/DriverHomePage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminPage from "./pages/admin/AdminPage";
import BottomNav, { type PublicPage } from "./components/BottomNav";
import type { AuthUser } from "./types";
import { AuthError, getAuthUser } from "./services/api";

type AppRoute = PublicPage | "driver" | "driver-login" | "admin" | "admin-login";

function routeFromPath(pathname: string): AppRoute {
  if (pathname === "/routes") return "routes";
  if (pathname === "/timings") return "timings";
  if (pathname === "/driver") return "driver";
  if (pathname === "/driver/login") return "driver-login";
  if (pathname === "/admin") return "admin";
  if (pathname === "/admin/login") return "admin-login";
  return "live";
}

function pathFromRoute(route: AppRoute): string {
  if (route === "routes") return "/routes";
  if (route === "timings") return "/timings";
  if (route === "driver") return "/driver";
  if (route === "driver-login") return "/driver/login";
  if (route === "admin") return "/admin";
  if (route === "admin-login") return "/admin/login";
  return "/";
}

function replacedMessage(expectedRole: "admin" | "driver"): string {
  const other = expectedRole === "admin" ? "a driver" : "an admin";
  return `Your ${expectedRole} session ended or was replaced (for example, by signing in as ${other} in another tab). Please sign in again.`;
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [route, setRoute] = useState<AppRoute>(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    let cancelled = false;
    getAuthUser()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(routeFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const driver = user?.role === "driver" ? user : null;
  const admin = user?.role === "admin" ? user : null;

  // Re-check session cookie when returning to an open /admin or /driver tab
  useEffect(() => {
    if (!authChecked || (route !== "admin" && route !== "driver")) return;

    const verifyTabSession = async () => {
      const current = await getAuthUser();
      const expectedRole = route === "admin" ? "admin" : "driver";
      if (!current || current.role !== expectedRole) {
        setUser(current);
        setSessionNotice(replacedMessage(expectedRole));
      }
    };

    const onFocus = () => {
      void verifyTabSession();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void verifyTabSession();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [authChecked, route]);

  // Guard /driver and /admin routes once auth cookie check finishes
  useEffect(() => {
    if (!authChecked) return;
    if (route === "driver" && !driver) {
      window.history.replaceState(null, "", "/driver/login");
      setRoute("driver-login");
    } else if (route === "driver-login" && driver) {
      window.history.replaceState(null, "", "/driver");
      setRoute("driver");
    } else if (route === "admin" && !admin) {
      window.history.replaceState(null, "", "/admin/login");
      setRoute("admin-login");
    } else if (route === "admin-login" && admin) {
      window.history.replaceState(null, "", "/admin");
      setRoute("admin");
    }
  }, [authChecked, route, driver, admin]);

  function navigate(next: AppRoute) {
    if (next === route) return;
    window.history.pushState(null, "", pathFromRoute(next));
    setRoute(next);
  }

  const handleAuthError = useCallback((expectedRole: "admin" | "driver", err: unknown): boolean => {
    if (err instanceof AuthError) {
      setUser(null);
      setSessionNotice(replacedMessage(expectedRole));
      const loginRoute = expectedRole === "admin" ? "admin-login" : "driver-login";
      window.history.replaceState(null, "", pathFromRoute(loginRoute));
      setRoute(loginRoute);
      return true;
    }
    return false;
  }, []);

  const isStaffPage =
    route === "driver" ||
    route === "driver-login" ||
    route === "admin" ||
    route === "admin-login";

  return (
    <div className="app-shell">
      <main className="app-main">
        {route === "live" && <LiveMapPage onNavigate={navigate} />}
        {route === "routes" && <RoutesAndStopsPage />}
        {route === "timings" && <BusTimingsPage />}

        {isStaffPage && !authChecked && (
          <div className="driver-page">
            <p className="routes-status">Checking session…</p>
          </div>
        )}

        {authChecked && route === "driver-login" && (
          <DriverLoginPage
            notice={sessionNotice}
            onLoginSuccess={(u) => {
              setSessionNotice(null);
              setUser(u);
              navigate("driver");
            }}
            onBackToMap={() => {
              setSessionNotice(null);
              navigate("live");
            }}
          />
        )}
        {authChecked && route === "driver" && driver && (
          <DriverHomePage
            driver={driver}
            onAuthError={(err) => handleAuthError("driver", err)}
            onLoggedOut={() => {
              setSessionNotice(null);
              setUser(null);
              navigate("driver-login");
            }}
          />
        )}
        {authChecked && route === "admin-login" && (
          <AdminLoginPage
            notice={sessionNotice}
            onLoginSuccess={(u) => {
              setSessionNotice(null);
              setUser(u);
              navigate("admin");
            }}
            onBackToMap={() => {
              setSessionNotice(null);
              navigate("live");
            }}
          />
        )}
        {authChecked && route === "admin" && admin && (
          <AdminPage
            admin={admin}
            onAuthError={(err) => handleAuthError("admin", err)}
            onLoggedOut={() => {
              setSessionNotice(null);
              setUser(null);
              navigate("admin-login");
            }}
          />
        )}
      </main>
      {!isStaffPage && (
        <BottomNav currentPage={route as PublicPage} onNavigate={navigate} />
      )}
    </div>
  );
}
