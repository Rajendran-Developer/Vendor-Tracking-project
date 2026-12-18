import { NextResponse } from "next/server";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { getOcrProvider } from "@/lib/ocr/tesseract-provider";
import { rateLimit } from "@/lib/rate-limit";

const MAX_OCR_BYTES = 10 * 1024 * 1024; // 10MB — OCR images are usually much smaller than the general upload cap

export async function POST(request: Request) {
  try {
    const session = await requirePermission("invoice.create");

    // OCR is CPU-intensive; throttle per user to keep the single Node process responsive.
    const { allowed } = rateLimit(`ocr:${session.userId}`, 10, 60 * 1000);
    if (!allowed) {
      return NextResponse.json({ error: "Too many OCR requests. Please wait a moment and try again." }, { status: 429 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    if (file.size > MAX_OCR_BYTES) {
      return NextResponse.json({ error: "Image exceeds the 10MB OCR upload limit." }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "OCR currently supports JPG/PNG images captured from a camera or gallery. For PDF invoices, use manual entry or Excel import." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const provider = getOcrProvider();
    const extracted = await provider.extractFromImage(buffer, file.type);

    return NextResponse.json({ extracted, providerName: provider.name });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export const maxDuration = 60;
