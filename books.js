// Saving and loading the shared library bookshelf (Supabase: a "books" table, no files).
import { db, isConfigured } from "./supabase.js";
export { isConfigured };

// Newest first
export async function listBooks(limit = 1000) {
  const { data, error } = await (await db()).from("books").select("id, created_at, title, author, rating, review")
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

// title: required. author, review: "" for none. rating: 1–5, or null for none (a rating or a review is needed)
export async function addBook({ title, author, rating, review }) {
  const { data, error } = await (await db()).from("books")
    .insert({ title, author: author || null, rating: rating || null, review: review || null }).select().single();
  if (error) throw error;
  return data;
}

export const stars = n => n ? "★".repeat(n) + "☆".repeat(5 - n) : "";
export const fmtDay = iso => new Date(iso).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
