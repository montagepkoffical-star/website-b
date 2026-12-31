import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [{ protocol: "http", hostname: "127.0.0.1", port: "56321", pathname: "/storage/v1/object/public/product-media/**" }, { protocol: "https", hostname: "zwipimveroihwqcgmiwb.supabase.co", pathname: "/storage/v1/object/public/product-media/**" }, { protocol: "https", hostname: "picsum.photos", pathname: "/seed/**" }],
    // The local Supabase preview serves public images from a loopback address.
    dangerouslyAllowLocalIP: process.env.SUPABASE_URL === "http://127.0.0.1:56321",
  },
  async redirects() {
    return [
      {
        source: "/products/car-interior-cleaning-wipes-40-pack",
        destination: "/products/car-interior-cleaning-wipes-80-pack?variant=40-wipes",
        permanent: true,
      },
    ];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
