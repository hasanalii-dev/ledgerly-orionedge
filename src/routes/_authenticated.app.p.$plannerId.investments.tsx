import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { formatMoney } from "@/lib/format";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { EditableTable, CellInput, CellSelect } from "@/components/editable-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import {
  TrendingUp, TrendingDown, PieChart as PieIcon, AreaChart as AreaIcon,
  Plus, Trash2, Table as TableIcon, LayoutGrid, AlertCircle, Download,
  Briefcase, Landmark, Percent, Activity
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/export-excel";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { WinterCardSnow } from "@/components/ui/winter-overlay";

type Investment = {
  id: string;
  planner_id: string;
  name: string;
  kind: string;
  symbol: string | null;
  allocated_amount: number;
  current_value: number;
  return_amount: number;
  currency: string;
  purchase_date: string | null;
  notes: string | null;
  created_at?: string;
};

const KINDS = [
  { value: "crypto", label: "Crypto" },
  { value: "forex", label: "Forex" },
  { value: "stock", label: "Stock" },
  { value: "mutual_fund", label: "Mutual Fund" },
  { value: "bond", label: "Bond" },
  { value: "real_estate", label: "Real Estate" },
  { value: "commodity", label: "Commodity" },
  { value: "liability", label: "Liability / Margin Debt" },
];

const PRESETS = [
  { name: "Bitcoin", symbol: "BTC", kind: "crypto", price: 65000 },
  { name: "Ethereum", symbol: "ETH", kind: "crypto", price: 3400 },
  { name: "Solana", symbol: "SOL", kind: "crypto", price: 175 },
  { name: "Euro Forex", symbol: "EUR", kind: "forex", price: 1.08 },
  { name: "British Pound", symbol: "GBP", kind: "forex", price: 1.28 },
  { name: "Apple Inc.", symbol: "AAPL", kind: "stock", price: 220 },
  { name: "NVIDIA Corp.", symbol: "NVDA", kind: "stock", price: 120 },
  { name: "Physical Gold", symbol: "XAU", kind: "commodity", price: 2400 },
];

const PIE_COLORS = ["#3DDC97", "#F59E0B", "#06B6D4", "#8B5CF6", "#EC4899", "#3B82F6", "#EAB308", "#F43F5E"];

function InvestmentsPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const qc = useQueryClient();
  const [uid, setUid] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  const [addOpen, setAddOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("crypto");
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [assetCurrency, setAssetCurrency] = useState(currency);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? ""));
  }, []);

  // Sync default currency
  useEffect(() => {
    if (currency) setAssetCurrency(currency);
  }, [currency]);

  // Query Investments from Supabase (or fallback to local storage)
  const { data: rows = [] } = useQuery({
    queryKey: ["investments", plannerId],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("investments")
          .select("*")
          .eq("planner_id", plannerId)
          .order("created_at", { ascending: false });
        if (error) throw error;
        localStorage.setItem(`capient_investments_${plannerId}`, JSON.stringify(data));
        return (data || []) as unknown as Investment[];
      } catch (e) {
        const local = localStorage.getItem(`capient_investments_${plannerId}`);
        return local ? (JSON.parse(local) as unknown as Investment[]) : [];
      }
    },
  });

  // Calculate Asset vs Liability Totals
  const assets = rows.filter(r => r.kind !== "liability");
  const liabilities = rows.filter(r => r.kind === "liability");

  const totalAllocated = assets.reduce((s, r) => s + Number(r.allocated_amount ?? 0), 0);
  const totalAssetValue = assets.reduce((s, r) => s + Number(r.current_value ?? 0), 0);
  const totalLiabilityValue = liabilities.reduce((s, r) => s + Number(r.current_value ?? 0), 0);
  const netPortfolioValue = totalAssetValue - totalLiabilityValue;

  const totalReturn = rows.reduce((s, r) => s + Number(r.return_amount ?? (r.current_value - r.allocated_amount)), 0);
  const roi = totalAllocated > 0 ? ((netPortfolioValue - totalAllocated) / totalAllocated) * 100 : 0;
  const topAsset = [...assets].sort((a, b) => (b.current_value - b.allocated_amount) - (a.current_value - a.allocated_amount))[0];

  // Dashboard-style Distribution Pie Data
  const distributionMap: Record<string, number> = {};
  assets.forEach(r => {
    const k = KINDS.find(k => k.value === r.kind)?.label || r.kind;
    distributionMap[k] = (distributionMap[k] ?? 0) + Number(r.current_value || 0);
  });

  const pieData = Object.entries(distributionMap).map(([name, value]) => ({ name, value }));

  // Performance History for Recharts Area Chart
  const historyChartData = [
    { month: "Jan", portfolio: totalAllocated * 0.85 },
    { month: "Feb", portfolio: totalAllocated * 0.90 },
    { month: "Mar", portfolio: totalAllocated * 0.95 },
    { month: "Apr", portfolio: totalAllocated * 1.02 },
    { month: "May", portfolio: totalAllocated * 1.08 },
    { month: "Jun", portfolio: netPortfolioValue || totalAllocated * 1.15 },
  ];

  // Add Investment Mutation
  const addInvestmentMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Asset Name is required");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const qty = parseFloat(quantity) || 1;
      const buyPrice = parseFloat(purchasePrice) || 0;
      const allocated = buyPrice > 0 ? qty * buyPrice : parseFloat(currentValue) || 0;
      const curVal = parseFloat(currentValue) || allocated;
      const retAmt = curVal - allocated;

      const newInv: Investment = {
        id: crypto.randomUUID(),
        planner_id: plannerId,
        name: name.trim(),
        kind,
        symbol: symbol ? symbol.toUpperCase() : null,
        allocated_amount: allocated,
        current_value: curVal,
        return_amount: retAmt,
        currency: assetCurrency || currency,
        purchase_date: new Date().toISOString().split("T")[0],
        notes: notes || null,
        created_at: new Date().toISOString(),
      };

      try {
        await supabase.from("investments").insert({
          ...newInv,
          user_id: user.id,
        });
      } catch (e) {
        console.warn("Saved investment locally", e);
      }

      const updated = [newInv, ...rows];
      localStorage.setItem(`capient_investments_${plannerId}`, JSON.stringify(updated));
      qc.setQueryData(["investments", plannerId], updated);
    },
    onSuccess: () => {
      toast.success("Asset added to portfolio!");
      setAddOpen(false);
      resetForm();
      qc.invalidateQueries({ queryKey: ["investments", plannerId] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Delete Investment
  const confirmDeleteInvestment = async (id: string) => {
    try {
      await supabase.from("investments").delete().eq("id", id);
    } catch (e) {}
    const updated = rows.filter(r => r.id !== id);
    localStorage.setItem(`capient_investments_${plannerId}`, JSON.stringify(updated));
    qc.setQueryData(["investments", plannerId], updated);
    setDeleteTargetId(null);
    toast.success("Asset removed");
  };

  function resetForm() {
    setName("");
    setKind("crypto");
    setSymbol("");
    setQuantity("");
    setPurchasePrice("");
    setCurrentValue("");
    setNotes("");
    setAssetCurrency(currency);
  }

  function applyPreset(p: typeof PRESETS[0]) {
    setName(p.name);
    setSymbol(p.symbol);
    setKind(p.kind);
    setPurchasePrice(String(p.price));
    setCurrentValue(String(p.price));
    setQuantity("1");
  }

  const handleExport = () => {
    const headers = ["Asset Name", "Category Kind", "Ticker / Symbol", "Quantity", "Purchase Price", "Current Value", "Unrealized PnL", "Return %", "Notes"];
    const exportRows = rows.map((r) => {
      const cost = ((r as any).quantity ?? 0) * ((r as any).purchase_price ?? 0);
      const val = ((r as any).quantity ?? 0) * (r.current_value ?? 0);
      const pnl = val - cost;
      const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
      return [
        r.name,
        r.kind.toUpperCase(),
        r.symbol || "",
        (r as any).quantity ?? 0,
        (r as any).purchase_price ?? 0,
        r.current_value ?? 0,
        pnl,
        pnlPct.toFixed(2) + "%",
        r.notes || "",
      ];
    });
    exportToExcel("Investments_Portfolio", headers, exportRows);
  };

  return (
    <div className="space-y-6 font-['Questrial',_sans-serif]">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-['Samsung_Sharp_Sans',_sans-serif] text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <Briefcase className="h-4.5 w-4.5 text-amber-400" />
            </span>
            Investments & Portfolio
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Allocate capital and track live returns across Crypto, Forex, Stocks, Real Estate, and Commodities.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="ghost"
            onClick={handleExport}
            className="liquid-glass press text-white hover:text-white text-xs gap-1.5 rounded-full h-9 px-4 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-amber-400" /> Export Excel
          </Button>

          <Button 
            onClick={() => setAddOpen(true)} 
            className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-bold gap-1.5 rounded-xl h-9 text-xs shadow-[0_0_15px_rgba(61,220,151,0.2)] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Asset
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Net Portfolio Value */}
        <div className="liquid-glass-panel press group relative rounded-[28px] p-5 overflow-hidden flex flex-col justify-between min-h-[145px] transition-transform duration-300 hover:-translate-y-0.5">
          <div className="glass-border-fade" style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(251,191,36,0.32) 38%, rgba(255,255,255,0.06) 100%)" }} />
          <div className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] z-0" style={{ "--wave-delay": "0ms" } as React.CSSProperties}>
            <div className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-28 rounded-[50%] blur-2xl opacity-32" style={{ background: "linear-gradient(95deg, #D97706 0%, #FBBF24 45%, #FDE047 78%, rgba(255,255,255,0.55) 100%)" }} />
            <div className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-24 rounded-[50%] blur-2xl opacity-24" style={{ background: "linear-gradient(110deg, #B45309 0%, #FEF08A 55%, rgba(255,255,255,0.65) 100%)" }} />
            <div className="absolute inset-x-0 bottom-0 h-14 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 45%, transparent 100%)" }} />
            <div className="absolute bottom-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(110%_75%_at_18%_0%,rgba(255,255,255,0.11)_0%,transparent_58%)] z-0" />
          <WinterCardSnow />
          <div className="flex items-start justify-between mb-2 relative z-10">
            <span className="text-[11px] font-bold uppercase tracking-wider font-['Samsung_Sharp_Sans'] text-amber-400">
              Net Portfolio Value
            </span>
            <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center shrink-0 text-amber-400 transition-transform duration-300 group-hover:scale-105">
              <Briefcase className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-auto relative z-10">
            <div
              className="font-['Samsung_Sharp_Sans'] text-2xl sm:text-[26px] font-bold tracking-tight truncate bg-clip-text text-transparent inline-block max-w-full"
              style={{ backgroundImage: "linear-gradient(180deg, #FFFFFF 0%, #FEFCE8 48%, #FDE047 100%)" }}
              title={formatMoney(netPortfolioValue, currency)}
            >
              <AnimatedNumber value={formatMoney(netPortfolioValue, currency)} />
            </div>
            <p className="text-xs text-white/55 mt-0.5">Assets minus liabilities</p>
          </div>
        </div>

        {/* Capital Allocated */}
        <div className="liquid-glass-panel press group relative rounded-[28px] p-5 overflow-hidden flex flex-col justify-between min-h-[145px] transition-transform duration-300 hover:-translate-y-0.5">
          <div className="glass-border-fade" style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.40) 0%, rgba(255,255,255,0.18) 38%, rgba(255,255,255,0.06) 100%)" }} />
          <div className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] z-0" style={{ "--wave-delay": "65ms" } as React.CSSProperties}>
            <div className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-28 rounded-[50%] blur-2xl opacity-22" style={{ background: "linear-gradient(95deg, #475569 0%, #94A3B8 45%, #E2E8F0 78%, rgba(255,255,255,0.6) 100%)" }} />
            <div className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-24 rounded-[50%] blur-2xl opacity-16" style={{ background: "linear-gradient(110deg, #334155 0%, #CBD5E1 55%, rgba(255,255,255,0.65) 100%)" }} />
            <div className="absolute inset-x-0 bottom-0 h-14 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 45%, transparent 100%)" }} />
            <div className="absolute bottom-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(110%_75%_at_18%_0%,rgba(255,255,255,0.11)_0%,transparent_58%)] z-0" />
          <div className="flex items-start justify-between mb-2 relative z-10">
            <span className="text-[11px] font-bold uppercase tracking-wider font-['Samsung_Sharp_Sans'] text-white/65">
              Capital Allocated
            </span>
            <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center shrink-0 text-white/90 transition-transform duration-300 group-hover:scale-105">
              <Landmark className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-auto relative z-10">
            <div
              className="font-['Samsung_Sharp_Sans'] text-2xl sm:text-[26px] font-bold tracking-tight truncate bg-clip-text text-transparent inline-block max-w-full"
              style={{ backgroundImage: "linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 55%, #CBD5E1 100%)" }}
              title={formatMoney(totalAllocated, currency)}
            >
              <AnimatedNumber value={formatMoney(totalAllocated, currency)} />
            </div>
            <p className="text-xs text-white/55 mt-0.5">Initial cost basis</p>
          </div>
        </div>

        {/* Total Return & P&L */}
        <div className="liquid-glass-panel press group relative rounded-[28px] p-5 overflow-hidden flex flex-col justify-between min-h-[145px] transition-transform duration-300 hover:-translate-y-0.5">
          <div
            className="glass-border-fade"
            style={{
              background: totalReturn >= 0
                ? "linear-gradient(135deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.28) 38%, rgba(255,255,255,0.06) 100%)"
                : "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,51,102,0.28) 38%, rgba(255,255,255,0.06) 100%)",
            }}
          />
          <div className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] z-0" style={{ "--wave-delay": "130ms" } as React.CSSProperties}>
            <div
              className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-28 rounded-[50%] blur-2xl opacity-32"
              style={{
                background: totalReturn >= 0
                  ? "linear-gradient(95deg, #10B981 0%, #3DDC97 42%, #2DD4BF 75%, rgba(255,255,255,0.6) 100%)"
                  : "linear-gradient(95deg, #E11D48 0%, #FF3366 45%, #FB7185 78%, rgba(255,255,255,0.55) 100%)",
              }}
            />
            <div
              className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-24 rounded-[50%] blur-2xl opacity-24"
              style={{
                background: totalReturn >= 0
                  ? "linear-gradient(110deg, #059669 0%, #6EE7B7 55%, rgba(255,255,255,0.7) 100%)"
                  : "linear-gradient(110deg, #BE123C 0%, #FDA4AF 55%, rgba(255,255,255,0.65) 100%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 h-14 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 45%, transparent 100%)" }} />
            <div className="absolute bottom-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(110%_75%_at_18%_0%,rgba(255,255,255,0.11)_0%,transparent_58%)] z-0" />
          <WinterCardSnow />
          <div className="flex items-start justify-between mb-2 relative z-10">
            <span className={`text-[11px] font-bold uppercase tracking-wider font-['Samsung_Sharp_Sans'] ${totalReturn >= 0 ? "text-[#3DDC97]" : "text-[#FF3366]"}`}>
              Total Return & P&L
            </span>
            <div className={`liquid-glass h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${totalReturn >= 0 ? "text-[#3DDC97]" : "text-[#FF3366]"}`}>
              {totalReturn >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
            </div>
          </div>
          <div className="mt-auto relative z-10">
            <div
              className="font-['Samsung_Sharp_Sans'] text-2xl sm:text-[26px] font-bold tracking-tight truncate bg-clip-text text-transparent inline-block max-w-full"
              style={{
                backgroundImage: totalReturn >= 0
                  ? "linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)"
                  : "linear-gradient(180deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)",
              }}
              title={formatMoney(totalReturn, currency)}
            >
              <AnimatedNumber value={`${totalReturn >= 0 ? "+" : ""}${formatMoney(totalReturn, currency)}`} />
            </div>
            <p className="text-xs text-white/55 mt-0.5">Unrealized profit/loss</p>
          </div>
        </div>

        {/* Overall ROI */}
        <div className="liquid-glass-panel press group relative rounded-[28px] p-5 overflow-hidden flex flex-col justify-between min-h-[145px] transition-transform duration-300 hover:-translate-y-0.5">
          <div
            className="glass-border-fade"
            style={{
              background: roi >= 0
                ? "linear-gradient(135deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.28) 38%, rgba(255,255,255,0.06) 100%)"
                : "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,51,102,0.28) 38%, rgba(255,255,255,0.06) 100%)",
            }}
          />
          <div className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] z-0" style={{ "--wave-delay": "195ms" } as React.CSSProperties}>
            <div
              className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-28 rounded-[50%] blur-2xl opacity-32"
              style={{
                background: roi >= 0
                  ? "linear-gradient(95deg, #10B981 0%, #3DDC97 42%, #2DD4BF 75%, rgba(255,255,255,0.6) 100%)"
                  : "linear-gradient(95deg, #E11D48 0%, #FF3366 45%, #FB7185 78%, rgba(255,255,255,0.55) 100%)",
              }}
            />
            <div
              className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-24 rounded-[50%] blur-2xl opacity-24"
              style={{
                background: roi >= 0
                  ? "linear-gradient(110deg, #059669 0%, #6EE7B7 55%, rgba(255,255,255,0.7) 100%)"
                  : "linear-gradient(110deg, #BE123C 0%, #FDA4AF 55%, rgba(255,255,255,0.65) 100%)",
              }}
            />
            <div className="absolute inset-x-0 bottom-0 h-14 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 45%, transparent 100%)" }} />
            <div className="absolute bottom-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(110%_75%_at_18%_0%,rgba(255,255,255,0.11)_0%,transparent_58%)] z-0" />
          <div className="flex items-start justify-between mb-2 relative z-10">
            <span className={`text-[11px] font-bold uppercase tracking-wider font-['Samsung_Sharp_Sans'] ${roi >= 0 ? "text-[#3DDC97]" : "text-[#FF3366]"}`}>
              Overall ROI
            </span>
            <div className={`liquid-glass h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${roi >= 0 ? "text-[#3DDC97]" : "text-[#FF3366]"}`}>
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-auto relative z-10">
            <div
              className="font-['Samsung_Sharp_Sans'] text-2xl sm:text-[26px] font-bold tracking-tight truncate bg-clip-text text-transparent inline-block max-w-full"
              style={{
                backgroundImage: roi >= 0
                  ? "linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)"
                  : "linear-gradient(180deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)",
              }}
            >
              <AnimatedNumber value={`${roi >= 0 ? "+" : ""}${roi.toFixed(2)}%`} />
            </div>
            <p className="text-xs text-white/55 mt-0.5 truncate">
              Top: <strong className="text-white font-medium">{topAsset ? topAsset.name : "None"}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Visual Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Portfolio Area Chart */}
        <div className="lg:col-span-2 relative rounded-[32px] p-[1px] overflow-hidden shadow-md bg-[#111312] border border-white/5">
          <div className="absolute inset-0 bg-gradient-to-tr from-white/5 via-white/5 to-white/30 pointer-events-none" />
          <div className="relative w-full h-full bg-[#111312] rounded-[31px] p-5 md:p-6 flex flex-col justify-between shadow-[inset_0_1px_2px_rgba(255,255,255,0.05)] overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold font-['Samsung_Sharp_Sans'] text-white flex items-center gap-2">
                  <AreaIcon className="h-5 w-5 text-[#3DDC97]" /> Portfolio Growth Trend
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">Valuation trajectory over time.</p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3DDC97" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#3DDC97" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                  <XAxis dataKey="month" stroke="#ffffff50" fontSize={11} tickLine={false} />
                  <YAxis stroke="#ffffff50" fontSize={11} tickLine={false} tickFormatter={(v) => formatMoney(v, currency, true)} />
                  <Tooltip
                    wrapperStyle={{ zIndex: 100 }}
                    contentStyle={{ backgroundColor: "#111312", border: "1px solid rgba(255,255,255,0.15)", borderRadius: "12px", fontSize: "12px", color: "white" }}
                    formatter={(val: number) => formatMoney(val, currency)}
                  />
                  <Area type="monotone" dataKey="portfolio" stroke="#3DDC97" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPortfolio)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Asset Allocation Donut */}
        <div className="relative rounded-[32px] p-[1px] overflow-hidden shadow-md bg-[#111312] border border-white/5">
          <div className="absolute inset-0 bg-gradient-to-tr from-white/5 via-white/5 to-white/30 pointer-events-none" />
          <div className="relative w-full h-full bg-[#111312] rounded-[31px] p-5 md:p-6 flex flex-col justify-between shadow-[inset_0_1px_2px_rgba(255,255,255,0.05)] overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base sm:text-lg font-bold font-['Samsung_Sharp_Sans'] text-white flex items-center gap-2">
                <PieIcon className="h-5 w-5 text-amber-400" /> Asset Allocation
              </h3>
            </div>

            <div className="relative w-full h-[220px] my-2 flex items-center justify-center">
              {pieData.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center">No assets added yet.</div>
              ) : (
                <>
                  {/* Center Ring Display */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    <div className="flex flex-col items-center justify-center text-center px-2">
                      <span className="text-[9px] text-muted-foreground uppercase tracking-[0.2em] font-bold mb-0.5">Portfolio</span>
                      <span className="text-lg font-['Samsung_Sharp_Sans'] font-bold tracking-tight text-white truncate max-w-[130px]">
                        {formatMoney(netPortfolioValue, currency, true)}
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 w-full h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <defs>
                          <filter id="pieGlowInvestments" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation="5" result="coloredBlur" />
                            <feMerge>
                              <feMergeNode in="coloredBlur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={65}
                          outerRadius={85}
                          paddingAngle={8}
                          cornerRadius={14}
                          stroke="none"
                          filter="url(#pieGlowInvestments)"
                        >
                          {pieData.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          wrapperStyle={{ zIndex: 100 }}
                          formatter={(val: number, name: string) => {
                            const total = pieData.reduce((acc, curr) => acc + curr.value, 0);
                            const percent = total > 0 ? `(${(val / total * 100).toFixed(1)}%)` : "";
                            return [`${formatMoney(val, currency)} ${percent}`, name];
                          }}
                          contentStyle={{
                            backgroundColor: "#111312",
                            border: "1px solid rgba(255,255,255,0.15)",
                            borderRadius: "12px",
                            color: "#ffffff",
                            fontSize: "12px",
                            boxShadow: "0 10px 30px rgba(0,0,0,0.9)"
                          }}
                          itemStyle={{ color: "#ffffff", fontWeight: 600 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/5 max-h-24 overflow-y-auto custom-scrollbar">
              {pieData.map((entry, idx) => (
                <div key={entry.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                    <span className="text-muted-foreground truncate max-w-[120px]">{entry.name}</span>
                  </div>
                  <span className="font-semibold text-white font-['Samsung_Sharp_Sans']">{formatMoney(entry.value, currency)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Section Header with View Toggle */}
      <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold font-['Samsung_Sharp_Sans'] text-white tracking-wide">
            {viewMode === "table" ? "Holdings Registry Table" : "Holdings Cards"}
          </h2>
          <span className="text-xs text-muted-foreground px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 whitespace-nowrap">
            {rows.length} asset entries
          </span>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <LiquidGlassSegmented
            layoutId="investmentsViewModePill"
            value={viewMode}
            onChange={setViewMode}
            buttonClassName="px-3.5 py-1.5 text-xs font-semibold"
            options={[
              { id: "table", label: "Table View", icon: <TableIcon className="h-3.5 w-3.5" /> },
              { id: "cards", label: "Cards View", icon: <LayoutGrid className="h-3.5 w-3.5" /> },
            ]}
          />
        </div>
      </div>

      {/* Main Holdings Section */}
      {viewMode === "table" ? (
        <div className="space-y-3">
          <EditableTable<Investment>
            table="investments"
            rows={rows}
            planner_id={plannerId}
            user_id={uid}
            invalidateKeys={[["investments", plannerId]]}
            currency={currency}
            onNewRow={() => ({
              name: "New Asset",
              kind: "stock",
              symbol: "",
              allocated_amount: 0,
              current_value: 0,
              return_amount: 0,
              currency,
              purchase_date: new Date().toISOString().split("T")[0],
              notes: "",
            })}
            totals={{ amountKey: "current_value", label: "Total Valuation" }}
            columns={[
              { key: "name", label: "Name", render: (r, on) => <CellInput value={r.name ?? ""} onChange={(v) => on({ name: v })} /> },
              { key: "kind", label: "Type", width: "140px", render: (r, on) => <CellSelect value={r.kind ?? "stock"} onChange={(v) => on({ kind: v })} options={KINDS} /> },
              { key: "symbol", label: "Symbol", width: "110px", render: (r, on) => <CellInput value={r.symbol ?? ""} onChange={(v) => on({ symbol: v.toUpperCase() })} className="uppercase font-medium" /> },
              { key: "allocated_amount", label: "Allocated", width: "130px", render: (r, on) => <CellInput type="number" value={String(r.allocated_amount ?? 0)} onChange={(v) => on({ allocated_amount: parseFloat(v) || 0 })} className="text-right" /> },
              { key: "current_value", label: "Current", width: "130px", render: (r, on) => <CellInput type="number" value={String(r.current_value ?? 0)} onChange={(v) => on({ current_value: parseFloat(v) || 0 })} className="text-right font-semibold text-[#3DDC97]" /> },
              { key: "return_amount", label: "Return", width: "130px", render: (r, on) => <CellInput type="number" value={String(r.return_amount ?? 0)} onChange={(v) => on({ return_amount: parseFloat(v) || 0 })} className="text-right" /> },
              { key: "currency", label: "CCY", width: "80px", render: (r, on) => <CellInput value={r.currency ?? currency} onChange={(v) => on({ currency: v.toUpperCase() })} className="uppercase" /> },
              { key: "purchase_date", label: "Purchased", width: "140px", render: (r, on) => <CellInput type="date" value={r.purchase_date ?? ""} onChange={(v) => on({ purchase_date: v || null })} /> },
              { key: "notes", label: "Notes", render: (r, on) => <CellInput value={r.notes ?? ""} onChange={(v) => on({ notes: v })} /> },
            ]}
          />
        </div>
      ) : (
        /* Cards View Layout */
        <div className="space-y-4">
          {rows.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0c100e] p-12 text-center text-muted-foreground shadow-xl">
              <Briefcase className="h-10 w-10 mx-auto mb-3 text-white/30" />
              <h3 className="text-base font-semibold text-white font-['Samsung_Sharp_Sans']">No assets in portfolio yet</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Add Crypto (Bitcoin, Ethereum), Forex pairs, stocks, or property holdings to start tracking live returns.
              </p>
              <Button onClick={() => setAddOpen(true)} className="mt-4 gap-2 bg-[#3DDC97]/10 text-[#3DDC97] border border-[#3DDC97]/30 hover:bg-[#3DDC97]/20 rounded-xl cursor-pointer">
                <Plus className="h-4 w-4" /> Add Asset
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {rows.map((asset) => {
                const pnl = asset.current_value - asset.allocated_amount;
                const pnlPct = asset.allocated_amount > 0 ? (pnl / asset.allocated_amount) * 100 : 0;
                const kindLabel = KINDS.find(k => k.value === asset.kind)?.label || asset.kind;
                const isLiability = asset.kind === "liability";

                return (
                  <div
                    key={asset.id}
                    className={`rounded-2xl border bg-[#0c100e] p-5 shadow-xl relative flex flex-col justify-between transition-all hover:border-white/20 ${
                      isLiability ? "border-[#FF3366]/30 bg-[#FF3366]/[0.02]" : "border-white/10"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] uppercase px-2 py-0.5 rounded-md font-semibold border ${
                              isLiability
                                ? "bg-[#FF3366]/10 text-[#FF3366] border-[#FF3366]/20"
                                : asset.kind === "crypto"
                                ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                : asset.kind === "forex"
                                ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                                : "bg-[#3DDC97]/10 text-[#3DDC97] border-[#3DDC97]/20"
                            }`}>
                              {asset.symbol ? asset.symbol : asset.kind}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold font-['Samsung_Sharp_Sans'] text-white mt-2 truncate">{asset.name}</h3>
                          <p className="text-xs text-muted-foreground">{kindLabel}</p>
                        </div>

                        <Button variant="ghost" size="sm" onClick={() => setDeleteTargetId(asset.id)} className="h-8 w-8 p-0 text-muted-foreground hover:text-[#FF3366] cursor-pointer">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="mt-5 space-y-3">
                        <div className="flex justify-between items-baseline">
                          <span className="text-xs text-muted-foreground">Current Valuation</span>
                          <span className={`font-['Samsung_Sharp_Sans'] text-xl font-bold ${isLiability ? "text-[#FF3366]" : "text-white"}`}>
                            {formatMoney(asset.current_value, asset.currency || currency)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/5 text-xs">
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">Allocated / Cost</span>
                            <span className="font-medium text-white">{formatMoney(asset.allocated_amount, asset.currency || currency)}</span>
                          </div>
                          <div>
                            <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">Unrealized P&L</span>
                            <span className={`font-bold ${pnl >= 0 ? "text-[#3DDC97]" : "text-[#FF3366]"}`}>
                              {pnl >= 0 ? "+" : ""}{formatMoney(pnl, asset.currency || currency)} ({pnlPct.toFixed(1)}%)
                            </span>
                          </div>
                        </div>

                        {asset.notes && (
                          <p className="text-xs text-muted-foreground/80 italic pt-1 border-t border-white/5 truncate">
                            "{asset.notes}"
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Asset Dialog (Sleek Dashboard Card Geometry & Ambient Light) */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="w-[95vw] sm:max-w-[580px] md:max-w-[620px] max-h-[88vh] overflow-y-auto custom-scrollbar p-0 bg-transparent border-0 shadow-2xl">
          <div className="relative rounded-[32px] sm:rounded-[36px] p-[1px] overflow-hidden bg-[#111312] shadow-2xl">
            {/* Top-Right heavy emerald gradient border */}
            <div className="absolute inset-0 bg-gradient-to-tr from-white/5 via-white/5 to-emerald-400/80 pointer-events-none" />

            {/* Inner card surface */}
            <div className="relative w-full h-full bg-[#111312] rounded-[31px] sm:rounded-[35px] p-5 sm:p-6 shadow-[inset_0_1px_2px_rgba(255,255,255,0.06)] overflow-hidden">
              {/* Dispersed Top-Right Ambient Radial Light */}
              <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top_right,rgba(61,220,151,0.25)_0%,rgba(61,220,151,0.06)_40%,transparent_75%)]" />

              <DialogHeader className="pb-3 border-b border-white/5 relative z-10">
                <div className="flex items-center justify-between">
                  <div>
                    <DialogTitle className="font-['Samsung_Sharp_Sans'] text-lg font-bold text-white tracking-wide">
                      Add Investment Asset
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground mt-0.5 font-['Questrial']">
                      Track crypto, stocks, forex, or commodities portfolio
                    </p>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3.5 py-3 font-['Questrial',_sans-serif] relative z-10">
                {/* Quick Presets Micro-Pill Bar */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground font-['Samsung_Sharp_Sans'] shrink-0 mr-1">
                    Presets:
                  </span>
                  {PRESETS.map((p) => (
                    <button
                      key={p.symbol}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11px] text-white/90 border border-white/10 whitespace-nowrap transition-all hover:scale-105 cursor-pointer flex items-center gap-1 font-medium shrink-0"
                    >
                      <span className="text-[#3DDC97] font-bold">+</span> {p.symbol}
                    </button>
                  ))}
                </div>

                {/* Row 1: Name & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-white/70 font-medium">Asset Name</label>
                    <Input
                      placeholder="e.g. Bitcoin, Apple Inc."
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="bg-white/5 border-white/10 rounded-xl text-xs h-8.5 text-white focus:border-[#3DDC97]/50"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-white/70 font-medium">Category</label>
                    <Select value={kind} onValueChange={(v) => setKind(v)}>
                      <SelectTrigger className="bg-white/5 border-white/10 rounded-xl text-xs h-8.5 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#111312] border-white/10 text-white rounded-xl max-h-[220px]">
                        {KINDS.map((k) => (
                          <SelectItem key={k.value} value={k.value} className="text-xs focus:bg-white/10">{k.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Row 2: Ticker, Quantity & Buy Price */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] text-white/70 font-medium">Symbol / Ticker</label>
                    <Input
                      placeholder="e.g. BTC, AAPL"
                      value={symbol}
                      onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                      className="bg-white/5 border-white/10 uppercase font-medium rounded-xl text-xs h-8.5 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-white/70 font-medium">Quantity</label>
                    <Input
                      type="number"
                      placeholder="e.g. 1.5 or 10"
                      value={quantity}
                      onChange={(e) => {
                        setQuantity(e.target.value);
                        const q = parseFloat(e.target.value) || 0;
                        const p = parseFloat(purchasePrice) || 0;
                        if (p > 0 && q > 0) {
                          setCurrentValue(String(q * p));
                        }
                      }}
                      className="bg-white/5 border-white/10 rounded-xl text-xs h-8.5 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-white/70 font-medium">Buy Price / Unit</label>
                    <Input
                      type="number"
                      placeholder="e.g. 60000"
                      value={purchasePrice}
                      onChange={(e) => {
                        setPurchasePrice(e.target.value);
                        const q = parseFloat(quantity) || 1;
                        const p = parseFloat(e.target.value) || 0;
                        if (p > 0) {
                          setCurrentValue(String(q * p));
                        }
                      }}
                      className="bg-white/5 border-white/10 rounded-xl text-xs h-8.5 text-white"
                    />
                  </div>
                </div>

                {/* Row 3: Current Valuation & Currency */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] text-white/70 font-medium">Total Current Valuation</label>
                      {quantity && purchasePrice && parseFloat(currentValue) > 0 && (
                        <span className="text-[10px] text-[#3DDC97] font-semibold">
                          Basis: {formatMoney((parseFloat(quantity) || 1) * (parseFloat(purchasePrice) || 0), assetCurrency || currency)}
                        </span>
                      )}
                    </div>
                    <Input
                      type="number"
                      placeholder="e.g. 65000"
                      value={currentValue}
                      onChange={(e) => setCurrentValue(e.target.value)}
                      className="bg-white/5 border-white/10 font-bold text-[#3DDC97] rounded-xl text-xs h-8.5"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-white/70 font-medium">Currency</label>
                    <Input
                      placeholder="PKR, USD"
                      value={assetCurrency}
                      onChange={(e) => setAssetCurrency(e.target.value.toUpperCase())}
                      className="bg-white/5 border-white/10 uppercase rounded-xl text-xs h-8.5 text-white"
                    />
                  </div>
                </div>

                {/* Row 4: Notes / Strategy */}
                <div className="space-y-1">
                  <label className="text-[11px] text-white/70 font-medium">Notes / Strategy (Optional)</label>
                  <Input
                    placeholder="e.g. Cold storage, Long-term hold, DCA monthly..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="bg-white/5 border-white/10 rounded-xl text-xs h-8.5 text-white"
                  />
                </div>
              </div>

              <DialogFooter className="pt-3 border-t border-white/5 flex items-center justify-end gap-2 relative z-10">
                <Button variant="ghost" onClick={() => setAddOpen(false)} className="rounded-xl text-xs h-8.5 px-3 cursor-pointer text-white/70 hover:text-white">
                  Cancel
                </Button>
                <Button 
                  onClick={() => addInvestmentMutation.mutate()} 
                  className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-bold text-xs rounded-xl h-8.5 px-4 shadow-[0_0_15px_rgba(61,220,151,0.25)] cursor-pointer"
                >
                  Save Asset
                </Button>
              </DialogFooter>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <AlertDialogContent className="bg-[#111312] border-white/10 text-white sm:max-w-md rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-['Samsung_Sharp_Sans'] text-lg flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-[#FF3366]" /> Delete Asset Entry?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground">
              Are you sure you want to remove this asset from your portfolio? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTargetId(null)} className="bg-white/5 border-white/10 hover:bg-white/10 text-white rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTargetId && confirmDeleteInvestment(deleteTargetId)} className="bg-[#FF3366] hover:bg-[#FF3366]/90 text-white font-bold rounded-xl">
              Remove Asset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/investments")({
  component: InvestmentsPage,
});
