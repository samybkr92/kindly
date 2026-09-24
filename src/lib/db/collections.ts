import 'server-only';
import type { Collection } from 'mongodb';
import { getDb } from './client';
import type {
  AchievementDoc, BlockDoc, BoardDoc, BoardPostDoc, CommentDoc, ConversationDoc, EmailTokenDoc, FollowDoc, LikeDoc, MessageDoc, PostDoc, ProfileDoc, RateLimitDoc, ReportDoc, RepostDoc, StoryDoc, UserDoc, CallSignalDoc, UploadChunkDoc, KindWordDoc, FollowRequestDoc, PushSubscriptionDoc, FeedbackDoc
} from './types';

export { COLLECTIONS } from './names';
import { COLLECTIONS } from './names';

async function col<T extends import('mongodb').Document>(name: string): Promise<Collection<T>> {
  return (await getDb()).collection<T>(name);
}

export const profiles      = () => col<ProfileDoc>(COLLECTIONS.profiles);
export const achievements  = () => col<AchievementDoc>(COLLECTIONS.achievements);
export const posts         = () => col<PostDoc>(COLLECTIONS.posts);
export const stories       = () => col<StoryDoc>(COLLECTIONS.stories);
export const boards        = () => col<BoardDoc>(COLLECTIONS.boards);
export const boardPosts    = () => col<BoardPostDoc>(COLLECTIONS.boardPosts);
export const follows       = () => col<FollowDoc>(COLLECTIONS.follows);
export const likes         = () => col<LikeDoc>(COLLECTIONS.likes);
export const reposts       = () => col<RepostDoc>(COLLECTIONS.reposts);
export const comments      = () => col<CommentDoc>(COLLECTIONS.comments);
export const conversations = () => col<ConversationDoc>(COLLECTIONS.conversations);
export const messages      = () => col<MessageDoc>(COLLECTIONS.messages);
export const reports       = () => col<ReportDoc>(COLLECTIONS.reports);
export const blocks        = () => col<BlockDoc>(COLLECTIONS.blocks);
export const kindWords     = () => col<KindWordDoc>(COLLECTIONS.kindWords);
export const followRequests = () => col<FollowRequestDoc>(COLLECTIONS.followRequests);
export const pushSubscriptions = () => col<PushSubscriptionDoc>(COLLECTIONS.pushSubscriptions);
export const feedback      = () => col<FeedbackDoc>(COLLECTIONS.feedback);
export const users         = () => col<UserDoc>(COLLECTIONS.users);
export const emailTokens   = () => col<EmailTokenDoc>(COLLECTIONS.emailTokens);
export const rateLimits    = () => col<RateLimitDoc>(COLLECTIONS.rateLimits);
export const callSignals   = () => col<CallSignalDoc>(COLLECTIONS.callSignals);
export const uploadChunks  = () => col<UploadChunkDoc>(COLLECTIONS.uploadChunks);
