import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { registerServiceWorker } from "./lib/install.js";
import { startAutoUpdate } from "./lib/update.js";

registerServiceWorker();
startAutoUpdate();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
