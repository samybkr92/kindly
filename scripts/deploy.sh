#!/usr/bin/env bash
#
# One-shot deploy: Atlas schema -> Vercel env -> production.
#
#   npm run deploy
#
# Every step is idempotent, so re-running after a failure is safe.
# Prerequisite: MONGODB_URI in .env.local pointing at your Atlas cluster.

set -euo pipefail

cd "$(dirname "$0")/.."

# The one public address. Auth cookies, AUTH_URL and the canonical-host
# redirect in middleware all hang off it, so it is fixed here rather than
# guessed from whatever `vercel alias ls` happens to list first.
PROD_DOMAIN="${PROD_DOMAIN:-kindly-social.vercel.app}"
PROD_URL="https://$PROD_DOMAIN"

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
fail() { printf '\033[31m%s\033[0m\n' "$1" >&2; exit 1; }

# ---------------------------------------------------------------------------
# 1. Connection string
# ---------------------------------------------------------------------------
[ -f .env.local ] || fail "No .env.local. Copy .env.example and add your Atlas URI."

MONGODB_URI="$(grep -E '^MONGODB_URI=' .env.local | head -1 | cut -d= -f2- || true)"
MONGODB_DB="$(grep -E '^MONGODB_DB=' .env.local | head -1 | cut -d= -f2- || echo kindly)"
[ -n "$MONGODB_DB" ] || MONGODB_DB=kindly

[ -n "$MONGODB_URI" ] || fail "MONGODB_URI is not set in .env.local"

case "$MONGODB_URI" in
  *127.0.0.1*|*localhost*)
    fail "MONGODB_URI still points at localhost. Vercel cannot reach your laptop — put your Atlas connection string in .env.local first." ;;
esac

bold "1/6  Testing the Atlas connection"
U="$MONGODB_URI" D="$MONGODB_DB" node -e "
const { MongoClient } = require('mongodb');
const c = new MongoClient(process.env.U, { serverSelectionTimeoutMS: 15000 });
c.connect()
 .then(() => c.db(process.env.D).command({ ping: 1 }))
 .then(() => { console.log('      connected to ' + process.env.D); return c.close(); })
 .catch((e) => {
   console.error('      ' + e.message);
   console.error('');
   console.error('      Most likely: Atlas Network Access does not allow this IP.');
   console.error('      Add 0.0.0.0/0 under Network Access so Vercel can connect too.');
   process.exit(1);
 });
"

# ---------------------------------------------------------------------------
# 2-3. Schema and content
# ---------------------------------------------------------------------------
bold "2/6  Creating collections, validators and indexes"
npm run --silent db:bootstrap

# Deliberately nothing here. The demo seed clears every post, follow, story,
# board and timeline entry before inserting its own, so running it on deploy
# erased real users' content each time. Seeding is manual-only now, and the
# seed script itself refuses to run without an explicit flag.
bold "3/6  Content: left untouched (demo seeding is manual only)"

# ---------------------------------------------------------------------------
# 4. Vercel environment
# ---------------------------------------------------------------------------
bold "4/6  Setting production environment variables"
set_env() {
  vercel env rm "$1" production --yes >/dev/null 2>&1 || true
  printf '%s' "$2" | vercel env add "$1" production >/dev/null 2>&1
  echo "      $1"
}
set_env MONGODB_URI "$MONGODB_URI"
set_env MONGODB_DB  "$MONGODB_DB"

# Email and push keys, if configured locally: copied across so verification
# and password reset mails send and notifications reach devices. Secrets stay in .env.local (never committed) and
# go straight to Vercel — they never pass through the terminal output.
for key in GMAIL_USER GMAIL_APP_PASSWORD SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS RESEND_API_KEY MAIL_FROM \
           VAPID_PUBLIC_KEY NEXT_PUBLIC_VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY VAPID_SUBJECT; do
  value="$(grep -E "^${key}=" .env.local | head -1 | cut -d= -f2- || true)"
  if [ -n "$value" ]; then set_env "$key" "$value"; fi
done

# Set BEFORE the build: NEXT_PUBLIC_* is inlined at build time, and each
# deployment keeps the env it was built with.
set_env AUTH_URL "$PROD_URL"
set_env NEXT_PUBLIC_SITE_URL "$PROD_URL"

# AUTH_SECRET is generated once. Regenerating it signs everybody out.
if ! vercel env ls production 2>/dev/null | grep -q AUTH_SECRET; then
  set_env AUTH_SECRET "$(openssl rand -base64 32)"
fi

# ---------------------------------------------------------------------------
# 5. Deploy
# ---------------------------------------------------------------------------
bold "5/6  Building and deploying"
vercel domains add "$PROD_DOMAIN" kindly >/dev/null 2>&1 || true
DEPLOY_URL="$(vercel deploy --prod --yes 2>&1 | tee /dev/stderr | grep -Eo 'https://[a-zA-Z0-9.-]+\.vercel\.app' | tail -1)"
[ -n "$DEPLOY_URL" ] || fail "Deploy finished but no URL was returned — check the output above."

# ---------------------------------------------------------------------------
# 6. Check the public address answers
# ---------------------------------------------------------------------------
bold "6/6  Checking $PROD_URL"
code="$(curl -s -o /dev/null -w '%{http_code}' "$PROD_URL/login" || true)"
[ "$code" = "200" ] || fail "$PROD_URL/login answered $code — check the Domains tab of the Vercel project."

echo ""
bold "Live: $PROD_URL"
echo ""
echo "  Sign up at $PROD_URL/signup"
echo "  Without RESEND_API_KEY the verification link goes to the runtime logs:"
echo "    vercel logs --prod"
echo ""
