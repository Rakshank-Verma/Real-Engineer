import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Analytics } from "@vercel/analytics/react"
import "./styles/global.css";
import "./styles/tokens.css";
import "./styles/learn.css";
import "./styles/learn-v2.css";
import "./styles/learn-net.css";
import "./styles/learn-os.css";

// Chapter progress is no longer tracked; drop what older versions saved.
try {
  window.localStorage.removeItem("real-engineer-progress");
} catch {
  // Storage may be unavailable (private mode); nothing to clean up.
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <SpeedInsights />
      <Analytics />
    </BrowserRouter>
  </React.StrictMode>
);
