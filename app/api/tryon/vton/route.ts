import { NextRequest, NextResponse } from "next/server";
import { VTONProvider } from "@/app/lib/providers/vton-provider";
import { parseAIError } from "@/app/lib/providers/error-handler";
import { saveOutputImage } from "@/app/lib/storage/saveImage";
import type { TryOnAPIRequest, TryOnAPIResponse } from "@/app/lib/providers/types";

// ==============================
// /api/tryon/vton - IDM-VTON 試着エンドポイント
//
// 【処理フロー】
// 1. 人物画像 + 服画像を受け取る
// 2. VTONProviderで試着画像を生成
// 3. 生成結果をストレージに自動保存
// 4. 結果URL + 保存パスを返す
// ==============================

export const maxDuration = 300;

const provider = new VTONProvider();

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
      const saved = await saveOutputImage(result.resultUrl, "vton");
      savedPath = saved.publicUrl;
      console.log(`[VTON] 結果を保存しました: ${savedPath}`);
    } catch (saveErr) {
      // 保存に失敗しても試着結果は返す（保存は必須ではない）
      console.error("[VTON] 結果の保存に失敗:", saveErr);
    }

    const response: TryOnAPIResponse = {
      resultUrl: result.resultUrl,
      processingTimeMs: result.processingTimeMs,
      modelId: result.modelId,
      modelName: result.modelName,
      savedPath, // 保存先パス（保存成功時のみ）
    };

    return NextResponse.json(response);
  } catch (err: unknown) {
    const { message, type } = parseAIError(err);
    console.error(`[API/VTON] エラー (${type}):`, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
