import type { TryOnProvider, ModelInfo } from "./types";
import { VTONProvider } from "./vton-provider";
import { StableDiffusionProvider } from "./sd-provider";

// ==============================
// Provider レジストリ
//
// 【役割】
// - 利用可能なすべてのプロバイダーを一元管理
// - IDで検索・取得
// - フロントエンドに渡すモデル情報リストを生成
//
// 【新しいモデルの追加方法】
// 1. TryOnProvider を実装したクラスを作成
// 2. この providers 配列に追加するだけ！
// ==============================

// --- 登録済みプロバイダー一覧 ---
// ※ 新しいAIモデルを追加するときは、ここに追加するだけ
const providers: TryOnProvider[] = [
  new VTONProvider(),
  new StableDiffusionProvider(),
  // ↓ 将来の拡張例：
  // new ComfyUIProvider(),
  // new DiffusersProvider(),
  // new CustomModelProvider(),
];

// --- IDでプロバイダーを取得 ---
export function getProvider(id: string): TryOnProvider | undefined {
  return providers.find((p) => p.id === id);
}

// --- すべてのプロバイダーを取得 ---
export function getAllProviders(): TryOnProvider[] {
  return providers;
}

// --- フロントエンド用のモデル情報リストを生成 ---
export function getModelInfoList(): ModelInfo[] {
  return providers.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    tier: p.tier,
    supportedCategories: p.supportedCategories,
    apiEndpoint: `/api/tryon/${p.id}`,
  }));
}
