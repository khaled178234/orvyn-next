import { useState, useEffect, useRef } from "react";
import { Item, Person, guest } from "./data";
import { Act, useT } from "./widgets";
import { Open, Avatar } from "./posts";
import { Radio, Mic, MicOff, Video, VideoOff, Send } from "lucide-react";

type Props = {
  me: Person;
  list: Item[];
  act: Act;
  person: (id: string) => Person;
  open: Open;
};
export function Live(props: Props) {
  const { list, me, open, person } = props,
    t = useT();
  const [host, set] = useState(""),
    [title, name] = useState("");
  if (host)
    return (
      <Broadcast {...props} host={host} title={title} leave={() => set("")} />
    );
  return (
    <>
      <input
        value={title}
        onChange={(e) => name(e.target.value)}
        placeholder={t("عنوان البث", "Stream title", "Titre du direct")}
        maxLength={100}
      />
      <button
        className="primary"
        onClick={() => (me === guest ? open("auth") : set(me.id))}
      >
        <Radio />
        {t("بدء بث مباشر", "Go live", "Démarrer le direct")}
      </button>
      {list
        .filter((a) => a.kind === "live" && a.uid !== me.id)
        .map((a) => (
          <button
            className="row"
            key={a.id}
            onClick={() => (me === guest ? open("auth") : set(a.uid))}
          >
            <Avatar user={person(a.uid)} />
            {person(a.uid).name} · {a.body}
            <i className="redDot" />
          </button>
        ))}
      {!list.some((a) => a.kind === "live") && (
        <small>
          {t(
            "لا يوجد بث نشط الآن",
            "No streams right now",
            "Aucun direct en cours",
          )}
        </small>
      )}
    </>
  );
}
async function describe(link: RTCPeerConnection, answer = false) {
  await link.setLocalDescription(
    answer ? await link.createAnswer() : await link.createOffer(),
  );
  if (link.iceGatheringState !== "complete")
    await new Promise<void>((ok) => {
      link.onicegatheringstatechange = () => {
        if (link.iceGatheringState === "complete") ok();
      };
      setTimeout(ok, 3500);
    });
  return link.localDescription;
}
function Broadcast({
  me,
  host,
  list,
  act,
  person,
  title,
  leave,
}: Props & { host: string; title: string; leave: () => void }) {
  const t = useT(),
    owner = me.id === host,
    room = list.find((a) => a.kind === "live" && a.uid === host),
    key = room?.target;
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    links = useRef(new Map<string, RTCPeerConnection>()),
    handled = useRef(new Set<string>()),
    alive = useRef(true),
    nonce = useRef(String(Date.now()));
  const [text, set] = useState(""),
    [error, warn] = useState(false),
    [ready, show] = useState(false),
    [mic, mute] = useState(true),
    [cam, hide] = useState(true);
  const signal = (target: string, payload: object) =>
    act("signal", { target, body: JSON.stringify({ live: key, ...payload }) });
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined,
      started = false;
    alive.current = true;
    async function start() {
      try {
        if (owner) {
          const media = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true,
          });
          if (!alive.current) {
            media.getTracks().forEach((a) => a.stop());
            return;
          }
          stream.current = media;
          if (video.current) video.current.srcObject = media;
          const beat = () => act("live", { body: title || me.name });
          started = true;
          if (!(await beat())) throw Error();
          if (!alive.current) return;
          show(true);
          timer = setInterval(beat, 12000);
        } else if (key) await signal(host, { watch: nonce.current });
      } catch {
        warn(true);
      }
    }
    start();
    return () => {
      alive.current = false;
      clearInterval(timer);
      links.current.forEach((link) => link.close());
      stream.current?.getTracks().forEach((a) => a.stop());
      if (started)
        fetch("/api/social", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "delete", target: "live:" + host }),
          keepalive: true,
        });
    };
  }, []);
  useEffect(() => {
    if (!key) {
      if (!owner) leave();
      return;
    }
    async function receive(item: Item) {
      try {
        const a = JSON.parse(item.body);
        if (a.live !== key || !alive.current) return;
        if (a.reply && owner) {
          const link = links.current.get(item.uid);
          if (link?.signalingState === "have-local-offer")
            await link.setRemoteDescription(a.reply);
          return;
        }
        if (
          !(owner && a.watch && stream.current) &&
          !(
            !owner &&
            item.uid === host &&
            a.description &&
            a.request === nonce.current
          )
        )
          return;
        links.current.get(item.uid)?.close();
        const link = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        });
        links.current.set(item.uid, link);
        if (owner) {
          const media = stream.current!;
          media.getTracks().forEach((track) => link.addTrack(track, media));
          await signal(item.uid, {
            description: await describe(link),
            request: a.watch,
          });
        } else {
          link.ontrack = (e) => {
            if (video.current) {
              video.current.srcObject = e.streams[0];
              show(true);
            }
          };
          link.onconnectionstatechange = () => {
            if (link.connectionState === "failed") warn(true);
          };
          await link.setRemoteDescription(a.description);
          await signal(host, { reply: await describe(link, true) });
        }
      } catch {
        if (!owner) warn(true);
      }
    }
    list
      .filter(
        (a) =>
          a.kind === "signal" &&
          a.target === me.id &&
          a.body.startsWith('{"live"') &&
          !handled.current.has(a.id),
      )
      .reverse()
      .forEach((a) => {
        handled.current.add(a.id);
        receive(a);
      });
  }, [list, key]);
  function toggle(type: string, value: boolean) {
    stream.current
      ?.getTracks()
      .filter((a) => a.kind === type)
      .forEach((a) => (a.enabled = !value));
    if (type === "video") hide(!value);
    else mute(!value);
  }
  return (
    <>
      <h3>{room?.body}</h3>
      <video
        className="media"
        ref={video}
        autoPlay
        muted={owner}
        controls
        playsInline
      />
      {error
        ? t(
            "تعذّر الاتصال، تحقق من الأذونات والشبكة",
            "Check permissions and network",
            "Vérifiez les autorisations et le réseau",
          )
        : !ready && t("جارٍ الاتصال…", "Connecting…", "Connexion…")}
      <div className="row">
        {owner && (
          <>
            <button className="round" onClick={() => toggle("audio", mic)}>
              {mic ? <Mic /> : <MicOff />}
            </button>
            <button className="round" onClick={() => toggle("video", cam)}>
              {cam ? <Video /> : <VideoOff />}
            </button>
          </>
        )}
        <button className="primary danger" onClick={leave}>
          {owner
            ? t("إنهاء البث", "End stream", "Terminer")
            : t("مغادرة", "Leave", "Quitter")}
        </button>
      </div>
      {room && (
        <>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) act("say", { target: key, body: text });
              set("");
            }}
          >
            <input
              placeholder={t("دردشة البث", "Live chat", "Discussion")}
              value={text}
              onChange={(e) => set(e.target.value)}
            />
            <button className="link">
              <Send />
            </button>
          </form>
          {list
            .filter((a) => a.kind === "say" && a.target === key)
            .map((a) => (
              <p key={a.id}>
                <b>{person(a.uid).name}</b> {a.body}
              </p>
            ))}
        </>
      )}
    </>
  );
}
