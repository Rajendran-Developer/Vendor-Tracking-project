import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";

// Two interchangeable backends: "s3" (MinIO/AWS, the default — see
// docker-compose.yml) or "local" (plain filesystem, for running without
// Docker/MinIO at all — see STORAGE_PROVIDER in .env).
const PROVIDER = process.env.STORAGE_PROVIDER === "local" ? "local" : "s3";
const LOCAL_STORAGE_DIR = path.resolve(process.env.LOCAL_STORAGE_DIR ?? "./data/documents");

const s3 =
  PROVIDER === "s3"
    ? new S3Client({
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION ?? "us-east-1",
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY ?? "",
          secretAccessKey: process.env.S3_SECRET_KEY ?? "",
        },
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
      })
    : null;

const BUCKET = process.env.S3_BUCKET ?? "vendortrack-documents";

// Executables and scripts are never allowed regardless of caller-supplied allow-list.
const BLOCKED_EXTENSIONS = [".exe", ".sh", ".bat", ".cmd", ".ps1", ".msi", ".dll", ".com", ".jar", ".app"];
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.ms-excel",
]);

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB

export function validateUpload(fileName: string, mimeType: string, sizeBytes: number) {
  const lower = fileName.toLowerCase();
  if (BLOCKED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    throw new Error("This file type is not allowed for security reasons.");
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new Error("Unsupported file type. Allowed: PDF, JPG, PNG, DOCX, XLSX.");
  }
  if (sizeBytes > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 25MB upload limit.");
  }
}

export function buildStorageKey(entityType: string, entityId: string, fileName: string) {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${entityType.toLowerCase()}/${entityId}/${randomUUID()}-${safeName}`;
}

// A key like "invoice/abc123/uuid-file.pdf" is caller-controlled only in the
// entityType/entityId segments (both already validated enum/cuid values
// upstream); resolving ".." out of LOCAL_STORAGE_DIR is not reachable through
// buildStorageKey, but we still normalize+contain defensively.
function localFilePath(key: string): string {
  const resolved = path.resolve(LOCAL_STORAGE_DIR, key);
  if (!resolved.startsWith(LOCAL_STORAGE_DIR + path.sep)) {
    throw new Error("Invalid storage key.");
  }
  return resolved;
}

export async function uploadDocument(key: string, body: Buffer, mimeType: string) {
  if (PROVIDER === "local") {
    const filePath = localFilePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, body);
    return;
  }
  await s3!.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: mimeType }));
}

/** S3 only — local storage is served directly by the download route instead. */
export async function getDocumentDownloadUrl(key: string, expiresInSeconds = 300) {
  if (PROVIDER === "local") {
    throw new Error("getDocumentDownloadUrl is not used in local storage mode; read the file directly instead.");
  }
  return getSignedUrl(s3!, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: expiresInSeconds });
}

export async function readLocalDocument(key: string): Promise<Buffer> {
  return fs.readFile(localFilePath(key));
}

export async function deleteDocument(key: string) {
  if (PROVIDER === "local") {
    await fs.unlink(localFilePath(key)).catch(() => {});
    return;
  }
  await s3!.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export const storageProvider = PROVIDER;
