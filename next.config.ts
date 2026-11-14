import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["pv-7a50ffd6deb9-29fbac9c-dab4-4dfa-9815-1289c1936eeb.style.dev"],
  experimental: {
    staleTimes: { dynamic: 30, static: 180 },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "a.espncdn.com" }],
  },
};

export default nextConfig;
