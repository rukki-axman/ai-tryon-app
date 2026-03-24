"use client";

import { useState } from "react";

// ==============================
// ComparisonView コンポーネント（v2 - UX強化版）
//
// 【改善点】
// - 結果画像のフェードイン + ズームインアニメーション
// - ハートボタン（お気に入り）
// - 疑似ステータステキスト付きローディング
// - 別パターン生成ボタン
// ==============================

export interface ModelResult {
  modelId: string;
  modelName: string;
  status: "idle" | "loading" | "success" | "error";
  resultUrl?: string;
  error?: string;
  processingTimeMs?: number;
  savedPath?: string;
}

type Props = {
  results: ModelResult[];
  onRetry?: (modelId: string) => void; // 別パターン生成
};

// --- ローディング中のステータステキスト ---
const LOADING_MESSAGES = [
  "服を解析中...",
  "フィット調整中...",
  "色味を合わせ中...",
  "仕上げ中...",
];

// --- ローディングカード（ステータス付き） ---
function LoadingCard({ modelName }: { modelName: string }) {
  const [msgIndex, setMsgIndex] = useState(0);

  // 3秒ごとにメッセージを切り替え
  useState(() => {
    const interval = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 3000);
    return () => clearInterval(interval);
  });

  // 疑似プログレス
  const progress = Math.min(((msgIndex + 1) / LOADING_MESSAGES.length) * 100, 95);

  return (
    <div className="flex flex-col items-center bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
      <div className="w-full bg-gray-50 px-3 py-2 border-b border-gray-100">
        <p className="text-xs font-bold text-gray-700 text-center">
          {modelName}
        </p>
      </div>
      <div className="flex flex-col items-center justify-center py-10 gap-4 px-4 w-full">
        {/* スピナー */}
        <div className="relative w-12 h-12">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
        </div>

        {/* ステータステキスト */}
        <p className="text-xs text-blue-600 font-medium text-center transition-opacity duration-300">
          {LOADING_MESSAGES[msgIndex]}
        </p>

        {/* プログレスバー */}
        <div className="w-full max-w-[120px]">
          <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-1.5 rounded-full animate-shimmer transition-all duration-1000"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ComparisonView({ results, onRetry }: Props) {
  // お気に入り状態（ローカル管理、将来DB対応可能）
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  const toggleFavorite = (modelId: string) => {
    setFavorites((prev) => ({ ...prev, [modelId]: !prev[modelId] }));
  };

  const activeResults = results.filter((r) => r.status !== "idle");
  if (activeResults.length === 0) return null;

  return (
    <div className="w-full">
      <h3 className="text-lg font-bold text-gray-800 text-center mb-4">
        試着結果
      </h3>

      <div
        className={`grid gap-4 ${
          activeResults.length === 1
            ? "grid-cols-1 max-w-sm mx-auto"
            : "grid-cols-2"
        }`}
      >
        {activeResults.map((result) => {
          // --- ローディング ---
          if (result.status === "loading") {
            return (
              <LoadingCard
                key={result.modelId}
                modelName={result.modelName}
              />
            );
          }

          return (
            <div
              key={result.modelId}
              className="flex flex-col items-center bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm"
            >
              {/* モデル名ヘッダー */}
              <div className="w-full bg-gray-50 px-3 py-2 border-b border-gray-100">
                <p className="text-xs font-bold text-gray-700 text-center">
                  {result.modelName}
                </p>
              </div>

              {/* --- エラー --- */}
              {result.status === "error" && (
                <div className="flex flex-col items-center justify-center py-8 gap-2 px-4">
                  <span className="text-2xl">!</span>
                  <p className="text-xs text-red-500 text-center">
                    {result.error || "エラーが発生しました"}
                  </p>
                  {onRetry && (
                    <button
                      onClick={() => onRetry(result.modelId)}
                      className="text-[10px] text-blue-500 underline mt-1"
                    >
                      リトライ
                    </button>
                  )}
                </div>
              )}

              {/* --- 成功: フェードイン + ズームインで表示 --- */}
              {result.status === "success" && result.resultUrl && (
                <div className="w-full animate-fadeInZoom">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={result.resultUrl}
                    alt={`${result.modelName}の結果`}
                    className="w-full aspect-[3/4] object-cover"
                  />

                  {/* アクションバー */}
                  <div className="px-3 py-2 flex items-center justify-between gap-1">
                    {/* 左: 処理時間 */}
                    <span className="text-[10px] text-gray-400">
                      {result.processingTimeMs
                        ? `${(result.processingTimeMs / 1000).toFixed(1)}秒`
                        : ""}
                    </span>

                    {/* 右: アクションボタン群 */}
                    <div className="flex items-center gap-1.5">
                      {/* ハートボタン（お気に入り） */}
                      <button
                        onClick={() => toggleFavorite(result.modelId)}
                        className={`text-base transition-transform ${
                          favorites[result.modelId]
                            ? "animate-heartPop"
                            : ""
                        }`}
                      >
                        {favorites[result.modelId] ? (
                          <span className="text-red-500">&#9829;</span>
                        ) : (
                          <span className="text-gray-300">&#9825;</span>
                        )}
                      </button>

                      {/* 保存済みバッジ */}
                      {result.savedPath && (
                        <span className="text-[9px] text-green-600 bg-green-50 px-1 py-0.5 rounded-full">
                          保存済
                        </span>
                      )}

                      {/* ダウンロード */}
                      <a
                        href={result.savedPath || result.resultUrl}
                        download={`tryon-${result.modelId}.png`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded-full hover:bg-blue-100"
                      >
                        DL
                      </a>

                      {/* 別パターン生成 */}
                      {onRetry && (
                        <button
                          onClick={() => onRetry(result.modelId)}
                          className="text-[10px] text-purple-500 bg-purple-50 px-1.5 py-0.5 rounded-full hover:bg-purple-100"
                        >
                          別パターン
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
