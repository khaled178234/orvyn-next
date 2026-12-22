"use client";
import { useState, useContext, createContext, useEffect, useRef } from "react";
import {
  ChevronDown,
  Globe2,
  UploadCloud,
  X,
  Check,
} from "lucide-react";
export const Locale = createContext(0);
export const useT = () => {
  const n = useContext(Locale);
  return (a: string, b: string, c: string) => [a, b, c][n];
};
export function Logo() {
  return (
    <strong className="logo" dir="ltr">
      <svg width="42" height="42" viewBox="0 0 48 48">
        <defs>
          <linearGradient id="o" x2="1" y2="1">
            <stop stopColor="#9970ff" />
            <stop offset="1" stopColor="#5426f3" />
          </linearGradient>
        </defs>
        <circle
          cx="24"
          cy="24"
          r="15.6"
          fill="none"
          stroke="url(#o)"
          strokeWidth="8"
        />
        <path
          d="M9 21C-11 42 17 39 35 26Q48 17 44 12Q42 10 37 11"
          fill="none"
          stroke="white"
          strokeWidth="5"
        />
        <path
          d="M11 19C-14 45 18 38 35 26Q48 17 44 12Q42 10 37 11"
          fill="none"
          stroke="#7548ff"
          strokeWidth="3.3"
          strokeLinecap="round"
        />
      </svg>
      Orvyn
    </strong>
  );
}
export function Lang({ set }: { set: (n: number) => void }) {
  const n = useContext(Locale);
  return (
    <label className="lang row">
      <Globe2 size={18} />
      <select
        aria-label="Language"
        value={n}
        onChange={(e) => set(+e.target.value)}
      >
        {["العربية", "English", "Français"].map((s, i) => (
          <option key={s} value={i}>
            {s}
          </option>
        ))}
      </select>
      <ChevronDown size={14} />
    </label>
  );
}
export function Verified() {
  return (
    <span className="verified">
      <Check size={11} strokeWidth={4} />
    </span>
  );
}
export type Act = (
  kind: string,
  params?: Record<string, unknown>,
) => Promise<boolean>;
export function Upload({
  mode,
  value,
  set,
  loading,
}: {
  mode: string;
  value: string;
  set: (s: string) => void;
  loading: (b: boolean) => void;
}) {
  const t = useT(),
    [progress, report] = useState(-1),
    [error, warn] = useState(""),
    stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  async function upload(file: File) {
    warn("");
    if (file.size > 250 * 1024 * 1024)
      return warn(
        t("الحد الأقصى 250 ميغابايت", "Maximum 250 MB", "Maximum 250 Mo"),
      );
    const vid =
      file.type.startsWith("video") ||
      /\.(mov|avi|mp4|mkv|webm|m4v|flv|wmv|mpg|mpeg)$/i.test(file.name);
    if ((mode === "image" && vid) || (mode === "video" && !vid))
      return warn(
        t(
          "اختر نوع الملف المناسب",
          "Choose the indicated file type",
          "Vérifiez le type du fichier",
        ),
      );
    const id = Date.now() + "-" + Math.random().toString(36).slice(2),
      size = 3 * 1024 * 1024;
    stop.current = new AbortController();
    report(0);
    loading(true);
    try {
      for (let offset = 0; offset < file.size; offset += size) {
        const final = offset + size >= file.size;
        if (final) report(100);
        const res = await fetch("/api/media", {
          method: "POST",
          signal: stop.current.signal,
          body: file.slice(offset, offset + size),
          headers: {
            "x-upload": id,
            "x-offset": String(offset),
            "x-type": vid ? "video" : "image",
            "x-final": final ? "1" : "0",
          },
        });
        if (!res.ok) throw Error();
        if (final) set((await res.json()).media);
        else report(Math.round(((offset + size) * 100) / file.size));
      }
    } catch {
      warn(
        t(
          "تعذّرت معالجة الملف. تحقق من الصيغة والاتصال",
          "Could not process file. Check format and connection",
          "Échec du traitement. Vérifiez le format et la connexion",
        ),
      );
    } finally {
      report(-1);
      loading(false);
    }
  }
  const pics = "image/jpeg,image/png,image/webp",
    videos = "video/*,.avi,.mkv,.mov,.m4v,.wmv";
  return value ? (
    <div className="preview">
      {value.endsWith(".mp4") ? (
        <video controls playsInline src={value} />
      ) : (
        <img src={value} alt="" />
      )}
      <button type="button" onClick={() => set("")}>
        <X />
      </button>
    </div>
  ) : (
    <label className="upload">
      <input
        hidden
        type="file"
        disabled={progress >= 0}
        accept={
          mode === "image"
            ? pics
            : mode === "video"
              ? videos
              : pics + "," + videos
        }
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      <UploadCloud />
      {progress === 100
        ? t("جارٍ تجهيز الوسائط…", "Processing media…", "Traitement du fichier…")
        : progress >= 0
          ? `${progress}% · ${t("رفع ومعالجة…", "Uploading and processing…", "Envoi et conversion…")}`
          : t("اختر ملفًا من جهازك", "Select a file", "Choisir un fichier")}
      <small dir="ltr">
        {mode !== "video" && "JPG PNG WebP "}
        {mode !== "image" && "MP4 MOV WebM AVI MKV M4V WMV"} · 250 MB
      </small>
      {error && <p>{error}</p>}
    </label>
  );
}
