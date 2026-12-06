// Saving and loading the shared sunset photos (Supabase: a "sunsets" table + a "sunsets" storage bucket).
import { db, fileUrl, isConfigured, today } from "./supabase.js";
export { isConfigured };
const BUCKET = "sunsets";

export const photoUrl = path => fileUrl(BUCKET, path);

// Midnight at the start of today, in the visitor's own time zone
export function startOfToday() {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d;
}

// Sunsets newest first. since: only those uploaded after this Date
export async function listSunsets({ since, limit = 500 } = {}) {
  let q = (await db()).from("sunsets").select("id, created_at, place, path")
    .order("created_at", { ascending: false }).limit(limit);
  if (since) q = q.gte("created_at", since.toISOString());
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

// The uncropped photo, kept next to the framed one so visitors can re-frame it later
// (sunsets uploaded before this existed don't have one).
export const fullPhotoUrl = path => photoUrl(path.replace(/\.jpg$/, ".full.jpg"));

// framed: JPEG Blob cut to the window's shape (what everyone sees); full: the whole photo (optional)
// Returns the new row plus fullSaved (whether the whole photo was stored).
export async function addSunset(framed, full, place) {
  const supabase = await db();
  const path = `${today()}/${crypto.randomUUID()}.jpg`;
  let fullSaved = false;
  if (full) {
    const f = await supabase.storage.from(BUCKET).upload(path.replace(/\.jpg$/, ".full.jpg"), full, { contentType: "image/jpeg" });
    if (f.error) console.warn("Couldn't keep the whole photo:", f.error); else fullSaved = true;
  }
  const up = await supabase.storage.from(BUCKET).upload(path, framed, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("sunsets").insert({ path, place }).select().single();
  if (error) throw error;
  return { ...data, fullSaved };
}

// ---- Each visitor's own window, saved in their browser (nobody else sees these changes)
// added: archive sunsets they put in the window (newest pick first); removed: ones they took off;
// frames: their own move/zoom per sunset id { cx, cy, z, src: "full" | "framed" }
const MINE = "library-window";
export function loadMyWindow() {
  try {
    const s = JSON.parse(localStorage.getItem(MINE));
    if (s) return { added: s.added || [], removed: s.removed || [], frames: s.frames || {} };
  } catch {}
  return { added: [], removed: [], frames: {} };
}
export function saveMyWindow(s) {
  try { localStorage.setItem(MINE, JSON.stringify({ ...s, removed: s.removed.slice(-500), added: s.added.slice(0, 200) })); } catch {}
}
export function addToMyWindow(id) {
  const s = loadMyWindow();
  s.removed = s.removed.filter(x => x !== id);
  s.added = [id, ...s.added.filter(x => x !== id)];
  saveMyWindow(s);
}

export const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const fmtDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
