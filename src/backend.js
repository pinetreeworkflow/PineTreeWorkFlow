// Backend adapter: gives the app the same small API it was built against
// (collection().onSnapshot/add, doc().set/delete, assets.upload, user.me) on top of Supabase.
import { createClient } from "@supabase/supabase-js";

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured = !!(URL && KEY);
export const sb = configured
  ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

const PAGE = 1000;
const states = new Map(); // collection name -> { map, listeners, channel, loaded }

function emit(st) {
  if (st.timer) return;
  st.timer = setTimeout(() => {
    st.timer = null;
    const docs = [...st.map.entries()].map(([id, data]) => ({ id, exists: true, data: () => ({ ...data }) }));
    const snap = { docs, size: docs.length, metadata: { fromCache: false } };
    st.listeners.forEach((l) => { try { l.cb(snap); } catch (e) { console.error(e); } });
  }, 40);
}

async function loadAll(name, st) {
  const map = new Map();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from("docs").select("id,data")
      .eq("collection", name).order("created_at", { ascending: true }).order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    data.forEach((r) => map.set(r.id, r.data));
    if (data.length < PAGE) break;
  }
  st.map = map; st.loaded = true; emit(st);
}

function getState(name) {
  let st = states.get(name);
  if (st) return st;
  st = { name, map: new Map(), listeners: new Set(), channel: null, loaded: false, timer: null, subscribedOnce: false };
  states.set(name, st);
  st.start = async () => {
    try { await loadAll(name, st); } catch (e) { st.listeners.forEach((l) => l.err && l.err(e)); }
    if (st.channel) return;
    st.channel = sb.channel("docs-" + name)
      .on("postgres_changes", { event: "*", schema: "public", table: "docs", filter: "collection=eq." + name }, (p) => {
        if (p.eventType === "DELETE") st.map.delete(p.old.id);
        else st.map.set(p.new.id, p.new.data);
        emit(st);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") { if (st.subscribedOnce) loadAll(name, st).catch(() => {}); st.subscribedOnce = true; }
      });
  };
  return st;
}

// Phones drop websockets when the app is in the background. Refresh when it comes back.
export function refreshAll() {
  return Promise.all([...states.values()].map((st) => loadAll(st.name, st).catch(() => {})));
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshAll(); });
  window.addEventListener("online", () => refreshAll());
}

function collection(name) {
  return {
    onSnapshot(cb, err) {
      const st = getState(name), l = { cb, err };
      st.listeners.add(l);
      if (st.loaded) emit(st); else if (!st.started) { st.started = true; st.start(); }
      return () => st.listeners.delete(l);
    },
    async add(obj) {
      const id = crypto.randomUUID();
      const { error } = await sb.from("docs").insert({ collection: name, id, data: obj });
      if (error) throw error;
      const st = getState(name); st.map.set(id, obj); emit(st);
      return { id };
    },
    doc(id) { return docRef(name, id); },
  };
}

function docRef(name, id) {
  return {
    id,
    async set(obj) {
      // update first (so admins can edit other people's rows), insert if it doesn't exist yet
      const up = await sb.from("docs").update({ data: obj }).eq("collection", name).eq("id", id).select("id");
      if (up.error) throw up.error;
      if (!up.data.length) {
        const ins = await sb.from("docs").insert({ collection: name, id, data: obj });
        if (ins.error) throw ins.error;
      }
      const st = getState(name); st.map.set(id, obj); emit(st);
    },
    async delete() {
      const { data, error } = await sb.from("docs").delete().eq("collection", name).eq("id", id).select("id");
      if (error) throw error;
      const st = getState(name);
      if (!data.length && st.map.has(id)) throw new Error("You don't have permission to delete this.");
      st.map.delete(id); emit(st);
    },
  };
}

const db = { collection };

const user = {
  async me() {
    const { data } = await sb.auth.getUser();
    const u = data.user;
    const nm = (u.user_metadata && u.user_metadata.name) || (u.email || "").split("@")[0];
    return { id: u.id, name: nm, email: u.email };
  },
  async isOwner() { return false; }, // roles come from the members table, enforced by the database
  async profiles() { return {}; },
  async search() { return []; },
};

const assets = {
  async upload(blob) {
    const { data: s } = await sb.auth.getUser();
    const ext = (blob.type || "image/jpeg").split("/")[1].replace("jpeg", "jpg").replace(/[^a-z0-9]/g, "") || "jpg";
    const path = s.user.id + "/" + crypto.randomUUID() + "." + ext;
    const { error } = await sb.storage.from("photos").upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000" });
    if (error) throw error;
    const url = sb.storage.from("photos").getPublicUrl(path).data.publicUrl;
    return { id: path, url, sizeBytes: blob.size, contentType: blob.type };
  },
};

// Demo mode swaps in a fake in-memory backend (see demo.js). Nothing is sent to Supabase.
let demoApi = null;
export const setDemo = (api) => { demoApi = api; };
export const isDemo = () => !!demoApi;

export const claude = {
  async use(name) {
    if (demoApi) return demoApi.use(name);
    return ({ db, user, assets }[name]) || null; // downloads and sample are not available yet
  },
};

export async function claimInvite(code) {
  const { data, error } = await sb.rpc("claim_invite", { code });
  if (error) return { ok: false, error: error.message };
  return data;
}
export async function claimFirstOwner(name) {
  const { data, error } = await sb.rpc("claim_first_owner", { display_name: name });
  if (error) return { ok: false, error: error.message };
  return data;
}
export async function ownerExists() {
  const { data } = await sb.rpc("owner_exists");
  return !!data;
}
export async function signOut() {
  if (demoApi) { try { sessionStorage.removeItem("demoMode"); sessionStorage.removeItem("demoView"); } catch (e) {} location.reload(); return; }
  await sb.auth.signOut(); location.reload();
}
export async function sendPasswordReset(email) {
  if (demoApi) return { error: null };
  return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/" });
}
