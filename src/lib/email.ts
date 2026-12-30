import nodemailer from "nodemailer";

export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/** Only for local development without SMTP: expose verification / reset links in the API response. */
export function devLinksAllowed() {
  return !emailConfigured() && process.env.ALLOW_DEV_EMAIL_LINKS === "true";
}

export async function sendMail(to: string, subject: string, html: string, text: string) {
  if (!emailConfigured()) {
    console.log(`[email:not-configured] to=${to} subject="${subject}"\n${text}`);
    return false;
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT ?? 587) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({ from: process.env.SMTP_FROM ?? process.env.SMTP_USER, to, subject, html, text });
  return true;
}

export function mailTemplate(title: string, body: string, link: string, cta: string) {
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#0f172a">
  <h2 style="color:#1d4ed8">HealthAI</h2><h3>${title}</h3><p>${body}</p>
  <p><a href="${link}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">${cta}</a></p>
  <p style="font-size:12px;color:#64748b">${link}</p>
  <p style="font-size:12px;color:#64748b">HealthAI provides general health information and risk awareness. It is not a medical diagnosis.</p></div>`;
  return { html, text: `${title}\n\n${body}\n\n${link}` };
}
