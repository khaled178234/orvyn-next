import { promisify } from "node:util";
import { scrypt } from "node:crypto";
export const derive = promisify(scrypt);
export async function mail(to: string, subject: string, text: string) {
  const host = process.env.SMTP_HOST,
    user = process.env.SMTP_USER,
    pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return false;
  try {
    const nm = await import("nodemailer");
    const transport = nm.default.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user, pass },
    });
    await transport.sendMail({ from: user, to, subject, text });
    return true;
  } catch {
    return false;
  }
}
