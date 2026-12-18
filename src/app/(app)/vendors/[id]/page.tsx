import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Star, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function VendorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("vendor.read");
  const { id } = await params;

  const vendor = await prisma.vendor.findUnique({
    where: { id },
    include: {
      category: true,
      contacts: true,
      documents: { include: { document: true }, orderBy: { createdAt: "desc" } },
      bankAccounts: true,
      purchaseOrders: { orderBy: { createdAt: "desc" }, take: 20 },
      invoices: { orderBy: { createdAt: "desc" }, take: 20 },
      payments: { orderBy: { paymentDate: "desc" }, take: 20 },
      assets: { orderBy: { createdAt: "desc" }, take: 20 },
      contracts: { orderBy: { createdAt: "desc" }, take: 20 },
      amcContracts: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!vendor || vendor.deletedAt) notFound();

  const totalSpend = vendor.invoices
    .filter((i) => !["DRAFT", "CANCELLED", "REJECTED"].includes(i.status))
    .reduce((sum, i) => sum + Number(i.totalAmount), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{vendor.companyName}</h1>
            <StatusBadge status={vendor.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {vendor.vendorCode} · {vendor.category?.name ?? "Uncategorized"}
          </p>
        </div>
        <Button variant="outline" render={<Link href={`/vendors/${vendor.id}/edit`} />}>
          <Pencil className="mr-1.5 h-4 w-4" /> Edit
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Spend (Lifetime)</p>
            <p className="mt-1 text-lg font-semibold">{formatINR(totalSpend)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Rating</p>
            <p className="mt-1 flex items-center gap-1 text-lg font-semibold">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> {vendor.ratingAvg.toFixed(1)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Purchase Orders</p>
            <p className="mt-1 text-lg font-semibold">{vendor.purchaseOrders.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Payment Terms</p>
            <p className="mt-1 text-lg font-semibold">{vendor.paymentTerms ?? "--"}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="documents">Documents ({vendor.documents.length})</TabsTrigger>
          <TabsTrigger value="pos">Purchase Orders ({vendor.purchaseOrders.length})</TabsTrigger>
          <TabsTrigger value="invoices">Invoices ({vendor.invoices.length})</TabsTrigger>
          <TabsTrigger value="payments">Payments ({vendor.payments.length})</TabsTrigger>
          <TabsTrigger value="assets">Assets ({vendor.assets.length})</TabsTrigger>
          <TabsTrigger value="contracts">Contracts ({vendor.contracts.length + vendor.amcContracts.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardContent className="grid grid-cols-1 gap-x-8 gap-y-3 p-5 text-sm sm:grid-cols-2">
              <InfoRow label="Legal Name" value={vendor.legalName} />
              <InfoRow label="Vendor Type" value={vendor.vendorType.replace(/_/g, " ")} />
              <InfoRow label="GSTIN" value={vendor.gstin} mono />
              <InfoRow label="PAN" value={vendor.pan} mono />
              <InfoRow label="MSME Status" value={vendor.msmeStatus.replace(/_/g, " ")} />
              <InfoRow label="Email" value={vendor.email} />
              <InfoRow label="Phone" value={vendor.phone} />
              <InfoRow label="Address" value={[vendor.addressLine1, vendor.city, vendor.state, vendor.country].filter(Boolean).join(", ")} />
              <InfoRow label="Currency" value={vendor.currency} />
              <InfoRow label="Notes" value={vendor.notes} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contacts" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendor.contacts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No contacts added.</TableCell>
                    </TableRow>
                  ) : (
                    vendor.contacts.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell>{c.name} {c.isPrimary && <StatusBadge status="ACTIVE" label="Primary" />}</TableCell>
                        <TableCell>{c.designation ?? "--"}</TableCell>
                        <TableCell>{c.email ?? "--"}</TableCell>
                        <TableCell>{c.phone ?? "--"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendor.documents.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No documents uploaded.</TableCell>
                    </TableRow>
                  ) : (
                    vendor.documents.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell>{d.docType.replace(/_/g, " ")}</TableCell>
                        <TableCell>{d.document.fileName}</TableCell>
                        <TableCell>{formatDate(d.expiryDate)}</TableCell>
                        <TableCell><StatusBadge status={d.status} /></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pos" className="mt-4">
          <SimplePoTable purchaseOrders={vendor.purchaseOrders} />
        </TabsContent>

        <TabsContent value="invoices" className="mt-4">
          <SimpleInvoiceTable invoices={vendor.invoices} />
        </TabsContent>

        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Payment No.</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendor.payments.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No payments recorded.</TableCell></TableRow>
                  ) : (
                    vendor.payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>{p.paymentNumber}</TableCell>
                        <TableCell>{formatDate(p.paymentDate)}</TableCell>
                        <TableCell>{p.method.replace(/_/g, " ")}</TableCell>
                        <TableCell className="font-mono text-xs">{p.referenceNo ?? "--"}</TableCell>
                        <TableCell className="text-right">{formatINR(Number(p.amount))}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assets" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset Tag</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Serial No.</TableHead>
                    <TableHead>Warranty End</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendor.assets.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No assets linked.</TableCell></TableRow>
                  ) : (
                    vendor.assets.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell><Link href={`/assets/${a.id}`} className="hover:underline">{a.assetTag}</Link></TableCell>
                        <TableCell>{a.assetType}</TableCell>
                        <TableCell className="font-mono text-xs">{a.serialNumber ?? "--"}</TableCell>
                        <TableCell>{formatDate(a.warrantyEnd)}</TableCell>
                        <TableCell><StatusBadge status={a.status} /></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contracts" className="mt-4 space-y-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contract No.</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...vendor.contracts, ...vendor.amcContracts].length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No contracts.</TableCell></TableRow>
                  ) : (
                    <>
                      {vendor.contracts.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>{c.contractNumber}</TableCell>
                          <TableCell>{c.contractType.replace(/_/g, " ")}</TableCell>
                          <TableCell>{formatDate(c.endDate)}</TableCell>
                          <TableCell><StatusBadge status={c.status} /></TableCell>
                        </TableRow>
                      ))}
                      {vendor.amcContracts.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell>{a.amcNumber}</TableCell>
                          <TableCell>AMC</TableCell>
                          <TableCell>{formatDate(a.endDate)}</TableCell>
                          <TableCell><StatusBadge status={a.status} /></TableCell>
                        </TableRow>
                      ))}
                    </>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InfoRow({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b py-1.5 last:border-0 sm:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={mono ? "font-mono" : ""}>{value || "--"}</span>
    </div>
  );
}

function SimplePoTable({ purchaseOrders }: { purchaseOrders: { id: string; poNumber: string; poDate: Date; totalAmount: unknown; status: string }[] }) {
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>PO No.</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchaseOrders.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No purchase orders.</TableCell></TableRow>
            ) : (
              purchaseOrders.map((po) => (
                <TableRow key={po.id}>
                  <TableCell><Link href={`/purchase-orders/${po.id}`} className="hover:underline">{po.poNumber}</Link></TableCell>
                  <TableCell>{formatDate(po.poDate)}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(po.totalAmount))}</TableCell>
                  <TableCell><StatusBadge status={po.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function SimpleInvoiceTable({ invoices }: { invoices: { id: string; invoiceId: string; invoiceDate: Date; totalAmount: unknown; status: string }[] }) {
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No invoices.</TableCell></TableRow>
            ) : (
              invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell><Link href={`/invoices/${inv.id}`} className="hover:underline">{inv.invoiceId}</Link></TableCell>
                  <TableCell>{formatDate(inv.invoiceDate)}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(inv.totalAmount))}</TableCell>
                  <TableCell><StatusBadge status={inv.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
