import { requireSession } from "./auth.js";
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true });

requireSession().then(() => {
  const g = document.getElementById("gate");
  g.className = "empty";
  g.style.cssText = "padding:90px 24px";
  g.textContent = "Loading…";
  return import("./app.js");
});
