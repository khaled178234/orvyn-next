import { db, ensureDb } from "@/db";
import { accounts, codes, sessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import {
  randomUUID,
  scrypt,
  randomInt,
  createPrivateKey,
  createPublicKey,
  createSign,
  verify as cryptoVerify,
  type JsonWebKey,
} from "node:crypto";
import { NextResponse } from "next/server";
import { promisify } from "node:util";

const day = 86400000;
const host = (req: Request) =>
  req.headers.get("x-forwarded-host") ||
  req.headers.get("host") ||
  new URL(req.url).host;
const origin = (req: Request) =>
  `${req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.slice(0, -1)}://${host(req)}`;
const secure = (req: Request) =>
  (req.headers.get("x-forwarded-proto") || new URL(req.url).protocol) ===
  "https:";
const session = (id: string, req: Request) => ({
  name: "orvyn",
  value: id,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: secure(req),
  maxAge: 2592000,
  path: "/",
});
const bad = (error: string, status = 400) => Response.json({ error }, { status });

async function openSession(uid: string) {
  const id = randomUUID();
  await db
    .insert(sessions)
    .values({ id, uid, expires: Date.now() + 30 * day });
  return id;
}
async function ensureAccount(data: {
  email: string;
  name?: string;
  avatar?: string;
  phone?: string;
  provider: string;
}) {
  const [found] = await db
    .select()
    .from(accounts)
    .where(eq(accounts.email, data.email));
  if (found) return found.id;
  const [created] = await db
    .insert(accounts)
    .values({
      id: randomUUID(),
      email: data.email,
      hash: randomUUID().repeat(4).slice(0, 128),
      name: (data.name || "عضو Orvyn").trim().slice(0, 40),
      avatar:
        data.avatar ||
        `/a${[3, 15, 52, 59, 33][Math.floor(Math.random() * 5)]}.jpg`,
      bio: "",
      prefs: [50, 50, 50],
      phone: data.phone,
      provider: data.provider,
    })
    .returning();
  return created.id;
}

export async function POST(req: Request) {
  await ensureDb();
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return bad("invalid");
  const body = await req.json();
  const kind = String(body.kind || "");
  const phone = String(body.phone || "").replace(/[^\d+]/g, "");

  if (kind === "phoneRequest") {
    if (!/^\+?\d{7,15}$/.test(phone))
      return bad(
        "أدخل رقم هاتف صحيح مع رمز الدولة، مثال ‎+9665xxxxxxxx",
      );
    const code = String(randomInt(100000, 1000000));
    const expires = Date.now() + 5 * 60000;
    await db
      .insert(codes)
      .values({ phone, code, expires, tries: 0 })
      .onConflictDoUpdate({ target: codes.phone, set: { code, expires, tries: 0 } });
    const sid = process.env.TWILIO_ACCOUNT_SID,
      token = process.env.TWILIO_AUTH_TOKEN,
      from = process.env.TWILIO_FROM;
    let sent = false;
    if (sid && token && from)
      try {
        sent = (
          await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
            {
              method: "POST",
              headers: {
                Authorization:
                  "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"),
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: new URLSearchParams({
                To: phone,
                From: from,
                Body: `Orvyn — رمز التحقق: ${code}`,
              }),
            },
          )
        ).ok;
      } catch {}
    return Response.json({ ok: true, sms: sent, code: sent ? undefined : code });
  }

  if (kind === "phoneVerify") {
    if (!/^\+?\d{7,15}$/.test(phone)) return bad("رقم الهاتف غير صالح");
    const [record] = await db
      .select()
      .from(codes)
      .where(eq(codes.phone, phone));
    if (!record || record.expires < Date.now())
      return bad("انتهت صلاحية الرمز، اطلب رمزًا جديدًا");
    if (record.tries >= 5) return bad("محاولات كثيرة، اطلب رمزًا جديدًا");
    if (record.code !== String(body.code || "").trim()) {
      await db
        .update(codes)
        .set({ tries: record.tries + 1 })
        .where(eq(codes.phone, phone));
      return bad("الرمز غير صحيح");
    }
    const [byPhone] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.phone, phone));
    let uid = byPhone?.id;
    if (!uid) {
      const name = String(body.name || "").trim();
      if (!name) return Response.json({ needName: true });
      uid = await ensureAccount({
        email: `p${phone.replace(/\D/g, "")}@phone.orvyn`,
        name,
        phone,
        provider: "phone",
      });
    }
    await db.delete(codes).where(eq(codes.phone, phone));
    const jar = await cookies();
    jar.set(session(await openSession(uid), req));
    return Response.json({ ok: true });
  }
  if (kind === "forgotRequest" || kind === "forgotVerify") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254)
      return bad("البريد الإلكتروني غير صالح");
    if (throttle("f:" + email)) return bad("محاولات كثيرة، حاول بعد قليل");
    const key = "e:" + email;
    const [user] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.email, email));
    if (kind === "forgotRequest") {
      if (!user) return Response.json({ ok: true });
      const code = String(randomInt(100000, 1000000));
      const expires = Date.now() + 10 * 60000;
      await db
        .insert(codes)
        .values({ phone: key, code, expires, tries: 0 })
        .onConflictDoUpdate({
          target: codes.phone,
          set: { code, expires, tries: 0 },
        });
      const sent = await mail(
        email,
        "Orvyn — رمز استعادة كلمة المرور",
        `رمزك هو ${code} وصالح لمدة 10 دقائق.`,
      );
      return Response.json({ ok: true, code: sent ? undefined : code });
    }
    const [record] = await db.select().from(codes).where(eq(codes.phone, key));
    if (!record || record.expires < Date.now())
      return bad("انتهت صلاحية الرمز، اطلب رمزًا جديدًا");
    if (record.tries >= 5) return bad("محاولات كثيرة، اطلب رمزًا جديدًا");
    if (record.code !== String(body.code || "").trim()) {
      await db
        .update(codes)
        .set({ tries: record.tries + 1 })
        .where(eq(codes.phone, key));
      return bad("الرمز غير صحيح");
    }
    const password = String(body.password || "");
    if (weakPw(password))
      return bad("كلمة المرور: 8 أحرف على الأقل وتحوي حرفًا ورقمًا");
    if (!user) return bad("الحساب غير موجود");
    const hash = ((await derive(password, user.id, 64)) as Buffer).toString("hex");
    await db.update(accounts).set({ hash }).where(eq(accounts.id, user.id));
    await db.delete(sessions).where(eq(sessions.uid, user.id));
    await db.delete(codes).where(eq(codes.phone, key));
    return Response.json({ ok: true });
  }
  return bad("invalid");
}

async function demoSignIn(provider: string, req: Request) {
  const res = NextResponse.redirect(`${origin(req)}/?auth=${provider}`);
  const jar = await cookies();
  const prior = jar.get("orvyn_demo")?.value;
  let uid: string | undefined;
  if (prior)
    uid = (
      await db.select().from(accounts).where(eq(accounts.id, prior))
    )[0]?.id;
  if (!uid)
    uid = await ensureAccount({
      email: `${provider}.${randomUUID().slice(0, 8)}@demo.orvyn`,
      name:
        provider === "google" ? "حساب Google تجريبي" : "حساب Apple تجريبي",
      provider,
    });
  res.cookies.set(session(await openSession(uid), req));
  res.cookies.set({
    name: "orvyn_demo",
    value: uid,
    maxAge: 31536000,
    path: "/",
    sameSite: "lax",
    secure: secure(req),
  });
  return res;
}

function appleSecret() {
  const id = process.env.APPLE_CLIENT_ID,
    team = process.env.APPLE_TEAM_ID,
    keyId = process.env.APPLE_KEY_ID,
    key = process.env.APPLE_PRIVATE_KEY;
  if (!id || !team || !keyId || !key) return null;
  const now = Math.floor(Date.now() / 1000);
  const pack = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const head = pack({ alg: "ES256", kid: keyId });
  const payload = pack({
    iss: team,
    sub: id,
    aud: "appleid.apple.com",
    iat: now,
    exp: now + 600,
  });
  try {
    const signer = createSign("SHA256");
    signer.update(`${head}.${payload}`);
    const signature = signer
      .sign(createPrivateKey(key.replace(/\\n/g, "\n")))
      .toString("base64url");
    return `${head}.${payload}.${signature}`;
  } catch {
    return null;
  }
}

async function readToken(idToken: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    const jwks = await (
      await fetch("https://appleid.apple.com/auth/jwks")
    ).json();
    const jwk = (jwks.keys || []).find(
      (k: { kid?: string }) => k.kid === header.kid,
    );
    if (!jwk) return null;
    const key = createPublicKey({ key: jwk as JsonWebKey, format: "jwk" });
    const ok = cryptoVerify(
      "RSA-SHA256",
      Buffer.from(`${parts[0]}.${parts[1]}`),
      key,
      Buffer.from(parts[2], "base64url"),
    );
    if (!ok) return null;
    return JSON.parse(Buffer.from(parts[1], "base64url").toString()) as {
      sub?: string;
      email?: string;
    };
  } catch {
    return null;
  }
}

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
const derive = promisify(scrypt);
async function mail(to: string, subject: string, text: string) {
  const host = process.env.SMTP_HOST,
    user = process.env.SMTP_USER,
    pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return false;
  try {
    const nm = await import("nodemailer");
    const transport = nm.default.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user, pass },
    });
    await transport.sendMail({ from: user, to, subject, text });
    return true;
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const provider = url.searchParams.get("provider");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();

  if (url.searchParams.get("config") === "1")
    return Response.json({
      google: !!process.env.GOOGLE_CLIENT_ID,
      apple: !!process.env.APPLE_CLIENT_ID,
      sms: !!(
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_FROM
      ),
    });

  if (provider !== "google" && provider !== "apple")
    return new Response(null, { status: 404 });

  const home = `${origin(req)}/?auth=${provider}`;
  const failed = `${origin(req)}/login?error=${provider}`;

  if (!code) {
    if (provider === "google" && !process.env.GOOGLE_CLIENT_ID)
      return demoSignIn(provider, req);
    if (provider === "apple" && !process.env.APPLE_CLIENT_ID)
      return demoSignIn(provider, req);
    const nonce = randomUUID();
    const res = NextResponse.redirect(
      provider === "google"
        ? (() => {
            const to = new URL("https://accounts.google.com/o/oauth2/v2/auth");
            to.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
            to.searchParams.set(
              "redirect_uri",
              `${origin(req)}/api/auth?provider=google`,
            );
            to.searchParams.set("response_type", "code");
            to.searchParams.set("scope", "openid email profile");
            to.searchParams.set("state", nonce);
            to.searchParams.set("prompt", "select_account");
            return to.toString();
          })()
        : (() => {
            const to = new URL("https://appleid.apple.com/auth/authorize");
            to.searchParams.set("client_id", process.env.APPLE_CLIENT_ID!);
            to.searchParams.set(
              "redirect_uri",
              `${origin(req)}/api/auth?provider=apple`,
            );
            to.searchParams.set("response_type", "code");
            to.searchParams.set("response_mode", "form_post");
            to.searchParams.set("scope", "openid email name");
            to.searchParams.set("state", nonce);
            return to.toString();
          })(),
    );
    res.cookies.set({
      name: "orvyn_state",
      value: nonce,
      httpOnly: true,
      sameSite: "lax",
      secure: secure(req),
      maxAge: 600,
      path: "/",
    });
    return res;
  }

  if (!state || jar.get("orvyn_state")?.value !== state)
    return NextResponse.redirect(failed);

  let email = "",
    name = "",
    avatar = "";
  if (provider === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID,
      secret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !secret) return NextResponse.redirect(failed);
    try {
      const token = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: secret,
          redirect_uri: `${origin(req)}/api/auth?provider=google`,
          grant_type: "authorization_code",
        }),
      });
      if (!token.ok) return NextResponse.redirect(failed);
      const { access_token } = await token.json();
      const info = await fetch(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        { headers: { Authorization: `Bearer ${access_token}` } },
      );
      if (!info.ok) return NextResponse.redirect(failed);
      const profile = await info.json();
      email = profile.email || `${profile.sub}@google.orvyn`;
      name = profile.name || "";
      avatar = profile.picture || "";
    } catch {
      return NextResponse.redirect(failed);
    }
  } else {
    const secret = appleSecret();
    const clientId = process.env.APPLE_CLIENT_ID;
    if (!secret || !clientId) return NextResponse.redirect(failed);
    try {
      const token = await fetch("https://appleid.apple.com/auth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: secret,
          redirect_uri: `${origin(req)}/api/auth?provider=apple`,
          grant_type: "authorization_code",
        }),
      });
      if (!token.ok) return NextResponse.redirect(failed);
      const { id_token } = await token.json();
      const profile = await readToken(id_token);
      if (!profile?.sub) return NextResponse.redirect(failed);
      email = profile.email || `${profile.sub}@apple.orvyn`;
    } catch {
      return NextResponse.redirect(failed);
    }
  }

  const uid = await ensureAccount({ email, name, avatar, provider });
  const res = NextResponse.redirect(home);
  res.cookies.set(session(await openSession(uid), req));
  res.cookies.set({ name: "orvyn_state", value: "", maxAge: 0, path: "/" });
  return res;
}
