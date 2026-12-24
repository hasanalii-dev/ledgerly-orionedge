import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  AreaChart, Area, LineChart, Line,
  ComposedChart, ReferenceLine, LabelList
} from "recharts";
import { formatMoney, formatCompact } from "@/lib/format";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { TrendingUp, TrendingDown, BarChart3, PieChart as PieIcon, Activity, Layers, CandlestickChart, Users } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { WinterCardSnow } from "@/components/ui/winter-overlay";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/charts")({
  component: ChartsPage,
});

const PALETTE = [
  "#3DDC97", "#00E5FF", "#7C3AED", "#FF6B6B", "#FFD166",
  "#14B8A6", "#F472B6", "#06B6D4", "#FBBF24", "#A78BFA"
];

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatShortMonth(ym: string): string {
  if (!ym) return "";
  const m = parseInt(ym.slice(5, 7), 10);
  if (m >= 1 && m <= 12) return SHORT_MONTHS[m - 1];
  return ym.slice(5);
}

/* ── Dark Liquid Glass Tooltip (No Shine) ───────────────────── */
function ChartTooltip({ active, payload, label, currency, valuePrefix }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="liquid-glass-chart-tooltip relative px-4 py-3 min-w-[180px]" style={{ zIndex: 9999 }}>
      <p className="text-[10px] text-white/55 font-semibold uppercase tracking-widest mb-2.5 border-b border-white/10 pb-2">{label}</p>
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-6 py-1">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-[11px] text-white/65 capitalize font-medium">{entry.name}</span>
          </div>
          <span className="text-[11px] font-bold text-white tabular-nums">{valuePrefix}{formatMoney(entry.value, currency, true)}</span>
        </div>
      ))}
    </div>
  );
}

function PieTooltip({ active, payload, currency, total }: any) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : "0";
  return (
    <div className="liquid-glass-chart-tooltip relative px-4 py-3 min-w-[160px]" style={{ zIndex: 9999 }}>
      <div className="flex items-center gap-2 mb-1.5">
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.payload.fill || entry.payload.color }} />
        <span className="text-[11px] font-semibold text-white">{entry.name}</span>
      </div>
      <div className="text-sm font-bold text-white tabular-nums">{formatMoney(entry.value, currency)}</div>
      <div className="text-[10px] text-white/45 mt-0.5 font-medium">{pct}% of total</div>
    </div>
  );
}

function CandlestickTooltip({ active, payload, currency }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="liquid-glass-chart-tooltip relative px-4 py-3 min-w-[200px]" style={{ zIndex: 9999 }}>
      <p className="text-[10px] text-white/55 font-semibold uppercase tracking-widest mb-2 border-b border-white/10 pb-2">{d.month}</p>
      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span className="text-[11px] text-white/55 font-medium">Open (Expenses)</span>
          <span className="text-[11px] font-bold text-[#FF6B6B] tabular-nums">{formatMoney(d.open, currency, true)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[11px] text-white/55 font-medium">Close (Income)</span>
          <span className="text-[11px] font-bold text-[#3DDC97] tabular-nums">{formatMoney(d.close, currency, true)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[11px] text-white/55 font-medium">High</span>
          <span className="text-[11px] font-bold text-white tabular-nums">{formatMoney(d.high, currency, true)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[11px] text-white/55 font-medium">Low</span>
          <span className="text-[11px] font-bold text-white tabular-nums">{formatMoney(d.low, currency, true)}</span>
        </div>
        <div className="border-t border-white/10 pt-1.5 flex justify-between">
          <span className="text-[11px] text-white/55 font-medium">Net</span>
          <span className={`text-[11px] font-bold tabular-nums ${d.close >= d.open ? 'text-[#3DDC97]' : 'text-[#FF6B6B]'}`}>
            {d.close >= d.open ? '+' : ''}{formatMoney(d.close - d.open, currency, true)}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── Donut Label ───────────────────────────────────────────── */
const renderDonutLabel = (props: any) => {
  const { cx, cy, midAngle, outerRadius, fill, name } = props;
  const RADIAN = Math.PI / 180;
  const radius = outerRadius + 24;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text x={x} y={y} fill={fill} textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" fontSize={11} fontWeight={600}>
      {name?.length > 10 ? name.slice(0, 10) + '…' : name}
    </text>
  );
};

/* ── Chart Card Wrapper ────────────────────────────────────── */
function ChartCard({ title, subtitle, icon: Icon, headerExtra, children, className = "" }: { title: string; subtitle: string; icon: React.ElementType; headerExtra?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[26px] border border-white/10 bg-[#0c100e] p-5 md:p-6 relative overflow-hidden group transition-all duration-300 hover:border-white/20 shadow-xl ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5 relative z-10">
        <div className="flex items-start gap-3">
          <div className="liquid-glass h-9 w-9 rounded-xl flex items-center justify-center shrink-0">
            <Icon className="h-4 w-4 text-[#3DDC97]" />
          </div>
          <div>
            <h3 className="font-display font-bold text-white text-[15px] tracking-wide">{title}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>
          </div>
        </div>
        {headerExtra}
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

/* ── Stat Pill ─────────────────────────────────────────────── */
function StatPill({ label, value, trend }: { label: string; value: string; trend?: "up" | "down" }) {
  return (
    <div className="liquid-glass flex items-center gap-2 rounded-full px-3.5 py-1.5">
      {trend === "up" && <TrendingUp className="h-3 w-3 text-[#3DDC97]" />}
      {trend === "down" && <TrendingDown className="h-3 w-3 text-rose-400" />}
      <span className="text-[10px] text-white/60 uppercase tracking-wider font-semibold">{label}</span>
      <span className="text-xs font-bold text-white tabular-nums">{value}</span>
    </div>
  );
}

/* ── Custom Top-Lit Histogram Bar Shape (Green/Red with bright top cap) ── */
function TopLitBarShape(props: any) {
  const { x, y, width, height, fill, payload } = props;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || height === 0) {
    return null;
  }
  const absH = Math.abs(height);
  const topY = height >= 0 ? y : y + height;
  const isRed = typeof fill === "string" && (fill.includes("Expense") || fill.includes("FF"));
  const capColor = isRed ? "#FDA4AF" : "#A7F3D0";
  const gradFill = isRed ? "url(#chartGradExpense)" : "url(#chartGradIncome)";

  return (
    <g>
      <rect
        x={x}
        y={topY}
        width={width}
        height={Math.max(absH, 3)}
        rx={5}
        fill={gradFill}
      />
      <rect
        x={x + 1}
        y={height >= 0 ? topY : topY + absH - 2}
        width={Math.max(width - 2, 2)}
        height={2}
        rx={1}
        fill={capColor}
        opacity={0.95}
      />
    </g>
  );
}

/* ── Custom Glowing Capsule Candlestick Shape ──────────────── */
function CandlestickShape(props: any) {
  const { x, y, width, height, payload } = props;
  if (!payload || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
    return null;
  }
  const { open, close } = payload;
  const isUp = close >= open;
  const color = isUp ? '#3DDC97' : '#FF3366';
  const glowColor = isUp ? 'rgba(61,220,151,0.32)' : 'rgba(255,51,102,0.32)';

  const barWidth = Math.max(Math.min(width * 0.42, 12), 6);
  const barX = x + (width - barWidth) / 2;
  const centerX = x + width / 2;
  const bodyTop = y;
  const bodyHeight = Math.max(Math.abs(height), 10);
  const wickOffset = Math.min(bodyHeight * 0.35, 16);

  return (
    <g>
      <rect
        x={barX - 3}
        y={bodyTop - 3}
        width={barWidth + 6}
        height={bodyHeight + 6}
        rx={(barWidth + 6) / 2}
        fill={glowColor}
        filter="url(#candleGlow)"
      />
      <line
        x1={centerX}
        y1={bodyTop - wickOffset}
        x2={centerX}
        y2={bodyTop + bodyHeight + wickOffset}
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        opacity={0.45}
      />
      <rect
        x={barX}
        y={bodyTop}
        width={barWidth}
        height={bodyHeight}
        rx={barWidth / 2}
        fill={color}
      />
      <rect
        x={barX + 1.5}
        y={bodyTop + 2}
        width={Math.max(barWidth - 3, 2)}
        height={Math.min(bodyHeight * 0.35, 8)}
        rx={barWidth / 2}
        fill="#FFFFFF"
        opacity={0.38}
      />
    </g>
  );
}

function ChartsPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const [rangeFilter, setRangeFilter] = useState<"3m" | "6m" | "1y" | "all">("all");
  const [compareView, setCompareView] = useState<"bars" | "candles">("bars");

  /* ── Data Queries ──────────────────────────────────────── */
  const { data: monthly = [], isLoading: isMonthlyLoading } = useQuery({
    queryKey: ["charts_monthly", plannerId],
    queryFn: async () => {
      const [{ data: inc }, { data: exp }] = await Promise.all([
        supabase.from("income_entries").select("date, amount").eq("planner_id", plannerId),
        supabase.from("expense_entries").select("date, amount").eq("planner_id", plannerId),
      ]);
      const m = new Map<string, { income: number; expenses: number }>();
      (inc ?? []).forEach((r) => { const k = (r.date ?? "").slice(0, 7); const c = m.get(k) ?? { income: 0, expenses: 0 }; c.income += Number(r.amount); m.set(k, c); });
      (exp ?? []).forEach((r) => { const k = (r.date ?? "").slice(0, 7); const c = m.get(k) ?? { income: 0, expenses: 0 }; c.expenses += Number(r.amount); m.set(k, c); });
      return Array.from(m.entries()).sort().map(([month, v]) => ({ month, ...v, net: v.income - v.expenses }));
    },
  });

  const { data: byCat = [], isLoading: isCatLoading } = useQuery({
    queryKey: ["charts_bycat", plannerId],
    queryFn: async () => {
      const [{ data: exp }, { data: cats }] = await Promise.all([
        supabase.from("expense_entries").select("category_id, amount").eq("planner_id", plannerId),
        supabase.from("expense_categories").select("id, name, color").eq("planner_id", plannerId),
      ]);
      const map = new Map<string, number>();
      (exp ?? []).forEach((r) => { if (r.category_id) map.set(r.category_id, (map.get(r.category_id) ?? 0) + Number(r.amount)); });
      return (cats ?? []).map((c) => ({ name: c.name, value: map.get(c.id) ?? 0, color: c.color ?? "" })).filter((x) => x.value > 0);
    },
  });

  const { data: byClient = [], isLoading: isClientLoading } = useQuery({
    queryKey: ["charts_byclient", plannerId],
    queryFn: async () => {
      const [{ data: inc }, { data: clients }] = await Promise.all([
        supabase.from("income_entries").select("client_id, amount").eq("planner_id", plannerId),
        supabase.from("clients").select("id, name").eq("planner_id", plannerId),
      ]);
      const clientMap = new Map<string, string>();
      (clients ?? []).forEach((c) => clientMap.set(c.id, c.name));
      const map = new Map<string, number>();
      (inc ?? []).forEach((r) => {
        const name = (r.client_id && clientMap.get(r.client_id)) || "Unknown";
        map.set(name, (map.get(name) ?? 0) + Number(r.amount));
      });
      return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value }));
    },
  });

  /* ── Derived Data ──────────────────────────────────────── */
  const visibleMonthly =
    rangeFilter === "3m"
      ? monthly.slice(-3)
      : rangeFilter === "6m"
        ? monthly.slice(-6)
        : rangeFilter === "1y"
          ? monthly.slice(-12)
          : monthly;

  const totalIncome = visibleMonthly.reduce((acc, m) => acc + m.income, 0);
  const totalExpenses = visibleMonthly.reduce((acc, m) => acc + m.expenses, 0);
  const totalExpensesByCat = byCat.reduce((acc, curr) => acc + curr.value, 0);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0;
  const avgMonthlyIncome = visibleMonthly.length > 0 ? totalIncome / visibleMonthly.length : 0;

  const radarData = visibleMonthly.slice(-6).map(m => ({
    month: m.month.slice(5),
    Income: m.income,
    Expenses: m.expenses,
  }));

  const monthlyWithCumulative = visibleMonthly.reduce((acc: any[], m, i) => {
    const prevCum = i > 0 ? acc[i - 1].cumulative : 0;
    acc.push({ ...m, cumulative: prevCum + m.net });
    return acc;
  }, []);
  const peakCumulative = monthlyWithCumulative.reduce((max, m) => Math.max(max, m.cumulative), 0);

  const candlestickData = visibleMonthly.map((m) => {
    const open = m.expenses;
    const close = m.income;
    const high = Math.max(open, close) * 1.15;
    const low = Math.min(open, close) * 0.85;
    const body = Math.abs(close - open);
    return {
      month: m.month.slice(5),
      fullMonth: m.month,
      open,
      close,
      high,
      low,
      body,
      isUp: close >= open,
    };
  });

  return (
    <div className="space-y-6 md:space-y-8">
      {/* ── Header ──────────────────────────────────────── */}
      <div className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                <BarChart3 className="h-4.5 w-4.5 text-[#3DDC97]" />
              </span>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">
                Advanced Analytics
              </h1>
            </div>
            <p className="text-sm text-muted-foreground mt-1">Deep analytical views of your financial data.</p>
          </div>

          <LiquidGlassSegmented
            layoutId="chartsTimeRangePill"
            value={rangeFilter}
            onChange={setRangeFilter}
            className="self-start md:self-auto"
            buttonClassName="px-3.5 py-1.5 text-xs font-semibold"
            options={[
              { id: "3m", label: "3M" },
              { id: "6m", label: "6M" },
              { id: "1y", label: "1Y" },
              { id: "all", label: "All Time" },
            ]}
          />
        </div>

        {/* Executive Summary KPI Strip (Wave Gradient Cards) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              label: "Total Income",
              value: formatMoney(totalIncome, currency, true),
              icon: TrendingUp,
              accent: "text-[#3DDC97]",
              rim: "linear-gradient(135deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.28) 38%, rgba(255,255,255,0.06) 100%)",
              waveA: "linear-gradient(95deg, #10B981 0%, #3DDC97 42%, #2DD4BF 75%, rgba(255,255,255,0.6) 100%)",
              waveB: "linear-gradient(110deg, #059669 0%, #6EE7B7 55%, rgba(255,255,255,0.7) 100%)",
              textGrad: "linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)",
            },
            {
              label: "Total Expenses",
              value: formatMoney(totalExpenses, currency, true),
              icon: TrendingDown,
              accent: "text-[#FF3366]",
              rim: "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,51,102,0.28) 38%, rgba(255,255,255,0.06) 100%)",
              waveA: "linear-gradient(95deg, #E11D48 0%, #FF3366 45%, #FB7185 78%, rgba(255,255,255,0.55) 100%)",
              waveB: "linear-gradient(110deg, #BE123C 0%, #FDA4AF 55%, rgba(255,255,255,0.65) 100%)",
              textGrad: "linear-gradient(180deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)",
            },
            {
              label: "Net Cashflow",
              value: formatMoney(totalIncome - totalExpenses, currency, true),
              icon: Activity,
              accent: totalIncome >= totalExpenses ? "text-[#3DDC97]" : "text-[#FF3366]",
              rim: totalIncome >= totalExpenses
                ? "linear-gradient(135deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.28) 38%, rgba(255,255,255,0.06) 100%)"
                : "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,51,102,0.28) 38%, rgba(255,255,255,0.06) 100%)",
              waveA: totalIncome >= totalExpenses
                ? "linear-gradient(95deg, #10B981 0%, #3DDC97 42%, #2DD4BF 75%, rgba(255,255,255,0.6) 100%)"
                : "linear-gradient(95deg, #E11D48 0%, #FF3366 45%, #FB7185 78%, rgba(255,255,255,0.55) 100%)",
              waveB: totalIncome >= totalExpenses
                ? "linear-gradient(110deg, #059669 0%, #6EE7B7 55%, rgba(255,255,255,0.7) 100%)"
                : "linear-gradient(110deg, #BE123C 0%, #FDA4AF 55%, rgba(255,255,255,0.65) 100%)",
              textGrad: totalIncome >= totalExpenses
                ? "linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)"
                : "linear-gradient(180deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)",
            },
            {
              label: "Savings Rate",
              value: `${savingsRate}%`,
              icon: BarChart3,
              accent: savingsRate >= 0 ? "text-sky-400" : "text-[#FF3366]",
              rim: "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(56,189,248,0.32) 38%, rgba(255,255,255,0.06) 100%)",
              waveA: "linear-gradient(95deg, #2563EB 0%, #38BDF8 45%, #60A5FA 78%, rgba(255,255,255,0.55) 100%)",
              waveB: "linear-gradient(110deg, #1D4ED8 0%, #BAE6FD 55%, rgba(255,255,255,0.65) 100%)",
              textGrad: "linear-gradient(180deg, #FFFFFF 0%, #F0F9FF 48%, #7DD3FC 100%)",
            },
          ].map((stat, idx) => {
            const StatIcon = stat.icon;
            return (
              <div key={stat.label} className="liquid-glass-panel relative rounded-[24px] p-4 sm:p-5 overflow-hidden">
                <div aria-hidden className="glass-border-fade" style={{ background: stat.rim }} />
                <div className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[24px] z-0" style={{ "--wave-delay": `${idx * 65}ms` } as React.CSSProperties}>
                  <div className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-24 rounded-[50%] blur-2xl opacity-32" style={{ background: stat.waveA }} />
                  <div className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-20 rounded-[50%] blur-2xl opacity-24" style={{ background: stat.waveB }} />
                  <div className="absolute inset-x-0 bottom-0 h-14 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.05) 45%, transparent 100%)" }} />
                  <div className="absolute bottom-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                </div>
                <WinterCardSnow showParticles={idx === 0 || idx === 3} />
                <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                  <span className={`text-[10.5px] font-bold uppercase tracking-wider ${stat.accent}`}>{stat.label}</span>
                  <span className={`liquid-glass h-8 w-8 rounded-full flex items-center justify-center ${stat.accent}`}>
                    <StatIcon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div
                  className="relative z-10 text-2xl sm:text-[28px] font-display font-bold tabular-nums leading-none bg-clip-text text-transparent inline-block"
                  style={{ backgroundImage: stat.textGrad }}
                >
                  <AnimatedNumber value={stat.value} />
                </div>
              </div>
            );
          })}
        </div>
      </div >

      {/* ── SVG Defs (shared gradients & filters) ────── */}
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="chartGradIncome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4ADE80" stopOpacity={0.92} />
            <stop offset="55%" stopColor="#10B981" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#064E3B" stopOpacity={0.14} />
          </linearGradient>
          <linearGradient id="chartGradExpense" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF3366" stopOpacity={0.92} />
            <stop offset="55%" stopColor="#E11D48" stopOpacity={0.55} />
            <stop offset="100%" stopColor="#881337" stopOpacity={0.14} />
          </linearGradient>
          <linearGradient id="chartAreaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3DDC97" stopOpacity={0.42} />
            <stop offset="65%" stopColor="#10B981" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#3DDC97" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="chartGradNet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.42} />
            <stop offset="65%" stopColor="#7C3AED" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity={0} />
          </linearGradient>
          <filter id="chartGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="candleGlow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      </svg>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 md:gap-6">
        {(isMonthlyLoading || isCatLoading || isClientLoading) ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className={`rounded-[26px] border border-white/10 bg-[#0c100e] p-5 sm:p-6 space-y-4 ${idx === 1 ? "xl:col-span-2" : ""}`}>
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-40 rounded-md" />
                  <Skeleton className="h-3 w-56 rounded-md" />
                </div>
                <Skeleton className="h-9 w-9 rounded-2xl" />
              </div>
              <div className="h-[260px] flex items-end gap-3 pt-4">
                {[38, 65, 48, 82, 58, 92, 70].map((h, i) => (
                  <Skeleton key={i} className="flex-1 rounded-t-lg" style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
          ))
        ) : (
          <>

            {/* ─────── 1. Cashflow Lines ──────────────────── */}
            <CashflowOverviewCard monthly={visibleMonthly} currency={currency} />

            {/* ─────── 2. Income vs Expenses (Bars / Candles) ──── */}
            <ChartCard
              title="Income vs Expenses"
              subtitle={compareView === "bars" ? "Monthly side-by-side cash inflows & outflows" : "Candlestick · Green = income > expenses, Red = expenses > income"}
              icon={CandlestickChart}
              className="xl:col-span-2"
              headerExtra={
                <LiquidGlassSegmented
                  layoutId="chartsCompareViewPill"
                  value={compareView}
                  onChange={setCompareView}
                  className="p-0.5"
                  buttonClassName="px-3 py-1 text-[11px] font-semibold"
                  options={[
                    { id: "bars", label: "Bars" },
                    { id: "candles", label: "Candles" },
                  ]}
                />
              }
            >
              <div className="h-[320px] md:h-[360px]">
                {visibleMonthly.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-sm text-muted-foreground">Not enough data for comparison view</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    {compareView === "bars" ? (
                      <BarChart data={visibleMonthly} margin={{ top: 20, right: 10, left: -15, bottom: 0 }} barGap={6}>
                        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
                        <XAxis dataKey="month" stroke="rgba(255,255,255,0.45)" fontSize={11} fontWeight={600} axisLine={false} tickLine={false} dy={10} tickFormatter={formatShortMonth} />
                        <YAxis stroke="rgba(255,255,255,0.35)" fontSize={10} axisLine={false} tickLine={false} dx={-5} tickFormatter={(v) => formatCompact(v)} />
                        <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                        <Bar name="Income" dataKey="income" fill="url(#chartGradIncome)" shape={<TopLitBarShape />} maxBarSize={28} />
                        <Bar name="Expenses" dataKey="expenses" fill="url(#chartGradExpense)" shape={<TopLitBarShape />} maxBarSize={28} />
                      </BarChart>
                    ) : (
                      <BarChart data={candlestickData} margin={{ top: 20, right: 10, left: -15, bottom: 0 }} barCategoryGap="15%">
                        <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
                        <XAxis dataKey="month" stroke="rgba(255,255,255,0.35)" fontSize={10} fontWeight={600} axisLine={false} tickLine={false} dy={10} />
                        <YAxis stroke="rgba(255,255,255,0.28)" fontSize={10} axisLine={false} tickLine={false} dx={-5} tickFormatter={(v) => formatCompact(v)} />
                        <Tooltip content={<CandlestickTooltip currency={currency} />} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
                        <ReferenceLine y={0} stroke="rgba(255,255,255,0.12)" />
                        <Bar dataKey="body" shape={<CandlestickShape />} maxBarSize={32}>
                          {candlestickData.map((entry, i) => (
                            <Cell key={i} fill={entry.isUp ? '#3DDC97' : '#FF6B6B'} />
                          ))}
                        </Bar>
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                )}
              </div>
            </ChartCard>

            {/* ─────── 3. Expense Breakdown Donut ──────────── */}
            <ChartCard
              title="Expense Breakdown"
              subtitle="Category distribution"
              icon={PieIcon}
            >
              <div className="h-[280px] md:h-[300px] relative" style={{ zIndex: 1 }}>
                {byCat.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <PieIcon className="h-10 w-10 text-white/10 mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">No expense data yet</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Center Stat */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ zIndex: 5 }}>
                      <div className="liquid-glass h-28 w-28 rounded-full flex flex-col items-center justify-center text-center px-2">
                        <span className="text-[9px] text-white/55 uppercase tracking-[0.2em] font-bold mb-0.5">Total</span>
                        <span className="text-lg md:text-xl font-display font-bold text-white tracking-tight">
                          {formatMoney(totalExpensesByCat, currency, true)}
                        </span>
                      </div>
                    </div>
                    <div className="relative w-full h-full" style={{ zIndex: 10 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={byCat}
                            dataKey="value"
                            nameKey="name"
                            innerRadius="62%"
                            outerRadius="86%"
                            paddingAngle={5}
                            cornerRadius={10}
                            stroke="none"
                          >
                            {byCat.map((entry, i) => (
                              <Cell key={i} fill={entry.color || PALETTE[i % PALETTE.length]} />
                            ))}
                          </Pie>
                          <Tooltip content={<PieTooltip currency={currency} total={totalExpensesByCat} />} wrapperStyle={{ zIndex: 9999 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                )}
              </div>
              {/* Category Progress Breakdown Legend */}
              {byCat.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4 pt-3 border-t border-white/5">
                  {byCat.slice(0, 6).map((cat, i) => {
                    const pct = totalExpensesByCat > 0 ? Math.round((cat.value / totalExpensesByCat) * 100) : 0;
                    const barColor = cat.color || PALETTE[i % PALETTE.length];
                    return (
                      <div key={i} className="space-y-1.5 rounded-xl bg-white/[0.02] border border-white/[0.05] px-3 py-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1.5 text-white/85 font-medium truncate">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: barColor }} />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          <span className="text-white/65 font-mono text-[10px] shrink-0 tabular-nums">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: barColor }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ChartCard>

            {/* ─────── 4. Income Trend Area Chart ─────────── */}
            <ChartCard
              title="Income Trend"
              subtitle="Monthly income flow vs period average"
              icon={TrendingUp}
              headerExtra={
                <span className="liquid-glass px-2.5 py-1 rounded-full text-[10px] font-semibold text-[#3DDC97] tabular-nums">
                  Avg {formatMoney(avgMonthlyIncome, currency, true)}
                </span>
              }
            >
              <div className="h-[300px] md:h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={visibleMonthly} margin={{ top: 20, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="month"
                      stroke="rgba(255,255,255,0.45)"
                      fontSize={11}
                      fontWeight={600}
                      axisLine={false}
                      tickLine={false}
                      dy={10}
                      tickFormatter={formatShortMonth}
                    />
                    <YAxis
                      stroke="rgba(255,255,255,0.35)"
                      fontSize={10}
                      axisLine={false}
                      tickLine={false}
                      dx={-5}
                      tickFormatter={(v) => formatCompact(v)}
                    />
                    <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ stroke: 'rgba(61,220,151,0.3)', strokeDasharray: '3 3' }} />
                    {avgMonthlyIncome > 0 && (
                      <ReferenceLine
                        y={avgMonthlyIncome}
                        stroke="#3DDC97"
                        strokeOpacity={0.45}
                        strokeDasharray="4 4"
                        label={{ value: "Avg", position: "insideTopRight", fill: "#3DDC97", fontSize: 10, fontWeight: 700 }}
                      />
                    )}
                    <Area
                      type="monotone"
                      name="Income"
                      dataKey="income"
                      stroke="#3DDC97"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#chartAreaFill)"
                      dot={{ r: 3.5, fill: '#0c100e', stroke: '#3DDC97', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: '#3DDC97', stroke: '#0c100e', strokeWidth: 3 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* ─────── 5. Cashflow Radar ──────────────────── */}
            <ChartCard
              title="Cashflow Velocity"
              subtitle="6-month radar spread · Income vs Expenses"
              icon={Activity}
              headerExtra={
                <div className="flex items-center gap-1.5">
                  <span className="liquid-glass px-2.5 py-1 rounded-full text-[10px] font-semibold text-[#3DDC97] inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#3DDC97]" /> Income
                  </span>
                  <span className="liquid-glass px-2.5 py-1 rounded-full text-[10px] font-semibold text-[#FF6B6B] inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B6B]" /> Expenses
                  </span>
                </div>
              }
            >
              <div className="h-[300px] md:h-[340px]">
                {radarData.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-sm text-muted-foreground">Not enough data</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="68%" data={radarData}>
                      <PolarGrid stroke="rgba(255,255,255,0.08)" />
                      <PolarAngleAxis
                        dataKey="month"
                        tick={{ fill: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: 600 }}
                      />
                      <Radar
                        name="Income"
                        dataKey="Income"
                        stroke="#3DDC97"
                        strokeWidth={2.5}
                        fill="#3DDC97"
                        fillOpacity={0.22}
                        filter="url(#chartGlow)"
                        dot={{ r: 3.5, fill: '#3DDC97', stroke: '#0c100e', strokeWidth: 2 }}
                      />
                      <Radar
                        name="Expenses"
                        dataKey="Expenses"
                        stroke="#FF6B6B"
                        strokeWidth={2.5}
                        fill="#FF6B6B"
                        fillOpacity={0.16}
                        dot={{ r: 3.5, fill: '#FF6B6B', stroke: '#0c100e', strokeWidth: 2 }}
                      />
                      <Tooltip content={<ChartTooltip currency={currency} />} />
                    </RadarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </ChartCard>

            {/* ─────── 6. Cumulative Net Flow ─────────────── */}
            <ChartCard
              title="Cumulative Net Flow"
              subtitle="Running total of profit over time"
              icon={Layers}
              headerExtra={
                <span className="liquid-glass px-2.5 py-1 rounded-full text-[10px] font-semibold text-violet-300 tabular-nums">
                  Peak {formatMoney(peakCumulative, currency, true)}
                </span>
              }
            >
              <div className="h-[300px] md:h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyWithCumulative} margin={{ top: 20, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="month"
                      stroke="rgba(255,255,255,0.45)"
                      fontSize={11}
                      fontWeight={600}
                      axisLine={false}
                      tickLine={false}
                      dy={10}
                      tickFormatter={formatShortMonth}
                    />
                    <YAxis
                      stroke="rgba(255,255,255,0.35)"
                      fontSize={10}
                      axisLine={false}
                      tickLine={false}
                      dx={-5}
                      tickFormatter={(v) => formatCompact(v)}
                    />
                    <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ stroke: 'rgba(139,92,246,0.35)', strokeDasharray: '3 3' }} />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.14)" />
                    <Area
                      type="monotone"
                      name="Cumulative"
                      dataKey="cumulative"
                      stroke="#8B5CF6"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#chartGradNet)"
                      dot={{ r: 3.5, fill: '#0c100e', stroke: '#8B5CF6', strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: '#8B5CF6', stroke: '#0c100e', strokeWidth: 3 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* ─────── 7. Top Clients Revenue (FULL WIDTH) ── */}
            <ChartCard
              title="Top Clients"
              subtitle="Revenue by client · horizontal breakdown"
              icon={Users}
              className="xl:col-span-2"
            >
              <div className="h-[300px] md:h-[340px]">
                {byClient.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-sm text-muted-foreground">No client data yet</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byClient} layout="vertical" margin={{ top: 5, right: 48, left: 5, bottom: 5 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.04)" horizontal={false} strokeDasharray="3 3" />
                      <XAxis
                        type="number"
                        stroke="rgba(255,255,255,0.28)"
                        fontSize={10}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => formatCompact(v)}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        stroke="rgba(255,255,255,0.65)"
                        fontSize={11}
                        fontWeight={600}
                        axisLine={false}
                        tickLine={false}
                        width={100}
                        tickFormatter={(v) => v.length > 14 ? v.slice(0, 14) + '…' : v}
                      />
                      <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ fill: 'rgba(61,220,151,0.04)', radius: 8 }} />
                      <Bar
                        name="Revenue"
                        dataKey="value"
                        radius={[0, 10, 10, 0]}
                        maxBarSize={22}
                        background={{ fill: "rgba(255,255,255,0.03)", radius: 10 }}
                      >
                        {byClient.map((_entry, i) => (
                          <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                        ))}
                        <LabelList
                          dataKey="value"
                          position="right"
                          formatter={(v: number) => formatCompact(v)}
                          style={{ fill: "rgba(255,255,255,0.85)", fontSize: 10, fontWeight: 600 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </ChartCard>

            {/* ─────── 8. Net Profit Trajectory (Composed Bars + Trend) ────────── */}
            <ChartCard
              title="Monthly Net Profit"
              subtitle="Surplus / deficit bars with net trajectory"
              icon={Activity}
              className="xl:col-span-2"
            >
              <div className="h-[280px] md:h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={visibleMonthly} margin={{ top: 20, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="month"
                      stroke="rgba(255,255,255,0.45)"
                      fontSize={11}
                      fontWeight={600}
                      axisLine={false}
                      tickLine={false}
                      dy={10}
                      tickFormatter={formatShortMonth}
                    />
                    <YAxis
                      stroke="rgba(255,255,255,0.35)"
                      fontSize={10}
                      axisLine={false}
                      tickLine={false}
                      dx={-5}
                      tickFormatter={(v) => formatCompact(v)}
                    />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.16)" />
                    <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                    <Bar name="Net Profit" dataKey="net" shape={<TopLitBarShape />} maxBarSize={28}>
                      {visibleMonthly.map((entry, i) => (
                        <Cell key={i} fill={entry.net >= 0 ? "url(#chartGradIncome)" : "url(#chartGradExpense)"} />
                      ))}
                    </Bar>
                    <Line
                      name="Net Trend"
                      type="monotone"
                      dataKey="net"
                      stroke="#00E5FF"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: "#0c100e", stroke: "#00E5FF", strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: "#00E5FF", stroke: "#0c100e", strokeWidth: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

          </>
        )
        }
      </div >
    </div >
  );
}

function CashflowOverviewCard({ monthly, currency }: { monthly: any[]; currency: string }) {
  const [seriesFilter, setSeriesFilter] = useState<"all" | "income" | "expenses" | "net">("all");
  const showIn = seriesFilter === "all" || seriesFilter === "income";
  const showOut = seriesFilter === "all" || seriesFilter === "expenses";
  const showNet = seriesFilter === "all" || seriesFilter === "net";

  return (
    <ChartCard
      title="Cashflow Overview"
      subtitle="Cash Inflows · Cash Outflows · Net Cashflow"
      icon={Activity}
      className="xl:col-span-2"
      headerExtra={
        <LiquidGlassSegmented
          layoutId="chartsCashflowSeriesPill"
          value={seriesFilter}
          onChange={setSeriesFilter}
          className="p-0.5"
          buttonClassName="px-3 py-1 text-[11px] font-semibold"
          options={[
            { id: "all", label: "All" },
            { id: "income", label: "Inflows" },
            { id: "expenses", label: "Outflows", activeClassName: "text-rose-400" },
            { id: "net", label: "Net", activeClassName: "text-cyan-400" },
          ]}
        />
      }
    >
      <div className="h-[300px] md:h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={monthly} margin={{ top: 20, right: 10, left: -15, bottom: 0 }}>
            <defs>
              <linearGradient id="cashflowInFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3DDC97" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#3DDC97" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="cashflowOutFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF6B6B" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#FF6B6B" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="cashflowNetFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00E5FF" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#00E5FF" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              stroke="rgba(255,255,255,0.45)"
              fontSize={11}
              fontWeight={600}
              axisLine={false}
              tickLine={false}
              dy={10}
              tickFormatter={formatShortMonth}
            />
            <YAxis
              stroke="rgba(255,255,255,0.35)"
              fontSize={10}
              axisLine={false}
              tickLine={false}
              dx={-5}
              tickFormatter={(v) => formatCompact(v)}
            />
            <Tooltip
              cursor={{ stroke: "rgba(255,255,255,0.18)", strokeDasharray: "3 3" }}
              content={<ChartTooltip currency={currency} />}
            />
            {showIn && (
              <Area
                type="monotone"
                name="Cash Inflows"
                dataKey="income"
                stroke="#3DDC97"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#cashflowInFill)"
                dot={{ r: 3, fill: "#0c100e", stroke: "#3DDC97", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: "#3DDC97", stroke: "#0c100e", strokeWidth: 3 }}
              />
            )}
            {showOut && (
              <Area
                type="monotone"
                name="Cash Outflows"
                dataKey="expenses"
                stroke="#FF6B6B"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#cashflowOutFill)"
                dot={{ r: 3, fill: "#0c100e", stroke: "#FF6B6B", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: "#FF6B6B", stroke: "#0c100e", strokeWidth: 3 }}
              />
            )}
            {showNet && (
              <Area
                type="monotone"
                name="Net Cashflow"
                dataKey="net"
                stroke="#00E5FF"
                strokeWidth={2.25}
                strokeDasharray={seriesFilter === "net" ? undefined : "7 4"}
                fillOpacity={seriesFilter === "net" ? 1 : 0}
                fill={seriesFilter === "net" ? "url(#cashflowNetFill)" : "transparent"}
                dot={seriesFilter === "net" ? { r: 3, fill: "#0c100e", stroke: "#00E5FF", strokeWidth: 2 } : false}
                activeDot={{ r: 5, fill: "#00E5FF", stroke: "#0c100e", strokeWidth: 2 }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
