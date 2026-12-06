// Saving and loading the shared memory wall (Supabase: a "memories" table + a "memories" storage bucket).
// Each memory has the side shown on the wall (path) and, optionally, its other side (back).
import { db, fileUrl, isConfigured, today } from "./supabase.js";
export { isConfigured };
const BUCKET = "memories";

export const memoryUrl = path => fileUrl(BUCKET, path);

// Newest first
export async function listMemories(limit = 1000) {
  const supabase = await db();
  let { data, error } = await supabase.from("memories").select("id, created_at, note, path, back")
    .order("created_at", { ascending: false }).limit(limit);
  if (error) {   // the "back" column hasn't been added yet (see SUPABASE-SETUP.md)
    ({ data, error } = await supabase.from("memories").select("id, created_at, note, path")
      .order("created_at", { ascending: false }).limit(limit));
  }
  if (error) throw error;
  return data;
}

async function upload(supabase, blob) {
  const path = `${today()}/${crypto.randomUUID()}.jpg`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  return path;
}

// shown: JPEG of the side that faces out on the wall. other: JPEG of the other side, or null. note: optional words
export async function addMemory(shown, other, note) {
  const supabase = await db();
  const path = await upload(supabase, shown);
  const back = other ? await upload(supabase, other) : null;
  const row = { path, note: note || null };
  if (back) row.back = back;   // only send "back" when there is one, so the wall works even before that column exists
  let { data, error } = await supabase.from("memories").insert(row).select().single();
  if (error && back) {
    console.warn("Couldn't save the other side. Add the \"back\" column (see SUPABASE-SETUP.md).", error);
    ({ data, error } = await supabase.from("memories").insert({ path, note: note || null }).select().single());
  }
  if (error) throw error;
  return data;
}
