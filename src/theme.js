// Light / dark appearance. One small pencil button on every screen opens a box to choose.
// Buttons carry the class "themebtn"; clicks are handled in one place here.
const mk = (tag, props = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v); }
  [].concat(kids).forEach((c) => c && e.append(c));
  return e;
};
const cur = () => document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const setTheme = (t) => {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("theme", t); } catch (e) {}
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", t === "dark" ? "#000000" : "#2b0b57");
};

export function themeButton(style = "") {
  return mk("button", { class: "sm themebtn", type: "button", "aria-label": "Switch between dark and light mode", title: "Dark / light mode", text: "✎",
    style: "font-size:15px;padding:6px 10px;line-height:1;flex:none;" + style });
}

function closeBox() { const b = document.getElementById("themebox"); if (b) b.remove(); document.removeEventListener("pointerdown", outside, true); }
function outside(e) { const b = document.getElementById("themebox"); if (b && !b.contains(e.target) && !e.target.closest(".themebtn")) closeBox(); }

function openBox(btn) {
  if (document.getElementById("themebox")) { closeBox(); return; }
  const r = btn.getBoundingClientRect();
  const box = mk("div", { id: "themebox", role: "dialog", "aria-label": "Appearance",
    style: "position:fixed;z-index:500;top:" + (r.bottom + 8) + "px;right:" + Math.max(8, innerWidth - r.right) + "px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:8px;min-width:170px" });
  const draw = () => box.replaceChildren(
    mk("div", { text: "Appearance", style: "font-size:12px;color:var(--sub);padding:4px 10px 6px" }),
    ...[["light", "☀️  Light"], ["dark", "🌙  Dark"]].map(([k, t]) => mk("button", {
      type: "button", text: t + (cur() === k ? "   ✓" : ""),
      style: "display:block;width:100%;text-align:left;font:inherit;border:0;border-radius:10px;padding:11px 10px;cursor:pointer;color:var(--fg);background:" + (cur() === k ? "var(--card);font-weight:600" : "transparent"),
      onclick: (e) => { e.stopPropagation(); setTheme(k); draw(); } })));
  draw();
  document.body.append(box);
  setTimeout(() => document.addEventListener("pointerdown", outside, true), 0);
}

// Put the button in the top bar of every full-screen page (the ".top" bars). Blank right-hand slots are replaced;
// slots with an action (Save, Done...) get the button just to their left.
function decorate(root) {
  if (!root.querySelectorAll) return;
  const bars = root.matches && root.matches(".top") ? [root, ...root.querySelectorAll(".top")] : [...root.querySelectorAll(".top")];
  bars.forEach((top) => {
    if (top.dataset.th) return;
    top.dataset.th = "1";
    const last = top.lastElementChild;
    if (!last || !last.classList.contains("r")) return;
    if (last.textContent.trim() === "") top.replaceChild(themeButton(), last);
    else { const w = mk("div", { style: "display:flex;gap:10px;align-items:center;justify-self:end" }); top.append(w); w.append(themeButton(), last); }
  });
}

export function initTheme() {
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".themebtn"); if (b) { e.preventDefault(); openBox(b); } });
  decorate(document.body);
  new MutationObserver((muts) => { for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1) decorate(n); }); })
    .observe(document.body, { childList: true, subtree: true });
}
