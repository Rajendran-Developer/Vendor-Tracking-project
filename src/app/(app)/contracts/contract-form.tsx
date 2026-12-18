"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { contractSchema, type ContractFormValues } from "@/lib/validation/contract";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

type Vendor = { id: string; companyName: string };

const CONTRACT_TYPES = ["VENDOR_AGREEMENT", "SOFTWARE_LICENSE", "INTERNET", "SUPPORT", "AMC", "SUBSCRIPTION", "OTHER"];
const FREQUENCIES = ["MONTHLY", "QUARTERLY", "YEARLY", "ONE_TIME"];

export function ContractForm({ vendors }: { vendors: Vendor[] }) {
  const router = useRouter();
  const form = useForm<ContractFormValues>({
    resolver: zodResolver(contractSchema),
    defaultValues: { vendorId: "", contractType: "VENDOR_AGREEMENT", title: "", autoRenew: false },
  });

  async function onSubmit(values: ContractFormValues) {
    const parsed = contractSchema.parse(values);
    const res = await fetch("/api/contracts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Unable to save contract.");
      return;
    }
    toast.success("Contract created.");
    router.push(`/contracts/${data.contract.id}`);
    router.refresh();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <FormField control={form.control} name="title" render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Title *</FormLabel>
                <FormControl><Input {...field} placeholder="e.g. Annual Internet Leased Line" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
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
            <FormField control={form.control} name="contractType" render={({ field }) => (
              <FormItem>
                <FormLabel>Contract Type</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    {CONTRACT_TYPES.map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="subCategory" render={({ field }) => (
              <FormItem>
                <FormLabel>Sub Category</FormLabel>
                <FormControl><Input {...field} value={field.value ?? ""} placeholder="e.g. Leased Line, Telephony" /></FormControl>
              </FormItem>
            )} />
            <FormField control={form.control} name="paymentFrequency" render={({ field }) => (
              <FormItem>
                <FormLabel>Billing Frequency</FormLabel>
                <Select value={field.value ?? ""} onValueChange={(v) => field.onChange(v || undefined)}>
                  <FormControl><SelectTrigger className="w-full"><SelectValue placeholder="Select frequency" /></SelectTrigger></FormControl>
                  <SelectContent>
                    {FREQUENCIES.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="cost" render={({ field }) => (
              <FormItem>
                <FormLabel>Cost (₹)</FormLabel>
                <FormControl>
                  <Input type="number" min={0} step="0.01" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))} />
                </FormControl>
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
            <FormField control={form.control} name="autoRenew" render={({ field }) => (
              <FormItem className="flex flex-row items-center gap-2 self-end pb-1.5">
                <FormControl><Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} /></FormControl>
                <FormLabel className="!mt-0">Auto-renews</FormLabel>
              </FormItem>
            )} />
          </CardContent>
        </Card>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Saving..." : "Create Contract"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
