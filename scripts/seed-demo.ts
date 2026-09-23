/**
 * Demo content.
 *
 * An empty social app is indistinguishable from a broken one — every surface
 * renders its empty state and nothing can be judged. This fills the database
 * with enough real content (actual image bytes in GridFS, not placeholder
 * URLs) to see the feed, grids, boards, timelines and counts working.
 *
 *   npm run db:seed -- --wipe-all-content
 *
 * DESTRUCTIVE: it first deletes EVERY post, like, repost, comment, story,
 * board, timeline entry and follow — not just seeded ones — so it is for an
 * empty development database only, and refuses to run without the flag. It
 * never touches users, profiles or auth. Never call it from a deploy.
 */
import { config as loadEnv } from 'dotenv';
import { MongoClient, ObjectId, GridFSBucket, type Db } from 'mongodb';
import { deflateSync } from 'node:zlib';

loadEnv({ path: '.env.local' });
loadEnv({ path: '.env' });

// ---------------------------------------------------------------------------
// Minimal PNG encoder, so seeding needs no image dependency.
// ---------------------------------------------------------------------------
function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

type Shader = (x: number, y: number, w: number, h: number) => [number, number, number];

function png(width: number, height: number, shade: Shader): Buffer {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  let o = 0;
  for (let y = 0; y < height; y++) {
    raw[o++] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const [r, g, b] = shade(x, y, width, height);
      raw[o++] = Math.max(0, Math.min(255, r | 0));
      raw[o++] = Math.max(0, Math.min(255, g | 0));
      raw[o++] = Math.max(0, Math.min(255, b | 0));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 6 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const SHADERS: Record<string, Shader> = {
  dunes: (x, y, w, h) => {
    const t = y / h;
    const band = Math.sin(x / 70 + t * 5) * 0.06;
    return [mix(236, 158, t + band), mix(214, 118, t + band), mix(186, 88, t + band)];
  },
  kiln: (x, y, w, h) => {
    const d = Math.hypot(x - w * 0.5, y - h * 0.62) / (w * 0.5);
    const g = Math.max(0, 1 - d);
    return [mix(48, 226, g), mix(42, 132, g ** 1.6), mix(40, 74, g ** 2.4)];
  },
  shelf: (x, y, w, h) => {
    const onShelf = Math.floor(y / (h / 5)) % 2 === 0;
    const book = Math.floor(x / 26) % 5;
    const pal: [number, number, number][] = [
      [176, 92, 74],
      [92, 108, 88],
      [206, 178, 132],
      [74, 82, 104],
      [150, 126, 102],
    ];
    return onShelf ? pal[book] : [232, 224, 210];
  },
  bread: (x, y, w, h) => {
    const d = Math.hypot(x - w * 0.5, y - h * 0.5) / (w * 0.46);
    const crust = Math.max(0, 1 - Math.abs(d - 0.85) * 7);
    const g = Math.max(0, 1 - d);
    return [
      mix(238, 168, g) + crust * 24,
      mix(226, 112, g) - crust * 12,
      mix(206, 62, g) - crust * 18,
    ];
  },
  linen: (x, y) => {
    const w1 = Math.sin(x / 3) * 4 + Math.sin(y / 3) * 4;
    return [226 + w1, 220 + w1, 208 + w1];
  },
  ferns: (x, y) => {
    const v = (Math.sin(x / 40) * Math.cos(y / 55) + 1) / 2;
    return [mix(58, 122, v), mix(84, 158, v), mix(56, 96, v)];
  },
};

async function storePng(db: Db, name: string, ownerId: ObjectId, kind: string) {
  const bytes = png(720, 720, SHADERS[name]);
  const gfs = new GridFSBucket(db, { bucketName: 'media' });
  const id = new ObjectId();
  await new Promise<void>((resolve, reject) => {
    const s = gfs.openUploadStreamWithId(id, `${kind}-${id.toHexString()}`, {
      contentType: 'image/png',
      metadata: { ownerId: ownerId.toHexString(), kind },
    });
    s.on('error', reject);
    s.on('finish', () => resolve());
    s.end(bytes);
  });
  return `/api/media/${id.toHexString()}`;
}

const ago = (mins: number) => new Date(Date.now() - mins * 60_000);

async function main() {
  if (!process.argv.includes('--wipe-all-content')) {
    console.error(
      'Refusing to seed: this deletes every post, like, repost, comment, story,\n' +
      'board, timeline entry and follow in the database, then adds demo content.\n' +
      'It is for an empty development database only. If that is really what you\n' +
      'want: npm run db:seed -- --wipe-all-content'
    );
    process.exit(1);
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set.');
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? 'kindly');

  const profiles = await db.collection('profiles').find().toArray();
  if (profiles.length === 0) {
    console.error('No profiles yet. Sign up on the site first, then re-run.');
    process.exit(1);
  }

  // Works with however many real accounts exist. On a fresh deployment that is
  // usually one, and everything is attributed to it — seeding invented accounts
  // onto a public site would put people there who never signed up.
  const by = (u: string) => profiles.find((p) => p.usernameLower === u);
  const pick = (i: number) => profiles[i % profiles.length];

  const mira = by('mira_k') ?? pick(0);
  const bo = by('bo_test') ?? pick(1);
  const cy = by('cy_test') ?? pick(2);

  const solo = profiles.length < 2;
  if (solo) {
    console.log(`Single profile (@${mira.username}) — seeding posts, board, timeline`);
    console.log('and stories. Follows, likes and comments need a second account.\n');
  }

  console.log(`\nSeeding for @${mira.username}, @${bo.username}, @${cy.username}\n`);

  // Clear previously seeded content so re-running stays clean.
  for (const c of [
    'posts', 'likes', 'reposts', 'comments', 'stories',
    'achievements', 'boards', 'boardPosts', 'follows',
  ]) {
    await db.collection(c).deleteMany({});
  }

  const plan = [
    { author: mira, img: 'dunes', caption: 'Late light on the dunes. Portra 400, pushed a stop.', tags: ['film-photography', 'portra400'], minsAgo: 40 },
    { author: bo, img: 'kiln', caption: 'Opened the kiln at 6am. Three survived, two did not.', tags: ['ceramics', 'making'], minsAgo: 180 },
    { author: cy, img: 'shelf', caption: 'Reorganised the whole shelf by spine colour. Regret nothing.', tags: ['thrifting', 'books'], minsAgo: 320 },
    { author: mira, img: 'bread', caption: 'Sixth attempt. The crumb finally opened up.', tags: ['bread', 'sourdough'], minsAgo: 900 },
    { author: bo, img: 'linen', caption: 'Undyed linen, before it goes in the indigo vat.', tags: ['making', 'textiles'], minsAgo: 1500 },
    { author: cy, img: 'ferns', caption: 'The north-facing window is finally earning its keep.', tags: ['plants'], minsAgo: 2600 },
  ];

  const posts: { id: ObjectId; author: ObjectId }[] = [];

  for (const item of plan) {
    const url = await storePng(db, item.img, item.author._id, 'post');
    const id = new ObjectId();
    await db.collection('posts').insertOne({
      _id: id,
      authorId: item.author._id,
      caption: item.caption,
      mediaUrl: url,
      mediaType: 'image',
      tags: item.tags,
      likeCount: 0,
      repostCount: 0,
      commentCount: 0,
      createdAt: ago(item.minsAgo),
    });
    posts.push({ id, author: item.author._id });
    console.log(`  post  @${item.author.username}  ${item.caption.slice(0, 38)}…`);
  }

  // Follows: everyone follows everyone, so every feed has content.
  const ids = [...new Set([mira._id, bo._id, cy._id].map(String))].map(
    (h) => profiles.find((p) => String(p._id) === h)!._id
  );
  for (const a of ids) {
    for (const b of ids) {
      if (a.equals(b)) continue;
      await db.collection('follows').insertOne({
        _id: new ObjectId(), followerId: a, followingId: b, createdAt: ago(5000),
      });
    }
  }
  const others = Math.max(0, ids.length - 1);
  await db.collection('profiles').updateMany(
    { _id: { $in: ids } },
    { $set: { followerCount: others, followingCount: others } }
  );
  // postCount is recomputed from the rows actually inserted.
  for (const id of ids) {
    const n = await db.collection('posts').countDocuments({ authorId: id });
    await db.collection('profiles').updateOne({ _id: id }, { $set: { postCount: n } });
  }

  // Likes and reposts are public in kindly, so the counts must be real rows.
  for (const p of solo ? [] : posts) {
    const likers = ids.filter((i) => !i.equals(p.author));
    for (const l of likers) {
      await db.collection('likes').insertOne({
        _id: new ObjectId(), userId: l, postId: p.id, createdAt: ago(20),
      });
    }
    await db.collection('posts').updateOne({ _id: p.id }, { $set: { likeCount: likers.length } });
  }

  if (!solo) {
    await db.collection('reposts').insertOne({
      _id: new ObjectId(), userId: mira._id, postId: posts[1].id, createdAt: ago(15),
    });
    await db.collection('posts').updateOne({ _id: posts[1].id }, { $set: { repostCount: 1 } });
  }

  const comments = solo ? [] : [
    { post: posts[0], author: bo, text: 'That grain. What were you shooting it on?' },
    { post: posts[1], author: cy, text: 'The glaze break on the left one is unreal.' },
    { post: posts[3], author: bo, text: 'Sixth is nothing. Took me about twenty.' },
  ];
  for (const c of comments) {
    await db.collection('comments').insertOne({
      _id: new ObjectId(),
      postId: c.post.id,
      authorId: c.author._id,
      postAuthorId: c.post.author,
      content: c.text,
      createdAt: ago(10),
    });
    await db.collection('posts').updateOne({ _id: c.post.id }, { $inc: { commentCount: 1 } });
  }

  // A live story each for two people, so the rail has something in it.
  for (const [who, img] of [[bo, 'kiln'], [cy, 'ferns']] as const) {
    const url = await storePng(db, img as string, who._id, 'story');
    await db.collection('stories').insertOne({
      _id: new ObjectId(),
      authorId: who._id,
      mediaUrl: url,
      mediaType: 'image',
      createdAt: ago(90),
      expiresAt: new Date(Date.now() + 22 * 60 * 60 * 1000),
    });
  }

  const boardId = new ObjectId();
  await db.collection('boards').insertOne({
    _id: boardId,
    ownerId: mira._id,
    title: 'Warm hours',
    postCount: 2,
    createdAt: ago(4000),
  });
  for (const p of [posts[0], posts[4]]) {
    await db.collection('boardPosts').insertOne({
      _id: new ObjectId(), boardId, postId: p.id, ownerId: mira._id, addedAt: ago(300),
    });
  }

  const milestones = [
    { who: mira, title: 'Developed my first roll at home', date: '2024-03-01', icon: '🎞️' },
    { who: mira, title: 'Sourdough starter survived a year', date: '2025-06-01', icon: '🍞' },
    { who: bo, title: 'Threw a bowl that did not collapse', date: '2023-11-01', icon: '🏺' },
  ];
  for (const m of milestones) {
    await db.collection('achievements').insertOne({
      _id: new ObjectId(),
      authorId: m.who._id,
      title: m.title,
      date: new Date(m.date),
      icon: m.icon,
      createdAt: ago(6000),
    });
  }

  console.log(
    `\n  ${posts.length} posts · 6 follows · ${comments.length} comments · 2 stories · 1 board · ${milestones.length} milestones\n`
  );
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
