import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, toApiError } from "@/lib/rbac/guard";

export type SearchResult = { type: string; id: string; label: string; sub: string; href: string };

export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    if (!q || q.length < 2) return NextResponse.json({ results: [] });

    const like = { contains: q, mode: "insensitive" as const };

    const [vendors, invoices, purchaseOrders, purchaseRequests, quotations, assets, contracts, projects] = await Promise.all([
      prisma.vendor.findMany({
        where: { deletedAt: null, OR: [{ companyName: like }, { vendorCode: like }, { gstin: like }] },
        take: 5,
      }),
      prisma.invoice.findMany({
        where: { OR: [{ invoiceId: like }, { invoiceNumber: like }] },
        include: { vendor: true },
        take: 5,
      }),
      prisma.purchaseOrder.findMany({ where: { poNumber: like }, include: { vendor: true }, take: 5 }),
      prisma.purchaseRequest.findMany({ where: { prNumber: like }, take: 5 }),
      prisma.quotation.findMany({ where: { quotationNumber: like }, include: { vendor: true }, take: 5 }),
      prisma.asset.findMany({ where: { OR: [{ assetTag: like }, { serialNumber: like }] }, take: 5 }),
      prisma.contract.findMany({ where: { contractNumber: like }, include: { vendor: true }, take: 5 }),
      prisma.project.findMany({ where: { OR: [{ name: like }, { projectNumber: like }] }, take: 5 }),
    ]);

    const results: SearchResult[] = [
      ...vendors.map((v) => ({ type: "Vendor", id: v.id, label: v.companyName, sub: v.vendorCode, href: `/vendors/${v.id}` })),
      ...invoices.map((i) => ({ type: "Invoice", id: i.id, label: i.invoiceId, sub: i.vendor.companyName, href: `/invoices/${i.id}` })),
      ...purchaseOrders.map((p) => ({ type: "Purchase Order", id: p.id, label: p.poNumber, sub: p.vendor.companyName, href: `/purchase-orders/${p.id}` })),
      ...purchaseRequests.map((p) => ({ type: "Purchase Request", id: p.id, label: p.prNumber, sub: p.purpose, href: `/purchase-requests/${p.id}` })),
      ...quotations.map((q) => ({ type: "Quotation", id: q.id, label: q.quotationNumber, sub: q.vendor.companyName, href: `/quotations/${q.id}` })),
      ...assets.map((a) => ({ type: "Asset", id: a.id, label: a.assetTag, sub: a.serialNumber ?? a.assetType, href: `/assets/${a.id}` })),
      ...contracts.map((c) => ({ type: "Contract", id: c.id, label: c.contractNumber, sub: c.vendor.companyName, href: `/contracts/${c.id}` })),
      ...projects.map((p) => ({ type: "Project", id: p.id, label: p.name, sub: p.projectNumber, href: `/projects/${p.id}` })),
    ];

    return NextResponse.json({ results });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
