/**
 * Seeds 5 realistic NPC (demo) accounts so the app looks alive for
 * screenshots. Each NPC gets a profile, posts, a story, a board, and
 * mutual follows with the real user.
 *
 * Safe to run on production — it only inserts, never deletes.
 * If an NPC username already exists it is left untouched.
 *
 *   REAL_USER=samybkr92 npx tsx scripts/seed-npcs.ts
 *
 * Or without the env var it falls back to the first profile in the DB.
 */
import { config as loadEnv } from 'dotenv';
import { MongoClient, ObjectId } from 'mongodb';

loadEnv({ path: '.env.local' });
loadEnv({ path: '.env' });

const ago = (mins: number) => new Date(Date.now() - mins * 60_000);
const future = (hours: number) => new Date(Date.now() + hours * 60 * 60_000);

// ─────────────────────────────────────────────────────────────────────────────
// NPC definitions
// ─────────────────────────────────────────────────────────────────────────────

const NPCS = [
  {
    username: 'layla_creates',
    displayName: 'Layla Hassan',
    bio: 'Graphic designer & illustrator · Paris 🌿 Making things by hand and on screen',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&h=300&fit=crop&crop=face',
    themePreset: 'dark' as const,
    hobbies: [
      { name: 'Illustration', level: 'passionate' as const },
      { name: 'Typography', level: 'learning' as const },
      { name: 'Ceramics', level: 'curious' as const },
    ],
    openTo: ['collaboration' as const],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=720&fit=crop',
        caption: 'New print series — this one took three weeks of iterations but I think it finally landed ✨',
        tags: ['illustration', 'print', 'graphicdesign'],
        minsAgo: 95,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=720&fit=crop',
        caption: 'Workspace on a quiet Sunday morning. The good kind of slow.',
        tags: ['studio', 'workspace', 'slowmorning'],
        minsAgo: 2800,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=720&fit=crop',
        caption: 'Colour study for an upcoming project. Trying to stay in warm terracotta territory.',
        tags: ['colour', 'design', 'process'],
        minsAgo: 5400,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=720&fit=crop',
    },
    board: { title: 'Color references', postIndex: 0 },
  },
  {
    username: 'rio_frames',
    displayName: 'Rio Tanaka',
    bio: 'Film photographer · Tokyo → Paris · Portra 400 devotee',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&h=300&fit=crop&crop=face',
    themePreset: 'grey' as const,
    hobbies: [
      { name: 'Film photography', level: 'passionate' as const },
      { name: 'Darkroom printing', level: 'learning' as const },
      { name: 'Cycling', level: 'curious' as const },
    ],
    openTo: ['photo-walks' as const],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=720&fit=crop',
        caption: 'Finished a roll of Portra 160 from last autumn. These two frames made the whole thing worth it.',
        tags: ['filmphotography', 'portra160', 'analog'],
        minsAgo: 210,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=720&fit=crop',
        caption: 'Morning light through the curtains. Grabbed my Olympus before even making coffee.',
        tags: ['morninglight', 'analog', 'olympus'],
        minsAgo: 3200,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=720&fit=crop',
        caption: 'Tokyo — shot on HP5 pushed to 3200. The grain feels right.',
        tags: ['tokyo', 'hp5', 'streetphotography'],
        minsAgo: 6100,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=720&fit=crop',
    },
    board: { title: 'Light studies', postIndex: 1 },
  },
  {
    username: 'nour_bakes',
    displayName: 'Nour Benali',
    bio: 'Food stylist & baker · Lyon · Always flour on my sleeves',
    avatarUrl: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=300&h=300&fit=crop&crop=face',
    themePreset: 'beige' as const,
    hobbies: [
      { name: 'Bread baking', level: 'passionate' as const },
      { name: 'Food styling', level: 'passionate' as const },
      { name: 'Ceramics', level: 'learning' as const },
    ],
    openTo: ['collaboration' as const],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=720&fit=crop',
        caption: 'The crust on this batard turned out better than I dared hope. Baked on a stone at 250°C.',
        tags: ['bread', 'sourdough', 'baking'],
        minsAgo: 340,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=720&fit=crop',
        caption: 'Mille-feuille for a shoot. Three days of lamination and it was gone in ten minutes.',
        tags: ['pastry', 'millefeuille', 'foodstyling'],
        minsAgo: 2100,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1561047029-3000c68339ca?w=720&fit=crop',
        caption: 'Crumb shot. This is what a year of failures feels like when it finally works.',
        tags: ['sourdough', 'crumb', 'bread'],
        minsAgo: 4800,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=720&fit=crop',
    },
    board: { title: 'Bread diary', postIndex: 0 },
  },
  {
    username: 'felix_plants',
    displayName: 'Félix Moreau',
    bio: 'Plant parent · Amsterdam · 47 pots and counting 🌱',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&h=300&fit=crop&crop=face',
    themePreset: 'beige' as const,
    hobbies: [
      { name: 'Urban gardening', level: 'passionate' as const },
      { name: 'Botanical illustration', level: 'learning' as const },
      { name: 'Composting', level: 'curious' as const },
    ],
    openTo: [],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=720&fit=crop',
        caption: 'The balcony this week. The tomatoes finally took over and I have no complaints.',
        tags: ['urbangarden', 'balcony', 'plants'],
        minsAgo: 480,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1459156212016-c812468e2115?w=720&fit=crop',
        caption: 'Morning light through the monstera. This is all I need honestly.',
        tags: ['monstera', 'plants', 'indoorplants'],
        minsAgo: 3600,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?w=720&fit=crop',
        caption: 'Propagation station finally paying off. Ten new plants from cuttings this month.',
        tags: ['propagation', 'plantparent', 'plants'],
        minsAgo: 7200,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=720&fit=crop',
    },
    board: { title: 'Green corners', postIndex: 1 },
  },
  {
    username: 'sahar_reads',
    displayName: 'Sahar Ahmadi',
    bio: 'Reader, slow traveler, and chronic journal-filler · London',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&h=300&fit=crop&crop=face',
    themePreset: 'grey' as const,
    hobbies: [
      { name: 'Reading', level: 'passionate' as const },
      { name: 'Journaling', level: 'passionate' as const },
      { name: 'Slow travel', level: 'curious' as const },
    ],
    openTo: [],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=720&fit=crop',
        caption: 'Reorganised the shelves again. Not by colour this time — by feeling.',
        tags: ['books', 'bookshelf', 'reading'],
        minsAgo: 720,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?w=720&fit=crop',
        caption: 'Morning pages and a good tea. Some days this is enough.',
        tags: ['journaling', 'morningroutine', 'slowliving'],
        minsAgo: 2400,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=720&fit=crop',
        caption: "A corner of the café where I write. Discovered it six months ago; haven't written anywhere else since.",
        tags: ['reading', 'cafe', 'slowtravel'],
        minsAgo: 5900,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=720&fit=crop',
    },
    board: { title: 'Quiet hours', postIndex: 2 },
  },
];

// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) { console.error('MONGODB_URI is not set.'); process.exit(1); }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? 'kindly');

  const realUsername = process.env.REAL_USER ?? process.argv[2];
  let realProfile = realUsername
    ? await db.collection('profiles').findOne({ usernameLower: realUsername.toLowerCase() })
    : null;
  if (!realProfile) {
    const all = await db.collection('profiles').find().sort({ createdAt: 1 }).limit(1).toArray();
    realProfile = all[0] ?? null;
  }
  if (!realProfile) {
    console.error('No profiles in the database. Sign up first.');
    process.exit(1);
  }
  console.log(`\nSeeding NPCs; real user = @${realProfile.username as string}\n`);

  const npcIds: ObjectId[] = [];

  for (const npc of NPCS) {
    const existing = await db.collection('profiles').findOne({ usernameLower: npc.username.toLowerCase() });
    if (existing) {
      console.log(`  skip  @${npc.username} (already exists)`);
      npcIds.push(existing._id as ObjectId);
      continue;
    }

    const npcId = new ObjectId();
    await db.collection('profiles').insertOne({
      _id: npcId,
      username: npc.username,
      usernameLower: npc.username.toLowerCase(),
      displayName: npc.displayName,
      bio: npc.bio,
      avatarUrl: npc.avatarUrl,
      themePreset: npc.themePreset,
      tags: [],
      hobbies: npc.hobbies,
      openTo: npc.openTo,
      isAdmin: false,
      followerCount: 1,
      followingCount: 1,
      postCount: npc.posts.length,
      createdAt: ago(Math.floor(Math.random() * 60 * 24 * 90) + 1440),
      updatedAt: ago(10),
    });

    const postIds: ObjectId[] = [];
    for (const p of npc.posts) {
      const postId = new ObjectId();
      await db.collection('posts').insertOne({
        _id: postId,
        authorId: npcId,
        caption: p.caption,
        mediaUrl: p.mediaUrl,
        mediaType: 'image',
        tags: p.tags,
        likeCount: Math.floor(Math.random() * 24) + 2,
        repostCount: Math.floor(Math.random() * 4),
        commentCount: 0,
        createdAt: ago(p.minsAgo),
      });
      postIds.push(postId);
    }

    await db.collection('stories').insertOne({
      _id: new ObjectId(),
      authorId: npcId,
      mediaUrl: npc.story.mediaUrl,
      mediaType: 'image',
      createdAt: ago(Math.floor(Math.random() * 120) + 10),
      expiresAt: future(22),
    });

    const boardId = new ObjectId();
    const boardPostId = postIds[npc.board.postIndex] ?? postIds[0];
    await db.collection('boards').insertOne({
      _id: boardId,
      ownerId: npcId,
      title: npc.board.title,
      postCount: 1,
      createdAt: ago(Math.floor(Math.random() * 60 * 24 * 30) + 480),
    });
    await db.collection('boardPosts').insertOne({
      _id: new ObjectId(),
      boardId,
      postId: boardPostId,
      ownerId: npcId,
      addedAt: ago(Math.floor(Math.random() * 1440) + 60),
    });

    npcIds.push(npcId);
    console.log(`  added @${npc.username} — ${npc.posts.length} posts, 1 story, 1 board`);
  }

  const realId = realProfile._id as ObjectId;
  let followsAdded = 0;
  for (const npcId of npcIds) {
    for (const [from, to] of [[realId, npcId], [npcId, realId]] as [ObjectId, ObjectId][]) {
      const exists = await db.collection('follows').findOne({ followerId: from, followingId: to });
      if (!exists) {
        await db.collection('follows').insertOne({
          _id: new ObjectId(), followerId: from, followingId: to, createdAt: ago(5000),
        });
        followsAdded++;
      }
    }
  }

  for (const id of [realId, ...npcIds]) {
    const followerCount = await db.collection('follows').countDocuments({ followingId: id });
    const followingCount = await db.collection('follows').countDocuments({ followerId: id });
    await db.collection('profiles').updateOne({ _id: id }, { $set: { followerCount, followingCount } });
  }

  console.log(`\n  ${npcIds.length} NPC profiles · ${followsAdded} new follows\n`);
  await client.close();
}

main().catch((err) => { console.error(err); process.exit(1); });
