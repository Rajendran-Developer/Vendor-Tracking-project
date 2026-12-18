import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { hasPermission } from "@/lib/rbac/permissions";
import { getSession } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { formatINR } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { QuotationSelectAction } from "@/app/(app)/quotations/[id]/select-action";

export default async function CompareQuotationsPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("quotation.read");
  await requireModuleEnabled("purchaseRequests");
  const session = await getSession();
  const { id } = await params;

  const pr = await prisma.purchaseRequest.findUnique({
    where: { id },
    include: { quotations: { include: { vendor: true, items: true }, orderBy: { totalAmount: "asc" } } },
  });
  if (!pr) notFound();

  const quotations = pr.quotations;
  const canSelect = session && hasPermission(session.role, "quotation.select");
  const lowestTotal = Math.min(...quotations.map((q) => Number(q.totalAmount)));

  const rows: { label: string; render: (q: (typeof quotations)[number]) => React.ReactNode }[] = [
    { label: "Total Amount", render: (q) => (
      <span className={Number(q.totalAmount) === lowestTotal ? "font-semibold text-emerald-600" : ""}>
        {formatINR(Number(q.totalAmount))}
      </span>
    ) },
    { label: "Warranty", render: (q) => q.warrantyText ?? "--" },
    { label: "Delivery Time", render: (q) => (q.deliveryTimeDays ? `${q.deliveryTimeDays} days` : "--") },
    { label: "AMC Available", render: (q) => (q.amcAvailable ? "Yes" : "No") },
    { label: "Payment Terms", render: (q) => q.paymentTerms ?? "--" },
    { label: "Status", render: (q) => <StatusBadge status={q.status} /> },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Quotation Comparison</h1>
        <p className="text-sm text-muted-foreground">{pr.prNumber} — {pr.purpose}</p>
      </div>

      {quotations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No quotations to compare yet.</p>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="p-3 text-left font-medium text-muted-foreground">&nbsp;</th>
                  {quotations.map((q) => (
                    <th key={q.id} className="p-3 text-left font-medium">{q.vendor.companyName}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label} className="border-b last:border-0">
                    <td className="p-3 font-medium text-muted-foreground">{row.label}</td>
                    {quotations.map((q) => (
                      <td key={q.id} className="p-3">{row.render(q)}</td>
                    ))}
                  </tr>
                ))}
                {canSelect && (
                  <tr>
                    <td className="p-3" />
                    {quotations.map((q) => (
                      <td key={q.id} className="p-3">
                        {q.status !== "SELECTED" && q.status !== "REJECTED" && (
                          <QuotationSelectAction quotationId={q.id} />
                        )}
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Note: the lowest price is highlighted for reference only. Vendor selection should weigh warranty, delivery
        time, support quality and past performance — not price alone.
      </p>
    </div>
  );
}
