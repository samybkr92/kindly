import { notFound } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getPost, listComments } from '@/lib/db/repositories/posts';
import { toObjectId } from '@/lib/db/dto';
import { PostCard } from '@/components/PostCard';
import { TopBar } from '@/components/TopBar';
import { CommentSection } from './CommentSection';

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

  const comments = await listComments(id, viewerId);

  return (
    <>
    <TopBar title="Post" back="/feed" />
    <main className="k-enter mx-auto w-full max-w-xl px-4 pb-5 pt-1">
      <PostCard post={post} viewerId={viewerId?.toHexString() ?? null} linkMedia={false} />

      <div className="mt-6">
        <CommentSection postId={post.id} initial={comments} signedIn={Boolean(viewerId)} />
      </div>
    </main>
    </>
  );
}
