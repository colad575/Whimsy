// Saving and loading the shared memory wall (Supabase: a "memories" table + a "memories" storage bucket).
import { db, fileUrl, isConfigured, prepareUpload, today } from "./supabase.js";
export { isConfigured };
const BUCKET = "memories";

export const memoryUrl = path => fileUrl(BUCKET, path);

// Newest first
export async function listMemories(limit = 1000) {
  const { data, error } = await (await db()).from("memories").select("id, created_at, note, path")
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

// note: optional words to go with the memory ("" for none)
export async function addMemory(file, note) {
  const supabase = await db();
  const blob = await prepareUpload(file);
  const path = `${today()}/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("memories").insert({ path, note: note || null }).select().single();
  if (error) throw error;
  return data;
}
