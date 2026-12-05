// Shared connection to the Supabase project that stores visitors' sunsets and doodles (see SUPABASE-SETUP.md).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
let client = null;   // one shared connection, even when several parts of a room ask for it at once

export function db() {
  if (!isConfigured) return Promise.reject(new Error("Uploads aren't connected yet (see SUPABASE-SETUP.md)."));
  client ??= import("https://esm.sh/@supabase/supabase-js@2")
    .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } }));
  return client;
}

// Public web address of an uploaded file
export const fileUrl = (bucket, path) =>
  `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;

// Today's date as YYYY-MM-DD (visitor's time zone), used to sort uploads into folders
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Shrink a photo (max 1920px) and re-save it as JPEG. This also drops hidden photo data such as GPS location.
export async function prepareUpload(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("Couldn't read that image. Try a JPG or PNG photo."); }
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * scale); c.height = Math.round(bitmap.height * scale);
  c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, "image/jpeg", 0.85));
}
