import "server-only";
import nodemailer from "nodemailer";

export type MailMessage = { to: string; subject: string; text: string; html?: string };

const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

/** One SMTP transport per server process, created on first use from the SMTP_* settings in .env. */
let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function smtp() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      // Port 465 uses SSL from the start; other ports upgrade with STARTTLS, which is required below.
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      requireTLS: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
    });
  }
  return transport;
}

/** Checks the SMTP settings by connecting and signing in, without sending anything. */
export async function verifyMailSetup() {
  if (!smtpConfigured()) return { ok: false as const, error: "SMTP_HOST, SMTP_USER and SMTP_PASS are not all set" };
  try { await smtp().verify(); return { ok: true as const }; }
  catch (error) { return { ok: false as const, error: error instanceof Error ? error.message : String(error) }; }
}

/**
 * Sends transactional email. Returns true when the mail server accepted the message.
 *   1. SMTP, when SMTP_HOST / SMTP_USER / SMTP_PASS are set.
 *   2. Otherwise Resend's HTTP API, when RESEND_API_KEY and EMAIL_FROM are set.
 *   3. Otherwise, in development only, the message is printed to the server console.
 * A failure is logged (never the message body or the recipient's reset link) and reported as false.
 */
export async function sendMail(message: MailMessage) {
  if (smtpConfigured()) {
    try {
      await smtp().sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: message.to, subject: message.subject, text: message.text, html: message.html });
      return true;
    } catch (error) {
      console.error(`[mail] SMTP delivery failed for subject "${message.subject}": ${error instanceof Error ? error.message : error}`);
      return false;
    }
  }
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (key && from) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text, html: message.html }),
    });
    if (!response.ok) console.error(`[mail] delivery failed (${response.status}) for subject "${message.subject}"`);
    return response.ok;
  }
  if (process.env.NODE_ENV !== "production" || process.env.MAIL_LOG_TO_CONSOLE === "true") {
    console.log(`\n[mail] To: ${message.to}\n[mail] Subject: ${message.subject}\n${message.text}\n`);
    return true;
  }
  console.error("[mail] no mail service is configured, so no email was sent");
  return false;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

/** Simple branded HTML email with one button. Plain colours and tables so it renders in every mail app. */
export function emailLayout(options: { heading: string; intro: string; buttonLabel: string; buttonUrl: string; footer: string; brand: string }) {
  const { heading, intro, buttonLabel, buttonUrl, footer, brand } = options;
  return `<!doctype html><html><body style="margin:0;background:#0c0e15;font-family:Arial,Helvetica,sans-serif;color:#f5f6fb">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#171b27;border:1px solid #2b3246;border-radius:16px">
<tr><td style="padding:28px 28px 8px;font-size:15px;font-weight:bold;color:#b9a8ff">${escapeHtml(brand)}</td></tr>
<tr><td style="padding:0 28px;font-size:22px;font-weight:bold;color:#f5f6fb">${escapeHtml(heading)}</td></tr>
<tr><td style="padding:12px 28px 0;font-size:15px;line-height:22px;color:#d3d8e6">${escapeHtml(intro)}</td></tr>
<tr><td style="padding:24px 28px"><a href="${escapeHtml(buttonUrl)}" style="display:inline-block;background:#6846f0;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:13px 22px;border-radius:10px">${escapeHtml(buttonLabel)}</a></td></tr>
<tr><td style="padding:0 28px 28px;font-size:13px;line-height:20px;color:#9199b0">${escapeHtml(footer)}<br><br>If the button does not work, copy this address into your browser:<br><span style="color:#b9a8ff;word-break:break-all">${escapeHtml(buttonUrl)}</span></td></tr>
</table></td></tr></table></body></html>`;
}
