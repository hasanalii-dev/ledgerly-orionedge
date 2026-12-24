import { useEffect, useId, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, formatDate } from "@/lib/format";
import {
  AreaChart as RAreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart as RPieChart, Pie, Cell, ComposedChart, Bar, Line
} from "recharts";
import { Clock, TrendingUp, TrendingDown, Wallet, Activity, Target, PieChart, PiggyBank, Flame, Calendar, Crown, ShieldCheck, Scale, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth, startOfYear } from "date-fns";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { WorkspaceType } from "@/lib/workspace-presets";
import PixelCard from "@/components/magic/PixelCard";
import { AdSlot } from "@/components/ad-slot";
import { haptics } from "@/lib/haptics";
import { useUnreadNotificationCount } from "@/hooks/use-unread-notifications";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { WinterCardSnow } from "@/components/ui/winter-overlay";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/dashboard")({
  component: DashboardPage,
});

const renderFinancialPieLabel = (props: any) => {
  const { cx, cy, midAngle, innerRadius, outerRadius, fill, name } = props;
  const radius = innerRadius + (outerRadius - innerRadius) / 2;
  const x = cx + radius * Math.cos(-midAngle * Math.PI / 180);
  const y = cy + radius * Math.sin(-midAngle * Math.PI / 180);

  const isIncome = name === "Income";

  return (
    <g transform={`translate(${x}, ${y})`} style={{ pointerEvents: 'none' }}>
      <circle cx="0" cy="0" r="13" fill="#050a0a" stroke={fill} strokeWidth="2.5" />
      {isIncome ? (
        <path
          d="M-3 3 L3 -3 M-0.5 -3 L3 -3 M3 -3 L3 0.5"
          stroke={fill}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ) : (
        <path
          d="M3 -3 L-3 3 M0.5 3 L-3 3 M-3 3 L-3 -0.5"
          stroke={fill}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
    </g>
  );
};

function TopGlowBorder({ color = "#ffffff", glowColor = "#ffffff" }: { color?: string; glowColor?: string }) {
  const id = useId();
  return (
    <div className="absolute inset-0 pointer-events-none z-10 rounded-[inherit] overflow-hidden hidden md:block">
      <svg className="w-full h-full block">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={glowColor} stopOpacity="0.9" />
            <stop offset="8%" stopColor={color} stopOpacity="0.4" />
            <stop offset="18%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="2"
          rx="24"
          ry="24"
          className="rounded-[inherit]"
        />
      </svg>
    </div>
  );
}

function CardShimmerOverlay({ delayMs = 0 }: { delayMs?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-[inherit]">
      <div
        className="dashboard-card-shimmer-beam h-full w-4/5 bg-gradient-to-r from-transparent via-[#3DDC97]/35 via-40% to-transparent relative"
        style={{ "--shimmer-delay": `${delayMs}ms` } as React.CSSProperties}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
      </div>
    </div>
  );
}

type IntroPhase = "idle" | "blurIn" | "shimmer" | "welcome" | "done";

function KpiCard({ icon: Icon, label, value, compactValue, sub, variant = 'default', introPhase = 'idle', introIndex = 0 }: { icon: React.ElementType; label: string; value: string; compactValue?: string; sub?: string; variant?: 'default' | 'green' | 'red'; introPhase?: IntroPhase; introIndex?: number }) {
  const isGreen = variant === 'green';
  const isRed = variant === 'red';
  const isFeatured = isGreen || isRed;

  const iconContainer = isGreen
    ? "liquid-glass text-[#3DDC97]"
    : isRed
      ? "liquid-glass text-[#FF3366]"
      : "liquid-glass text-white/90";

  const labelClass = isGreen
    ? "text-[#3DDC97]/95"
    : isRed
      ? "text-[#FF3366]/95"
      : "text-white/60";

  const isIntroActive = introPhase !== "idle" && introPhase !== "done";

  if (!isFeatured) {
    return (
      <div
        onClick={() => haptics.selection()}
        style={isIntroActive ? ({ "--card-delay": `${introIndex * 60}ms` } as React.CSSProperties) : undefined}
        className={`relative rounded-[28px] p-[1px] overflow-hidden shadow-[0_16px_40px_rgba(0,0,0,0.65)] flex flex-col min-h-[145px] md:min-h-[135px] active:scale-[0.98] transition-all duration-150 cursor-pointer select-none group ${isIntroActive ? "dashboard-intro-card" : ""}`}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-white/10 to-transparent md:from-white/30 md:via-white/12 md:to-white/5 pointer-events-none" />
        <div className="relative w-full h-full bg-gradient-to-b from-[#181a1d] via-[#131517] to-[#0d0f10] rounded-[27px] p-5 flex flex-col justify-between overflow-hidden shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.18),inset_0_-1px_1px_rgba(0,0,0,0.5)]">
          {introPhase === "shimmer" && <CardShimmerOverlay delayMs={introIndex * 45} />}
          <div className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />
          <div className="flex items-start justify-between mb-3 relative z-10">
            <span className={`text-[12px] md:text-[11px] font-bold uppercase tracking-widest leading-tight w-2/3 ${labelClass}`}>
              {label}
            </span>
            <div className={`p-2.5 md:p-2 rounded-full ml-2 shrink-0 ${iconContainer}`}>
              <Icon className="h-5 w-5 md:h-4 md:w-4" />
            </div>
          </div>
          <div className="mt-auto relative z-10">
            {sub && (
              <div className="mb-2 md:mb-1.5 text-[12px] md:text-xs text-muted-foreground/80 flex items-center gap-1.5">
                <Activity className="h-4 w-4 md:h-3.5 md:w-3.5" /> {sub}
              </div>
            )}
            <div className="text-[24px] md:text-[28px] text-white font-display font-medium tracking-tight truncate" title={value}>
              <AnimatedNumber value={compactValue || value} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => haptics.selection()}
      style={isIntroActive ? ({ "--card-delay": `${introIndex * 60}ms` } as React.CSSProperties) : undefined}
      className={`liquid-glass-panel press relative rounded-[28px] p-5 overflow-hidden flex flex-col justify-between min-h-[145px] md:min-h-[135px] cursor-pointer select-none group ${isIntroActive ? "dashboard-intro-card" : ""}`}
    >
      {/* iOS Directional Specular Glass Rim */}
      <div
        className="glass-border-fade"
        style={{
          background: isGreen
            ? "linear-gradient(135deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.28) 38%, rgba(255,255,255,0.06) 100%)"
            : "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,51,102,0.28) 38%, rgba(255,255,255,0.06) 100%)",
        }}
      />

      {/* Layered Animated Wave Gradient Background (Refracted Under Glass) */}
      <div
        className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[28px] z-0"
        style={{ "--wave-delay": `${introIndex * 65}ms` } as React.CSSProperties}
      >
        {isGreen ? (
          <>
            <div
              className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-28 rounded-[50%] blur-2xl opacity-32"
              style={{
                background: "linear-gradient(95deg, #10B981 0%, #3DDC97 42%, #2DD4BF 75%, rgba(255,255,255,0.6) 100%)",
              }}
            />
            <div
              className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-24 rounded-[50%] blur-2xl opacity-24"
              style={{
                background: "linear-gradient(110deg, #059669 0%, #6EE7B7 55%, rgba(255,255,255,0.7) 100%)",
              }}
            />
          </>
        ) : (
          <>
            <div
              className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-28 rounded-[50%] blur-2xl opacity-30"
              style={{
                background: "linear-gradient(95deg, #E11D48 0%, #FF3366 45%, #FB7185 78%, rgba(255,255,255,0.55) 100%)",
              }}
            />
            <div
              className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-24 rounded-[50%] blur-2xl opacity-22"
              style={{
                background: "linear-gradient(110deg, #BE123C 0%, #FDA4AF 55%, rgba(255,255,255,0.65) 100%)",
              }}
            />
          </>
        )}
        {/* White Bottom Gradient Mist & Caustic Edge */}
        <div
          className="absolute inset-x-0 bottom-0 h-14 pointer-events-none"
          style={{
            background: "linear-gradient(to top, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 45%, transparent 100%)",
          }}
        />
        <div className="absolute bottom-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
      </div>

      {/* Hover Specular Glint */}
      <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-[radial-gradient(110%_75%_at_18%_0%,rgba(255,255,255,0.11)_0%,transparent_58%)] z-0" />
      <WinterCardSnow />

      {introPhase === "shimmer" && <CardShimmerOverlay delayMs={introIndex * 45} />}

      <div className="flex items-start justify-between mb-3 relative z-10">
        <span className={`text-[12px] md:text-[11px] font-bold uppercase tracking-widest leading-tight w-2/3 ${labelClass}`}>
          {label}
        </span>
        <div className={`p-2.5 md:p-2 rounded-full ml-2 shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconContainer}`}>
          <Icon className="h-5 w-5 md:h-4 md:w-4" />
        </div>
      </div>

      <div className="mt-auto relative z-10">
        {sub && (
          <div className="mb-2 md:mb-1.5 text-[12px] md:text-xs text-white/65 flex items-center gap-1.5">
            <Activity className="h-4 w-4 md:h-3.5 md:w-3.5" /> {sub}
          </div>
        )}
        <div
          className="text-[24px] md:text-[28px] font-display font-medium tracking-tight truncate bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]"
          style={{
            backgroundImage: isGreen
              ? "linear-gradient(155deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)"
              : "linear-gradient(155deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)",
          }}
          title={value}
        >
          <AnimatedNumber value={compactValue || value} />
        </div>
      </div>
    </div>
  );
}

function DashboardPage() {
  const { plannerId } = Route.useParams();
  const [introPhase, setIntroPhase] = useState<IntroPhase>("idle");
  const [cashflowChartMode, setCashflowChartMode] = useState<"bar" | "area">("bar");

  useEffect(() => {
    let matchedFresh = false;
    try {
      const raw = localStorage.getItem("capient_fresh_planner_intro");
      if (raw) {
        let parsedId = raw;
        let ts = Date.now();
        if (raw.startsWith("{")) {
          const parsed = JSON.parse(raw);
          parsedId = parsed?.id;
          ts = Number(parsed?.ts || 0);
        }
        if (parsedId === plannerId && Date.now() - ts < 15000) {
          matchedFresh = true;
        }
      }
    } catch {
      matchedFresh = false;
    }

    if (!matchedFresh) return;

    setIntroPhase("blurIn");
    const tShimmer = window.setTimeout(() => setIntroPhase("shimmer"), 1000);
    const tWelcome = window.setTimeout(() => {
      haptics.success();
      setIntroPhase("welcome");
    }, 2200);
    const tDone = window.setTimeout(() => {
      try {
        localStorage.removeItem("capient_fresh_planner_intro");
      } catch {
        // ignore storage cleanup errors
      }
      setIntroPhase("done");
    }, 5600);

    return () => {
      window.clearTimeout(tShimmer);
      window.clearTimeout(tWelcome);
      window.clearTimeout(tDone);
    };
  }, [plannerId]);

  const { data: planner } = useQuery({
    queryKey: ["planner", plannerId],
    queryFn: async () => {
      const { data } = await supabase.from("planners").select("*").eq("id", plannerId).single();
      if (!data) return null;
      const localConfigs = JSON.parse(localStorage.getItem("capient_planner_configs") || "{}");

      // Prioritize DB stored workspace_type, fallback to local storage or personal
      let effectiveType = data.workspace_type || localConfigs[data.id]?.workspace_type;
      if (!effectiveType) {
        const { data: onboarding } = await supabase.from("user_onboarding").select("workspace_type").eq("id", data.user_id).maybeSingle();
        effectiveType = onboarding?.workspace_type || "personal";
      }

      // Auto-sync missing workspace_type directly into Supabase planners DB table
      if (!data.workspace_type && effectiveType) {
        supabase.from("planners").update({ workspace_type: effectiveType }).eq("id", plannerId).then();
      }

      return {
        ...data,
        workspace_type: effectiveType,
        custom_config: data.custom_config || localConfigs[data.id]?.custom_config || {}
      };
    },
  });
  const currency = planner?.currency ?? "USD";
  const workspaceType = (planner?.workspace_type as WorkspaceType) || "personal";
  const isPersonalOrStudent = workspaceType === "personal" || workspaceType === "student";
  const isFreelancer = workspaceType === "freelancer";

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email };
    },
  });



  const getKpiLabels = () => {
    switch (workspaceType) {
      case "society": return { income: "Event Revenue", expenses: "Event Expenses", net: "Net Funds", wealth: "Treasury Balance", thisMonth: "This Month Funds", avgIncome: "Avg Event Revenue", reserve: "Event Reserve", topCat: "Pending Passes" };
      case "freelancer": return { income: "Client Revenue", expenses: "Project Expenses", net: "Net Profit", wealth: "Current Balance", thisMonth: "This Month Profit", avgIncome: "Avg Monthly Revenue", reserve: "Tax Reserve (Est)", topCat: "Pending Invoices" };
      case "agency": return { income: "Agency Revenue", expenses: "Operating Expenses", net: "Net Cash Flow", wealth: "Current Balance", thisMonth: "This Month Net", avgIncome: "Avg Monthly Revenue", reserve: "Tax Reserve (Est)", topCat: "Pending Invoices" };
      case "smb": return { income: "Business Revenue", expenses: "Operating Expenses", net: "Net Profit", wealth: "Current Balance", thisMonth: "This Month Profit", avgIncome: "Avg Monthly Revenue", reserve: "Tax Reserve (Est)", topCat: "Pending Invoices" };
      case "startup": return { income: "ARR / Revenue", expenses: "Burn Rate", net: "Net Burn", wealth: "Current Balance", thisMonth: "This Month Burn", avgIncome: "Avg Monthly Revenue", reserve: "Emergency Runway", topCat: "Pending Invoices" };
      case "creator": return { income: "Sponsorships & Ads", expenses: "Production Costs", net: "Net Earnings", wealth: "Current Balance", thisMonth: "This Month Net", avgIncome: "Avg Monthly Earnings", reserve: "Tax Reserve (Est)", topCat: "Pending Invoices" };
      case "nonprofit": return { income: "Donations & Grants", expenses: "Program Expenses", net: "Net Funds", wealth: "Current Balance", thisMonth: "This Month Net", avgIncome: "Avg Monthly Donations", reserve: "Operating Reserve", topCat: "Pending Invoices" };
      case "student": return { income: "Allowance / Income", expenses: "Campus Expenses", net: "Net Savings", wealth: "Current Balance", thisMonth: "This Month Savings", avgIncome: "Avg Monthly Income", reserve: "Emergency Reserve", topCat: "Top Category" };
      case "personal":
      default: return { income: "Total Income", expenses: "Total Expenses", net: "Net Savings", wealth: "Current Balance", thisMonth: "This Month Savings", avgIncome: "Avg Monthly Income", reserve: "Emergency Reserve", topCat: "Top Category" };
    }
  };
  const labels = getKpiLabels();

  const { data: income = [], isLoading: isIncomeLoading } = useQuery({
    queryKey: ["income", plannerId],
    queryFn: async () => (await supabase.from("income_entries").select("*, clients(name)").eq("planner_id", plannerId).order("date", { ascending: false })).data ?? [],
  });
  const { data: expenses = [], isLoading: isExpensesLoading } = useQuery({
    queryKey: ["expenses", plannerId],
    queryFn: async () => (await supabase.from("expense_entries").select("*, expense_categories(name, color)").eq("planner_id", plannerId).order("date", { ascending: false })).data ?? [],
  });
  const { data: accounts = [], isLoading: isAccountsLoading } = useQuery({
    queryKey: ["accounts", plannerId],
    queryFn: async () => (await supabase.from("accounts").select("*").eq("planner_id", plannerId)).data ?? [],
  });
  const { data: invoices = [], isLoading: isInvoicesLoading } = useQuery({
    queryKey: ["invoices", plannerId],
    queryFn: async () => (await supabase.from("invoices").select("*").eq("planner_id", plannerId)).data ?? [],
  });
  const { data: activity = [] } = useQuery({
    queryKey: ["activity", plannerId],
    queryFn: async () => (await supabase.from("activity_events").select("*").eq("planner_id", plannerId).order("created_at", { ascending: false }).limit(8)).data ?? [],
  });

  const { data: pendingInvites = [], refetch: refetchInvites } = useQuery({
    queryKey: ["pending_invites", profile?.email],
    queryFn: async () => {
      if (!profile?.email) return [];
      return (await supabase.from("planner_invites").select("*, planners(name)").eq("invitee_email", profile.email).eq("status", "pending")).data ?? [];
    },
    enabled: !!profile?.email,
  });

  const totalNotificationBadgeCount = useUnreadNotificationCount(plannerId, profile?.email);

  const handleInviteAction = async (inviteId: string, action: 'accepted' | 'declined') => {
    const { error } = await supabase.from("planner_invites").update({ status: action }).eq("id", inviteId);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (action === 'accepted') {
      const invite = pendingInvites.find(i => i.id === inviteId);
      if (invite) {
        const { data: { user } } = await supabase.auth.getUser();
        await supabase.from("planner_collaborators").insert({
          planner_id: invite.planner_id,
          user_id: user?.id,
          role: invite.role,
        });
      }
    }
    toast.success(`Invite ${action}`);
    refetchInvites();
  };

  const totalIncome = income.reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalExpenses = expenses.reduce((s, r) => s + Number(r.amount || 0), 0);
  const net = totalIncome - totalExpenses;
  const balance = totalIncome - totalExpenses;

  const yearStart = startOfYear(new Date());
  const monthsSinceYear = Math.max(1, new Date().getMonth() + 1);
  const yearIncome = income.filter((i) => new Date(i.date) >= yearStart).reduce((s, r) => s + Number(r.amount || 0), 0);
  const avgMonthlyIncome = yearIncome / monthsSinceYear;
  const thisMonthStart = startOfMonth(new Date());
  const thisMonthEnd = endOfMonth(new Date());
  const monthIncome = income.filter((i) => new Date(i.date) >= thisMonthStart && new Date(i.date) <= thisMonthEnd).reduce((s, r) => s + Number(r.amount || 0), 0);
  const monthExpenses = expenses.filter((i) => new Date(i.date) >= thisMonthStart && new Date(i.date) <= thisMonthEnd).reduce((s, r) => s + Number(r.amount || 0), 0);
  const monthProfit = monthIncome - monthExpenses;

  const clientTotals: Record<string, number> = {};
  income.forEach((i) => {
    const key = (i as { clients?: { name?: string } }).clients?.name ?? "Unassigned";
    clientTotals[key] = (clientTotals[key] ?? 0) + Number(i.amount || 0);
  });
  const biggestClient = Object.entries(clientTotals).sort((a, b) => b[1] - a[1])[0];

  const catTotals: Record<string, number> = {};
  expenses.forEach((e) => {
    const key = (e as { expense_categories?: { name?: string } }).expense_categories?.name ?? "Uncategorized";
    catTotals[key] = (catTotals[key] ?? 0) + Number(e.amount || 0);
  });
  const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];

  const pendingInvoiceCount = invoices.filter((i) => i.status !== "paid" && i.status !== "cancelled").length;

  const cashflow: { month: string; income: number; expense: number; net: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const d = subMonths(new Date(), 5 - i);
    const start = startOfMonth(d), end = endOfMonth(d);
    const inc = income.filter((x) => new Date(x.date) >= start && new Date(x.date) <= end).reduce((s, r) => s + Number(r.amount || 0), 0);
    const exp = expenses.filter((x) => new Date(x.date) >= start && new Date(x.date) <= end).reduce((s, r) => s + Number(r.amount || 0), 0);
    cashflow.push({ month: format(d, "MMM"), income: inc, expense: exp, net: inc - exp });
  }

  const totalFinancials = totalIncome + totalExpenses;
  const incomePercent = totalFinancials > 0 ? ((totalIncome / totalFinancials) * 100).toFixed(1) : "0.0";
  const expensePercent = totalFinancials > 0 ? ((totalExpenses / totalFinancials) * 100).toFixed(1) : "0.0";

  const overviewPie = [
    { name: "Income", value: totalIncome, color: "#3DDC97" },
    { name: "Expenses", value: totalExpenses, color: "#FF3366" },
  ].filter((item) => item.value > 0);

  const pieColors = ["#3DDC97", "#00E5FF", "#00F0B5", "#FFD166", "#14B8A6", "#10B981", "#06B6D4", "#FBBF24"];
  const expensePie = Object.entries(catTotals).slice(0, 8).map(([name, value]) => ({ name, value }));

  const recentTx = [...income.map((i) => ({ ...i, kind: "income" as const })), ...expenses.map((e) => ({ ...e, kind: "expense" as const }))]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  const introCardClass = introPhase !== "idle" && introPhase !== "done" ? "dashboard-intro-card" : "";
  const firstName =
    profile?.display_name && typeof profile.display_name === "string"
      ? profile.display_name.trim().split(" ")[0]
      : "there";

  return (
    <div className="relative min-h-[calc(100vh-4rem)]">
      {/* First-Time Planner Creation Overlay & Liquid Glass Welcome Message */}
      <AnimatePresence>
        {introPhase === "welcome" && (
          <>
            {/* Smooth translucent black dashboard backdrop */}
            <motion.div
              key="fresh-planner-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-0 z-[115] bg-black/65 backdrop-blur-[6px] pointer-events-none"
            />

            {/* Animated Confetti Burst */}
            <div
              aria-hidden
              className="fixed inset-0 z-[118] flex items-center justify-center overflow-hidden pointer-events-none"
            >
              {Array.from({ length: 24 }).map((_, i) => {
                const colors = ["#3DDC97", "#38BDF8", "#FBBF24", "#FB7185", "#FFFFFF"];
                const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.14;
                const dist = 120 + (i % 5) * 42;
                const dx = Math.cos(angle) * dist;
                const dy = Math.sin(angle) * (dist * 0.65) - 55;
                const isCircle = i % 3 === 0;
                const color = colors[i % colors.length];
                return (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0.2, rotate: 0 }}
                    animate={{
                      opacity: [0, 1, 1, 0],
                      x: [0, dx * 0.72, dx],
                      y: [0, dy, dy + 115],
                      scale: [0.3, 1.08, 0.85],
                      rotate: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
                    }}
                    transition={{
                      duration: 1.9 + (i % 3) * 0.22,
                      delay: 0.04 + (i % 6) * 0.03,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      backgroundColor: color,
                      width: isCircle ? 8 : i % 2 === 0 ? 10 : 7,
                      height: isCircle ? 8 : i % 2 === 0 ? 6 : 12,
                      borderRadius: isCircle ? 9999 : 2,
                    }}
                    className="absolute"
                  />
                );
              })}
            </div>

            {/* Liquid Glass Welcome Banner with optical lensing & Confetti SVG */}
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 pointer-events-none">
              <motion.div
                key="fresh-planner-welcome"
                initial={{ opacity: 0, y: 18, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.94 }}
                transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.9 }}
                className="w-full max-w-md"
              >
                <div
                  className="liquid-glass-bar relative overflow-hidden rounded-[28px] px-5 py-4 flex items-center gap-4 shadow-[0_28px_70px_rgba(0,0,0,0.82)]"
                  style={{
                    backdropFilter: "url(#liquid-lens-bar) blur(14px) saturate(200%) brightness(1.12)",
                    WebkitBackdropFilter: "blur(14px) saturate(200%) brightness(1.12)",
                  }}
                >
                  <div
                    aria-hidden
                    className="glass-border-fade"
                    style={{ background: "radial-gradient(circle at 14% 25%, rgba(255,255,255,0.58) 0%, rgba(255,255,255,0.22) 38%, rgba(255,255,255,0.06) 72%, transparent 100%)" }}
                  />

                  <motion.span
                    animate={{ rotate: [-12, 8, -4, 0], scale: [0.85, 1.12, 1] }}
                    transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="liquid-glass h-11 w-11 rounded-2xl inline-flex items-center justify-center shrink-0 relative z-10"
                  >
                    {/* Festive Confetti SVG (no star SVG) */}
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 19L9.5 7.5L16.5 14.5L5 19Z" fill="#3DDC97" stroke="#3DDC97" strokeWidth="1.5" />
                      <path d="M12.5 5.5C13.5 4 15.5 3.5 16.5 4.5C17.5 5.5 16.5 7.5 18 8.5" stroke="#FBBF24" strokeWidth="1.9" />
                      <path d="M15.5 11.5C17.2 10.8 18.8 11.6 19.5 13.2" stroke="#38BDF8" strokeWidth="1.9" />
                      <circle cx="9.5" cy="4.5" r="1.2" fill="#FB7185" />
                      <rect x="19.2" y="5.8" width="2.4" height="2.4" rx="0.6" transform="rotate(25 19.2 5.8)" fill="#3DDC97" />
                      <circle cx="19" cy="17.5" r="1.2" fill="#FBBF24" />
                    </svg>
                  </motion.span>

                  <div className="min-w-0 relative z-10">
                    <div className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base text-white truncate">
                      Welcome to your new planner, {firstName}
                    </div>
                    <div className="text-xs text-white/75 truncate mt-0.5">
                      {planner?.name ? `${planner.name} is ready` : "Your workspace is ready"}
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      <div className="relative z-10 space-y-6 max-w-[1600px] mx-auto pb-20 pt-4">


        {/* iOS Executive Mobile Header & Liquid Glass Quick Actions */}
        <div className="md:hidden px-4 pt-3 pb-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h1 className="text-3xl sm:text-[34px] font-display font-extrabold tracking-tight text-white leading-tight">
                Hello, {(profile?.display_name && typeof profile.display_name === 'string') ? profile.display_name.split(' ')[0] : "there"}
              </h1>
              <p className="text-[13px] text-white/50 font-medium tracking-wide">
                {planner?.name ?? "Financial Workspace"}
              </p>
            </div>

            {/* Avatar with Animated Ringing Notification Bell directly on it */}
            <div className="relative shrink-0">
              <Avatar className="h-16 w-16 sm:h-[70px] sm:w-[70px] border-2 border-white/20 ring-2 ring-white/10 shadow-xl">
                <AvatarImage src={profile?.avatar_url || undefined} />
                <AvatarFallback className="bg-white/10 text-white text-lg font-semibold">
                  {(profile?.display_name || "U").charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="absolute -top-1 -right-1 z-10">
                <Button
                  variant="ghost"
                  size="icon"
                  asChild
                  className="liquid-glass press rounded-full h-7 w-7 cursor-pointer p-0 border-0"
                  onClick={() => haptics.selection()}
                >
                  <Link to="/app/p/$plannerId/notifications" params={{ plannerId }}>
                    <motion.div
                      animate={{ rotate: [0, -18, 18, -18, 18, 0], scale: [1, 1.12, 1] }}
                      transition={{ repeat: Infinity, repeatDelay: 2.5, duration: 0.7 }}
                      className="flex items-center justify-center w-full h-full"
                    >
                      <Bell className="h-3.5 w-3.5 text-white" />
                    </motion.div>
                  </Link>
                </Button>
                {totalNotificationBadgeCount > 0 && (
                  <span className="pointer-events-none absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#FF3366] text-white text-[9px] leading-none font-bold rounded-full border border-[#0b0e0c] flex items-center justify-center shadow-md tabular-nums z-20">
                    {totalNotificationBadgeCount > 99 ? "99+" : totalNotificationBadgeCount}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions Bar - Clean Dark Liquid Glass Toggles */}
          <div className="grid grid-cols-4 gap-2.5 pt-1 font-['Questrial',_sans-serif]">
            {/* Income Card */}
            <Link
              to="/app/p/$plannerId/monthly"
              params={{ plannerId }}
              onClick={() => haptics.selection()}
              style={{ "--card-delay": "0ms" } as React.CSSProperties}
              className={`press relative p-[1px] rounded-[24px] bg-[linear-gradient(to_bottom,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.20)_25%,transparent_50%)] shadow-[0_8px_24px_rgba(0,0,0,0.6)] group cursor-pointer ${introCardClass}`}
            >
              <div className="relative w-full h-full flex flex-col items-center justify-center py-3 px-1.5 rounded-[23px] bg-[#131516] hover:bg-[#161819] overflow-hidden text-center transition-colors">
                {introPhase === "shimmer" && <CardShimmerOverlay delayMs={0} />}
                <div className="absolute top-0 inset-x-0 h-1/2 rounded-t-[23px] bg-gradient-to-b from-white/[0.04] to-transparent pointer-events-none" />
                <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center text-white mb-1.5 group-hover:scale-105 transition-transform relative z-10">
                  <ArrowDownLeft className="h-4 w-4 stroke-[2]" />
                </div>
                <span className="text-[11.5px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight relative z-10">Income</span>
              </div>
            </Link>

            {/* Expense Card */}
            <Link
              to="/app/p/$plannerId/monthly"
              params={{ plannerId }}
              onClick={() => haptics.selection()}
              style={{ "--card-delay": "45ms" } as React.CSSProperties}
              className={`press relative p-[1px] rounded-[24px] bg-[linear-gradient(to_bottom,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.20)_25%,transparent_50%)] shadow-[0_8px_24px_rgba(0,0,0,0.6)] group cursor-pointer ${introCardClass}`}
            >
              <div className="relative w-full h-full flex flex-col items-center justify-center py-3 px-1.5 rounded-[23px] bg-[#131516] hover:bg-[#161819] overflow-hidden text-center transition-colors">
                {introPhase === "shimmer" && <CardShimmerOverlay delayMs={35} />}
                <div className="absolute top-0 inset-x-0 h-1/2 rounded-t-[23px] bg-gradient-to-b from-white/[0.04] to-transparent pointer-events-none" />
                <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center text-white mb-1.5 group-hover:scale-105 transition-transform relative z-10">
                  <ArrowUpRight className="h-4 w-4 stroke-[2]" />
                </div>
                <span className="text-[11.5px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight relative z-10">Expense</span>
              </div>
            </Link>

            {/* Accounts Card */}
            <Link
              to="/app/p/$plannerId/accounts"
              params={{ plannerId }}
              onClick={() => haptics.selection()}
              style={{ "--card-delay": "90ms" } as React.CSSProperties}
              className={`press relative p-[1px] rounded-[24px] bg-[linear-gradient(to_bottom,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.20)_25%,transparent_50%)] shadow-[0_8px_24px_rgba(0,0,0,0.6)] group cursor-pointer ${introCardClass}`}
            >
              <div className="relative w-full h-full flex flex-col items-center justify-center py-3 px-1.5 rounded-[23px] bg-[#131516] hover:bg-[#161819] overflow-hidden text-center transition-colors">
                {introPhase === "shimmer" && <CardShimmerOverlay delayMs={70} />}
                <div className="absolute top-0 inset-x-0 h-1/2 rounded-t-[23px] bg-gradient-to-b from-white/[0.04] to-transparent pointer-events-none" />
                <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center text-white mb-1.5 group-hover:scale-105 transition-transform relative z-10">
                  <Wallet className="h-4 w-4 stroke-[2]" />
                </div>
                <span className="text-[11.5px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight relative z-10">Accounts</span>
              </div>
            </Link>

            {/* Reports Card */}
            <Link
              to="/app/p/$plannerId/reports"
              params={{ plannerId }}
              onClick={() => haptics.selection()}
              style={{ "--card-delay": "135ms" } as React.CSSProperties}
              className={`press relative p-[1px] rounded-[24px] bg-[linear-gradient(to_bottom,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.20)_25%,transparent_50%)] shadow-[0_8px_24px_rgba(0,0,0,0.6)] group cursor-pointer ${introCardClass}`}
            >
              <div className="relative w-full h-full flex flex-col items-center justify-center py-3 px-1.5 rounded-[23px] bg-[#131516] hover:bg-[#161819] overflow-hidden text-center transition-colors">
                {introPhase === "shimmer" && <CardShimmerOverlay delayMs={105} />}
                <div className="absolute top-0 inset-x-0 h-1/2 rounded-t-[23px] bg-gradient-to-b from-white/[0.04] to-transparent pointer-events-none" />
                <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center text-white mb-1.5 group-hover:scale-105 transition-transform relative z-10">
                  <PieChart className="h-4 w-4 stroke-[2]" />
                </div>
                <span className="text-[11.5px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tracking-tight relative z-10">Reports</span>
              </div>
            </Link>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden md:flex md:items-center justify-between gap-4 md:gap-0 font-['Questrial',_sans-serif]">
          <div className="text-left">
            <h1 className="text-3xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-tight text-white">
              Welcome back, {(profile?.display_name && typeof profile.display_name === 'string') ? profile.display_name.split(' ')[0] : "there"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {workspaceType === ("society" as any) ? `Society Event Management & Treasury — ${planner?.name ?? "Planner"}`
                : workspaceType === ("freelance" as any) || workspaceType === ("freelancer" as any) ? `Freelance Projects & Client Financials — ${planner?.name ?? "Planner"}`
                  : workspaceType === ("agency" as any) ? `Agency Retainers & Client Accounts — ${planner?.name ?? "Planner"}`
                    : workspaceType === ("smb" as any) || workspaceType === ("business" as any) ? `Small Business Financial Suite — ${planner?.name ?? "Planner"}`
                      : workspaceType === ("startup" as any) ? `Startup Runway & Burn Rate — ${planner?.name ?? "Planner"}`
                        : workspaceType === ("creator" as any) ? `Creator Monetization & Expenses — ${planner?.name ?? "Planner"}`
                          : workspaceType === ("nonprofit" as any) ? `Non-Profit Funds & Grants — ${planner?.name ?? "Planner"}`
                            : workspaceType === ("student" as any) ? `Student Budget & Campus Expenses — ${planner?.name ?? "Planner"}`
                              : `Personal Household Budget — ${planner?.name ?? "Planner"}`}
            </p>
          </div>

          <div className="flex items-center relative">
            <Avatar className="h-20 w-20 border-2 border-white/10 ring-2 ring-primary/20 shadow-xl">
              <AvatarImage src={profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-primary/20 text-primary text-3xl font-medium">
                {(profile?.display_name || "U").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="absolute -top-0.5 -right-0.5 z-10">
              <Button
                variant="ghost"
                size="icon"
                asChild
                className="liquid-glass press rounded-full h-8 w-8 hover:scale-110 transition-transform border-0"
              >
                <Link to="/app/p/$plannerId/notifications" params={{ plannerId }}>
                  <motion.div
                    animate={{ rotate: [0, -15, 15, -15, 15, 0] }}
                    transition={{ repeat: Infinity, repeatDelay: 3, duration: 0.6 }}
                  >
                    <Bell className="h-3.5 w-3.5 text-white" />
                  </motion.div>
                </Link>
              </Button>
              {totalNotificationBadgeCount > 0 && (
                <span className="pointer-events-none absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#FF3366] text-white text-[9px] leading-none font-bold rounded-full border border-[#0b0e0c] flex items-center justify-center shadow-md tabular-nums z-20">
                  {totalNotificationBadgeCount > 99 ? "99+" : totalNotificationBadgeCount}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic KPI Grids (Tailored per Workspace Type) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mt-2 md:mt-0 font-['Questrial',_sans-serif]">
          {(isIncomeLoading || isExpensesLoading || isAccountsLoading || isInvoicesLoading) ? (
            Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="rounded-[24px] border border-white/10 bg-[#0c100e] p-4 sm:p-5 space-y-3 h-[126px] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-20 rounded-md" />
                  <Skeleton className="h-8 w-8 rounded-full" />
                </div>
                <Skeleton className="h-7 w-28 rounded-lg" />
              </div>
            ))
          ) : (
            <>
              <KpiCard
                icon={TrendingUp}
                label={labels.income}
                value={formatMoney(totalIncome, currency)}
                compactValue={formatMoney(totalIncome, currency, true)}
                variant="green"
                introPhase={introPhase}
                introIndex={0}
              />
              <KpiCard
                icon={TrendingDown}
                label={labels.expenses}
                value={formatMoney(totalExpenses, currency)}
                compactValue={formatMoney(totalExpenses, currency, true)}
                variant="red"
                introPhase={introPhase}
                introIndex={1}
              />
              <KpiCard
                icon={Scale}
                label={labels.net}
                value={formatMoney(net, currency)}
                compactValue={formatMoney(net, currency, true)}
                sub={net >= 0 ? "In the green" : "In the red"}
                introPhase={introPhase}
                introIndex={2}
              />
              <KpiCard
                icon={Wallet}
                label={labels.wealth}
                value={formatMoney(balance, currency)}
                compactValue={formatMoney(balance, currency, true)}
                introPhase={introPhase}
                introIndex={3}
              />
              <KpiCard
                icon={PiggyBank}
                label={labels.thisMonth}
                value={formatMoney(monthProfit, currency)}
                compactValue={formatMoney(monthProfit, currency, true)}
                introPhase={introPhase}
                introIndex={4}
              />
              <KpiCard
                icon={Calendar}
                label={labels.avgIncome}
                value={formatMoney(avgMonthlyIncome, currency)}
                compactValue={formatMoney(avgMonthlyIncome, currency, true)}
                introPhase={introPhase}
                introIndex={5}
              />
              <KpiCard
                icon={ShieldCheck}
                label={labels.reserve}
                value={formatMoney(yearIncome * (isPersonalOrStudent ? 0.15 : 0.25), currency)}
                compactValue={formatMoney(yearIncome * (isPersonalOrStudent ? 0.15 : 0.25), currency, true)}
                introPhase={introPhase}
                introIndex={6}
              />
              <KpiCard
                icon={Flame}
                label={labels.topCat}
                value={isPersonalOrStudent ? (topCat ? topCat[0] : "None") : String(pendingInvoiceCount)}
                introPhase={introPhase}
                introIndex={7}
              />
            </>
          )}
        </div>

        {/* Promotional Ad Space (Controlled via Admin Panel) */}
        <div className="px-4 md:px-0">
          <AdSlot placementId="dashboard_banner" />
        </div>

        <div className="grid lg:grid-cols-3 gap-4 px-4 md:px-0">
          <div
            style={{ "--card-delay": "360ms" } as React.CSSProperties}
            className={`lg:col-span-2 oneui-liquid-card rounded-[32px] md:rounded-[36px] p-5 md:p-6 overflow-hidden relative group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={260} />}
            {/* Specular top highlight */}
            <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

            <div className="flex flex-wrap items-center justify-between gap-3 mb-2 relative z-10">
              <div>
                <h3 className="font-display font-bold text-white text-lg tracking-wide">HYPER CHARTS</h3>
                <p className="text-xs text-[#3DDC97] uppercase tracking-widest font-semibold mt-1">
                  Cash flow · {cashflowChartMode === "bar" ? "Bar Charts" : "Area Flow"}
                </p>
              </div>
              <LiquidGlassSegmented
                layoutId="dashboardCashflowChartMode"
                value={cashflowChartMode}
                onChange={setCashflowChartMode}
                className="p-0.5"
                buttonClassName="px-3 py-1 text-[11px] font-semibold"
                options={[
                  { id: "bar", label: "Bars" },
                  { id: "area", label: "Area" },
                ]}
              />
            </div>
            <div className="h-64 mt-4 relative z-10">
              <ResponsiveContainer>
                {cashflowChartMode === "bar" ? (
                  <ComposedChart data={cashflow} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barGap={6}>
                    <defs>
                      <linearGradient id="barIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3DDC97" stopOpacity={1} />
                        <stop offset="100%" stopColor="#3DDC97" stopOpacity={0.22} />
                      </linearGradient>
                      <linearGradient id="barExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FF3366" stopOpacity={1} />
                        <stop offset="100%" stopColor="#FF3366" stopOpacity={0.22} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="month" stroke="rgba(255,255,255,0.35)" fontSize={10} axisLine={false} tickLine={false} dy={10} />
                    <YAxis stroke="rgba(255,255,255,0.35)" fontSize={10} axisLine={false} tickLine={false} dx={-10} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="liquid-glass-chart-tooltip px-3.5 py-2.5 min-w-[170px]">
                            <p className="text-[10px] text-white/55 uppercase tracking-widest font-semibold mb-1.5 border-b border-white/10 pb-1">{label}</p>
                            {payload.map((entry: any, i: number) => (
                              <div key={i} className="flex items-center justify-between gap-4 py-0.5 text-xs">
                                <span className="flex items-center gap-1.5 text-white/75 capitalize">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{
                                      backgroundColor:
                                        entry.dataKey === "income"
                                          ? "#3DDC97"
                                          : entry.dataKey === "expense"
                                            ? "#FF3366"
                                            : "#00E5FF",
                                    }}
                                  />
                                  {entry.dataKey === "net" ? "Net" : entry.dataKey}
                                </span>
                                <span className="font-bold text-white tabular-nums">{formatMoney(entry.value, currency)}</span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="income" fill="url(#barIncome)" radius={[6, 6, 2, 2]} barSize={13} background={{ fill: "rgba(255,255,255,0.025)", radius: 6 }} />
                    <Bar dataKey="expense" fill="url(#barExpense)" radius={[6, 6, 2, 2]} barSize={13} background={{ fill: "rgba(255,255,255,0.025)", radius: 6 }} />
                    <Line type="monotone" dataKey="net" stroke="#00E5FF" strokeWidth={2} strokeDasharray="5 3" dot={false} activeDot={{ r: 4.5, fill: "#00E5FF", stroke: "#0c100e", strokeWidth: 2 }} />
                  </ComposedChart>
                ) : (
                  <RAreaChart data={cashflow} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashAreaIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3DDC97" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#3DDC97" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="dashAreaExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FF3366" stopOpacity={0.26} />
                        <stop offset="100%" stopColor="#FF3366" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="month" stroke="rgba(255,255,255,0.35)" fontSize={10} axisLine={false} tickLine={false} dy={10} />
                    <YAxis stroke="rgba(255,255,255,0.35)" fontSize={10} axisLine={false} tickLine={false} dx={-10} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      cursor={{ stroke: 'rgba(255,255,255,0.12)', strokeDasharray: '3 3' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="liquid-glass-chart-tooltip px-3.5 py-2.5 min-w-[160px]">
                            <p className="text-[10px] text-white/55 uppercase tracking-widest font-semibold mb-1.5 border-b border-white/10 pb-1">{label}</p>
                            {payload.map((entry: any, i: number) => (
                              <div key={i} className="flex items-center justify-between gap-4 py-0.5 text-xs">
                                <span className="flex items-center gap-1.5 text-white/75 capitalize">
                                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: entry.dataKey === "income" ? "#3DDC97" : "#FF3366" }} />
                                  {entry.dataKey}
                                </span>
                                <span className="font-bold text-white tabular-nums">{formatMoney(entry.value, currency)}</span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    <Area type="monotone" dataKey="income" stroke="#3DDC97" strokeWidth={2.5} fill="url(#dashAreaIncome)" dot={false} activeDot={{ r: 5, fill: "#3DDC97", stroke: "#0c100e", strokeWidth: 2 }} />
                    <Area type="monotone" dataKey="expense" stroke="#FF3366" strokeWidth={2.5} fill="url(#dashAreaExpense)" dot={false} activeDot={{ r: 5, fill: "#FF3366", stroke: "#0c100e", strokeWidth: 2 }} />
                  </RAreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          <div
            style={{ "--card-delay": "415ms" } as React.CSSProperties}
            className={`oneui-liquid-card rounded-[32px] md:rounded-[36px] p-5 md:p-6 flex flex-col justify-between overflow-hidden relative group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={310} />}
            {/* Specular top highlight */}
            <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

            <div>
              <div className="flex items-center justify-between mb-1 relative z-10">
                <h3 className="font-display text-lg text-white font-bold">Income vs Expenses</h3>
                <span className="liquid-glass text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white/80">
                  Overview
                </span>
              </div>
              <p className="text-xs text-muted-foreground mb-2">Financial distribution & ratio</p>
            </div>

            {overviewPie.length === 0 ? (
              <div className="p-8 text-sm text-muted-foreground text-center border border-dashed border-white/10 rounded-xl my-auto">
                No income or expenses recorded yet
              </div>
            ) : (
              <>
                <div className="relative h-60 my-auto">
                  {/* Center info inside donut */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
                    <div className="absolute w-[130px] h-[130px] rounded-full border-[1.5px] border-white/10" />
                    <div className="flex flex-col items-center justify-center relative text-center">
                      <span className="text-[9px] text-muted-foreground uppercase tracking-[0.2em] font-bold mb-0.5">Net Savings</span>
                      <span className={`text-xl font-display font-bold tracking-tight ${net >= 0 ? "text-[#3DDC97]" : "text-[#FF3366]"}`}>
                        {formatMoney(net, currency, true)}
                      </span>
                    </div>
                  </div>

                  <div className="relative z-10 w-full h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RPieChart>
                        <defs>
                          <filter id="pieGlowDashboard" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation="5" result="coloredBlur" />
                            <feMerge>
                              <feMergeNode in="coloredBlur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                        <Pie
                          data={overviewPie}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={70}
                          outerRadius={88}
                          paddingAngle={6}
                          cornerRadius={10}
                          stroke="none"
                          filter="url(#pieGlowDashboard)"
                          labelLine={false}
                          label={renderFinancialPieLabel}
                        >
                          {overviewPie.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          wrapperStyle={{ zIndex: 50 }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const entry = payload[0];
                            const val = Number(entry.value || 0);
                            const percent = totalFinancials > 0 ? ((val / totalFinancials) * 100).toFixed(1) : "0";
                            return (
                              <div className="liquid-glass-chart-tooltip px-3.5 py-2.5 min-w-[140px]">
                                <div className="flex items-center gap-2 mb-1">
                                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.payload?.color }} />
                                  <span className="text-[11px] font-semibold text-white">{entry.name}</span>
                                </div>
                                <div className="text-xs font-bold text-white tabular-nums">{formatMoney(val, currency)}</div>
                                <div className="text-[10px] text-white/55 mt-0.5">{percent}% of total</div>
                              </div>
                            );
                          }}
                        />
                      </RPieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Clean, sleek financial breakdown */}
                <div className="grid grid-cols-2 gap-4 pt-3.5 border-t border-white/5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3DDC97] shrink-0" />
                        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground truncate">Income</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#3DDC97]">{incomePercent}%</span>
                    </div>
                    <div className="text-base sm:text-lg font-display font-bold text-white tracking-tight">
                      {formatMoney(totalIncome, currency, true)}
                    </div>
                    <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-[#3DDC97] rounded-full transition-all duration-500" style={{ width: `${incomePercent}%` }} />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF3366] shrink-0" />
                        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground truncate">Expenses</span>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#FF3366]">{expensePercent}%</span>
                    </div>
                    <div className="text-base sm:text-lg font-display font-bold text-white tracking-tight">
                      {formatMoney(totalExpenses, currency, true)}
                    </div>
                    <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-[#FF3366] rounded-full transition-all duration-500" style={{ width: `${expensePercent}%` }} />
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div
            style={{ "--card-delay": "460ms" } as React.CSSProperties}
            className={`oneui-liquid-card rounded-[28px] p-5 flex flex-col justify-between min-h-[150px] relative overflow-hidden group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={340} />}
            <div className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
            <div>
              <div className="text-[12px] md:text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-white/5"><Crown className="h-4 w-4 md:h-3.5 md:w-3.5 text-[#3DDC97]" /></div>
                Biggest client
              </div>
            </div>
            <div>
              <div className="mt-2 text-[22px] md:text-xl font-['Samsung_Sharp_Sans'] font-bold text-white truncate">{biggestClient?.[0] ?? "—"}</div>
              <div className="mt-0.5 text-xs text-[#3DDC97] truncate">{biggestClient ? formatMoney(biggestClient[1], currency) : "—"}</div>
            </div>
          </div>

          <div
            style={{ "--card-delay": "505ms" } as React.CSSProperties}
            className={`oneui-liquid-card rounded-[28px] p-5 flex flex-col justify-between min-h-[150px] relative overflow-hidden group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={375} />}
            <div className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
            <div>
              <div className="text-[12px] md:text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-white/5"><Flame className="h-4 w-4 md:h-3.5 md:w-3.5 text-[#FF3366]" /></div>
                Highest expense
              </div>
            </div>
            <div>
              <div className="mt-2 text-[22px] md:text-xl font-['Samsung_Sharp_Sans'] font-bold text-white truncate">{topCat?.[0] ?? "—"}</div>
              <div className="mt-0.5 text-xs text-[#FF3366] truncate">{topCat ? formatMoney(topCat[1], currency) : "—"}</div>
            </div>
          </div>

          <div
            style={{ "--card-delay": "550ms" } as React.CSSProperties}
            className={`oneui-liquid-card rounded-[28px] p-5 flex flex-col justify-between min-h-[150px] relative overflow-hidden group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={410} />}
            <div className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
            <div>
              <div className="text-[12px] md:text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-white/5"><Wallet className="h-4 w-4 md:h-3.5 md:w-3.5 text-white/80" /></div>
                Accounts
              </div>
            </div>
            <div>
              <div className="mt-2 text-[22px] md:text-xl font-['Samsung_Sharp_Sans'] font-bold text-white truncate">{accounts.length}</div>
              <div className="mt-0.5 text-xs text-muted-foreground truncate">{formatMoney(balance, currency)} across all</div>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 mt-2 md:mt-0">
          <div
            style={{ "--card-delay": "595ms" } as React.CSSProperties}
            className={`oneui-liquid-card rounded-[32px] md:rounded-[36px] overflow-hidden relative group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={445} />}
            <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
            <div className="px-5 md:px-6 py-3.5 md:py-4 flex items-center justify-between border-b border-white/5">
              <h3 className="font-display text-lg md:text-base font-semibold text-white">Transactions</h3>
              <Button variant="ghost" className="md:hidden text-muted-foreground text-sm h-auto p-0">See all</Button>
            </div>
            <div className="flex flex-col gap-2 md:gap-0 px-4 md:px-0 md:divide-y md:divide-white/5">
              {recentTx.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">No transactions yet</div>}
              {recentTx.map((t, index) => (
                <div key={`${t.kind}-${t.id || index}`} className="md:px-6 py-3.5 flex items-center justify-between rounded-2xl md:rounded-none bg-white/5 md:bg-transparent px-4 md:hover:bg-white/[0.04] transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`h-11 w-11 md:h-8 md:w-8 rounded-full md:rounded-lg flex items-center justify-center ${t.kind === "income" ? "bg-primary/20 text-primary" : "bg-white/10 text-white"}`}>
                      {t.kind === "income" ? <ArrowDownLeft className="h-5 w-5 md:h-4 md:w-4" /> : <ArrowUpRight className="h-5 w-5 md:h-4 md:w-4" />}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-foreground">{t.description ?? (t.kind === "income" ? "Income" : "Expense")}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{formatDate(t.date)}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-semibold md:font-medium ${t.kind === "income" ? "text-primary" : "text-foreground"}`}>
                      {t.kind === "income" ? "+" : "−"}{formatMoney(t.amount, t.currency)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{ "--card-delay": "640ms" } as React.CSSProperties}
            className={`hidden md:block oneui-liquid-card rounded-[32px] md:rounded-[36px] p-5 md:p-6 overflow-hidden relative group ${introCardClass}`}
          >
            {introPhase === "shimmer" && <CardShimmerOverlay delayMs={480} />}
            <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-display text-white">Recent activity</h3>
            </div>
            <div className="space-y-1">
              {activity.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">Nothing yet</div>}
              {activity.map((a) => (
                <div key={a.id} className="px-3 py-2 -mx-2 flex items-start gap-3 hover:bg-white/5 rounded-xl transition-colors group/item">
                  <div className="p-2 rounded-xl bg-white/5 group-hover/item:bg-primary/20 group-hover/item:text-primary transition-colors shrink-0">
                    <Activity className="h-4 w-4 text-muted-foreground group-hover/item:text-primary transition-colors" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm truncate text-foreground/90 group-hover/item:text-foreground">{a.title}</div>
                    <div className="text-xs text-muted-foreground truncate flex items-center gap-2 mt-0.5">
                      <Clock className="h-3 w-3" /> {formatDate(a.created_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
