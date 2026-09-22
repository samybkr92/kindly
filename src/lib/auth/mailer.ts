import 'server-only';

/**
 * Outbound email.
 *
 * Uses Resend when RESEND_API_KEY is set; otherwise prints the message to the
 * server log so the whole signup flow is testable locally without a provider
 * account. The dev path logs the verification URL deliberately — that is the
 * only way to complete signup before email is wired up.
 */

interface Mail {
  to: string;
  subject: string;
  text: string;
}

async function sendViaResend(mail: Mail): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? 'kindly <onboarding@resend.dev>',
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
    }),
  });

  if (!res.ok) {
    throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
  }
}

export async function sendMail(mail: Mail): Promise<void> {
  if (process.env.RESEND_API_KEY) {
    await sendViaResend(mail);
    return;
  }

  console.log(
    `\n─── email (no RESEND_API_KEY, logging instead) ───\n` +
      `to:      ${mail.to}\n` +
      `subject: ${mail.subject}\n\n${mail.text}\n` +
      `─────────────────────────────────────────────────\n`
  );
}

export function verificationEmail(to: string, url: string): Mail {
  return {
    to,
    subject: 'Confirm your email for kindly',
    text:
      `Welcome to kindly.\n\n` +
      `Confirm your email to finish setting up your account:\n${url}\n\n` +
      `The link works for 24 hours. If you didn't sign up, ignore this.`,
  };
}
