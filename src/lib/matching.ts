import "server-only";
import { prisma } from "@/lib/prisma";

export type MismatchReason = {
  itemName: string;
  field: "quantity" | "unitPrice" | "vendor" | "no_po_link";
  poValue?: string;
  invoiceValue?: string;
};

export type MatchResult = {
  status: "MATCHED" | "MISMATCH";
  reasons: MismatchReason[];
};

// A small tolerance absorbs rounding differences without treating them as mismatches.
const QTY_TOLERANCE = 0.01;
const PRICE_TOLERANCE = 0.5;

/**
 * Compares PO items + cumulative GRN received quantities against the
 * submitted invoice items. Quantity is checked against what was actually
 * received (not just ordered), since an invoice can legitimately bill for a
 * partial delivery.
 */
export async function runThreeWayMatch(invoiceId: string): Promise<MatchResult> {
  const invoice = await prisma.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    include: { items: { include: { purchaseOrderItem: true } }, purchaseOrder: { include: { items: true } } },
  });

  if (!invoice.purchaseOrderId || !invoice.purchaseOrder) {
    return { status: "MISMATCH", reasons: [{ itemName: "(entire invoice)", field: "no_po_link" }] };
  }

  const receivedByPoItem = new Map<string, number>();
  const receipts = await prisma.goodsReceiptItem.findMany({
    where: { goodsReceipt: { purchaseOrderId: invoice.purchaseOrderId } },
  });
  for (const r of receipts) {
    receivedByPoItem.set(r.purchaseOrderItemId, (receivedByPoItem.get(r.purchaseOrderItemId) ?? 0) + Number(r.receivedQuantity));
  }

  const reasons: MismatchReason[] = [];

  for (const invItem of invoice.items) {
    const poItem = invItem.purchaseOrderItem;
    if (!poItem) {
      reasons.push({ itemName: invItem.itemName, field: "no_po_link" });
      continue;
    }

    const receivedQty = receivedByPoItem.get(poItem.id) ?? 0;
    const invoiceQty = Number(invItem.quantity);
    if (Math.abs(invoiceQty - receivedQty) > QTY_TOLERANCE) {
      reasons.push({
        itemName: invItem.itemName,
        field: "quantity",
        poValue: `Received: ${receivedQty}`,
        invoiceValue: `Invoiced: ${invoiceQty}`,
      });
    }

    const poPrice = Number(poItem.unitPrice);
    const invPrice = Number(invItem.unitPrice);
    if (Math.abs(poPrice - invPrice) > PRICE_TOLERANCE) {
      reasons.push({
        itemName: invItem.itemName,
        field: "unitPrice",
        poValue: `PO: ₹${poPrice.toFixed(2)}`,
        invoiceValue: `Invoice: ₹${invPrice.toFixed(2)}`,
      });
    }
  }

  return { status: reasons.length === 0 ? "MATCHED" : "MISMATCH", reasons };
}
