import { useCallback, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Snowfall } from "./components/Snowfall";
import { Navbar } from "./components/Navbar";
import { Footer } from "./components/Footer";
import { FloatingTelegram } from "./components/FloatingTelegram";
import { TrackOrderModal } from "./components/TrackOrderModal";
import { ToastContainer, type ToastItem } from "./components/ToastContainer";
import { StorefrontPage } from "./pages/StorefrontPage";
import { GameTopupPage } from "./pages/GameTopupPage";
import { en } from "./i18n/en";
import { km } from "./i18n/km";

export default function App() {
  const [christmas, setChristmas] = useState(() => {
    const december = new Date().getMonth() === 11;
    try {
      const saved = localStorage.getItem("miku.christmas");
      return saved === null ? december : saved === "on";
    } catch {
      return december;
    }
  });

  function changeChristmas(enabled: boolean) {
    setChristmas(enabled);
    try {
      localStorage.setItem("miku.christmas", enabled ? "on" : "off");
    } catch {
      // Private browsers can still change the theme for this session.
    }
  }

  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackInitialQuery, setTrackInitialQuery] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, variant: ToastItem["variant"] = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  const handleOpenTrackOrder = useCallback((orderId = "") => {
    setTrackInitialQuery(orderId);
    setTrackOpen(true);
  }, []);

  const handleLanguageSwitched = useCallback(
    (nextLang: "en" | "km") => {
      notify(nextLang === "km" ? km.toastLangSwitched : en.toastLangSwitched, "info");
    },
    [notify]
  );

  const isTopupPage = location.pathname.startsWith("/topup/");

  return (
    <div data-christmas={christmas} className="store-shell flex min-h-screen flex-col text-slate-100">
      {christmas && <Snowfall />}
      <Navbar
        christmas={christmas}
        onToggleChristmas={() => changeChristmas(!christmas)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenTrackOrder={() => handleOpenTrackOrder("")}
        onLanguageSwitched={handleLanguageSwitched}
      />

      <div className="flex-1">
        <Routes>
          <Route
            path="/"
            element={
              <StorefrontPage
                christmas={christmas}
                onCloseChristmas={() => changeChristmas(false)}
                searchQuery={searchQuery}
                onClearSearch={() => setSearchQuery("")}
              />
            }
          />
          <Route
            path="/topup/:slug"
            element={
              <GameTopupPage
                onOpenTrackOrder={handleOpenTrackOrder}
                onNotify={notify}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      <Footer />

      <FloatingTelegram hasStickyBar={isTopupPage} />

      {trackOpen && (
        <TrackOrderModal
          key={`track-${trackInitialQuery}-${trackOpen}`}
          open={trackOpen}
          initialQuery={trackInitialQuery}
          onClose={() => setTrackOpen(false)}
          onNotify={notify}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
