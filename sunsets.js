// Saving and loading the shared sunset photos (Supabase: a "sunsets" table + a "sunsets" storage bucket).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const BUCKET = "sunsets";
let client = null;

async function db() {
  if (!isConfigured) throw new Error("Sunset uploads aren't connected yet (see SUPABASE-SETUP.md).");
  if (!client) {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}

export const photoUrl = path =>
  `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;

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

// Shrink the photo (max 1920px) and re-save it as JPEG. This also drops hidden photo data such as GPS location.
async function prepare(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("Couldn't read that image. Try a JPG or PNG photo."); }
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * scale); c.height = Math.round(bitmap.height * scale);
  c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, "image/jpeg", 0.85));
}

export async function addSunset(file, place) {
  const supabase = await db();
  const blob = await prepare(file);
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const path = `${day}/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("sunsets").insert({ path, place }).select().single();
  if (error) throw error;
  return data;
}

export const fmtTime = iso => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const fmtDate = iso => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
