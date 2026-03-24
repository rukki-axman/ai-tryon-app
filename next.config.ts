import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 外部画像URLを表示するための設定
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  // APIルートのリクエストボディサイズ上限を引き上げ（画像2枚分）
  serverExternalPackages: ["@gradio/client"],
};

export default nextConfig;
