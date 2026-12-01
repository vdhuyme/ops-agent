/** @type {import('next').NextConfig} */

const LANGGRAPH_BACKEND_URL =
  process.env.LANGGRAPH_BACKEND_URL || "http://localhost:2024";

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/langgraph/:path*",
        destination: `${LANGGRAPH_BACKEND_URL}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/langgraph/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Accel-Buffering", value: "no" },
        ],
      },
    ];
  },
};

export default nextConfig;
