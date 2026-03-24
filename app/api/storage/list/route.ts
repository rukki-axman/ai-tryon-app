import { NextRequest, NextResponse } from "next/server";
import {
  listImages,
  checkStorageLimit,
  type InputCategory,
  type ImageType,
} from "@/app/lib/storage/saveImage";

// ==============================
// GET /api/storage/list?type=input&category=tops
// 保存済み画像の一覧を取得する
//
// 【レスポンス】
// {
//   images: [{ fileName, publicUrl, createdAt }],
//   current: 2,
//   max: 3
// }
// ==============================

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get("type") || "input") as ImageType;
    const category = searchParams.get("category") || "";

    if (!category) {
      return NextResponse.json(
        { error: "category パラメータが必要です" },
        { status: 400 }
      );
    }

    // 画像一覧を取得
    const images = await listImages(type, category);

    // 入力画像の場合は上限情報も返す
    let current = images.length;
    let max = 3;
    if (type === "input") {
      const limit = await checkStorageLimit(category as InputCategory, false);
      current = limit.current;
      max = limit.max;
    }

    return NextResponse.json({ images, current, max });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "一覧取得に失敗しました";
    console.error("[Storage/List] エラー:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
