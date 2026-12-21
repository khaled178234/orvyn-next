"use client";
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Radio,
  Send,
  Video,
  VideoOff,
} from "lucide-react";
import type { Entry, Person } from "./model";
import { Avatar, Name } from "./page";
async function request(data: Record<string, unknown>) {
  const res = await fetch("/api/room", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}
type Props = {
  me: Person;
  person: (id: string) => Person;
  open: (m?: string, id?: string) => void;
  view: string;
  modal: string;
  selected: string;
};
export default function Rooms({
  me,
  person,
  open,
  view,
  modal,
  selected,
}: Props) {
  const [rooms, set] = useState<Entry[]>([]),
    [room, R] = useState<Entry>(),
    [error, E] = useState(""),
    [busy, B] = useState(false),
    [title, T] = useState("");
  const stream = useRef<MediaStream | null>(null);
  useEffect(() => {
    if (me.id === "guest" || room) return;
    let active = true;
    const load = async () => {
      try {
        const data = await request({ action: "list" });
        if (active) set(data);
      } catch {}
    };
    load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [me.id, room]);
  const invite = rooms.find((r) => r.target === me.id),
    direct = modal === "اتصال";
  async function start(join?: Entry, audio = false) {
    B(true);
    E("");
    try {
      if (!join || join.target) {
        if (!navigator.mediaDevices)
          throw Error("يلزم اتصال آمن لتشغيل الكاميرا");
        stream.current = await navigator.mediaDevices.getUserMedia({
          video: join ? join.video : !audio,
          audio: true,
        });
      }
      const r =
        join ||
        (await request({
          action: "start",
          target: direct ? selected : "",
          text: direct ? "مكالمة" : title || "بث مباشر",
          type: audio ? "audio" : "video",
        }));
      R(r);
      open();
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop());
      E(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "تعذّر الوصول إلى الكاميرا أو الميكروفون. تحقق من الأذونات.",
      );
    } finally {
      B(false);
    }
  }
  if (room)
    return (
      <Session
        room={room}
        me={me}
        person={person}
        local={stream.current}
        close={() => {
          stream.current = null;
          R(undefined);
          set([]);
        }}
      />
    );
  if (invite || direct)
    return (
      <div className="overlay">
        <div className="card dialog stack">
          <div className="row">
            <Avatar p={person(invite?.uid || selected)} />
            <Name p={person(invite?.uid || selected)} />
          </div>
          {error && <p>{error}</p>}
          {invite ? (
            <>
              <h3>
                {invite.video ? "مكالمة فيديو واردة" : "مكالمة صوتية واردة"}
              </h3>
              <button
                disabled={busy}
                className="primary"
                onClick={() => start(invite)}
              >
                <Phone />
                قبول
              </button>
            </>
          ) : (
            <>
              <button
                className="primary"
                disabled={busy}
                onClick={() => start(undefined, true)}
              >
                <Phone />
                مكالمة صوتية
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() => start()}
              >
                <Video />
                مكالمة فيديو
              </button>
            </>
          )}
          <button
            onClick={() => {
              if (invite)
                request({ action: "end", id: invite.id }).catch(() => {});
              set([]);
              E("");
              open();
            }}
          >
            <PhoneOff />
            {invite ? "رفض" : "إلغاء"}
          </button>
        </div>
      </div>
    );
  if (view !== "بث مباشر") return null;
  return (
    <section className="card padded stack">
      <input
        placeholder="عنوان البث"
        value={title}
        maxLength={70}
        onChange={(e) => T(e.target.value)}
      />
      <button disabled={busy} className="primary" onClick={() => start()}>
        <Radio />
        بدء بث عام
      </button>
      {error && <p>{error}</p>}
      <h3>مباشر الآن</h3>
      {!rooms.some((r) => !r.target && r.uid !== me.id) && (
        <small>لا توجد جلسات عامة أخرى الآن.</small>
      )}
      {rooms
        .filter((r) => !r.target && r.uid !== me.id)
        .map((r) => (
          <button
            disabled={busy}
            className="line"
            key={r.id}
            onClick={() => start(r)}
          >
            <Avatar p={person(r.uid)} />
            {r.text} · {person(r.uid).name}
          </button>
        ))}
    </section>
  );
}
function Session({
  room,
  me,
  person,
  local,
  close,
}: {
  room: Entry;
  me: Person;
  person: Props["person"];
  local: MediaStream | null;
  close: () => void;
}) {
  const owner = room.uid === me.id,
    call = !!room.target,
    id = room.id;
  const [status, S] = useState(
      owner ? (call ? "جارٍ الاتصال…" : "أنت على الهواء") : "جارٍ الاتصال…",
    ),
    [events, A] = useState<Entry[]>([]),
    [mic, M] = useState(true),
    [cam, C] = useState(true);
  const preview = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const connections = new Map<string, RTCPeerConnection>(),
      seen = new Set<string>();
    let stopped = false;
    if (preview.current && local) preview.current.srcObject = local;
    async function signal(type: string, peer: string, pc: RTCPeerConnection) {
      if (pc.iceGatheringState !== "complete")
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, 4000);
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") {
              clearTimeout(t);
              resolve();
            }
          };
        });
      if (!stopped)
        await request({
          id,
          type,
          peer,
          text: JSON.stringify(pc.localDescription),
        });
    }
    function connect(peer: string) {
      connections.get(peer)?.close();
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      connections.set(peer, pc);
      local?.getTracks().forEach((t) => pc.addTrack(t, local));
      pc.ontrack = (e) => {
        if (remote.current) remote.current.srcObject = e.streams[0];
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected")
          S(call ? "المكالمة متصلة" : "مباشر الآن");
        if (pc.connectionState === "failed")
          S("تعذر الاتصال المباشر عبر هذه الشبكة");
      };
      return pc;
    }
    async function poll() {
      try {
        const data: Entry[] = await request({ action: "poll", id });
        if (stopped) return;
        A(data.filter((e) => e.media === "chat"));
        for (const e of data) {
          if (seen.has(e.id) || e.uid === me.id || stopped) continue;
          seen.add(e.id);
          if (owner && e.media === "join") {
            const pc = connect(e.uid);
            await pc.setLocalDescription(await pc.createOffer());
            signal("offer", e.uid, pc).catch(() => {});
          } else if (owner && e.media === "answer")
            await connections
              .get(e.uid)
              ?.setRemoteDescription(JSON.parse(e.text));
          else if (!owner && e.media === "offer") {
            const pc = connect(e.uid);
            await pc.setRemoteDescription(JSON.parse(e.text));
            await pc.setLocalDescription(await pc.createAnswer());
            signal("answer", e.uid, pc).catch(() => {});
          } else if (e.media === "leave") connections.get(e.uid)?.close();
        }
      } catch (e) {
        if (e instanceof Error && e.message === "انتهت الجلسة") {
          close();
          return;
        }
        S("حدث انقطاع في الاتصال");
      }
      if (!stopped)
        setTimeout(() => {
          if (!stopped) poll();
        }, 1700);
    }
    if (!owner) request({ id, type: "join" }).catch(() => {});
    poll();
    return () => {
      stopped = true;
      connections.forEach((pc) => pc.close());
      local?.getTracks().forEach((t) => t.stop());
      request({
        id,
        action: owner || call ? "end" : "signal",
        type: "leave",
      }).catch(() => {});
    };
  }, []);
  return (
    <div className="overlay session">
      <div className="card dialog stack">
        <h3>
          {room.text} · {status}
        </h3>
        {(!owner || call) && (
          <video
            className={room.video ? "" : "audio"}
            autoPlay
            playsInline
            ref={remote}
          />
        )}{" "}
        {local && room.video && (
          <video
            muted
            autoPlay
            playsInline
            className={call ? "mini" : ""}
            ref={preview}
          />
        )}
        <div className="row">
          {local && (
            <>
              <button
                onClick={() => {
                  local.getAudioTracks().forEach((t) => (t.enabled = !mic));
                  M(!mic);
                }}
              >
                {mic ? <Mic /> : <MicOff />}
              </button>
              {room.video && (
                <button
                  onClick={() => {
                    local.getVideoTracks().forEach((t) => (t.enabled = !cam));
                    C(!cam);
                  }}
                >
                  {cam ? <Video /> : <VideoOff />}
                </button>
              )}
            </>
          )}
          <button className="primary" onClick={close}>
            <PhoneOff />
            إنهاء
          </button>
        </div>
        {!call && (
          <>
            <div className="livechat">
              {events.map((e) => (
                <p key={e.id}>
                  <b>{person(e.uid).name}:</b> {e.text}
                </p>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                if (form.msg.value.trim())
                  request({ id, type: "chat", text: form.msg.value }).catch(
                    () => {},
                  );
                form.reset();
              }}
            >
              <input name="msg" placeholder="اكتب في الدردشة..." />
              <button>
                <Send />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
