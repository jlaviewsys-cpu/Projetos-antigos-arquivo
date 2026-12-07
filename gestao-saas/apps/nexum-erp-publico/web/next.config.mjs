/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@gestao/types"],
  async rewrites() {
    // Em dev, a UI fala com apps/api local. Em produção (Vercel), API_URL aponta p/ o deploy da API.
    const api = process.env.API_URL ?? "http://localhost:3001";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};
export default nextConfig;
