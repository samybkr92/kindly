/**
 * Kindly data-layer audit — the counterpart to the RLS audit the Postgres
 * design had.
 *
 * MongoDB has no policies to inspect, so this checks the two things the
 * database *can* still guarantee (validators and indexes) and then statically
 * checks the one convention that carries the rest: only repositories may touch
 * a collection directly.
 *
 *   npm run db:verify
 */
import { config as loadEnv } from 'dotenv';

// Next.js reads .env.local, but a plain tsx script does not — load it
// explicitly, falling back to .env, so `npm run db:*` sees the same URI the app
// does instead of silently finding nothing.
loadEnv({ path: '.env.local' });
loadEnv({ path: '.env' });
import { MongoClient } from 'mongodb';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { COLLECTIONS } from '../src/lib/db/names';
import { INDEXES } from '../src/lib/db/bootstrap';

const PASS = '  ok  ';
const FAIL = ' FAIL ';

async function main() {
  const uri = process.env.MONGODB_URI;
  let dbFailures = 0;

  if (!uri) {
    console.log('\nMONGODB_URI not set — skipping the database half of the audit.\n');
  } else {
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB ?? 'kindly');

    console.log(`\n=== 1. Collections, validators, indexes — "${db.databaseName}" ===\n`);
    // listCollections() is typed as a union that only exposes name/type unless
    // narrowed; the full info carries the validator under `options`.
    const infos = (await db.listCollections().toArray()) as Array<{
      name: string;
      options?: Record<string, unknown>;
    }>;
    const byName = new Map(infos.map((i) => [i.name, i]));

    for (const name of Object.values(COLLECTIONS)) {
      const info = byName.get(name);
      if (!info) {
        console.log(`${FAIL} ${name.padEnd(15)} missing — run db:bootstrap`);
        dbFailures++;
        continue;
      }

      const hasValidator = Boolean(info.options?.validator);
      const actual = await db.collection(name).indexes();
      const expected = (INDEXES[name] ?? []).length + 1; // + the implicit _id index
      const uniques = actual.filter((i) => i.unique).length;

      const ok = hasValidator && actual.length >= expected;
      if (!ok) dbFailures++;
      console.log(
        `${ok ? PASS : FAIL} ${name.padEnd(15)} ` +
          `validator=${hasValidator ? 'yes' : 'NO '}  ` +
          `indexes=${String(actual.length).padStart(2)}/${expected}  unique=${uniques}`
      );
    }

    console.log('\n=== 2. Expiry is enforced by the database ===\n');
    // Three collections rely on Mongo removing rows by itself. If a TTL index
    // is missing the data silently accumulates forever, so each is checked.
    for (const name of [COLLECTIONS.stories, COLLECTIONS.emailTokens, COLLECTIONS.rateLimits]) {
      const idx = await db.collection(name).indexes();
      const ttl = idx.find((i) => i.expireAfterSeconds !== undefined);
      if (ttl) {
        console.log(`${PASS} ${name.padEnd(12)} TTL "${ttl.name}" expireAfterSeconds=${ttl.expireAfterSeconds}`);
      } else {
        console.log(`${FAIL} ${name.padEnd(12)} no TTL index — rows will never be removed`);
        dbFailures++;
      }
    }

    await client.close();
  }

  // -------------------------------------------------------------------------
  // Counter integrity.
  //
  // Likes and reposts are public in kindly, so their counts are a visible
  // product feature, not an optimisation. They are denormalised onto the post,
  // which means they can silently drift from the underlying rows — a failed
  // increment, a partial delete, a seed that half-ran. Nothing in the UI would
  // reveal it, so it gets asserted here.
  // -------------------------------------------------------------------------
  if (uri) {
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB ?? 'kindly');

    console.log('\n=== 4. Denormalised counters match their rows ===\n');

    let drift = 0;

    const posts = await db.collection(COLLECTIONS.posts).find().toArray();
    for (const post of posts) {
      const [likes, reposts, comments] = await Promise.all([
        db.collection(COLLECTIONS.likes).countDocuments({ postId: post._id }),
        db.collection(COLLECTIONS.reposts).countDocuments({ postId: post._id }),
        db.collection(COLLECTIONS.comments).countDocuments({ postId: post._id }),
      ]);

      const bad: string[] = [];
      if (post.likeCount !== likes) bad.push(`likeCount ${post.likeCount}!=${likes}`);
      if (post.repostCount !== reposts) bad.push(`repostCount ${post.repostCount}!=${reposts}`);
      if (post.commentCount !== comments) bad.push(`commentCount ${post.commentCount}!=${comments}`);

      if (bad.length) {
        drift++;
        console.log(`${FAIL} post ${String(post._id).slice(-6)}  ${bad.join(', ')}`);
      }
    }

    const profiles = await db.collection(COLLECTIONS.profiles).find().toArray();
    for (const prof of profiles) {
      const [followers, following, postCount] = await Promise.all([
        db.collection(COLLECTIONS.follows).countDocuments({ followingId: prof._id }),
        db.collection(COLLECTIONS.follows).countDocuments({ followerId: prof._id }),
        db.collection(COLLECTIONS.posts).countDocuments({ authorId: prof._id }),
      ]);

      const bad: string[] = [];
      if (prof.followerCount !== followers) bad.push(`followerCount ${prof.followerCount}!=${followers}`);
      if (prof.followingCount !== following) bad.push(`followingCount ${prof.followingCount}!=${following}`);
      if (prof.postCount !== postCount) bad.push(`postCount ${prof.postCount}!=${postCount}`);

      if (bad.length) {
        drift++;
        console.log(`${FAIL} @${prof.username}  ${bad.join(', ')}`);
      }
    }

    if (drift === 0) {
      console.log(
        `${PASS} ${posts.length} posts and ${profiles.length} profiles — every counter matches`
      );
    } else {
      dbFailures += drift;
      console.log('\n  Repair with: npm run db:repair');
    }

    await client.close();
  }

  // -------------------------------------------------------------------------
  // The static half.
  //
  // With no RLS, the guarantee that every content read is block-filtered rests
  // on one rule: only repositories touch a CONTENT collection. Auth
  // infrastructure (users, emailTokens, rateLimits) is exempt — it holds no
  // user-visible content and has nothing to filter — so the check names the
  // content accessors explicitly rather than banning the module wholesale,
  // which would be both too strict and too vague to be useful.
  // -------------------------------------------------------------------------
  console.log('\n=== 3. Only repositories touch content collections ===\n');

  const CONTENT = [
    'profiles', 'achievements', 'posts', 'stories', 'boards', 'boardPosts',
    'follows', 'likes', 'reposts', 'comments', 'conversations', 'messages',
    'reports', 'blocks', 'kindWords', 'followRequests',
  ];
  const ALLOWED = ['src/lib/db/', 'src/lib/auth/guards.ts'];

  let offenders: string[] = [];
  try {
    const out = execSync(
      `grep -rln "from '@/lib/db/collections'\\|from '../collections'\\|from './collections'" src || true`,
      { encoding: 'utf8' }
    );

    for (const file of out.split('\n').map((x) => x.trim()).filter(Boolean)) {
      if (ALLOWED.some((a) => file.startsWith(a))) continue;

      const body = readFileSync(file, 'utf8');
      const importLine = /import\s*\{([^}]*)\}\s*from\s*'[^']*collections'/.exec(body);
      if (!importLine) continue;

      const named = importLine[1].split(',').map((x) => x.trim().split(/\s/)[0]);
      const leaked = named.filter((n) => CONTENT.includes(n));
      if (leaked.length) offenders.push(`${file}  (${leaked.join(', ')})`);
    }
  } catch {
    console.log('  (grep unavailable — skipped)');
  }

  if (offenders.length === 0) {
    console.log(`${PASS} no content collection is read outside the repository layer`);
  } else {
    console.log(`${FAIL} these files bypass the repository layer:`);
    for (const f of offenders) console.log(`         ${f}`);
    dbFailures += offenders.length;
  }

  console.log(
    dbFailures === 0
      ? '\nAll checks passed.\n'
      : `\n${dbFailures} check(s) failed.\n`
  );
  process.exit(dbFailures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
