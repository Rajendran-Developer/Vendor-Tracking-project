"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { amcContractSchema, type AmcContractFormValues } from "@/lib/validation/contract";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

type Vendor = { id: string; companyName: string };
type Asset = { id: string; assetTag: string };

export function AmcForm({ vendors, assets }: { vendors: Vendor[]; assets: Asset[] }) {
  const router = useRouter();
  const form = useForm<AmcContractFormValues>({
    resolver: zodResolver(amcContractSchema),
    defaultValues: { vendorId: "", annualValue: 0 },
  });

  async function onSubmit(values: AmcContractFormValues) {
    const parsed = amcContractSchema.parse(values);
    const res = await fetch("/api/amc-contracts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Unable to save AMC.");
      return;
    }
    toast.success("AMC created.");
    router.push(`/contracts/amc/${data.amc.id}`);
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
            <FormField control={form.control} name="assetId" render={({ field }) => (
              <FormItem>
                <FormLabel>Asset (optional)</FormLabel>
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || null)}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Select asset" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {assets.map((a) => <SelectItem key={a.id} value={a.id}>{a.assetTag}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="serviceDescription" render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Service Description</FormLabel>
                <FormControl><Input {...field} value={field.value ?? ""} placeholder="e.g. Annual maintenance for network switches" /></FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="annualValue" render={({ field }) => (
              <FormItem>
                <FormLabel>Annual Value (₹) *</FormLabel>
                <FormControl>
                  <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="sla" render={({ field }) => (
              <FormItem>
                <FormLabel>SLA</FormLabel>
                <FormControl><Input {...field} value={field.value ?? ""} placeholder="e.g. Next business day onsite" /></FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="startDate" render={({ field }) => (
              <FormItem>
                <FormLabel>Start Date *</FormLabel>
                <FormControl>
                  <Input type="date" onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="endDate" render={({ field }) => (
              <FormItem>
                <FormLabel>End Date *</FormLabel>
                <FormControl>
                  <Input type="date" onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                    value={field.value ? new Date(field.value as string | number | Date).toISOString().slice(0, 10) : ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="contactPerson" render={({ field }) => (
              <FormItem>
                <FormLabel>Contact Person</FormLabel>
                <FormControl><Input {...field} value={field.value ?? ""} /></FormControl>
              </FormItem>
            )} />
          </CardContent>
        </Card>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving..." : "Create AMC"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
