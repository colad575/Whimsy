// Saving and loading the shared sunset photos (Supabase: a "sunsets" table + a "sunsets" storage bucket).
import { db, fileUrl, isConfigured, prepareUpload, today } from "./supabase.js";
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

export async function addSunset(file, place) {
  const supabase = await db();
  const blob = await prepareUpload(file);
  const path = `${today()}/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("sunsets").insert({ path, place }).select().single();
  if (error) throw error;
  return data;
}

export const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const fmtDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
