/**
 * Recomputes every denormalised counter from the rows that back it.
 *
 *   npm run db:repair
 *
 * Counters exist because likes and reposts are public in kindly and get read on
 * every render. That speed costs correctness: an increment can fail on its own,
 * leaving a number that no longer matches reality and that nothing in the UI
 * would flag. This is the escape hatch — `npm run db:verify` detects drift,
 * this fixes it.
 *
 * Safe to run any time. It only ever writes counters, never content.
 */
import { config as loadEnv } from 'dotenv';
import { MongoClient } from 'mongodb';
import { COLLECTIONS } from '../src/lib/db/names';

loadEnv({ path: '.env.local' });
loadEnv({ path: '.env' });

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set.');
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(process.env.MONGODB_DB ?? 'kindly');

  console.log(`\nRepairing counters in "${db.databaseName}"\n`);
  let fixed = 0;

  const posts = await db.collection(COLLECTIONS.posts).find().toArray();
  for (const post of posts) {
    const [likeCount, repostCount, commentCount] = await Promise.all([
      db.collection(COLLECTIONS.likes).countDocuments({ postId: post._id }),
      db.collection(COLLECTIONS.reposts).countDocuments({ postId: post._id }),
      db.collection(COLLECTIONS.comments).countDocuments({ postId: post._id }),
    ]);

    if (
      post.likeCount !== likeCount ||
      post.repostCount !== repostCount ||
      post.commentCount !== commentCount
    ) {
      await db
        .collection(COLLECTIONS.posts)
        .updateOne({ _id: post._id }, { $set: { likeCount, repostCount, commentCount } });
      console.log(
        `  post ${String(post._id).slice(-6)}  ` +
          `likes ${post.likeCount}->${likeCount}  ` +
          `reposts ${post.repostCount}->${repostCount}  ` +
          `comments ${post.commentCount}->${commentCount}`
      );
      fixed++;
    }
  }

  const profiles = await db.collection(COLLECTIONS.profiles).find().toArray();
  for (const prof of profiles) {
    const [followerCount, followingCount, postCount] = await Promise.all([
      db.collection(COLLECTIONS.follows).countDocuments({ followingId: prof._id }),
      db.collection(COLLECTIONS.follows).countDocuments({ followerId: prof._id }),
      db.collection(COLLECTIONS.posts).countDocuments({ authorId: prof._id }),
    ]);

    if (
      prof.followerCount !== followerCount ||
      prof.followingCount !== followingCount ||
      prof.postCount !== postCount
    ) {
      await db
        .collection(COLLECTIONS.profiles)
        .updateOne({ _id: prof._id }, { $set: { followerCount, followingCount, postCount } });
      console.log(
        `  @${prof.username}  ` +
          `followers ${prof.followerCount}->${followerCount}  ` +
          `following ${prof.followingCount}->${followingCount}  ` +
          `posts ${prof.postCount}->${postCount}`
      );
      fixed++;
    }
  }

  // Boards carry a count too, and deleting a post leaves a dangling entry.
  const boards = await db.collection(COLLECTIONS.boards).find().toArray();
  for (const board of boards) {
    const postCount = await db
      .collection(COLLECTIONS.boardPosts)
      .countDocuments({ boardId: board._id });
    if (board.postCount !== postCount) {
      await db
        .collection(COLLECTIONS.boards)
        .updateOne({ _id: board._id }, { $set: { postCount } });
      console.log(`  board "${board.title}"  ${board.postCount}->${postCount}`);
      fixed++;
    }
  }

  console.log(fixed === 0 ? '\n  Nothing to fix.\n' : `\n  Repaired ${fixed} record(s).\n`);
  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
