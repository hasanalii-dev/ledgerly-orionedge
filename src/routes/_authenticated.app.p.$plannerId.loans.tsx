import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { formatMoney, formatDate } from "@/lib/format";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { 
  Plus, 
  Landmark, 
  ArrowDownRight, 
  ArrowUpRight, 
  Calendar, 
  Trash2, 
  CheckCircle2, 
  CreditCard, 
  AlertCircle, 
  Download, 
  Building2,
  Clock,
  ShieldCheck,
  LayoutGrid,
  Table as TableIcon,
  Pencil,
  Sparkles,
  Search,
  Activity
} from "lucide-react";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/export-excel";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";

type Loan = {
  id: string;
  planner_id: string;
  name: string;
  type: "borrowed" | "lent"; // borrowed = liability (I owe), lent = asset (owed to me)
  counterparty: string; // lender or borrower name
  original_amount: number;
  remaining_amount: number;
  interest_rate: number; // percentage e.g. 5.5
  monthly_payment: number;
  due_date?: string | null;
  status: "active" | "paid_off";
  created_at: string;
};

type FilterTab = "all" | "borrowed" | "lent" | "paid_off";
type ViewMode = "cards" | "table";

// Premium Dashboard KPI Card Component (Matching Dashboard Design & #111312 Surface)
function DashboardKpiCard({ 
  icon: Icon, 
  label, 
  value, 
  compactValue, 
  sub, 
  variant = 'default',
  progress
}: { 
  icon: React.ElementType; 
  label: string; 
  value: string; 
  compactValue?: string; 
  sub?: string; 
  variant?: 'default' | 'green' | 'red';
  progress?: number;
}) {
  const isGreen = variant === 'green';
  const isRed = variant === 'red';

  const rimGradient = isGreen
    ? "linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(61,220,151,0.38) 38%, rgba(255,255,255,0.05) 85%, transparent 100%)"
    : isRed
      ? "linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,51,102,0.38) 38%, rgba(255,255,255,0.05) 85%, transparent 100%)"
      : "linear-gradient(135deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.18) 38%, rgba(255,255,255,0.04) 85%, transparent 100%)";

  const glowGradient = isGreen
    ? "radial-gradient(ellipse 85% 70% at 88% 8%, rgba(61,220,151,0.22) 0%, rgba(16,185,129,0.06) 48%, transparent 78%)"
    : isRed
      ? "radial-gradient(ellipse 85% 70% at 88% 8%, rgba(255,51,102,0.22) 0%, rgba(225,29,72,0.06) 48%, transparent 78%)"
      : "radial-gradient(ellipse 85% 70% at 88% 8%, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 48%, transparent 78%)";

  const iconColor = isGreen ? "text-[#3DDC97]" : isRed ? "text-[#FF3366]" : "text-white/90";

  const labelClass = isGreen
    ? "text-[#3DDC97]"
    : isRed
      ? "text-[#FF3366]"
      : "text-white/65";

  const textGradient = isGreen
    ? "linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)"
    : isRed
      ? "linear-gradient(180deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)"
      : "linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 55%, #CBD5E1 100%)";

  return (
    <div className="liquid-glass-panel press relative rounded-[26px] p-5 overflow-hidden flex flex-col justify-between min-h-[145px] transition-transform duration-300 hover:-translate-y-0.5 group">
      {/* iOS Directional Specular Glass Rim */}
      <div className="glass-border-fade" style={{ background: rimGradient }} />

      {/* Top-Right Ambient Radial Light */}
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[26px] z-0" style={{ background: glowGradient }} />

      <div className="flex items-start justify-between relative z-10">
        <span className={`text-[11px] font-bold uppercase tracking-wider font-['Samsung_Sharp_Sans'] leading-tight max-w-[70%] ${labelClass}`}>
          {label}
        </span>
        <div className={`liquid-glass h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${iconColor}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-auto relative z-10 space-y-1">
        {sub && (
          <div className="text-[11px] sm:text-xs text-white/55 flex items-center gap-1.5 font-['Questrial']">
            <Activity className={`h-3.5 w-3.5 ${isRed ? "text-[#FF3366]" : "text-[#3DDC97]"}`} /> {sub}
          </div>
        )}
        <div
          className="text-[23px] sm:text-[25px] md:text-[27px] lg:text-[28px] font-['Samsung_Sharp_Sans'] font-bold tracking-tight truncate leading-tight bg-clip-text text-transparent inline-block max-w-full"
          style={{ backgroundImage: textGradient }}
          title={value}
        >
          <AnimatedNumber value={compactValue || value} />
        </div>

        {typeof progress === "number" && (
          <div className="w-full bg-white/10 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-[#3DDC97] h-full rounded-full transition-all duration-500 shadow-[0_0_8px_#3DDC97]"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function LoansPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const qc = useQueryClient();

  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [searchQuery, setSearchQuery] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);

  // New Loan Form State
  const [name, setName] = useState("");
  const [type, setType] = useState<"borrowed" | "lent">("borrowed");
  const [counterparty, setCounterparty] = useState("");
  const [originalAmount, setOriginalAmount] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [monthlyPayment, setMonthlyPayment] = useState("");
  const [dueDate, setDueDate] = useState("");

  // Edit Loan Form State
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState<"borrowed" | "lent">("borrowed");
  const [editCounterparty, setEditCounterparty] = useState("");
  const [editOriginalAmount, setEditOriginalAmount] = useState("");
  const [editRemainingAmount, setEditRemainingAmount] = useState("");
  const [editInterestRate, setEditInterestRate] = useState("");
  const [editMonthlyPayment, setEditMonthlyPayment] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "paid_off">("active");

  // Payment Modal Form State
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paySourceAcc, setPaySourceAcc] = useState("");

  // Fetch Loans from Supabase (or fallback to local storage)
  const { data: loans = [] } = useQuery({
    queryKey: ["loans", plannerId],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("loans" as any)
          .select("*")
          .eq("planner_id", plannerId)
          .order("created_at", { ascending: false });
        if (error) throw error;
        localStorage.setItem(`capient_loans_${plannerId}`, JSON.stringify(data));
        return (data || []) as unknown as Loan[];
      } catch (e) {
        const local = localStorage.getItem(`capient_loans_${plannerId}`);
        return local ? (JSON.parse(local) as Loan[]) : [];
      }
    },
  });

  // Fetch Accounts for Payment Source selection
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts", plannerId],
    queryFn: async () => (await supabase.from("accounts").select("id, name, opening_balance").eq("planner_id", plannerId)).data ?? [],
  });

  // Create Loan Mutation
  const createLoanMutation = useMutation({
    mutationFn: async () => {
      if (!name || !originalAmount) throw new Error("Loan name and original amount are required");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const orig = parseFloat(originalAmount) || 0;
      const newLoan: Loan = {
        id: crypto.randomUUID(),
        planner_id: plannerId,
        name,
        type,
        counterparty: counterparty || (type === "borrowed" ? "Bank / Institutional Lender" : "Counterparty"),
        original_amount: orig,
        remaining_amount: orig,
        interest_rate: parseFloat(interestRate) || 0,
        monthly_payment: parseFloat(monthlyPayment) || 0,
        due_date: dueDate || null,
        status: "active",
        created_at: new Date().toISOString(),
      };

      try {
        await (supabase as any).from("loans").insert({
          ...newLoan,
          user_id: user.id,
        });
      } catch (e) {
        console.warn("Saved loan locally", e);
      }

      const updated = [newLoan, ...loans];
      localStorage.setItem(`capient_loans_${plannerId}`, JSON.stringify(updated));
      qc.setQueryData(["loans", plannerId], updated);
    },
    onSuccess: () => {
      toast.success("Debt record added successfully");
      setAddOpen(false);
      resetForm();
      qc.invalidateQueries({ queryKey: ["loans", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Update Loan Mutation
  const updateLoanMutation = useMutation({
    mutationFn: async () => {
      if (!editingLoan) throw new Error("No loan selected for edit");
      if (!editName || !editOriginalAmount) throw new Error("Name and principal amount are required");

      const orig = parseFloat(editOriginalAmount) || 0;
      const rem = parseFloat(editRemainingAmount) || 0;
      const isPaid = rem <= 0 || editStatus === "paid_off";

      const updatedRecord: Loan = {
        ...editingLoan,
        name: editName,
        type: editType,
        counterparty: editCounterparty,
        original_amount: orig,
        remaining_amount: isPaid && editStatus === "paid_off" ? 0 : rem,
        interest_rate: parseFloat(editInterestRate) || 0,
        monthly_payment: parseFloat(editMonthlyPayment) || 0,
        due_date: editDueDate || null,
        status: isPaid ? "paid_off" : "active",
      };

      try {
        await (supabase as any).from("loans").update(updatedRecord).eq("id", editingLoan.id);
      } catch (e) {
        console.warn("Updated loan locally", e);
      }

      const updated = loans.map(l => l.id === editingLoan.id ? updatedRecord : l);
      localStorage.setItem(`capient_loans_${plannerId}`, JSON.stringify(updated));
      qc.setQueryData(["loans", plannerId], updated);
    },
    onSuccess: () => {
      toast.success("Loan record updated successfully");
      setEditOpen(false);
      setEditingLoan(null);
      qc.invalidateQueries({ queryKey: ["loans", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Pay Loan Mutation
  const payLoanMutation = useMutation({
    mutationFn: async () => {
      if (!selectedLoan || !paymentAmount) throw new Error("Enter a valid payment amount");
      const pAmt = parseFloat(paymentAmount) || 0;
      if (pAmt <= 0) throw new Error("Amount must be greater than zero");

      const { data: { user } } = await supabase.auth.getUser();

      const newRemaining = Math.max(0, selectedLoan.remaining_amount - pAmt);
      const isPaidOff = newRemaining === 0;

      if (paySourceAcc && user) {
        if (selectedLoan.type === "borrowed") {
          await supabase.from("expense_entries").insert({
            planner_id: plannerId,
            user_id: user.id,
            account_id: paySourceAcc,
            amount: pAmt,
            description: `Loan Repayment: ${selectedLoan.name}`,
            date: new Date().toISOString().split("T")[0],
          });
        } else {
          await supabase.from("income_entries").insert({
            planner_id: plannerId,
            user_id: user.id,
            account_id: paySourceAcc,
            amount: pAmt,
            description: `Lent Loan Repayment Received: ${selectedLoan.name}`,
            date: new Date().toISOString().split("T")[0],
          });
        }
      }

      try {
        await (supabase as any).from("loans").update({
          remaining_amount: newRemaining,
          status: isPaidOff ? "paid_off" : "active",
        }).eq("id", selectedLoan.id);
      } catch (e) {
        console.warn("Updated loan balance locally", e);
      }

      const updated = loans.map(l => l.id === selectedLoan.id ? { ...l, remaining_amount: newRemaining, status: (isPaidOff ? "paid_off" : "active") as any } : l);
      localStorage.setItem(`capient_loans_${plannerId}`, JSON.stringify(updated));
      qc.setQueryData(["loans", plannerId], updated);
    },
    onSuccess: () => {
      toast.success("Repayment recorded and balances synchronized");
      setPayOpen(false);
      setPaymentAmount("");
      setPaySourceAcc("");
      qc.invalidateQueries({ queryKey: ["loans", plannerId] });
      qc.invalidateQueries({ queryKey: ["accounts", plannerId] });
      qc.invalidateQueries({ queryKey: ["account_balances", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Delete Loan handler
  const confirmDeleteLoan = async (id: string) => {
    try {
      await (supabase as any).from("loans").delete().eq("id", id);
    } catch (e) {}
    const updated = loans.filter(l => l.id !== id);
    localStorage.setItem(`capient_loans_${plannerId}`, JSON.stringify(updated));
    qc.setQueryData(["loans", plannerId], updated);
    setDeleteTargetId(null);
    toast.success("Record removed from ledger");
  };

  const handleOpenEdit = (loan: Loan) => {
    setEditingLoan(loan);
    setEditName(loan.name);
    setEditType(loan.type);
    setEditCounterparty(loan.counterparty);
    setEditOriginalAmount(String(loan.original_amount || 0));
    setEditRemainingAmount(String(loan.remaining_amount || 0));
    setEditInterestRate(String(loan.interest_rate || 0));
    setEditMonthlyPayment(String(loan.monthly_payment || 0));
    setEditDueDate(loan.due_date || "");
    setEditStatus(loan.status);
    setEditOpen(true);
  };

  function resetForm() {
    setName("");
    setType("borrowed");
    setCounterparty("");
    setOriginalAmount("");
    setInterestRate("");
    setMonthlyPayment("");
    setDueDate("");
  }

  // Analytics & Calculations
  const borrowedLoans = loans.filter(l => l.type === "borrowed");
  const lentLoans = loans.filter(l => l.type === "lent");

  const totalBorrowedOwed = borrowedLoans.reduce((s, l) => s + Number(l.remaining_amount || 0), 0);
  const totalLentOutstanding = lentLoans.reduce((s, l) => s + Number(l.remaining_amount || 0), 0);
  const monthlyDebtService = borrowedLoans.filter(l => l.status === "active").reduce((s, l) => s + Number(l.monthly_payment || 0), 0);

  const totalBorrowedOriginal = borrowedLoans.reduce((s, l) => s + Number(l.original_amount || 0), 0);
  const totalPaidOff = totalBorrowedOriginal > 0 ? ((totalBorrowedOriginal - totalBorrowedOwed) / totalBorrowedOriginal) * 100 : 100;

  // Filtered List
  const filteredLoans = loans.filter(l => {
    const matchesSearch = l.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          l.counterparty.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (filterTab === "borrowed") return l.type === "borrowed" && l.status !== "paid_off";
    if (filterTab === "lent") return l.type === "lent" && l.status !== "paid_off";
    if (filterTab === "paid_off") return l.status === "paid_off";
    return true;
  });

  const handleExport = () => {
    const headers = ["Loan / Debt Name", "Classification", "Counterparty", "Original Principal", "Remaining Balance", "Interest (APR %)", "Monthly Debt Service", "Due Date", "Status"];
    const exportRows = loans.map((l) => [
      l.name,
      l.type === "borrowed" ? "Liability (Owed)" : "Asset (Receivable)",
      l.counterparty,
      l.original_amount ?? 0,
      l.remaining_amount ?? 0,
      l.interest_rate ?? 0,
      l.monthly_payment ?? 0,
      l.due_date ?? "",
      l.status === "paid_off" ? "Paid Off" : "Active",
    ]);
    exportToExcel("Loans_and_Debts_Registry", headers, exportRows);
  };

  return (
    <div className="space-y-7 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-['Samsung_Sharp_Sans',_sans-serif] text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <Landmark className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            Loans & Liabilities
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 font-['Questrial',_sans-serif]">
            Consolidated tracking for debt amortization, credit facilities, and loan receivables.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto font-sans">
          <Button
            variant="ghost"
            onClick={handleExport}
            className="liquid-glass press text-white hover:text-white font-sans text-xs gap-2 rounded-full px-4 transition-all"
          >
            <Download className="h-3.5 w-3.5 text-[#3DDC97]" /> Export Excel
          </Button>

          <Button 
            onClick={() => setAddOpen(true)} 
            className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs gap-2 rounded-xl shadow-[0_0_20px_rgba(61,220,151,0.25)] transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Debt / Facility
          </Button>
        </div>
      </div>

      {/* 4 Dashboard-Style KPI Cards with #111312 Surface & Ambient Glow */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* 1. Total Liabilities (Red/Rose Gradient Variant) */}
        <DashboardKpiCard 
          icon={ArrowDownRight}
          label="Total Liabilities"
          value={formatMoney(totalBorrowedOwed, currency)}
          sub={`${borrowedLoans.filter(l => l.status === "active").length} active debts`}
          variant="red"
        />

        {/* 2. Loan Receivables (Green/Emerald Gradient Variant) */}
        <DashboardKpiCard 
          icon={ArrowUpRight}
          label="Loan Receivables"
          value={formatMoney(totalLentOutstanding, currency)}
          sub={`${lentLoans.filter(l => l.status === "active").length} active lent`}
          variant="green"
        />

        {/* 3. Monthly Debt Service (Default Platinum/Obsidian Variant) */}
        <DashboardKpiCard 
          icon={Clock}
          label="Monthly Debt Service"
          value={formatMoney(monthlyDebtService, currency)}
          sub="Monthly run-rate"
          variant="default"
        />

        {/* 4. Amortization Progress (Green Gradient Variant with Progress Track) */}
        <DashboardKpiCard 
          icon={ShieldCheck}
          label="Amortization Progress"
          value={`${totalPaidOff.toFixed(1)}%`}
          sub="Debt payoff rate"
          variant="green"
          progress={totalPaidOff}
        />
      </div>

      {/* Tabs & View Mode Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 border-b border-white/5 pb-3">
        {/* Category Tabs */}
        <LiquidGlassSegmented
          layoutId="loansFilterTabPill"
          value={filterTab}
          onChange={setFilterTab}
          scrollable
          buttonClassName="px-3.5 py-1.5 font-['Samsung_Sharp_Sans'] font-bold"
          options={[
            { id: "all", label: "All Records", count: loans.length },
            { id: "borrowed", label: "Liabilities (I Owe)", count: borrowedLoans.filter(l => l.status !== "paid_off").length },
            { id: "lent", label: "Receivables (Lent)", count: lentLoans.filter(l => l.status !== "paid_off").length },
            { id: "paid_off", label: "Fully Settled", count: loans.filter(l => l.status === "paid_off").length },
          ].map((tab) => {
            const isActive = filterTab === tab.id;
            return {
              id: tab.id as FilterTab,
              label: tab.label,
              badge: (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${isActive ? "bg-[#3DDC97]/15 text-[#3DDC97]" : "bg-white/[0.06] text-white/55"}`}>
                  {tab.count}
                </span>
              ),
            };
          })}
        />

        {/* Search & View Switcher */}
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input 
              placeholder="Search facility or counterparty..." 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)} 
              className="bg-[#0c100e] border-white/10 rounded-full pl-9 h-9 text-xs text-white w-48 sm:w-56"
            />
          </div>

          {/* View Mode Toggle */}
          <LiquidGlassSegmented
            layoutId="loansViewModePill"
            value={viewMode}
            onChange={setViewMode}
            buttonClassName="p-2"
            options={[
              { id: "cards", label: <span className="sr-only">Card View</span>, icon: <LayoutGrid className="h-4 w-4" />, title: "Card View" },
              { id: "table", label: <span className="sr-only">Table View</span>, icon: <TableIcon className="h-4 w-4" />, title: "Table View" },
            ]}
          />
        </div>
      </div>

      {/* Main Content Area: Cards View or Table View in #111312 Surface */}
      {filteredLoans.length === 0 ? (
        <div className="rounded-[28px] border border-white/10 bg-[#111312] p-12 text-center text-muted-foreground shadow-2xl font-sans">
          <Landmark className="h-10 w-10 mx-auto mb-3 text-white/20" />
          <h3 className="text-base font-bold text-white font-['Samsung_Sharp_Sans']">No records matching filter</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto font-['Questrial']">
            {loans.length === 0 
              ? "Track credit facilities, mortgages, term loans, or money lent to counterparties."
              : "Try selecting a different filter tab or search term above to view other records."}
          </p>
          {loans.length === 0 && (
            <Button 
              onClick={() => setAddOpen(true)} 
              className="mt-4 gap-2 bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-xl"
            >
              <Plus className="h-4 w-4" /> Add First Debt Facility
            </Button>
          )}
        </div>
      ) : viewMode === "cards" ? (
        /* 1. CARDS VIEW WITH CLEAN TYPOGRAPHY (NO VIBE-CODED PILLS) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5 font-sans">
          {filteredLoans.map((loan) => {
            const isBorrowed = loan.type === "borrowed";
            const progress = loan.original_amount > 0 ? ((loan.original_amount - loan.remaining_amount) / loan.original_amount) * 100 : 100;
            const isPaid = loan.remaining_amount === 0 || loan.status === "paid_off";

            return (
              <div
                key={loan.id}
                className={`rounded-[26px] border bg-[#111312] p-5 shadow-2xl relative flex flex-col justify-between transition-all font-sans group overflow-hidden ${
                  isPaid 
                    ? "border-[#3DDC97]/25 hover:border-[#3DDC97]/40" 
                    : isBorrowed
                    ? "border-white/10 hover:border-white/20"
                    : "border-white/10 hover:border-[#3DDC97]/30"
                }`}
              >
                {/* Subtle Top-Right Ambient Radial Light */}
                <div 
                  className={`absolute top-0 right-0 w-36 h-36 rounded-full blur-3xl pointer-events-none ${
                    isPaid ? 'bg-[#3DDC97]/10' : isBorrowed ? 'bg-white/5' : 'bg-[#3DDC97]/8'
                  }`} 
                />

                <div className="relative z-10">
                  {/* Top Row: Clean Monospace Type Label & Action Buttons */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono tracking-wider uppercase text-white/40 font-semibold">
                          {isBorrowed ? "Liability" : "Receivable"}
                        </span>
                        {isPaid && (
                          <span className="text-[11px] font-mono tracking-wider uppercase text-[#3DDC97] font-semibold flex items-center gap-1">
                            • Settled
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-bold font-['Samsung_Sharp_Sans'] text-white mt-1.5 tracking-tight truncate">
                        {loan.name}
                      </h3>
                      <p className="text-xs text-muted-foreground font-['Questrial'] flex items-center gap-1.5 mt-0.5">
                        <Building2 className="h-3.5 w-3.5 text-white/30" />
                        <span>{loan.counterparty}</span>
                      </p>
                    </div>

                    {/* Edit & Delete Action Buttons */}
                    <div className="flex items-center gap-1.5">
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleOpenEdit(loan)} 
                        className="h-8 w-8 p-0 text-white/40 hover:text-white hover:bg-white/5 rounded-xl transition-colors cursor-pointer"
                        title="Edit Facility Details"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => setDeleteTargetId(loan.id)} 
                        className="h-8 w-8 p-0 text-white/40 hover:text-rose-400 hover:bg-rose-400/10 rounded-xl transition-colors cursor-pointer"
                        title="Delete Record"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Balance & Progress */}
                  <div className="mt-5 space-y-3.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-xs text-muted-foreground font-['Questrial']">Outstanding Balance</span>
                      <span className={`font-['Samsung_Sharp_Sans'] text-xl font-bold ${isBorrowed ? "text-white" : "text-[#3DDC97]"}`}>
                        {formatMoney(loan.remaining_amount, currency)}
                      </span>
                    </div>

                    {/* Payoff Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-muted-foreground font-['Questrial']">
                        <span>Original: {formatMoney(loan.original_amount, currency)}</span>
                        <span className="font-mono text-white/80">{progress.toFixed(0)}% Settled</span>
                      </div>
                      <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            isBorrowed 
                              ? "bg-white/60" 
                              : "bg-[#3DDC97] shadow-[0_0_8px_#3DDC97]"
                          }`} 
                          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} 
                        />
                      </div>
                    </div>

                    {/* Details row */}
                    <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/5 text-xs text-muted-foreground">
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Interest Rate</span>
                        <span className="font-['Samsung_Sharp_Sans'] font-medium text-white text-xs mt-0.5 block">
                          {loan.interest_rate > 0 ? `${loan.interest_rate}% APR` : "0% (Interest-Free)"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Monthly Service</span>
                        <span className="font-['Samsung_Sharp_Sans'] font-medium text-white text-xs mt-0.5 block">
                          {loan.monthly_payment > 0 ? formatMoney(loan.monthly_payment, currency) : "Flexible"}
                        </span>
                      </div>
                    </div>

                    {loan.due_date && (
                      <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-muted-foreground font-['Questrial']">
                        <span>Next Settlement Due</span>
                        <span className="text-white/90 font-mono">{loan.due_date}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                {!isPaid && (
                  <div className="mt-5 pt-3 border-t border-white/[0.08] flex items-center justify-end relative z-10">
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedLoan(loan);
                        setPaymentAmount(String(loan.monthly_payment > 0 ? loan.monthly_payment : ""));
                        setPayOpen(true);
                      }}
                      className="w-full gap-2 bg-white/5 hover:bg-white/10 hover:text-white text-white border border-white/10 text-xs font-['Samsung_Sharp_Sans'] font-bold rounded-xl transition-all cursor-pointer h-9"
                    >
                      <CreditCard className="h-3.5 w-3.5 text-[#3DDC97]" />
                      Record Repayment
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* 2. TABLE VIEW WITH CLEAN TYPOGRAPHY */
        <div className="rounded-[28px] border border-white/10 bg-[#111312] shadow-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-white/90 border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-['Samsung_Sharp_Sans'] uppercase tracking-wider text-muted-foreground">
                  <th className="py-4 px-4 font-bold">Facility Name</th>
                  <th className="py-4 px-4 font-bold">Classification</th>
                  <th className="py-4 px-4 font-bold">Counterparty</th>
                  <th className="py-4 px-4 font-bold text-right">Original Principal</th>
                  <th className="py-4 px-4 font-bold text-right">Balance</th>
                  <th className="py-4 px-4 font-bold text-center">APR (%)</th>
                  <th className="py-4 px-4 font-bold text-right">Monthly Service</th>
                  <th className="py-4 px-4 font-bold">Due Date</th>
                  <th className="py-4 px-4 font-bold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLoans.map((loan) => {
                  const isBorrowed = loan.type === "borrowed";
                  const isPaid = loan.remaining_amount === 0 || loan.status === "paid_off";

                  return (
                    <tr key={loan.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-medium font-['Samsung_Sharp_Sans'] text-white">
                        <div className="flex items-center gap-2">
                          <Landmark className="h-3.5 w-3.5 text-[#3DDC97]" />
                          <span>{loan.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] uppercase tracking-wider text-white/60 font-semibold">
                        {isBorrowed ? "Liability" : "Receivable"}
                      </td>
                      <td className="py-3.5 px-4 text-muted-foreground font-['Questrial']">
                        {loan.counterparty}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-muted-foreground">
                        {formatMoney(loan.original_amount, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-['Samsung_Sharp_Sans'] font-bold text-white">
                        {formatMoney(loan.remaining_amount, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono">
                        {loan.interest_rate > 0 ? `${loan.interest_rate}%` : "0%"}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-white/80">
                        {loan.monthly_payment > 0 ? formatMoney(loan.monthly_payment, currency) : "Flexible"}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-muted-foreground">
                        {loan.due_date || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {!isPaid && (
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => {
                                setSelectedLoan(loan);
                                setPaymentAmount(String(loan.monthly_payment > 0 ? loan.monthly_payment : ""));
                                setPayOpen(true);
                              }}
                              className="h-7 px-2 bg-[#3DDC97]/10 hover:bg-[#3DDC97]/20 border-[#3DDC97]/30 text-[#3DDC97] text-[11px] rounded-lg cursor-pointer"
                            >
                              Repay
                            </Button>
                          )}
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleOpenEdit(loan)} 
                            className="h-7 w-7 p-0 text-white/40 hover:text-white cursor-pointer"
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setDeleteTargetId(loan.id)} 
                            className="h-7 w-7 p-0 text-white/40 hover:text-rose-400 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Loan Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md bg-[#111312] border-white/10 text-white font-sans rounded-2xl shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="p-5 pb-3 border-b border-white/10 bg-black/40">
            <DialogTitle className="flex items-center gap-2.5 font-['Samsung_Sharp_Sans'] text-lg text-white">
              <Landmark className="h-5 w-5 text-[#3DDC97]" /> Add Debt or Loan Facility
            </DialogTitle>
          </DialogHeader>
          
          <div className="p-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-medium">Facility / Loan Name</label>
              <Input
                placeholder="e.g. Commercial Line of Credit, Property Mortgage, Equipment Loan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Classification</label>
                <Select value={type} onValueChange={(v: any) => setType(v)}>
                  <SelectTrigger className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111312] border-white/10 text-white text-xs">
                    <SelectItem value="borrowed">Liability (I Owe)</SelectItem>
                    <SelectItem value="lent">Receivable (Money Lent)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Lender / Counterparty</label>
                <Input
                  placeholder="e.g. Silicon Valley Bank, Partner LLC"
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Principal Amount ({currency})</label>
                <Input
                  type="number"
                  placeholder="50000"
                  value={originalAmount}
                  onChange={(e) => setOriginalAmount(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Interest Rate (APR %)</label>
                <Input
                  type="number"
                  placeholder="e.g. 6.5"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Monthly Service ({currency})</label>
                <Input
                  type="number"
                  placeholder="e.g. 1250"
                  value={monthlyPayment}
                  onChange={(e) => setMonthlyPayment(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Next Due Date</label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white px-2"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-white/10 bg-black/20 gap-2">
            <Button variant="ghost" onClick={() => setAddOpen(false)} className="rounded-xl text-xs">
              Cancel
            </Button>
            <Button 
              onClick={() => createLoanMutation.mutate()} 
              className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-xl cursor-pointer"
            >
              Save Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Loan Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md bg-[#111312] border-white/10 text-white font-sans rounded-2xl shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="p-5 pb-3 border-b border-white/10 bg-black/40">
            <DialogTitle className="flex items-center gap-2.5 font-['Samsung_Sharp_Sans'] text-lg text-white">
              <Pencil className="h-5 w-5 text-[#3DDC97]" /> Edit Facility & Terms
            </DialogTitle>
          </DialogHeader>
          
          <div className="p-5 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground font-medium">Facility / Loan Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Classification</label>
                <Select value={editType} onValueChange={(v: any) => setEditType(v)}>
                  <SelectTrigger className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111312] border-white/10 text-white text-xs">
                    <SelectItem value="borrowed">Liability (I Owe)</SelectItem>
                    <SelectItem value="lent">Receivable (Money Lent)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Counterparty</label>
                <Input
                  value={editCounterparty}
                  onChange={(e) => setEditCounterparty(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Original Principal ({currency})</label>
                <Input
                  type="number"
                  value={editOriginalAmount}
                  onChange={(e) => setEditOriginalAmount(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Remaining Balance ({currency})</label>
                <Input
                  type="number"
                  value={editRemainingAmount}
                  onChange={(e) => setEditRemainingAmount(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Interest Rate (APR %)</label>
                <Input
                  type="number"
                  value={editInterestRate}
                  onChange={(e) => setEditInterestRate(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Monthly Service ({currency})</label>
                <Input
                  type="number"
                  value={editMonthlyPayment}
                  onChange={(e) => setEditMonthlyPayment(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Next Due Date</label>
                <Input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white px-2"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Settlement Status</label>
                <Select value={editStatus} onValueChange={(v: any) => setEditStatus(v)}>
                  <SelectTrigger className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111312] border-white/10 text-white text-xs">
                    <SelectItem value="active">Active Amortization</SelectItem>
                    <SelectItem value="paid_off">Fully Settled / Paid Off</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-white/10 bg-black/20 gap-2">
            <Button variant="ghost" onClick={() => setEditOpen(false)} className="rounded-xl text-xs">
              Cancel
            </Button>
            <Button 
              onClick={() => updateLoanMutation.mutate()} 
              className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-xl cursor-pointer"
            >
              Update Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Repayment Dialog */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-md bg-[#111312] border-white/10 text-white font-sans rounded-2xl shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="p-5 pb-3 border-b border-white/10 bg-black/40">
            <DialogTitle className="flex items-center gap-2.5 font-['Samsung_Sharp_Sans'] text-lg text-white">
              <CreditCard className="h-5 w-5 text-[#3DDC97]" /> Record Amortization / Payment
            </DialogTitle>
          </DialogHeader>

          {selectedLoan && (
            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex justify-between items-center text-xs">
                <div>
                  <div className="font-bold text-white font-['Samsung_Sharp_Sans']">{selectedLoan.name}</div>
                  <div className="text-muted-foreground text-[11px]">{selectedLoan.counterparty}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Remaining</div>
                  <div className="text-[#3DDC97] font-['Samsung_Sharp_Sans'] font-bold text-sm">
                    {formatMoney(selectedLoan.remaining_amount, currency)}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Repayment Amount ({currency})</label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="bg-white/5 border-white/10 rounded-xl text-base h-10 text-white font-['Samsung_Sharp_Sans'] font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground font-medium">Source Account (Optional Balance Sync)</label>
                <Select value={paySourceAcc} onValueChange={setPaySourceAcc}>
                  <SelectTrigger className="bg-white/5 border-white/10 rounded-xl text-xs h-9 text-white">
                    <SelectValue placeholder="Select Treasury / Checking Account..." />
                  </SelectTrigger>
                  <SelectContent className="bg-[#111312] border-white/10 text-white text-xs">
                    {accounts.map(acc => (
                      <SelectItem key={acc.id} value={acc.id}>{acc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10.5px] text-muted-foreground mt-1">
                  Selecting an account will automatically post a journal transaction and sync live balances.
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="p-4 border-t border-white/10 bg-black/20 gap-2">
            <Button variant="ghost" onClick={() => setPayOpen(false)} className="rounded-xl text-xs">
              Cancel
            </Button>
            <Button 
              onClick={() => payLoanMutation.mutate()} 
              className="bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-xl cursor-pointer"
            >
              Confirm Settlement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={!!deleteTargetId} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <AlertDialogContent className="bg-[#111312] border-white/10 text-white sm:max-w-md font-sans rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-['Samsung_Sharp_Sans'] text-lg flex items-center gap-2 text-white">
              <AlertCircle className="h-5 w-5 text-rose-400" /> Remove Facility Record?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground font-['Questrial'] mt-1.5 leading-relaxed">
              This action will delete the debt facility from your active workspace tracking. Historical expense entries will remain intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel onClick={() => setDeleteTargetId(null)} className="bg-white/5 border-white/10 hover:bg-white/10 text-white text-xs rounded-xl">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteTargetId && confirmDeleteLoan(deleteTargetId)} className="bg-rose-500 hover:bg-rose-600 text-white font-['Samsung_Sharp_Sans'] font-bold text-xs rounded-xl">
              Delete Record
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/loans")({
  component: LoansPage,
});
