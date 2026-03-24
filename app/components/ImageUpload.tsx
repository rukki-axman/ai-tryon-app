"use client";

import { useRef, useState } from "react";
import SavedImagesModal from "./SavedImagesModal";

// ==============================
// ImageUpload コンポーネント（v3）
//
// 【新機能】
// - タップ時に「カメラロール or 保存済みフォルダ」の選択肢を表示
// - 手動保存ボタン（画像選択後に「保存」ボタン表示）
// - 保存済みフォルダの閲覧・選択モーダル
// - 保存状態（保存済み / 未保存 / 上限到達）の表示
// ==============================

type Props = {
  label: string;
  icon: string;
  image: string | null;
  onImageSelect: (base64: string) => void;
  onClear?: () => void;
  disabled?: boolean;
  compact?: boolean;
  // --- 保存関連 ---
  category?: string; // 保存カテゴリ（"person" | "tops" 等）
  categoryLabel?: string; // 保存カテゴリの表示名
  isSaved?: boolean; // 保存済みかどうか
  onManualSave?: () => void; // 手動保存ボタンのコールバック
  saveLimitInfo?: { current: number; max: number } | null; // 上限情報
};

export default function ImageUpload({
  label,
  icon,
  image,
  onImageSelect,
  onClear,
  disabled = false,
  compact = false,
  category,
  categoryLabel,
  isSaved = false,
  onManualSave,
  saveLimitInfo,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  // 画像選択方法の選択肢ポップアップ
  const [showSourceSelector, setShowSourceSelector] = useState(false);
  // 保存済み画像モーダル
  const [showSavedModal, setShowSavedModal] = useState(false);

  // 画像をリサイズする関数
  const resizeImage = (file: File, maxSize: number): Promise<string> => {
    return new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => {
        if (img.width <= maxSize && img.height <= maxSize) {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL("image/png"));
          return;
        }
        let width = img.width;
        let height = img.height;
        if (width > height) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await resizeImage(file, 1024);
    onImageSelect(base64);
  };

  // 保存済みフォルダから選択されたとき
  const handleSelectFromSaved = (publicUrl: string) => {
    onImageSelect(publicUrl);
  };

  // メインボタンのクリック処理
  const handleMainClick = () => {
    if (category) {
      // カテゴリがある場合: 選択方法ポップアップを表示
      setShowSourceSelector(true);
    } else {
      // カテゴリがない場合: 直接ファイル選択
      fileInputRef.current?.click();
    }
  };

  const aspectClass = compact ? "aspect-square" : "aspect-[3/4]";

  // 無効状態（準備中）
  if (disabled) {
    return (
      <div className="flex flex-col items-center">
        <div
          className={`w-full ${aspectClass} rounded-2xl border-2 border-dashed border-gray-200
                      flex flex-col items-center justify-center gap-1 bg-gray-100`}
        >
          <span className="text-2xl opacity-40">{icon}</span>
          <span className="text-xs text-gray-400">準備中</span>
        </div>
        <p className="mt-1 text-xs font-medium text-gray-400">{label}</p>
      </div>
    );
  }

  // 上限到達表示
  const isLimitReached =
    saveLimitInfo && saveLimitInfo.current >= saveLimitInfo.max;

  return (
    <div className="flex flex-col items-center">
      {/* 非表示のファイル選択input */}
      <input
        type="file"
        accept="image/*"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* 画像表示エリア */}
      <div className="relative w-full">
        <button
          onClick={handleMainClick}
          className={`w-full ${aspectClass} rounded-2xl border-2 border-dashed
                     ${isSaved ? "border-green-300" : "border-gray-300"}
                     flex flex-col items-center justify-center gap-1
                     hover:border-blue-400 hover:bg-blue-50 transition-colors
                     overflow-hidden bg-white`}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={label}
              className="w-full h-full object-cover"
            />
          ) : (
            <>
              <span className={compact ? "text-2xl" : "text-4xl"}>{icon}</span>
              <span className="text-[10px] text-gray-500">タップして選択</span>
            </>
          )}
        </button>

        {/* クリアボタン */}
        {image && onClear && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full
                       text-xs flex items-center justify-center shadow-md hover:bg-red-600 z-10"
          >
            ✕
          </button>
        )}

        {/* 保存済みバッジ */}
        {isSaved && (
          <div className="absolute bottom-1 left-1 bg-green-500 text-white text-[8px] px-1 py-0.5 rounded-full">
            保存済み
          </div>
        )}
      </div>

      {/* ラベル + 操作ボタン */}
      <p className="mt-1 text-xs font-medium text-gray-700">{label}</p>

      {/* 手動保存ボタン + 枚数表示 */}
      {image && category && (
        <div className="flex items-center gap-1 mt-0.5">
          {/* 手動保存ボタン */}
          {!isSaved && onManualSave && (
            <button
              onClick={onManualSave}
              disabled={!!isLimitReached}
              className={`text-[9px] px-1.5 py-0.5 rounded-full ${
                isLimitReached
                  ? "bg-gray-200 text-gray-400"
                  : "bg-blue-100 text-blue-600 hover:bg-blue-200"
              }`}
            >
              保存
            </button>
          )}
          {/* 枚数表示 */}
          {saveLimitInfo && (
            <span
              className={`text-[9px] ${
                isLimitReached ? "text-red-400" : "text-gray-400"
              }`}
            >
              {saveLimitInfo.current}/{saveLimitInfo.max}
            </span>
          )}
        </div>
      )}

      {/* === 画像選択方法のポップアップ === */}
      {showSourceSelector && (
        <div
          className="fixed inset-0 bg-black/30 z-40 flex items-end justify-center sm:items-center"
          onClick={() => setShowSourceSelector(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-4 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-bold text-gray-700 text-center mb-3">
              画像の選択方法
            </p>

            {/* ① カメラロールから選択 */}
            <button
              onClick={() => {
                setShowSourceSelector(false);
                fileInputRef.current?.click();
              }}
              className="w-full py-3 px-4 rounded-xl bg-blue-50 hover:bg-blue-100
                         text-blue-700 text-sm font-medium flex items-center gap-3 transition-colors"
            >
              <span className="text-xl">📷</span>
              カメラロール / ファイルから選択
            </button>

            {/* ② 保存済みフォルダから選択 */}
            <button
              onClick={() => {
                setShowSourceSelector(false);
                setShowSavedModal(true);
              }}
              className="w-full py-3 px-4 rounded-xl bg-green-50 hover:bg-green-100
                         text-green-700 text-sm font-medium flex items-center gap-3 transition-colors"
            >
              <span className="text-xl">📁</span>
              保存済みフォルダから選択
            </button>

            {/* キャンセル */}
            <button
              onClick={() => setShowSourceSelector(false)}
              className="w-full py-2 text-sm text-gray-400 hover:text-gray-600"
            >
              キャンセル
            </button>
          </div>
        </div>
      )}

      {/* === 保存済み画像モーダル === */}
      {category && (
        <SavedImagesModal
          isOpen={showSavedModal}
          onClose={() => setShowSavedModal(false)}
          category={category}
          categoryLabel={categoryLabel || label}
          onSelect={handleSelectFromSaved}
        />
      )}
    </div>
  );
}
