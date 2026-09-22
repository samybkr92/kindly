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

bold "3/6  Seeding demo content"
npm run --silent db:seed || echo "      no profiles yet — sign up on the live site, then run: npm run db:seed"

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

# AUTH_SECRET is generated once. Regenerating it signs everybody out.
if ! vercel env ls production 2>/dev/null | grep -q AUTH_SECRET; then
  set_env AUTH_SECRET "$(openssl rand -base64 32)"
fi

# ---------------------------------------------------------------------------
# 5. Deploy
# ---------------------------------------------------------------------------
bold "5/6  Building and deploying"
DEPLOY_URL="$(vercel deploy --prod --yes 2>&1 | tee /dev/stderr | grep -Eo 'https://[a-zA-Z0-9.-]+\.vercel\.app' | tail -1)"
[ -n "$DEPLOY_URL" ] || fail "Deploy finished but no URL was returned — check the output above."

# ---------------------------------------------------------------------------
# 6. Point auth at the real origin, then redeploy so it takes effect
# ---------------------------------------------------------------------------
bold "6/6  Pointing auth at $DEPLOY_URL"
set_env AUTH_URL "$DEPLOY_URL"
set_env NEXT_PUBLIC_SITE_URL "$DEPLOY_URL"
vercel deploy --prod --yes >/dev/null 2>&1

echo ""
bold "Live: $DEPLOY_URL"
echo ""
echo "  Sign up at $DEPLOY_URL/signup"
echo "  Without RESEND_API_KEY the verification link goes to the runtime logs:"
echo "    vercel logs --prod"
echo ""
