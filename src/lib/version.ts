/** A short, human version for Settings: the deployed commit, or "dev" locally. */
export function appVersion(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.NEXT_PUBLIC_BUILD_ID;
  return sha ? `build ${sha.slice(0, 7)}` : 'dev';
}
