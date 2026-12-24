import { useEffect, useState } from "react";
import LiveMapPage from "./pages/public/LiveMapPage";
import RoutesAndStopsPage from "./pages/public/RoutesAndStopsPage";
import BusTimingsPage from "./pages/public/BusTimingsPage";
import DriverLoginPage from "./pages/driver/DriverLoginPage";
import DriverHomePage from "./pages/driver/DriverHomePage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminPage from "./pages/admin/AdminPage";
import BottomNav, { type PublicPage } from "./components/BottomNav";
import type { DemoAdminUser, DemoDriverUser } from "./types";
import { getDemoAdmin, getDemoDriver } from "./services/api";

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

export default function App() {
  const [driver, setDriver] = useState<DemoDriverUser | null>(() => getDemoDriver());
  const [admin, setAdmin] = useState<DemoAdminUser | null>(() => getDemoAdmin());
  const [route, setRoute] = useState<AppRoute>(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => {
      setDriver(getDemoDriver());
      setAdmin(getDemoAdmin());
      setRoute(routeFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Guard /driver and /admin demo routes
  useEffect(() => {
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
  }, [route, driver, admin]);

  function navigate(next: AppRoute) {
    if (next === route) return;
    window.history.pushState(null, "", pathFromRoute(next));
    setRoute(next);
  }

  const isStaffPage =
    route === "driver" ||
    route === "driver-login" ||
    route === "admin" ||
    route === "admin-login";

  return (
    <div className="app-shell">
      <main className="app-main">
        {route === "live" && <LiveMapPage />}
        {route === "routes" && <RoutesAndStopsPage />}
        {route === "timings" && <BusTimingsPage />}
        {route === "driver-login" && (
          <DriverLoginPage
            onLoginSuccess={(user) => {
              setDriver(user);
              navigate("driver");
            }}
            onBackToMap={() => navigate("live")}
          />
        )}
        {route === "driver" && driver && (
          <DriverHomePage
            driver={driver}
            onLoggedOut={() => {
              setDriver(null);
              navigate("driver-login");
            }}
          />
        )}
        {route === "admin-login" && (
          <AdminLoginPage
            onLoginSuccess={(user) => {
              setAdmin(user);
              navigate("admin");
            }}
            onBackToMap={() => navigate("live")}
          />
        )}
        {route === "admin" && admin && (
          <AdminPage
            admin={admin}
            onLoggedOut={() => {
              setAdmin(null);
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
