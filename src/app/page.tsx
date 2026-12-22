"use client";
import { useState, useEffect, useRef } from "react";
import {
  House,
  Compass,
  Clapperboard,
  UsersRound,
  Bookmark,
  UserRound,
  Settings,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Bell,
  MessageCircle,
  Moon,
  Sun,
  Sparkles,
  SlidersHorizontal,
  Image as Pic,
  Video,
  ChartNoAxesColumn,
  Send,
  TrendingUp,
  ArrowLeft,
  ArrowRight,
  X,
  Menu,
  LogOut,
  Globe,
  Clock3,
  Radio,
} from "lucide-react";
import { Logo, Lang, Locale, useT, Act } from "./widgets";
import { Auth } from "./auth";
import Reset from "./reset";
import {
  defaults,
  groups,
  groupImg,
  samples,
  stories,
  demo,
  guest,
  Person,
  Item,
} from "./data";
import { Avatar, UserName, Post, Open } from "./posts";
import { Live } from "./live";
import { Panels } from "./panels";
const initial = {
  id: "",
  users: [] as Person[],
  list: [] as Item[],
  prefs: defaults,
  email: "",
  devices: [] as { id: string; agent: string; current: number }[],
  verified: false,
  twoFactor: false,
  provider: "email",
};
export default function Page() {
  const [lang, set] = useState(0);
  useEffect(() => {
    set(Number(localStorage.lang) || 0);
  }, []);
  useEffect(() => {
    document.documentElement.dir = lang ? "ltr" : "rtl";
    document.documentElement.lang = ["ar", "en", "fr"][lang];
  }, [lang]);
  return (
    <Locale.Provider value={lang}>
      <App
        lang={lang}
        setLang={(n) => {
          set(n);
          localStorage.lang = n;
        }}
      />
    </Locale.Provider>
  );
}
function App({
  lang,
  setLang,
}: {
  lang: number;
  setLang: (i: number) => void;
}) {
  const t = useT(),
    [data, put] = useState(initial),
    [page, route] = useState("home"),
    [target, focus] = useState(""),
    [modal, dialog] = useState(""),
    [id, select] = useState(""),
    [dark, theme] = useState(false),
    [query, search] = useState(""),
    [tab, switchTab] = useState(0),
    [msg, notify] = useState(""),
    [drop, menu] = useState(""),
    [local, store] = useState<Item[]>([]),
    [prefs, tune] = useState(defaults),
    [seen, read] = useState(0),
    [hidden, hide] = useState<string[]>([]),
    [code, setCode] = useState("");
  const keepModal = useRef(false),
    tray = useRef<HTMLDivElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    seq = useRef(0);
  const toast = (text: string) => {
    notify(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3500);
  };
  async function refresh() {
    const n = ++seq.current;
    try {
      const res = await fetch("/api/social", { cache: "no-store" });
      if (!res.ok) throw Error();
      const json = await res.json();
      if (seq.current === n) put(json);
    } catch {
      if (n === 1)
        toast(
          t("تعذّر الاتصال بالخادم", "Connection failed", "Échec de connexion"),
        );
    }
  }
  function loadPath() {
    const url = new URL(location.href);
    route(
      url.pathname === "/login"
        ? "login"
        : url.pathname === "/register"
          ? "register" : url.pathname === "/forgot" ? "forgot"
          : url.searchParams.has("post")
            ? "single"
            : url.searchParams.get("view") || "home",
    );
    focus(url.searchParams.get("post") || url.searchParams.get("id") || "");
    if (!keepModal.current) dialog("");
    else keepModal.current = false;
    menu("");
    const via = url.searchParams.get("auth");
    if (via) {
      history.replaceState({}, "", location.pathname);
      toast(
        t(
          via === "google"
            ? "تم تسجيل الدخول عبر Google"
            : "تم تسجيل الدخول عبر Apple",
          via === "google"
            ? "Signed in with Google"
            : "Signed in with Apple",
          via === "google"
            ? "Connecté avec Google"
            : "Connecté avec Apple",
        ),
      );
    }
  }
  useEffect(() => {
    loadPath();
    refresh();
    theme(localStorage.dark === "1");
    store(JSON.parse(localStorage.visitor || "[]"));
    tune(JSON.parse(localStorage.prefs || "[50,50,50]"));
    read(+localStorage.seen || 0);
    const tick = setInterval(refresh, 4000);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dialog("");
        menu("");
      }
    };
    window.addEventListener("popstate", loadPath);
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(tick);
      window.removeEventListener("popstate", loadPath);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const go: Open = (where, value = "") => {
    history.pushState(
      {},
      "",
      where === "home"
        ? "/"
        : ["register", "login"].includes(where)
          ? "/" + where
          : "/?view=" + where + "&id=" + encodeURIComponent(value),
    );
    loadPath();
    search(where === "search" ? value : "");
    switchTab(0);
    window.scrollTo(0, 0);
  };
  const me = data.users.find((u) => u.id === data.id) || guest,
    anon = me === guest,
    users = [...data.users, ...samples],
    person = (uid: string) => users.find((u) => u.id === uid) || guest,
    list = anon ? [...local, ...data.list] : data.list;
  const close = () => dialog("");
  const open: Open = (name, value = "") => {
    menu("");
    if (
      anon &&
      [
        "post",
        "story",
        "reel",
        "image",
        "video",
        "poll",
        "account",
        "group",
        "dm",
        "chat",
        "call",
        "voice",
        "live",
      ].includes(name)
    ) {
      dialog("auth");
      return;
    }
    dialog(name);
    select(value);
    if (name === "alerts") {
      localStorage.seen = Date.now();
      read(Date.now());
    }
  };
  async function send(kind: string, extra: Record<string, unknown> = {}) {
    try {
      const out = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...extra, kind }),
      });
      if (!out.ok) return false;
      const json = await out.json().catch(() => ({}));
      if (json?.code) setCode(String(json.code));
      return true;
    } catch {
      return false;
    }
  }
  const act: Act = async (kind, b = {}) => {
    if (kind === "code" || kind === "resend") {
      if (kind === "resend") {
        const again = await send("resend");
        if (again) toast(t("أُعيد إرسال الرمز", "Code resent", "Code renvoyé"));
        return again;
      }
      const saved = code;
      setCode(String(b.target || ""));
      const done = await send(
        data.verified ? "confirm2FA" : "verifyEmail",
        { target: b.target },
      );
      if (!done) setCode(saved);
      else {
        close();
        setCode("");
        toast(t("تم التحقق بنجاح", "Verified", "Vérifié"));
        await refresh();
      }
      return done;
    }
    if (kind === "toast") { notify(String(b.text || "")); return true; }
    if (kind === "session") { await refresh(); return true; }
    if (anon && !["login", "register"].includes(kind)) {
      if (kind === "prefs") {
        localStorage.prefs = JSON.stringify(b.prefs);
        tune(b.prefs as number[]);
        return true;
      }
      if (["follow", "join", "save", "like", "vote"].includes(kind)) {
        const id = kind + ":" + b.target;
        const next = local.some((a) => a.id === id)
          ? local.filter((a) => a.id !== id)
          : [
              {
                id,
                uid: guest.id,
                kind,
                body: "",
                media: "",
                options: [],
                target: "",
                time: Date.now(),
                ...b,
              } as Item,
              ...local,
            ];
        localStorage.visitor = JSON.stringify(next);
        store(next);
        return true;
      }
      open("auth");
      return false;
    }
    try {
      const res = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...b, kind }),
      });
      const r = await res.json();
      if (!res.ok) {
        if (r.error === "login") {
          open("auth");
          return false;
        }
        toast(
          r.error === "wrong"
            ? t(
                "بيانات الدخول غير صحيحة",
                "Incorrect credentials",
                "Identifiants incorrects",
              )
            : r.error === "exists"
              ? t(
                  "البريد مستخدم بالفعل",
                  "Email already in use",
                  "Adresse déjà utilisée",
                )
              : t(
                  "تحقق من البيانات",
                  "Check the fields",
                  "Vérifiez les champs",
                ),
        );
        return false;
      }
      if (["logout", "erase"].includes(kind)) {
        put(initial);
        go("home");
      }
      await refresh();
      const meta = r as { verify?: string; twoFactor?: string | boolean };
      if (meta?.verify) setCode(meta.verify);
      else if (meta?.twoFactor && typeof meta.twoFactor === "string")
        setCode(meta.twoFactor);
      else if (meta?.twoFactor === true) setCode("");
      if (meta?.verify || meta?.twoFactor) {
        keepModal.current = true;
        open("verify");
      }
      if (kind === "register")
        toast(
          t(
            "تم إنشاء حسابك، مرحبًا بك في Orvyn",
            "Account created, welcome to Orvyn",
            "Compte créé, bienvenue sur Orvyn",
          ),
        );
      else if (kind === "login")
        toast(t("أهلًا بعودتك", "Welcome back", "Bon retour"));
      if (["post", "story", "reel"].includes(kind)) {
        toast(t("تم النشر", "Published", "Publié"));
        if (kind === "reel") go("reels");
        else if (!(page === "group" && kind === "post")) go("home");
      }
      return true;
    } catch {
      toast(t("تعذر الاتصال", "Connection failed", "Connexion impossible"));
      return false;
    }
  };
  const own = (k: string, s: string) =>
      list.some((a) => a.kind === k && a.uid === me.id && a.target === s),
    follow = (s: string) => own("follow", s),
    joined = (s: string) => own("join", s);
  const names = Array.from(
    new Set([
      ...list.filter((a) => a.kind === "group").map((a) => a.body),
      ...groups,
    ]),
  );
  const allStories = [...list.filter((a) => a.kind === "story"), ...stories],
    allPosts = [
      ...list.filter((a) => ["post", "reel"].includes(a.kind)),
      ...demo,
    ];
  const alerts = list.filter(
    (a) =>
      a.uid !== me.id &&
      ((["dm", "follow"].includes(a.kind) && a.target === me.id) ||
        (["like", "comment", "vote"].includes(a.kind) &&
          allPosts.some((p) => p.uid === me.id && p.id === a.target))),
  );
  const incoming = list.find(
    (a) =>
      a.kind === "signal" &&
      a.target === me.id &&
      a.body.startsWith('{"offer"') &&
      !hidden.includes(a.id) &&
      Date.now() - a.time < 35000 &&
      !list.some(
        (b) => b.kind === "signal" && b.time > a.time && b.body.includes(a.id),
      ),
  );
  const weights = anon ? prefs : data.prefs;
  const score = (p: Item) => {
    const i = demo.indexOf(p);
    return (
      (i === -1 ? 100 + (p.time - Date.now()) / 3600000 : 10 - i) +
      (follow(p.uid) ? weights[0] : 0) +
      (joined(p.target) ? weights[1] : 0) +
      (weights[2] - 50) * ([1, 3, 5].includes(i) ? 1 : -1)
    );
  };
  const match = (v: string) => v.toLowerCase().includes(target.toLowerCase());
  const posts = allPosts
    .filter((p) =>
      page === "single"
        ? p.id === target
        : page === "search"
          ? match(p.body + " " + person(p.uid).name + " " + p.target)
          : page === "group"
            ? p.target === target
            : page === "profile"
              ? p.uid === target
              : page === "saved"
                ? own("save", p.id)
                : page === "reels"
                  ? p.kind === "reel"
                  : page === "explore"
                    ? true
                    : page === "home" &&
                      p.kind === "post" &&
                      (tab !== 1 || follow(p.uid)),
    )
    .sort((a, b) =>
      page === "home" && tab === 0
        ? score(b) - score(a)
        : page === "explore"
          ? score(b) - score(a)
          : b.time - a.time,
    );
  const nav = [
    ["home", t("الرئيسية", "Home", "Accueil"), House],
    ["explore", t("استكشاف", "Explore", "Explorer"), Compass],
    ["reels", t("ريلز", "Reels", "Reels"), Clapperboard],
    ["live", t("بث مباشر", "Live", "En direct"), Radio],
    ["groups", t("المجتمعات", "Communities", "Communautés"), UsersRound],
    ["saved", t("المحفوظات", "Saved", "Enregistrés"), Bookmark],
    ["profile", t("الملف الشخصي", "Profile", "Profil"), UserRound],
    ["settings", t("الإعدادات", "Settings", "Paramètres"), Settings],
  ] as const;
  const home = page === "home",
    next = lang ? <ChevronRight /> : <ChevronLeft />,
    back = lang ? <ArrowLeft /> : <ArrowRight />,
    auth = ["login", "register"].includes(page),
    changeTheme = () => {
      localStorage.dark = dark ? "0" : "1";
      theme(!dark);
    };
  const add = t("إنشاء منشور", "Create post", "Créer un post"),
    filter = t("ضبط البوصلة", "Tune compass", "Réglages"),
    see = t("عرض الكل", "View all", "Voir tout"),
    suggest = t("مقترحات للمتابعة", "Who to follow", "Suggestions"),
    friend = person(target),
    topics = ["تصوير", "سفر", "طبيعة", "تصميم", "تقنية"];
  const suggestions = [
    ...data.users,
    ...[1, 2, 3, 4, 5, 6, 7, 0, 8].map((i) => samples[i]),
  ].filter((u) => u.id !== me.id);
  const row = (u: Person) => (
    <div className="between userrow" key={u.id}>
      <button className="row" onClick={() => go("profile", u.id)}>
        <Avatar user={u} />
        <div>
          <UserName user={u} />
          <small dir="ltr">@{u.id.slice(0, 12)}</small>
        </div>
      </button>
      {u.id !== me.id && (
        <button
          className={"follow " + (follow(u.id) ? "following" : "")}
          onClick={() => act("follow", { target: u.id })}
        >
          {follow(u.id)
            ? t("أتابعه", "Following", "Abonné")
            : t("متابعة", "Follow", "Suivre")}
        </button>
      )}
    </div>
  );
  const grp = (n: string) => (
    <button className="row group" key={n} onClick={() => go("group", n)}>
      <img src={groupImg[groups.indexOf(n)] || "/s10.jpg"} alt="" />
      {n}
    </button>
  );
  const right = (
    <>
      <section className="box nav">
        {nav.map(([k, label, Icon]) => (
          <button
            key={k}
            className={(page === k ? "active " : "") + "row"}
            onClick={() =>
              k === "settings"
                ? open(k)
                : k === "profile" && anon
                  ? open("auth")
                  : go(k, k === "profile" ? me.id : "")
            }
          >
            <Icon />
            {label}
            {k === "live" && <i className="redDot" />}
          </button>
        ))}
        <button className="primary" onClick={() => open("post")}>
          <Plus />
          {add}
        </button>
      </section>
      <section className="box side groups">
        <div className="between">
          <h3>{t("مجتمعاتي", "My communities", "Mes communautés")}</h3>
          <button className="link" onClick={() => go("groups")}>
            {see}
          </button>
        </div>
        {names
          .filter(
            (n) =>
              joined(n) ||
              (!list.some((a) => a.uid === me.id && a.kind === "join") &&
                groups.includes(n)),
          )
          .slice(0, 4)
          .map(grp)}
      </section>
    </>
  );
  const left = (
    <>
      <section className="compass box">
        <img src="/needle.jpg" alt="" />
        <div>
          <h3>{t("بوصلة المحتوى", "Feed compass", "Ma boussole")}</h3>
          <p>
            {t(
              "تحكّم بما يظهر في خلاصتك",
              "Shape your feed",
              "Personnalisez votre fil",
            )}
          </p>
          <button onClick={() => open("compass")}>
            <SlidersHorizontal size={16} />
            {filter}
          </button>
        </div>
      </section>
      <section className="box side">
        <div className="between">
          <h3>{suggest}</h3>
          <button className="link" onClick={() => go("people")}>
            {see}
          </button>
        </div>
        {suggestions.slice(0, 4).map(row)}
      </section>
      <section className="box side trends">
        <div className="between">
          <h3 className="row">
            <TrendingUp size={21} className="link" />
            {t("الرائج الآن", "Trending now", "Tendances")}
          </h3>
          <button className="link" onClick={() => go("explore")}>
            {see}
          </button>
        </div>
        {topics.map((n, i) => (
          <button
            key={n}
            className="between trend"
            onClick={() => go("search", "#" + n)}
          >
            <span>
              #{n}
              <small>
                {[12.5, 8.2, 6.4, 4.8, 3.2][i]}{" "}
                {t("ألف منشور", "K posts", "k posts")}
              </small>
            </span>
            <svg viewBox="0 0 68 26">
              <polyline
                fill="none"
                stroke={["#8657ff", "#10bf96", "#fa9163"][i % 3]}
                strokeWidth="2"
                points={
                  i % 2
                    ? "1,18 10,13 20,20 32,7 40,14 54,5 60,9 67,3"
                    : "1,22 10,16 17,19 31,10 38,13 50,3 58,10 67,4"
                }
              />
            </svg>
          </button>
        ))}
      </section>
    </>
  );
  const searchBox = (
    <form
      className="search row"
      onSubmit={(e) => {
        e.preventDefault();
        if (query.trim()) go("search", query.trim());
      }}
    >
      <Search size={21} />
      <input
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder={t(
          "ابحث في Orvyn...",
          "Search Orvyn...",
          "Rechercher sur Orvyn...",
        )}
      />
      {query && (
        <button type="button" onClick={() => search("")}>
          <X size={17} />
        </button>
      )}
    </form>
  );
  return (
    <div className={dark ? "app night" : "app"}>
      {msg && <div className="toast">{msg}</div>}
      {auth ? (
        <Auth set={setLang} go={go} act={act} register={page === "register"} />
      ) : page === "forgot" ? (
        <Reset go={go} act={act} set={setLang} />
      ) : (
        <>
          <header>
            <div className="layout">
              <div className="row">
                <button className="mobile" onClick={() => open("nav")}>
                  <Menu />
                </button>
                <button onClick={() => go("home")}>
                  <Logo />
                </button>
              </div>
              {searchBox}
              <div className="account row">
                <button
                  aria-label="Search"
                  className="mobile"
                  onClick={() => open("search")}
                >
                  <Search />
                </button>
                {[
                  [MessageCircle, "dm"],
                  [Bell, "alerts"],
                ].map(([Icon, k]) => {
                  const I = Icon as typeof Bell;
                  return (
                    <button
                      key={String(k)}
                      aria-label={String(k)}
                      className="round"
                      onClick={() => open(String(k))}
                    >
                      <I />
                      {alerts.some(
                        (a) =>
                          a.time > seen &&
                          (k === "dm" ? a.kind === "dm" : a.kind !== "dm"),
                      ) && <i />}
                    </button>
                  );
                })}
                <button
                  className="round theme"
                  aria-label="Theme"
                  onClick={changeTheme}
                >
                  {dark ? <Sun /> : <Moon />}
                </button>
                <span className="vline" />
                {anon && (
                  <>
                    <button
                      className="ghostBtn deskOnly"
                      onClick={() => go("login")}
                    >
                      {t("دخول", "Log in", "Connexion")}
                    </button>
                    <button
                      className="primary xs deskOnly"
                      onClick={() => go("register")}
                    >
                      {t("إنشاء حساب", "Sign up", "Inscription")}
                    </button>
                    <button
                      className="primary xs mobOnly"
                      onClick={() => go("login")}
                    >
                      {t("دخول", "Log in", "Connexion")}
                    </button>
                  </>
                )}
                <button
                  className={"row accountBtn" + (anon ? " guestBtn" : "")}
                  onClick={() => menu(drop ? "" : "profile")}
                  aria-label={t("القائمة", "Menu", "Menu")}
                >
                  {anon ? (
                    <span className="guestIcon">
                      <UserRound />
                    </span>
                  ) : (
                    <Avatar user={me} />
                  )}
                  <ChevronDown size={16} />
                </button>
              </div>
            </div>
          </header>
          {drop && (
            <div className="dismiss" onClick={() => menu("")}>
              <div className="layout">
                <div
                  className="box dropdown stack"
                  onClick={(e) => e.stopPropagation()}
                >
                  {anon ? (
                    <>
                      <button className="primary" onClick={() => go("login")}>
                        {t("تسجيل الدخول", "Log in", "Connexion")}
                      </button>
                      <button onClick={() => go("register")}>
                        {t("إنشاء حساب", "Sign up", "Inscription")}
                      </button>
                      <button onClick={() => open("settings")}>
                        {t("الإعدادات", "Settings", "Paramètres")}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="row"
                        onClick={() => go("profile", me.id)}
                      >
                        <Avatar user={me} />
                        <span>{me.name}</span>
                      </button>
                      <button onClick={() => open("account")}>
                        {t("تعديل الملف", "Edit profile", "Modifier le profil")}
                      </button>
                      <button onClick={() => open("dm")}>
                        {t("الرسائل", "Messages", "Messages")}
                      </button>
                      <button onClick={() => go("saved")}>
                        {t("المحفوظات", "Saved", "Enregistrés")}
                      </button>
                      <button onClick={() => go("groups")}>
                        {t("المجتمعات", "Communities", "Communautés")}
                      </button>
                      <button onClick={() => open("settings")}>
                        {t("الإعدادات", "Settings", "Paramètres")}
                      </button>
                      <button className="row" onClick={() => act("logout")}>
                        <LogOut size={18} />
                        {t("تسجيل الخروج", "Log out", "Déconnexion")}
                      </button>
                    </>
                  )}
                  <Lang set={setLang} />
                  <button onClick={changeTheme}>
                    {dark
                      ? t("الوضع الفاتح", "Light mode", "Mode clair")
                      : t("الوضع الداكن", "Dark mode", "Mode sombre")}
                  </button>
                </div>
              </div>
            </div>
          )}
          <main className="layout">
            <aside className="rail">{right}</aside>
            <section className="feed">
              {home ? (
                <>
                  <div className="storywrap">
                    <div className="tray" ref={tray}>
                      <button
                        className="story newstory"
                        onClick={() => open("story")}
                      >
                        <img src={me.avatar} alt="" />
                        <span>
                          <Plus size={23} />
                        </span>
                        <b>{t("قصتك", "Your story", "Votre story")}</b>
                      </button>
                      {allStories.map((s) => (
                        <button
                          className="story"
                          key={s.id}
                          onClick={() => open("watch", s.id)}
                        >
                          {s.media.endsWith("mp4") ? (
                            <video muted src={s.media} />
                          ) : (
                            <img src={s.media} alt="" />
                          )}
                          <span>
                            <Avatar user={person(s.uid)} />
                          </span>
                          <b>{person(s.uid).name.split(" ")[0]}</b>
                        </button>
                      ))}
                    </div>
                    <button
                      aria-label="Next stories"
                      className="scrollstories"
                      onClick={() => {
                        const a = tray.current!;
                        a.scrollBy({
                          left:
                            Math.abs(a.scrollLeft) + a.clientWidth >=
                            a.scrollWidth - 4
                              ? (lang ? -1 : 1) * a.scrollWidth
                              : (lang ? 1 : -1) * a.clientWidth * 0.72,
                          behavior: "smooth",
                        });
                      }}
                    >
                      {next}
                    </button>
                  </div>
                  <section className="box composer">
                    <div className="row">
                      <Avatar user={me} />
                      <button className="prompt" onClick={() => open("post")}>
                        {t(
                          "ماذا يدور في بالك؟",
                          "What’s on your mind?",
                          "Exprimez-vous…",
                        )}
                      </button>
                    </div>
                    <div className="tools row">
                      <button onClick={() => open("image")}>
                        <Pic />
                        {t("صورة", "Photo", "Photo")}
                      </button>
                      <button onClick={() => open("video")}>
                        <Video />
                        {t("فيديو", "Video", "Vidéo")}
                      </button>
                      <button onClick={() => open("poll")}>
                        <ChartNoAxesColumn />
                        {t("استطلاع", "Poll", "Sondage")}
                      </button>
                      <button className="primary" onClick={() => open("post")}>
                        {t("نشر", "Post", "Publier")}
                        <Send size={17} />
                      </button>
                    </div>
                  </section>
                  <div className="tabs row">
                    {[
                      t("لك", "For you", "Pour vous"),
                      t("أتابعهم", "Following", "Abonnements"),
                      t("الأحدث", "Latest", "Récent"),
                    ].map((s, i) => (
                      <button
                        className={tab === i ? "selected" : ""}
                        key={i}
                        onClick={() => switchTab(i)}
                      >
                        {!i && <Sparkles size={18} fill="currentColor" />}
                        {s}
                      </button>
                    ))}
                    <button aria-label={filter} onClick={() => open("compass")}>
                      <SlidersHorizontal size={21} />
                    </button>
                  </div>
                </>
              ) : (
                <section className="box stack section">
                  <div className="between">
                    <button className="row" onClick={() => go("home")}>
                      {back}
                      <h2>
                        {page === "group"
                          ? target
                          : page === "people"
                            ? suggest
                            : page === "search"
                              ? query
                              : page === "single"
                                ? t("المنشور", "Post", "Publication")
                                : nav.find((a) => a[0] === page)?.[1]}
                      </h2>
                    </button>
                    {page === "groups" && (
                      <button className="primary" onClick={() => open("group")}>
                        <Plus />
                        {t("مجتمع", "Community", "Communauté")}
                      </button>
                    )}
                    {page === "reels" && (
                      <button className="primary" onClick={() => open("reel")}>
                        <Plus /> Reel
                      </button>
                    )}
                    {page === "group" && (
                      <button
                        className="primary"
                        onClick={() => act("join", { target })}
                      >
                        {joined(target)
                          ? t("مغادرة", "Leave", "Quitter")
                          : t("انضمام", "Join", "Rejoindre")}
                      </button>
                    )}
                  </div>
                  {page === "profile" && (
                    <>
                      {row(friend)}
                      <p>{friend.bio}</p>
                      <div className="row">
                        {
                          list.filter(
                            (a) => a.kind === "follow" && a.target === target,
                          ).length
                        }{" "}
                        {t("متابع", "followers", "abonnés")} · {posts.length}{" "}
                        {t("منشور", "posts", "posts")}
                      </div>
                      {target === me.id ? (
                        <button
                          className="primary"
                          onClick={() => open("account")}
                        >
                          {t(
                            "تعديل الملف",
                            "Edit profile",
                            "Modifier le profil",
                          )}
                        </button>
                      ) : (
                        !samples.includes(friend) && (
                          <button
                            className="primary"
                            onClick={() => open("chat", target)}
                          >
                            <MessageCircle />
                            {t("مراسلة", "Message", "Message")}
                          </button>
                        )
                      )}
                    </>
                  )}
                  {page === "live" && (
                    <Live {...{ me, list, act, person, open }} />
                  )}
                  {page === "groups" &&
                    names.map((n) => (
                      <div key={n} className="between">
                        {grp(n)}
                        <button
                          className="follow"
                          onClick={() => act("join", { target: n })}
                        >
                          {joined(n)
                            ? t("مغادرة", "Leave", "Quitter")
                            : t("انضمام", "Join", "Rejoindre")}
                        </button>
                      </div>
                    ))}
                  {page === "group" && (
                    <button className="link" onClick={() => open("post")}>
                      + {add}
                    </button>
                  )}
                  {page === "people" && suggestions.map(row)}
                  {page === "search" && (
                    <>
                      {users
                        .filter((u) => match(u.name + " " + u.bio + " " + u.id))
                        .map(row)}
                      {names.filter(match).map(grp)}
                    </>
                  )}
                  {page === "explore" && (
                    <>
                      <div className="row tags">
                        {topics.map((n) => (
                          <button
                            className="follow"
                            key={n}
                            onClick={() => go("search", "#" + n)}
                          >
                            #{n}
                          </button>
                        ))}
                      </div>
                      <button className="link" onClick={() => go("people")}>
                        {suggest}
                      </button>
                    </>
                  )}
                </section>
              )}
              {posts.map((p) => (
                <Post key={p.id} {...{ p, list, me, person, open, go, act }} />
              ))}
              {!posts.length &&
                !["people", "groups", "live"].includes(page) && (
                  <div className="box empty">
                    {t(
                      "لا توجد منشورات هنا بعد",
                      "No posts here yet",
                      "Aucune publication",
                    )}
                    <button className="link" onClick={() => go("explore")}>
                      {t("استكشاف", "Explore", "Explorer")}
                    </button>
                  </div>
                )}
            </section>
            <aside className="extras">{left}</aside>
          </main>
          <footer>
            {[House, Compass, Plus, Clapperboard, UserRound].map((Icon, i) => (
              <button
                key={i}
                className={i === 2 ? "primary" : ""}
                onClick={() =>
                  i === 2
                    ? open("post")
                    : i === 4 && anon
                      ? open("auth")
                      : go(
                          ["home", "explore", "", "reels", "profile"][i],
                          i === 4 ? me.id : "",
                        )
                }
              >
                <Icon />
              </button>
            ))}
          </footer>
          {incoming && !["call", "voice", "answer"].includes(modal) && (
            <div className="incoming box row">
              <Video />
              {person(incoming.uid).name}
              <button
                className="link"
                onClick={() => {
                  hide([...hidden, incoming.id]);
                  open("answer", incoming.id);
                }}
              >
                {t("قبول", "Accept", "Accepter")}
              </button>
              <button
                onClick={() => {
                  hide([...hidden, incoming.id]);
                  act("signal", {
                    target: incoming.uid,
                    body: JSON.stringify({ end: incoming.id }),
                  });
                }}
              >
                <X />
              </button>
            </div>
          )}
          {modal && (
            <Panels
              key={modal + id}
              {...{
                modal,
                id,
                close,
                open,
                go,
                act,
                me,
                person,
                users: data.users,
                list,
                allStories,
                allPosts,
                alerts,
                weights,
                devices: data.devices || [],
                code,
                setLang,
                names,
                group: page === "group" ? target : "",
                right,
                searchBox,
                changeTheme,
                dark,
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
