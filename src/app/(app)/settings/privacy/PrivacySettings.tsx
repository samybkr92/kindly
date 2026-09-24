'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { CommentPermission, MessagePermission } from '@/lib/validation/schemas';
import type { ActionResult } from '@/app/actions/_result';
import {
  setCommentPermissionAction, setMessagePermissionAction, setPrivateAction,
} from '@/app/actions/settings';
import { useT } from '@/lib/i18n/client';
import {
  ChoiceGroup, ChoiceRow, Group, LinkRow, RowIcon, Status, ToggleRow,
} from '@/components/settings/parts';
import { BlockIcon, LockIcon, UserPlusIcon } from '@/components/ui/icons-more';

type State = { isPrivate: boolean; messages: MessagePermission; comments: CommentPermission };

/**
 * Account privacy, messages and comments. Each choice saves the moment it is
 * made (shown straight away, put back if the save fails).
 */
export function PrivacySettings({ initial, requests, blocked }: { initial: State; requests: number; blocked: number }) {
  const t = useT();
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save<K extends keyof State>(key: K, value: State[K], run: () => Promise<ActionResult>) {
    const before = state;
    setError(null);
    setState({ ...state, [key]: value });
    startTransition(async () => {
      const res = await run().catch(() => null);
      if (!res?.ok) {
        setState(before);
        setError(res && !res.ok ? res.error : t('common.error'));
      } else if (key === 'isPrivate') {
        router.refresh();
      }
    });
  }

  function togglePrivate(on: boolean) {
    if (!on && requests > 0 && !confirm(t('privacy.goPublicConfirm', { n: requests }))) return;
    save('isPrivate', on, () => setPrivateAction(on));
  }

  return (
    <>
      <Group note={t('privacy.privateSub')}>
        <ToggleRow
          icon={<RowIcon><LockIcon size={19} /></RowIcon>}
          label={t('privacy.privateLabel')}
          checked={state.isPrivate}
          onChange={togglePrivate}
          disabled={pending}
        />
        {(state.isPrivate || requests > 0) && (
          <LinkRow
            href="/activity/requests"
            icon={<RowIcon><UserPlusIcon size={19} /></RowIcon>}
            label={t('settings.requests')}
            value={requests > 0 ? requests : undefined}
          />
        )}
      </Group>

      <div id="interactions" className="scroll-mt-28" />
      <Group title={t('privacy.messages')} note={t('privacy.messagesNote')}>
        <ChoiceGroup label={t('privacy.messages')}>
          {(['everyone', 'following'] as const).map((v) => (
            <ChoiceRow
              key={v}
              label={t(v === 'everyone' ? 'privacy.msg.everyone' : 'privacy.msg.following')}
              selected={state.messages === v}
              onSelect={() => state.messages !== v && save('messages', v, () => setMessagePermissionAction(v))}
            />
          ))}
        </ChoiceGroup>
      </Group>

      <Group title={t('privacy.comments')}>
        <ChoiceGroup label={t('privacy.comments')}>
          {(['everyone', 'followers', 'off'] as const).map((v) => (
            <ChoiceRow
              key={v}
              label={t(v === 'everyone' ? 'privacy.cmt.everyone' : v === 'followers' ? 'privacy.cmt.followers' : 'privacy.cmt.off')}
              selected={state.comments === v}
              onSelect={() => state.comments !== v && save('comments', v, () => setCommentPermissionAction(v))}
            />
          ))}
        </ChoiceGroup>
      </Group>
      <Status error={error} />

      <Group note={t('privacy.blockedNote')}>
        <LinkRow
          href="/settings/blocked"
          icon={<RowIcon><BlockIcon size={19} /></RowIcon>}
          label={t('settings.blocked')}
          value={blocked > 0 ? blocked : undefined}
        />
      </Group>

      <p className="mt-6 px-1 text-[12.5px] text-muted">
        <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
          {t('privacy.policyLine')}
        </Link>
      </p>
    </>
  );
}
