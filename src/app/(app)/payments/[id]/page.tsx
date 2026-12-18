import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("payment.read");
  const { id } = await params;

  const payment = await prisma.payment.findUnique({
    where: { id },
    include: { vendor: true, allocations: { include: { invoice: true } } },
  });
  if (!payment) notFound();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{payment.paymentNumber}</h1>
        <p className="text-sm text-muted-foreground">{payment.vendor.companyName} · {formatDate(payment.paymentDate)}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <InfoCard label="Amount" value={formatINR(Number(payment.amount))} />
        <InfoCard label="Method" value={payment.method.replace(/_/g, " ")} />
        <InfoCard label="Bank" value={payment.bankName ?? "--"} />
        <InfoCard label="Reference" value={payment.referenceNo ?? "--"} />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Vendor Ref</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Allocated Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payment.allocations.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><Link href={`/invoices/${a.invoiceId}`} className="hover:underline">{a.invoice.invoiceId}</Link></TableCell>
                  <TableCell>{a.invoice.invoiceNumber}</TableCell>
                  <TableCell><StatusBadge status={a.invoice.status} /></TableCell>
                  <TableCell className="text-right">{formatINR(Number(a.amount))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {payment.notes && (
        <Card>
          <CardContent className="p-4 text-sm">
            <p className="font-medium">Notes</p>
            <p className="mt-1 text-muted-foreground">{payment.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}
