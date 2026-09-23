/**
 * Sends one test email through whatever provider is configured.
 *
 *   npm run mail:test -- you@example.com
 *
 * Run with --conditions=react-server (the npm script does) so the mailer's
 * `server-only` guard resolves outside Next.js.
 */
import { config as loadEnv } from 'dotenv';

loadEnv({ path: '.env.local' });
loadEnv({ path: '.env' });

async function main() {
  const to = process.argv[2];
  if (!to) {
    console.error('Usage: npm run mail:test -- you@example.com');
    process.exit(1);
  }
  const { emailConfigured, sendMail, verificationEmail } = await import('../src/lib/auth/mailer');
  if (!emailConfigured()) {
    console.error('No email provider configured. Set GMAIL_USER + GMAIL_APP_PASSWORD in .env.local.');
    process.exit(1);
  }
  await sendMail(verificationEmail(to, 'https://kindly-social.vercel.app/verify?token=test'));
  console.log(`Sent a test email to ${to}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
