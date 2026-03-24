import { NextRequest, NextResponse } from "next/server";
import { StableDiffusionProvider } from "@/app/lib/providers/sd-provider";
import { parseAIError } from "@/app/lib/providers/error-handler";
import { saveOutputImage } from "@/app/lib/storage/saveImage";
import type { TryOnAPIRequest, TryOnAPIResponse } from "@/app/lib/providers/types";

// ==============================
// /api/tryon/stable-diffusion - Stable Diffusion 試着エンドポイント
//
// 【処理フロー】
// 1. 人物画像 + 服画像を受け取る
// 2. SDProviderで試着画像を生成
// 3. 生成結果をストレージに自動保存
// 4. 結果URL + 保存パスを返す
// ==============================

export const maxDuration = 300;

const provider = new StableDiffusionProvider();

export async function POST(request: NextRequest) {
  try {
    const body: TryOnAPIRequest = await request.json();
    const { personImage, clothImage, garmentDescription, category } = body;

    if (!personImage || !clothImage) {
      return NextResponse.json(
        { error: "人物画像と服画像の両方が必要です。" },
        { status: 400 }
      );
    }

    // --- AI処理を実行 ---
    const result = await provider.generate({
      personImage,
      clothImage,
      garmentDescription: garmentDescription || "clothing",
      category: category || "upper_body",
    });

    // --- 生成結果をストレージに自動保存 ---
    let savedPath: string | undefined;
    try {
      const saved = await saveOutputImage(result.resultUrl, "stable-diffusion");
      savedPath = saved.publicUrl;
      console.log(`[SD] 結果を保存しました: ${savedPath}`);
    } catch (saveErr) {
      console.error("[SD] 結果の保存に失敗:", saveErr);
    }

    const response: TryOnAPIResponse = {
      resultUrl: result.resultUrl,
      processingTimeMs: result.processingTimeMs,
      modelId: result.modelId,
      modelName: result.modelName,
      savedPath,
    };

    return NextResponse.json(response);
  } catch (err: unknown) {
    const { message, type } = parseAIError(err);
    console.error(`[API/SD] エラー (${type}):`, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
