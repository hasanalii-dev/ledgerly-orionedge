import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, formatDate } from "@/lib/format";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import {
  Calendar, TrendingUp, TrendingDown, Wallet, Clock, Download, ChevronDown,
  FileSpreadsheet, ArrowUpRight, ArrowDownLeft, Activity, Search, Filter,
  FileText, Tag, Building2, Layers, Percent
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths, subYears, format, parseISO, isValid,
} from "date-fns";
import { ReportPdfGenerator, ReportPdfData } from "@/components/report-pdf-generator";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/reports")({
  component: ReportsPage,
});

type Period = "month" | "quarter" | "year" | "12months" | "5years" | "all" | "custom";

interface PeriodDef {
  label: string;
  from: Date;
  to: Date;
}

function usePeriod(period: Period, customFrom: string, customTo: string): PeriodDef {
  const now = new Date();
  switch (period) {
    case "month":
      return { label: "This Month", from: startOfMonth(now), to: endOfMonth(now) };
    case "quarter":
      return { label: "This Quarter", from: subMonths(now, 3), to: now };
    case "year":
      return { label: "This Year", from: startOfYear(now), to: endOfYear(now) };
    case "12months":
      return { label: "Last 12 Months", from: subMonths(now, 12), to: now };
    case "5years":
      return { label: "Last 5 Years", from: subYears(startOfYear(now), 4), to: endOfYear(now) };
    case "custom": {
      const from = parseISO(customFrom);
      const to = parseISO(customTo);
      return {
        label: isValid(from) && isValid(to) ? `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}` : "Custom Range",
        from: isValid(from) ? from : new Date(0),
        to: isValid(to) ? to : now,
      };
    }
    case "all":
    default:
      return { label: "All Time", from: new Date(0), to: now };
  }
}

function CleanMetricCard({
  icon: Icon,
  label,
  value,
  compactValue,
  sub,
  tone = "default",
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  compactValue?: string;
  sub?: string;
  tone?: "default" | "green" | "red";
}) {
  const isGreen = tone === "green";
  const isRed = tone === "red";

  const strokeGradient = isGreen
    ? "bg-gradient-to-tr from-white/5 via-white/5 to-emerald-400/70"
    : isRed
    ? "bg-gradient-to-tr from-white/5 via-white/5 to-[#FF3366]/70"
    : "bg-gradient-to-tr from-white/5 via-white/5 to-white/30";

  const glowGradient = isGreen
    ? "bg-[radial-gradient(ellipse_at_top_right,rgba(61,220,151,0.18)_0%,rgba(61,220,151,0.04)_40%,transparent_75%)]"
    : isRed
    ? "bg-[radial-gradient(ellipse_at_top_right,rgba(255,51,102,0.18)_0%,rgba(255,51,102,0.04)_40%,transparent_75%)]"
    : "";

  const iconBg = isGreen
    ? "bg-gradient-to-b from-[#3DDC97]/20 to-white/5 text-[#3DDC97] border border-[#3DDC97]/20"
    : isRed
    ? "bg-gradient-to-b from-[#FF3366]/20 to-white/5 text-[#FF3366] border border-[#FF3366]/20"
    : "bg-gradient-to-b from-white/10 to-white/5 text-white/90 border border-white/10";

  const labelClass = isGreen
    ? "bg-gradient-to-b from-[#3DDC97] to-white/50 bg-clip-text text-transparent"
    : isRed
    ? "bg-gradient-to-b from-[#FF3366] to-white/50 bg-clip-text text-transparent"
    : "text-muted-foreground";

  const valueClass = isGreen
    ? "bg-gradient-to-b from-[#3DDC97] to-white bg-clip-text text-transparent"
    : isRed
    ? "bg-gradient-to-b from-[#FF3366] to-white bg-clip-text text-transparent"
    : "bg-gradient-to-b from-white to-white/70 bg-clip-text text-transparent";

  return (
    <div className="relative rounded-[28px] md:p-[1px] overflow-hidden shadow-lg flex flex-col min-h-[140px] bg-[#111312] border border-white/5">
      {/* Top-Right heavy gradient border (Desktop only) */}
      <div className={`absolute inset-0 hidden md:block ${strokeGradient}`} />

      {/* Inner card surface */}
      <div className="relative w-full h-full bg-[#111312] rounded-[27px] p-5 flex flex-col justify-between shadow-[inset_0_1px_2px_rgba(255,255,255,0.05)] overflow-hidden">
        {glowGradient && <div className={`absolute inset-0 pointer-events-none hidden md:block ${glowGradient}`} />}

        <div className="flex items-start justify-between relative z-10">
          <span className={`text-[11px] font-bold uppercase tracking-widest leading-tight ${labelClass}`}>
            {label}
          </span>
          <div className={`p-2 rounded-full shadow-inner shrink-0 ${iconBg}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-auto relative z-10">
          <div className={`text-[26px] md:text-[28px] font-display font-medium tracking-tight truncate ${valueClass}`} title={value}>
            {compactValue || value}
          </div>
          {sub && (
            <div className="mt-1 text-[11px] text-muted-foreground/75 font-light">
              {sub}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ReportsPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const [period, setPeriod] = useState<Period>("month");
  const [customFrom, setCustomFrom] = useState(format(subMonths(new Date(), 1), "yyyy-MM-dd"));
  const [customTo, setCustomTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [tableFilter, setTableFilter] = useState<"all" | "income" | "expense">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [pdfModalOpen, setPdfModalOpen] = useState(false);

  const periodDef = usePeriod(period, customFrom, customTo);

  // Queries
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email };
    },
  });

  const { data: planner } = useQuery({
    queryKey: ["planner", plannerId],
    queryFn: async () => (await supabase.from("planners").select("*").eq("id", plannerId).single()).data,
  });

  const { data: income = [] } = useQuery({
    queryKey: ["income", plannerId],
    queryFn: async () => (await supabase.from("income_entries").select("*, clients(name)").eq("planner_id", plannerId).order("date", { ascending: false })).data ?? [],
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ["expenses", plannerId],
    queryFn: async () => (await supabase.from("expense_entries").select("*, expense_categories(name, color)").eq("planner_id", plannerId).order("date", { ascending: false })).data ?? [],
  });

  // Date Filtering
  const filteredIncome = useMemo(() => {
    return income.filter((i) => {
      const d = new Date(i.date);
      return d >= periodDef.from && d <= periodDef.to;
    });
  }, [income, periodDef]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const d = new Date(e.date);
      return d >= periodDef.from && d <= periodDef.to;
    });
  }, [expenses, periodDef]);

  // Aggregations
  const totalIncome = filteredIncome.reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalExpenses = filteredExpenses.reduce((s, r) => s + Number(r.amount || 0), 0);
  const net = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.min(100, (net / totalIncome) * 100)) : 0;

  const monthCount = Math.max(1, Math.ceil((periodDef.to.getTime() - periodDef.from.getTime()) / (1000 * 60 * 60 * 24 * 30)));
  const avgIncome = totalIncome / monthCount;
  const avgExpense = totalExpenses / monthCount;
  const totalTxns = filteredIncome.length + filteredExpenses.length;
  const avgTxnSize = totalTxns > 0 ? (totalIncome + totalExpenses) / totalTxns : 0;

  // Categories Breakdown
  const categoryTotals: Record<string, { name: string; color?: string; amount: number }> = {};
  filteredExpenses.forEach((e) => {
    const cat = (e as { expense_categories?: { name?: string; color?: string } }).expense_categories;
    const key = cat?.name ?? "Uncategorized";
    if (!categoryTotals[key]) categoryTotals[key] = { name: key, color: cat?.color, amount: 0 };
    categoryTotals[key].amount += Number(e.amount || 0);
  });
  const topCategories = Object.values(categoryTotals)
    .map(c => ({ ...c, percentage: totalExpenses > 0 ? (c.amount / totalExpenses) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  // Clients / Sources Breakdown
  const clientTotals: Record<string, { name: string; amount: number }> = {};
  filteredIncome.forEach((i) => {
    const client = (i as { clients?: { name?: string } }).clients;
    const key = client?.name ?? "Direct / Other";
    if (!clientTotals[key]) clientTotals[key] = { name: key, amount: 0 };
    clientTotals[key].amount += Number(i.amount || 0);
  });
  const topClients = Object.values(clientTotals)
    .map(c => ({ ...c, percentage: totalIncome > 0 ? (c.amount / totalIncome) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  // Monthly breakdown for Bar Chart
  const monthlyMap = new Map<string, { label: string; income: number; expenses: number }>();
  for (let d = new Date(periodDef.from); d <= periodDef.to; d = new Date(d.setMonth(d.getMonth() + 1))) {
    const key = format(d, "yyyy-MM");
    monthlyMap.set(key, { label: format(d, "MMM yy"), income: 0, expenses: 0 });
  }
  filteredIncome.forEach((i) => {
    const key = (i.date ?? "").slice(0, 7);
    const c = monthlyMap.get(key);
    if (c) c.income += Number(i.amount || 0);
  });
  filteredExpenses.forEach((e) => {
    const key = (e.date ?? "").slice(0, 7);
    const c = monthlyMap.get(key);
    if (c) c.expenses += Number(e.amount || 0);
  });
  const monthly = Array.from(monthlyMap.values());

  // Unified Itemized Transactions
  const allTransactions = useMemo(() => {
    const list = [
      ...filteredIncome.map((i) => ({
        id: i.id,
        date: i.date,
        kind: "income" as const,
        description: i.description,
        categoryOrClient: (i as { clients?: { name?: string } }).clients?.name,
        amount: Number(i.amount || 0),
        currency: i.currency || currency,
      })),
      ...filteredExpenses.map((e) => ({
        id: e.id,
        date: e.date,
        kind: "expense" as const,
        description: e.description,
        categoryOrClient: (e as { expense_categories?: { name?: string } }).expense_categories?.name,
        amount: Number(e.amount || 0),
        currency: e.currency || currency,
      })),
    ];
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [filteredIncome, filteredExpenses, currency]);

  const displayedTransactions = useMemo(() => {
    return allTransactions.filter(t => {
      const matchesType = tableFilter === "all" || t.kind === tableFilter;
      const matchesSearch = !searchQuery || 
        (t.description || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.categoryOrClient || "").toLowerCase().includes(searchQuery.toLowerCase());
      return matchesType && matchesSearch;
    });
  }, [allTransactions, tableFilter, searchQuery]);

  // Enhanced CSV Export
  const downloadCsv = () => {
    const csvHeader = [
      `# Capient Financial Performance Report - ${planner?.name || "Workspace"}`,
      `# Period: ${periodDef.label} (${formatDate(periodDef.from)} to ${formatDate(periodDef.to)})`,
      `# Generated: ${format(new Date(), "yyyy-MM-dd HH:mm:ss")}`,
      `# Total Income: ${totalIncome} ${currency} | Total Expenses: ${totalExpenses} ${currency} | Net: ${net} ${currency} | Savings Margin: ${savingsRate.toFixed(1)}%`,
      "",
      ["Type", "Date", "Description", "Category / Client", "Amount", "Currency"].join(",")
    ];

    const csvRows = allTransactions.map(t => [
      t.kind === "income" ? "Earned" : "Spent",
      t.date,
      `"${(t.description || "").replace(/"/g, '""')}"`,
      `"${(t.categoryOrClient || "").replace(/"/g, '""')}"`,
      t.amount,
      t.currency,
    ].join(","));

    const fullCsv = [...csvHeader, ...csvRows].join("\n");
    const blob = new Blob([fullCsv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Capient-Report-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // PDF Data package
  const pdfData: ReportPdfData = {
    plannerName: planner?.name || "Financial Workspace",
    userAvatar: profile?.avatar_url,
    periodLabel: periodDef.label,
    fromDate: periodDef.from,
    toDate: periodDef.to,
    currency,
    totalIncome,
    totalExpenses,
    net,
    savingsRate,
    monthlyData: monthly,
    topCategories,
    topClients,
    transactions: allTransactions,
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto font-sans pb-12">
      {/* 1. HEADER WITH PERIOD SELECTOR & UNIFIED EXPORT DROPDOWN */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            Reports
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 font-light">
            Financial analytics for <span className="text-white font-medium">{formatDate(periodDef.from)} – {formatDate(periodDef.to)}</span>
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          {/* Period Selector Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="liquid-glass press text-white hover:text-white text-xs h-9 rounded-full px-4 gap-2 font-medium cursor-pointer">
                <Calendar className="h-3.5 w-3.5 text-[#3DDC97]" />
                <span>{periodDef.label}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="liquid-glass-panel w-48 text-white rounded-2xl p-1.5 font-sans">
              <DropdownMenuItem onClick={() => setPeriod("month")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10">This Month</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPeriod("quarter")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10">This Quarter</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPeriod("year")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10">This Year</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPeriod("12months")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10">Last 12 Months</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPeriod("5years")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10">Last 5 Years</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPeriod("all")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10">All Time</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPeriod("custom")} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10 border-t border-white/5 mt-1 text-[#3DDC97]">Custom Range...</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Single Unified Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="liquid-glass press text-white hover:text-white text-xs h-9 rounded-full px-4 gap-2 font-medium cursor-pointer">
                <Download className="h-3.5 w-3.5 text-[#3DDC97]" />
                <span>Export</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="liquid-glass-panel w-48 text-white rounded-2xl p-1.5 font-sans">
              <DropdownMenuItem onClick={() => setPdfModalOpen(true)} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10 flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-[#3DDC97]" /> Export as PDF...
              </DropdownMenuItem>
              <DropdownMenuItem onClick={downloadCsv} className="rounded-lg text-xs py-2 cursor-pointer focus:bg-white/10 flex items-center gap-2">
                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" /> Export as CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Custom Date Range Picker */}
      {period === "custom" && (
        <div className="flex flex-col sm:flex-row items-center gap-3 p-4 rounded-2xl bg-[#111312] border border-white/10 shadow-md">
          <div className="flex items-center gap-2 text-xs text-white/70 font-medium">
            <Filter className="w-4 h-4 text-[#3DDC97]" /> Custom Date Interval:
          </div>
          <div className="flex items-center gap-3 flex-1 w-full sm:w-auto">
            <div className="flex-1">
              <label className="text-[10px] uppercase font-bold text-white/40 tracking-wider">Start</label>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="bg-[#181c1a] border-white/10 text-white h-9 text-xs mt-1"
              />
            </div>
            <div className="flex-1">
              <label className="text-[10px] uppercase font-bold text-white/40 tracking-wider">End</label>
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="bg-[#181c1a] border-white/10 text-white h-9 text-xs mt-1"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. PRIMARY EXECUTIVE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <CleanMetricCard
          icon={TrendingUp}
          label="Total Income"
          value={formatMoney(totalIncome, currency)}
          compactValue={formatMoney(totalIncome, currency, true)}
          sub={`${filteredIncome.length} transactions`}
          tone="green"
        />

        <CleanMetricCard
          icon={TrendingDown}
          label="Total Expenses"
          value={formatMoney(totalExpenses, currency)}
          compactValue={formatMoney(totalExpenses, currency, true)}
          sub={`${filteredExpenses.length} transactions`}
          tone="red"
        />

        <CleanMetricCard
          icon={Wallet}
          label="Net Savings"
          value={formatMoney(net, currency)}
          compactValue={formatMoney(net, currency, true)}
          sub={net >= 0 ? "Retained surplus" : "Net deficit"}
          tone={net >= 0 ? "green" : "red"}
        />

        <CleanMetricCard
          icon={Percent}
          label="Savings Rate"
          value={`${savingsRate.toFixed(1)}%`}
          sub="Efficiency margin"
          tone="default"
        />
      </div>

      {/* 3. SECONDARY STAT TILES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#111312] border border-white/5 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Monthly Avg Income</span>
          <span className="text-lg sm:text-xl font-display font-medium text-white mt-1.5">{formatMoney(avgIncome, currency, true)}</span>
          <span className="text-[10px] text-muted-foreground/60 mt-1">Across {monthCount} {monthCount === 1 ? 'month' : 'months'}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#111312] border border-white/5 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Monthly Avg Spend</span>
          <span className="text-lg sm:text-xl font-display font-medium text-white mt-1.5">{formatMoney(avgExpense, currency, true)}</span>
          <span className="text-[10px] text-muted-foreground/60 mt-1">Across {monthCount} {monthCount === 1 ? 'month' : 'months'}</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#111312] border border-white/5 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Avg Transaction</span>
          <span className="text-lg sm:text-xl font-display font-medium text-white mt-1.5">{formatMoney(avgTxnSize, currency, true)}</span>
          <span className="text-[10px] text-muted-foreground/60 mt-1">From {totalTxns} total activities</span>
        </div>

        <div className="p-4 rounded-2xl bg-[#111312] border border-white/5 flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Total Transactions</span>
          <span className="text-lg sm:text-xl font-display font-medium text-white mt-1.5">{totalTxns}</span>
          <span className="text-[10px] text-muted-foreground/60 mt-1">{(totalTxns / monthCount).toFixed(1)} / month avg</span>
        </div>
      </div>

      {/* 4. MAIN ANALYTICAL CHART: INCOME VS SPEND */}
      <div className="rounded-[28px] border border-white/5 bg-[#111312] p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h3 className="font-display text-lg sm:text-xl font-medium text-white">
              Income vs. Expenditure Trend
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">Monthly comparative breakdown</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3DDC97]" />
              <span className="text-white/80">Earned</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF3366]" />
              <span className="text-white/80">Spent</span>
            </div>
          </div>
        </div>

        <div className="h-72 sm:h-80 w-full">
          {monthly.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} strokeDasharray="4 4" />
                <XAxis dataKey="label" stroke="rgba(255,255,255,0.4)" fontSize={11} axisLine={false} tickLine={false} dy={10} />
                <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} axisLine={false} tickLine={false} dx={-10} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(val: number) => formatMoney(val, currency)}
                  contentStyle={{ backgroundColor: "rgba(10, 15, 12, 0.95)", backdropFilter: "blur(14px)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "14px", boxShadow: "0 14px 40px rgba(0,0,0,0.6)", color: "white" }}
                  itemStyle={{ color: "white", fontWeight: 500, padding: "2px 0" }}
                  labelStyle={{ color: "rgba(255,255,255,0.6)", marginBottom: "4px", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1px" }}
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                />
                <Bar dataKey="income" name="Earned" fill="#3DDC97" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="expenses" name="Spent" fill="#FF3366" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
              No financial activity recorded in this period.
            </div>
          )}
        </div>
      </div>

      {/* 5. BREAKDOWN LEADERBOARDS (Categories & Revenue Sources) */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Top Categories */}
        <div className="rounded-[28px] border border-white/5 bg-[#111312] p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base sm:text-lg font-medium text-white">
                Expense Allocations
              </h3>
              <p className="text-xs text-muted-foreground">Highest spend categories</p>
            </div>
            <span className="text-xs font-semibold text-[#FF3366]">
              {formatMoney(totalExpenses, currency, true)}
            </span>
          </div>

          {topCategories.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-6">No categorized expense records</div>
          ) : (
            <div className="space-y-3.5">
              {topCategories.map((c, idx) => (
                <div key={idx} className="group">
                  <div className="flex items-center justify-between text-xs font-medium mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color || "#FF3366" }} />
                      <span className="text-white/90 group-hover:text-white transition-colors">{c.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-white font-semibold">{formatMoney(c.amount, currency)}</span>
                      <span className="text-muted-foreground text-[11px]">({c.percentage.toFixed(0)}%)</span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, c.percentage)}%`,
                        backgroundColor: c.color || "#FF3366",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Clients / Sources */}
        <div className="rounded-[28px] border border-white/5 bg-[#111312] p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-base sm:text-lg font-medium text-white">
                Revenue Contributors
              </h3>
              <p className="text-xs text-muted-foreground">Top revenue streams and clients</p>
            </div>
            <span className="text-xs font-semibold text-[#3DDC97]">
              {formatMoney(totalIncome, currency, true)}
            </span>
          </div>

          {topClients.length === 0 ? (
            <div className="text-xs text-muted-foreground text-center py-6">No recorded income contributors</div>
          ) : (
            <div className="space-y-3.5">
              {topClients.map((c, idx) => (
                <div key={idx} className="group">
                  <div className="flex items-center justify-between text-xs font-medium mb-1.5">
                    <span className="text-white/90 group-hover:text-white transition-colors">{c.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#3DDC97] font-semibold">{formatMoney(c.amount, currency)}</span>
                      <span className="text-muted-foreground text-[11px]">({c.percentage.toFixed(0)}%)</span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3DDC97] rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(4, c.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6. FULL TRANSACTION STATEMENT TABLE */}
      <div className="rounded-[28px] border border-white/5 bg-[#111312] p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-medium text-white">Transactions</h3>
            <p className="text-xs text-muted-foreground">{displayedTransactions.length} records</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search description..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[#181c1a] border-white/10 pl-9 h-8 text-xs text-white rounded-xl placeholder:text-muted-foreground/60"
              />
            </div>

            {/* Type Filter Buttons */}
            <LiquidGlassSegmented
              layoutId="reportsTableFilterPill"
              value={tableFilter}
              onChange={setTableFilter}
              className="p-0.5"
              buttonClassName="px-3 py-1 text-xs font-semibold"
              options={[
                { id: "all", label: "All" },
                { id: "income", label: "Earned" },
                { id: "expense", label: "Spent", activeClassName: "text-rose-400" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/5">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.01] text-muted-foreground font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Category / Client</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {displayedTransactions.map((t) => (
                <tr key={`${t.kind}-${t.id}`} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">{formatDate(t.date)}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${t.kind === "income" ? "bg-[#3DDC97]/15 text-[#3DDC97]" : "bg-[#FF3366]/15 text-[#FF3366]"}`}>
                      {t.kind === "income" ? "Earned" : "Spent"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-white/90 max-w-[240px] truncate">{t.description || "—"}</td>
                  <td className="py-3 px-4 text-muted-foreground">{t.categoryOrClient || "—"}</td>
                  <td className={`py-3 px-4 text-right font-medium whitespace-nowrap ${t.kind === "income" ? "text-[#3DDC97]" : "text-white/90"}`}>
                    {t.kind === "income" ? "+" : "−"}{formatMoney(t.amount, t.currency)}
                  </td>
                </tr>
              ))}
              {displayedTransactions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-muted-foreground">
                    No transactions matching the selected criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PDF Generation Dialog */}
      <ReportPdfGenerator
        data={pdfData}
        isOpen={pdfModalOpen}
        onOpenChange={setPdfModalOpen}
      />
    </div>
  );
}
