import { notFound } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getPost, listComments, relatedPosts } from '@/lib/db/repositories/posts';
import { toObjectId } from '@/lib/db/dto';
import { PostCard } from '@/components/PostCard';
import { PinTile } from '@/components/PostTiles';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { CommentSection } from './CommentSection';
import { getT } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { postId: string } }) {
  const viewerId = await getSessionUserId();
  const id = toObjectId(params.postId);
  const post = id ? await getPost(id, viewerId) : null;
  if (!post) return { title: 'Not found' };
  return {
    title: post.caption?.slice(0, 60) || `Post by ${post.author.displayName}`,
  };
}

export default async function PostPage({ params }: { params: { postId: string } }) {
  const viewerId = await getSessionUserId();
  const id = toObjectId(params.postId);
  if (!id) notFound();

  // getPost applies the block filter, so a blocked author's post is a 404.
  const post = await getPost(id, viewerId);
  if (!post) notFound();

  const [comments, related] = await Promise.all([listComments(id, viewerId), relatedPosts(id, viewerId)]);

  return (
    <>
    <TopBar title={getT()('title.post')} back="/feed" />
    <main
      className={`k-enter ${PAGE_COLUMN} pb-5 pt-1 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start lg:gap-8`}
    >
      <PostCard post={post} viewerId={viewerId?.toHexString() ?? null} />

      <div className="mt-6 lg:sticky lg:top-32 lg:mt-0">
        <CommentSection postId={post.id} initial={comments} signedIn={Boolean(viewerId)} />
      </div>
    </main>

    {/* Pinterest's "more like this": posts sharing this one's interests. */}
    {related.length > 0 && (
      <section aria-labelledby="more-like-this" className={`${PAGE_COLUMN} pb-10 pt-4`}>
        <h2 id="more-like-this" className="mb-1 text-[20px] font-extrabold tracking-[-0.03em] text-ink">
          More like this
        </h2>
        {post.tags.length > 0 && (
          <p className="mb-4 text-[13px] text-muted">
            Because it&rsquo;s about {post.tags.slice(0, 3).map((t) => `#${t}`).join(', ')}
          </p>
        )}
        <div className="columns-2 gap-3 sm:gap-4 lg:columns-4">
          {related.map((p) => <PinTile key={p.id} post={p} />)}
        </div>
      </section>
    )}
    </>
  );
}
