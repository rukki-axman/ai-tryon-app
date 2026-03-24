"use client";

// ==============================
// ModelSelector コンポーネント
// AIモデルをチェックボックスで選択する部品
// 複数選択→並列実行→比較表示が可能
// ==============================

// フロントエンド用のモデル情報
export interface ModelOption {
  id: string;
  name: string;
  description: string;
  tier: "free" | "premium";
}

// 利用可能なモデル一覧（追加はここに書くだけ）
export const AVAILABLE_MODELS: ModelOption[] = [
  {
    id: "vton",
    name: "IDM-VTON",
    description: "高速・現実的な合成（無料）",
    tier: "free",
  },
  {
    id: "stable-diffusion",
    name: "Stable Diffusion",
    description: "高品質・自由度が高い（無料）",
    tier: "free",
  },
  // ↓ 将来追加するモデルの例
  // {
  //   id: "comfyui",
  //   name: "ComfyUI",
  //   description: "カスタムワークフロー（プレミアム）",
  //   tier: "premium",
  // },
];

type Props = {
  selectedModels: string[]; // 現在選択されているモデルIDの配列
  onChange: (models: string[]) => void; // 選択変更時のコールバック
  disabled?: boolean; // 処理中は選択変更を無効化
};

export default function ModelSelector({
  selectedModels,
  onChange,
  disabled = false,
}: Props) {
  // チェックボックスの切り替え処理
  const handleToggle = (modelId: string) => {
    if (disabled) return;
    if (selectedModels.includes(modelId)) {
      // 選択解除（ただし最低1つは選択）
      if (selectedModels.length > 1) {
        onChange(selectedModels.filter((id) => id !== modelId));
      }
    } else {
      // 選択追加
      onChange([...selectedModels, modelId]);
    }
  };

  return (
    <div className="w-full">
      <h2 className="text-sm font-bold text-gray-700 mb-2 text-center">
        AIモデルを選択
      </h2>
      <div className="flex flex-col gap-2">
        {AVAILABLE_MODELS.map((model) => {
          const isSelected = selectedModels.includes(model.id);
          return (
            <button
              key={model.id}
              onClick={() => handleToggle(model.id)}
              disabled={disabled}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left
                ${
                  isSelected
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 bg-white hover:border-gray-300"
                }
                ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              {/* チェックボックス */}
              <div
                className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0
                  ${
                    isSelected
                      ? "bg-blue-500 border-blue-500"
                      : "border-gray-300 bg-white"
                  }`}
              >
                {isSelected && (
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={3}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </div>

              {/* モデル情報 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-gray-800">
                    {model.name}
                  </span>
                  {/* 課金ティアのバッジ */}
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold
                      ${
                        model.tier === "free"
                          ? "bg-green-100 text-green-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}
                  >
                    {model.tier === "free" ? "無料" : "有料"}
                  </span>
                </div>
                <p className="text-xs text-gray-500 truncate">
                  {model.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* 複数選択時のヒント */}
      {selectedModels.length > 1 && (
        <p className="text-xs text-blue-500 text-center mt-2">
          {selectedModels.length}モデルを並列実行して比較します
        </p>
      )}
    </div>
  );
}
