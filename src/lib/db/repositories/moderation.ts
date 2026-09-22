import 'server-only';
import { ObjectId } from 'mongodb';
import { posts, profiles, reports } from '../collections';
import { toPublicReport, type PublicReport } from '../dto';
import { AuthzError, assertAdmin } from '@/lib/auth/guards';
import type { ReportStatus } from '../types';

/**
 * Reports.
 *
 * Write-only for ordinary users: you can file one and see your own, but the
 * queue is admin-only. There is no delete path at all — a moderation trail is
 * append-only, which is why the only mutation is a status change.
 */

export async function fileReport(
  reporterId: ObjectId,
  input: { reportedUserId?: ObjectId; reportedPostId?: ObjectId; reason: string }
): Promise<string> {
  if (!input.reportedUserId && !input.reportedPostId) {
    throw new AuthzError('A report must name a user or a post.', 400);
  }

  // Confirm the target exists, so the queue cannot be filled with noise.
  if (input.reportedUserId) {
    const pCol = await profiles();
    const hit = await pCol.findOne({ _id: input.reportedUserId }, { projection: { _id: 1 } });
    if (!hit) throw new AuthzError('User not found.', 404);
    if (input.reportedUserId.equals(reporterId)) {
      throw new AuthzError('You cannot report yourself.', 400);
    }
  }
  if (input.reportedPostId) {
    const pCol = await posts();
    const hit = await pCol.findOne({ _id: input.reportedPostId }, { projection: { _id: 1 } });
    if (!hit) throw new AuthzError('Post not found.', 404);
  }

  const col = await reports();
  const id = new ObjectId();
  await col.insertOne({
    _id: id,
    reporterId,
    ...(input.reportedUserId ? { reportedUserId: input.reportedUserId } : {}),
    ...(input.reportedPostId ? { reportedPostId: input.reportedPostId } : {}),
    reason: input.reason,
    status: 'pending',
    createdAt: new Date(),
  });
  return id.toHexString();
}

/** Admin-only queue. assertAdmin throws 404, not 403 — the page should not exist for others. */
export async function listReports(
  viewerId: ObjectId,
  status: ReportStatus | 'all' = 'pending',
  limit = 100
): Promise<PublicReport[]> {
  await assertAdmin(viewerId);

  const [rCol, pCol] = await Promise.all([reports(), profiles()]);
  const rows = await rCol
    .find(status === 'all' ? {} : { status })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  if (!rows.length) return [];
  const reporters = await pCol
    .find({ _id: { $in: [...new Set(rows.map((r) => r.reporterId.toHexString()))].map((h) => new ObjectId(h)) } })
    .toArray();
  const byId = new Map(reporters.map((r) => [r._id.toHexString(), r]));

  return rows.map((r) => toPublicReport(r, byId.get(r.reporterId.toHexString()) ?? null));
}

export async function setReportStatus(
  viewerId: ObjectId,
  reportId: ObjectId,
  status: ReportStatus
): Promise<void> {
  await assertAdmin(viewerId);
  const col = await reports();
  const res = await col.updateOne(
    { _id: reportId },
    { $set: { status, reviewedAt: new Date(), reviewedBy: viewerId } }
  );
  if (res.matchedCount === 0) throw new AuthzError('Report not found.', 404);
}

export async function countPendingReports(viewerId: ObjectId): Promise<number> {
  await assertAdmin(viewerId);
  const col = await reports();
  return col.countDocuments({ status: 'pending' });
}
