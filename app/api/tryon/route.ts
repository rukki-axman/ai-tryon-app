import { NextResponse } from "next/server";
import { getModelInfoList } from "@/app/lib/providers/registry";

// ==============================
// GET /api/tryon - 利用可能なモデル一覧を返す
// POST /api/tryon - 旧エンドポイント（後方互換のためVTONにリダイレクト）
// ==============================

// モデル一覧を取得（フロントエンドの初期化で使用）
export async function GET() {
  const models = getModelInfoList();
  return NextResponse.json({ models });
}
