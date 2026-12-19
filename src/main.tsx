import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { registerSW } from "virtual:pwa-register";
import "./index.css";
import App from "./App.tsx";
import ErrorBoundary from "./components/ErrorBoundary";

// Compatibilidad con enlaces históricos tipo /#/blog, /#/portal/... o /#/dashboard
if (typeof window !== "undefined" && window.location.hash.startsWith("#/")) {
  const legacyPath = window.location.hash.slice(1);
  if (legacyPath) {
    window.history.replaceState(null, "", legacyPath);
  }
}

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Offline cache initialized cleanly
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for updates periodically when tab is open
      window.setInterval(() => {
        void registration.update();
      }, 60 * 60 * 1000);
    },
  });
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ErrorBoundary>
);
