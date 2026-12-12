import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { LITE_MODE } from "./lib/perf";
import { initNativeApp } from "./lib/native";
import App from "./App";
import "./index.css";
import "./styles/polish.css";

initNativeApp();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {/* Lite mode (phones / low-power devices): framer-motion keeps fades but
        skips movement, which removes most of the jank. */}
    <MotionConfig reducedMotion={LITE_MODE ? "always" : "user"}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </MotionConfig>
  </React.StrictMode>
);
