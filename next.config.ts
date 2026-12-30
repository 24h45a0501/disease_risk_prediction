import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  turbopack: {
    // Prevent Turbopack from walking into the unrelated project folder
    // that lives alongside this project in the same parent directory.
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
