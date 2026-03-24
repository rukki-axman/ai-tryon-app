import { Client, handle_file } from "@gradio/client";
import type {
  TryOnProvider,
  TryOnInput,
  TryOnOutput,
  GarmentCategory,
} from "./types";

// ==============================
// Stable Diffusion Provider
//
// 【接続方式の優先順位】
// 1. ローカル AUTOMATIC1111（localhost:7860）← 最高品質
// 2. HF Space: OOTDiffusion（SD系の試着モデル）← 無料フォールバック
//
// 【特徴】
// - カテゴリ指定可能（上半身/下半身/全身）
// - プロンプトベースで自由度が高い
// - ControlNet/IP-Adapter対応（ローカル版）
// ==============================

// --- Base64 → Blob 変換 ---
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

// --- URL → Blob 変換 ---
async function urlToBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`画像ダウンロード失敗: ${response.status}`);
  return await response.blob();
}

// --- ローカルパス（/storage/...）→ ファイルから読み込んでBlobに変換 ---
async function localPathToBlob(localPath: string): Promise<Blob> {
  const fs = await import("fs/promises");
  const path = await import("path");
  const filePath = path.join(process.cwd(), "public", localPath);
  console.log(`[SD] ローカルファイル読み込み: ${filePath}`);
  const buffer = await fs.readFile(filePath);
  return new Blob([buffer], { type: "image/png" });
}

// --- 画像 → Blob 自動変換 ---
async function imageToBlob(image: string): Promise<Blob> {
  if (image.startsWith("data:")) return base64ToBlob(image);
  if (image.startsWith("http")) return await urlToBlob(image);
  if (image.startsWith("/storage/")) return await localPathToBlob(image);
  throw new Error("不正な画像データ形式です");
}

// --- カテゴリをOOTDiffusion形式に変換 ---
function categoryToOOTD(category: GarmentCategory): string {
  switch (category) {
    case "upper_body": return "Upper-body";
    case "lower_body": return "Lower-body";
    case "full_body": return "Dress";
    default: return "Upper-body";
  }
}

// --- 服の説明からSD用プロンプトを生成 ---
function generatePrompt(description: string, category: GarmentCategory): string {
  // カテゴリに応じたベースプロンプト
  const categoryHint =
    category === "upper_body"
      ? "upper body garment, shirt, top"
      : category === "lower_body"
      ? "lower body garment, pants, skirt"
      : "full body outfit, dress";

  return `a realistic photo of a person wearing ${description}, ${categoryHint}, ` +
    `high quality, natural lighting, detailed fabric texture, photorealistic, 8k`;
}

// --- ローカル AUTOMATIC1111 が起動しているか確認 ---
async function checkLocalSD(): Promise<boolean> {
  try {
    const sdUrl = process.env.SD_API_URL || "http://127.0.0.1:7860";
    const res = await fetch(`${sdUrl}/sdapi/v1/sd-models`, {
      signal: AbortSignal.timeout(3000), // 3秒でタイムアウト
    });
    return res.ok;
  } catch {
    return false;
  }
}

// --- ローカル AUTOMATIC1111 で img2img を実行 ---
async function runLocalSD(input: TryOnInput): Promise<string> {
  const sdUrl = process.env.SD_API_URL || "http://127.0.0.1:7860";
  const prompt = generatePrompt(input.garmentDescription, input.category);

  console.log(`[SD-Local] プロンプト: ${prompt}`);

  // 人物画像をBase64に変換（URL or ローカルパスの場合は変換）
  let personBase64 = input.personImage;
  if (personBase64.startsWith("http") || personBase64.startsWith("/storage/")) {
    const blob = personBase64.startsWith("/storage/")
      ? await localPathToBlob(personBase64)
      : await urlToBlob(personBase64);
    const buffer = Buffer.from(await blob.arrayBuffer());
    personBase64 = `data:image/png;base64,${buffer.toString("base64")}`;
  }
  // data:image/png;base64, のプレフィックスを除去
  const base64Only = personBase64.split(",")[1] || personBase64;

  const payload = {
    init_images: [base64Only],
    prompt,
    negative_prompt:
      "deformed, distorted, disfigured, poorly drawn, bad anatomy, wrong anatomy, " +
      "extra limb, missing limb, floating limbs, disconnected limbs, mutation, " +
      "ugly, blurry, low quality",
    steps: 30,
    cfg_scale: 7,
    denoising_strength: 0.65, // 服を変えつつ体は維持
    width: 512,
    height: 768,
    sampler_index: "DPM++ 2M Karras",
  };

  const response = await fetch(`${sdUrl}/sdapi/v1/img2img`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`AUTOMATIC1111 APIエラー: ${response.status} - ${text.slice(0, 200)}`);
  }

  const result = await response.json();
  if (!result.images || result.images.length === 0) {
    throw new Error("AUTOMATIC1111: 画像が生成されませんでした");
  }

  // Base64画像をdata URIとして返す
  return `data:image/png;base64,${result.images[0]}`;
}

// --- HF Space: OOTDiffusion で試着処理 ---
async function runOOTDiffusion(input: TryOnInput): Promise<string> {
  const hfToken = process.env.HF_TOKEN;

  console.log(`[SD-OOTD] カテゴリ: ${categoryToOOTD(input.category)}`);

  const personBlob = await imageToBlob(input.personImage);
  const clothBlob = await imageToBlob(input.clothImage);

  // OOTDiffusion Space に接続
  const app = await Client.connect("levihsu/OOTDiffusion", {
    ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
  });
  console.log("[SD-OOTD] Space接続成功");

  // OOTDiffusionで試着処理を実行
  const result = await app.predict("/process_dc", {
    vton_img: handle_file(personBlob),
    garm_img: handle_file(clothBlob),
    category: categoryToOOTD(input.category),
    n_samples: 1,
    n_steps: 20,
    image_scale: 2.0,
    seed: -1,
  });

  console.log("[SD-OOTD] レスポンス受信:", JSON.stringify(result.data).slice(0, 300));

  // 結果URLを抽出（OOTDiffusionはギャラリー形式で返す）
  const data = result.data as unknown[];
  if (data && data.length > 0) {
    const gallery = data[0];
    // ギャラリー形式: [[{image: {url: "..."}}]]
    if (Array.isArray(gallery) && gallery.length > 0) {
      const firstItem = gallery[0];
      if (firstItem?.image?.url) return firstItem.image.url;
      if (firstItem?.url) return firstItem.url;
      if (typeof firstItem === "string") return firstItem;
      // ネストされたオブジェクトを探索
      if (firstItem?.image?.path) {
        return `https://levihsu-ootdiffusion.hf.space/file=${firstItem.image.path}`;
      }
    }
    // 単一画像形式
    if (typeof gallery === "string") return gallery;
    const obj = gallery as Record<string, unknown>;
    if (obj?.url) return obj.url as string;
    if (obj?.path) return `https://levihsu-ootdiffusion.hf.space/file=${obj.path}`;
  }

  throw new Error("OOTDiffusion: 結果画像のURLを取得できませんでした");
}

// ====== Stable Diffusion プロバイダー本体 ======
export class StableDiffusionProvider implements TryOnProvider {
  id = "stable-diffusion" as const;
  name = "Stable Diffusion";
  description = "高品質・自由度の高い着せ替え生成";
  tier = "free" as const;
  connectionType: "hf_space" | "local_api" | "cloud_api" = "hf_space";
  supportedCategories: GarmentCategory[] = ["upper_body", "lower_body", "full_body"];

  async generate(input: TryOnInput): Promise<TryOnOutput> {
    const startTime = Date.now();

    // 1. ローカル AUTOMATIC1111 が動いていれば使う（最高品質）
    const localAvailable = await checkLocalSD();

    let resultUrl: string;

    if (localAvailable) {
      console.log("[SD] ローカル AUTOMATIC1111 を使用");
      this.connectionType = "local_api";
      resultUrl = await runLocalSD(input);
    } else {
      // 2. HF Space: OOTDiffusion をフォールバックとして使用
      console.log("[SD] HF Space (OOTDiffusion) をフォールバックとして使用");
      this.connectionType = "hf_space";
      resultUrl = await runOOTDiffusion(input);
    }

    const processingTimeMs = Date.now() - startTime;
    const source = localAvailable ? "AUTOMATIC1111" : "OOTDiffusion";
    console.log(`[SD] 完了（${source}, ${processingTimeMs}ms）`);

    return {
      resultUrl,
      processingTimeMs,
      modelId: this.id,
      modelName: `${this.name} (${source})`,
    };
  }

  // いずれかの方式が利用可能か確認
  async isAvailable(): Promise<boolean> {
    // ローカルSDが動いていればOK
    if (await checkLocalSD()) return true;

    // HF Spaceに接続できればOK
    try {
      const hfToken = process.env.HF_TOKEN;
      await Client.connect("levihsu/OOTDiffusion", {
        ...(hfToken ? { token: hfToken as `hf_${string}` } : {}),
      });
      return true;
    } catch {
      return false;
    }
  }
}
