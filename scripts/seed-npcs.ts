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
    username: 'elena_vball',
    displayName: 'Elena Rostova',
    bio: 'Beach & indoor volleyball player 🏐 · Training in Marseille · Sunsets, sand court drills & team vibes',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop&crop=face',
    themePreset: 'beige' as const,
    hobbies: [
      { name: 'Volleyball', level: 'obsessed' },
      { name: 'Beach Fitness', level: 'regular' },
      { name: 'Surfing', level: 'curious' },
    ],
    openTo: ['meetups', 'friends'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=720&fit=crop',
        caption: 'Golden hour 2v2 scrimmage on the sand. Nothing beats that feeling when a block clean-clears the net! 🏐🔥',
        tags: ['volleyball', 'beachvolleyball', 'sports', 'marseille'],
        minsAgo: 45,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=720&fit=crop',
        caption: 'Tournament weekend ready! Team sneakers, knee pads, and fresh hydration mix packed. Let’s do this! 💪',
        tags: ['volleyballlife', 'teamwork', 'matchday'],
        minsAgo: 1400,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=720&fit=crop',
        caption: 'Post-match wind down by the Mediterranean sea. Muscles aching but heart full.',
        tags: ['recovery', 'sea', 'sunset'],
        minsAgo: 4300,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=720&fit=crop',
    },
    board: { title: 'Court & Beach Drills', postIndex: 0 },
  },
  {
    username: 'alex_dev',
    displayName: 'Alex Chen',
    bio: 'Backend architect & Rust compiler nerd 🦀 · Paris · Building open-source tools & minimal desk setups',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face',
    themePreset: 'dark' as const,
    hobbies: [
      { name: 'Software Engineering', level: 'obsessed' },
      { name: 'Rust & Systems', level: 'obsessed' },
      { name: 'Mechanical Keyboards', level: 'learning' },
    ],
    openTo: ['collabs', 'coffee'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=720&fit=crop',
        caption: 'Refactored our async pipeline to eliminate thread contention. Reduced p99 latency by 42ms. Clean code Sunday! 🦀⚡',
        tags: ['rustlang', 'backend', 'coding', 'tech'],
        minsAgo: 120,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=720&fit=crop',
        caption: 'Late night terminal sessions with Neovim and dark neon syntax highlighting. The flow state is real.',
        tags: ['developer', 'neovim', 'setup', 'linux'],
        minsAgo: 2200,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=720&fit=crop',
        caption: 'Built a custom 40% split ergonomic keyboard with lubricated tactile switches. Typing sounds like raindrops on marble!',
        tags: ['mechanicalkeyboards', 'diy', 'desksetup'],
        minsAgo: 5800,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=720&fit=crop',
    },
    board: { title: 'Code & Setups', postIndex: 1 },
  },
  {
    username: 'chef_nour',
    displayName: 'Nour Benali',
    bio: 'Pastry chef & gastronomy explorer 🍳 · Lyon · Artisanal sourdough, hand-rolled pasta & brown butter',
    avatarUrl: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop&crop=face',
    themePreset: 'beige' as const,
    hobbies: [
      { name: 'Artisanal Cooking', level: 'obsessed' },
      { name: 'Pastry & Baking', level: 'obsessed' },
      { name: 'Fermentation', level: 'curious' },
    ],
    openTo: ['collabs', 'meetups'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=720&fit=crop',
        caption: 'Hand-folded tagliatelle with wild chanterelles and aged Parmigiano Reggiano. Simple ingredients, infinite patience. 🍝✨',
        tags: ['pasta', 'cooking', 'homechef', 'foodie'],
        minsAgo: 180,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=720&fit=crop',
        caption: 'High-hydration sourdough batard baked in a cast-iron Dutch oven at 250°C. Listen to that ear crackle!',
        tags: ['sourdough', 'baking', 'breadmaker'],
        minsAgo: 1900,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=720&fit=crop',
        caption: 'Testing a classic French tarte tatin with caramelized pink lady apples and vanilla bean cream.',
        tags: ['pastry', 'frenchcuisine', 'desserts'],
        minsAgo: 5100,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=720&fit=crop',
    },
    board: { title: 'Kitchen Laboratory', postIndex: 0 },
  },
  {
    username: 'sora_iot',
    displayName: 'Sora Takahashi',
    bio: 'Hardware hacker & IoT tinkerer 🤖 · Tokyo · ESP32 chips, soldering iron smoke, edge AI sensors',
    avatarUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&h=400&fit=crop&crop=face',
    themePreset: 'dark' as const,
    hobbies: [
      { name: 'IoT & Microcontrollers', level: 'obsessed' },
      { name: 'Robotics', level: 'learning' },
      { name: '3D Printing', level: 'regular' },
    ],
    openTo: ['learning', 'collabs'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=720&fit=crop',
        caption: 'Designed a custom PCB for a micro plant sensor system with ESP32 & E-Ink display. Zero power drain in sleep mode! 📟⚡',
        tags: ['iot', 'esp32', 'electronics', 'hardware'],
        minsAgo: 90,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=720&fit=crop',
        caption: 'Calibrating a 6-axis robotic arm with stepper motors and custom 3D printed joints. It can stack dice now!',
        tags: ['robotics', '3dprinting', 'maker'],
        minsAgo: 3100,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=720&fit=crop',
        caption: 'Late night soldering lab. The smell of rosin flux and hot solder is oddly comforting.',
        tags: ['soldering', 'workbench', 'circuits'],
        minsAgo: 6400,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=720&fit=crop',
    },
    board: { title: 'Circuitry & Sensors', postIndex: 0 },
  },
  {
    username: 'rio_frames',
    displayName: 'Rio Tanaka',
    bio: 'Film photographer & visual storyteller 📸 · Tokyo / Berlin · Shooting Leica M6 with Portra 400',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop&crop=face',
    themePreset: 'grey' as const,
    hobbies: [
      { name: 'Film Photography', level: 'obsessed' },
      { name: 'Street Photography', level: 'obsessed' },
      { name: 'Darkroom Printing', level: 'learning' },
    ],
    openTo: ['meetups', 'collabs'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=720&fit=crop',
        caption: 'Just scanned a fresh roll of Kodak Portra 400 from rainy Shinjuku. The reflections on wet asphalt never get old.',
        tags: ['filmphotography', 'portra400', 'streetphotography', 'tokyo'],
        minsAgo: 60,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=720&fit=crop',
        caption: 'Early morning shadows across Alexanderplatz. 35mm lens locked at f/5.6.',
        tags: ['leica', 'berlin', '35mm', 'analog'],
        minsAgo: 1600,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=720&fit=crop',
        caption: 'Black & White street portrait shot on Ilford HP5 pushed 2 stops. Raw texture and genuine emotion.',
        tags: ['bnw', 'ilfordhp5', 'portrait'],
        minsAgo: 4900,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=720&fit=crop',
    },
    board: { title: 'Analog Frames', postIndex: 1 },
  },
  {
    username: 'kai_gamer',
    displayName: 'Kai Lindqvist',
    bio: 'Indie game developer & speedrunner 🎮 · Stockholm · Pixel art, Unreal Engine 5 & retro arcade restoration',
    avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop&crop=face',
    themePreset: 'dark' as const,
    hobbies: [
      { name: 'Indie Game Dev', level: 'obsessed' },
      { name: 'Retro Gaming', level: 'obsessed' },
      { name: 'Pixel Art', level: 'learning' },
    ],
    openTo: ['jams', 'friends'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=720&fit=crop',
        caption: 'Working on lighting shaders for our upcoming retro synthwave platformer game in Unreal Engine 5! 🕹️👾',
        tags: ['gamedev', 'indiegame', 'ue5', 'pixelart'],
        minsAgo: 210,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=720&fit=crop',
        caption: 'Restored a 1992 arcade cabinet CRT screen today! The color depth and scanlines are night and day compared to LCDs.',
        tags: ['retrogaming', 'arcade', 'diy', 'gaming'],
        minsAgo: 2700,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=720&fit=crop',
        caption: 'Competitive gaming weekend stream lounge setup. Dual monitors, custom fightstick, and cold iced coffee.',
        tags: ['esports', 'setup', 'streamer'],
        minsAgo: 6200,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=720&fit=crop',
    },
    board: { title: 'Game Design & Arcade', postIndex: 0 },
  },
  {
    username: 'marco_barista',
    displayName: 'Marco Rossi',
    bio: 'Specialty coffee roaster & barista ☕ · Florence · Single origin beans, V60 pour-overs & 9-bar espresso extraction',
    avatarUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop&crop=face',
    themePreset: 'beige' as const,
    hobbies: [
      { name: 'Specialty Coffee', level: 'obsessed' },
      { name: 'Coffee Roasting', level: 'obsessed' },
      { name: 'Latte Art', level: 'learning' },
    ],
    openTo: ['meetups', 'collabs'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=720&fit=crop',
        caption: 'Fresh Ethiopian Yirgacheffe harvest! Tasting notes: Bergamot, blueberry sweetness & Jasmine aroma. Pure magic in a cup. ☕✨',
        tags: ['specialtycoffee', 'v60', 'coffeegeeks', 'barista'],
        minsAgo: 150,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=720&fit=crop',
        caption: 'Dialed in a 18g in / 36g out espresso shot in 28 seconds on our lever machine. Crema thick as velvet.',
        tags: ['espresso', 'levermachine', 'coffeeroaster'],
        minsAgo: 2500,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=720&fit=crop',
        caption: 'Sunday morning pour-over ritual with fresh spring water at 92°C. Slow down and savor the drop.',
        tags: ['pourover', 'slowliving', 'morningcoffee'],
        minsAgo: 5300,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=720&fit=crop',
    },
    board: { title: 'Coffee Lab & Cupping', postIndex: 0 },
  },
  {
    username: 'maya_grooves',
    displayName: 'Maya Lin',
    bio: 'Vinyl collector & modular synth sound designer 🎵 · London · Analog synths, lo-fi beats & crate digging',
    avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=400&fit=crop&crop=face',
    themePreset: 'dark' as const,
    hobbies: [
      { name: 'Vinyl Records', level: 'obsessed' },
      { name: 'Modular Synthesis', level: 'obsessed' },
      { name: 'Lo-Fi Production', level: 'learning' },
    ],
    openTo: ['collabs', 'jams'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=720&fit=crop',
        caption: 'Found an ultra rare 1975 Japanese press jazz fusion record at a flea market today! Clean warm sound. 📻🎶',
        tags: ['vinyl', 'cratedigging', 'jazzfusion', 'analog'],
        minsAgo: 75,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=720&fit=crop',
        caption: 'Patching Eurorack cables for ambient generative soundscapes. No laptop, just voltage and oscillators.',
        tags: ['eurorack', 'modularsynth', 'musicproduction'],
        minsAgo: 1950,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=720&fit=crop',
        caption: 'Late night beatmaking session on MPC. Chopping soul samples with vintage tape warmth.',
        tags: ['lofi', 'beats', 'mpc', 'studio'],
        minsAgo: 4600,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1539375665275-f9de415ef9ac?w=720&fit=crop',
    },
    board: { title: 'Analog Soundscapes', postIndex: 1 },
  },
  {
    username: 'lucas_woodworks',
    displayName: 'Lucas Vance',
    bio: 'Woodworker & furniture craftsman 🪵 · Montreal · Japanese joinery, solid black walnut & hand planes',
    avatarUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=400&h=400&fit=crop&crop=face',
    themePreset: 'beige' as const,
    hobbies: [
      { name: 'Woodworking', level: 'obsessed' },
      { name: 'Japanese Joinery', level: 'learning' },
      { name: 'Furniture Design', level: 'regular' },
    ],
    openTo: ['commissions', 'collabs'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=720&fit=crop',
        caption: 'Hand-cutting dovetail joints for a custom walnut dining table. No nails or screws needed, just pure precision timber craft! 🪵🪚',
        tags: ['woodworking', 'walnut', 'handcraft', 'furniture'],
        minsAgo: 310,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1541123437800-1bb1317badc2?w=720&fit=crop',
        caption: 'First coat of organic Osmo hardwax oil applied to live-edge slab. The grain patterns came alive instantly.',
        tags: ['liveedge', 'woodworking', 'craftsmanship'],
        minsAgo: 2800,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1581783342308-f792dbdd27c5?w=720&fit=crop',
        caption: 'Spent the afternoon sharpening Japanese Kanna hand planes to 8000 grit waterstone. Shavings thin as paper!',
        tags: ['handtools', 'japanesejoinery', 'workshop'],
        minsAgo: 7100,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=720&fit=crop',
    },
    board: { title: 'Timber & Joinery', postIndex: 0 },
  },
  {
    username: 'chloe_3d',
    displayName: 'Chloé Laurent',
    bio: '3D motion artist & generative designer 🎨 · Paris / NYC · Octane render, Blender shaders, glassmorphism & neon loops',
    avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop&crop=face',
    themePreset: 'dark' as const,
    hobbies: [
      { name: '3D Motion Art', level: 'obsessed' },
      { name: 'Generative Shaders', level: 'learning' },
      { name: 'Digital Sculpting', level: 'regular' },
    ],
    openTo: ['collabs', 'commissions'],
    posts: [
      {
        mediaUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=720&fit=crop',
        caption: 'Abstract fluid simulation experiment rendered in Blender Octane. Loved dialing in the chromatic glass dispersion! 💎✨',
        tags: ['3dart', 'blender3d', 'octanerender', 'digitalart'],
        minsAgo: 110,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=720&fit=crop',
        caption: 'Generative math art coded with WebGL fragment shaders. Organic wave movement driven by simple sine waves.',
        tags: ['generativeart', 'webgl', 'codeart', 'creativecoding'],
        minsAgo: 1850,
      },
      {
        mediaUrl: 'https://images.unsplash.com/photo-1633167606207-d840b5070fc2?w=720&fit=crop',
        caption: 'Neon glass typography render for an electronic music album cover art.',
        tags: ['typography', '3dmotion', 'albumart'],
        minsAgo: 5500,
      },
    ],
    story: {
      mediaUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=720&fit=crop',
    },
    board: { title: 'Renders & Shaders', postIndex: 0 },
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
  console.log(`\nSeeding 10 authentic NPCs; target user = @${realProfile.username as string}\n`);

  const npcIds: ObjectId[] = [];

  for (const npc of NPCS) {
    const usernameLower = npc.username.toLowerCase();
    const existing = await db.collection('profiles').findOne({ usernameLower });
    
    let npcId: ObjectId;

    if (existing) {
      npcId = existing._id as ObjectId;
      // Update existing profile with new vibrant details
      await db.collection('profiles').updateOne(
        { _id: npcId },
        {
          $set: {
            displayName: npc.displayName,
            bio: npc.bio,
            avatarUrl: npc.avatarUrl,
            themePreset: npc.themePreset,
            hobbies: npc.hobbies,
            openTo: npc.openTo,
            updatedAt: new Date(),
          },
        }
      );
      // Clean up old posts/stories/boards for this NPC to replace with fresh ones
      await db.collection('posts').deleteMany({ authorId: npcId });
      await db.collection('stories').deleteMany({ authorId: npcId });
      const oldBoards = await db.collection('boards').find({ ownerId: npcId }).toArray();
      const oldBoardIds = oldBoards.map((b) => b._id);
      if (oldBoardIds.length > 0) {
        await db.collection('boardPosts').deleteMany({ boardId: { $in: oldBoardIds } });
        await db.collection('boards').deleteMany({ ownerId: npcId });
      }
      console.log(`  updated @${npc.username}`);
    } else {
      npcId = new ObjectId();
      await db.collection('profiles').insertOne({
        _id: npcId,
        username: npc.username,
        usernameLower,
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
      console.log(`  created @${npc.username}`);
    }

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
        likeCount: Math.floor(Math.random() * 24) + 5,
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

    // Update post count on profile
    await db.collection('profiles').updateOne(
      { _id: npcId },
      { $set: { postCount: postIds.length } }
    );

    npcIds.push(npcId);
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

  console.log(`\n  Successfully seeded/updated ${npcIds.length} realistic NPC profiles · ${followsAdded} new follows established.\n`);
  await client.close();
}

main().catch((err) => {
  console.error(err);
  if (err.errInfo) {
    console.error('Validation details:', JSON.stringify(err.errInfo, null, 2));
  }
  process.exit(1);
});
