import { db, ensureDb } from "@/db";
import { mediaFiles, items, accounts } from "@/db/schema";
import { eq, and, gt, or } from "drizzle-orm";
import { current } from "../session";
import ffmpeg from "@ffmpeg-installer/ffmpeg";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, stat, appendFile, rm, rename } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
const root = process.cwd() + "/.media/",
  max = 250 * 1024 * 1024;
export const maxDuration = 300;
export async function POST(req: Request) {
  await ensureDb();
  const u = await current();
  if (!u) return new Response(null, { status: 401 });
  const h = req.headers,
    id = h.get("x-upload") || "",
    offset = Number(h.get("x-offset")),
    video = h.get("x-type") === "video";
  if (
    !/^[a-zA-Z0-9-]{8,60}$/.test(id) ||
    Number(h.get("content-length")) > 4194304
  )
    return new Response(null, { status: 400 });
  await mkdir(root, { recursive: true });
  const path = root + u.id + "-" + id + ".part",
    chunk = Buffer.from(await req.arrayBuffer());
  if (
    !chunk.length ||
    chunk.length > 4194304 ||
    offset + chunk.length > max ||
    offset !== (await stat(path).catch(() => ({ size: 0 }))).size
  )
    return new Response(null, { status: 413 });
  await appendFile(path, chunk);
  if (h.get("x-final") !== "1") return Response.json({ ok: true });
  const file = randomUUID() + (video ? ".mp4" : ".jpg"),
    tmp = root + "processing-" + file;
  try {
    await promisify(execFile)(
      ffmpeg.path,
      [
        "-loglevel",
        "error",
        "-nostdin",
        "-protocol_whitelist",
        "file",
        "-format_whitelist",
        video
          ? "mov,matroska,webm,avi,mpeg,mpegts,flv,asf,ogg"
          : "image2,jpeg_pipe,png_pipe,webp_pipe,gif,mjpeg,image2pipe",
        "-threads",
        "2",
        "-i",
        path,
        "-map",
        "0:V:0",
        "-map_metadata",
        "-1",
        "-vf",
        "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2,setsar=1",
        ...(video
          ? [
              "-map",
              "0:a:0?",
              "-c:v",
              "libx264",
              "-threads",
              "3",
              "-preset",
              "veryfast",
              "-crf",
              "23",
              "-pix_fmt",
              "yuv420p",
              "-c:a",
              "aac",
              "-movflags",
              "+faststart",
            ]
          : ["-frames:v", "1", "-q:v", "2"]),
        tmp,
      ],
      { timeout: 270000 },
    );
    await rename(tmp, root + file);
    await db
      .insert(mediaFiles)
      .values({ id: file, uid: u.id, created: Date.now() });
    return Response.json({ media: "/api/media?id=" + file });
  } catch {
    return new Response(null, { status: 422 });
  } finally {
    await rm(path, { force: true });
    await rm(tmp, { force: true });
  }
}
export async function GET(req: Request) {
  await ensureDb();
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[a-f0-9-]{36}\.(jpg|mp4)$/.test(id))
    return new Response(null, { status: 404 });
  const [record] = await db
    .select()
    .from(mediaFiles)
    .where(eq(mediaFiles.id, id));
  if (!record) return new Response(null, { status: 404 });
  const url = "/api/media?id=" + id;
  const published =
    (
      await db
        .select({ id: items.id })
        .from(items)
        .where(
          and(
            eq(items.media, url),
            or(
              eq(items.kind, "reel"),
              eq(items.kind, "post"),
              and(
                eq(items.kind, "story"),
                gt(items.time, Date.now() - 86400000),
              ),
            ),
          ),
        )
        .limit(1)
    )[0] ||
    (
      await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(eq(accounts.avatar, url))
        .limit(1)
    )[0];
  if (!published && (await current())?.id !== record.uid)
    return new Response(null, { status: 404 });
  const file = root + id,
    info = await stat(file).catch(() => null);
  if (!info) return new Response(null, { status: 404 });
  const r = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/),
    start = Number(r?.[1] || 0),
    end = Math.min(info.size - 1, Number(r?.[2] || info.size - 1));
  if (start > end) return new Response(null, { status: 416 });
  return new Response(
    Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream,
    {
      status: r ? 206 : 200,
      headers: {
        "Content-Type": id.endsWith(".jpg") ? "image/jpeg" : "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Length": String(end - start + 1),
        "Cache-Control": "private,no-cache",
        ...(r ? { "Content-Range": `bytes ${start}-${end}/${info.size}` } : {}),
      },
    },
  );
}
