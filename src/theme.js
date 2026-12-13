// Light / dark appearance. One small pencil button on every screen opens a box to choose.
// Buttons carry the class "themebtn"; clicks are handled in one place here.
const mk = (tag, props = {}, kids = []) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v); }
  [].concat(kids).forEach((c) => c && e.append(c));
  return e;
};
const cur = () => document.documentElement.getAttribute("data-theme") || "dark";
const setTheme = (t) => {
  document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("theme2", t); } catch (e) {}
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", t === "dark" ? "#000000" : "#2b0b57");
};

export function themeButton(style = "") {
  return mk("button", { class: "sm themebtn", type: "button", "aria-label": "Switch between dark and light mode", title: "Dark / light mode", text: "⚙︎",
    style: "font-size:calc(17px*var(--ts,1));padding:5px 10px;line-height:1;flex:none;" + style });
}

function closeBox() { const b = document.getElementById("themebox"); if (b) b.remove(); document.removeEventListener("pointerdown", outside, true); }
function outside(e) { const b = document.getElementById("themebox"); if (b && !b.contains(e.target) && !e.target.closest(".themebtn")) closeBox(); }

const SIZES = [["Small", 0.9], ["Default", 1], ["Large", 1.12], ["Extra large", 1.25]];
const getScale = () => { const v = parseFloat(document.documentElement.style.getPropertyValue("--ts")); return v >= 0.85 && v <= 1.3 ? v : 1; };
const setScale = (v) => { document.documentElement.style.setProperty("--ts", String(v)); try { localStorage.setItem("textScale2", String(v)); } catch (e) {} };
const isBold = () => document.documentElement.getAttribute("data-bold") === "1";
const setBold = (b) => { if (b) document.documentElement.setAttribute("data-bold", "1"); else document.documentElement.removeAttribute("data-bold"); try { localStorage.setItem("textBold2", b ? "1" : "0"); } catch (e) {} };

const rowStyle = (on) => "display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;font:inherit;border:0;border-radius:10px;padding:11px 10px;cursor:pointer;color:var(--fg);background:" + (on ? "var(--card);font-weight:600" : "transparent");
const head = (t) => mk("div", { text: t, style: "font-size:calc(12px*var(--ts,1));color:var(--sub);padding:4px 10px 6px" });

function openBox(btn) {
  if (document.getElementById("themebox")) { closeBox(); return; }
  const r = btn.getBoundingClientRect();
  const box = mk("div", { id: "themebox", role: "dialog", "aria-label": "Settings",
    style: "position:fixed;z-index:500;top:" + (r.bottom + 8) + "px;right:" + Math.max(8, innerWidth - r.right) + "px;max-width:calc(100vw - 16px);max-height:calc(100vh - " + (r.bottom + 20) + "px);overflow:auto;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:8px;min-width:230px" });
  let view = "main";
  const draw = () => {
    if (view === "main") {
      box.replaceChildren(
        head("Settings"),
        mk("button", { type: "button", style: rowStyle(false), onclick: (e) => { e.stopPropagation(); view = "look"; draw(); } },
          [mk("span", { text: "🎨  Appearance" }), mk("span", { text: (cur() === "dark" ? "Dark" : "Light") + "  ›", style: "color:var(--sub)" })]),
        mk("button", { type: "button", style: rowStyle(false), onclick: (e) => { e.stopPropagation(); view = "text"; draw(); } },
          [mk("span", { text: "Aa  Edit Text" }), mk("span", { text: "›", style: "color:var(--sub)" })]));
    } else if (view === "look") {
      box.replaceChildren(
        mk("button", { type: "button", text: "‹ Back", style: "background:none;border:0;color:var(--red);font:inherit;cursor:pointer;padding:6px 10px", onclick: (e) => { e.stopPropagation(); view = "main"; draw(); } }),
        head("Appearance"),
        ...[["light", "☀️  Light"], ["dark", "🌙  Dark"]].map(([k, t]) => mk("button", {
          type: "button", text: t + (cur() === k ? "   ✓" : ""), style: rowStyle(cur() === k),
          onclick: (e) => { e.stopPropagation(); setTheme(k); draw(); } })));
    } else {
      const sc = getScale();
      box.replaceChildren(
        mk("button", { type: "button", text: "‹ Back", style: "background:none;border:0;color:var(--red);font:inherit;cursor:pointer;padding:6px 10px", onclick: (e) => { e.stopPropagation(); view = "main"; draw(); } }),
        head("Text size"),
        mk("div", { style: "display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:0 4px 6px" },
          SIZES.map(([name, v], n) => mk("button", { type: "button", "aria-label": name, title: name,
            style: "font:inherit;border:0;border-radius:10px;padding:8px 0;cursor:pointer;color:" + (Math.abs(sc - v) < 0.01 ? "#fff" : "var(--fg)") + ";background:" + (Math.abs(sc - v) < 0.01 ? "var(--red)" : "var(--card)"),
            onclick: (e) => { e.stopPropagation(); setScale(v); draw(); } },
            [mk("span", { text: "A", style: "font-size:" + (13 + n * 3) + "px;font-weight:700" })]))),
        mk("div", { text: (SIZES.find(([, v]) => Math.abs(sc - v) < 0.01) || SIZES[1])[0], style: "font-size:calc(12px*var(--ts,1));color:var(--sub);text-align:center;padding-bottom:6px" }),
        mk("div", { style: "height:1px;background:var(--line);margin:4px 4px 6px" }),
        mk("button", { type: "button", style: rowStyle(false), role: "switch", "aria-checked": String(isBold()), onclick: (e) => { e.stopPropagation(); setBold(!isBold()); draw(); } },
          [mk("span", { text: "Bold letters", style: "font-weight:700" }),
           mk("span", { style: "width:44px;height:26px;border-radius:13px;position:relative;flex:none;background:" + (isBold() ? "var(--red)" : "var(--line)") },
             [mk("span", { style: "position:absolute;top:2px;left:" + (isBold() ? "20px" : "2px") + ";width:22px;height:22px;border-radius:50%;background:#fff;transition:left .15s" })])]),
        mk("button", { type: "button", text: "Reset text", style: "display:block;margin:6px auto 2px;background:none;border:0;color:var(--sub);font:inherit;cursor:pointer;padding:8px", onclick: (e) => { e.stopPropagation(); setScale(1); setBold(false); draw(); } }));
    }
  };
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
