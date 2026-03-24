"use client";

// ==============================
// ResultView コンポーネント
// AI試着の結果画像 + ステップ進捗を表示する部品
// ==============================

type Props = {
  resultImage: string | null; // 結果画像のURL
  isLoading: boolean; // 処理中かどうか
  error: string | null; // エラーメッセージ
  currentStep?: string; // 現在の処理ステップ名（例: "トップスを合成中..."）
  totalSteps?: number; // 全ステップ数
  completedSteps?: number; // 完了したステップ数
};

export default function ResultView({
  resultImage,
  isLoading,
  error,
  currentStep,
  totalSteps = 0,
  completedSteps = 0,
}: Props) {
  // ローディング中の表示（ステップ進捗付き）
  if (isLoading) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-12 gap-4">
        {/* 回転するローディングアニメーション */}
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin" />

        {/* 処理ステップの表示 */}
        {currentStep && (
          <p className="text-sm font-medium text-blue-600">{currentStep}</p>
        )}

        {/* プログレスバー（複数ステップがあるとき） */}
        {totalSteps > 0 && (
          <div className="w-full max-w-xs">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>進捗</span>
              <span>
                {completedSteps}/{totalSteps} ステップ
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                style={{
                  width: `${(completedSteps / totalSteps) * 100}%`,
                }}
              />
            </div>
          </div>
        )}

        <p className="text-xs text-gray-400">
          1アイテムあたり1〜3分ほどかかります
        </p>
      </div>
    );
  }

  // エラーがある場合の表示
  if (error) {
    return (
      <div className="w-full bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
        <p className="text-red-600 text-sm font-medium">エラーが発生しました</p>
        <p className="text-red-500 text-xs mt-1">{error}</p>
      </div>
    );
  }

  // 結果画像がある場合の表示
  if (resultImage) {
    return (
      <div className="w-full flex flex-col items-center gap-3">
        <h3 className="text-lg font-bold text-gray-800">試着結果</h3>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resultImage}
          alt="試着結果"
          className="w-full max-w-sm rounded-2xl shadow-lg"
        />
        <a
          href={resultImage}
          download="tryon-result.png"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-blue-500 underline"
        >
          画像を保存する
        </a>
      </div>
    );
  }

  return null;
}
