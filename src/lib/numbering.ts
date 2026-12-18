import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Concurrency-safe document numbering, e.g. PR-IT-2026-0001.
 * Uses a single UPDATE ... RETURNING inside a transaction so concurrent
 * requests never receive the same number, backed by NumberSequence.key unique constraint.
 */
export async function nextNumber(key: string, prefix: string, includeYear = true): Promise<string> {
  const year = new Date().getFullYear();
  const seqKey = includeYear ? `${key}-${year}` : key;

  const sequence = await prisma.$transaction(async (tx) => {
    const existing = await tx.numberSequence.findUnique({ where: { key: seqKey } });
    if (existing) {
      return tx.numberSequence.update({
        where: { key: seqKey },
        data: { lastValue: { increment: 1 } },
      });
    }
    return tx.numberSequence.create({
      data: { key: seqKey, prefix, year: includeYear ? year : null, lastValue: 1 },
    });
  });

  const padded = String(sequence.lastValue).padStart(4, "0");
  return includeYear ? `${prefix}-${year}-${padded}` : `${prefix}-${padded}`;
}

export const NUMBER_KEYS = {
  PURCHASE_REQUEST: { key: "PR", prefix: "PR-IT" },
  QUOTATION: { key: "QT", prefix: "QT-IT" },
  PURCHASE_ORDER: { key: "PO", prefix: "PO-IT" },
  GOODS_RECEIPT: { key: "GRN", prefix: "GRN-IT" },
  INVOICE: { key: "INV", prefix: "INV-IT" },
  ASSET: { key: "AST", prefix: "AST-IT" },
  AMC: { key: "AMC", prefix: "AMC-IT" },
  VENDOR: { key: "VEN", prefix: "VEN" },
  PAYMENT: { key: "PAY", prefix: "PAY-IT" },
  PROJECT: { key: "PRJ", prefix: "PRJ-IT" },
  CONTRACT: { key: "CON", prefix: "CON-IT" },
} as const;
