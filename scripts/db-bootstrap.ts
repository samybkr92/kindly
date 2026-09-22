/**
 * Creates every Kindly collection with its JSON Schema validator and indexes.
 * Idempotent — run it on every deploy.
 *
 *   npm run db:bootstrap
 */
import { config as loadEnv } from 'dotenv';

// Next.js reads .env.local, but a plain tsx script does not — load it
// explicitly, falling back to .env, so `npm run db:*` sees the same URI the app
// does instead of silently finding nothing.
loadEnv({ path: '.env.local' });
loadEnv({ path: '.env' });
import { MongoClient } from 'mongodb';
import { bootstrap } from '../src/lib/db/bootstrap';

async function main() {
  // Schema changes need collMod, which the app's own database user
  // deliberately lacks — a running app that can rewrite its validators could
  // have them switched off by one bad request. Migrations use a separate,
  // more privileged user when one is configured.
  const uri = process.env.MONGODB_MIGRATE_URI ?? process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set. Add it to .env.local first.');
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? 'kindly');

  console.log(`\nBootstrapping "${db.databaseName}"\n`);
  await bootstrap(db);
  console.log('\nDone. Run `npm run db:verify` to check the result.\n');

  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
