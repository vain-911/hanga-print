import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { newId } from "./ids";
import { STORAGE_BUCKET } from "./supabase/env";

/**
 * Private file storage (artwork, print files, proofs, QC photos).
 * Production: Supabase Storage private bucket, accessed only with the secret key on the server.
 * Local development: files on disk under STORAGE_DIR. Files are never served publicly in either mode.
 */
const supabaseStorageEnabled = () => !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
export const storageMode = () => (supabaseStorageEnabled() ? `Supabase Storage (${STORAGE_BUCKET}, private)` : "Local disk (development)");

const root = () => path.resolve(process.env.STORAGE_DIR || "./storage");
function checkKey(key: string) {
  if (!/^[a-z0-9_\-/]+\.(png|jpg|jpeg|webp)$/i.test(key) || key.includes("..")) throw new Error("Invalid storage key");
  return key;
}
export function contentType(key: string) {
  const ext = key.split(".").pop()!.toLowerCase();
  return ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
}

async function admin() {
  const { createAdminClient } = await import("./supabase/server");
  return createAdminClient();
}

export async function putFile(folder: string, ext: string, data: Buffer) {
  const key = checkKey(`${folder}/${newId()}.${ext}`);
  if (supabaseStorageEnabled()) {
    const { error } = await (await admin()).storage.from(STORAGE_BUCKET).upload(key, data, { contentType: contentType(key), upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return key;
  }
  const p = path.join(root(), key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, data);
  return key;
}

export async function getFile(key: string): Promise<Buffer> {
  checkKey(key);
  if (supabaseStorageEnabled()) {
    const { data, error } = await (await admin()).storage.from(STORAGE_BUCKET).download(key);
    if (error || !data) throw new Error("Not found");
    return Buffer.from(await data.arrayBuffer());
  }
  return fs.readFile(path.join(root(), key));
}

/** Validates an uploaded image by magic bytes; returns its extension or null. */
export function sniffImage(buf: Buffer): "png" | "jpg" | "webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}
export async function fileFromForm(f: FormDataEntryValue | null, maxBytes: number) {
  // An untouched optional <input type="file"> submits an empty, nameless File: treat it as "no file".
  if (!f || typeof f === "string" || f.size === 0) return null;
  if (f.size > maxBytes) throw new Error(`File too large (max ${Math.round(maxBytes / 1e6)} MB)`);
  const buf = Buffer.from(await f.arrayBuffer());
  const ext = sniffImage(buf);
  if (!ext) throw new Error("Only PNG, JPG or WEBP images are allowed");
  return { buf, ext };
}
