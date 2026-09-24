import 'server-only';
import { ObjectId, type Collection, type Document } from 'mongodb';
import {
  achievements, blocks, boardPosts, boards, comments, conversations, emailTokens, feedback, followRequests,
  follows, kindWords, likes, messages, posts, profiles, pushSubscriptions, reports, reposts, stories, users,
} from '../collections';
import { AuthzError } from '@/lib/auth/guards';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { deleteAllMediaOf } from '@/lib/media/storage';
import type { FeedbackKind } from '@/lib/validation/schemas';

/**
 * The account itself: password, a copy of your data, and deleting it all.
 */

export async function changePassword(userId: ObjectId, current: string, next: string): Promise<void> {
  const col = await users();
  const user = await col.findOne({ _id: userId });
  if (!user) throw new AuthzError('Account not found.', 404);
  if (!(await verifyPassword(current, user.passwordHash))) {
    throw new AuthzError('Your current password is not right.', 403);
  }
  await col.updateOne({ _id: userId }, { $set: { passwordHash: await hashPassword(next), updatedAt: new Date() } });
}

export async function saveFeedback(
  userId: ObjectId,
  kind: FeedbackKind,
  message: string,
  userAgent: string | null
): Promise<void> {
  const col = await feedback();
  await col.insertOne({
    _id: new ObjectId(),
    userId,
    kind,
    message,
    ...(userAgent ? { userAgent: userAgent.slice(0, 400) } : {}),
    createdAt: new Date(),
  });
}

/** Everything you made on kindly, as plain JSON (Settings → Account → Download your data). */
export async function exportData(userId: ObjectId, siteUrl: string): Promise<Record<string, unknown>> {
  const abs = (u?: string | null) => (u ? (u.startsWith('/') ? siteUrl + u : u) : null);
  const [pCol, uCol, postCol, sCol, bCol, bpCol, aCol, cCol, lCol, fCol, kwCol, mCol] = await Promise.all([
    profiles(), users(), posts(), stories(), boards(), boardPosts(), achievements(), comments(), likes(), follows(),
    kindWords(), messages(),
  ]);
  const [profile, user] = await Promise.all([pCol.findOne({ _id: userId }), uCol.findOne({ _id: userId })]);
  if (!profile || !user) throw new AuthzError('Account not found.', 404);

  const [myPosts, myStories, myBoards, saved, myAch, myComments, myLikes, following, followers, kwOut, kwIn, sent] =
    await Promise.all([
      postCol.find({ authorId: userId }).sort({ createdAt: -1 }).toArray(),
      sCol.find({ authorId: userId }).toArray(),
      bCol.find({ ownerId: userId }).toArray(),
      bpCol.find({ ownerId: userId }).toArray(),
      aCol.find({ authorId: userId }).toArray(),
      cCol.find({ authorId: userId }).sort({ createdAt: -1 }).toArray(),
      lCol.find({ userId }).sort({ createdAt: -1 }).toArray(),
      fCol.find({ followerId: userId }).toArray(),
      fCol.find({ followingId: userId }).toArray(),
      kwCol.find({ fromId: userId }).toArray(),
      kwCol.find({ toId: userId }).toArray(),
      mCol.find({ senderId: userId, unsentAt: { $exists: false } }).sort({ createdAt: -1 }).limit(5000).toArray(),
    ]);
  const people = await pCol
    .find({ _id: { $in: [...following.map((f) => f.followingId), ...followers.map((f) => f.followerId)] } })
    .project<{ _id: ObjectId; username: string }>({ username: 1 })
    .toArray();
  const handle = new Map(people.map((p) => [p._id.toHexString(), '@' + p.username]));

  return {
    exportedAt: new Date().toISOString(),
    account: { email: user.email, emailVerified: Boolean(user.emailVerified), createdAt: user.createdAt },
    profile: {
      username: profile.username, displayName: profile.displayName, bio: profile.bio ?? null,
      pronouns: profile.pronouns ?? null, location: profile.location ?? null, tags: profile.tags,
      avatar: abs(profile.avatarUrl), cover: abs(profile.bannerUrl), mode: profile.themePreset,
      private: Boolean(profile.isPrivate), openTo: profile.openTo ?? [],
      about: {
        hobbies: profile.hobbies ?? [], skills: profile.skills ?? [], languages: profile.languages ?? [],
        currently: profile.currently ?? [], favorites: profile.favorites ?? [], places: profile.places ?? [],
        links: profile.links ?? [],
      },
    },
    posts: myPosts.map((p) => ({
      id: p._id.toHexString(), caption: p.caption ?? null, tags: p.tags, song: p.songUrl ?? null,
      media: (p.media ?? [{ url: p.mediaUrl, type: p.mediaType }]).map((m) => ({ url: abs(m.url), type: m.type })),
      likes: p.likeCount, reposts: p.repostCount, comments: p.commentCount, createdAt: p.createdAt,
    })),
    stories: myStories.map((s) => ({ media: abs(s.mediaUrl), type: s.mediaType, createdAt: s.createdAt })),
    boards: myBoards.map((b) => ({
      title: b.title,
      posts: saved.filter((x) => x.boardId.equals(b._id)).map((x) => x.postId.toHexString()),
    })),
    timeline: myAch.map((a) => ({ title: a.title, description: a.description ?? null, date: a.date ?? null })),
    comments: myComments.map((c) => ({ post: c.postId.toHexString(), text: c.content, createdAt: c.createdAt })),
    likes: myLikes.map((l) => ({ post: l.postId.toHexString(), at: l.createdAt })),
    following: following.map((f) => handle.get(f.followingId.toHexString()) ?? null).filter(Boolean),
    followers: followers.map((f) => handle.get(f.followerId.toHexString()) ?? null).filter(Boolean),
    kindWords: {
      written: kwOut.map((k) => ({ text: k.text, status: k.status, createdAt: k.createdAt })),
      received: kwIn.map((k) => ({ text: k.text, status: k.status, createdAt: k.createdAt })),
    },
    messagesSent: sent.map((m) => ({
      conversation: m.conversationId.toHexString(), text: m.content ?? null, media: abs(m.mediaUrl), at: m.createdAt,
    })),
  };
}

/** Lowers a counter on many documents without ever going below zero. */
async function lower<T extends Document>(col: Collection<T>, byId: { _id: ObjectId; n: number }[], field: string) {
  for (const { _id, n } of byId) {
    await col.updateOne({ _id } as never, [
      { $set: { [field]: { $max: [0, { $subtract: [`$${field}`, n] }] } } },
    ] as never);
  }
}

async function countBy(col: Collection<Document>, match: Document, key: string) {
  return col
    .aggregate<{ _id: ObjectId; n: number }>([{ $match: match }, { $group: { _id: `$${key}`, n: { $sum: 1 } } }])
    .toArray();
}

/**
 * Deletes the account and everything in it, for good. The password is asked
 * again first. Everyone else's numbers stay true: their follower counts,
 * likes, reposts and comment counts come down by what this account added.
 */
export async function deleteAccount(userId: ObjectId, password: string): Promise<void> {
  const uCol = await users();
  const user = await uCol.findOne({ _id: userId });
  if (!user) throw new AuthzError('Account not found.', 404);
  if (!(await verifyPassword(password, user.passwordHash))) throw new AuthzError('That password is not right.', 403);

  const [pCol, postCol, sCol, bCol, bpCol, fCol, frCol, lCol, rCol, cCol, convCol, mCol, blCol, aCol, kwCol,
    repCol, pushCol, tokCol, fbCol] = await Promise.all([
    profiles(), posts(), stories(), boards(), boardPosts(), follows(), followRequests(), likes(), reposts(),
    comments(), conversations(), messages(), blocks(), achievements(), kindWords(), reports(), pushSubscriptions(),
    emailTokens(), feedback(),
  ]);

  // 1. Their posts, and everything hanging off them — including the places
  //    other people saved them.
  const own = (await postCol.find({ authorId: userId }).project<{ _id: ObjectId }>({ _id: 1 }).toArray()).map((p) => p._id);
  if (own.length) {
    const savedElsewhere = await countBy(bpCol as never, { postId: { $in: own }, ownerId: { $ne: userId } }, 'boardId');
    await lower(bCol, savedElsewhere, 'postCount');
    await Promise.all([
      lCol.deleteMany({ postId: { $in: own } }),
      rCol.deleteMany({ postId: { $in: own } }),
      cCol.deleteMany({ postId: { $in: own } }),
      bpCol.deleteMany({ postId: { $in: own } }),
    ]);
    await postCol.deleteMany({ authorId: userId });
  }

  // 2. Their likes, reposts and comments on other people's posts.
  await lower(postCol, await countBy(lCol as never, { userId }, 'postId'), 'likeCount');
  await lower(postCol, await countBy(rCol as never, { userId }, 'postId'), 'repostCount');
  await lower(postCol, await countBy(cCol as never, { authorId: userId }, 'postId'), 'commentCount');
  await Promise.all([lCol.deleteMany({ userId }), rCol.deleteMany({ userId }), cCol.deleteMany({ authorId: userId })]);

  // 3. Follows, both ways, with the other side's counts.
  const followers = (await fCol.find({ followingId: userId }).toArray()).map((f) => ({ _id: f.followerId, n: 1 }));
  const following = (await fCol.find({ followerId: userId }).toArray()).map((f) => ({ _id: f.followingId, n: 1 }));
  await lower(pCol, followers, 'followingCount');
  await lower(pCol, following, 'followerCount');
  await Promise.all([
    fCol.deleteMany({ $or: [{ followerId: userId }, { followingId: userId }] }),
    frCol.deleteMany({ $or: [{ fromId: userId }, { toId: userId }] }),
  ]);

  // 4. Threads with them are gone for both people.
  const convIds = (await convCol.find({ participantIds: userId }).project<{ _id: ObjectId }>({ _id: 1 }).toArray()).map((c) => c._id);
  if (convIds.length) {
    await mCol.deleteMany({ conversationId: { $in: convIds } });
    await convCol.deleteMany({ _id: { $in: convIds } });
  }

  // 5. Everything else they own.
  const myBoards = (await bCol.find({ ownerId: userId }).project<{ _id: ObjectId }>({ _id: 1 }).toArray()).map((b) => b._id);
  await Promise.all([
    bpCol.deleteMany({ $or: [{ ownerId: userId }, { boardId: { $in: myBoards } }] }),
    bCol.deleteMany({ ownerId: userId }),
    sCol.deleteMany({ authorId: userId }),
    aCol.deleteMany({ authorId: userId }),
    kwCol.deleteMany({ $or: [{ fromId: userId }, { toId: userId }] }),
    blCol.deleteMany({ $or: [{ blockerId: userId }, { blockedId: userId }] }),
    repCol.deleteMany({ reporterId: userId }),
    pushCol.deleteMany({ userId }),
    tokCol.deleteMany({ userId }),
    fbCol.deleteMany({ userId }),
  ]);

  // 6. Every file they uploaded, then the profile and the account itself.
  await deleteAllMediaOf(userId.toHexString());
  await pCol.deleteOne({ _id: userId });
  await uCol.deleteOne({ _id: userId });
}
