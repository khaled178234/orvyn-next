import { rm } from "node:fs/promises";
import { db, ensureDb } from "@/db";
import { accounts, items, sessions, mediaFiles, devices, codes } from "@/db/schema";
import { and, eq, gt, or, notInArray, ne, lt, desc } from "drizzle-orm";
import { cookies } from "next/headers";
import { randomUUID, scrypt, timingSafeEqual, randomInt } from "node:crypto";
import { promisify } from "node:util";
import { defaults, demo, samples } from "../../data";
import { current } from "../session";
import { mail } from "../mail";
const key = promisify(scrypt),
  day = 86400000;
const fail = (error = "invalid") => Response.json({ error }, { status: 400 });
const hits = new Map<string, number[]>();
function throttle(key: string, max = 8, windowMs = 300000) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}
function weakPw(pw: string) {
  return (
    pw.length < 8 ||
    pw.length > 200 ||
    !/[A-Za-z]/.test(pw) ||
    !/\d/.test(pw) ||
    /^(.)\1*$/.test(pw)
  );
}

export async function GET() {
  await ensureDb();
  const u = await current(),
    id = u?.id || "";
  const users = await db
    .select({
      name: accounts.name,
      id: accounts.id,
      avatar: accounts.avatar,
      bio: accounts.bio,
    })
    .from(accounts);
  const list = await db
    .select()
    .from(items)
    .where(
      and(
        or(
          notInArray(items.kind, ["save", "dm", "signal"]),
          eq(items.uid, id),
          and(
            or(eq(items.kind, "dm"), eq(items.kind, "signal")),
            eq(items.target, id),
          ),
        ),
        or(ne(items.kind, "live"), gt(items.time, Date.now() - 40000)),
        or(ne(items.kind, "say"), gt(items.time, Date.now() - 3600000)),
        or(ne(items.kind, "story"), gt(items.time, Date.now() - day)),
        or(ne(items.kind, "signal"), gt(items.time, Date.now() - 60000)),
      ),
    )
    .orderBy(desc(items.time));
  const dev = await db.select().from(devices).where(eq(devices.uid, id));
  return Response.json(
    {
      users,
      list,
      id,
      prefs: u?.prefs || defaults,
      email: u?.email || "",
      verified: !!u?.verified,
      twoFactor: !!u?.twoFactor,
      provider: u?.provider || "email",
      devices: dev.map((d) => ({ id: d.id, agent: d.agent, current: d.current })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  await ensureDb();
  let verifyHint: { id: string; code: string } | null = null;
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return fail();
  const b = await req.json(),
    jar = await cookies(),
    kind = String(b.kind),
    name = String(b.name || "")
      .trim()
      .slice(0, 40),
    email = String(b.email || "")
      .trim()
      .toLowerCase(),
    pw = String(b.password || ""),
    target = String(b.target || "").slice(0, 100),
    body = String(b.body || "")
      .trim()
      .slice(0, kind === "signal" ? 64000 : 5000),
    media = /^\/api\/media\?id=[\da-f-]{36}\.(jpg|mp4)$/.test(b.media)
      ? String(b.media)
      : "";
  const ok = () => Response.json({ ok: true });
  if (kind === "register" || kind === "login") {
    if (throttle("a:" + email + ":" + req.headers.get("x-forwarded-for")))
      return fail("محاولات كثيرة، حاول بعد قليل");
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      email.length > 254 ||
      weakPw(pw) ||
      pw.length > 200
    )
      return fail();
    let uid = randomUUID().toString();
    if (kind === "register") {
      if (!name) return fail();
      const hash = ((await key(pw, uid, 64)) as Buffer).toString("hex");
      const [created] = await db
        .insert(accounts)
        .values({
          id: uid,
          email,
          name,
          hash,
          bio: "",
          avatar:
            "/a" + [3, 15, 52, 59, 33][Math.floor(Math.random() * 5)] + ".jpg",
          prefs: defaults,
          verified: 0,
          provider: "email",
        })
        .onConflictDoNothing()
        .returning();
      if (!created) return fail("exists");
      const vcode = String(randomInt(100000, 1000000));
      await db
        .insert(codes)
        .values({
          phone: "v:" + uid,
          code: vcode,
          expires: Date.now() + 600000,
          tries: 0,
          extra: "verify",
        })
        .onConflictDoUpdate({
          target: codes.phone,
          set: { code: vcode, expires: Date.now() + 600000, tries: 0 },
        });
      if (
        !(await mail(
          email,
          "Orvyn — تأكيد البريد الإلكتروني",
          `رمز تأكيد حسابك: ${vcode} (صالح 10 دقائق)`,
        ))
      )
        verifyHint = { id: uid, code: vcode };
    } else {
      const [u] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.email, email));
      if (
        !u ||
        !timingSafeEqual(
          (await key(pw, u.id, 64)) as Buffer,
          Buffer.from(u.hash, "hex"),
        )
      )
        return fail("wrong");
      uid = u.id;
    }
    const [acct] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.id, uid));
    const id = randomUUID();
    const agent = (req.headers.get("user-agent") || "").slice(0, 180);
    if (agent)
      await db
        .insert(devices)
        .values({ id, uid, agent, current: Date.now() })
        .onConflictDoUpdate({ target: devices.id, set: { current: Date.now() } });
    await db
      .insert(sessions)
      .values({ id, uid, expires: Date.now() + 30 * day });
    jar.set("orvyn", id, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.headers.get("x-forwarded-proto") === "https",
      maxAge: 2592000,
      path: "/",
    });
    if (verifyHint)
      return Response.json({ ok: true, verify: verifyHint.code });
    if (kind === "login" && acct?.twoFactor) {
      const tf = String(randomInt(100000, 1000000));
      await db
        .insert(codes)
        .values({
          phone: "t:" + uid,
          code: tf,
          expires: Date.now() + 600000,
          tries: 0,
          extra: "2fa",
        })
        .onConflictDoUpdate({
          target: codes.phone,
          set: { code: tf, expires: Date.now() + 600000, tries: 0 },
        });
      if (
        await mail(
          email,
          "Orvyn — رمز التحقق بخطوتين",
          `رمز الدخول: ${tf} (صالح 10 دقائق)`,
        )
      )
        return Response.json({ ok: true, twoFactor: true });
      return Response.json({ ok: true, twoFactor: tf });
    }
    return ok();
  }
  const user = await current();
  if (!user) return fail("login");
  const uid = user.id;
  if (
    media &&
    !(
      await db
        .select()
        .from(mediaFiles)
        .where(
          and(eq(mediaFiles.id, media.split("=")[1]), eq(mediaFiles.uid, uid)),
        )
    )[0]
  )
    return fail();
  if (kind === "password") {
    const next = String(b.next || "");
    if (next.length < 8 || next.length > 200) return fail();
    if (
      !timingSafeEqual(
        (await key(pw, uid, 64)) as Buffer,
        Buffer.from(user.hash, "hex"),
      )
    )
      return fail("wrong");
    const hash = ((await key(next, uid, 64)) as Buffer).toString("hex");
    await db.transaction(async (tx) => {
      await tx.update(accounts).set({ hash }).where(eq(accounts.id, uid));
      await tx
        .delete(sessions)
        .where(
          and(eq(sessions.uid, uid), ne(sessions.id, jar.get("orvyn")!.value)),
        );
    });
    return ok();
  }
  if (kind === "verifyEmail" || kind === "confirm2FA" || kind === "revoke") {
    if (kind === "revoke") {
      const row = await db
        .delete(devices)
        .where(and(eq(devices.id, target), eq(devices.uid, uid)))
        .returning();
      if (!row.length) return fail();
      await db.delete(sessions).where(eq(sessions.id, target));
      return ok();
    }
    const key = (kind === "verifyEmail" ? "v:" : "t:") + uid;
    const [record] = await db.select().from(codes).where(eq(codes.phone, key));
    if (!record || record.expires < Date.now())
      return fail("انتهت صلاحية الرمز، اطلب رمزًا جديدًا");
    if (record.tries >= 5) return fail("محاولات كثيرة، اطلب رمزًا جديدًا");
    const given = String(b.target ?? b.body ?? "");
    if (record.code !== given) return fail("الرمز غير صحيح");
    await db.delete(codes).where(eq(codes.phone, key));
    if (kind === "verifyEmail") {
      await db
        .update(accounts)
        .set({ verified: Date.now() })
        .where(eq(accounts.id, uid));
    } else if (!user.twoFactor) {
      await db
        .update(accounts)
        .set({ twoFactor: Date.now() })
        .where(eq(accounts.id, uid));
    }
    return ok();
  }
  if (kind === "resend" || kind === "toggle2FA") {
    if (kind === "toggle2FA") {
      if (user.twoFactor) {
        await db.update(accounts).set({ twoFactor: 0 }).where(eq(accounts.id, uid));
        return ok();
      }
      const tf = String(randomInt(100000, 1000000));
      await db
        .insert(codes)
        .values({ phone: "t:" + uid, code: tf, expires: Date.now() + 600000, tries: 0, extra: "2fa" })
        .onConflictDoUpdate({ target: codes.phone, set: { code: tf, expires: Date.now() + 600000, tries: 0 } });
      if (!(await mail(user.email, "Orvyn — تفعيل التحقق بخطوتين", `رمز التفعيل: ${tf} (صالح 10 دقائق)`)))
        return Response.json({ ok: true, code: tf });
      return ok();
    }
    const vcode = String(randomInt(100000, 1000000));
    await db.insert(codes).values({phone:"v:"+uid,code:vcode,expires:Date.now()+600000,tries:0,extra:"verify"}).onConflictDoUpdate({target:codes.phone,set:{code:vcode,expires:Date.now()+600000,tries:0}});
    if (!(await mail(user.email, "Orvyn — تأكيد البريد الإلكتروني", `رمز تأكيد حسابك: ${vcode} (صالح 10 دقائق)`))) return Response.json({ ok: true, code: vcode });
    return ok();
  }
  if (kind === "logout" || kind === "erase") {
    if (kind === "erase") {
      if (
        !timingSafeEqual(
          (await key(pw, user.id, 64)) as Buffer,
          Buffer.from(user.hash, "hex"),
        )
      )
        return fail("wrong");
      const files = await db
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.uid, uid));
      await db.delete(items).where(eq(items.target, uid));
      await db.delete(accounts).where(eq(accounts.id, uid));
      await Promise.allSettled(
        files.map((file) =>
          rm(process.cwd() + "/.media/" + file.id, { force: true }),
        ),
      );
    } else
      await db.delete(sessions).where(eq(sessions.id, jar.get("orvyn")!.value));
    jar.delete("orvyn");
    return ok();
  }
  if (kind === "profile" && name) {
    await db
      .update(accounts)
      .set({
        name,
        bio: body.slice(0, 240),
        avatar: media.endsWith("jpg") ? media : user.avatar,
      })
      .where(eq(accounts.id, uid));
    return ok();
  }
  if (
    kind === "prefs" &&
    Array.isArray(b.prefs) &&
    b.prefs.length === 3 &&
    b.prefs.every((x: number) => Number.isInteger(x) && x >= 0 && x <= 100)
  ) {
    await db
      .update(accounts)
      .set({ prefs: b.prefs })
      .where(eq(accounts.id, uid));
    return ok();
  }
  if (kind === "delete" || kind === "edit") {
    const own = and(eq(items.uid, uid), eq(items.id, target));
    if (kind === "delete") {
      const [del] = await db.delete(items).where(own).returning();
      if (del && ["post", "reel"].includes(del.kind))
        await db.delete(items).where(eq(items.target, target));
    } else if (body)
      await db
        .update(items)
        .set({ body })
        .where(and(own, eq(items.kind, "post")));
    return ok();
  }
  if (kind === "live") {
    if (!body) return fail();
    const id = "live:" + uid,
      time = Date.now();
    await db
      .insert(items)
      .values({
        id,
        uid,
        kind,
        target: randomUUID(),
        body: body.slice(0, 100),
        media: "",
        options: [],
        time,
      })
      .onConflictDoUpdate({ target: items.id, set: { time } });
    return ok();
  }
  if (
    kind === "say" &&
    (!body ||
      !(
        await db
          .select()
          .from(items)
          .where(and(eq(items.kind, "live"), eq(items.target, target)))
      )[0])
  )
    return fail();
  if (kind === "signal") {
    try {
      const data = JSON.parse(body);
      if (!data || typeof data !== "object") return fail();
    } catch {
      return fail();
    }
    await db
      .delete(items)
      .where(
        and(eq(items.kind, "signal"), lt(items.time, Date.now() - 120000)),
      );
  }
  if (
    ![
      "say",
      "like",
      "comment",
      "save",
      "vote",
      "post",
      "reel",
      "story",
      "group",
      "join",
      "follow",
      "dm",
      "signal",
    ].includes(kind)
  )
    return fail();
  if (["dm", "signal", "follow"].includes(kind)) {
    if (
      target === uid ||
      (!(kind === "follow" && samples.some((s) => s.id === target)) &&
        !(await db.select().from(accounts).where(eq(accounts.id, target)))[0])
    )
      return fail();
  }
  const options =
    kind === "post" && Array.isArray(b.options)
      ? b.options
          .map((s: unknown) => String(s).trim().slice(0, 100))
          .filter(Boolean)
          .slice(0, 4)
      : [];
  if (
    options.length === 1 ||
    (["story", "reel"].includes(kind) && !media) ||
    (kind === "reel" && !media.endsWith(".mp4")) ||
    (!body &&
      ["comment", "signal", "group", "dm", "post"].includes(kind) &&
      !media)
  )
    return fail();
  if (["like", "comment", "save", "vote"].includes(kind)) {
    const post =
      demo.find((p) => p.id === target) ||
      (await db.select().from(items).where(eq(items.id, target)))[0];
    if (
      !post ||
      !["post", "reel"].includes(post.kind) ||
      (kind === "vote" && !post.options.includes(body))
    )
      return fail();
  }
  const toggle = ["follow", "join", "save", "like", "vote"].includes(kind),
    id = toggle ? `${kind}:${uid}:${target}` : randomUUID();
  if (
    toggle &&
    kind !== "vote" &&
    (await db.delete(items).where(eq(items.id, id)).returning()).length
  )
    return ok();
  await db
    .insert(items)
    .values({
      uid,
      kind,
      target,
      id,
      body: kind === "group" ? body.slice(0, 60) : body,
      media,
      options,
      time: Date.now(),
    })
    .onConflictDoNothing();
  return ok();
}
