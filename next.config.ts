import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standard Node.js server deployment (SiteGround). Do not use static export.
  // Apache .htaccess is not on the request path: SiteGround runs `next start`.
  // Host and legacy URL handling lives in src/proxy.ts (301, 308, and 410).
  // redirects() in this file runs before the proxy, so a www rule here plus
  // a legacy path rule there would be two hops. Skipping the built-in
  // trailing-slash redirect lets the proxy answer the exact indexed URL in
  // one response. The proxy still 308s a live page's trailing slash to the
  // canonical path.
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  images: {
    // SiteGround/nginx returns 403 for /_next/image, serve static files directly.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "tymber-blaze-products.imgix.net",
      },
      {
        protocol: "https",
        hostname: "images.weedmaps.com",
      },
    ],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [320, 375, 430, 768, 1024, 1280, 1440, 1920],
    imageSizes: [96, 128, 256, 384, 640],
  },
};

export default nextConfig;
