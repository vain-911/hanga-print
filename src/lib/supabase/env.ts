/** Supabase is "on" when the project URL and publishable key are configured. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
export const supabaseAuthEnabled = () => !!(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
export const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || "private-files";
