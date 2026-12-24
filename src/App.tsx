import { useEffect, useState } from "react";
import LiveMapPage from "./pages/public/LiveMapPage";
import RoutesAndStopsPage from "./pages/public/RoutesAndStopsPage";
import BottomNav, { type PublicPage } from "./components/BottomNav";

function pageFromPath(pathname: string): PublicPage {
  return pathname === "/routes" ? "routes" : "live";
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
    const nextPath = page === "routes" ? "/routes" : "/";
    window.history.pushState(null, "", nextPath);
    setCurrentPage(page);
  }

  return (
    <div className="app-shell">
      <main className="app-main">
        {currentPage === "live" ? <LiveMapPage /> : <RoutesAndStopsPage />}
      </main>
      <BottomNav currentPage={currentPage} onNavigate={navigate} />
    </div>
  );
}
