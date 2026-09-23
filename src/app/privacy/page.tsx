import Link from 'next/link';
import { KindlyGlyph } from '@/components/Logo';

export const metadata = {
  title: 'Privacy',
  description: 'What kindly collects, why, and what it never does.',
};

/**
 * Privacy policy.
 *
 * Written against what the code actually does — every claim here corresponds to
 * a collection in src/lib/db/types.ts or a rule in src/lib/auth/guards.ts. If
 * the data model changes, this page has to change with it.
 */
export default function PrivacyPage() {
  return (
    <main className="k-enter mx-auto w-full max-w-2xl px-6 py-12">
      <Link href="/" className="inline-flex items-center gap-2.5">
        <KindlyGlyph size={28} className="text-ink" />
        <span className="font-display text-xl font-medium tracking-tight text-ink">kindly</span>
      </Link>

      <h1 className="mt-8 font-display text-3xl text-ink">Privacy</h1>
      <p className="mt-2 text-sm text-muted">Last updated 21 September 2026.</p>

      <div className="mt-8 flex flex-col gap-7 text-sm leading-relaxed text-ink">
        <section>
          <h2 className="font-display text-lg">What we store</h2>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-muted">
            <li>
              <b className="text-ink">Your account:</b> email address and a bcrypt hash of your
              password. We never store the password itself and cannot recover it.
            </li>
            <li>
              <b className="text-ink">Your profile:</b> username, display name, bio, avatar,
              banner, theme, interest tags. All of this is public by design.
            </li>
            <li>
              <b className="text-ink">What you post:</b> images, video, captions, tags, Spotify
              links, boards, and timeline entries. Public.
            </li>
            <li>
              <b className="text-ink">Stories:</b> deleted automatically 24 hours after posting.
              The database removes them itself; we do not keep a copy.
            </li>
            <li>
              <b className="text-ink">Your connections:</b> who you follow, what you like, what you
              repost. Follows, likes and reposts are public.
            </li>
            <li>
              <b className="text-ink">Direct messages:</b> readable only by the people in the
              conversation. Every read path checks membership first.
            </li>
            <li>
              <b className="text-ink">Blocks and reports:</b> your block list is private to you and
              the blocked person is never told. Reports go to moderators.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg">What we don&rsquo;t do</h2>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-muted">
            <li>No advertising, and no selling or sharing of your data with advertisers.</li>
            <li>
              No behavioural tracking. There is no engagement profile, because the feed is
              chronological and there is nothing to rank you against.
            </li>
            <li>No third-party analytics or tracking pixels.</li>
            <li>
              No location data. Photos are re-encoded in your browser before upload, which strips
              EXIF metadata including GPS coordinates.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg">Who can see what</h2>
          <p className="mt-2 text-muted">
            Profiles, posts, boards, timelines, comments, follows, likes and reposts are public and
            visible to anyone, signed in or not. Direct messages are visible only to participants.
            Your block list, your email address and your reports are visible only to you &mdash; and
            reports also to moderators.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg">Third parties</h2>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-muted">
            <li>
              <b className="text-ink">MongoDB Atlas</b> &mdash; stores everything above.
            </li>
            <li>
              <b className="text-ink">An S3-compatible object store</b> &mdash; holds uploaded
              images and video.
            </li>
            <li>
              <b className="text-ink">Vercel</b> &mdash; serves the app and keeps short-lived
              request logs.
            </li>
            <li>
              <b className="text-ink">Spotify</b> &mdash; when a post has a track attached, the
              embed loads from Spotify and they will see that request. Posts without a song load
              nothing from them.
            </li>
            <li>
              <b className="text-ink">An email provider</b> &mdash; sends verification messages
              only.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg">Deleting things</h2>
          <p className="mt-2 text-muted">
            You can delete any post, comment, board or timeline entry at any time, and deleting a
            post also removes its likes, reposts and comments. Deleting your account removes your
            profile, posts, stories, boards, follows, likes and reposts. Messages you sent are
            removed from your side; we do not delete the copy in the other person&rsquo;s inbox,
            because that conversation is theirs too. Reports are kept as an append-only moderation
            record.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg">Contact</h2>
          <p className="mt-2 text-muted">
            For anything about your data &mdash; access, correction, deletion &mdash; email the
            address listed on the project&rsquo;s repository. We answer within 30 days.
          </p>
        </section>
      </div>

      <p className="mt-10 text-xs text-muted">
        <Link href="/" className="underline">
          Back to kindly
        </Link>
      </p>
    </main>
  );
}
