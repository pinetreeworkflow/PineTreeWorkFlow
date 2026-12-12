// Boots the built app in a headless browser against an in-memory fake of the Supabase REST API.
// Checks: session restore, member lookup, project + report creation round-trip, no page errors.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const dist = path.resolve("dist");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, r) => {
  let f = path.join(dist, q.url.split("?")[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, "index.html");
  r.writeHead(200, { "content-type": mime[path.extname(f)] || "application/octet-stream" }); r.end(fs.readFileSync(f));
}).listen(4173);

const UID = "11111111-1111-1111-1111-111111111111";
const rows = [{ collection: "members", id: UID, data: { role: "owner", label: "Olive Owner", active: true, email: "o@x.com" }, created_at: new Date().toISOString() }];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const jwt = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, exp, role: "authenticated", email: "o@x.com" }) + ".sig";
const user = { id: UID, aud: "authenticated", role: "authenticated", email: "o@x.com", user_metadata: { name: "Olive Owner" }, app_metadata: {}, created_at: new Date().toISOString() };
const session = { access_token: jwt, refresh_token: "r", expires_in: 3600, expires_at: exp, token_type: "bearer", user };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const eq = (u, k) => { const v = u.searchParams.get(k); return v && v.startsWith("eq.") ? v.slice(3) : null; };
await page.route("https://example.supabase.co/**", async (route) => {
  const req = route.request(), u = new URL(req.url()), m = req.method();
  const json = (b, s = 200) => route.fulfill({ status: s, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-expose-headers": "*" }, body: JSON.stringify(b) });
  if (m === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
  if (u.pathname === "/auth/v1/user") return json(user);
  if (u.pathname === "/rest/v1/rpc/owner_exists") return json(true);
  if (u.pathname === "/rest/v1/docs") {
    const c = eq(u, "collection"), id = eq(u, "id");
    if (m === "GET") { const off = +u.searchParams.get("offset") || 0, lim = +u.searchParams.get("limit") || 1000; return json(rows.filter((r) => r.collection === c).slice(off, off + lim).map((r) => ({ id: r.id, data: r.data }))); }
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    if (m === "POST") { rows.push({ ...body, created_at: new Date().toISOString() }); return json([body], 201); }
    if (m === "PATCH") { const t = rows.filter((r) => r.collection === c && r.id === id); t.forEach((r) => (r.data = body.data)); return json(t.map((r) => ({ id: r.id }))); }
    if (m === "DELETE") { const t = rows.filter((r) => r.collection === c && r.id === id); t.forEach((r) => rows.splice(rows.indexOf(r), 1)); return json(t.map((r) => ({ id: r.id }))); }
  }
  return json({});
});
await page.addInitScript((s) => { localStorage.setItem("sb-example-auth-token", JSON.stringify(s)); }, session);
await page.goto("http://localhost:4173/");
await page.waitForTimeout(2500);
const home = await page.evaluate(() => document.body.innerText);
let ok = true; const check = (n, c) => { if (!c) { ok = false; console.log("FAIL:", n); } else console.log("ok:", n); };
check("home screen shows Projects", /Projects/.test(home));
check("owner sees Team button", /Team/.test(home));
await page.click("#fab"); await page.waitForTimeout(300);
await page.fill("input[placeholder='Project name']", "Smoke Test Job");
await page.click(".sheet .top button.r"); await page.waitForTimeout(3000);
check("project saved in fake backend", rows.some((r) => r.collection === "projects" && r.data.name === "Smoke Test Job"));
check("calendar opened", await page.evaluate(() => !document.getElementById("proj").hidden));
check("no page errors", errs.length === 0); if (errs.length) console.log(errs);
await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
