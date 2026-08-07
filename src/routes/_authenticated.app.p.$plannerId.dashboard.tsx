import { useId } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, formatDate } from "@/lib/format";
import {
  AreaChart as RAreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart as RPieChart, Pie, Cell, BarChart as RBarChart, Bar
} from "recharts";
import { Clock, TrendingUp, TrendingDown, Wallet, Activity, Target, PieChart, PiggyBank, Flame, Calendar, Crown, ShieldCheck, Sparkles, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth, startOfYear } from "date-fns";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { WorkspaceType } from "@/lib/workspace-presets";
import PixelCard from "@/components/magic/PixelCard";
import { AdSlot } from "@/components/ad-slot";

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

function KpiCard({ icon: Icon, label, value, compactValue, sub, variant = 'default' }: { icon: React.ElementType; label: string; value: string; compactValue?: string; sub?: string; variant?: 'default' | 'green' | 'red' }) {
  const isGreen = variant === 'green';
  const isRed = variant === 'red';

  return (
    <PixelCard variant={variant} noFocus={true} className="relative overflow-hidden rounded-[24px] md:rounded-[20px] p-6 md:p-5 shadow-lg flex flex-col justify-between min-h-[160px] md:min-h-[120px] transition-all duration-300 bg-[#111312] border border-white/5 hover:bg-[#151716] hover:border-white/10 hover:-translate-y-0.5 hover:shadow-xl group">
      
      {/* Subtle Grid Background */}
      <div className={`absolute inset-0 bg-[size:20px_20px] [mask-image:radial-gradient(ellipse_at_bottom_right,black_20%,transparent_80%)] opacity-50 z-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none hidden md:block ${
        isGreen ? 'bg-[linear-gradient(rgba(61,220,151,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(61,220,151,0.05)_1px,transparent_1px)]' : 
        isRed ? 'bg-[linear-gradient(rgba(255,51,102,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,51,102,0.05)_1px,transparent_1px)]' : 
        'bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)]'}`} />
      
      {/* Top Border Fade (covers top edge, top corners & 15% down left/right sides) */}
      <TopGlowBorder 
        color={isGreen ? "#3DDC97" : isRed ? "#FF3366" : "rgba(255,255,255,0.4)"} 
        glowColor={isGreen ? "#3DDC97" : isRed ? "#FF3366" : "rgba(255,255,255,0.6)"} 
      />

      {/* Glow & Gradients */}
      {isGreen && (
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-48 h-32 bg-[#3DDC97]/20 blur-[50px] rounded-full pointer-events-none z-0 hidden md:block" />
      )}
      {isRed && (
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-48 h-32 bg-[#FF3366]/20 blur-[50px] rounded-full pointer-events-none z-0 hidden md:block" />
      )}
      
      <div className="flex items-start justify-between mb-4 md:mb-4 relative z-10">
        <span className={`text-[12px] md:text-[11px] font-bold uppercase tracking-widest leading-tight w-2/3 ${
          isGreen ? 'bg-gradient-to-b from-[#3DDC97] to-white/40 bg-clip-text text-transparent' : 
          isRed ? 'bg-gradient-to-b from-[#FF3366] to-white/40 bg-clip-text text-transparent' : 
          'text-muted-foreground'}`}>
          {label}
        </span>
        <div className={`p-2.5 md:p-2 rounded-full shadow-inner ml-2 shrink-0 ${
          isGreen ? 'bg-gradient-to-b from-[#3DDC97]/20 to-white/5 text-[#3DDC97]' : 
          isRed ? 'bg-gradient-to-b from-[#FF3366]/20 to-white/5 text-[#FF3366]' : 
          'bg-[#1C201E] text-muted-foreground border border-white/5'}`}>
          <Icon className="h-5 w-5 md:h-4 md:w-4" />
        </div>
      </div>
      <div className="mt-auto">
        {sub && (
          <div className="mb-2 md:mb-1.5 text-[12px] md:text-xs text-muted-foreground/80 flex items-center gap-1.5 relative z-10">
            <Activity className="h-4 w-4 md:h-3.5 md:w-3.5" /> {sub}
          </div>
        )}
        <div className={`text-[24px] md:text-[28px] font-display font-medium tracking-tight truncate relative z-10 ${
          isGreen ? 'bg-gradient-to-b from-[#3DDC97] to-white bg-clip-text text-transparent' : 
          isRed ? 'bg-gradient-to-b from-[#FF3366] to-white bg-clip-text text-transparent' : 
          'text-white'}`} title={value}>
          {compactValue || value}
        </div>
      </div>
    </PixelCard>
  );
}

function DashboardPage() {
  const { plannerId } = Route.useParams();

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
    switch(workspaceType) {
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

  const { data: income = [] } = useQuery({
    queryKey: ["income", plannerId],
    queryFn: async () => (await supabase.from("income_entries").select("*, clients(name)").eq("planner_id", plannerId).order("date", { ascending: false })).data ?? [],
  });
  const { data: expenses = [] } = useQuery({
    queryKey: ["expenses", plannerId],
    queryFn: async () => (await supabase.from("expense_entries").select("*, expense_categories(name, color)").eq("planner_id", plannerId).order("date", { ascending: false })).data ?? [],
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts", plannerId],
    queryFn: async () => (await supabase.from("accounts").select("*").eq("planner_id", plannerId)).data ?? [],
  });
  const { data: invoices = [] } = useQuery({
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

  const { data: urgentRemindersCount = 0 } = useQuery({
    queryKey: ["urgent_calendar_reminders_count", plannerId],
    queryFn: async () => {
      const [{ data: invoices }, { data: loans }, { data: states }] = await Promise.all([
        supabase.from("invoices").select("id, due_date, status").eq("planner_id", plannerId),
        supabase.from("loans" as any).select("id, due_date, remaining_amount").eq("planner_id", plannerId),
        supabase.from("activity_events").select("*").eq("planner_id", plannerId).eq("kind", "notification_state"),
      ]);

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = today.toISOString().split("T")[0];

      const hiddenSet = new Set<string>();
      (states ?? []).forEach((st: any) => {
        const meta = (st.meta as any) || {};
        if (meta.status === "dismissed") {
          hiddenSet.add(st.ref_id);
        } else if (meta.status === "snoozed" && meta.snooze_until && meta.snooze_until > todayStr) {
          hiddenSet.add(st.ref_id);
        }
      });

      let count = 0;

      (invoices ?? []).forEach((inv: any) => {
        if (!hiddenSet.has(`inv_${inv.id}`) && inv.status !== "paid" && inv.due_date) {
          const dt = new Date(inv.due_date);
          dt.setHours(0, 0, 0, 0);
          if (dt.getTime() <= today.getTime() + 7 * 86400000) count++;
        }
      });

      (loans ?? []).forEach((l: any) => {
        if (!hiddenSet.has(`loan_${l.id}`) && l.due_date && Number(l.remaining_amount || 0) > 0) {
          const dt = new Date(l.due_date);
          dt.setHours(0, 0, 0, 0);
          if (dt.getTime() <= today.getTime() + 7 * 86400000) count++;
        }
      });

      return count;
    },
    enabled: !!plannerId,
  });

  const totalNotificationBadgeCount = pendingInvites.length + urgentRemindersCount;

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

  return (
    <div className="relative min-h-[calc(100vh-4rem)]">
      <div className="relative z-10 space-y-6 max-w-[1600px] mx-auto pb-20 pt-4">


        {/* Mobile App Header (Centered Avatar + Welcome) */}
        <div className="flex flex-col items-center text-center md:hidden px-4 pt-6 pb-4">
          <div className="relative mb-4">
            <Avatar className="h-24 w-24 border-2 border-white/10 ring-2 ring-[#101311] shadow-xl">
              <AvatarImage src={profile?.avatar_url || undefined} />
              <AvatarFallback className="bg-[#111312] text-white text-3xl font-medium border border-white/5">
                {(profile?.display_name || "U").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <Button 
              variant="outline" 
              size="icon" 
              asChild 
              className="absolute top-0 -right-2 rounded-full h-8 w-8 z-10 bg-[#1A1A1A]/80 backdrop-blur-md shadow-xl border border-white/10"
            >
              <Link to="/app/p/$plannerId/notifications" params={{ plannerId }}>
                <motion.div
                  animate={{ rotate: [0, -18, 18, -18, 18, 0], scale: [1, 1.1, 1] }}
                  transition={{ repeat: Infinity, repeatDelay: 2.5, duration: 0.7 }}
                >
                  <Bell className="h-4 w-4 text-white" />
                </motion.div>
                {totalNotificationBadgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-[#FF3366] text-white text-[9px] font-bold rounded-full border border-white/20 flex items-center justify-center shadow-md">
                    {totalNotificationBadgeCount}
                  </span>
                )}
              </Link>
            </Button>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-display font-bold tracking-tight text-white mb-1 truncate px-2 w-full max-w-[90vw]">
              Welcome back, {(profile?.display_name && typeof profile.display_name === 'string') ? profile.display_name.split(' ')[0] : "there"}
          </h1>
          <p className="text-sm text-muted-foreground">Snapshot of {planner?.name ?? "your planner"}</p>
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
            <Button 
              variant="outline" 
              size="icon" 
              asChild 
              className="absolute -top-1 -right-1 rounded-full h-9 w-9 z-10 bg-[#1A1A1A]/80 backdrop-blur-md shadow-lg border-white/10 hover:scale-110 transition-transform"
            >
              <Link to="/app/p/$plannerId/notifications" params={{ plannerId }}>
                <motion.div
                  animate={{ rotate: [0, -15, 15, -15, 15, 0] }}
                  transition={{ repeat: Infinity, repeatDelay: 3, duration: 0.6 }}
                >
                  <Bell className="h-4 w-4 text-white" />
                </motion.div>
                {totalNotificationBadgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-[#FF3366] text-white text-[9px] font-bold rounded-full border border-white/20 flex items-center justify-center shadow-md">
                    {totalNotificationBadgeCount}
                  </span>
                )}
              </Link>
            </Button>
          </div>
        </div>

        {/* Dynamic KPI Grids (Tailored per Workspace Type) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mt-2 md:mt-0 font-['Questrial',_sans-serif]">
          <KpiCard 
            icon={TrendingUp} 
            label={labels.income} 
            value={formatMoney(totalIncome, currency)} 
            compactValue={formatMoney(totalIncome, currency, true)} 
            variant="green"
          />
          <KpiCard 
            icon={TrendingDown} 
            label={labels.expenses} 
            value={formatMoney(totalExpenses, currency)} 
            compactValue={formatMoney(totalExpenses, currency, true)} 
            variant="red"
          />
          <KpiCard 
            icon={Sparkles} 
            label={labels.net} 
            value={formatMoney(net, currency)} 
            compactValue={formatMoney(net, currency, true)} 
            sub={net >= 0 ? "In the green" : "In the red"} 
          />
          <KpiCard 
            icon={Wallet} 
            label={labels.wealth} 
            value={formatMoney(balance, currency)} 
            compactValue={formatMoney(balance, currency, true)} 
          />
          <KpiCard 
            icon={PiggyBank} 
            label={labels.thisMonth} 
            value={formatMoney(monthProfit, currency)} 
            compactValue={formatMoney(monthProfit, currency, true)} 
          />
          <KpiCard 
            icon={Calendar} 
            label={labels.avgIncome} 
            value={formatMoney(avgMonthlyIncome, currency)} 
            compactValue={formatMoney(avgMonthlyIncome, currency, true)} 
          />
          <KpiCard 
            icon={ShieldCheck} 
            label={labels.reserve} 
            value={formatMoney(yearIncome * (isPersonalOrStudent ? 0.15 : 0.25), currency)} 
            compactValue={formatMoney(yearIncome * (isPersonalOrStudent ? 0.15 : 0.25), currency, true)} 
          />
          <KpiCard 
            icon={Flame} 
            label={labels.topCat} 
            value={isPersonalOrStudent ? (topCat ? topCat[0] : "None") : String(pendingInvoiceCount)} 
          />
        </div>

        {/* Promotional Ad Space (Controlled via Admin Panel) */}
        <div className="px-4 md:px-0">
          <AdSlot placementId="dashboard_banner" />
        </div>

        <div className="grid lg:grid-cols-3 gap-4 px-4 md:px-0">
          <div className="lg:col-span-2 rounded-[24px] border border-white/5 bg-[#111312] p-5 shadow-lg relative overflow-hidden group">
            {/* Top Border Fade (covers top edge, top corners & 15% down left/right sides) */}
            <TopGlowBorder color="#3DDC97" glowColor="#3DDC97" />
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="font-display font-bold text-white text-lg tracking-wide">HYPER CHARTS</h3>
                <p className="text-xs text-[#3DDC97] uppercase tracking-widest font-semibold mt-1">Cash flow · Bar Charts</p>
              </div>
            </div>
            <div className="h-64 mt-4 relative z-10">
                <ResponsiveContainer>
                  <RBarChart data={cashflow} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barGap={6}>
                    <defs>
                      <linearGradient id="barIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3DDC97" stopOpacity={1}/>
                        <stop offset="100%" stopColor="#3DDC97" stopOpacity={0.2}/>
                      </linearGradient>
                      <linearGradient id="barExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FF3366" stopOpacity={1}/>
                        <stop offset="100%" stopColor="#FF3366" stopOpacity={0.2}/>
                      </linearGradient>
                      <filter id="hyperGlow" x="-50%" y="-50%" width="200%" height="200%">
                        <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                        <feMerge>
                          <feMergeNode in="coloredBlur"/>
                          <feMergeNode in="SourceGraphic"/>
                        </feMerge>
                      </filter>
                    </defs>
                    <XAxis dataKey="month" stroke="rgba(255,255,255,0.3)" fontSize={10} axisLine={false} tickLine={false} dy={10} />
                    <YAxis stroke="rgba(255,255,255,0.3)" fontSize={10} axisLine={false} tickLine={false} dx={-10} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip 
                      formatter={(val: number) => formatMoney(val, currency)}
                      contentStyle={{ backgroundColor: "#111312", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "white" }} 
                      itemStyle={{ color: "white", fontWeight: 600, padding: "2px 0" }}
                      cursor={{ fill: 'rgba(255,255,255,0.02)' }}
                    />
                    <Bar dataKey="income" fill="url(#barIncome)" radius={[4, 4, 0, 0]} barSize={10} filter="url(#hyperGlow)" />
                    <Bar dataKey="expense" fill="url(#barExpense)" radius={[4, 4, 0, 0]} barSize={10} filter="url(#hyperGlow)" />
                  </RBarChart>
                </ResponsiveContainer>
              </div>
          </div>

          <div className="rounded-[24px] border border-white/5 bg-card/40 backdrop-blur-xl p-5 hover:bg-card/60 transition-colors duration-300 shadow-sm flex flex-col justify-between relative overflow-hidden group">
            {/* Top Border Fade (covers top edge, top corners & 15% down left/right sides) */}
            <TopGlowBorder color="#3DDC97" glowColor="#3DDC97" />
            <div>
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-display text-lg">Income vs Expenses</h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/5 text-muted-foreground border border-white/5">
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
                          formatter={(val: number, name: string) => {
                            const percent = totalFinancials > 0 ? ((val / totalFinancials) * 100).toFixed(1) : "0";
                            return [`${formatMoney(val, currency)} (${percent}%)`, name];
                          }}
                          wrapperStyle={{ zIndex: 50 }}
                          contentStyle={{ backgroundColor: "#111312", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", color: "white" }} 
                          itemStyle={{ color: "white", fontWeight: 600, padding: "2px 0" }}
                        />
                      </RPieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Legend displaying both Amount and Percentage without overflow */}
                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/5">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex flex-col justify-between gap-1 overflow-hidden">
                    <div className="flex items-center justify-between w-full min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-2 h-2 rounded-full bg-[#3DDC97] shadow-[0_0_8px_#3DDC97] shrink-0" />
                        <span className="text-xs font-medium text-muted-foreground truncate">Income</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#3DDC97] bg-[#3DDC97]/10 px-1.5 py-0.5 rounded border border-[#3DDC97]/20 shrink-0 ml-1">
                        {incomePercent}%
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white truncate mt-1">
                      {formatMoney(totalIncome, currency, true)}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex flex-col justify-between gap-1 overflow-hidden">
                    <div className="flex items-center justify-between w-full min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="w-2 h-2 rounded-full bg-[#FF3366] shadow-[0_0_8px_#FF3366] shrink-0" />
                        <span className="text-xs font-medium text-muted-foreground truncate">Expenses</span>
                      </div>
                      <span className="text-[11px] font-bold text-[#FF3366] bg-[#FF3366]/10 px-1.5 py-0.5 rounded border border-[#FF3366]/20 shrink-0 ml-1">
                        {expensePercent}%
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white truncate mt-1">
                      {formatMoney(totalExpenses, currency, true)}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="rounded-[24px] md:rounded-2xl border border-white/5 bg-card/40 backdrop-blur-xl p-6 md:p-5 min-h-[160px] md:min-h-0 flex flex-col md:block justify-between hover:bg-card/60 transition-colors duration-300 group shadow-lg md:shadow-none relative overflow-hidden">
            {/* Top Border Fade (covers top edge, top corners & 15% down left/right sides) */}
            <TopGlowBorder color="rgba(255,255,255,0.4)" glowColor="rgba(255,255,255,0.6)" />
            <div>
              <div className="text-[13px] md:text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2"><div className="p-2 md:p-1.5 rounded-xl md:rounded-lg bg-white/5 group-hover:bg-primary/20 group-hover:text-primary transition-colors"><Crown className="h-5 w-5 md:h-3.5 md:w-3.5" /></div> Biggest client</div>
            </div>
            <div>
              <div className="mt-4 text-[22px] md:text-xl font-display font-medium truncate">{biggestClient?.[0] ?? "—"}</div>
              <div className="mt-1 text-sm md:text-sm text-primary truncate">{biggestClient ? formatMoney(biggestClient[1], currency) : "—"}</div>
            </div>
          </div>
          <div className="rounded-[24px] md:rounded-2xl border border-white/5 bg-card/40 backdrop-blur-xl p-6 md:p-5 min-h-[160px] md:min-h-0 flex flex-col md:block justify-between hover:bg-card/60 transition-colors duration-300 group shadow-lg md:shadow-none relative overflow-hidden">
            {/* Top Border Fade (covers top edge, top corners & 15% down left/right sides) */}
            <TopGlowBorder color="rgba(255,255,255,0.4)" glowColor="rgba(255,255,255,0.6)" />
            <div>
              <div className="text-[13px] md:text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2"><div className="p-2 md:p-1.5 rounded-xl md:rounded-lg bg-white/5 group-hover:bg-primary/20 group-hover:text-primary transition-colors"><Flame className="h-5 w-5 md:h-3.5 md:w-3.5" /></div> Highest expense</div>
            </div>
            <div>
              <div className="mt-4 text-[22px] md:text-xl font-display font-medium truncate">{topCat?.[0] ?? "—"}</div>
              <div className="mt-1 text-sm md:text-sm text-primary truncate">{topCat ? formatMoney(topCat[1], currency) : "—"}</div>
            </div>
          </div>
          <div className="rounded-[24px] md:rounded-2xl border border-white/5 bg-card/40 backdrop-blur-xl p-6 md:p-5 min-h-[160px] md:min-h-0 flex flex-col md:block justify-between hover:bg-card/60 transition-colors duration-300 group shadow-lg md:shadow-none relative overflow-hidden">
            {/* Top Border Fade (covers top edge, top corners & 15% down left/right sides) */}
            <TopGlowBorder color="rgba(255,255,255,0.4)" glowColor="rgba(255,255,255,0.6)" />
            <div>
              <div className="text-[13px] md:text-[11px] font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2"><div className="p-2 md:p-1.5 rounded-xl md:rounded-lg bg-white/5 group-hover:bg-primary/20 group-hover:text-primary transition-colors"><Wallet className="h-5 w-5 md:h-3.5 md:w-3.5" /></div> Accounts</div>
            </div>
            <div>
              <div className="mt-4 text-[22px] md:text-xl font-display font-medium truncate">{accounts.length}</div>
              <div className="mt-1 text-sm md:text-sm text-muted-foreground truncate">{formatMoney(balance, currency)} across all</div>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 mt-2 md:mt-0">
          <div className="rounded-2xl md:border md:border-hairline md:bg-card overflow-hidden">
            <div className="px-4 md:px-5 py-2 md:py-4 flex items-center justify-between md:border-b md:border-hairline">
              <h3 className="font-display text-lg md:text-base font-semibold md:font-normal">Transactions</h3>
              <Button variant="ghost" className="md:hidden text-muted-foreground text-sm h-auto p-0">See all</Button>
            </div>
            <div className="flex flex-col gap-2 md:gap-0 px-4 md:px-0 md:divide-y md:divide-hairline">
              {recentTx.length === 0 && <div className="p-6 text-sm text-muted-foreground text-center">No transactions yet</div>}
              {recentTx.map((t, index) => (
                <div key={`${t.kind}-${t.id || index}`} className="md:px-5 py-3 flex items-center justify-between rounded-2xl md:rounded-none bg-white/5 md:bg-transparent px-4 md:hover:bg-elevated">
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

          <div className="hidden md:block rounded-2xl border border-white/5 bg-card/40 backdrop-blur-xl p-5 hover:bg-card/60 transition-colors duration-300 shadow-sm overflow-hidden">
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-display">Recent activity</h3>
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
