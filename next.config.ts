import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Allows the dev server's HMR/asset requests when the app is reached over
  // the LAN (e.g. http://<host-ip>:6001) instead of localhost.
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(",") ?? ["50.50.40.9"],
};

export default nextConfig;
