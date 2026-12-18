"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { quotationSchema, type QuotationFormValues } from "@/lib/validation/quotation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { formatINR } from "@/lib/format";
import { Plus, Trash2 } from "lucide-react";

type Vendor = { id: string; companyName: string };
type PrItem = { id: string; itemName: string; quantity: unknown };

export function QuotationForm({
  purchaseRequestId,
  vendors,
  prItems,
}: {
  purchaseRequestId?: string;
  vendors: Vendor[];
  prItems: PrItem[];
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const form = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationSchema),
    defaultValues: {
      purchaseRequestId: purchaseRequestId ?? null,
      vendorId: "",
      quotationDate: new Date(),
      amcAvailable: false,
      shippingCharge: 0,
      items: prItems.length
        ? prItems.map((it) => ({ itemName: it.itemName, quantity: Number(it.quantity), unitPrice: 0, discount: 0, taxPercent: 18 }))
        : [{ itemName: "", quantity: 1, unitPrice: 0, discount: 0, taxPercent: 18 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const items = form.watch("items");
  const shippingCharge = form.watch("shippingCharge") ?? 0;
  const grandTotal = items.reduce((sum, it) => {
    const base = (it.quantity || 0) * (it.unitPrice || 0) - (it.discount || 0);
    return sum + base + base * ((it.taxPercent || 0) / 100);
  }, 0) + Number(shippingCharge || 0);

  async function onSubmit(values: QuotationFormValues) {
    const parsed = quotationSchema.parse(values);
    const res = await fetch("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Unable to save quotation.");
      return;
    }

    if (file) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("entityType", "QUOTATION");
      formData.append("entityId", data.quotation.id);
      const uploadRes = await fetch("/api/documents", { method: "POST", body: formData });
      if (!uploadRes.ok) {
        const uploadErr = await uploadRes.json().catch(() => ({}));
        toast.error(uploadErr.error ?? "Quotation saved, but the file upload failed. You can attach it from the quotation page.");
      }
    }

    toast.success("Quotation added.");
    router.push(purchaseRequestId ? `/purchase-requests/${purchaseRequestId}` : `/quotations/${data.quotation.id}`);
    router.refresh();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="vendorId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vendor *</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full"><SelectValue placeholder="Select vendor" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {vendors.map((v) => (
                        <SelectItem key={v.id} value={v.id}>{v.companyName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="quotationDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Quotation Date *</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                      value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="deliveryTimeDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Delivery Time (days)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="warrantyText"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Warranty</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ""} placeholder="e.g. 3 years onsite" /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="paymentTerms"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Terms</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ""} placeholder="e.g. Net 30" /></FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="shippingCharge"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Shipping Charge (₹)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="amcAvailable"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 self-end pb-1.5">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} />
                  </FormControl>
                  <FormLabel className="!mt-0">AMC available</FormLabel>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Items</h3>
              <Button type="button" variant="outline" size="sm" onClick={() => append({ itemName: "", quantity: 1, unitPrice: 0, discount: 0, taxPercent: 18 })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Add Item
              </Button>
            </div>
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-2 gap-2 rounded-md border p-3 sm:grid-cols-12">
                  <FormField control={form.control} name={`items.${index}.itemName`} render={({ field }) => (
                    <FormItem className="col-span-2 sm:col-span-4"><FormControl><Input {...field} placeholder="Item" /></FormControl><FormMessage /></FormItem>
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
                  <FormField control={form.control} name={`items.${index}.discount`} render={({ field }) => (
                    <FormItem className="sm:col-span-1"><FormControl>
                      <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} placeholder="Disc." />
                    </FormControl></FormItem>
                  )} />
                  <FormField control={form.control} name={`items.${index}.taxPercent`} render={({ field }) => (
                    <FormItem className="sm:col-span-1"><FormControl>
                      <Input type="number" min={0} max={100} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} placeholder="Tax %" />
                    </FormControl></FormItem>
                  )} />
                  <div className="col-span-2 flex items-center justify-end sm:col-span-2">
                    <Button type="button" variant="ghost" size="icon" disabled={fields.length === 1} onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end border-t pt-3 text-sm font-medium">
              Grand Total: {formatINR(grandTotal)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <label className="text-sm font-medium">Quotation Document (optional)</label>
            <p className="mb-2 text-sm text-muted-foreground">Attach the PDF or photo of the vendor&apos;s quotation.</p>
            <input
              type="file"
              accept="application/pdf,image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-muted"
            />
            {file && <p className="mt-2 text-xs text-muted-foreground">Selected: {file.name}</p>}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving..." : "Save Quotation"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
