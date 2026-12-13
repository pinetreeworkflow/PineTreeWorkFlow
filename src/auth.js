// Sign-in, account creation, password reset. Renders into #gate before the app starts.
import { sb, configured, sendPasswordReset } from "./backend.js";
import { themeButton } from "./theme.js";

const store = { get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

// Remember a personal invite code from the link, even if the person has to confirm their email first.
(function keepInvite() {
  const m = (location.hash + "&" + location.search).match(/invite=([A-Za-z0-9-]+)/);
  if (m) store.set("inviteCode", m[1]);
})();

function h(tag, props = {}, kids = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "text") e.textContent = v;
    else if (k === "cls") e.className = v;
    else if (k.startsWith("on")) e[k] = v;
    else e.setAttribute(k, v);
  }
  [].concat(kids).forEach((c) => c && e.append(c));
  return e;
}

const gate = () => document.getElementById("gate");

function card(title, nodes) {
  const g = gate();
  g.hidden = false;
  g.className = "";
  g.style.cssText = "padding:60px 24px 30px;max-width:380px;margin:0 auto";
  g.replaceChildren(
    themeButton("position:fixed;top:calc(14px + env(safe-area-inset-top,0px));right:14px"),
    h("img", { src: "/icon.svg", alt: "", width: "84", height: "84", style: "display:block;margin:0 auto 14px;border-radius:19px" }),
    h("h1", { text: "PineTree Workflow", style: "text-align:center;margin:0 0 4px;font-size:calc(30px*var(--ts,1))" }),
    h("div", { text: title, style: "text-align:center;color:var(--sub);margin-bottom:22px" }),
    ...nodes
  );
}

function field(label, type, extra = {}) {
  const i = h("input", { type, placeholder: label, autocomplete: extra.autocomplete || "off", style: "margin-top:10px", ...extra });
  return i;
}
const msg = () => h("div", { style: "min-height:20px;margin-top:12px;text-align:center;font-size:calc(14px*var(--ts,1));color:var(--sub)" });
const link = (t, fn) => h("button", { text: t, onclick: fn, style: "background:none;border:0;color:var(--red);font:inherit;font-size:calc(15px*var(--ts,1));cursor:pointer;padding:10px" });

function signIn(note) {
  const em = field("Email", "email", { autocomplete: "username", value: store.get("lastEmail") });
  const pw = field("Password", "password", { autocomplete: "current-password" });
  const m = msg(); if (note) m.textContent = note;
  const go = async () => {
    m.style.color = "var(--sub)"; m.textContent = "Signing in…";
    const { error } = await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
    if (error) { m.style.color = "#ff3b30"; m.textContent = /confirm/i.test(error.message) ? "Please confirm your email first. Check your inbox." : "That email or password isn’t right."; return; }
    store.set("lastEmail", em.value.trim());
  };
  pw.onkeydown = (e) => { if (e.key === "Enter") go(); };
  card("Sign in", [em, pw, h("button", { cls: "btn", text: "Sign in", onclick: go }), m,
    h("div", { style: "display:flex;justify-content:space-between;margin-top:6px" }, [link("Create account", () => signUp()), link("Forgot password?", () => forgot())]),
    h("div", { style: "text-align:center;margin-top:18px;padding-top:16px;border-top:1px solid var(--line, rgba(128,128,128,.25))" }, [
      h("button", { cls: "btn alt", text: "Run Demo", onclick: startDemo }),
      h("div", { text: "Look around with sample data. No account needed.", style: "color:var(--sub);font-size:calc(13px*var(--ts,1));margin-top:8px" })])]);
}

function startDemo() {
  try { sessionStorage.setItem("demoMode", "1"); } catch (e) {}
  const g = gate();
  g.replaceChildren(h("div", { text: "Building the demo…", style: "text-align:center;color:var(--sub);padding:90px 0" }));
  location.reload();
}
const inDemo = () => { try { return sessionStorage.getItem("demoMode") === "1"; } catch (e) { return false; } };
export { inDemo };

function signUp() {
  const inv = store.get("inviteCode");
  const nm = field("Your full name", "text", { autocomplete: "name" });
  const em = field("Email", "email", { autocomplete: "username" });
  const pw = field("Password (at least 8 characters)", "password", { autocomplete: "new-password" });
  const m = msg();
  const go = async () => {
    if (!nm.value.trim() || !em.value.trim()) { m.style.color = "#ff3b30"; m.textContent = "Enter your name and email."; return; }
    if (pw.value.length < 8) { m.style.color = "#ff3b30"; m.textContent = "Use a password with at least 8 characters."; return; }
    m.style.color = "var(--sub)"; m.textContent = "Creating your account…";
    const { data, error } = await sb.auth.signUp({ email: em.value.trim(), password: pw.value, options: { data: { name: nm.value.trim() }, emailRedirectTo: location.origin + "/" } });
    if (error) { m.style.color = "#ff3b30"; m.textContent = error.message; return; }
    store.set("lastEmail", em.value.trim());
    if (!data.session) { m.style.color = "var(--fg)"; m.textContent = "Check your email and tap the confirmation link, then sign in."; }
  };
  card("Create your account", [
    inv ? h("div", { text: "You have a personal invite. It will be applied after you sign in.", style: "background:var(--card);border-radius:10px;padding:10px 12px;font-size:calc(14px*var(--ts,1));color:var(--sub)" }) : null,
    nm, em, pw, h("button", { cls: "btn", text: "Create account", onclick: go }), m, h("div", { style: "text-align:center" }, [link("I already have an account", () => signIn())])]);
}

function forgot() {
  const em = field("Email", "email", { autocomplete: "username", value: store.get("lastEmail") });
  const m = msg();
  const go = async () => {
    if (!em.value.trim()) return;
    await sendPasswordReset(em.value.trim());
    m.style.color = "var(--fg)"; m.textContent = "If that email has an account, a reset link is on its way.";
  };
  card("Reset your password", [em, h("button", { cls: "btn", text: "Send reset link", onclick: go }), m, h("div", { style: "text-align:center" }, [link("Back to sign in", () => signIn())])]);
}

function newPassword() {
  const pw = field("New password (at least 8 characters)", "password", { autocomplete: "new-password" });
  const m = msg();
  const go = async () => {
    if (pw.value.length < 8) { m.style.color = "#ff3b30"; m.textContent = "Use at least 8 characters."; return; }
    const { error } = await sb.auth.updateUser({ password: pw.value });
    if (error) { m.style.color = "#ff3b30"; m.textContent = error.message; return; }
    history.replaceState(null, "", location.pathname + location.search);
    location.reload();
  };
  card("Choose a new password", [pw, h("button", { cls: "btn", text: "Save password", onclick: go }), m]);
}

function notConfigured() {
  card("Setup needed", [h("div", { style: "color:var(--sub);line-height:1.5", text: "This copy of the app isn’t connected to a database yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see the README), then rebuild." }),
    h("button", { cls: "btn alt", text: "Run Demo", onclick: startDemo, style: "margin-top:18px" })]);
}

// Resolves once there is a signed-in session.
export function requireSession() {
  return new Promise(async (resolve) => {
    if (inDemo()) { resolve({ demo: true }); return; }
    if (!configured) { notConfigured(); return; }
    const recovery = /type=recovery/.test(location.hash);
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === "PASSWORD_RECOVERY") newPassword();
      else if (ev === "SIGNED_IN" && session && !recovery && !window.__booted) { window.__booted = true; resolve(session); }
    });
    const { data } = await sb.auth.getSession();
    if (recovery) { newPassword(); return; }
    if (data.session) { window.__booted = true; resolve(data.session); return; }
    if (store.get("inviteCode") && !store.get("lastEmail")) signUp(); else signIn();
  });
}
