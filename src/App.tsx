import { useEffect, useState } from "react";
import LiveMapPage from "./pages/public/LiveMapPage";
import RoutesAndStopsPage from "./pages/public/RoutesAndStopsPage";
import BusTimingsPage from "./pages/public/BusTimingsPage";
import DriverLoginPage from "./pages/driver/DriverLoginPage";
import DriverHomePage from "./pages/driver/DriverHomePage";
import BottomNav, { type PublicPage } from "./components/BottomNav";
import type { DemoDriverUser } from "./types";
import { getDemoDriver } from "./services/api";

type AppRoute = PublicPage | "driver" | "driver-login";

function routeFromPath(pathname: string): AppRoute {
  if (pathname === "/routes") return "routes";
  if (pathname === "/timings") return "timings";
  if (pathname === "/driver") return "driver";
  if (pathname === "/driver/login") return "driver-login";
  return "live";
}

function pathFromRoute(route: AppRoute): string {
  if (route === "routes") return "/routes";
  if (route === "timings") return "/timings";
  if (route === "driver") return "/driver";
  if (route === "driver-login") return "/driver/login";
  return "/";
}

export default function App() {
  const [driver, setDriver] = useState<DemoDriverUser | null>(() => getDemoDriver());
  const [route, setRoute] = useState<AppRoute>(() => routeFromPath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => {
      setDriver(getDemoDriver());
      setRoute(routeFromPath(window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Guard /driver and /driver/login
  useEffect(() => {
    if (route === "driver" && !driver) {
      window.history.replaceState(null, "", "/driver/login");
      setRoute("driver-login");
    } else if (route === "driver-login" && driver) {
      window.history.replaceState(null, "", "/driver");
      setRoute("driver");
    }
  }, [route, driver]);

  function navigate(next: AppRoute) {
    if (next === route) return;
    window.history.pushState(null, "", pathFromRoute(next));
    setRoute(next);
  }

  const isDriverPage = route === "driver" || route === "driver-login";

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
      </main>
      {!isDriverPage && (
        <BottomNav currentPage={route as PublicPage} onNavigate={navigate} />
      )}
    </div>
  );
}
