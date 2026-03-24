import { writeFile, mkdir, readdir, unlink, stat } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

// ==============================
// 画像保存ユーティリティ（共通）
//
// 【責務】
// - 保存 / 一覧取得 / 削除 / 枚数チェック
// - 無料/有料ユーザーの保存上限管理
// - Provider非依存（責務分離）
// - 将来的にクラウド（S3等）に差し替え可能
// ==============================

// --- 画像の種類 ---
export type ImageType = "input" | "output";

// --- 入力画像のカテゴリ ---
export type InputCategory =
  | "person"
  | "tops"
  | "bottoms"
  | "shoes"
  | "hats"
  | "others";

// --- 出力画像のモデル名 ---
export type OutputModel = "vton" | "stable-diffusion" | string;

// --- 保存結果 ---
export interface SaveResult {
  filePath: string;
  publicUrl: string;
  fileName: string;
}

// --- 保存済み画像の情報 ---
export interface SavedImageInfo {
  fileName: string;
  publicUrl: string;
  createdAt: number; // Unixタイムスタンプ（ミリ秒）
}

// --- 保存上限の設定 ---
export interface StorageLimits {
  maxPerCategory: number; // カテゴリあたりの最大枚数
}

// 無料ユーザーの上限
const FREE_LIMITS: StorageLimits = {
  maxPerCategory: 3,
};

// 有料ユーザーの上限（事実上無制限）
const PREMIUM_LIMITS: StorageLimits = {
  maxPerCategory: 999999,
};

// ==============================
// ユーティリティ関数
// ==============================

function generateId(): string {
  return Math.random().toString(36).substring(2, 8);
}

function getTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const s = String(now.getSeconds()).padStart(2, "0");
  return `${y}${m}${d}_${h}${min}${s}`;
}

function getStorageDir(type: ImageType, subDir: string): string {
  const baseDir = path.join(process.cwd(), "public", "storage");
  return type === "input"
    ? path.join(baseDir, "inputs", subDir)
    : path.join(baseDir, "outputs", subDir);
}

async function ensureDir(dirPath: string): Promise<void> {
  if (!existsSync(dirPath)) {
    await mkdir(dirPath, { recursive: true });
  }
}

function base64ToBuffer(base64DataUri: string): Buffer {
  const base64Data = base64DataUri.split(",")[1];
  return Buffer.from(base64Data, "base64");
}

// ==============================
// 保存上限を取得する関数
// 将来: userId からDBでプラン情報を引いて判定
// ==============================
export function getStorageLimits(isPremium: boolean = false): StorageLimits {
  return isPremium ? PREMIUM_LIMITS : FREE_LIMITS;
}

// ==============================
// カテゴリ内の画像枚数を取得
// ==============================
export async function countImages(
  type: ImageType,
  subDir: string
): Promise<number> {
  const dir = getStorageDir(type, subDir);
  if (!existsSync(dir)) return 0;

  const files = await readdir(dir);
  // .gitkeep等を除外し、画像ファイルのみカウント
  return files.filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f)).length;
}

// ==============================
// 保存上限チェック
// true = 保存可能 / false = 上限到達
// ==============================
export async function checkStorageLimit(
  category: InputCategory,
  isPremium: boolean = false
): Promise<{ allowed: boolean; current: number; max: number }> {
  const limits = getStorageLimits(isPremium);
  const current = await countImages("input", category);
  return {
    allowed: current < limits.maxPerCategory,
    current,
    max: limits.maxPerCategory,
  };
}

// ==============================
// カテゴリ内の保存済み画像を一覧取得
// ==============================
export async function listImages(
  type: ImageType,
  subDir: string
): Promise<SavedImageInfo[]> {
  const dir = getStorageDir(type, subDir);
  if (!existsSync(dir)) return [];

  const files = await readdir(dir);
  const imageFiles = files.filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f));

  // 各ファイルの情報を取得（作成日時でソート: 新しい順）
  const infos: SavedImageInfo[] = [];
  for (const fileName of imageFiles) {
    const filePath = path.join(dir, fileName);
    const fileStat = await stat(filePath);
    const prefix = type === "input" ? "inputs" : "outputs";
    infos.push({
      fileName,
      publicUrl: `/storage/${prefix}/${subDir}/${fileName}`,
      createdAt: fileStat.mtimeMs,
    });
  }

  // 新しい順にソート
  infos.sort((a, b) => b.createdAt - a.createdAt);
  return infos;
}

// ==============================
// 画像を削除
// ==============================
export async function deleteImage(
  type: ImageType,
  subDir: string,
  fileName: string
): Promise<boolean> {
  const dir = getStorageDir(type, subDir);
  const filePath = path.join(dir, fileName);

  if (!existsSync(filePath)) return false;

  await unlink(filePath);
  console.log(`[Storage] 削除: ${filePath}`);
  return true;
}

// ==============================
// 入力画像を保存（上限チェック付き）
// ==============================
export async function saveInputImage(
  imageData: string,
  category: InputCategory,
  isPremium: boolean = false
): Promise<SaveResult & { current: number; max: number }> {
  // --- 上限チェック ---
  const limitCheck = await checkStorageLimit(category, isPremium);
  if (!limitCheck.allowed) {
    throw new StorageLimitError(
      `${category} の保存上限（${limitCheck.max}枚）に達しています。不要な画像を削除するか、プレミアムプランにアップグレードしてください。`,
      limitCheck.current,
      limitCheck.max
    );
  }

  const dir = getStorageDir("input", category);
  await ensureDir(dir);

  const fileName = `${category}_${getTimestamp()}_${generateId()}.png`;
  const filePath = path.join(dir, fileName);

  const buffer = base64ToBuffer(imageData);
  await writeFile(filePath, buffer);

  const publicUrl = `/storage/inputs/${category}/${fileName}`;
  console.log(`[Storage] 入力画像保存: ${publicUrl} (${buffer.length} bytes)`);

  return {
    filePath,
    publicUrl,
    fileName,
    current: limitCheck.current + 1,
    max: limitCheck.max,
  };
}

// ==============================
// 出力画像を保存（上限チェックなし: 出力は制限しない）
// ==============================
export async function saveOutputImage(
  imageSource: string | Buffer,
  modelId: OutputModel
): Promise<SaveResult> {
  const dir = getStorageDir("output", modelId);
  await ensureDir(dir);

  const fileName = `output_${modelId}_${getTimestamp()}_${generateId()}.png`;
  const filePath = path.join(dir, fileName);

  let buffer: Buffer;

  if (Buffer.isBuffer(imageSource)) {
    buffer = imageSource;
  } else if (imageSource.startsWith("data:")) {
    buffer = base64ToBuffer(imageSource);
  } else if (imageSource.startsWith("http")) {
    const response = await fetch(imageSource);
    if (!response.ok) throw new Error(`画像DL失敗: ${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
  } else {
    throw new Error("不正な画像ソース形式");
  }

  await writeFile(filePath, buffer);

  const publicUrl = `/storage/outputs/${modelId}/${fileName}`;
  console.log(`[Storage] 出力画像保存: ${publicUrl} (${buffer.length} bytes)`);

  return { filePath, publicUrl, fileName };
}

// ==============================
// 保存上限エラー（専用エラークラス）
// ==============================
export class StorageLimitError extends Error {
  current: number;
  max: number;
  constructor(message: string, current: number, max: number) {
    super(message);
    this.name = "StorageLimitError";
    this.current = current;
    this.max = max;
  }
}

// ==============================
// 将来のクラウドストレージ対応インターフェース
// ==============================
export interface StorageProvider {
  saveInput(imageData: string, category: InputCategory, isPremium?: boolean): Promise<SaveResult>;
  saveOutput(imageSource: string | Buffer, modelId: string): Promise<SaveResult>;
  list(type: ImageType, subDir: string): Promise<SavedImageInfo[]>;
  delete(type: ImageType, subDir: string, fileName: string): Promise<boolean>;
  checkLimit(category: InputCategory, isPremium?: boolean): Promise<{ allowed: boolean; current: number; max: number }>;
}
