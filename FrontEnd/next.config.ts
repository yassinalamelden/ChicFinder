import type { NextConfig } from "next";

// The browser talks only to the Next dev server; /api/v1/* is proxied to the
// FastAPI backend. That keeps phone/emulator previews free of CORS and
// "localhost means the phone" problems.
const API_ORIGIN = process.env.API_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Let the dev server accept requests from LAN devices (real phones).
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  // React <ViewTransition>: a product photo morphs from its grid cell to its page.
  experimental: { viewTransition: true },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_ORIGIN}/api/v1/:path*` }];
  },
};

export default nextConfig;
