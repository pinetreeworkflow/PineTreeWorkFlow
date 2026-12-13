import { requireSession, inDemo } from "./auth.js";
import { setDemo } from "./backend.js";
import { initTheme } from "./theme.js";
import { registerSW } from "virtual:pwa-register";

initTheme();

registerSW({ immediate: true });

requireSession().then(async () => {
  const g = document.getElementById("gate");
  g.className = "empty";
  g.style.cssText = "padding:90px 24px";
  g.textContent = inDemo() ? "Building the demo…" : "Loading…";
  if (inDemo()) {
    await new Promise((r) => setTimeout(r, 30)); // let the message paint before the heavy work
    const { buildDemo } = await import("./demo.js");
    setDemo(buildDemo());
  }
  return import("./app.js");
});

window.addEventListener("unhandledrejection", (e) => {
  const g = document.getElementById("gate");
  if (g && !g.hidden && /^(Loading|Building)/.test(g.textContent)) g.textContent = "Something went wrong starting the app: " + String((e.reason && e.reason.message) || e.reason || "").slice(0, 160) + " — close this tab and open it again.";
});
