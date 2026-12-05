// Saving and loading the shared studio doodles (Supabase: a "doodles" table + a "doodles" storage bucket).
import { db, fileUrl, isConfigured, today } from "./supabase.js";
export { isConfigured };
const BUCKET = "doodles";

export const doodleUrl = path => fileUrl(BUCKET, path);

// Newest first
export async function listDoodles(limit = 60) {
  const { data, error } = await (await db()).from("doodles").select("id, created_at, title, path")
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

// blob: a PNG of the drawing. title: optional name ("" for none)
export async function addDoodle(blob, title) {
  const supabase = await db();
  const path = `${today()}/${crypto.randomUUID()}.png`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/png" });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("doodles").insert({ path, title: title || null }).select().single();
  if (error) throw error;
  return data;
}
