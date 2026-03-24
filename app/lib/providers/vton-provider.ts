import { Client, handle_file } from "@gradio/client";
import type {
  TryOnProvider,
  TryOnInput,
  TryOnOutput,
  GarmentCategory,
} from "./types";

// ==============================
// VTON Provider（IDM-VTON）
// Hugging Face Space 上の IDM-VTON モデルを利用
// 特徴: 高速・無料・現実的な合成
// ==============================

// --- Base64データURI → Blob に変換する共通ユーティリティ ---
function base64ToBlob(base64DataUri: string): Blob {
  const parts = base64DataUri.split(",");
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";
  const base64Data = parts[1];
  const binaryString = atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

// --- URL → Blob に変換（パイプラインの2回目以降で使用） ---
async function urlToBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`画像ダウンロード失敗: ${response.status}`);
  return await response.blob();
}

// --- ローカルパス（/storage/...）→ ファイルから読み込んでBlobに変換 ---
async function localPathToBlob(localPath: string): Promise<Blob> {
  const fs = await import("fs/promises");
  const path = await import("path");
  // /storage/inputs/... → public/storage/inputs/... に変換
  const filePath = path.join(process.cwd(), "public", localPath);
  console.log(`[VTON] ローカルファイル読み込み: ${filePath}`);
  const buffer = await fs.readFile(filePath);
  return new Blob([buffer], { type: "image/png" });
}

// --- 画像を自動判定してBlobに変換 ---
async function imageToBlob(image: string): Promise<Blob> {
  if (image.startsWith("data:")) return base64ToBlob(image);
  if (image.startsWith("http")) return await urlToBlob(image);
  if (image.startsWith("/storage/")) return await localPathToBlob(image);
  throw new Error("不正な画像データ形式です");
}

// --- IDM-VTONの結果からURLを抽出 ---
function extractResultUrl(data: unknown[]): string | null {
  if (!data || data.length === 0) return null;
  const first = data[0];
  if (typeof first === "string") return first;
  if (first && typeof first === "object") {
    const obj = first as Record<string, unknown>;
    if (typeof obj.url === "string") return obj.url;
    if (typeof obj.path === "string") {
      return `https://yisol-idm-vton.hf.space/file=${obj.path}`;
    }
  }
  return null;
}

// ====== VTONプロバイダー本体 ======
export class VTONProvider implements TryOnProvider {
  id = "vton" as const;
  name = "IDM-VTON";
  description = "高速・現実的なバーチャル試着（無料）";
  tier = "free" as const;
  connectionType = "hf_space" as const;
  supportedCategories: GarmentCategory[] = ["upper_body", "lower_body", "full_body"];

  // IDM-VTONで試着画像を生成
  async generate(input: TryOnInput): Promise<TryOnOutput> {
    const startTime = Date.now();
    const hfToken = process.env.HF_TOKEN;

    console.log(`[VTON] 処理開始 - カテゴリ: ${input.category}`);

    // 画像をBlobに変換
    const personBlob = await imageToBlob(input.personImage);
    const clothBlob = await imageToBlob(input.clothImage);
    console.log(`[VTON] 人物: ${personBlob.size}bytes / 服: ${clothBlob.size}bytes`);

    // Gradioクライアントで接続
    const app = await Client.connect("yisol/IDM-VTON", {
      ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
    });
    console.log("[VTON] Space接続成功");

    // IDM-VTONで試着処理を実行
    const result = await app.predict("/tryon", {
      dict: {
        background: handle_file(personBlob),
        layers: [],
        composite: null,
      },
      garm_img: handle_file(clothBlob),
      garment_des: input.garmentDescription,
      is_checked: true,
      is_checked_crop: true,
      denoise_steps: 30,
      seed: 42,
    });

    // 結果URLを抽出
    const resultUrl = extractResultUrl(result.data as unknown[]);
    if (!resultUrl) {
      throw new Error("VTON: 試着画像のURLを取得できませんでした");
    }

    const processingTimeMs = Date.now() - startTime;
    console.log(`[VTON] 完了（${processingTimeMs}ms）: ${resultUrl}`);

    return {
      resultUrl,
      processingTimeMs,
      modelId: this.id,
      modelName: this.name,
    };
  }

  // IDM-VTON Spaceが利用可能か確認
  async isAvailable(): Promise<boolean> {
    try {
      const hfToken = process.env.HF_TOKEN;
      await Client.connect("yisol/IDM-VTON", {
        ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
      });
      return true;
    } catch {
      return false;
    }
  }
}
