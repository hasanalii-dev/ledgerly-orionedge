import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, LineChart, Wallet, Users, FileText, LayoutGrid, Receipt, Target, User, Briefcase, Building2, Sparkles, Zap, ShieldCheck, Flame, Layers } from "lucide-react";
import { lazy, Suspense } from "react";
const LazyLightRays = lazy(() => import("@/components/magic/LightRays"));
const LazySideRays = lazy(() => import("@/components/magic/SideRays"));
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";


import { MarketingNavbar } from "@/components/MarketingNavbar";
import { MarketingFooter } from "@/components/MarketingFooter";
import PixelCard from "@/components/magic/PixelCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Capient | The Ultimate Finance Planner & Ledger App" },
      { name: "description", content: "The ultimate personal finance and business ledger software. Capient makes tracking income, expenses, and invoices effortless for modern professionals." },
      { name: "keywords", content: "best personal finance tracker, agency ledger software, finance workspace, capient, expense tracker, freelance invoice tool, business bookkeeping" },
    ]
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <MarketingNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden pt-24 min-h-[90vh] flex flex-col justify-center bg-[#050c0d] z-0">
        
        {/* Background gradient image — full width at the bottom of hero */}
        <div className="absolute inset-x-0 bottom-0 z-0 w-full pointer-events-none select-none flex items-end opacity-80">
          <img
            src="/bg-gradient.png"
            alt=""
            className="w-full h-auto object-cover opacity-90"
            draggable={false}
          />
        </div>

        {/* Bottom smooth fade to eliminate any scroll flash */}
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050c0d] via-[#050c0d]/80 to-transparent z-10 pointer-events-none" />

        {/* Top Light Rays */}
        <div className="absolute inset-0 z-[5] pointer-events-none mix-blend-screen">
          <Suspense fallback={null}>
            <LazyLightRays 
              raysOrigin="top-center"
              raysColor="#10B981"
              raysSpeed={1.5}
              lightSpread={0.8}
              rayLength={1.2}
              followMouse={true}
              mouseInfluence={0.1}
              noiseAmount={0.1}
              distortion={0.05}
            />
          </Suspense>
        </div>
        
        {/* Subtle grain/noise overlay */}
        <div className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")", backgroundRepeat: "repeat", backgroundSize: "256px 256px" }} />
        
        <div className="relative z-10 max-w-7xl mx-auto px-6 pt-16 pb-32 text-center w-full">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
            className="mb-8 inline-flex"
          >
            <div className="liquid-glass press inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-xs font-medium text-white/85 cursor-default">
              <Zap className="h-3.5 w-3.5 text-[#3DDC97]" />
              <span>Now with multi-planner workspaces</span>
            </div>
          </motion.div>
          <motion.h1
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.15, delayChildren: 0.3 }
              }
            }}
            initial="hidden"
            animate="visible"
            className="text-5xl md:text-7xl font-display tracking-tight leading-[1.02] max-w-4xl mx-auto flex flex-wrap justify-center gap-x-4 gap-y-2 pb-4"
          >
            {["The", "Financial"].map((word, i) => (
              <motion.span
                key={`a-${i}`}
                className="bg-gradient-to-b from-[#a7f3d0] to-white bg-clip-text text-transparent inline-block pb-2"
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
                }}
              >
                {word}
              </motion.span>
            ))}
            <motion.span
              className="bg-gradient-to-b from-[#a7f3d0] to-[#3DDC97] bg-clip-text text-transparent inline-block pb-2"
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
              }}
            >
              Workspace
            </motion.span>
            <motion.div className="w-full h-0 hidden md:block" />
            {["for", "Modern", "Professionals."].map((word, i) => (
              <motion.span
                key={`b-${i}`}
                className="bg-gradient-to-b from-[#a7f3d0] to-white bg-clip-text text-transparent inline-block pb-2"
                variants={{
                  hidden: { opacity: 0, y: 20 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
                }}
              >
                {word}
              </motion.span>
            ))}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.1, ease: "easeOut" }}
            className="mt-8 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed"
          >
            Replace disconnected spreadsheets, outdated budgeting tools, and scattered financial apps with one intelligent workspace designed to help you manage, plan, and grow with confidence.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 1.3, ease: "easeOut" }}
            className="mt-10 flex flex-wrap gap-4 justify-center"
          >
            <Link to="/auth">
              <div className="p-[1px] rounded-full bg-[linear-gradient(to_top,rgba(167,243,208,0.9)_0%,rgba(61,220,151,0.6)_35%,transparent_80%)] inline-flex shadow-[0_4px_20px_rgba(61,220,151,0.25)]">
                <Button size="lg" className="press h-12 px-8 rounded-full bg-[#3DDC97] text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold hover:bg-[#3DDC97]/90 hover:scale-[1.02] transition-all duration-300">
                  Enroll Beta <ArrowRight className="ml-2 h-4 w-4 stroke-[2.5]" />
                </Button>
              </div>
            </Link>
            <a href="#features">
              <Button size="lg" variant="ghost" className="liquid-glass press h-12 px-8 rounded-full text-white font-['Samsung_Sharp_Sans',_sans-serif] font-semibold hover:text-white">
                Learn More
              </Button>
            </a>
          </motion.div>

          {/* Dashboard Preview - Liquid Glass Architecture */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.4, ease: "easeOut" }}
            className="mt-20 relative group max-w-5xl mx-auto"
          >
            {/* Subtle ambient emerald glow behind the glass */}
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-80 rounded-full bg-[#3DDC97]/15 blur-[100px] pointer-events-none -z-10" />
            
            {/* Liquid Glass Container */}
            <div className="liquid-glass-panel rounded-[36px] p-6 sm:p-8 shadow-[0_30px_90px_rgba(0,0,0,0.75)] relative overflow-hidden group-hover:scale-[1.01] transition-transform duration-500 will-change-transform">
              <div
                aria-hidden
                className="glass-border-fade"
                style={{
                  background: "linear-gradient(145deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.24) 36%, rgba(255,255,255,0.06) 88%)",
                }}
              />
              
              {/* Specular Curved Sheen across upper glass surface */}
              <div className="absolute top-0 inset-x-0 h-2/5 rounded-t-[36px] bg-gradient-to-b from-white/[0.12] via-white/[0.03] to-transparent pointer-events-none z-10" />
              
              {/* Row 1: 4 Liquid Glass KPI Squircles */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5 relative z-10">
                {[
                  { label: "Total Income", value: "$48,240", tone: "text-[#3DDC97]" },
                  { label: "Total Expenses", value: "$12,910", tone: "text-white/90" },
                  { label: "Net Cash Flow", value: "$35,330", tone: "text-[#3DDC97]" },
                  { label: "Liquid Balance", value: "$81,450", tone: "text-white" },
                ].map((k) => (
                  <div key={k.label} className="liquid-glass rounded-[22px] p-4 text-left transition-transform duration-300 hover:-translate-y-0.5">
                    <span className="text-[10px] font-semibold text-white/55 uppercase tracking-wider block mb-1.5">{k.label}</span>
                    <div className={`text-2xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold tabular-nums ${k.tone}`}>{k.value}</div>
                  </div>
                ))}
              </div>

              {/* Row 2: Cashflow Bar Graph in Dark Liquid Glass Container */}
              <div className="liquid-glass-dark rounded-[24px] h-64 flex items-end justify-between px-6 pb-6 gap-2.5 relative overflow-hidden z-10">
                {/* Grid lines */}
                <div className="absolute inset-0 flex flex-col justify-between py-6 px-6 pointer-events-none">
                  {[0, 1, 2, 3].map(i => <div key={i} className="border-b border-white/[0.06]" />)}
                </div>
                {[35, 55, 42, 68, 51, 78, 65, 90, 72, 85, 92, 78].map((h, i) => (
                  <motion.div
                    key={i}
                    initial={{ height: 0 }}
                    animate={{ height: `${h}%` }}
                    transition={{ duration: 0.8, delay: 0.5 + i * 0.05, ease: "easeOut" }}
                    style={{
                      background: "linear-gradient(180deg, #4ADE80 0%, rgba(61,220,151,0.58) 55%, rgba(6,78,59,0.22) 100%)",
                    }}
                    className="flex-1 rounded-t-xl relative overflow-hidden shadow-[0_0_16px_rgba(61,220,151,0.25)]"
                  >
                    <div className="absolute inset-x-0 top-0 h-1.5 bg-[#A7F3D0]/85 rounded-t-xl" />
                  </motion.div>
                ))}
              </div>

            </div>
          </motion.div>
        </div>
      </section>

      {/* Sections below hero get #050c0d background */}
      <div className="bg-[#050c0d] relative overflow-hidden">

        {/* Features */}
        <section id="features" className="py-28 relative z-10">
          <div className="max-w-7xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="text-center max-w-3xl mx-auto mb-16"
            >
              <div className="flex justify-center mb-6">
                <div className="liquid-glass press inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-white">
                  <LayoutGrid className="h-3.5 w-3.5 text-[#3DDC97]" />
                  <span>Features</span>
                </div>
              </div>
              <h2 className="text-4xl md:text-5xl font-display tracking-tight leading-tight text-white">
                Everything. <span className="bg-[radial-gradient(ellipse_at_center,#3DDC97_0%,#10B981_55%,#047857_100%)] bg-clip-text text-transparent">One Workspace.</span>
              </h2>
              <p className="mt-6 text-muted-foreground text-sm md:text-base leading-relaxed max-w-2xl mx-auto">Manage every aspect of your financial life from one unified platform. Whether you're budgeting your personal finances, running a freelance business, managing client projects, or operating an entire company, Capient keeps everything connected, organized, and always within reach.</p>
            </motion.div>

            {/* Liquid Glass Feature Cards */}
            <div className="grid md:grid-cols-3 gap-5 lg:gap-6 relative">
              {[
                { icon: LayoutGrid, title: "Multi-planner workspace", desc: "Separate books for personal, agency, side project. Zero data crossover." },
                { icon: LineChart, title: "Live cash flow", desc: "Daily, weekly, monthly, yearly cuts of income vs expenses." },
                { icon: Wallet, title: "Multiple accounts", desc: "Bank, wallet, cash — transfers don't count as income or expense." },
                { icon: Users, title: "Client CRM", desc: "Revenue, invoices, and outstanding per client, computed automatically." },
                { icon: Receipt, title: "Invoice & receipt vault", desc: "Attach PDFs and screenshots. Link them to income and expense rows." },
                { icon: Target, title: "Goals & budgets", desc: "Track savings goals and monthly budgets with live progress." },
              ].map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.5, delay: i * 0.08, ease: "easeOut" }}
                  className="h-full"
                >
                  <div className="oneui-liquid-card rounded-[28px] p-7 h-full flex flex-col justify-between group hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
                    {/* Upper curved specular glare */}
                    <div className="absolute top-0 inset-x-0 h-1/2 rounded-t-[28px] bg-gradient-to-b from-white/[0.08] to-transparent pointer-events-none z-10" />

                    <div className="relative z-10">
                      <div className="liquid-glass h-12 w-12 rounded-2xl text-[#3DDC97] flex items-center justify-center mb-5 group-hover:scale-110 group-hover:text-white transition-all duration-300">
                        <f.icon className="h-6 w-6 stroke-[1.8]" />
                      </div>
                      <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] text-lg font-bold text-white group-hover:text-[#3DDC97] transition-colors tracking-tight">{f.title}</h3>
                      <p className="mt-2 text-sm text-white/60 leading-relaxed font-light">{f.desc}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Modules */}
        <section id="modules" className="py-28 overflow-hidden relative bg-[#030b0c]">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              >
                <div className="mb-6 inline-flex">
                  <div className="liquid-glass press inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-white">
                    <Briefcase className="h-3.5 w-3.5 text-[#3DDC97]" />
                    <span>Modules</span>
                  </div>
                </div>
                <h2 className="text-4xl md:text-5xl font-display tracking-tight leading-tight text-white">
                  Designed Around How You <span className="bg-[radial-gradient(ellipse_at_center,#3DDC97_0%,#10B981_55%,#047857_100%)] bg-clip-text text-transparent">Actually Work</span>
                </h2>
                <p className="mt-6 text-muted-foreground text-lg leading-relaxed">Most financial tools solve one problem. <span className="text-foreground/90 font-medium">Capient brings them together.</span></p>
                <p className="mt-4 text-muted-foreground leading-relaxed">Track income and expenses, forecast future cash flow, manage clients, generate invoices, monitor project profitability, organize financial documents, collaborate with your team, and gain a complete picture of your finances—all from one beautifully designed workspace.</p>
                <div className="mt-8">
                  <Link to="/auth">
                    <Button size="lg" className="glow-emerald hover:scale-105 transition-transform duration-300">
                      Join Beta
                    </Button>
                  </Link>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: 30, scale: 0.95 }}
                whileInView={{ opacity: 1, x: 0, scale: 1 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="oneui-liquid-card rounded-[32px] overflow-hidden shadow-2xl group hover:-translate-y-1 transition-all duration-500 relative"
              >
                {/* Upper specular glare */}
                <div className="absolute top-0 inset-x-0 h-2/5 rounded-t-[32px] bg-gradient-to-b from-white/[0.12] to-transparent pointer-events-none z-10" />

                <div className="border-b border-white/10 px-5 py-3.5 flex items-center justify-between text-xs text-white/70 bg-white/[0.04] backdrop-blur-md relative z-10">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 mr-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <FileText className="h-3.5 w-3.5 text-[#3DDC97]" />
                    <span className="font-mono text-[11px] text-white/90">income.planner</span>
                  </div>
                  <span className="oneui-liquid-pill px-2.5 py-0.5 text-[10px] font-semibold text-[#3DDC97]">Live Ledger</span>
                </div>
                <div className="text-xs relative z-10">
                  <div className="grid grid-cols-5 border-b border-white/10 text-white/50 py-3 px-5 uppercase tracking-wider text-[10px] font-bold bg-black/20">
                    <div>Date</div><div>Client</div><div>Description</div><div>Amount</div><div>Status</div>
                  </div>
                  {[
                    ["Nov 12", "Nova Studio", "Website redesign", "$4,500", "Paid"],
                    ["Nov 08", "Aurora Labs", "SEO retainer", "$1,800", "Advance"],
                    ["Nov 03", "Kite & Co", "Landing page", "$2,200", "Partial"],
                    ["Oct 28", "Meridian", "Brand system", "$6,900", "Paid"],
                  ].map((r, i) => (
                    <div key={i} className="grid grid-cols-5 border-b border-white/5 py-3.5 px-5 hover:bg-white/[0.06] transition-colors cursor-pointer items-center">
                      <div className="text-white/50 font-mono text-[11px]">{r[0]}</div>
                      <div className="text-white font-medium">{r[1]}</div>
                      <div className="text-white/60 truncate">{r[2]}</div>
                      <div className="font-bold text-[#3DDC97] font-mono">{r[3]}</div>
                      <div>
                        <span className="oneui-liquid-pill px-2.5 py-0.5 text-[#3DDC97] text-[10px] font-bold">
                          {r[4]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </div>
          </div>
        </section>


        {/* Built for Every Stage */}
        <section className="py-28 relative bg-[#050c0d]">
          <style>{`
            @keyframes uc-sway-1 {
              0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
              50% { transform: translate3d(-25px, 12px, 0) scale(1.05, 0.95); }
            }
            @keyframes uc-sway-2 {
              0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
              50% { transform: translate3d(30px, -15px, 0) scale(0.95, 1.06); }
            }
            @keyframes uc-sway-3 {
              0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
              50% { transform: translate3d(-18px, -12px, 0) scale(1.04, 0.96); }
            }
            @keyframes uc-sway-4 {
              0%, 100% { transform: translate3d(0, 0, 0) scale(1, 1); }
              50% { transform: translate3d(20px, 8px, 0) scale(0.96, 1.04); }
            }
            .uc-wave-1 { animation: uc-sway-1 9s ease-in-out infinite; transform-origin: center bottom; }
            .uc-wave-2 { animation: uc-sway-2 12s ease-in-out infinite 0.5s; transform-origin: center bottom; }
            .uc-wave-3 { animation: uc-sway-3 10s ease-in-out infinite 1s; transform-origin: center bottom; }
            .uc-wave-4 { animation: uc-sway-4 8s ease-in-out infinite 1.5s; transform-origin: center bottom; }
          `}</style>
          
          <div className="max-w-7xl mx-auto px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="text-center max-w-3xl mx-auto mb-16"
            >
              <div className="flex justify-center mb-6">
                <div className="liquid-glass press inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-white">
                  <Users className="h-3.5 w-3.5 text-[#3DDC97]" />
                  <span>Use Cases</span>
                </div>
              </div>
              <h2 className="text-4xl md:text-5xl font-display tracking-tight leading-tight text-white">
                Built for <span className="bg-[radial-gradient(ellipse_at_center,#3DDC97_0%,#10B981_55%,#047857_100%)] bg-clip-text text-transparent">Every Stage</span>
              </h2>
              <p className="mt-6 text-muted-foreground text-lg leading-relaxed">Designed to scale with you, from solo endeavors to growing companies.</p>
            </motion.div>
            
            <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
              {[
                {
                  icon: User,
                  title: "Personal Finance",
                  desc: "Stay on top of your spending, savings, goals, and everyday finances.",
                  waves: (
                    <>
                      <defs>
                        <linearGradient id="pf-grad-1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#047857" stopOpacity="0.9" />
                        </linearGradient>
                        <linearGradient id="pf-grad-2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3DDC97" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#059669" stopOpacity="0.95" />
                        </linearGradient>
                        <linearGradient id="pf-grad-3" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.55" />
                          <stop offset="100%" stopColor="#3DDC97" stopOpacity="0.85" />
                        </linearGradient>
                        <linearGradient id="pf-white-glow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.65" />
                          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
                        </linearGradient>
                      </defs>
                      <path d="M 0,90 Q 150,40 300,95 T 500,75 L 500,300 L 0,300 Z" fill="url(#pf-grad-1)" />
                      <path d="M 0,130 Q 180,80 340,135 T 500,115 L 500,300 L 0,300 Z" fill="url(#pf-grad-2)" />
                      <path d="M 0,170 Q 160,128 320,170 T 500,158 L 500,300 L 0,300 Z" fill="url(#pf-grad-3)" />
                      <path d="M 0,218 Q 140,185 280,218 T 500,212 L 500,300 L 0,300 Z" fill="url(#pf-white-glow)" />
                    </>
                  )
                },
                {
                  icon: Briefcase,
                  title: "Freelancers",
                  desc: "Manage clients, invoices, expenses, and project profitability in one place.",
                  waves: (
                    <>
                      <defs>
                        <linearGradient id="fl-grad-1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
                          <stop offset="100%" stopColor="#047857" stopOpacity="0.9" />
                        </linearGradient>
                        <linearGradient id="fl-grad-2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3DDC97" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#059669" stopOpacity="0.95" />
                        </linearGradient>
                        <linearGradient id="fl-grad-3" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.5" />
                          <stop offset="100%" stopColor="#3DDC97" stopOpacity="0.8" />
                        </linearGradient>
                        <linearGradient id="fl-white-glow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.65" />
                          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
                        </linearGradient>
                      </defs>
                      <path d="M 0,70 Q 120,120 250,65 T 500,75 L 500,300 L 0,300 Z" fill="url(#fl-grad-1)" />
                      <path d="M 0,115 Q 140,155 280,105 T 500,115 L 500,300 L 0,300 Z" fill="url(#fl-grad-2)" />
                      <path d="M 0,162 Q 150,198 290,152 T 500,162 L 500,300 L 0,300 Z" fill="url(#fl-grad-3)" />
                      <path d="M 0,214 Q 180,245 340,208 T 500,218 L 500,300 L 0,300 Z" fill="url(#fl-white-glow)" />
                    </>
                  )
                },
                {
                  icon: Building2,
                  title: "Businesses",
                  desc: "Collaborate with your team, monitor financial performance, and make informed decisions with confidence.",
                  waves: (
                    <>
                      <defs>
                        <linearGradient id="biz-grad-1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#047857" stopOpacity="0.9" />
                        </linearGradient>
                        <linearGradient id="biz-grad-2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3DDC97" stopOpacity="0.65" />
                          <stop offset="100%" stopColor="#059669" stopOpacity="0.95" />
                        </linearGradient>
                        <linearGradient id="biz-grad-3" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.5" />
                          <stop offset="100%" stopColor="#3DDC97" stopOpacity="0.8" />
                        </linearGradient>
                        <linearGradient id="biz-white-glow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#a7f3d0" stopOpacity="0.65" />
                          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.92" />
                          <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
                        </linearGradient>
                      </defs>
                      <path d="M 0,110 Q 140,90 280,75 T 500,70 L 500,300 L 0,300 Z" fill="url(#biz-grad-1)" />
                      <path d="M 0,150 Q 160,130 300,95 T 500,90 L 500,300 L 0,300 Z" fill="url(#biz-grad-2)" />
                      <path d="M 0,188 Q 180,168 320,140 T 500,135 L 500,300 L 0,300 Z" fill="url(#biz-grad-3)" />
                      <path d="M 0,232 Q 200,218 350,192 T 500,190 L 500,300 L 0,300 Z" fill="url(#biz-white-glow)" />
                    </>
                  )
                },
              ].map((card, i) => (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.6, delay: i * 0.15, ease: "easeOut" }}
                  className="oneui-liquid-card rounded-[34px] overflow-hidden hover:-translate-y-2 transition-all duration-500 relative group p-8 sm:p-9 flex flex-col justify-between min-h-[360px] shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_1.5px_1px_rgba(255,255,255,0.25)] border border-white/15 border-t-white/30"
                >
                  {/* Top Specular Rim Line */}
                  <div className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-r from-transparent via-white/50 to-transparent pointer-events-none z-30" />

                  {/* Ambient Halo Glow Underneath */}
                  <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-4/5 h-36 bg-[#3DDC97]/25 blur-[40px] rounded-full pointer-events-none -z-10 group-hover:opacity-100 opacity-80 transition-opacity duration-500" />

                  {/* Fluid Wave Gradients - Seamless upward alpha dissolve, zero hard clipping lines */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-72 pointer-events-none overflow-hidden rounded-b-[34px] z-0"
                    style={{
                      maskImage: "linear-gradient(to top, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)",
                      WebkitMaskImage: "linear-gradient(to top, rgba(0,0,0,1) 50%, rgba(0,0,0,0) 100%)"
                    }}
                  >
                    <div className="absolute -bottom-8 -inset-x-6 top-0 filter blur-[16px] opacity-95 group-hover:scale-105 transition-all duration-700">
                      <svg viewBox="0 0 500 300" className="w-full h-full" preserveAspectRatio="none">
                        {card.waves}
                      </svg>
                    </div>
                  </div>

                  {/* Visible Watermark Background SVG Icon */}
                  <card.icon className="absolute -bottom-6 -right-6 w-36 h-36 text-white/[0.18] pointer-events-none group-hover:scale-110 group-hover:rotate-3 transition-transform duration-700 z-10 stroke-[1.2]" />

                  {/* Card Content */}
                  <div className="relative z-20">
                    <div className="liquid-glass w-13 h-13 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-all duration-500">
                      <card.icon className="w-6 h-6 text-white group-hover:text-[#3DDC97] transition-colors" />
                    </div>

                    <h3 className="text-xl sm:text-2xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white mb-2.5 tracking-tight">
                      {card.title}
                    </h3>

                    <p className="text-white/65 text-xs sm:text-[13px] leading-relaxed font-light max-w-sm">
                      {card.desc}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section id="pricing" className="relative z-20 min-h-[70vh] py-24 px-6 flex flex-col justify-center items-center overflow-hidden bg-[#050c0d]">

          <div className="max-w-4xl mx-auto text-center relative z-10 my-auto">
            {/* Badge */}
            <div className="flex justify-center mb-6">
              <div className="liquid-glass press inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold text-white">
                <Target className="h-3.5 w-3.5 text-[#3DDC97]" />
                <span>Get Started</span>
              </div>
            </div>

            {/* Title */}
            <h2 className="text-4xl md:text-5xl font-display tracking-tight leading-tight text-white">
              Start with your <span className="bg-[radial-gradient(ellipse_at_center,#3DDC97_0%,#10B981_55%,#047857_100%)] bg-clip-text text-transparent">first planner</span>.
            </h2>

            {/* Subtitle */}
            <p className="mt-6 text-muted-foreground text-lg max-w-xl mx-auto leading-relaxed">
              Join entrepreneurs and agencies who have brought calm and clarity to their finances. Free while in preview. No credit card required.
            </p>

            {/* Actions & Raw Avatars (No rectangle container!) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-10 flex flex-col sm:flex-row justify-center items-center gap-6"
            >
              <Link to="/auth">
                <div className="p-[1px] rounded-full bg-[linear-gradient(to_top,rgba(167,243,208,0.9)_0%,rgba(61,220,151,0.6)_35%,transparent_80%)] inline-flex shadow-[0_0_30px_rgba(61,220,151,0.35)]">
                  <Button size="lg" className="h-12 px-8 rounded-full bg-[#3DDC97] text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold hover:bg-[#3DDC97]/90 hover:scale-[1.02] transition-all duration-300">
                    Enroll Beta <ArrowRight className="ml-2 h-4 w-4 stroke-[2.5]" />
                  </Button>
                </div>
              </Link>

              {/* Raw Avatars stack without rectangle box container */}
              <div className="flex items-center gap-3">
                <div className="flex -space-x-3">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="w-9 h-9 rounded-full border-2 border-[#050c0d] bg-background flex items-center justify-center relative overflow-hidden shadow-md transition-transform hover:scale-110 hover:z-10">
                      <img src={`https://api.dicebear.com/7.x/notionists/svg?seed=user${i + 42}`} alt="" className="w-8 h-8 object-contain" />
                    </div>
                  ))}
                  <div className="w-9 h-9 rounded-full border-2 border-[#050c0d] bg-[#121417] flex items-center justify-center text-[10px] font-bold text-[#3DDC97] shadow-md z-10">
                    +1k
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Footer */}
        <MarketingFooter />
      </div>
    </div>
  );
}
