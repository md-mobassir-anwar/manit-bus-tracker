import { useEffect, useState } from "react";
import LiveMapPage from "./pages/public/LiveMapPage";
import RoutesAndStopsPage from "./pages/public/RoutesAndStopsPage";
import BusTimingsPage from "./pages/public/BusTimingsPage";
import BottomNav, { type PublicPage } from "./components/BottomNav";

function pageFromPath(pathname: string): PublicPage {
  if (pathname === "/routes") return "routes";
  if (pathname === "/timings") return "timings";
  return "live";
}

function pathFromPage(page: PublicPage): string {
  if (page === "routes") return "/routes";
  if (page === "timings") return "/timings";
  return "/";
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PublicPage>(() =>
    pageFromPath(window.location.pathname),
  );

  useEffect(() => {
    const onPopState = () => setCurrentPage(pageFromPath(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigate(page: PublicPage) {
    if (page === currentPage) return;
    window.history.pushState(null, "", pathFromPage(page));
    setCurrentPage(page);
  }

  return (
    <div className="app-shell">
      <main className="app-main">
        {currentPage === "live" && <LiveMapPage />}
        {currentPage === "routes" && <RoutesAndStopsPage />}
        {currentPage === "timings" && <BusTimingsPage />}
      </main>
      <BottomNav currentPage={currentPage} onNavigate={navigate} />
    </div>
  );
}
