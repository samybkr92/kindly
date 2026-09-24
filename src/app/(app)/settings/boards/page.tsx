import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listBoards } from '@/lib/db/repositories/boards';
import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { BoardsEditor } from './BoardsEditor';

export const metadata = { title: 'Boards' };
export const dynamic = 'force-dynamic';

export default async function BoardsSettingsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const boards = await listBoards(userId, userId);

  return (
    <SettingsScreen title={getT()('settings.boards')}>
      <div className="mt-2">
        <BoardsEditor boards={boards} />
      </div>
    </SettingsScreen>
  );
}
