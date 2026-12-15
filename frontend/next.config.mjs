/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
      },
      {
        protocol: 'https',
        hostname: 'shopsense-ai-backend-pgtd.onrender.com',
      }
    ],
  },
  async rewrites() {
    const backendUrl = (
      process.env.BACKEND_URL ||
      (process.env.VERCEL
        ? 'https://shopsense-ai-backend-pgtd.onrender.com'
        : 'http://127.0.0.1:8000')
    ).replace(/\/$/, '');
    return [
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
      {
        source: '/api-proxy/:path*',
        destination: `${backendUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
