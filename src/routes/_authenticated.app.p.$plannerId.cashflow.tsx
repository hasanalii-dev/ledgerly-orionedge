import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { formatMoney, formatCompact } from "@/lib/format";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { ArrowLeftRight } from "lucide-react";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/ui/animated-number";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/cashflow")({
  component: CashflowPage,
});

function CashflowPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const [chartView, setChartView] = useState<"running" | "net" | "compare">("running");
  const { data = [], isLoading } = useQuery({
    queryKey: ["cashflow", plannerId],
    queryFn: async () => {
      const [{ data: inc }, { data: exp }] = await Promise.all([
        supabase.from("income_entries").select("date, amount").eq("planner_id", plannerId),
        supabase.from("expense_entries").select("date, amount").eq("planner_id", plannerId),
      ]);
      const byMonth = new Map<string, { income: number; expenses: number }>();
      (inc ?? []).forEach((r: { date: string; amount: number }) => {
        const k = (r.date ?? "").slice(0, 7);
        const cur = byMonth.get(k) ?? { income: 0, expenses: 0 };
        cur.income += Number(r.amount);
        byMonth.set(k, cur);
      });
      (exp ?? []).forEach((r: { date: string; amount: number }) => {
        const k = (r.date ?? "").slice(0, 7);
        const cur = byMonth.get(k) ?? { income: 0, expenses: 0 };
        cur.expenses += Number(r.amount);
        byMonth.set(k, cur);
      });
      let running = 0;
      return Array.from(byMonth.entries()).sort().map(([month, v]) => {
        running += v.income - v.expenses;
        return { month, income: v.income, expenses: v.expenses, net: v.income - v.expenses, running };
      });
    },
  });

  const totalNet = data.reduce((s, r) => s + r.net, 0);

  return (
    <div className="space-y-6 font-sans">
      <div>
        <h1 className="font-display text-3xl flex items-center gap-2.5">
          <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
            <ArrowLeftRight className="h-4.5 w-4.5 text-[#3DDC97]" />
          </span>
          Cash Flow
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Monthly income vs expenses and running balance.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="rounded-[24px] border border-white/10 bg-[#0c100e] p-5 space-y-3">
              <Skeleton className="h-3 w-24 rounded-md" />
              <Skeleton className="h-7 w-32 rounded-lg" />
            </div>
          ))
        ) : (
          <>
            <StatCard label="Total Net" value={formatMoney(totalNet, currency)} accent />
            <StatCard label="Best Month" value={formatMoney(Math.max(0, ...data.map((d) => d.net)), currency)} />
            <StatCard label="Months tracked" value={String(data.length)} />
          </>
        )}
      </div>
      <div className="rounded-[26px] border border-white/10 bg-[#0c100e] p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-white text-base">
              {chartView === "running" ? "Running Cash Balance" : chartView === "net" ? "Monthly Net Cashflow" : "Income vs Expenses"}
            </h3>
            <p className="text-xs text-white/50 mt-0.5">Hover any point for full monthly breakdown</p>
          </div>
          <LiquidGlassSegmented
            layoutId="cashflowChartViewPill"
            value={chartView}
            onChange={setChartView}
            className="p-0.5"
            buttonClassName="px-3 py-1 text-xs font-semibold"
            options={[
              { id: "running", label: "Running" },
              { id: "net", label: "Monthly Net" },
              { id: "compare", label: "In vs Out" },
            ]}
          />
        </div>

        <div className="h-[370px] w-full">
          {isLoading ? (
            <div className="h-full w-full flex flex-col justify-end gap-3 p-4 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
              <div className="flex items-end gap-3 h-56 px-2">
                {[42, 68, 52, 84, 61, 90, 72, 95].map((h, i) => (
                  <Skeleton key={i} className="flex-1 rounded-t-lg" style={{ height: `${h}%` }} />
                ))}
              </div>
              <Skeleton className="h-3 w-full rounded-md" />
            </div>
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            {chartView === "compare" ? (
              <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }} barGap={6}>
                <defs>
                  <linearGradient id="cfBarInc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3DDC97" stopOpacity={1} />
                    <stop offset="100%" stopColor="#3DDC97" stopOpacity={0.22} />
                  </linearGradient>
                  <linearGradient id="cfBarExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF3366" stopOpacity={1} />
                    <stop offset="100%" stopColor="#FF3366" stopOpacity={0.22} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="rgba(255,255,255,0.3)" fontSize={11} axisLine={false} tickLine={false} dy={10} />
                <YAxis stroke="rgba(255,255,255,0.3)" fontSize={11} axisLine={false} tickLine={false} dx={-6} tickFormatter={(val) => formatCompact(val)} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.03)" }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    return (
                      <div className="liquid-glass-chart-tooltip px-4 py-3 min-w-[170px]">
                        <p className="text-[10px] text-white/55 uppercase tracking-widest font-semibold mb-2 border-b border-white/10 pb-1.5">{label}</p>
                        {payload.map((entry: any, i: number) => (
                          <div key={i} className="flex items-center justify-between gap-5 py-0.5 text-xs">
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
                <Bar dataKey="income" fill="url(#cfBarInc)" radius={[6, 6, 2, 2]} barSize={14} />
                <Bar dataKey="expenses" fill="url(#cfBarExp)" radius={[6, 6, 2, 2]} barSize={14} />
              </BarChart>
            ) : (
              <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartView === "running" ? "#3DDC97" : "#00E5FF"} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={chartView === "running" ? "#3DDC97" : "#00E5FF"} stopOpacity={0} />
                  </linearGradient>
                  <filter id="glowCashflow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="rgba(255,255,255,0.3)" fontSize={11} axisLine={false} tickLine={false} dy={10} />
                <YAxis stroke="rgba(255,255,255,0.3)" fontSize={11} axisLine={false} tickLine={false} dx={-6} tickFormatter={(val) => formatCompact(val)} />
                <Tooltip
                  cursor={{ stroke: 'rgba(255,255,255,0.15)', strokeWidth: 1, strokeDasharray: '3 3' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload;
                    const accentColor = chartView === "running" ? "#3DDC97" : "#00E5FF";
                    return (
                      <div className="liquid-glass-chart-tooltip px-4 py-3 min-w-[175px]">
                        <p className="text-[10px] text-white/55 uppercase tracking-widest font-semibold mb-2 border-b border-white/10 pb-1.5">{label}</p>
                        <div className="flex items-center justify-between gap-4 py-0.5 text-xs">
                          <span className="flex items-center gap-1.5 text-white/75">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
                            {chartView === "running" ? "Running Balance" : "Monthly Net"}
                          </span>
                          <span className="font-bold text-white tabular-nums">{formatMoney(Number(payload[0]?.value || 0), currency)}</span>
                        </div>
                        {row && (
                          <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60">
                            <span>+{formatCompact(row.income)}</span>
                            <span>−{formatCompact(row.expenses)}</span>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={chartView}
                  stroke={chartView === "running" ? "#3DDC97" : "#00E5FF"}
                  fill="url(#g1)"
                  strokeWidth={2.75}
                  filter="url(#glowCashflow)"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, fill: "#0c100e", stroke: chartView === "running" ? "#3DDC97" : "#00E5FF" }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="group relative overflow-hidden rounded-[24px] border border-white/10 bg-[#0c100e] p-5 transition-all duration-300 hover:border-white/20 shadow-xl">
      <div className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
      <div className="flex items-center justify-between gap-2 relative z-10">
        <span className={`text-xs uppercase tracking-wider font-semibold ${accent ? "text-[#3DDC97]" : "text-white/55"}`}>{label}</span>
        {accent && <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[10px] font-bold text-[#3DDC97]">LIVE</span>}
      </div>
      <div className="mt-2 font-display text-3xl text-white truncate relative z-10 tabular-nums" title={value}>
        <AnimatedNumber value={value} />
      </div>
    </div>
  );
}
