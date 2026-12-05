// Saving and loading the shared closet outfits (Supabase: an "outfits" table + an "outfits" storage bucket).
import { db, fileUrl, isConfigured, prepareUpload, today } from "./supabase.js";
export { isConfigured };
const BUCKET = "outfits";

export const outfitUrl = path => fileUrl(BUCKET, path);

// Newest first
export async function listOutfits(limit = 1000) {
  const { data, error } = await (await db()).from("outfits").select("id, created_at, note, path")
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

// note: optional memory to go with the outfit ("" for none)
export async function addOutfit(file, note) {
  const supabase = await db();
  const blob = await prepareUpload(file);
  const path = `${today()}/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("outfits").insert({ path, note: note || null }).select().single();
  if (error) throw error;
  return data;
}
