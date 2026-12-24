import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EditableTable, CellInput, CellSelect } from "@/components/editable-table";
import { INCOME_STATUSES, formatMoney } from "@/lib/format";
import { useEffect, useState, useMemo } from "react";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, TrendingUp, Import, Calendar, Filter, CheckCircle2 } from "lucide-react";
import { exportToExcel } from "@/lib/export-excel";
import { toast } from "sonner";
import { format } from "date-fns";

type Row = {
  id: string;
  date: string;
  description: string | null;
  client_id: string | null;
  project_id: string | null;
  invoice_id: string | null;
  amount: number;
  currency: string;
  status: string;
  account_id: string | null;
  notes: string | null;
};

type MonthlyAllocation = {
  id: string;
  month_year: string;
  allocation_type: string;
  category: string;
  description: string | null;
  amount: number;
};

function formatMonthLabel(monthStr: string) {
  if (!monthStr || monthStr === "all") return "All Months";
  try {
    const [year, month] = monthStr.split("-");
    const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return format(d, "MMMM yyyy");
  } catch (e) {
    return monthStr;
  }
}

function IncomePage() {
  const { plannerId } = Route.useParams();
  const [uid, setUid] = useState<string>("");
  const currency = usePlannerCurrency(plannerId);
  const qc = useQueryClient();

  // Main Page Month Filter State
  const [selectedMonth, setSelectedMonth] = useState<string>("all");

  // Import Dialog State
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importMonthFilter, setImportMonthFilter] = useState<string>("all");
  const [selectedAllocIds, setSelectedAllocIds] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => { 
    supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? "")); 
  }, []);

  const { data: rows = [] } = useQuery({
    queryKey: ["income", plannerId],
    queryFn: async () => {
      const { data, error } = await supabase.from("income_entries").select("*").eq("planner_id", plannerId).order("date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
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

  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts", plannerId],
    queryFn: async () => (await supabase.from("accounts").select("id, name").eq("planner_id", plannerId)).data ?? [],
  });

  // Fetch all monthly allocations without restrictive remote PostgREST filters
  const { data: rawAllocations = [], refetch: refetchMonthlyAllocations } = useQuery({
    queryKey: ["monthly_allocations", plannerId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("monthly_allocations")
        .select("*")
        .eq("planner_id", plannerId)
        .order("month_year", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MonthlyAllocation[];
    },
  });

  // Filter income allocations (earning and income types) safely in memory
  const monthlyAllocations = useMemo(() => {
    return rawAllocations.filter(a => a.allocation_type === "earning" || a.allocation_type === "income");
  }, [rawAllocations]);

  // Re-fetch automatically on opening import modal
  useEffect(() => {
    if (isImportOpen) {
      refetchMonthlyAllocations();
    }
  }, [isImportOpen, refetchMonthlyAllocations]);

  // Comprehensive list of months for the main registry table (All months of current year + any recorded months)
  const availableIncomeMonths = useMemo(() => {
    const set = new Set<string>();
    const currentYear = new Date().getFullYear();
    for (let m = 1; m <= 12; m++) {
      set.add(`${currentYear}-${String(m).padStart(2, "0")}`);
    }
    rows.forEach(r => {
      if (r.date) set.add(r.date.slice(0, 7));
    });
    rawAllocations.forEach(a => {
      if (a.month_year) set.add(a.month_year);
    });
    return Array.from(set).sort().reverse();
  }, [rows, rawAllocations]);

  // Filtered rows for the main registry table
  const displayedRows = useMemo(() => {
    if (selectedMonth === "all") return rows;
    return rows.filter(r => r.date?.startsWith(selectedMonth));
  }, [rows, selectedMonth]);

  // Available months for the Import Dialog
  const availableImportMonths = useMemo(() => {
    const set = new Set<string>();
    const currentMonthStr = format(new Date(), "yyyy-MM");
    set.add(currentMonthStr);
    monthlyAllocations.forEach(a => {
      if (a.month_year) set.add(a.month_year);
    });
    return Array.from(set).sort().reverse();
  }, [monthlyAllocations]);

  // Filtered allocations inside import modal
  const filteredImportAllocations = useMemo(() => {
    if (importMonthFilter === "all") return monthlyAllocations;
    return monthlyAllocations.filter(a => a.month_year === importMonthFilter);
  }, [monthlyAllocations, importMonthFilter]);

  // Sum of currently filtered allocations
  const filteredImportTotal = useMemo(() => {
    return filteredImportAllocations.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }, [filteredImportAllocations]);

  // Sum of selected allocations
  const selectedImportTotal = useMemo(() => {
    return monthlyAllocations
      .filter(a => selectedAllocIds.includes(a.id))
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }, [monthlyAllocations, selectedAllocIds]);

  const handleExport = () => {
    const headers = ["Date", "Description", "Client", "Project", "Amount", "Currency", "Status", "Account", "Notes"];
    const exportRows = displayedRows.map((r) => [
      r.date ?? "",
      r.description ?? "",
      clients.find((c) => c.id === r.client_id)?.name ?? "",
      projects.find((p) => p.id === r.project_id)?.name ?? "",
      r.amount ?? 0,
      r.currency ?? currency,
      r.status ?? "",
      accounts.find((a) => a.id === r.account_id)?.name ?? "",
      r.notes ?? "",
    ]);
    exportToExcel(`Income_Registry_${selectedMonth === "all" ? "All" : selectedMonth}`, headers, exportRows);
  };

  const handleSelectFilteredAll = (checked: boolean) => {
    if (checked) {
      const filteredIds = filteredImportAllocations.map(a => a.id);
      setSelectedAllocIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    } else {
      const filteredIdSet = new Set(filteredImportAllocations.map(a => a.id));
      setSelectedAllocIds(prev => prev.filter(id => !filteredIdSet.has(id)));
    }
  };

  const isAllFilteredSelected = filteredImportAllocations.length > 0 && 
    filteredImportAllocations.every(a => selectedAllocIds.includes(a.id));

  const toggleAllocSelection = (id: string) => {
    setSelectedAllocIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleImportSelected = async () => {
    if (selectedAllocIds.length === 0) {
      toast.error("Please select at least one allocation to import.");
      return;
    }

    setIsImporting(true);
    try {
      const selectedAllocations = monthlyAllocations.filter(a => selectedAllocIds.includes(a.id));
      const toInsert = selectedAllocations.map(a => ({
        planner_id: plannerId,
        user_id: uid || null,
        date: a.month_year ? `${a.month_year}-01` : new Date().toISOString().slice(0, 10),
        description: a.description ? `${a.category} - ${a.description}` : a.category || "Monthly Income",
        amount: Number(a.amount || 0),
        currency: currency,
        status: "received",
      }));

      const { error } = await (supabase.from("income_entries") as any).insert(toInsert);
      if (error) throw error;

      toast.success(`Successfully imported ${toInsert.length} income entries from Monthly Tracking!`);
      qc.invalidateQueries({ queryKey: ["income", plannerId] });
      qc.invalidateQueries({ queryKey: ["dashboard", plannerId] });
      setIsImportOpen(false);
      setSelectedAllocIds([]);
    } catch (err: any) {
      toast.error("Import failed: " + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6 font-['Questrial',_sans-serif]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-['Samsung_Sharp_Sans'] text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <TrendingUp className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            Income Registry
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track and reconcile incoming payments, client retainers, and revenue streams.
          </p>
        </div>

        {/* Action Bar with Month Filter */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Main Month Filter Selector */}
          <div className="liquid-glass press flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs">
            <Filter className="h-3.5 w-3.5 text-white/60" />
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="border-0 bg-transparent text-xs h-7 p-0 focus:ring-0 text-white font-medium gap-1.5 cursor-pointer shadow-none">
                <SelectValue placeholder="All Months" />
              </SelectTrigger>
              <SelectContent className="liquid-glass-panel text-white rounded-2xl text-xs max-h-[260px]">
                <SelectItem value="all" className="text-xs focus:bg-white/10">All Months ({rows.length})</SelectItem>
                {availableIncomeMonths.map((m) => {
                  const count = rows.filter(r => r.date?.startsWith(m)).length;
                  return (
                    <SelectItem key={m} value={m} className="text-xs focus:bg-white/10">
                      {formatMonthLabel(m)} {count > 0 ? `(${count})` : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="ghost"
            onClick={() => setIsImportOpen(true)}
            className="liquid-glass press text-white hover:text-white text-xs gap-1.5 rounded-full h-9 px-4 cursor-pointer"
          >
            <Import className="h-3.5 w-3.5 text-[#3DDC97]" /> Import from Monthly
          </Button>

          <Button
            variant="ghost"
            onClick={handleExport}
            className="liquid-glass press text-white hover:text-white text-xs gap-1.5 rounded-full h-9 px-4 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-white/85" /> Export Excel
          </Button>
        </div>
      </div>

      {/* Main Income Table */}
      <EditableTable<Row>
        table="income_entries"
        rows={displayedRows}
        planner_id={plannerId}
        user_id={uid}
        invalidateKeys={[["income", plannerId], ["dashboard", plannerId]]}
        onNewRow={() => ({ 
          date: selectedMonth !== "all" ? `${selectedMonth}-01` : new Date().toISOString().slice(0, 10), 
          amount: 0, 
          currency, 
          status: "received" 
        })}
        currency={currency}
        totals={{ amountKey: "amount", label: selectedMonth === "all" ? "Total Income" : `${formatMonthLabel(selectedMonth)} Total` }}
        columns={[
          { key: "date", label: "Date", width: "120px", render: (r, on) => <CellInput type="date" value={r.date ?? ""} onChange={(v) => on({ date: v })} /> },
          { key: "description", label: "Source / Description", render: (r, on) => <CellInput value={r.description ?? ""} onChange={(v) => on({ description: v })} /> },
          { key: "client_id", label: "Client", width: "140px", render: (r, on) => <CellSelect value={r.client_id ?? ""} onChange={(v) => on({ client_id: v || null })} options={clients.map((c) => ({ value: c.id, label: c.name }))} /> },
          { key: "project_id", label: "Project", width: "140px", render: (r, on) => <CellSelect value={r.project_id ?? ""} onChange={(v) => on({ project_id: v || null })} options={projects.map((p) => ({ value: p.id, label: p.name }))} /> },
          { key: "amount", label: "Amount", width: "120px", render: (r, on) => <CellInput type="number" value={String(r.amount ?? 0)} onChange={(v) => on({ amount: parseFloat(v) || 0 })} className="text-right font-medium" /> },
          { key: "currency", label: "CCY", width: "60px", render: (r, on) => <CellInput value={r.currency ?? currency} onChange={(v) => on({ currency: v.toUpperCase() })} className="uppercase" /> },
          { key: "status", label: "Status", width: "115px", render: (r, on) => <CellSelect value={r.status ?? "received"} onChange={(v) => on({ status: v })} options={INCOME_STATUSES} /> },
          { key: "account_id", label: "Account", width: "125px", render: (r, on) => <CellSelect value={r.account_id ?? ""} onChange={(v) => on({ account_id: v || null })} options={accounts.map((a) => ({ value: a.id, label: a.name }))} /> },
          { key: "notes", label: "Notes", render: (r, on) => <CellInput value={r.notes ?? ""} onChange={(v) => on({ notes: v })} /> },
        ]}
      />

      {/* IMPORT FROM MONTHLY DIALOG WITH MONTH FILTER */}
      <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
        <DialogContent className="bg-[#0c100e] border border-white/10 text-white max-w-xl p-6 rounded-[24px] shadow-2xl backdrop-blur-2xl">
          <DialogHeader className="pb-3 border-b border-white/5">
            <DialogTitle className="text-lg font-bold font-['Samsung_Sharp_Sans'] flex items-center gap-2 text-white">
              <Import className="h-5 w-5 text-[#3DDC97]" /> Import Income from Monthly Tracking
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
              Select monthly earnings & income allocations to convert directly into individual income entries.
            </DialogDescription>
          </DialogHeader>

          {/* Month Filter Selector Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider font-['Samsung_Sharp_Sans']">
                Filter Month:
              </label>
              <Select value={importMonthFilter} onValueChange={setImportMonthFilter}>
                <SelectTrigger className="w-[180px] bg-white/5 border-white/10 rounded-xl text-xs h-8 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#111312] border-white/10 text-white rounded-xl text-xs max-h-[240px]">
                  <SelectItem value="all" className="text-xs focus:bg-white/10">All Months ({monthlyAllocations.length})</SelectItem>
                  {availableImportMonths.map((m) => {
                    const count = monthlyAllocations.filter(a => a.month_year === m).length;
                    return (
                      <SelectItem key={m} value={m} className="text-xs focus:bg-white/10">
                        {formatMonthLabel(m)} {count > 0 ? `(${count})` : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="text-xs text-muted-foreground font-medium">
              Filtered Total: <span className="text-[#3DDC97] font-semibold">{formatMoney(filteredImportTotal, currency)}</span>
            </div>
          </div>

          {/* List of Allocations */}
          <div className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar py-2 pr-1">
            {filteredImportAllocations.length === 0 ? (
              <div className="text-center py-10 text-xs text-muted-foreground border border-dashed border-white/10 rounded-2xl p-6">
                No income allocations found for {importMonthFilter === "all" ? "this planner" : formatMonthLabel(importMonthFilter)}.
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-2 py-1 bg-white/[0.02] rounded-lg border border-white/5 text-xs font-semibold text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={isAllFilteredSelected}
                      onCheckedChange={(c) => handleSelectFilteredAll(!!c)}
                      className="border-white/30 data-[state=checked]:bg-[#3DDC97] data-[state=checked]:text-black"
                    />
                    <span>Select All Filtered ({filteredImportAllocations.length})</span>
                  </div>
                  <span>Amount</span>
                </div>

                <div className="space-y-2">
                  {filteredImportAllocations.map(alloc => {
                    const isSelected = selectedAllocIds.includes(alloc.id);
                    return (
                      <div 
                        key={alloc.id} 
                        onClick={() => toggleAllocSelection(alloc.id)}
                        className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          isSelected 
                            ? 'bg-[#3DDC97]/15 border-[#3DDC97]/40 shadow-sm' 
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox 
                            checked={isSelected} 
                            className="border-white/30 data-[state=checked]:bg-[#3DDC97] data-[state=checked]:text-black"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white flex items-center gap-2">
                              {alloc.category}
                              {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-[#3DDC97]" />}
                            </div>
                            {alloc.description && (
                              <div className="text-xs text-muted-foreground mt-0.5">{alloc.description}</div>
                            )}
                            <div className="text-[10.5px] text-muted-foreground/80 flex items-center gap-1.5 mt-1 font-['Questrial']">
                              <Calendar className="w-3 h-3 text-muted-foreground/60" /> {formatMonthLabel(alloc.month_year)}
                            </div>
                          </div>
                        </div>
                        <div className="font-['Samsung_Sharp_Sans'] font-bold text-sm text-white">
                          {formatMoney(alloc.amount, currency)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <DialogFooter className="pt-3 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground self-start sm:self-auto">
              Selected: <strong className="text-white">{selectedAllocIds.length}</strong> · <span className="text-[#3DDC97] font-semibold">{formatMoney(selectedImportTotal, currency)}</span>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button variant="ghost" onClick={() => setIsImportOpen(false)} className="rounded-xl text-xs h-8.5 text-white/70 hover:text-white">
                Cancel
              </Button>
              <Button 
                onClick={handleImportSelected} 
                disabled={isImporting || selectedAllocIds.length === 0} 
                className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-bold text-xs rounded-xl h-8.5 px-4 shadow-[0_0_15px_rgba(61,220,151,0.25)] cursor-pointer"
              >
                {isImporting ? "Importing..." : `Import Selected (${selectedAllocIds.length})`}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/income")({
  component: IncomePage,
});
