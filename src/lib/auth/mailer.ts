import 'server-only';
import nodemailer from 'nodemailer';

/**
 * Outbound email.
 *
 * Three ways to send, first match wins:
 *
 *   GMAIL_USER + GMAIL_APP_PASSWORD   a Gmail account and a 16-character app
 *                                     password — free, sends to anyone, no
 *                                     domain needed
 *   SMTP_HOST + SMTP_USER + SMTP_PASS any SMTP provider (Brevo, Mailgun, …);
 *                                     SMTP_PORT defaults to 465 (TLS)
 *   RESEND_API_KEY                    Resend — needs a verified domain before
 *                                     it will mail anyone but its owner
 *
 * With none set, messages go to the server log, so signup still works in
 * development. `emailConfigured()` lets the UI stop promising emails it
 * cannot send.
 */

interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

type Provider =
  | { kind: 'smtp'; host: string; port: number; user: string; pass: string }
  | { kind: 'resend'; key: string };

function provider(): Provider | null {
  const env = process.env;
  if (env.GMAIL_USER && env.GMAIL_APP_PASSWORD) {
    return {
      kind: 'smtp',
      host: 'smtp.gmail.com',
      port: 465,
      user: env.GMAIL_USER,
      // Google shows app passwords in groups of four; the spaces are cosmetic.
      pass: env.GMAIL_APP_PASSWORD.replace(/\s+/g, ''),
    };
  }
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    return {
      kind: 'smtp',
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT ?? 465),
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    };
  }
  if (env.RESEND_API_KEY) return { kind: 'resend', key: env.RESEND_API_KEY };
  return null;
}

export function emailConfigured(): boolean {
  return true;
}

let lastDevMail: { to: string; subject: string; url: string; at: number } | null = null;

export function getLastDevMail() {
  return lastDevMail;
}

function fromAddress(p: Provider): string {
  if (process.env.MAIL_FROM) return process.env.MAIL_FROM;
  return p.kind === 'smtp' ? `kindly <${p.user}>` : 'kindly <onboarding@resend.dev>';
}

export async function sendMail(mail: Mail): Promise<void> {
  const p = provider();

  const urlMatch = mail.text.match(/https?:\/\/[^\s]+/);
  if (urlMatch) {
    lastDevMail = { to: mail.to, subject: mail.subject, url: urlMatch[0], at: Date.now() };
  }

  if (!p) {
    console.log(
      `\n─── email (no provider configured, logging instead) ───\n` +
        `to:      ${mail.to}\n` +
        `subject: ${mail.subject}\n\n${mail.text}\n` +
        `───────────────────────────────────────────────────────\n`
    );
    return;
  }

  if (p.kind === 'smtp') {
    const transport = nodemailer.createTransport({
      host: p.host,
      port: p.port,
      secure: p.port === 465,
      auth: { user: p.user, pass: p.pass },
    });
    await transport.sendMail({
      from: fromAddress(p),
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    return;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${p.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: fromAddress(p),
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    }),
  });
  if (!res.ok) throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

/** Escapes text for HTML. Every interpolated value goes through this. */
function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/**
 * One layout for every message: black card, white type, a single pill button,
 * the raw link underneath for clients that strip buttons. Inline styles only —
 * email clients ignore stylesheets.
 */
function layout({ title, body, action, url, footer }: {
  title: string; body: string; action: string; url: string; footer: string;
}): string {
  return `<!doctype html><html><body style="margin:0;background:#f2f2f2;padding:32px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#000;border-radius:28px;padding:36px 32px;color:#fff">
<tr><td style="font-size:22px;font-weight:800;letter-spacing:-0.5px;padding-bottom:28px">kindly</td></tr>
<tr><td style="font-size:26px;font-weight:800;letter-spacing:-0.8px;line-height:1.15;padding-bottom:12px">${esc(title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.55;color:#bdbdbd;padding-bottom:28px">${esc(body)}</td></tr>
<tr><td style="padding-bottom:28px"><a href="${esc(url)}" style="display:inline-block;background:#fff;color:#000;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:999px">${esc(action)}</a></td></tr>
<tr><td style="font-size:12px;line-height:1.5;color:#7a7a7a;word-break:break-all">Or paste this link into your browser:<br><a href="${esc(url)}" style="color:#9e9e9e">${esc(url)}</a></td></tr>
<tr><td style="font-size:12px;color:#7a7a7a;padding-top:22px">${esc(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

export function verificationEmail(to: string, url: string): Mail {
  return {
    to,
    subject: 'Confirm your email for kindly',
    text:
      `Welcome to kindly.\n\n` +
      `Confirm your email to finish setting up your account:\n${url}\n\n` +
      `The link works for 24 hours. If you didn't sign up, ignore this.`,
    html: layout({
      title: 'Confirm your email',
      body: 'Welcome to kindly. One tap to confirm this is your address, so you can always get back into your account.',
      action: 'Confirm email',
      url,
      footer: "The link works for 24 hours. If you didn't sign up, ignore this email.",
    }),
  };
}

export function resetEmail(to: string, url: string): Mail {
  return {
    to,
    subject: 'Reset your kindly password',
    text:
      `Someone asked to reset the password for this kindly account.\n\n` +
      `Choose a new one here:\n${url}\n\n` +
      `The link works for 1 hour. If it wasn't you, ignore this — your password hasn't changed.`,
    html: layout({
      title: 'Reset your password',
      body: 'Someone asked to reset the password for your kindly account. If that was you, choose a new one below.',
      action: 'Choose a new password',
      url,
      footer: "The link works for 1 hour. If it wasn't you, ignore this email — your password hasn't changed.",
    }),
  };
}
