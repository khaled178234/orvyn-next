"use client";
import { useEffect, useState, useRef, ReactNode } from "react";
import {
  X,
  Plus,
  Phone,
  Send,
  Image as Photo,
  ChartNoAxesColumn,
  Smile,
  Trash2,
  Flag,
  PenLine,
  Link2,
  EyeOff,
  Info,
  ChevronLeft,
  ChevronRight,
  UserRound,
  LogIn,
  LogOut,
  Settings,
  Camera,
  Compass,
  Sun,
  Moon,
} from "lucide-react";
import { Store, Payload, Media, Avatar, Name, ago } from "./page";
import { Entry, Person, topics, defaults } from "./model";
type Props = {
  store: Store;
  modal: string;
  selected: string;
  open: (name?: string, id?: string) => void;
  go: (view?: string, id?: string) => void;
  api: (p: Payload) => Promise<boolean>;
  add: (
    kind: string,
    id?: string,
    text?: string,
    extra?: Payload,
  ) => Promise<boolean>;
  toggle: (kind: string, id: string) => Promise<boolean>;
  has: (kind: string, id: string) => boolean;
  toast: (s: string) => void;
  navigation: ReactNode;
  stories: Entry[];
  userRow: (p: Person, dm?: boolean) => ReactNode;
  suggested: Person[];
  follows: (id: string) => boolean;
  messages: Entry[];
  person: (id: string) => Person;
  theme: () => void;
  dark: boolean;
  busy: boolean;
  group: string;
};
export default function Dialogs({
  store: { me, entries, users, registered },
  modal: m,
  selected: id,
  open,
  go,
  api,
  add,
  toggle,
  has,
  toast,
  navigation,
  stories,
  userRow,
  suggested,
  follows,
  messages,
  person,
  theme,
  dark,
  busy,
  group,
}: Props) {
  const item = entries.find((e) => e.id === id),
    index = stories.findIndex((e) => e.id === id),
    edit = m === "تعديل المنشور",
    story = m === "إضافة قصة",
    isGroup = m === "إنشاء مجتمع",
    profile = m === "تعديل الملف الشخصي";
  const [text, setText] = useState(edit ? item?.text || "" : ""),
    [emoji, E] = useState(id === "emoji"),
    [poll, P] = useState(id === "poll"),
    [topic, T] = useState(0),
    [weights, W] = useState(me.weights),
    [mode, M] = useState(me.mode),
    [loading, L] = useState(false),
    [media, F] = useState(""),
    [video, V] = useState(false);
  const end = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const chat = messages
    .filter((x) => x.uid === id || x.target === id)
    .reverse();
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") open();
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    if (m === "محادثة") {
      end.current?.scrollIntoView();
      chat
        .filter((r) => r.uid === id && !has("read", r.id))
        .forEach((r) => add("read", r.id));
    }
  }, [chat.length]);
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 16000000) return toast("الحجم الأقصى 16 ميغابايت");
    L(true);
    try {
      const r = await fetch("/api/media", { method: "POST", body: file });
      if (!r.ok) throw Error();
      F(await r.json());
      V(file.type.startsWith("video"));
    } catch {
      toast("تعذر رفع الملف، اختر صورة أو فيديو بصيغة مدعومة");
    } finally {
      L(false);
    }
  }
  async function done(p: Promise<boolean>, msg = "تم الحفظ") {
    if (await p) {
      open();
      toast(msg);
      return true;
    }
    return false;
  }
  const fileInput = (
    <input
      ref={input}
      type="file"
      hidden
      accept={
        id === "reel"
          ? "video/mp4,video/webm,video/quicktime"
          : profile || isGroup
            ? "image/png,image/jpeg,image/webp"
            : "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
      }
      onChange={(e) => upload(e.target.files?.[0])}
    />
  );
  const url =
    typeof location === "undefined" ? "" : location.origin + "/?post=" + id;
  const presets: Record<string, number[]> = {
    متوازن: defaults,
    تعلّم: [25, 95, 75, 35, 90, 15],
    ترفيه: [95, 25, 55, 85, 30, 90],
  };
  const chatUser = person(id);
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) open();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={"card dialog " + (m === "صورة" ? "wide" : "")}
      >
        <div className="heading">
          <h3>
            {m === "محادثة" ? (
              <>
                <Avatar p={chatUser} size={35} />
                {chatUser.name}
              </>
            ) : (
              m
            )}
          </h3>
          <button aria-label="إغلاق" onClick={() => open()}>
            <X />
          </button>
        </div>
        {m === "أشخاص بالقرب منك" && (
          <>
            <p>
              يظهر هنا من شارك اسم مدينتك في ملفه الشخصي، دون استخدام موقعك
              الدقيق.
            </p>
            <button
              className="line purple"
              onClick={() => open("تعديل الملف الشخصي")}
            >
              المدينة: {me.city || "إضافة مدينتك"}
            </button>
            {(me.city || me.country) &&
              users
                .filter((p) => p.id !== me.id && ((me.city && p.city === me.city) || (me.country && p.country === me.country)))
                .map((p) => userRow(p))}
            {me.city &&
              !users.some((p) => p.id !== me.id && ((me.city && p.city === me.city) || (me.country && p.country === me.country))) && (
                <p>لا توجد حسابات أخرى في مدينتك حاليًا.</p>
              )}
          </>
        )}
        {m === "حذف الحساب" && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              api({ action: "erase", password: text });
            }}
          >
            <p>
              سيُحذف حسابك ومنشوراتك ورسائلك من التطبيق ولا يمكن التراجع عن هذه
              الخطوة.
            </p>
            {registered && (
              <input
                required
                type="password"
                placeholder="كلمة المرور"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            )}
            <button className="primary" disabled={busy}>
              تأكيد الحذف نهائيًا
            </button>
          </form>
        )}
        {m === "لوحة الإحصاءات" && (
          <>
            <p>نشاط حسابك والتفاعلات على منشوراتك</p>
            {["post", "like", "comment", "repost", "follow"].map((kind, i) => (
              <div className="line" key={kind}>
                <span className="grow">
                  {
                    [
                      "منشوراتي",
                      "الإعجابات",
                      "التعليقات",
                      "إعادات النشر",
                      "المتابعون",
                    ][i]
                  }
                </span>
                <b className="purple">
                  {
                    entries.filter(
                      (e) =>
                        e.kind === kind &&
                        (kind === "post"
                          ? e.uid === me.id
                          : kind === "follow"
                            ? e.target === me.id
                            : entries.some(
                                (r) =>
                                  r.kind === "post" &&
                                  r.uid === me.id &&
                                  r.id === e.target,
                              )),
                    ).length
                  }
                </b>
              </div>
            ))}
          </>
        )}
        {m === "القائمة" && navigation}
        {m === "الحساب" && (
          <>
            <button className="line" onClick={() => go("الملف الشخصي", me.id)}>
              <Avatar p={me} />
              <span>
                <Name p={me} />
                <small>{registered ? "حساب مسجّل" : "حساب ضيف"}</small>
              </span>
            </button>
            <button className="line" onClick={() => go("الإعدادات")}>
              <Settings />
              الإعدادات
            </button>
            <button className="line" onClick={theme}>
              {dark ? <Sun /> : <Moon />}تغيير المظهر
            </button>
            {!registered ? (
              <>
                <button
                  className="line purple"
                  onClick={() => open("إنشاء حساب")}
                >
                  <UserRound />
                  إنشاء حساب لحفظ بياناتك
                </button>
                <button className="line" onClick={() => open("تسجيل الدخول")}>
                  <LogIn />
                  تسجيل الدخول
                </button>
              </>
            ) : (
              <button
                className="line"
                onClick={() => api({ action: "logout" })}
              >
                <LogOut />
                تسجيل الخروج
              </button>
            )}
          </>
        )}
        {["إنشاء حساب", "تسجيل الدخول"].includes(m) && (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await done(
                  api({
                    action: m === "إنشاء حساب" ? "register" : "login",
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                  }),
                  "مرحبًا بك",
                )
              )
                go();
            }}
          >
            {m === "إنشاء حساب" && (
              <input name="name" required placeholder="الاسم" />
            )}
            <input
              name="email"
              type="email"
              required
              placeholder="البريد الإلكتروني"
            />
            <input
              name="password"
              required
              minLength={8}
              type="password"
              placeholder="كلمة المرور (8 أحرف على الأقل)"
            />
            <button disabled={busy} className="primary">
              {m}
            </button>
          </form>
        )}
        {["إنشاء حساب", "تسجيل الدخول"].includes(m) && (
          <div className="stack">
            <button className="line" onClick={() => open("هاتف")}>📱 المتابعة برقم الهاتف</button>
            <button className="line" onClick={() => done(api({ action: "google" }))}>
              <b>G</b>&nbsp; المتابعة باستخدام Google
            </button>
            <button className="line" onClick={() => done(api({ action: "apple" }))}>
              المتابعة باستخدام Apple
            </button>
            <button className="line" onClick={() => { localStorage.setItem("orvyn-guest", "1"); open(); }}>
              👀 تصفح كضيف
            </button>
          </div>
        )}
        {m === "هاتف" && (
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget));
            if (!f.code) {
              const res = await fetch("/api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "phone-request", phone: f.phone }) });
              const r: { dev_code?: string; error?: string } = await res.json().catch(() => ({}));
              alert(r.dev_code ? "رمزك: " + r.dev_code : r.error || "أُرسل الرمز إلى هاتفك");
            } else if (await done(api({ action: "phone-verify", ...f }), "مرحبًا بك")) go();
          }}>
            <input name="phone" required placeholder="رقم الهاتف الدولي +9665xxxxxxxx" dir="ltr" />
            <input name="code" placeholder="أدخل رمز التحقق" inputMode="numeric" />
            <button disabled={busy} className="primary">تأكيد ودخول</button>
          </form>
        )}
        {profile && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              done(
                api({
                  action: "profile",
                  pic: media,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                }),
              );
            }}
          >
            {fileInput}
            <button
              type="button"
              className="row"
              onClick={() => input.current?.click()}
            >
              <Avatar p={{ ...me, pic: media || me.pic }} />
              <Camera />
              تغيير الصورة
            </button>
            <input
              required
              defaultValue={me.name}
              name="name"
              placeholder="الاسم"
            />
            <textarea defaultValue={me.bio} name="bio" placeholder="نبذة عنك" />
            <input
              defaultValue={me.city}
              name="city"
              placeholder="المدينة (تظهر للآخرين)"
            />
            <input
              defaultValue={me.country}
              name="country"
              placeholder="الدولة (تظهر للآخرين)"
            />
            <label className="row">
              <input type="checkbox" name="closed" defaultChecked={me.closed} />
              إيقاف استقبال الرسائل الخاصة
            </label>
            <button disabled={busy || loading} className="primary">
              حفظ التغييرات
            </button>
          </form>
        )}
        {m === "البوصلة" && (
          <div className="stack">
            <p>
              اختر وضع التصفح أو اضبط اهتماماتك. كلما رفعت وزن موضوع، ظهرت
              منشوراته في ترتيب أعلى في تبويب «لك».
            </p>
            <div className="row">
              {Object.keys(presets).map((k) => (
                <button
                  className={mode === k ? "primary" : "follow"}
                  key={k}
                  onClick={() => {
                    M(k);
                    W(presets[k]);
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            {topics.map((n, i) => (
              <label key={n} className="weight">
                {n}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={weights[i]}
                  onChange={(e) => {
                    M("مخصص");
                    W(weights.map((w, j) => (i === j ? +e.target.value : w)));
                  }}
                />
                {weights[i]}٪
              </label>
            ))}
            <button
              className="primary"
              onClick={async () => {
                if (
                  await done(
                    api({ action: "profile", weights, mode }),
                    "تم تحديث ترتيب المنشورات",
                  )
                )
                  go();
              }}
            >
              تطبيق البوصلة
            </button>
          </div>
        )}
        {(story || edit || isGroup || m === "منشور جديد") && (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const opts = new FormData(e.currentTarget)
                .getAll("option")
                .map((v) => String(v).trim())
                .filter(Boolean);
              if (id === "reel" && (!video || !media))
                return toast("اختر مقطع فيديو أولًا");
              if (poll && opts.length < 2) return toast("أضف خيارين على الأقل");
              if ((!text.trim() && !media) || (isGroup && !text.trim()))
                return toast("أضف محتوى أولاً");
              if (
                await done(
                  edit
                    ? api({ action: "edit", target: id, text })
                    : add(
                        story ? "story" : isGroup ? "group" : "post",
                        "",
                        text,
                        {
                          media,
                          video,
                          topic,
                          group,
                          poll: poll ? opts : undefined,
                        },
                      ),
                  isGroup ? "تم إنشاء المجتمع" : "تم النشر",
                )
              ) {
                if (!story && !isGroup && !edit && !group) go();
              }
            }}
          >
            <div className="row">
              <Avatar p={me} />
              <Name p={me} />
            </div>
            {fileInput}
            {isGroup ? (
              <input
                required
                placeholder="اسم المجتمع"
                maxLength={45}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            ) : (
              <textarea
                autoFocus
                maxLength={story ? 300 : 2000}
                value={text}
                placeholder={
                  story
                    ? "شارك لحظة من يومك لمدة 24 ساعة..."
                    : "ما الذي يدور في بالك؟"
                }
                onChange={(e) => setText(e.target.value)}
              />
            )}
            {!edit && (
              <>
                {!story && !isGroup && (
                  <label className="row">
                    الموضوع
                    <select value={topic} onChange={(e) => T(+e.target.value)}>
                      {topics.map((t, i) => (
                        <option key={t} value={i}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {media && (
                  <div className="preview">
                    {video ? (
                      <video src={media} controls />
                    ) : (
                      <img src={media} alt="معاينة" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        F("");
                        V(false);
                      }}
                    >
                      <X />
                    </button>
                  </div>
                )}
                {emoji && (
                  <div className="row emojis">
                    {[
                      "😊",
                      "😍",
                      "😂",
                      "🥹",
                      "😎",
                      "🤩",
                      "😢",
                      "❤️",
                      "🔥",
                      "🌿",
                    ].map((x) => (
                      <button
                        type="button"
                        key={x}
                        onClick={() => setText(text + x)}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                )}
                {poll &&
                  [1, 2, 3].map((i) => (
                    <input
                      key={i}
                      required={i < 3}
                      placeholder={
                        "الخيار " + i + (i === 3 ? " (اختياري)" : "")
                      }
                      name="option"
                    />
                  ))}
                <div className="row extras">
                  <button
                    type="button"
                    className={["media", "reel"].includes(id) ? "follow" : ""}
                    onClick={() => input.current?.click()}
                  >
                    <Photo />
                    {loading
                      ? "جارٍ الرفع"
                      : isGroup
                        ? "صورة المجتمع"
                        : id === "reel"
                          ? "اختر فيديو"
                          : "صورة / فيديو"}
                  </button>
                  {!isGroup && !story && id !== "reel" && (
                    <button
                      className={poll ? "purple" : ""}
                      type="button"
                      onClick={() => P(!poll)}
                    >
                      <ChartNoAxesColumn />
                      استطلاع
                    </button>
                  )}
                  {!isGroup && (
                    <button type="button" onClick={() => E(!emoji)}>
                      <Smile />
                      شعور
                    </button>
                  )}
                </div>
              </>
            )}
            <button disabled={busy || loading} className="primary">
              {edit ? "حفظ" : isGroup ? "إنشاء" : "نشر"}
            </button>
          </form>
        )}
        {m === "صورة" && item && <Media item={item} />}
        {m === "قصة" && item && (
          <div className="stack">
            <div className="row">
              <Avatar p={person(item.uid)} />
              <Name p={person(item.uid)} />
              <small>{ago(item.time)}</small>
              {item.uid === me.id && (
                <button
                  onClick={() =>
                    done(api({ action: "delete", target: id }), "تم الحذف")
                  }
                >
                  <Trash2 />
                </button>
              )}
            </div>
            <div className="storyview">
              <Media item={item} />
              <b>{item.text}</b>
            </div>
            <div className="row">
              <button
                disabled={!index}
                onClick={() => open("قصة", stories[index - 1].id)}
              >
                <ChevronRight />
                السابقة
              </button>
              <span className="grow" />
              {item.uid !== me.id && (
                <button onClick={() => open("محادثة", item.uid)}>
                  رد على القصة
                </button>
              )}
              <span className="grow" />
              <button
                onClick={() =>
                  index === stories.length - 1
                    ? open()
                    : open("قصة", stories[index + 1].id)
                }
              >
                التالية
                <ChevronLeft />
              </button>
            </div>
          </div>
        )}
        {m === "خيارات المنشور" && item && (
          <>
            {item.uid === me.id ? (
              <>
                <button
                  className="line"
                  onClick={() => open("تعديل المنشور", id)}
                >
                  <PenLine />
                  تعديل المنشور
                </button>
                <button
                  className="line"
                  onClick={() =>
                    done(api({ action: "delete", target: id }), "تم الحذف")
                  }
                >
                  <Trash2 />
                  حذف المنشور
                </button>
              </>
            ) : (
              <>
                <button
                  className="line"
                  onClick={() =>
                    done(
                      toggle("hide", id),
                      "تم الإخفاء، يمكنك التراجع من الإعدادات",
                    )
                  }
                >
                  <EyeOff />
                  إخفاء المنشور
                </button>
                <button
                  className="line"
                  onClick={() => done(add("report", id), "تم تسجيل بلاغك")}
                >
                  <Flag />
                  إبلاغ عن المنشور
                </button>
              </>
            )}
            <button className="line" onClick={() => open("لماذا أرى هذا؟", id)}>
              <Info />
              لماذا أرى هذا؟
            </button>
          </>
        )}
        {m === "لماذا أرى هذا؟" && item && (
          <div className="stack">
            <p>
              موضوع المنشور: {topics[item.topic || 0]} · وزن الاهتمام:{" "}
              {me.weights[item.topic || 0]}٪. في تبويب «لك» نرتّب المنشورات حسب
              وقت النشر مع إضافة 4 دقائق لكل نقطة اهتمام فوق 50 وخصمها لكل نقطة
              أقل من 50.
            </p>
            <button className="primary" onClick={() => open("البوصلة")}>
              <Compass />
              ضبط البوصلة
            </button>
          </div>
        )}
        {m === "مشاركة" && (
          <div className="stack">
            <input
              dir="ltr"
              readOnly
              value={url}
              onClick={(e) => e.currentTarget.select()}
            />
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast("تم نسخ الرابط");
                  open();
                } catch {
                  toast("حدد الرابط وانسخه يدويًا");
                }
              }}
            >
              <Link2 />
              نسخ الرابط
            </button>
          </div>
        )}
        {["اقتراحات المتابعة", "أتابعهم", "رسالة جديدة"].includes(m) && (
          <>
            <input
              placeholder="ابحث بالاسم"
              onChange={(e) => setText(e.target.value)}
            />
            {(m === "اقتراحات المتابعة"
              ? suggested
              : m === "أتابعهم"
                ? users.filter((p) => follows(p.id))
                : users.filter((p) => p.id !== me.id && !has("block", p.id))
            )
              .filter((p) => p.name.includes(text))
              .map((p) => userRow(p, m === "رسالة جديدة"))}
          </>
        )}
        {m === "محادثة" && (
          <>
            {id.length > 10 ? (
              <button className="line purple" onClick={() => open("اتصال", id)}>
                <Phone />
                اتصال صوتي أو فيديو
              </button>
            ) : (
              <small>حساب تجريبي · لن تتلقى ردودًا من هذا الحساب.</small>
            )}
            <div className="chat">
              {!chat.length && <p>ابدأ محادثة مع {chatUser.name}</p>}
              {chat.map((r) => (
                <div
                  className={r.uid === me.id ? "sent" : "received"}
                  key={r.id}
                >
                  {r.text}
                  <small>{ago(r.time)}</small>
                </div>
              ))}
              <div ref={end} />
            </div>
            <form
              className="row"
              onSubmit={async (e) => {
                e.preventDefault();
                if (text.trim() && (await add("message", id, text)))
                  setText("");
              }}
            >
              <input
                autoFocus
                placeholder="اكتب رسالة..."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button disabled={busy} className="purple">
                <Send />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
