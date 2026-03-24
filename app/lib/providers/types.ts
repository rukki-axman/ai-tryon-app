// ==============================
// TryOnProvider 型定義
// すべてのAIモデルが実装すべきインターフェース
//
// 【設計思想】
// - 新しいAIモデルを追加するときは、この型を実装するだけでOK
// - フロントエンドはモデルIDを指定するだけで切り替え可能
// - 将来の課金設計も考慮（tier フィールド）
// ==============================

// --- AIモデルへの入力データ ---
export interface TryOnInput {
  personImage: string; // 人物画像（Base64 or URL）
  clothImage: string; // 服画像（Base64 or URL）
  garmentDescription: string; // 服の説明テキスト
  category: GarmentCategory; // 服のカテゴリ（上半身/下半身/全身）
}

// --- AIモデルからの出力データ ---
export interface TryOnOutput {
  resultUrl: string; // 生成された試着画像のURL
  processingTimeMs: number; // 処理にかかった時間（ミリ秒）
  modelId: string; // 使用したモデルのID
  modelName: string; // 使用したモデルの表示名
}

// --- 服のカテゴリ ---
export type GarmentCategory = "upper_body" | "lower_body" | "full_body";

// --- モデルの課金ティア ---
export type ModelTier = "free" | "premium";

// --- モデルの接続方式 ---
export type ConnectionType = "hf_space" | "local_api" | "cloud_api";

// ==============================
// TryOnProvider インターフェース
// すべてのAI着せ替えモデルはこれを実装する
// ==============================
export interface TryOnProvider {
  // --- 基本情報 ---
  id: string; // 一意のモデルID（例: "vton", "stable-diffusion"）
  name: string; // 表示名（例: "IDM-VTON"）
  description: string; // モデルの説明
  tier: ModelTier; // 課金ティア
  connectionType: ConnectionType; // 接続方式

  // --- 対応カテゴリ ---
  supportedCategories: GarmentCategory[]; // このモデルが対応する服カテゴリ

  // --- メイン処理 ---
  generate(input: TryOnInput): Promise<TryOnOutput>;

  // --- ヘルスチェック（モデルが利用可能か確認） ---
  isAvailable(): Promise<boolean>;
}

// --- APIリクエストの型（フロントエンド → バックエンド） ---
export interface TryOnAPIRequest {
  personImage: string;
  clothImage: string;
  garmentDescription?: string;
  category?: GarmentCategory;
}

// --- APIレスポンスの型（バックエンド → フロントエンド） ---
export interface TryOnAPIResponse {
  resultUrl: string;
  processingTimeMs: number;
  modelId: string;
  modelName: string;
  error?: string;
  savedPath?: string; // ストレージに保存された公開パス（例: /storage/outputs/vton/xxx.png）
}

// --- フロントエンドで使うモデル情報 ---
export interface ModelInfo {
  id: string;
  name: string;
  description: string;
  tier: ModelTier;
  supportedCategories: GarmentCategory[];
  apiEndpoint: string; // APIのURL（例: "/api/tryon/vton"）
}
