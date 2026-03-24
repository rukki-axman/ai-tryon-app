import type { Metadata } from "next";
import "./globals.css";

// アプリ全体のメタデータ（タイトルや説明文）
export const metadata: Metadata = {
  title: "AI試着アプリ",
  description: "AIを使って服をバーチャル試着できるアプリ",
};

// すべてのページに共通するレイアウト
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body className="bg-gray-50 min-h-screen">{children}</body>
    </html>
  );
}
