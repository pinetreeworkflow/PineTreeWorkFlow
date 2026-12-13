import { requireSession, inDemo } from "./auth.js";
import { setDemo } from "./backend.js";
import { registerSW } from "virtual:pwa-register";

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
