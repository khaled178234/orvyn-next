"use client";
import { useEffect, useState } from "react";
import dict from "./i18n-dict.json";

/* Full-interface translation layer (added): 6 languages, instant switch,
   automatic RTL/LTR, dynamic content covered, user content untouched. */
export const LANGS: Record<string, { name: string; dir: string }> = {
  ar: { name: "العربية", dir: "rtl" },
  en: { name: "English", dir: "ltr" },
  fr: { name: "Français", dir: "ltr" },
  es: { name: "Español", dir: "ltr" },
  tr: { name: "Türkçe", dir: "ltr" },
  ur: { name: "اردو", dir: "rtl" },
};
const IDX: Record<string, number> = { en: 0, fr: 1, es: 2, tr: 3, ur: 4 };
const D = dict as Record<string, string[]>;
const KEYS = Object.keys(D).sort((a, b) => b.length - a.length);
let current = "ar";
let busy = false;

export function translateText(s: string): string {
  if (current === "ar" || !s) return s;
  const idx = IDX[current] ?? 0;
  let out = s;
  for (const k of KEYS) {
    if (out.includes(k)) out = out.split(k).join(D[k][idx] || D[k][0]);
  }
  return out;
}

function translateDOM() {
  if (current === "ar" || busy) return;
  busy = true;
  try {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || ["SCRIPT", "STYLE", "TEXTAREA"].includes(p.tagName))
          return NodeFilter.FILTER_REJECT;
        if (p.closest("[data-no-translate]")) return NodeFilter.FILTER_REJECT;
        return /[\u0600-\u06FF]/.test(n.nodeValue || "")
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const n of nodes) {
      const t = translateText(n.nodeValue || "");
      if (t !== n.nodeValue) n.nodeValue = t;
    }
    document
      .querySelectorAll("[placeholder],[title],[aria-label]")
      .forEach((el) => {
        for (const a of ["placeholder", "title", "aria-label"]) {
          const v = el.getAttribute(a);
          if (v && /[\u0600-\u06FF]/.test(v))
            el.setAttribute(a, translateText(v));
        }
      });
  } finally {
    busy = false;
  }
}

export function setLanguage(lang: string) {
  if (!LANGS[lang]) return;
  current = lang;
  localStorage.setItem("orvyn-lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = LANGS[lang].dir;
  if (lang === "ar") location.reload();
  else translateDOM();
}

export default function I18n() {
  const [lang, setLang] = useState("ar");
  useEffect(() => {
    const saved = localStorage.getItem("orvyn-lang") || "ar";
    if (saved !== "ar" && LANGS[saved]) {
      current = saved;
      setLang(saved);
      document.documentElement.lang = saved;
      document.documentElement.dir = LANGS[saved].dir;
      translateDOM();
    }
    let timer: ReturnType<typeof setTimeout>;
    const obs = new MutationObserver(() => {
      if (current === "ar" || busy) return;
      clearTimeout(timer);
      timer = setTimeout(translateDOM, 60);
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);
  return (
    <select
      aria-label="لغة الواجهة"
      value={lang}
      onChange={(e) => {
        setLang(e.target.value);
        setLanguage(e.target.value);
      }}
      style={{
        position: "fixed",
        bottom: 76,
        insetInlineEnd: 14,
        zIndex: 90,
        borderRadius: 99,
        padding: "8px 12px",
        fontWeight: 700,
        boxShadow: "0 8px 24px rgba(0,0,0,.18)",
      }}
    >
      {Object.entries(LANGS).map(([k, v]) => (
        <option key={k} value={k}>
          🌐 {v.name}
        </option>
      ))}
    </select>
  );
}
