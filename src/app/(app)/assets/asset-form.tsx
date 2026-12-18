"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { assetSchema, type AssetFormValues } from "@/lib/validation/asset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

type Option = { id: string; name?: string; companyName?: string };

export function AssetForm({ vendors, departments }: { vendors: Option[]; departments: Option[] }) {
  const router = useRouter();
  const form = useForm<AssetFormValues>({
    resolver: zodResolver(assetSchema),
    defaultValues: { assetType: "", status: "IN_STOCK" },
  });

  async function onSubmit(values: AssetFormValues) {
    const parsed = assetSchema.parse(values);
    const res = await fetch("/api/assets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Unable to save asset.");
      return;
    }
    toast.success("Asset registered.");
    router.push(`/assets/${data.asset.id}`);
    router.refresh();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <FormField control={form.control} name="assetType" render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Asset Type *</FormLabel>
                <FormControl><Input {...field} placeholder="e.g. Laptop, Server, Switch" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="brand" render={({ field }) => (
              <FormItem><FormLabel>Brand</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="model" render={({ field }) => (
              <FormItem><FormLabel>Model</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="serialNumber" render={({ field }) => (
              <FormItem><FormLabel>Serial Number</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="location" render={({ field }) => (
              <FormItem><FormLabel>Location</FormLabel><FormControl><Input {...field} value={field.value ?? ""} placeholder="e.g. Server Room" /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="vendorId" render={({ field }) => (
              <FormItem>
                <FormLabel>Vendor</FormLabel>
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Optional" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {vendors.map((v) => <SelectItem key={v.id} value={v.id}>{v.companyName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="departmentId" render={({ field }) => (
              <FormItem>
                <FormLabel>Department</FormLabel>
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Optional" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="purchaseCost" render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase Cost (₹)</FormLabel>
                <FormControl>
                  <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))} />
                </FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="purchaseDate" render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase Date</FormLabel>
                <FormControl>
                  <Input type="date" onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""} />
                </FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="warrantyStart" render={({ field }) => (
              <FormItem>
                <FormLabel>Warranty Start</FormLabel>
                <FormControl>
                  <Input type="date" onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""} />
                </FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="warrantyEnd" render={({ field }) => (
              <FormItem>
                <FormLabel>Warranty End</FormLabel>
                <FormControl>
                  <Input type="date" onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""} />
                </FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="warrantyProvider" render={({ field }) => (
              <FormItem><FormLabel>Warranty Provider</FormLabel><FormControl><Input {...field} value={field.value ?? ""} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="status" render={({ field }) => (
              <FormItem>
                <FormLabel>Status</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    {["IN_STOCK", "ASSIGNED", "IN_REPAIR", "UNDER_AMC", "DISPOSED", "LOST", "RETIRED"].map((s) => (
                      <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
          </CardContent>
        </Card>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving..." : "Register Asset"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
