/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/**",
      },
      // Stub backends serve images from localhost while developing.
      ...(process.env.NODE_ENV === "production" ? [] : [{ protocol: "http", hostname: "localhost" }]),
    ],
  },
};

export default nextConfig;
