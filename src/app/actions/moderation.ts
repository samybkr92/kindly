'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import { toObjectId } from '@/lib/db/dto';
import { setReportStatus } from '@/lib/db/repositories/moderation';
import { guarded, ok, fail, type ActionResult } from './_result';

const statusSchema = z.enum(['pending', 'reviewed', 'actioned', 'dismissed']);

/** Admin-only. setReportStatus re-checks; this never trusts the caller. */
export async function setReportStatusAction(
  reportId: string,
  status: string
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(reportId);
    const parsed = statusSchema.safeParse(status);
    if (!id || !parsed.success) return fail('Invalid request.');

    await setReportStatus(userId, id, parsed.data);
    revalidatePath('/admin/reports');
    return ok();
  });
}
