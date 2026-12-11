import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { contentType, getFile } from "@/lib/storage";

/** Admin-only download of any private file (print files, uploads, QC photos). */
export async function GET(req: Request) {
  if (!(await getAdminSession())) return new NextResponse("Unauthorized", { status: 401 });
  const url = new URL(req.url);
  const key = url.searchParams.get("key") || "";
  const name = url.searchParams.get("name");
  try {
    const buf = await getFile(key);
    const headers: Record<string, string> = { "Content-Type": contentType(key), "Cache-Control": "private, no-store" };
    if (name) headers["Content-Disposition"] = `attachment; filename="${name.replace(/[^\w.\-]/g, "_")}"`;
    return new NextResponse(new Uint8Array(buf), { headers });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
