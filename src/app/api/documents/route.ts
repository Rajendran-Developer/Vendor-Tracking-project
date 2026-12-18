import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, toApiError } from "@/lib/rbac/guard";
import { validateUpload, buildStorageKey, uploadDocument } from "@/lib/storage";
import { writeAuditLog } from "@/lib/audit";

const entityTypeSchema = z.enum([
  "VENDOR", "PURCHASE_REQUEST", "QUOTATION", "PURCHASE_ORDER", "GOODS_RECEIPT",
  "INVOICE", "ASSET", "AMC_CONTRACT", "CONTRACT", "PAYMENT",
]);

// Maps each generic document entity type to the Prisma relation field on
// the Document model used to link it back to the owning record.
const ENTITY_FK_FIELD: Record<string, string> = {
  VENDOR: "vendorIdRef",
  PURCHASE_REQUEST: "purchaseRequestIdRef",
  QUOTATION: "quotationIdRef",
  PURCHASE_ORDER: "purchaseOrderIdRef",
  GOODS_RECEIPT: "goodsReceiptIdRef",
  INVOICE: "invoiceIdRef",
  ASSET: "assetIdRef",
  AMC_CONTRACT: "amcContractIdRef",
  CONTRACT: "contractIdRef",
};

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    const form = await request.formData();
    const file = form.get("file");
    const entityType = entityTypeSchema.parse(form.get("entityType"));
    const entityId = String(form.get("entityId") ?? "");
    if (!(file instanceof File) || !entityId) {
      return NextResponse.json({ error: "A file and entity reference are required." }, { status: 400 });
    }

    try {
      validateUpload(file.name, file.type, file.size);
    } catch (validationErr) {
      const message = validationErr instanceof Error ? validationErr.message : "This file cannot be uploaded.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const storageKey = buildStorageKey(entityType, entityId, file.name);
    await uploadDocument(storageKey, buffer, file.type);

    const fkField = ENTITY_FK_FIELD[entityType];
    const document = await prisma.document.create({
      data: {
        entityType,
        entityId,
        fileName: file.name,
        storageKey,
        mimeType: file.type,
        sizeBytes: file.size,
        uploadedById: session.userId,
        ...(fkField ? { [fkField]: entityId } : {}),
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "DOCUMENT_UPLOADED",
      entityType,
      entityId,
      newValue: { documentId: document.id, fileName: document.fileName },
      request,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
