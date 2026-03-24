import { NextRequest, NextResponse } from "next/server";
import { deleteImage, type ImageType } from "@/app/lib/storage/saveImage";

// ==============================
// POST /api/storage/delete - 画像を削除する
//
// 【リクエスト】
// { type: "input", category: "tops", fileName: "tops_xxx.png" }
// ==============================

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type = "input", category, fileName } = body;

    if (!category || !fileName) {
      return NextResponse.json(
        { error: "category と fileName が必要です" },
        { status: 400 }
      );
    }

    const deleted = await deleteImage(type as ImageType, category, fileName);

    if (!deleted) {
      return NextResponse.json(
        { error: "ファイルが見つかりません" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "削除に失敗しました";
    console.error("[Storage/Delete] エラー:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
