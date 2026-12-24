import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { InvoicePdfGenerator } from "@/components/invoice-pdf-generator";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText } from "lucide-react";

function InvoiceStudioPage() {
  const { plannerId } = Route.useParams();
  const { invoiceId } = Route.useSearch();
  const navigate = useNavigate();
  const currency = usePlannerCurrency(plannerId);

  const { data: invoice, isLoading: isInvoiceLoading } = useQuery({
    queryKey: ["invoice_studio_item", plannerId, invoiceId],
    queryFn: async () => {
      if (!invoiceId) {
        const { data } = await supabase
          .from("invoices")
          .select("*")
          .eq("planner_id", plannerId)
          .order("issue_date", { ascending: false })
          .limit(1)
          .maybeSingle();
        return data;
      }
      const { data } = await supabase
        .from("invoices")
        .select("*")
        .eq("planner_id", plannerId)
        .eq("id", invoiceId)
        .maybeSingle();
      return data;
    },
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients", plannerId],
    queryFn: async () => (await supabase.from("clients").select("id, name").eq("planner_id", plannerId)).data ?? [],
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["projects", plannerId],
    queryFn: async () => (await supabase.from("projects").select("id, name").eq("planner_id", plannerId)).data ?? [],
  });

  const handleBack = () => {
    navigate({ to: "/app/p/$plannerId/invoices", params: { plannerId } });
  };

  if (isInvoiceLoading) {
    return (
      <div className="rounded-[26px] border border-white/10 bg-[#090d0b] p-6 space-y-6 min-h-[calc(100vh-140px)]">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-20 rounded-full" />
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-52 rounded-md" />
              <Skeleton className="h-3 w-72 rounded-md" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-20 rounded-full" />
            <Skeleton className="h-9 w-32 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-[460px_1fr] gap-6">
          <div className="space-y-4">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-10 w-full rounded-full" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-[680px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-12 text-center space-y-4">
        <div className="liquid-glass h-14 w-14 rounded-2xl mx-auto flex items-center justify-center text-white/50">
          <FileText className="h-6 w-6" />
        </div>
        <h2 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg text-white">Invoice Not Found</h2>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Select an invoice from the Invoices table to customize and export it in PDF Studio.
        </p>
        <Button onClick={handleBack} className="liquid-glass press rounded-full px-5 h-9 text-xs text-white border-0 gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Invoices
        </Button>
      </div>
    );
  }

  const clientName = clients.find((c: any) => c.id === invoice.client_id)?.name || "";
  const projectName = projects.find((p: any) => p.id === invoice.project_id)?.name;

  return (
    <InvoicePdfGenerator
      mode="page"
      invoice={invoice}
      clientName={clientName}
      projectName={projectName}
      currency={invoice.currency ?? currency}
      plannerId={plannerId}
      onBack={handleBack}
    />
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/invoice-studio")({
  validateSearch: (search: Record<string, unknown>) => ({
    invoiceId: typeof search.invoiceId === "string" ? search.invoiceId : undefined,
  }),
  component: InvoiceStudioPage,
});
