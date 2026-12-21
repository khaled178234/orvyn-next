import { db } from "@/db";
import { cookies } from "next/headers";
import { accounts, files } from "@/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
export async function POST(req: Request) {
  const token = (await cookies()).get("orvyn")?.value || "";
  if (
    !(
      await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.token, token))
    ).length
  )
    return new Response(null, { status: 401 });
  const mime = req.headers.get("content-type") || "";
  if (
    !/^image\/(png|jpeg|webp|gif)$|^video\/(mp4|webm|quicktime)$/.test(mime) ||
    Number(req.headers.get("content-length")) > 16000000
  )
    return new Response(null, { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > 16000000) return new Response(null, { status: 413 });
  const id = randomUUID();
  await db.insert(files).values({ id, mime, body: bytes.toString("base64") });
  return Response.json("/api/media?id=" + id);
}
export async function GET(req: Request) {
  const [f] = await db
    .select()
    .from(files)
    .where(eq(files.id, new URL(req.url).searchParams.get("id") || ""));
  if (!f) return new Response(null, { status: 404 });
  const bytes = Buffer.from(f.body, "base64");
  const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
  const start = Number(range?.[1] || 0),
    end = Math.min(bytes.length - 1, Number(range?.[2] || bytes.length - 1));
  return new Response(bytes.subarray(start, end + 1), {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": f.mime,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private,max-age=86400",
      "Accept-Ranges": "bytes",
      ...(range
        ? { "Content-Range": `bytes ${start}-${end}/${bytes.length}` }
        : {}),
    },
  });
}
