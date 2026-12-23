import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // No "X-Powered-By: Next.js" header: no need to tell scanners what the site runs on.
  poweredByHeader: false,
  images: {
    // Unsplash and Pexels resize on their own CDNs (src/lib/image-loader.ts), so Vercel's optimizer quota isn't used.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    // Every photo lists each of these widths in the page, twice. Next's 16 defaults added about 2 KB per photo.
    deviceSizes: [640, 828, 1200, 1920, 2560],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
    ],
  },
  // Off on purpose: with it on, a page rendered at request time (after an admin save) carried a second copy of its
  // data, and Vercel cached the doubled page (Bing: "HTML size is too long"). Next asks for an explicit value.
  partialPrefetching: false,
  // Other sites can't show Creatour inside a frame (stops click-tricks on buttons like "Delete account").
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
      ],
    },
  ],
  // Search lives in the home page's "Where to?" box now; old links keep their ?q= (Next passes the query along).
  redirects: async () => [
    { source: "/search", destination: "/#plan", permanent: true },
  ],
  // Share images read their fonts from disk (src/lib/og.tsx), including when a new city or route renders at request time.
  outputFileTracingIncludes: {
    "/**/opengraph-image*": ["./src/assets/fonts/**"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
