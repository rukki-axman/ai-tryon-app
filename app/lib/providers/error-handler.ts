// ==============================
// 共通エラーハンドラー
// HF Space / Gradio のエラーを人間が読めるメッセージに変換する
// ==============================

// ZeroGPUクォータ切れのパターン
const QUOTA_ERROR_PATTERNS = [
  "ZeroGPU quota",
  "daily quota",
  "out of.*quota",
  "rate limit",
];

// Spaceが起動中（コールドスタート）のパターン
const COLD_START_PATTERNS = [
  "is currently loading",
  "is starting",
  "building",
];

/**
 * AIモデルのエラーを分かりやすいメッセージに変換
 */
export function parseAIError(err: unknown): {
  message: string;
  type: "quota" | "cold_start" | "connection" | "unknown";
} {
  // エラーオブジェクトからメッセージを抽出
  let rawMessage = "";

  if (err instanceof Error) {
    rawMessage = err.message;
  } else if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    rawMessage = String(e.message ?? e.error ?? e.detail ?? e.title ?? "");
  } else {
    rawMessage = String(err);
  }

  // --- ZeroGPUクォータ切れ ---
  if (QUOTA_ERROR_PATTERNS.some((p) => new RegExp(p, "i").test(rawMessage))) {
    return {
      message:
        "本日のAI処理回数の上限に達しました。" +
        "無料サーバーは1日の利用回数に制限があります。" +
        "明日リセットされますので、しばらくお待ちください。" +
        "（Hugging Face Proに登録すると制限が緩和されます）",
      type: "quota",
    };
  }

  // --- コールドスタート ---
  if (COLD_START_PATTERNS.some((p) => new RegExp(p, "i").test(rawMessage))) {
    return {
      message:
        "AIサーバーが起動中です。1〜3分後にもう一度お試しください。",
      type: "cold_start",
    };
  }

  // --- 接続エラー ---
  if (
    rawMessage.includes("ECONNREFUSED") ||
    rawMessage.includes("fetch failed") ||
    rawMessage.includes("network")
  ) {
    return {
      message: "AIサーバーに接続できませんでした。ネットワークを確認してください。",
      type: "connection",
    };
  }

  // --- その他 ---
  return {
    message: rawMessage || "AI処理中にエラーが発生しました",
    type: "unknown",
  };
}
