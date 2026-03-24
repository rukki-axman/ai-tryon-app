import { NextRequest, NextResponse } from "next/server";
import {
  saveInputImage,
  StorageLimitError,
  type InputCategory,
} from "@/app/lib/storage/saveImage";

// ==============================
// POST /api/storage/save - 入力画像を保存（上限チェック付き）
//
// 【リクエスト】
// { imageData: "data:image/...", category: "tops", isPremium?: false }
//
// 【レスポンス（成功）】
// { publicUrl, fileName, current, max }
//
// 【レスポンス（上限到達）】
// { error, limitReached: true, current, max }
// ==============================

const VALID_CATEGORIES: InputCategory[] = [
  "person", "tops", "bottoms", "shoes", "hats", "others",
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { imageData, category, isPremium = false } = body;

    // --- バリデーション ---
    if (!imageData || !imageData.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "imageData は data:image/... 形式である必要があります" },
        { status: 400 }
      );
    }
    if (!category || !VALID_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: `category は ${VALID_CATEGORIES.join(", ")} のいずれか` },
        { status: 400 }
      );
    }

    // --- 保存実行（上限チェック込み） ---
    const result = await saveInputImage(
      imageData,
      category as InputCategory,
      isPremium
    );

    return NextResponse.json({
      publicUrl: result.publicUrl,
      fileName: result.fileName,
      current: result.current,
      max: result.max,
    });
  } catch (err) {
    // 上限エラーの場合は特別なレスポンス
    if (err instanceof StorageLimitError) {
      return NextResponse.json(
        {
          error: err.message,
          limitReached: true,
          current: err.current,
          max: err.max,
        },
        { status: 409 } // Conflict
      );
    }

    const message =
      err instanceof Error ? err.message : "保存中にエラーが発生しました";
    console.error("[Storage/Save] エラー:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
