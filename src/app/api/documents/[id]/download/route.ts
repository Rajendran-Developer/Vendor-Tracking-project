import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, toApiError } from "@/lib/rbac/guard";
import { getDocumentDownloadUrl, readLocalDocument, storageProvider } from "@/lib/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await params;
    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404 });

    if (storageProvider === "local") {
      const buffer = await readLocalDocument(document.storageKey);
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type": document.mimeType,
          "Content-Disposition": `inline; filename="${document.fileName.replace(/"/g, "")}"`,
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    const url = await getDocumentDownloadUrl(document.storageKey);
    return NextResponse.redirect(url);
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
