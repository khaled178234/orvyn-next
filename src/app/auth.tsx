"use client";
import { useEffect, useState } from "react";
import { Mail, Smartphone, ShieldCheck } from "lucide-react";
import { Logo, Lang, useT, Act } from "./widgets";

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}
function AppleMark() {
  return (
    <svg
      viewBox="0 0 384 512"
      width="15"
      height="18"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  );
}

type Cfg = { google: boolean; apple: boolean; sms: boolean };

export function Auth({
  register,
  go,
  act,
  set,
}: {
  register: boolean;
  go: (s: string) => void;
  act: Act;
  set: (n: number) => void;
}) {
  const t = useT();
  const [tab, useTab] = useState<"email" | "phone">("email");
  const [show, toggle] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [step, setStep] = useState<"phone" | "code" | "name">("phone");
  const [hint, showHint] = useState("");
  const [cfg, setCfg] = useState<Cfg>({ google: false, apple: false, sms: false });
  const login = t("تسجيل الدخول", "Log in", "Connexion"),
    signup = t("إنشاء حساب", "Sign up", "Créer un compte");

  useEffect(() => {
    fetch("/api/auth?config=1")
      .then((r) => r.json())
      .then(setCfg)
      .catch(() => {});
    const q = new URLSearchParams(location.search);
    const err = q.get("error");
    if (err)
      fail(
        err === "google"
          ? t("تعذر الاتصال بحساب Google", "Google sign-in failed", "Échec Google")
          : t("تعذر الاتصال بحساب Apple", "Apple sign-in failed", "Échec Apple"),
      );
    if (q.get("error")) history.replaceState({}, "", location.pathname);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      if (tab === "email") {
        const done = await act(register ? "register" : "login", {
          ...Object.fromEntries(new FormData(e.currentTarget as HTMLFormElement)),
        });
        if (done) go("home");
      } else {
        const clean = phone.replace(/[^\d+]/g, "");
        if (step === "phone" && !/^\+?\d{7,15}$/.test(clean)) {
          fail(
            t(
              "أدخل رقم هاتف صحيح مع رمز الدولة",
              "Enter a valid phone number with country code",
              "Numéro invalide",
            ),
          );
          return;
        }
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: step === "phone" ? "phoneRequest" : "phoneVerify",
            phone: clean,
            code: code.trim(),
            name: name.trim(),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok)
          fail(
            data.error ||
              t("تعذر إتمام العملية", "Something went wrong", "Une erreur est survenue"),
          );
        else if (data.needName) setStep("name");
        else if (step === "phone") {
          showHint(data.code || "");
          setStep("code");
        } else {
          const done = await act("session");
          if (done) go("home");
        }
      }
    } finally {
      wait(false);
    }
  }

  const or = t("أو تابع عبر", "Or continue with", "Ou continuer avec");
  const note = t(
    "في هذه المعاينة يعمل Google وApple بحساب تجريبي. لتفعيلهما فعليًا أضف مفاتيح OAuth في ملف البيئة.",
    "In this preview Google and Apple use a demo account. Add your OAuth keys to the env file for production.",
    "Dans cet aperçu Google et Apple utilisent un compte de test. Ajoutez vos clés OAuth pour la production.",
  );
  return (
    <div className="auth">
      <div className="between">
        <button onClick={() => go("home")}>
          <Logo />
        </button>
        <Lang set={set} />
      </div>
      <section className="box">
        <form onSubmit={submit}>
          <h1>
            {register
              ? signup
              : t("مرحبًا بعودتك", "Welcome back", "Bon retour")}
          </h1>
          <p>
            {t(
              "صفحتك، بوصلتك، قواعدك",
              "Your feed, your compass, your rules",
              "Votre fil, votre boussole, vos règles",
            )}
          </p>
          <div className="tabs2 row" role="tablist">
            <button
              type="button"
              className={tab === "email" ? "on" : ""}
              onClick={() => {
                useTab("email");
                fail("");
              }}
            >
              <Mail size={16} />
              {t("البريد", "Email", "E-mail")}
            </button>
            <button
              type="button"
              className={tab === "phone" ? "on" : ""}
              onClick={() => {
                useTab("phone");
                fail("");
              }}
            >
              <Smartphone size={16} />
              {t("الهاتف", "Phone", "Téléphone")}
            </button>
          </div>

          {tab === "email" ? (
            <>
              {register && (
                <label>
                  {t("الاسم", "Name", "Nom")}
                  <input name="name" maxLength={40} required autoComplete="name" />
                </label>
              )}
              <label>
                {t("البريد الإلكتروني", "Email", "E-mail")}
                <input
                  dir="ltr"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                />
              </label>
              <label>
                {t("كلمة المرور", "Password", "Mot de passe")}
                <div className="password">
                  <input
                    dir="ltr"
                    name="password"
                    autoComplete={register ? "new-password" : "current-password"}
                    type={show ? "text" : "password"}
                    minLength={8}
                    required
                    placeholder={t(
                      "٨ أحرف على الأقل",
                      "8 characters minimum",
                      "8 caractères minimum",
                    )}
                  />
                  <button type="button" onClick={() => toggle(!show)}>
                    {show ? <EyeOffMark /> : <EyeMark />}
                  </button>
                </div>
              </label>
              {!register && (
                <button
                  type="button"
                  className="link"
                  onClick={() => go("forgot")}
                >
                  {t("نسيت كلمة المرور؟", "Forgot password?", "Mot de passe oublié ?")}
                </button>
              )}
            </>
          ) : step === "phone" ? (
            <label>
              {t("رقم الهاتف", "Phone number", "Numéro de téléphone")}
              <input
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+966 5x xxx xxxx"
              />
            </label>
          ) : step === "code" ? (
            <>
              <label>
                {t("رمز التحقق", "Verification code", "Code de vérification")}
                <input
                  dir="ltr"
                  inputMode="numeric"
                  className="otp"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="••••••"
                />
              </label>
              {hint && (
                <div className="demoCode" dir="ltr">
                  <ShieldCheck size={16} /> {hint}
                </div>
              )}
              <small>
                {cfg.sms
                  ? t(
                      "أرسلنا الرمز إلى هاتفك",
                      "We sent the code to your phone",
                      "Code envoyé par SMS",
                    )
                  : t(
                      "لم يتم ربط مزوّد رسائل بعد، الرمز معروض أعلاه",
                      "No SMS provider yet — the code is shown above",
                      "Aucun fournisseur SMS — le code est affiché",
                    )}
              </small>
            </>
          ) : (
            <label>
              {t("الاسم", "Name", "Nom")}
              <input
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </label>
          )}

          {error && <p className="err">{error}</p>}

          <button className="primary" disabled={busy}>
            {busy
              ? "…"
              : tab === "email"
                ? register
                  ? signup
                  : login
                : step === "phone"
                  ? t("إرسال الرمز", "Send code", "Envoyer le code")
                  : step === "code"
                    ? t("تحقق", "Verify", "Vérifier")
                    : signup}
          </button>

          {tab === "phone" && step !== "phone" && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setStep("phone");
                setCode("");
                showHint("");
              }}
            >
              {t("تغيير الرقم", "Change number", "Changer de numéro")}
            </button>
          )}
          {tab === "email" && (
            <button
              type="button"
              className="link"
              onClick={() => go(register ? "login" : "register")}
            >
              {register ? login : signup}
            </button>
          )}

          <div className="or">{or}</div>
          <div className="oauth row">
            <button
              type="button"
              disabled={busy}
              onClick={() => (location.href = "/api/auth?provider=google")}
            >
              <GoogleMark />
              Google
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => (location.href = "/api/auth?provider=apple")}
            >
              <AppleMark />
              Apple
            </button>
          </div>
          {(!cfg.google || !cfg.apple) && <small className="note">{note}</small>}
          <button type="button" onClick={() => go("home")}>
            {t("متابعة كزائر", "Continue as guest", "Continuer en visiteur")}
          </button>
        </form>
        <div className="art" />
      </section>
    </div>
  );
}

function EyeMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function EyeOffMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
    >
      <path d="M3 3l18 18M10.6 10.7a3 3 0 0 0 4.2 4.2M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.4 4.3M6.6 6.7A17.4 17.4 0 0 0 2 12s3.5 7 10 7c1.5 0 2.9-.3 4.1-.8" />
    </svg>
  );
}
