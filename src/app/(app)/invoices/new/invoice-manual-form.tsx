"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { invoiceSchema, type InvoiceFormValues } from "@/lib/validation/invoice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { formatINR } from "@/lib/format";
import { Plus, Trash2 } from "lucide-react";
import type { ExtractedInvoiceData } from "@/lib/ocr/types";

type Vendor = { id: string; companyName: string };
type PoItem = { id: string; itemName: string; unitPrice: unknown; taxPercent: unknown };
type PurchaseOrder = { id: string; poNumber: string; vendorId: string; items: PoItem[] };

export function InvoiceManualForm({
  vendors,
  purchaseOrders,
  defaultPoId,
  prefill,
}: {
  vendors: Vendor[];
  purchaseOrders: PurchaseOrder[];
  defaultPoId?: string;
  prefill?: ExtractedInvoiceData;
}) {
  const router = useRouter();
  const defaultPo = purchaseOrders.find((p) => p.id === defaultPoId);

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      invoiceNumber: prefill?.invoiceNumber ?? "",
      vendorId: defaultPo?.vendorId ?? "",
      purchaseOrderId: defaultPoId ?? "",
      invoiceDate: prefill?.invoiceDate ? new Date(prefill.invoiceDate) : new Date(),
      currency: "INR",
      cgst: 0,
      sgst: 0,
      igst: 0,
      otherTax: 0,
      discount: 0,
      items: defaultPo?.items.length
        ? defaultPo.items.map((it) => ({
            purchaseOrderItemId: it.id,
            itemName: it.itemName,
            quantity: 1,
            unitPrice: Number(it.unitPrice),
            taxPercent: Number(it.taxPercent),
          }))
        : [{ itemName: "", quantity: 1, unitPrice: 0, taxPercent: 18 }],
    },
  });

  useEffect(() => {
    if (!prefill) return;
    if (prefill.invoiceNumber) form.setValue("invoiceNumber", prefill.invoiceNumber);
    if (prefill.invoiceDate) {
      const d = new Date(prefill.invoiceDate);
      if (!isNaN(d.getTime())) form.setValue("invoiceDate", d);
    }
    if (prefill.totalAmount) {
      form.setValue("items", [{ itemName: "Extracted from scanned invoice — verify item details", quantity: 1, unitPrice: prefill.totalAmount, taxPercent: 0 }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const { fields, append, remove, replace } = useFieldArray({ control: form.control, name: "items" });
  const vendorId = form.watch("vendorId");
  const items = form.watch("items");
  const [cgst, sgst, igst, otherTax, discount] = form.watch(["cgst", "sgst", "igst", "otherTax", "discount"]);

  const vendorPos = useMemo(() => purchaseOrders.filter((p) => p.vendorId === vendorId), [purchaseOrders, vendorId]);

  function applyPoItems(poId: string) {
    const po = purchaseOrders.find((p) => p.id === poId);
    if (!po) return;
    replace(
      po.items.map((it) => ({
        purchaseOrderItemId: it.id,
        itemName: it.itemName,
        quantity: 1,
        unitPrice: Number(it.unitPrice),
        taxPercent: Number(it.taxPercent),
      }))
    );
  }

  const itemsTotal = items.reduce((sum, it) => sum + (it.quantity || 0) * (it.unitPrice || 0) * (1 + (it.taxPercent || 0) / 100), 0);
  const grandTotal = itemsTotal - Number(discount || 0) + Number(cgst || 0) + Number(sgst || 0) + Number(igst || 0) + Number(otherTax || 0);

  async function onSubmit(values: InvoiceFormValues) {
    const parsed = invoiceSchema.parse(values);
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Unable to save invoice.");
      return;
    }
    toast.success("Invoice recorded.");
    router.push(`/invoices/${data.invoice.id}`);
    router.refresh();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <FormField control={form.control} name="vendorId" render={({ field }) => (
              <FormItem>
                <FormLabel>Vendor *</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Select vendor" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {vendors.map((v) => <SelectItem key={v.id} value={v.id}>{v.companyName}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="purchaseOrderId" render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase Order</FormLabel>
                <Select
                  value={field.value ?? ""}
                  onValueChange={(v) => { field.onChange(v ?? ""); if (v) applyPoItems(v); }}
                >
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Optional — link to a PO" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {vendorPos.map((p) => <SelectItem key={p.id} value={p.id}>{p.poNumber}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="invoiceNumber" render={({ field }) => (
              <FormItem>
                <FormLabel>Vendor Invoice Number *</FormLabel>
                <FormControl><Input {...field} placeholder="e.g. CIS-2026-001" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="invoiceDate" render={({ field }) => (
              <FormItem>
                <FormLabel>Invoice Date *</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="dueDate" render={({ field }) => (
              <FormItem>
                <FormLabel>Due Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""}
                  />
                </FormControl>
              </FormItem>
            )} />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Line Items</h3>
              <Button type="button" variant="outline" size="sm" onClick={() => append({ itemName: "", quantity: 1, unitPrice: 0, taxPercent: 18 })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Item
              </Button>
            </div>
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-2 gap-2 rounded-md border p-3 sm:grid-cols-12">
                  <FormField control={form.control} name={`items.${index}.itemName`} render={({ field }) => (
                    <FormItem className="col-span-2 sm:col-span-5"><FormControl><Input {...field} placeholder="Item" /></FormControl><FormMessage /></FormItem>
                  )} />
                  <FormField control={form.control} name={`items.${index}.quantity`} render={({ field }) => (
                    <FormItem className="sm:col-span-2"><FormControl>
                      <Input type="number" min={0} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} placeholder="Qty" />
                    </FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`items.${index}.unitPrice`} render={({ field }) => (
                    <FormItem className="sm:col-span-2"><FormControl>
                      <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} placeholder="Unit price" />
                    </FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`items.${index}.taxPercent`} render={({ field }) => (
                    <FormItem className="sm:col-span-2"><FormControl>
                      <Input type="number" min={0} max={100} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} placeholder="Tax %" />
                    </FormControl></FormItem>
                  )} />
                  <div className="col-span-2 flex items-center justify-end sm:col-span-1">
                    <Button type="button" variant="ghost" size="icon" disabled={fields.length === 1} onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
            <FormField control={form.control} name="cgst" render={({ field }) => (
              <FormItem><FormLabel>CGST (₹)</FormLabel><FormControl>
                <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} />
              </FormControl></FormItem>
            )} />
            <FormField control={form.control} name="sgst" render={({ field }) => (
              <FormItem><FormLabel>SGST (₹)</FormLabel><FormControl>
                <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} />
              </FormControl></FormItem>
            )} />
            <FormField control={form.control} name="igst" render={({ field }) => (
              <FormItem><FormLabel>IGST (₹)</FormLabel><FormControl>
                <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} />
              </FormControl></FormItem>
            )} />
            <FormField control={form.control} name="discount" render={({ field }) => (
              <FormItem><FormLabel>Discount (₹)</FormLabel><FormControl>
                <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} />
              </FormControl></FormItem>
            )} />
            <div className="col-span-2 flex items-end justify-end border-t pt-3 text-sm font-semibold sm:col-span-4">
              Grand Total: {formatINR(grandTotal)}
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving..." : "Save Invoice"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
