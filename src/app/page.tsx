"use client";
import { useEffect, useRef, useState, ReactNode } from "react";
import {
  House,
  Compass,
  UsersRound,
  Bookmark,
  UserRound,
  Settings,
  SquarePlay,
  Feather,
  Search,
  Moon,
  Sun,
  Mail,
  Bell,
  ChevronDown,
  Plus,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  TrendingUp,
  ArrowUpLeft,
  Image as Photo,
  ChartNoAxesColumn,
  Smile,
  Send,
  Globe2,
  Ellipsis,
  Heart,
  MessageCircle,
  Repeat2,
  Share2,
  Sparkles,
  Clock3,
  Check,
  BadgeCheck,
  X,
  Menu,
  LogOut,
  LogIn,
  Trash2,
  EyeOff,
  Flag,
  Link2,
  Info,
  Camera,
  UserPlus,
  MapPin,
  Play,
  ArrowRight,
  PenLine,
  Video,
  MessagesSquare,
  Hash,
  Radio,
  Navigation,
} from "lucide-react";
import {
  Entry,
  Person,
  initial,
  people,
  seeds,
  topics,
  defaults, recommendPeople } from "./model";
import Dialogs from "./dialogs";
import Rooms from "./rooms";
const nav = [
  ["الرئيسية", House],
  ["استكشاف", Compass],
  ["ريلز", SquarePlay],
  ["بث مباشر", Radio],
  ["المجتمعات", UsersRound],
  ["البوصلة", Navigation],
  ["المحفوظات", Bookmark],
  ["الملف الشخصي", UserRound],
  ["الإعدادات", Settings],
] as const;
const tabs = [
  ["لك", Sparkles],
  ["أتابعهم", UsersRound],
  ["الأحدث", Clock3],
] as const;
export const trends = [
  "الذكاء_الاصطناعي",
  "تصوير",
  "سفر",
  "تصميم",
  "تقنية",
  "طبيعة",
  "قراءة",
];
export function Avatar({ p, size = 44 }: { p: Person; size?: number }) {
  return (
    <img
      className="avatar"
      src={p.pic}
      alt={p.name}
      style={{ width: size, height: size }}
    />
  );
}
export function Name({ p }: { p: Person }) {
  return (
    <b className="name">
      {p.name}
      {p.verified && <BadgeCheck size={17} fill="#3988f7" color="white" />}
    </b>
  );
}
export function ago(time: number) {
  const m = Math.max(0, Math.floor((Date.now() - time) / 60000));
  return m < 1
    ? "الآن"
    : m < 60
      ? "منذ " + m + " دقيقة"
      : m < 1440
        ? "منذ " + Math.floor(m / 60) + " س"
        : "منذ " + Math.floor(m / 1440) + " ي";
}
export function Media({ item }: { item: Entry }) {
  return item.media ? (
    item.video ? (
      <video
        className="clip"
        controls
        preload="metadata"
        playsInline
        loop
        src={item.media}
      />
    ) : (
      <img src={item.media} alt={item.text || "صورة"} />
    )
  ) : null;
}
export type Payload = Record<string, unknown>;
export type Store = {
  me: Person;
  users: Person[];
  entries: Entry[];
  registered: boolean;
};
const start = {
  me: initial,
  users: [initial, ...people],
  entries: seeds(0),
  registered: false,
};
export default function Page() {
  const [store, set] = useState<Store>(start),
    [view, V] = useState("الرئيسية"),
    [modal, M] = useState(""),
    [selected, S] = useState(""),
    [tab, T] = useState(0),
    [query, Q] = useState(""),
    [focus, F] = useState(""),
    [dark, D] = useState(false),
    [notice, N] = useState(""),
    [comments, C] = useState(""),
    [read, R] = useState(0),
    [busy, B] = useState(false);
  const initialized = useRef(false),
    tray = useRef<HTMLDivElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    seq = useRef(0);
  const { me, users, entries, registered } = store;
  function toast(msg: string) {
    N(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => N(""), 3200);
  }
  async function api(payload: Payload = {}, quiet = false) {
    /* Added: guest read-only guard */
    const guest = typeof localStorage !== "undefined" && localStorage.getItem("orvyn-guest") === "1";
    const authActions = ["guest", "providers", "login", "register", "phone-request", "phone-verify", "google", "apple"];
    if (guest && !payload.action) payload = { action: "guest" };
    if (guest && payload.action && !authActions.includes(payload.action as string)) {
      toast("سجّل لتتفاعل");
      open("إنشاء حساب");
      return false;
    }
    if (authActions.includes(payload.action as string) && payload.action !== "guest")
      localStorage.removeItem("orvyn-guest");
    const request = ++seq.current;
    if (!quiet) B(true);
    try {
      const res = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (payload.action === "logout" || payload.action === "erase") {
        location.href = "/";
        return false;
      }
      if (request === seq.current) set(data);
      return true;
    } catch (e) {
      if (!quiet) toast(e instanceof Error ? e.message : "تعذر الاتصال");
      return false;
    } finally {
      if (!quiet) B(false);
    }
  }
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    D(localStorage.theme === "dark");
    R(Number(localStorage.read || 0));
    api().then(() => {
      const id = new URLSearchParams(location.search).get("post");
      if (id) go("المنشور", id);
    });
  }, []);
  useEffect(() => {
    const id = setInterval(() => {
      if (!busy && document.visibilityState === "visible") api({}, true);
    }, 12000);
    return () => clearInterval(id);
  }, [busy]);
  useEffect(() => {
    if (view !== "ريلز") return;
    const observer = new IntersectionObserver(
      (items) =>
        items.forEach((entry) => {
          const el = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) {
            el.muted = true;
            el.play().catch(() => {});
          } else el.pause();
        }),
      { threshold: 0.55 },
    );
    document
      .querySelectorAll(".reels .clip")
      .forEach((v) => observer.observe(v));
    return () => observer.disconnect();
  }, [view, store.entries.length]);
  function theme() {
    D(!dark);
    localStorage.theme = dark ? "light" : "day";
  }
  const person = (id: string) =>
    users.find((p) => p.id === id) || { ...initial, id };
  const list = (kind: string, target?: string) =>
    entries.filter(
      (r) => r.kind === kind && (target === undefined || r.target === target),
    );
  const mine = (kind: string, target?: string) =>
    list(kind, target).filter((e) => e.uid === me.id);
  const has = (kind: string, target: string) => !!mine(kind, target).length;
  function add(kind: string, target = "", text = "", extra: Payload = {}) {
    return api({ action: "add", kind, target, text, ...extra });
  }
  function toggle(kind: string, target: string) {
    return add(kind, target, "", { remove: has(kind, target) });
  }
  function open(name = "", id = "") {
    M(name);
    S(id);
  }
  function go(page = "الرئيسية", id = "") {
    V(page);
    F(id);
    M("");
    T(0);
    C("");
    if (page !== "البحث") Q("");
    window.scrollTo(0, 0);
    if (page === "الإشعارات") {
      localStorage.read = Date.now();
      R(Date.now());
    }
    if (location.search) history.replaceState(null, "", "/");
  }
  function search(q: string) {
    Q(q);
    go("البحث");
  }
  const profile = (id: string) => go("الملف الشخصي", id);
  const groups = list("group"),
    joined = groups.filter(
      (g) =>
        g.uid === me.id ||
        has("join", g.id) ||
        (g.id.length === 2 &&
          Number(g.id[1]) < 3 &&
          !has("join", "left" + g.id)),
    );
  const active = person(focus || me.id),
    group = groups.find((g) => g.id === focus);
  const stories = list("story").filter((e) => !has("block", e.uid));
  const notifications = entries.filter(
    (e) =>
      e.uid !== me.id &&
      !has("block", e.uid) &&
      ((e.target === me.id && e.kind === "follow") ||
        (["comment", "like", "repost"].includes(e.kind) &&
          entries.some((x) => x.uid === me.id && x.id === e.target))),
  );
  const messages = list("message").filter(
    (e) => e.uid === me.id || e.target === me.id,
  );
  const score = (p: Entry) => (me.weights[p.topic || 0] - 50) * 240000;
  const posts = list("post").filter(
    (e) => !has("hide", e.id) && !has("block", e.uid),
  );
  const match = (s: string) =>
    s.toLowerCase().includes(query.toLowerCase().trim());
  const show = posts
    .filter((p) => {
      switch (view) {
        case "المحفوظات":
          return has("save", p.id);
        case "المنشور":
          return p.id === focus;
        case "الملف الشخصي":
          return (
            p.uid === active.id ||
            list("repost", p.id).some((e) => e.uid === active.id)
          );
        case "البحث":
          return match(
            p.text + " " + person(p.uid).name + " " + topics[p.topic || 0],
          );
        case "مجتمع":
          return p.group === focus;
        case "ريلز":
          return p.video;
        case "الرئيسية":
          return (
            tab !== 1 ||
            has("follow", p.uid) ||
            (["14", "44"].includes(p.uid) && !has("follow", "off" + p.uid))
          );
        default:
          return true;
      }
    })
    .sort((a, b) =>
      view === "استكشاف"
        ? (b.likes || 0) +
          list("like", b.id).length -
          ((a.likes || 0) + list("like", a.id).length)
        : b.time -
          a.time +
          (tab === 0 && view === "الرئيسية" ? score(b) - score(a) : 0),
    );
  const follows = (id: string) =>
    ["14", "44"].includes(id) ? !has("follow", "off" + id) : has("follow", id);
  function follow(id: string) {
    return toggle("follow", ["14", "44"].includes(id) ? "off" + id : id);
  }
  const suggested = recommendPeople(me, users, new Set(users.filter((p) => follows(p.id)).map((p) => p.id))).map((r) => r.user).filter(
    (p) => p.id !== me.id && !follows(p.id) && !has("block", p.id),
  );
  function followBtn(id: string) {
    return (
      <button
        className={"follow " + (follows(id) ? "on" : "")}
        onClick={() => follow(id)}
      >
        {follows(id) ? <Check /> : <Plus />}
        {follows(id) ? "أتابعه" : "متابعة"}
      </button>
    );
  }
  function userRow(p: Person, dm = false) {
    return (
      <div className="row person" key={p.id}>
        <button
          className="row grow"
          onClick={() => (dm ? open("محادثة", p.id) : profile(p.id))}
        >
          <Avatar p={p} />
          <span>
            <Name p={p} />
            <small dir="ltr">@{p.handle}</small>
          </span>
        </button>
        {p.id !== me.id && (dm ? <Mail /> : followBtn(p.id))}
      </div>
    );
  }
  function trendList(limit = 4) {
    return trends.slice(0, limit).map((t, i) => (
      <button key={t} className="trend row" onClick={() => search("#" + t)}>
        <span className="grow">
          #{t}
          <small>
            {
              [
                "12.5 ألف",
                "8.3 ألف",
                "6.1 ألف",
                "4.7 ألف",
                "3.6 ألف",
                "2.1 ألف",
                "1.4 ألف",
              ][i]
            }{" "}
            منشور
          </small>
        </span>
        <TrendingUp size={18} />
      </button>
    ));
  }
  const navigation = (
    <>
      <div className="card nav">
        {nav.map(([n, I]) => (
          <button
            key={n}
            className={view === n ? "active" : ""}
            onClick={() => (n === "البوصلة" ? open(n) : go(n))}
          >
            <I
              size={22}
              fill={n === "الرئيسية" && view === n ? "currentColor" : "none"}
            />
            {n}
          </button>
        ))}
        <button className="primary new" onClick={() => open("منشور جديد")}>
          <Feather size={20} />
          إنشاء منشور
        </button>
      </div>
      <div className="card mygroups">
        <div className="heading">
          <h3>مجتمعاتي</h3>
          <button onClick={() => go("المجتمعات")}>عرض الكل</button>
        </div>
        {joined.slice(0, 4).map((g) => (
          <button className="row" key={g.id} onClick={() => go("مجتمع", g.id)}>
            <img src={g.media || "/city.jpg"} alt="" />
            {g.text}
          </button>
        ))}
        {!joined.length && <small>انضم إلى مجتمع من اهتماماتك</small>}
      </div>
    </>
  );
  const compass = (
    <div className="card compass">
      <img src="/compass.jpg" alt="" />
      <div>
        <h3>بوصلتي</h3>
        <small>وضع التصفح</small>
        <button className="mode row" onClick={() => open("البوصلة")}>
          {me.mode}
          <ChevronDown size={16} />
        </button>
      </div>
      <button className="adjust" onClick={() => open("البوصلة")}>
        <SlidersHorizontal size={17} />
        ضبط البوصلة
      </button>
    </div>
  );
  const home = view === "الرئيسية";
  function composer() {
    return (
      <section className="composer card">
        <div className="row">
          <button onClick={() => profile(me.id)}>
            <Avatar p={me} size={46} />
          </button>
          <button className="prompt grow" onClick={() => open("منشور جديد")}>
            ما الذي يدور في بالك، {me.name.split(" ")[0]}؟
          </button>
        </div>
        <div className="tools row">
          <button onClick={() => open("منشور جديد", "media")}>
            <Photo color="#14b486" />
            صورة / فيديو
          </button>
          <button onClick={() => open("منشور جديد", "poll")}>
            <ChartNoAxesColumn color="#8255ee" />
            استطلاع
          </button>
          <button onClick={() => open("منشور جديد", "emoji")}>
            <Smile color="#f2a31e" />
            شعور
          </button>
          <button className="primary" onClick={() => open("منشور جديد")}>
            نشر
            <Send size={16} />
          </button>
        </div>
      </section>
    );
  }
  function post(p: Entry) {
    const u = person(p.uid),
      replies = list("comment", p.id),
      expanded = comments === p.id || view === "المنشور",
      votes = list("vote", p.id);
    return (
      <article className="card post" key={p.id}>
        <div className="row posthead">
          <button onClick={() => profile(u.id)}>
            <Avatar p={u} size={46} />
          </button>
          <div className="grow">
            <button onClick={() => profile(u.id)}>
              <Name p={u} />
            </button>
            <small className="row" suppressHydrationWarning>
              {store === start ? "منذ 12 دقيقة" : ago(p.time)} <i />{" "}
              <Globe2 size={14} />
            </small>
          </div>
          <button
            aria-label="خيارات المنشور"
            onClick={() => open("خيارات المنشور", p.id)}
          >
            <Ellipsis />
          </button>
        </div>
        {p.text && (
          <div className="text" dir="auto">
            {p.text.split(/(#[\p{L}\p{N}_]+)/gu).map((s, i) =>
              s.startsWith("#") ? (
                <button key={i} onClick={() => search(s)}>
                  {s}
                </button>
              ) : (
                s
              ),
            )}
          </div>
        )}
        {p.media &&
          (p.video ? (
            <Media item={p} />
          ) : (
            <button className="photo" onClick={() => open("صورة", p.id)}>
              <Media item={p} />
            </button>
          ))}
        {p.poll?.map((x, i) => (
          <button
            key={i}
            className={
              "vote " +
              (mine("vote", p.id)[0]?.text === String(i) ? "chosen" : "")
            }
            onClick={() => add("vote", p.id, String(i))}
          >
            {x}
            <span>{votes.filter((v) => v.text === String(i)).length} صوت</span>
          </button>
        ))}
        <div className="actions row">
          <button
            aria-label="إعجاب"
            className={has("like", p.id) ? "liked" : ""}
            onClick={() => toggle("like", p.id)}
          >
            <Heart fill={has("like", p.id) ? "currentColor" : "none"} />
            {(p.likes || 0) + list("like", p.id).length}
          </button>
          <button
            aria-label="التعليقات"
            onClick={() =>
              view === "المنشور"
                ? document.getElementById("reply" + p.id)?.focus()
                : C(expanded ? "" : p.id)
            }
          >
            <MessageCircle />
            {replies.length}
          </button>
          <button
            aria-label="إعادة نشر"
            className={has("repost", p.id) ? "purple" : ""}
            onClick={() => {
              toggle("repost", p.id);
              toast(
                has("repost", p.id)
                  ? "أُلغيت إعادة النشر"
                  : "تمت إعادة النشر في ملفك",
              );
            }}
          >
            <Repeat2 />
            {(p.shares || 0) + list("repost", p.id).length}
          </button>
          <button aria-label="مشاركة" onClick={() => open("مشاركة", p.id)}>
            <Share2 />
          </button>
          <button
            aria-label="حفظ"
            className={has("save", p.id) ? "purple" : ""}
            onClick={() => toggle("save", p.id)}
          >
            <Bookmark fill={has("save", p.id) ? "currentColor" : "none"} />
          </button>
        </div>
        {expanded && (
          <div className="replies">
            {replies.map((r) => (
              <div className="row" key={r.id}>
                <Avatar p={person(r.uid)} size={32} />
                <span className="grow">
                  <Name p={person(r.uid)} />
                  {r.text}
                </span>
                {r.uid === me.id && (
                  <button
                    onClick={() => api({ action: "delete", target: r.id })}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
            ))}
            <form
              className="row"
              onSubmit={async (e) => {
                e.preventDefault();
                const el = e.currentTarget;
                if (await add("comment", p.id, el.reply.value)) el.reset();
              }}
            >
              <input
                id={"reply" + p.id}
                name="reply"
                placeholder="اكتب تعليقًا..."
                required
              />
              <button aria-label="إرسال" className="purple">
                <Send />
              </button>
            </form>
          </div>
        )}
      </article>
    );
  }
  return (
    <div className={"app " + (dark ? "dark" : "")}>
      <header>
        <div className="wrap bar">
          <div className="brandarea">
            <button className="mobile" onClick={() => open("القائمة")}>
              <Menu />
            </button>
            <button className="brand" dir="ltr" onClick={() => go()}>
              <svg viewBox="0 0 48 48" width="43">
                <defs>
                  <linearGradient id="logo" x2="1" y2="1">
                    <stop stopColor="#925bff" />
                    <stop offset="1" stopColor="#5138eb" />
                  </linearGradient>
                </defs>
                <circle
                  cx="24"
                  cy="24"
                  r="17"
                  stroke="url(#logo)"
                  strokeWidth="8"
                  fill="none"
                />
                <path
                  d="M9 38Q-7 44 23 23T40 12Q49 6 47 14Q43 25 9 38"
                  fill="url(#logo)"
                  stroke="white"
                  strokeWidth="1.6"
                />
              </svg>
              Orvyn
            </button>
          </div>
          <form
            className="search row"
            onSubmit={(e) => {
              e.preventDefault();
              search(query);
            }}
          >
            <Search size={21} />
            <input
              placeholder="ابحث في Orvyn..."
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
            {query && (
              <button type="button" onClick={() => go()}>
                <X size={17} />
              </button>
            )}
          </form>
          <div className="barbuttons row">
            <button
              aria-label="الحساب"
              className="account"
              onClick={() => open("الحساب")}
            >
              <ChevronDown size={16} />
              <Avatar p={me} size={40} />
            </button>
            <span />
            <button aria-label="الإشعارات" onClick={() => go("الإشعارات")}>
              <Bell />
              {(notifications.some((e) => e.time > read) || !read) && <i />}
            </button>
            <button aria-label="الرسائل" onClick={() => go("الرسائل")}>
              <Mail />
              {messages.some((m) => m.uid !== me.id && !has("read", m.id)) && (
                <i />
              )}
            </button>
            <button aria-label="المظهر" onClick={theme}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <button className="mobile" onClick={() => search("")}>
              <Search />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <aside className="right">{navigation}</aside>
        <div className={view === "ريلز" ? "feed reels" : "feed"}>
          {home ? (
            <>
              <section className="stories card">
                <div ref={tray} className="tray">
                  <button onClick={() => open("إضافة قصة")}>
                    <span className="own">
                      <Avatar p={me} size={64} />
                      <b>
                        <Plus size={16} />
                      </b>
                    </span>
                    قصتك
                  </button>
                  {stories.map((e) => (
                    <button key={e.id} onClick={() => open("قصة", e.id)}>
                      <span className="storyring">
                        <Avatar p={person(e.uid)} size={62} />
                      </span>
                      {person(e.uid).name.split(" ")[0]}
                    </button>
                  ))}
                </div>
                <button
                  className="slide"
                  aria-label="المزيد من القصص"
                  onClick={() => {
                    const t = tray.current!;
                    t.scrollBy({
                      left:
                        Math.abs(t.scrollLeft) + t.clientWidth >=
                        t.scrollWidth - 4
                          ? 900
                          : -280,
                      behavior: "smooth",
                    });
                  }}
                >
                  <ChevronLeft size={18} />
                </button>
              </section>
              {composer()}
              <div className="tabs">
                {tabs.map(([n, I], i) => (
                  <button
                    key={n}
                    onClick={() => T(i)}
                    className={tab === i ? "selected" : ""}
                  >
                    <I size={19} />
                    {n}
                  </button>
                ))}
                <button
                  aria-label="تخصيص الخلاصة"
                  onClick={() => open("البوصلة")}
                >
                  <SlidersHorizontal size={19} />
                </button>
              </div>
            </>
          ) : (
            <div className="card title">
              <button onClick={() => go()}>
                <ArrowRight />
              </button>
              <h2>{view === "مجتمع" ? group?.text : view}</h2>
              {view === "ريلز" && (
                <button
                  className="primary"
                  onClick={() => open("منشور جديد", "reel")}
                >
                  إضافة فيديو
                </button>
              )}
            </div>
          )}
          <Rooms {...{ me, person, open, view, modal, selected }} />
          {view === "البحث" && (
            <div className="card padded">
              <input
                placeholder="ابحث عن أشخاص أو منشورات"
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              {users
                .filter((p) => match(p.name + " " + p.handle))
                .slice(0, 5)
                .map((p) => userRow(p))}
              {groups
                .filter((g) => match(g.text))
                .map((g) => (
                  <button
                    className="line"
                    key={g.id}
                    onClick={() => go("مجتمع", g.id)}
                  >
                    <UsersRound />
                    {g.text}
                  </button>
                ))}
            </div>
          )}
          {view === "استكشاف" && (
            <div className="card padded">
              <button
                className="line purple"
                onClick={() => open("أشخاص بالقرب منك")}
              >
                <MapPin />
                أشخاص بالقرب منك
              </button>
              <h3>الرائج الآن</h3>
              {trendList(7)}
              <button
                className="line purple"
                onClick={() => open("اقتراحات المتابعة")}
              >
                اكتشف حسابات جديدة
                <ChevronLeft />
              </button>
            </div>
          )}
          {view === "مجتمع" && group && (
            <>
              <div className="card padded row">
                <img
                  className="thumb"
                  src={group.media || "/city.jpg"}
                  alt=""
                />
                <b className="grow">
                  {list("join", focus).length +
                    (focus.length === 2
                      ? 1260 - list("join", "left" + focus).length
                      : 1)}{" "}
                  عضو
                </b>
                {group.uid !== me.id && (
                  <button
                    className="primary"
                    onClick={() =>
                      toggle(
                        "join",
                        focus.length === 2 && Number(focus[1]) < 3
                          ? "left" + focus
                          : focus,
                      )
                    }
                  >
                    {joined.includes(group) ? "مغادرة" : "انضمام"}
                  </button>
                )}
              </div>
              {joined.includes(group) && composer()}
            </>
          )}
          {view === "الملف الشخصي" && (
            <div className="card padded bio">
              <Avatar p={active} size={88} />
              <Name p={active} />
              <small dir="ltr">@{active.handle}</small>
              <p>{active.bio}</p>
              {active.city && <span>{active.city}</span>}
              <div className="row">
                {active.id === me.id ? (
                  <>
                    <button
                      className="primary"
                      onClick={() => open("تعديل الملف الشخصي")}
                    >
                      تعديل الملف
                    </button>
                    <button onClick={() => open("أتابعهم")}>أتابعهم</button>
                  </>
                ) : (
                  <>
                    {followBtn(active.id)}
                    <button
                      className="line"
                      onClick={() => open("محادثة", active.id)}
                    >
                      <Mail />
                      رسالة
                    </button>
                    <button onClick={() => toggle("block", active.id)}>
                      {has("block", active.id) ? "إلغاء الحظر" : "حظر"}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {view === "بث مباشر" ? null : [
              "المجتمعات",
              "الرسائل",
              "الإشعارات",
              "الإعدادات",
            ].includes(view) ? (
            <div className="card padded">
              {view === "المجتمعات" && (
                <>
                  <button
                    className="primary"
                    onClick={() => open("إنشاء مجتمع")}
                  >
                    <Plus />
                    إنشاء مجتمع
                  </button>
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      className="line"
                      onClick={() => go("مجتمع", g.id)}
                    >
                      <img
                        className="thumb"
                        src={g.media || "/city.jpg"}
                        alt=""
                      />
                      <b className="grow">{g.text}</b>
                      {joined.includes(g) ? "عضو" : "استكشف"}
                      <ChevronLeft />
                    </button>
                  ))}
                </>
              )}
              {view === "الرسائل" && (
                <>
                  <button
                    className="primary"
                    onClick={() => open("رسالة جديدة")}
                  >
                    <PenLine />
                    رسالة جديدة
                  </button>
                  {Array.from(
                    new Set(
                      messages.map((m) => (m.uid === me.id ? m.target : m.uid)),
                    ),
                  ).map((id) => (
                    <button
                      className="line"
                      key={id}
                      onClick={() => open("محادثة", id)}
                    >
                      <Avatar p={person(id)} />
                      <span>
                        <Name p={person(id)} />
                        <small>
                          {
                            messages.find(
                              (m) => m.uid === id || m.target === id,
                            )?.text
                          }
                        </small>
                      </span>
                    </button>
                  ))}
                  {!messages.length && (
                    <p>لا توجد رسائل بعد. ابدأ محادثة جديدة.</p>
                  )}
                </>
              )}
              {view === "الإشعارات" && (
                <>
                  {notifications.map((e) => (
                    <button
                      className="line"
                      key={e.id}
                      onClick={() =>
                        e.kind === "follow"
                          ? profile(e.uid)
                          : go("المنشور", e.target)
                      }
                    >
                      <Avatar p={person(e.uid)} />
                      {person(e.uid).name}{" "}
                      {e.kind === "follow"
                        ? "بدأ بمتابعتك"
                        : e.kind === "like"
                          ? "أعجب بمنشورك"
                          : e.kind === "comment"
                            ? "علّق على منشورك"
                            : "أعاد نشر منشورك"}
                    </button>
                  ))}
                  <button className="line" onClick={() => open("البوصلة")}>
                    <Sparkles />
                    مرحبًا بك في Orvyn! اضبط بوصلتك لتخصيص صفحتك.
                  </button>
                </>
              )}
              {view === "الإعدادات" && (
                <>
                  <button className="line" onClick={() => open("الحساب")}>
                    <UserRound />
                    إدارة الحساب
                  </button>
                  <button
                    className="line"
                    onClick={() => open("لوحة الإحصاءات")}
                  >
                    <ChartNoAxesColumn />
                    لوحة الإحصاءات
                  </button>
                  <button
                    className="line"
                    onClick={() => open("تعديل الملف الشخصي")}
                  >
                    <PenLine />
                    الملف الشخصي والخصوصية
                  </button>
                  <button className="line" onClick={theme}>
                    {dark ? <Sun /> : <Moon />}تفعيل المظهر{" "}
                    {dark ? "الفاتح" : "الداكن"}
                  </button>
                  <button className="line" onClick={() => open("البوصلة")}>
                    <Compass />
                    تفضيلات الخلاصة
                  </button>
                  <button
                    className="line liked"
                    onClick={() => open("حذف الحساب")}
                  >
                    <Trash2 />
                    حذف الحساب
                  </button>
                  {mine("block").map((r) => (
                    <button
                      className="line"
                      key={r.id}
                      onClick={() => toggle("block", r.target)}
                    >
                      إلغاء حظر {person(r.target).name}
                    </button>
                  ))}
                  {mine("hide").map((r) => (
                    <button
                      className="line"
                      key={r.id}
                      onClick={() => toggle("hide", r.target)}
                    >
                      إظهار المنشور:{" "}
                      {posts
                        .concat(list("post"))
                        .find((p) => p.id === r.target)
                        ?.text.slice(0, 35)}
                    </button>
                  ))}
                </>
              )}
            </div>
          ) : (
            <>
              {show.map(post)}
              {!show.length && (
                <div className="card padded empty">
                  {view === "ريلز"
                    ? "أضف أول مقطع فيديو"
                    : view === "المحفوظات"
                      ? "احفظ منشورًا للعودة إليه هنا"
                      : "لا توجد منشورات هنا بعد"}
                </div>
              )}
            </>
          )}
        </div>
        <aside className="left">
          {compass}
          <section className="card side">
            <div className="heading">
              <h3>
                <TrendingUp />
                الرائج الآن
              </h3>
              <button onClick={() => go("استكشاف")}>عرض الكل</button>
            </div>
            {trendList()}
          </section>
          <section className="card side">
            <div className="heading">
              <h3>
                <UserPlus />
                اقتراحات متابعة
              </h3>
              <button onClick={() => open("اقتراحات المتابعة")}>
                عرض الكل
              </button>
            </div>
            {suggested.slice(0, 3).map((p) => userRow(p))}
          </section>
        </aside>
      </main>
      <nav className="bottom">
        {[House, Compass, Plus, UsersRound, Menu].map((I, i) => (
          <button
            key={i}
            aria-label={
              ["الرئيسية", "استكشاف", "إنشاء", "المجتمعات", "القائمة"][i]
            }
            className={i === 2 ? "primary" : ""}
            onClick={() =>
              i === 2
                ? open("منشور جديد")
                : i === 4
                  ? open("القائمة")
                  : go(["الرئيسية", "استكشاف", "", "المجتمعات"][i])
            }
          >
            <I />
          </button>
        ))}
      </nav>
      {modal && modal !== "اتصال" && (
        <Dialogs
          key={modal + selected}
          {...{
            store,
            modal,
            selected,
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
            group: view === "مجتمع" ? focus : "",
          }}
        />
      )}
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}
