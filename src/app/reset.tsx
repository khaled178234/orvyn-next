"use client";
import { useState } from "react";
import { Logo, Lang, useT, Act } from "./widgets";

export default function Reset({
  go,
  act,
  set,
}: {
  go: (s: string) => void;
  act: Act;
  set: (n: number) => void;
}) {
  const t = useT();
  const [step, useStep] = useState<"mail" | "code">("mail");
  const [mail, setMail] = useState("");
  const [code, setCode] = useState("");
  const [pass, setPass] = useState("");
  const [hint, showHint] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    wait(true);
    fail("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: step === "mail" ? "forgotRequest" : "forgotVerify",
          email: mail.trim().toLowerCase(),
          code: code.trim(),
          password: pass,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        fail(
          data.error ||
            t("تعذر إتمام العملية", "Something went wrong", "Une erreur est survenue"),
        );
        return;
      }
      if (step === "mail") {
        showHint(data.code || "");
        useStep("code");
      } else {
        await act("toast", {
          text: t(
            "تم تعيين كلمة المرور الجديدة، سجّل دخولك الآن",
            "Password updated, sign in now",
            "Mot de passe réinitialisé",
          ),
        });
        go("login");
      }
    } finally {
      wait(false);
    }
  }

  return (
    <div className="auth">
      <div className="between">
        <button onClick={() => go("home")}>
          <Logo />
        </button>
        <Lang set={set} />
      </div>
      <section className="box">
        <form onSubmit={send}>
          <h1>
            {t(
              "استعادة كلمة المرور",
              "Reset password",
              "Réinitialiser le mot de passe",
            )}
          </h1>
          <p>
            {t(
              "نرسل رمزًا إلى بريدك لتأكيد هويتك",
              "We send a code to your email to confirm it is you",
              "Un code sera envoyé par e-mail",
            )}
          </p>
          <label>
            {t("البريد الإلكتروني", "Email", "E-mail")}
            <input
              dir="ltr"
              type="email"
              required
              autoComplete="email"
              value={mail}
              onChange={(e) => setMail(e.target.value)}
            />
          </label>
          {step === "code" && (
            <>
              <label>
                {t("رمز الاستعادة", "Reset code", "Code de récupération")}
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
                  {hint}
                </div>
              )}
              <label>
                {t("كلمة المرور الجديدة", "New password", "Nouveau mot de passe")}
                <input
                  dir="ltr"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  placeholder={t(
                    "٨ أحرف على الأقل وتحوي حرفًا ورقمًا",
                    "8+ characters with a letter and a number",
                    "8+ caractères avec lettre et chiffre",
                  )}
                />
              </label>
            </>
          )}
          {error && <p className="err">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy
              ? "…"
              : step === "mail"
                ? t("إرسال الرمز", "Send code", "Envoyer le code")
                : t("تعيين كلمة المرور", "Set password", "Définir le mot de passe")}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => go("login")}
          >
            {t(
              "رجوع إلى تسجيل الدخول",
              "Back to sign in",
              "Retour à la connexion",
            )}
          </button>
          <button type="button" onClick={() => go("home")}>
            {t("متابعة كزائر", "Continue as guest", "Continuer en visiteur")}
          </button>
        </form>
        <div className="art" />
      </section>
    </div>
  );
}
