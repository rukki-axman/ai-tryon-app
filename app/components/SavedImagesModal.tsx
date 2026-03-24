"use client";

import { useState, useEffect, useCallback } from "react";

// ==============================
// SavedImagesModal コンポーネント
// 保存済み画像をグリッド表示し、選択・削除できるモーダル
//
// 【機能】
// - カテゴリごとの保存済み画像を一覧表示
// - クリックで画像を選択 → 親コンポーネントにセット
// - 削除ボタンで不要な画像を削除
// - 保存枚数 / 上限を表示
// ==============================

interface SavedImage {
  fileName: string;
  publicUrl: string;
  createdAt: number;
}

type Props = {
  isOpen: boolean;
  onClose: () => void;
  category: string; // "person" | "tops" | "bottoms" 等
  categoryLabel: string; // 表示名（例: "トップス"）
  onSelect: (imageUrl: string) => void; // 画像が選択されたときのコールバック
};

export default function SavedImagesModal({
  isOpen,
  onClose,
  category,
  categoryLabel,
  onSelect,
}: Props) {
  const [images, setImages] = useState<SavedImage[]>([]);
  const [current, setCurrent] = useState(0);
  const [max, setMax] = useState(3);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  // --- 画像一覧を読み込む ---
  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/storage/list?type=input&category=${category}`
      );
      if (res.ok) {
        const data = await res.json();
        setImages(data.images || []);
        setCurrent(data.current || 0);
        setMax(data.max || 3);
      }
    } catch (err) {
      console.error("画像一覧の取得に失敗:", err);
    } finally {
      setLoading(false);
    }
  }, [category]);

  // モーダルが開かれたら画像を読み込む
  useEffect(() => {
    if (isOpen) {
      loadImages();
    }
  }, [isOpen, loadImages]);

  // --- 画像を削除する ---
  const handleDelete = async (fileName: string) => {
    if (deleting) return;
    setDeleting(fileName);
    try {
      const res = await fetch("/api/storage/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "input", category, fileName }),
      });
      if (res.ok) {
        // 一覧を再読み込み
        await loadImages();
      }
    } catch (err) {
      console.error("削除に失敗:", err);
    } finally {
      setDeleting(null);
    }
  };

  // --- 画像を選択する ---
  const handleSelect = (publicUrl: string) => {
    onSelect(publicUrl);
    onClose();
  };

  // モーダルが閉じているなら何も表示しない
  if (!isOpen) return null;

  return (
    // オーバーレイ（背景をクリックで閉じる）
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center sm:items-center"
      onClick={onClose}
    >
      {/* モーダル本体 */}
      <div
        className="bg-white w-full max-w-md max-h-[80vh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()} // モーダル内のクリックは伝播させない
      >
        {/* ヘッダー */}
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-gray-800">
              {categoryLabel}の保存済み画像
            </h3>
            <p className="text-xs text-gray-400">
              {current}/{max}枚 使用中
              {current >= max && (
                <span className="text-red-500 ml-1">（上限到達）</span>
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500"
          >
            ✕
          </button>
        </div>

        {/* 画像グリッド */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
            </div>
          ) : images.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-3xl mb-2">📁</p>
              <p className="text-sm">保存済みの画像はありません</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {images.map((img) => (
                <div key={img.fileName} className="relative group">
                  {/* 画像（クリックで選択） */}
                  <button
                    onClick={() => handleSelect(img.publicUrl)}
                    className="w-full aspect-square rounded-xl overflow-hidden border-2 border-gray-200
                               hover:border-blue-400 transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.publicUrl}
                      alt={img.fileName}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  {/* 削除ボタン（ホバー時に表示） */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(img.fileName);
                    }}
                    disabled={deleting === img.fileName}
                    className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full
                               text-[10px] flex items-center justify-center shadow
                               opacity-0 group-hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100
                               transition-opacity"
                    style={{ opacity: deleting === img.fileName ? 1 : undefined }}
                  >
                    {deleting === img.fileName ? "..." : "✕"}
                  </button>

                  {/* 日時表示 */}
                  <p className="text-[9px] text-gray-400 text-center mt-0.5 truncate">
                    {new Date(img.createdAt).toLocaleDateString("ja-JP", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
