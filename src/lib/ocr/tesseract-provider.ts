import "server-only";
import { execFile } from "node:child_process";
import { writeFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import type { OcrProvider, ExtractedInvoiceData } from "./types";
import { parseInvoiceText } from "./parse-invoice-text";

const execFileAsync = promisify(execFile);

/**
 * Shells out to the system `tesseract` CLI (Tesseract 5, installed via
 * `apk add tesseract-ocr tesseract-ocr-data-eng` in the Docker image — see
 * Dockerfile). This is deliberately simpler than the tesseract.js/WASM
 * binding: it needs no bundler-visible worker scripts or WASM core files,
 * runs fully offline, and matches how OCR is normally deployed in a
 * self-hosted Linux container regardless of the host OS.
 */
class TesseractCliOcrProvider implements OcrProvider {
  name = "tesseract-cli";

  async extractFromImage(buffer: Buffer, mimeType: string): Promise<ExtractedInvoiceData> {
    if (!mimeType.startsWith("image/")) {
      throw new Error("OCR currently supports JPG/PNG images. For PDF invoices, use manual entry or Excel import.");
    }

    const ext = mimeType === "image/png" ? "png" : "jpg";
    const tmpPath = path.join(tmpdir(), `ocr-${randomUUID()}.${ext}`);
    await writeFile(tmpPath, buffer);

    try {
      const { stdout } = await execFileAsync("tesseract", [tmpPath, "stdout", "-l", "eng"], {
        maxBuffer: 10 * 1024 * 1024,
        timeout: 30_000,
      });
      const parsed = parseInvoiceText(stdout);
      return { ...parsed, rawText: stdout };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`OCR extraction failed: ${message}`);
    } finally {
      await unlink(tmpPath).catch(() => {});
    }
  }
}

let cachedProvider: OcrProvider | null = null;

export function getOcrProvider(): OcrProvider {
  if (!cachedProvider) cachedProvider = new TesseractCliOcrProvider();
  return cachedProvider;
}
