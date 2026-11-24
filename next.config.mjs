/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // 识别接口要接收 base64 图片，放宽 body 限制
    serverActions: { bodySizeLimit: '8mb' },
  },
};

export default nextConfig;
