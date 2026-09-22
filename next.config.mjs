/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Media is served from /api/media/<id> on this same origin, so no remote
  // image hosts are needed. <img> is used directly rather than next/image
  // because GridFS already returns a right-sized, compressed WebP.
  images: { remotePatterns: [] },
  experimental: {
    serverActions: {
      // Server actions carry only text; files go to /api/uploads instead.
      bodySizeLimit: '1mb',
    },
  },
};

export default nextConfig;
