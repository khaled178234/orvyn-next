import { db } from "@/db";
import { accounts, records } from "@/db/schema";
import { and, eq, or, notInArray, desc, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { randomUUID, scryptSync, timingSafeEqual } from "crypto";
import { initial, people, seeds, Entry } from "../../model";
const safe = (x: unknown, n = 2000) =>
  typeof x === "string" ? x.trim().slice(0, n) : "";
const media = (v: unknown) =>
  typeof v === "string" && /^\/api\/media\?id=[a-f0-9-]{36}$/.test(v) ? v : "";
const fail = (error: string) => Response.json({ error }, { status: 400 });
/* Added: phone OTP store (dev code shown when no SMS provider configured) */
const otps = new Map<string, { code: string; exp: number; tries: number }>();
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail("طلب غير صالح");
  const b = await req.json(),
    jar = await cookies(),
    now = Date.now();
  let [user] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.token, jar.get("orvyn")?.value || ""));
  function session(token: string) {
    jar.set("orvyn", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 31536000,
    });
  }
  if (b.action === "logout") {
    if (user)
      await db
        .update(accounts)
        .set({ token: randomUUID() })
        .where(eq(accounts.id, user.id));
    jar.delete("orvyn");
    return Response.json({ ok: true });
  }
  const email = safe(b.email, 160).toLowerCase(),
    pw = safe(b.password, 128);
  if (b.action === "login") {
    const [found] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.email, email));
    if (
      !found?.password ||
      !timingSafeEqual(
        scryptSync(pw, found.id, 64),
        Buffer.from(found.password, "hex"),
      )
    )
      return fail("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    user = found;
    session(user.token);
  }
  /* Added: guest read-only — no account is created, writes are refused */
  if (b.action === "guest") {
    const all = await db.select().from(records).orderBy(desc(records.time)).limit(300);
    return Response.json({ guest: true, me: initial, people, entries: all.map((r) => r.data) });
  }
  if (b.action === "providers") {
    return Response.json({ email: true, guest: true,
      google: !!process.env.GOOGLE_CLIENT_ID, apple: !!process.env.APPLE_CLIENT_ID,
      phone: true, phone_dev: !process.env.TWILIO_ACCOUNT_SID });
  }
  if (b.action === "phone-request") {
    const phone = safe(b.phone, 20);
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) return fail("أدخل رقم هاتف دولي صالح مثل +9665xxxxxxxx");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    otps.set(phone, { code, exp: Date.now() + 5 * 60 * 1000, tries: 0 });
    return Response.json({ ok: true, ...(process.env.TWILIO_ACCOUNT_SID ? {} : { dev_code: code }) });
  }
  if (b.action === "phone-verify") {
    const phone = safe(b.phone, 20), rec = otps.get(phone);
    if (!rec || rec.exp < Date.now()) return fail("انتهت صلاحية الرمز، اطلب رمزاً جديداً");
    if (++rec.tries > 5) { otps.delete(phone); return fail("محاولات كثيرة، اطلب رمزاً جديداً"); }
    if (safe(b.code, 10) !== rec.code) return fail("رمز التحقق غير صحيح");
    otps.delete(phone);
    const mail = phone.replace("+", "") + "@phone.orvyn.local";
    const [found] = await db.select().from(accounts).where(eq(accounts.email, mail));
    if (found) { session(found.token); user = found; }
    else {
      const id = randomUUID(), token = randomUUID();
      [user] = await db.insert(accounts).values({ id, token, email: mail,
        profile: { ...initial, id, name: "مستخدم Orvyn", handle: "user_" + id.slice(0, 6) } }).returning();
      session(token);
    }
  }
  if ((b.action === "google" || b.action === "apple") && !process.env[b.action.toUpperCase() + "_CLIENT_ID"])
    return fail(b.action === "google" ? "تسجيل Google يحتاج مفاتيح Google Cloud في إعدادات الخادم"
                                      : "تسجيل Apple يحتاج حساب Apple Developer ومفاتيحه في إعدادات الخادم");
  if (!user) {
    const id = randomUUID(),
      token = randomUUID();
    [user] = await db
      .insert(accounts)
      .values({
        id,
        token,
        profile: { ...initial, id, handle: "ahmad_" + id.slice(0, 5) },
      })
      .returning();
    session(token);
  }
  const uid = user.id,
    where = eq(accounts.id, uid),
    profile = user.profile;
  if (b.action === "erase") {
    if (
      user.password &&
      !timingSafeEqual(
        scryptSync(pw, uid, 64),
        Buffer.from(user.password, "hex"),
      )
    )
      return fail("كلمة المرور غير صحيحة");
    await db.transaction(async (tx) => {
      await tx
        .delete(records)
        .where(or(eq(records.uid, uid), eq(records.target, uid)));
      await tx.delete(accounts).where(where);
    });
    jar.delete("orvyn");
    return Response.json({ ok: true });
  }
  if (b.action === "register") {
    if (
      user.email ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      pw.length < 8 ||
      !safe(b.name)
    )
      return fail("أدخل الاسم وبريدًا صالحًا وكلمة مرور من ٨ أحرف على الأقل");
    profile.name = safe(b.name, 40);
    profile.handle = "user_" + uid.slice(0, 6);
    try {
      await db
        .update(accounts)
        .set({
          profile,
          email,
          password: scryptSync(pw, uid, 64).toString("hex"),
        })
        .where(where);
      user.email = email;
    } catch {
      return fail("هذا البريد مستخدم بالفعل");
    }
  }
  if (b.action === "profile") {
    if (
      b.weights &&
      Array.isArray(b.weights) &&
      b.weights.length === 6 &&
      b.weights.every(
        (n: unknown) => typeof n === "number" && n >= 0 && n <= 100,
      )
    ) {
      profile.weights = b.weights;
      profile.mode = safe(b.mode, 25);
    }
    if (safe(b.name, 40)) {
      profile.name = safe(b.name, 40);
      profile.bio = safe(b.bio, 200);
      profile.city = safe(b.city, 35);
      profile.country = safe(b.country, 35);
      profile.pic = media(b.pic) || profile.pic;
      profile.closed = !!b.closed;
    }
    await db.update(accounts).set({ profile }).where(where);
  }
  const target = safe(b.target, 100),
    kind = safe(b.kind, 20),
    text = safe(b.text);
  if (b.action === "delete")
    await db
      .delete(records)
      .where(and(eq(records.uid, uid), eq(records.id, target)));
  if (b.action === "edit") {
    const [r] = await db
      .select()
      .from(records)
      .where(
        and(
          eq(records.uid, uid),
          eq(records.id, target),
          eq(records.kind, "post"),
        ),
      );
    if (r && text)
      await db
        .update(records)
        .set({ data: { ...r.data, text } })
        .where(eq(records.id, target));
  }
  if (b.action === "add") {
    const toggle = [
      "save",
      "like",
      "follow",
      "join",
      "hide",
      "repost",
      "vote",
      "read",
      "block",
      "report",
    ].includes(kind);
    if (
      !toggle &&
      !["post", "story", "group", "comment", "message"].includes(kind)
    )
      return fail("عملية غير صالحة");
    const id = toggle ? `${uid}:${kind}:${target}` : randomUUID();
    const row: Entry = { id, uid, kind, target, time: now, text };
    if (["post", "group", "story"].includes(kind)) {
      row.media = media(b.media);
      row.video = !!b.video;
      row.group = safe(b.group, 60);
      row.topic =
        Number.isInteger(b.topic) && b.topic >= 0 && b.topic < 6 ? b.topic : 0;
      if (Array.isArray(b.poll))
        row.poll = b.poll
          .map((x: unknown) => safe(x, 80))
          .filter(Boolean)
          .slice(0, 4);
    }
    if (!toggle && !text && !row.media) return fail("أضف محتوى أولاً");
    if (kind === "message") {
      const [dest] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.id, target));
      const [blocked] = await db
        .select()
        .from(records)
        .where(eq(records.id, `${target}:block:${uid}`));
      if (blocked || dest?.profile.closed)
        return fail("هذا الحساب لا يستقبل رسائل");
    }
    if (toggle && b.remove) await db.delete(records).where(eq(records.id, id));
    else
      await db
        .insert(records)
        .values({ ...row, data: row })
        .onConflictDoUpdate({
          target: records.id,
          set: { data: row, time: now },
        });
  }
  const rows = await db
    .select({ e: records.data })
    .from(records)
    .where(
      and(
        notInArray(records.kind, ["rtc", "room"]),
        or(
          notInArray(records.kind, [
            "message",
            "save",
            "hide",
            "block",
            "read",
            "report",
          ]),
          eq(records.uid, uid),
          and(eq(records.kind, "message"), eq(records.target, uid)),
        ),
      ),
    )
    .orderBy(desc(records.time));
  const entries = rows
    .map((x) => x.e)
    .filter((e) => e.kind !== "story" || now - e.time < 86400000);
  const ids = Array.from(
    new Set([
      ...entries.map((e) => e.uid),
      ...entries
        .filter((e) => ["message", "follow"].includes(e.kind))
        .map((e) => e.target),
      uid,
    ]),
  );
  const users = await db
    .select({ p: accounts.profile })
    .from(accounts)
    .where(inArray(accounts.id, ids));
  const members = await db
    .select({ p: accounts.profile })
    .from(accounts)
    .where(notInArray(accounts.id, ids));
  const publicProfile = ({ p }: { p: typeof profile }) =>
    p.id === uid
      ? p
      : {
          ...p,
          weights: initial.weights,
          mode: initial.mode,
          closed: undefined,
        };
  return Response.json({
    me: profile,
    registered: !!user.email,
    users: [
      ...people,
      ...users.map(publicProfile),
      ...members.filter((x) => x.p.name !== initial.name).map(publicProfile),
    ],
    entries: [...entries, ...seeds(now)],
  });
}
