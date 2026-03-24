"use client";

import { useState, useCallback, useRef } from "react";
import ImageUpload from "./components/ImageUpload";
import ModelSelector from "./components/ModelSelector";
import ComparisonView, { type ModelResult } from "./components/ComparisonView";
import { useSoundEffect } from "./components/useSoundEffect";

// ==============================
// メインページ - マルチモデル着せ替えプラットフォーム（v4 UX強化版）
//
// 【v4の改善点】
// - 試着ボタンのアニメーション強化（パルス + 即時フィードバック）
// - ローディング中のステータステキスト（疑似進行）
// - 結果画像のフェードイン + ズームイン
// - 完了時の効果音改善
// - 「別パターン生成」ボタン
// - 通知のスライドイン演出
// - お気に入り（ハート）ボタン
// ==============================

const MODEL_ENDPOINTS: Record<string, string> = {
  vton: "/api/tryon/vton",
  "stable-diffusion": "/api/tryon/stable-diffusion",
};

const MODEL_NAMES: Record<string, string> = {
  vton: "IDM-VTON",
  "stable-diffusion": "Stable Diffusion",
};

interface SaveState {
  isSaved: boolean;
  limitInfo: { current: number; max: number } | null;
}

async function saveToServer(
  imageData: string,
  category: string
): Promise<{
  success: boolean;
  url?: string;
  limitReached?: boolean;
  current?: number;
  max?: number;
  error?: string;
}> {
  try {
    const res = await fetch("/api/storage/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageData, category }),
    });
    const data = await res.json();
    if (res.status === 409)
      return {
        success: false,
        limitReached: true,
        current: data.current,
        max: data.max,
        error: data.error,
      };
    if (res.ok)
      return {
        success: true,
        url: data.publicUrl,
        current: data.current,
        max: data.max,
      };
    return { success: false, error: data.error };
  } catch (err) {
    console.error(`[Storage] ${category} 保存エラー:`, err);
    return { success: false, error: "保存中にエラーが発生しました" };
  }
}

export default function Home() {
  // === 画像 ===
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [topImage, setTopImage] = useState<string | null>(null);
  const [bottomImage, setBottomImage] = useState<string | null>(null);

  // === モデル選択 ===
  const [selectedModels, setSelectedModels] = useState<string[]>(["vton"]);

  // === 結果 ===
  const [results, setResults] = useState<ModelResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  // === 保存状態 ===
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({});

  // === 通知 ===
  const [notification, setNotification] = useState<{
    message: string;
    type: "success" | "error" | "warning";
    fading: boolean;
  } | null>(null);
  const notifTimerRef = useRef<NodeJS.Timeout | null>(null);

  // === ボタンアニメーション ===
  const [buttonAnimating, setButtonAnimating] = useState(false);

  // === シード（別パターン用） ===
  const seedRef = useRef(42);

  // 効果音
  const { playClick, playStart, playComplete, playError, playSave } =
    useSoundEffect();

  // --- 通知（スライドイン → フェードアウト） ---
  const showNotification = useCallback(
    (message: string, type: "success" | "error" | "warning") => {
      if (notifTimerRef.current) clearTimeout(notifTimerRef.current);
      setNotification({ message, type, fading: false });
      notifTimerRef.current = setTimeout(() => {
        setNotification((prev) => (prev ? { ...prev, fading: true } : null));
        setTimeout(() => setNotification(null), 300);
      }, 2500);
    },
    []
  );

  // --- 保存状態ヘルパー ---
  const updateSaveState = useCallback(
    (category: string, isSaved: boolean, current?: number, max?: number) => {
      setSaveStates((prev) => ({
        ...prev,
        [category]: {
          isSaved,
          limitInfo:
            current !== undefined && max !== undefined
              ? { current, max }
              : prev[category]?.limitInfo || null,
        },
      }));
    },
    []
  );

  // === 手動保存 ===
  const handleManualSave = useCallback(
    async (imageData: string, category: string) => {
      if (!imageData.startsWith("data:")) {
        showNotification("この画像は既に保存済みです", "warning");
        return;
      }
      const result = await saveToServer(imageData, category);
      if (result.success) {
        updateSaveState(category, true, result.current, result.max);
        playSave();
        showNotification("保存しました", "success");
      } else if (result.limitReached) {
        updateSaveState(category, false, result.current, result.max);
        showNotification(
          `上限（${result.max}枚）です。不要な画像を削除してください`,
          "warning"
        );
      } else {
        showNotification(result.error || "保存に失敗", "error");
      }
    },
    [showNotification, updateSaveState, playSave]
  );

  // === 画像選択時 ===
  const handleImageSelect = useCallback(
    (category: string, setter: (img: string | null) => void) => {
      return (imageData: string) => {
        setter(imageData);
        if (imageData.startsWith("/storage/")) {
          updateSaveState(category, true);
        } else {
          updateSaveState(category, false);
        }
      };
    },
    [updateSaveState]
  );

  // === 自動保存 ===
  const autoSaveAllInputs = useCallback(async () => {
    const targets: { data: string; category: string }[] = [];
    if (
      personImage &&
      personImage.startsWith("data:") &&
      !saveStates.person?.isSaved
    )
      targets.push({ data: personImage, category: "person" });
    if (topImage && topImage.startsWith("data:") && !saveStates.tops?.isSaved)
      targets.push({ data: topImage, category: "tops" });
    if (
      bottomImage &&
      bottomImage.startsWith("data:") &&
      !saveStates.bottoms?.isSaved
    )
      targets.push({ data: bottomImage, category: "bottoms" });

    if (targets.length === 0) return;

    const results = await Promise.allSettled(
      targets.map(async ({ data, category }) => {
        const result = await saveToServer(data, category);
        if (result.success)
          updateSaveState(category, true, result.current, result.max);
        return result;
      })
    );

    const saved = results.filter(
      (r) => r.status === "fulfilled" && r.value.success
    ).length;
    if (saved > 0) {
      playSave();
      showNotification(`${saved}枚を自動保存しました`, "success");
    }
  }, [
    personImage,
    topImage,
    bottomImage,
    saveStates,
    updateSaveState,
    showNotification,
    playSave,
  ]);

  // === パイプライン処理 ===
  const runModelPipeline = useCallback(
    async (modelId: string, seed?: number) => {
      const endpoint = MODEL_ENDPOINTS[modelId];
      if (!endpoint || !personImage) throw new Error("設定エラー");

      let currentPerson = personImage;
      let lastSavedPath: string | undefined;

      if (topImage) {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            personImage: currentPerson,
            clothImage: topImage,
            garmentDescription: "upper body clothing",
            category: "upper_body",
            seed: seed ?? seedRef.current,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "トップス合成に失敗");
        currentPerson = data.resultUrl;
        lastSavedPath = data.savedPath;
      }

      if (bottomImage) {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            personImage: currentPerson,
            clothImage: bottomImage,
            garmentDescription: "lower body clothing like pants or skirt",
            category: "lower_body",
            seed: seed ?? seedRef.current,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "ボトムス合成に失敗");
        currentPerson = data.resultUrl;
        lastSavedPath = data.savedPath;
      }

      return { resultUrl: currentPerson, savedPath: lastSavedPath };
    },
    [personImage, topImage, bottomImage]
  );

  // === メイン試着処理 ===
  const handleTryOn = async () => {
    if (!personImage || (!topImage && !bottomImage)) return;

    // ボタンアニメーション
    setButtonAnimating(true);
    setTimeout(() => setButtonAnimating(false), 200);

    playClick();
    setIsProcessing(true);

    await autoSaveAllInputs();

    const initialResults: ModelResult[] = selectedModels.map((id) => ({
      modelId: id,
      modelName: MODEL_NAMES[id] || id,
      status: "loading" as const,
    }));
    setResults(initialResults);

    playStart();

    const startTime = Date.now();
    const promises = selectedModels.map(async (modelId) => {
      try {
        const { resultUrl, savedPath } = await runModelPipeline(modelId);
        const processingTimeMs = Date.now() - startTime;

        setResults((prev) =>
          prev.map((r) =>
            r.modelId === modelId
              ? {
                  ...r,
                  status: "success" as const,
                  resultUrl,
                  processingTimeMs,
                  savedPath,
                }
              : r
          )
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "エラーが発生しました";
        console.error(`[${modelId}] エラー:`, err);
        setResults((prev) =>
          prev.map((r) =>
            r.modelId === modelId
              ? { ...r, status: "error" as const, error: message }
              : r
          )
        );
      }
    });

    await Promise.allSettled(promises);

    setResults((prev) => {
      const hasSuccess = prev.some((r) => r.status === "success");
      if (hasSuccess) playComplete();
      else playError();
      return prev;
    });

    setIsProcessing(false);
  };

  // === 別パターン生成（シードを変えて再実行） ===
  const handleRetry = useCallback(
    async (modelId: string) => {
      if (!personImage || (!topImage && !bottomImage)) return;

      // 新しいランダムシードを生成
      const newSeed = Math.floor(Math.random() * 999999);
      seedRef.current = newSeed;

      playClick();

      // 該当モデルだけloading状態にする
      setResults((prev) =>
        prev.map((r) =>
          r.modelId === modelId
            ? { ...r, status: "loading" as const, resultUrl: undefined }
            : r
        )
      );

      playStart();

      try {
        const startTime = Date.now();
        const { resultUrl, savedPath } = await runModelPipeline(
          modelId,
          newSeed
        );
        const processingTimeMs = Date.now() - startTime;

        setResults((prev) =>
          prev.map((r) =>
            r.modelId === modelId
              ? {
                  ...r,
                  status: "success" as const,
                  resultUrl,
                  processingTimeMs,
                  savedPath,
                }
              : r
          )
        );
        playComplete();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "エラーが発生しました";
        setResults((prev) =>
          prev.map((r) =>
            r.modelId === modelId
              ? { ...r, status: "error" as const, error: message }
              : r
          )
        );
        playError();
      }
    },
    [
      personImage,
      topImage,
      bottomImage,
      runModelPipeline,
      playClick,
      playStart,
      playComplete,
      playError,
    ]
  );

  const hasCloth = topImage || bottomImage;
  const isReady = personImage && hasCloth && selectedModels.length > 0;

  return (
    <main className="max-w-lg mx-auto px-4 py-6 relative">
      {/* === 通知トースト（スライドイン → フェードアウト） === */}
      {notification && (
        <div
          className={`fixed top-4 left-1/2 z-50 px-4 py-2.5 rounded-2xl shadow-lg
            text-sm font-medium pointer-events-none
            ${notification.fading ? "animate-fadeOut" : "animate-slideDown"}
            ${notification.type === "success" ? "bg-green-500 text-white" : ""}
            ${notification.type === "error" ? "bg-red-500 text-white" : ""}
            ${notification.type === "warning" ? "bg-yellow-400 text-gray-800" : ""}
          `}
        >
          {notification.type === "success" && "✔ "}
          {notification.type === "warning" && "⚠ "}
          {notification.type === "error" && "✕ "}
          {notification.message}
        </div>
      )}

      {/* === ヘッダー === */}
      <div className="text-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">AI試着アプリ</h1>
        <p className="text-sm text-gray-500 mt-1">
          複数のAIで試着して比較しよう
        </p>
      </div>

      {/* === 人物写真 === */}
      <div className="mb-5">
        <div className="max-w-[180px] mx-auto">
          <ImageUpload
            label="あなたの写真（必須）"
            icon="🧑"
            image={personImage}
            onImageSelect={handleImageSelect("person", setPersonImage)}
            onClear={() => {
              setPersonImage(null);
              setSaveStates((prev) => {
                const n = { ...prev };
                delete n.person;
                return n;
              });
            }}
            category="person"
            categoryLabel="人物写真"
            isSaved={saveStates.person?.isSaved || false}
            saveLimitInfo={saveStates.person?.limitInfo}
            onManualSave={
              personImage
                ? () => handleManualSave(personImage, "person")
                : undefined
            }
          />
        </div>
      </div>

      {/* === 服アイテム === */}
      <div className="mb-5">
        <h2 className="text-sm font-bold text-gray-700 mb-2 text-center">
          着せたいアイテム
        </h2>
        <div className="grid grid-cols-4 gap-3">
          <ImageUpload
            label="トップス"
            icon="👕"
            image={topImage}
            onImageSelect={handleImageSelect("tops", setTopImage)}
            onClear={() => {
              setTopImage(null);
              setSaveStates((prev) => {
                const n = { ...prev };
                delete n.tops;
                return n;
              });
            }}
            compact
            category="tops"
            categoryLabel="トップス"
            isSaved={saveStates.tops?.isSaved || false}
            saveLimitInfo={saveStates.tops?.limitInfo}
            onManualSave={
              topImage
                ? () => handleManualSave(topImage, "tops")
                : undefined
            }
          />
          <ImageUpload
            label="ボトムス"
            icon="👖"
            image={bottomImage}
            onImageSelect={handleImageSelect("bottoms", setBottomImage)}
            onClear={() => {
              setBottomImage(null);
              setSaveStates((prev) => {
                const n = { ...prev };
                delete n.bottoms;
                return n;
              });
            }}
            compact
            category="bottoms"
            categoryLabel="ボトムス"
            isSaved={saveStates.bottoms?.isSaved || false}
            saveLimitInfo={saveStates.bottoms?.limitInfo}
            onManualSave={
              bottomImage
                ? () => handleManualSave(bottomImage, "bottoms")
                : undefined
            }
          />
          <ImageUpload
            label="帽子"
            icon="🧢"
            image={null}
            onImageSelect={() => {}}
            disabled
            compact
          />
          <ImageUpload
            label="靴"
            icon="👟"
            image={null}
            onImageSelect={() => {}}
            disabled
            compact
          />
        </div>
      </div>

      {/* === モデル選択 === */}
      <div className="mb-5">
        <ModelSelector
          selectedModels={selectedModels}
          onChange={setSelectedModels}
          disabled={isProcessing}
        />
      </div>

      {/* === 試着ボタン（パルスアニメーション付き） === */}
      <button
        onClick={handleTryOn}
        disabled={!isReady || isProcessing}
        className={`w-full py-4 rounded-2xl text-white font-bold text-lg transition-all
          ${buttonAnimating ? "animate-buttonPulse" : ""}
          ${
            isReady && !isProcessing
              ? "bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 active:scale-95 shadow-lg hover:shadow-xl"
              : "bg-gray-300 cursor-not-allowed"
          }`}
      >
        {isProcessing ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            生成中...
          </span>
        ) : (
          `試着する！（${selectedModels.length}モデル）`
        )}
      </button>

      {/* 案内メッセージ */}
      {!isReady && !isProcessing && (
        <p className="text-xs text-gray-400 text-center mt-2">
          {!personImage
            ? "まず「あなたの写真」を選んでください"
            : !hasCloth
            ? "トップスまたはボトムスを選んでください"
            : "モデルを1つ以上選んでください"}
        </p>
      )}

      {/* === 比較結果表示 === */}
      <div className="mt-8">
        <ComparisonView results={results} onRetry={handleRetry} />
      </div>
    </main>
  );
}
