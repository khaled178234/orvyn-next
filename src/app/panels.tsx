import { useEffect, useRef, useState } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Laptop,
} from "lucide-react";
import { Person, Item, guest, defaults } from "./data";
import { Lang, Upload, Act, Logo, useT } from "./widgets";
import { Open, Editor, Avatar, UserName } from "./posts";
type Props = {
  modal: string;
  id: string;
  open: Open;
  close: () => void;
  act: Act;
  go: Open;
  me: Person;
  users: Person[];
  list: Item[];
  allStories: Item[];
  allPosts: Item[];
  alerts: Item[];
  person: (s: string) => Person;
  weights: number[];
  devices: { id: string; agent: string; current: number }[];
  code?: string;
  setLang: (n: number) => void;
  names: string[];
  group: string;
  right: React.ReactNode;
  searchBox: React.ReactNode;
  changeTheme: () => void;
  dark: boolean;
};
export function Panels(props: Props) {
  const {
    modal: m,
    id,
    open,
    close,
    act,
    go,
    me,
    users,
    list,
    allStories,
    allPosts,
    alerts,
    person,
    weights,
    devices,
    code,
    setLang,
    names,
    group,
    right,
    searchBox,
    changeTheme,
    dark,
  } = props;
  const t = useT(),
    [values, tune] = useState(weights),
    [body, set] = useState(""),
    [pic, file] = useState(""),
    [busy, wait] = useState(false),
    [name, rename] = useState(me.name),
    [bio, describe] = useState(me.bio);
  const chat = useRef<HTMLDivElement>(null),
    messages = list
      .filter((a) => a.kind === "dm" && (a.target === id || a.uid === id))
      .reverse();
  const story = allStories.find((a) => a.id === id),
    idx = allStories.findIndex((a) => a.id === id),
    next = (n: number) =>
      open(
        "watch",
        allStories[(idx + n + allStories.length) % allStories.length].id,
      );
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages.length]);
  useEffect(() => {
    if (m === "watch" && story && !story.media.endsWith("mp4")) {
      const timer = setTimeout(
        () => (idx === allStories.length - 1 ? close() : next(1)),
        8000,
      );
      return () => clearTimeout(timer);
    }
  }, [m, id]);
  const save = t("حفظ التغييرات", "Save changes", "Enregistrer"),
    login = t("تسجيل الدخول", "Log in", "Connexion"),
    signup = t("إنشاء حساب", "Sign up", "Inscription"),
    del = t("حذف", "Delete", "Supprimer"),
    settings = t("الإعدادات", "Settings", "Paramètres");
  const editor = [
      "post",
      "video",
      "image",
      "poll",
      "story",
      "reel",
      "edit",
    ].includes(m),
    call = ["call", "voice", "answer"].includes(m);
  const titles: Record<string, string> = {
    verify: t("تأكيد البريد الإلكتروني", "Verify email", "Vérifier l'e-mail"),
    twofa: t("التحقق بخطوتين", "Two-step", "Validation"),
    security: t("الأمان والأجهزة", "Security & devices", "Sécurité"),
    password: t(
      "تغيير كلمة المرور",
      "Change password",
      "Changer le mot de passe",
    ),
    compass: t("بوصلة المحتوى", "Feed compass", "Ma boussole"),
    settings,
    account: t("تعديل الملف الشخصي", "Edit profile", "Modifier le profil"),
    story: t(
      "إضافة قصة · 24 ساعة",
      "Add story · 24h",
      "Ajouter une story · 24h",
    ),
    reel: t("إضافة ريلز", "New reel", "Nouveau reel"),
    edit: t("تعديل المنشور", "Edit post", "Modifier le post"),
    group: t("إنشاء مجتمع", "Create community", "Créer une communauté"),
    delete: del,
    erase: t("حذف الحساب", "Delete account", "Supprimer mon compte"),
    dm: t("الرسائل", "Messages", "Messages"),
    chat: person(id).name,
    alerts: t("الإشعارات", "Notifications", "Notifications"),
    search: t("بحث", "Search", "Recherche"),
  };
  async function submit(kind: string, b: Record<string, unknown>) {
    wait(true);
    if (await act(kind, b)) close();
    wait(false);
  }
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className={
          "panel box stack " + (["watch", "photo"].includes(m) ? "viewer" : "")
        }
      >
        <div className="between">
          <h2>
            {titles[m] ||
              (editor ? (
                t("إنشاء منشور", "Create post", "Créer un post")
              ) : m === "watch" && story ? (
                person(story.uid).name
              ) : call ? (
                t("مكالمة", "Call", "Appel")
              ) : (
                <Logo />
              ))}
          </h2>
          <button className="round" onClick={close}>
            <X />
          </button>
        </div>
        {editor && (
          <Editor
            {...{
              me,
              act,
              close,
              group,
              names,
              mode: m,
              original: allPosts.find((a) => a.id === id),
            }}
          />
        )}
        {m === "nav" && (
          <>
            {right}
            <button onClick={() => open("compass")}>{titles.compass}</button>
            <Lang set={setLang} />
          </>
        )}
        {m === "search" && searchBox}
        {m === "auth" && (
          <>
            <h2>{t("انضم إلى Orvyn", "Join Orvyn", "Rejoignez Orvyn")}</h2>
            <button className="primary" onClick={() => go("login")}>
              {login}
            </button>
            <button className="link" onClick={() => go("register")}>
              {signup}
            </button>
          </>
        )}
        {m === "settings" && (
          <>
            <Lang set={setLang} />
            <button onClick={changeTheme}>
              {dark
                ? t("الوضع الفاتح", "Light mode", "Mode clair")
                : t("الوضع الداكن", "Dark mode", "Mode sombre")}
            </button>
            <button onClick={() => open("compass")}>{titles.compass}</button>
            {me === guest ? (
              <>
                <button className="primary" onClick={() => go("login")}>
                  {login}
                </button>
                <button className="link" onClick={() => go("register")}>
                  {signup}
                </button>
              </>
            ) : (
              <>
                <button onClick={() => open("account")}>
                  {titles.account}
                </button>
                <button onClick={() => open("password")}>
                  {titles.password}
                </button>
                <button onClick={() => act("logout")}>
                  {t("تسجيل الخروج", "Log out", "Déconnexion")}
                </button>
                <button onClick={() => open("security")}>
                  <ShieldCheck size={18} />
                  {titles.security}
                </button>
                <button className="liked" onClick={() => open("erase")}>
                  {titles.erase}
                </button>
              </>
            )}
          </>
        )}
        {m === "compass" && (
          <>
            <p>
              {t(
                "غيّر ترتيب المنشورات في تبويب «لك» حسب ما يهمك.",
                "Adjust ranking in your For you feed.",
                "Ajustez le classement du fil Pour vous.",
              )}
            </p>
            {[
              t("الحسابات التي تتابعها", "Following", "Abonnements"),
              t(
                "المجتمعات التي انضممت إليها",
                "Joined communities",
                "Mes communautés",
              ),
              t("التنويع واكتشاف محتوى جديد", "Discovery", "Découverte"),
            ].map((s, i) => (
              <label key={i}>
                <b className="between">
                  {s}
                  <span>{values[i]}%</span>
                </b>
                <input
                  type="range"
                  value={values[i]}
                  onChange={(e) =>
                    tune(values.map((v, j) => (i === j ? +e.target.value : v)))
                  }
                />
              </label>
            ))}
            <button
              disabled={busy}
              className="primary"
              onClick={() => submit("prefs", { prefs: values })}
            >
              {save}
            </button>
            <button onClick={() => tune(defaults)}>
              {t("إعادة الضبط", "Reset", "Réinitialiser")}
            </button>
          </>
        )}
        {m === "password" && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              submit(
                "password",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <input
              type="password"
              required
              minLength={8}
              name="password"
              autoComplete="current-password"
              placeholder={t(
                "كلمة المرور الحالية",
                "Current password",
                "Mot de passe actuel",
              )}
            />
            <input
              type="password"
              required
              minLength={8}
              name="next"
              autoComplete="new-password"
              placeholder={t(
                "كلمة المرور الجديدة · ٨ أحرف على الأقل",
                "New password · 8+ characters",
                "Nouveau mot de passe · 8 caractères min.",
              )}
            />
            <small>
              {t(
                "سيتم تسجيل الخروج من الأجهزة الأخرى",
                "Other devices will be signed out",
                "Les autres appareils seront déconnectés",
              )}
            </small>
            <button disabled={busy} className="primary">
              {save}
            </button>
          </form>
        )}
        {m === "account" && (
          <>
            <Avatar user={me} />
            <Upload mode="image" value={pic} set={file} loading={wait} />
            <input
              value={name}
              maxLength={40}
              onChange={(e) => rename(e.target.value)}
            />
            <textarea
              value={bio}
              maxLength={240}
              placeholder={t("نبذة عنك", "Bio", "Bio")}
              onChange={(e) => describe(e.target.value)}
            />
            <button
              disabled={busy || !name.trim()}
              className="primary"
              onClick={() => submit("profile", { media: pic, name, body: bio })}
            >
              {save}
            </button>
          </>
        )}
        {m === "group" && (
          <>
            <input
              autoFocus
              value={body}
              onChange={(e) => set(e.target.value)}
              maxLength={60}
              placeholder={t(
                "اسم المجتمع",
                "Community name",
                "Nom de la communauté",
              )}
            />
            <button
              className="primary"
              disabled={!body.trim() || names.includes(body.trim()) || busy}
              onClick={async () => {
                wait(true);
                if (await act("group", { body })) {
                  await act("join", { target: body.trim() });
                  go("group", body.trim());
                }
                wait(false);
              }}
            >
              {titles.group}
            </button>
          </>
        )}
        {["delete", "erase"].includes(m) && (
          <>
            <p>
              {t(
                "هل أنت متأكد؟ لا يمكن التراجع عن هذا الإجراء.",
                "Confirm? This cannot be undone.",
                "Confirmer ? Action irréversible.",
              )}
            </p>
            {m === "erase" && (
              <input
                type="password"
                value={body}
                onChange={(e) => set(e.target.value)}
                placeholder={t("كلمة المرور", "Password", "Mot de passe")}
              />
            )}
            <button
              className="primary danger"
              disabled={busy}
              onClick={() => submit(m, { target: id, password: body })}
            >
              {del}
            </button>
          </>
        )}
        {(m === "security" || m === "verify" || m === "twofa") &&
          (m === "security" ? (
            <div className="stack">
              <div className="between sec">
                <div>
                  <b className="row">
                    <ShieldCheck size={17} />
                    {t("البريد الإلكتروني", "Email", "E-mail")}
                  </b>
                  <small dir="ltr">{me === guest ? "" : me.name}</small>
                </div>
                <button className="follow" onClick={() => open("verify")}>
                  {t("تأكيد الآن", "Verify now", "Vérifier")}
                </button>
              </div>
              <div className="between sec">
                <div>
                  <b className="row">
                    <ShieldCheck size={17} />
                    {t("التحقق بخطوتين", "Two-step verification", "Validation en deux étapes")}
                  </b>
                  <small>
                    {t(
                      "رمز إضافي عند كل تسجيل دخول",
                      "Extra code at every sign-in",
                      "Code à chaque connexion",
                    )}
                  </small>
                </div>
                <button className="follow" onClick={() => open("twofa")}>
                  {t("تفعيل", "Enable", "Activer")}
                </button>
              </div>
              <b className="row">
                <Laptop size={17} />
                {t("الأجهزة النشطة", "Active devices", "Appareils actifs")}
              </b>
              {devices.map((d, i) => (
                <div className="between sec" key={d.id}>
                  <div>
                    <b className="row">{i === 0 && <span className="okbadge">{t("الحالي", "Current", "Actuel")}</span>}</b>
                    <small dir="ltr">{d.agent}</small>
                    <small>{new Date(d.current).toLocaleString()}</small>
                  </div>
                  <button
                    className="follow"
                    onClick={async () => {
                      if (await act("revoke", { target: d.id })) close();
                    }}
                  >
                    {t("إبطال", "Revoke", "Révoquer")}
                  </button>
                </div>
              ))}
              <button onClick={close}>
                {t("إغلاق", "Close", "Fermer")}
              </button>
            </div>
          ) : (
            <Code
              title={
                m === "verify"
                  ? t("رمز تأكيد البريد الإلكتروني", "Email verification code", "Code de vérification")
                  : t("رمز التحقق بخطوتين", "Two-step code", "Code de validation")
              }
              hint={code}
              act={act}
              close={close}
            />
          ))}
        {m === "photo" && <img src={id} alt="" />}
        {m === "watch" && story && (
          <>
            <div className="watch" dir="ltr">
              <button onClick={() => next(-1)}>
                <ChevronLeft />
              </button>
              {story.media.endsWith("mp4") ? (
                <video
                  autoPlay
                  playsInline
                  controls
                  src={story.media}
                  onEnded={() => next(1)}
                />
              ) : (
                <img src={story.media} alt="" />
              )}
              <button onClick={() => next(1)}>
                <ChevronRight />
              </button>
            </div>
            <p>{story.body}</p>
            {story.uid === me.id && (
              <button className="liked" onClick={() => open("delete", id)}>
                {del}
              </button>
            )}
          </>
        )}
        {m === "alerts" &&
          (alerts.length ? (
            alerts.map((a) => (
              <button
                className="row"
                key={a.id}
                onClick={() =>
                  a.kind === "dm"
                    ? open("chat", a.uid)
                    : a.kind === "follow"
                      ? go("profile", a.uid)
                      : go("single", a.target)
                }
              >
                <Avatar user={person(a.uid)} />
                {person(a.uid).name} ·{" "}
                {
                  {
                    dm: t("رسالة", "Message", "Message"),
                    like: t(
                      "أعجب بمنشورك",
                      "Liked your post",
                      "A aimé votre post",
                    ),
                    comment: t("تعليق", "Comment", "Commentaire"),
                    vote: t("تصويت", "Vote", "Vote"),
                    follow: t("بدأ بمتابعتك", "Followed you", "Vous suit"),
                  }[a.kind]
                }
              </button>
            ))
          ) : (
            <p>
              {t(
                "لا توجد إشعارات بعد",
                "No notifications yet",
                "Aucune notification",
              )}
            </p>
          ))}
        {m === "dm" && (
          <>
            {users.length < 2 && (
              <p>
                {t(
                  "ستظهر الحسابات المسجلة هنا عند انضمامها.",
                  "Other registered members will appear here.",
                  "Les autres membres inscrits apparaîtront ici.",
                )}
              </p>
            )}
            {users
              .filter((u) => u.id !== me.id)
              .map((u) => (
                <button
                  className="row"
                  key={u.id}
                  onClick={() => open("chat", u.id)}
                >
                  <Avatar user={u} />
                  <div>
                    <UserName user={u} />
                    <small>
                      {list
                        .find(
                          (a) =>
                            a.kind === "dm" &&
                            (a.uid === u.id || a.target === u.id),
                        )
                        ?.body.slice(0, 40)}
                    </small>
                  </div>
                </button>
              ))}
          </>
        )}
        {m === "chat" && (
          <>
            <div className="row">
              <Avatar user={person(id)} />
              <button className="round" onClick={() => open("call", id)}>
                <Video />
              </button>
              <button className="round" onClick={() => open("voice", id)}>
                <Phone />
              </button>
            </div>
            <div className="chat" ref={chat}>
              {messages.map((a) => (
                <p key={a.id} className={a.uid === me.id ? "mine" : ""}>
                  {a.body}
                </p>
              ))}
            </div>
            <form
              className="row"
              onSubmit={async (e) => {
                e.preventDefault();
                if (body.trim() && (await act("dm", { target: id, body })))
                  set("");
              }}
            >
              <input
                value={body}
                autoFocus
                onChange={(e) => set(e.target.value)}
                placeholder={t("اكتب رسالة", "Message", "Message")}
              />
              <button className="link">
                <Send />
              </button>
            </form>
          </>
        )}
        {call && <Call {...props} />}
      </section>
    </div>
  );
}
function Code({
  title,
  hint,
  act,
  close,
}: {
  title: string;
  hint?: string;
  act: Act;
  close: () => void;
}) {
  const t = useT(),
    [value, set] = useState(""),
    [busy, wait] = useState(false),
    [help, tip] = useState(hint);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        const done = await act("code", { target: value });
        wait(false);
        if (done) close();
      }}
    >
      <small>
        {t("أدخل الرمز المكوّن من ٦ أرقام", "Enter the 6-digit code", "Code à 6 chiffres")}
      </small>
      {help && <div className="demoCode" dir="ltr">{help}</div>}
      <input
        dir="ltr"
        inputMode="numeric"
        className="otp"
        maxLength={6}
        required
        value={value}
        onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
        placeholder="••••••"
      />
      <small>{title}</small>
      <button className="primary" disabled={busy}>
        {t("تأكيد", "Confirm", "Confirmer")}
      </button>
      <button
        type="button"
        className="link"
        onClick={async () => {
          if (await act("resend")) tip(hint || "");
        }}
      >
        {t("إعادة إرسال الرمز", "Resend code", "Renvoyer le code")}
      </button>
      <button type="button" onClick={close}>
        {t("إغلاق", "Close", "Fermer")}
      </button>
    </form>
  );
}

function Call({ list, id, modal, act, close, person }: Props) {
  const t = useT(),
    incoming = modal === "answer",
    offer = list.find((a) => a.id === id),
    uid = incoming ? offer?.uid || "" : id,
    video = incoming
      ? !!JSON.parse(offer?.body || "{}").video
      : modal === "call";
  const local = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    pc = useRef<RTCPeerConnection | null>(null),
    [status, change] = useState(0),
    [mic, mute] = useState(true),
    [cam, show] = useState(video),
    [tag, mark] = useState(incoming ? id : "");
  useEffect(() => {
    let alive = true;
    async function run() {
      try {
        const link = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        });
        pc.current = link;
        const media = await navigator.mediaDevices.getUserMedia({
          video,
          audio: true,
        });
        if (!alive) {
          media.getTracks().forEach((a) => a.stop());
          return;
        }
        stream.current = media;
        if (local.current) local.current.srcObject = media;
        media.getTracks().forEach((a) => link.addTrack(a, media));
        link.ontrack = (e) => {
          if (remote.current) remote.current.srcObject = e.streams[0];
        };
        link.onconnectionstatechange = () => {
          if (link.connectionState === "connected") change(1);
          if (["failed", "disconnected"].includes(link.connectionState))
            change(2);
        };
        if (incoming)
          await link.setRemoteDescription(JSON.parse(offer!.body).offer);
        await link.setLocalDescription(
          incoming ? await link.createAnswer() : await link.createOffer(),
        );
        await new Promise<void>((resolve) => {
          link.onicegatheringstatechange = () => {
            if (link.iceGatheringState === "complete") resolve();
          };
          setTimeout(resolve, 3500);
        });
        if (alive)
          await act("signal", {
            target: uid,
            body: JSON.stringify(
              incoming
                ? { answer: link.localDescription, tag: id }
                : { offer: link.localDescription, video },
            ),
          });
      } catch {
        change(2);
      }
    }
    run();
    return () => {
      alive = false;
      pc.current?.close();
      stream.current?.getTracks().forEach((a) => a.stop());
    };
  }, []);
  useEffect(() => {
    if (!tag) {
      const a = list.find(
        (a) =>
          a.kind === "signal" &&
          a.target === uid &&
          a.body.startsWith('{"offer"'),
      );
      if (a) mark(a.id);
      return;
    }
    for (const a of list.filter(
      (a) => a.kind === "signal" && a.uid === uid && a.body.includes(tag),
    )) {
      try {
        const signal = JSON.parse(a.body);
        if (signal.end === tag) {
          close();
          return;
        }
        if (signal.answer && pc.current?.signalingState === "have-local-offer")
          pc.current.setRemoteDescription(signal.answer).catch(() => change(2));
      } catch {}
    }
  }, [list, tag]);
  return (
    <>
      <h3>{person(uid).name}</h3>
      {!status && t("جارٍ الاتصال…", "Connecting…", "Connexion…")}
      {status === 2 &&
        t(
          "تعذر الاتصال. تحقق من الأذونات والشبكة.",
          "Check permissions and network.",
          "Vérifiez vos autorisations et le réseau.",
        )}
      <div className="call" hidden={!video}>
        <video autoPlay playsInline ref={remote} />
        <video muted playsInline autoPlay ref={local} />
      </div>
      <div className="row">
        <button
          className="round"
          onClick={() => {
            stream.current?.getAudioTracks().forEach((a) => (a.enabled = !mic));
            mute(!mic);
          }}
        >
          {mic ? <Mic /> : <MicOff />}
        </button>
        {video && (
          <button
            className="round"
            onClick={() => {
              stream.current
                ?.getVideoTracks()
                .forEach((a) => (a.enabled = !cam));
              show(!cam);
            }}
          >
            {cam ? <Video /> : <VideoOff />}
          </button>
        )}
        <button
          className="primary danger"
          onClick={() => {
            if (tag)
              act("signal", {
                target: uid,
                body: JSON.stringify({ end: tag }),
              });
            close();
          }}
        >
          <PhoneOff />
        </button>
      </div>
    </>
  );
}
