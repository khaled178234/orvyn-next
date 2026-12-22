import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["@ffmpeg-installer/ffmpeg"],
  devIndicators: false,
};
export default config;
