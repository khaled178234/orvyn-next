import { db } from "@/db";
import { accounts, records } from "@/db/schema";
import { and, or, eq, gt, lt, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import type { Entry } from "../../model";
const fail = (error: string) => Response.json({ error }, { status: 400 });
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("طلب غير صالح");
  const token = (await cookies()).get("orvyn")?.value || "";
  const [user] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.token, token));
  if (!user) return fail("سجّل الدخول أولاً");
  const uid = user.id,
    now = Date.now(),
    { action, id, target = "", text = "", peer = "", type } = await req.json();
  if (
    typeof text !== "string" ||
    typeof target !== "string" ||
    typeof peer !== "string"
  )
    return fail("بيانات غير صالحة");
  const active = and(eq(records.kind, "room"), gt(records.time, now - 30000));
  if (action === "list") {
    const rooms = await db
      .select({ r: records.data })
      .from(records)
      .where(
        and(
          active,
          or(
            eq(records.uid, uid),
            eq(records.target, uid),
            eq(records.target, ""),
          ),
        ),
      );
    return Response.json(rooms.map((x) => x.r));
  }
  if (action === "start") {
    if (target) {
      const [dest] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, target));
      const [blocked] = await db
        .select()
        .from(records)
        .where(eq(records.id, `${target}:block:${uid}`));
      if (!dest || blocked || dest.profile.closed)
        return fail("الحساب غير متاح للمكالمة");
    }
    await db
      .delete(records)
      .where(
        and(
          inArray(records.kind, ["room", "rtc"]),
          lt(records.time, now - 1800000),
        ),
      );
    await db
      .delete(records)
      .where(and(eq(records.kind, "room"), eq(records.uid, uid)));
    const row: Entry = {
      id: randomUUID(),
      kind: "room",
      uid,
      target,
      time: now,
      text: text.slice(0, 70),
      video: type !== "audio",
    };
    await db.insert(records).values({ ...row, data: row });
    return Response.json(row);
  }
  if (typeof id !== "string") return fail("الغرفة غير موجودة");
  const [room] = await db
    .select()
    .from(records)
    .where(and(active, eq(records.id, id)));
  if (!room || (room.target && uid !== room.uid && uid !== room.target))
    return fail("انتهت الجلسة");
  const owner = room.uid === uid;
  const events = and(eq(records.kind, "rtc"), eq(records.target, id));
  if (action === "end" && (owner || room.target)) {
    await db.delete(records).where(or(events, eq(records.id, id)));
    return Response.json({ ok: true });
  }
  if (action === "poll") {
    if (owner)
      await db.update(records).set({ time: now }).where(eq(records.id, id));
    const data = await db
      .select({ r: records.data })
      .from(records)
      .where(and(events, gt(records.time, now - 1800000)));
    return Response.json(
      data
        .map((x) => x.r)
        .filter((r) => r.group === uid || r.group === "" || r.uid === uid)
        .sort((a, b) => a.time - b.time),
    );
  }
  if (
    !["join", "leave", "offer", "answer", "chat"].includes(type) ||
    text.length > 40000
  )
    return fail("طلب غير صالح");
  if ((type === "offer" && !owner) || (type === "answer" && owner))
    return fail("طلب غير صالح");
  const row: Entry = {
    kind: "rtc",
    id: randomUUID(),
    uid,
    target: id,
    time: now,
    text: type === "chat" ? text.slice(0, 400) : text,
    group: type === "chat" ? "" : owner ? peer : room.uid,
    media: type,
  };
  await db.insert(records).values({ ...row, data: row });
  return Response.json({ ok: true });
}
