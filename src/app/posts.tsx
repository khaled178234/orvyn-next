import { useState } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  Globe2,
  Image as Pic,
  Video,
  ChartNoAxesColumn,
  Copy,
  Trash2,
  Pencil,
  Share2,
} from "lucide-react";
import { Act, Upload, useT, Verified } from "./widgets";
import { Person, Item, samples, demo } from "./data";
export type Open = (name: string, id?: string) => void;
export function Avatar({ user }: { user: Person }) {
  return <img className="avatar" src={user.avatar} alt={user.name} />;
}
export function UserName({ user }: { user: Person }) {
  return (
    <b className="row username">
      {user.name}
      {samples.includes(user) && <Verified />}
    </b>
  );
}
export function Post({
  p,
  list,
  me,
  person,
  act,
  open,
  go,
}: {
  p: Item;
  list: Item[];
  me: Person;
  person: (s: string) => Person;
  act: Act;
  open: Open;
  go: Open;
}) {
  const t = useT(),
    [comments, show] = useState(false),
    [reply, set] = useState(""),
    [menu, toggle] = useState(false),
    [copied, copy] = useState(false);
  const user = person(p.uid),
    items = list.filter((a) => a.target === p.id),
    all = (k: string) => items.filter((a) => a.kind === k),
    mine = (k: string) => all(k).find((a) => a.uid === me.id),
    i = demo.indexOf(p),
    liked = !!mine("like"),
    saved = !!mine("save"),
    vote = mine("vote"),
    votes = all("vote");
  const age = p.time
    ? Math.floor((Date.now() - p.time) / 60000)
    : [12, 32, 48, 76, 134, 180][i];
  const when =
    age < 1
      ? t("الآن", "Just now", "Maintenant")
      : age < 60
        ? t(`منذ ${age} دقيقة`, `${age} min ago`, `Il y a ${age} min`)
        : age < 1440
          ? t(
              `منذ ${Math.floor(age / 60)} س`,
              `${Math.floor(age / 60)}h ago`,
              `Il y a ${Math.floor(age / 60)} h`,
            )
          : new Date(p.time).toLocaleDateString();
  async function share() {
    const url = location.origin + "/?post=" + p.id;
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        copy(true);
        setTimeout(() => copy(false), 2000);
      }
    } catch {
      window.prompt(t("رابط المنشور", "Post link", "Lien"), url);
    }
  }
  return (
    <article className="box post">
      <div className="between">
        <button className="row" onClick={() => go("profile", user.id)}>
          <Avatar user={user} />
          <div>
            <UserName user={user} />
            <small className="row">
              {when} · <Globe2 size={13} />
            </small>
          </div>
        </button>
        <button
          className="more"
          aria-label="Menu"
          onClick={() => toggle(!menu)}
        >
          <MoreHorizontal />
        </button>
      </div>
      {menu && (
        <div className="postmenu box" onClick={() => toggle(false)}>
          <button onClick={() => act("save", { target: p.id })}>
            <Bookmark />
            {saved
              ? t("إلغاء الحفظ", "Unsave", "Retirer")
              : t("حفظ", "Save", "Enregistrer")}
          </button>
          <button onClick={share}>
            <Copy />
            {t("مشاركة", "Share", "Partager")}
          </button>
          {p.uid === me.id && (
            <>
              {p.kind === "post" && (
                <button onClick={() => open("edit", p.id)}>
                  <Pencil />
                  {t("تعديل", "Edit", "Modifier")}
                </button>
              )}
              <button onClick={() => open("delete", p.id)}>
                <Trash2 />
                {t("حذف", "Delete", "Supprimer")}
              </button>
            </>
          )}
        </div>
      )}
      {p.body && (
        <p dir="auto">
          {p.body.split(/(#[^\s#]+)/g).map((s, i) =>
            s.startsWith("#") ? (
              <button key={i} className="link" onClick={() => go("search", s)}>
                {s}
              </button>
            ) : (
              s
            ),
          )}
        </p>
      )}
      {p.media &&
        (p.media.endsWith(".mp4") ? (
          <video
            className="media"
            controls
            playsInline
            preload="metadata"
            src={p.media}
          />
        ) : (
          <button className="photo" onClick={() => open("photo", p.media)}>
            <img className="media" src={p.media} alt={p.body} />
          </button>
        ))}
      {p.options.map((o, j) => {
        const pct = Math.round(
          (100 * votes.filter((v) => v.body === o).length) /
            (votes.length || 1),
        );
        return (
          <button
            key={j}
            className="choice between"
            disabled={!!vote}
            style={{
              background: `linear-gradient(90deg,var(--soft) ${pct}%,var(--field) ${pct}%)`,
            }}
            onClick={() => act("vote", { target: p.id, body: o })}
          >
            {o}
            {vote?.body === o ? " ✓" : ""}
            {vote && <span>{pct}%</span>}
          </button>
        );
      })}
      <div className="actions row">
        <button
          aria-label="Like"
          className={liked ? "liked" : ""}
          onClick={() => act("like", { target: p.id })}
        >
          <Heart fill={liked ? "currentColor" : "none"} />
          {(i >= 0 ? [248, 87, 124, 69, 72, 131][i] : 0) + all("like").length}
        </button>
        <button aria-label="Comments" onClick={() => show(!comments)}>
          <MessageCircle />
          {all("comment").length}
        </button>
        <button aria-label="Share" onClick={share}>
          <Share2 />
          {copied && t("تم النسخ", "Copied", "Copié")}
        </button>
        <button
          aria-label="Save"
          className={saved ? "link" : ""}
          onClick={() => act("save", { target: p.id })}
        >
          <Bookmark fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      {comments && (
        <div className="comments">
          {all("comment")
            .reverse()
            .map((c) => (
              <div className="row" key={c.id}>
                <Avatar user={person(c.uid)} />
                <span>
                  <b>{person(c.uid).name}</b> {c.body}
                </span>
                {c.uid === me.id && (
                  <button onClick={() => open("delete", c.id)}>
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          <form
            className="row"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                reply.trim() &&
                (await act("comment", { body: reply, target: p.id }))
              )
                set("");
            }}
          >
            <input
              placeholder={t(
                "اكتب تعليقًا…",
                "Write a comment…",
                "Votre commentaire…",
              )}
              value={reply}
              onChange={(e) => set(e.target.value)}
            />
            <button className="link">
              <Send />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
export function Editor({
  me,
  act,
  mode,
  close,
  group,
  names,
  original,
}: {
  me: Person;
  act: Act;
  mode: string;
  close: () => void;
  group: string;
  names: string[];
  original?: Item;
}) {
  const t = useT(),
    [type, change] = useState(mode),
    [body, set] = useState(original?.body || ""),
    [media, file] = useState(""),
    [busy, wait] = useState(false),
    [target, pick] = useState(group),
    [options, update] = useState(["", ""]);
  const specialized = ["story", "reel", "edit"].includes(mode),
    poll = type === "poll";
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        if (
          await act(specialized ? mode : "post", {
            body,
            media,
            options: poll ? options : [],
            target: original?.id || target,
          })
        )
          close();
        wait(false);
      }}
    >
      <div className="row">
        <Avatar user={me} />
        <UserName user={me} />
      </div>
      <textarea
        autoFocus
        placeholder={t(
          "ماذا يدور في بالك؟",
          "What’s on your mind?",
          "Exprimez-vous…",
        )}
        maxLength={5000}
        value={body}
        onChange={(e) => set(e.target.value)}
      />
      {!specialized && (
        <div className="tools row">
          {[Pic, Video, ChartNoAxesColumn].map((Icon, i) => {
            const v = ["image", "video", "poll"][i];
            return (
              <button
                type="button"
                key={v}
                disabled={busy}
                className={type === v ? "chosen" : ""}
                onClick={() => {
                  change(type === v ? "post" : v);
                  file("");
                }}
              >
                <Icon />
                {
                  [
                    t("صورة", "Photo", "Photo"),
                    t("فيديو", "Video", "Vidéo"),
                    t("استطلاع", "Poll", "Sondage"),
                  ][i]
                }
              </button>
            );
          })}
        </div>
      )}
      {poll ? (
        <>
          {options.map((o, i) => (
            <input
              key={i}
              required
              value={o}
              placeholder={t("الخيار ", "Option ", "Choix ") + (i + 1)}
              maxLength={100}
              onChange={(e) =>
                update(options.map((a, j) => (i === j ? e.target.value : a)))
              }
            />
          ))}
          {options.length < 4 && (
            <button type="button" onClick={() => update([...options, ""])}>
              + {t("خيار", "Option", "Choix")}
            </button>
          )}
        </>
      ) : (
        !["post", "edit"].includes(type) && (
          <Upload
            loading={wait}
            value={media}
            set={file}
            mode={type === "reel" ? "video" : type}
          />
        )
      )}
      {!specialized && (
        <select value={target} onChange={(e) => pick(e.target.value)}>
          <option value="">{t("عام", "Public", "Public")}</option>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      )}
      <button
        className="primary"
        disabled={
          busy ||
          (!body.trim() && !media) ||
          (["story", "reel"].includes(type) && !media)
        }
      >
        {busy
          ? "…"
          : mode === "edit"
            ? t("حفظ", "Save", "Enregistrer")
            : t("نشر", "Publish", "Publier")}
      </button>
    </form>
  );
}
