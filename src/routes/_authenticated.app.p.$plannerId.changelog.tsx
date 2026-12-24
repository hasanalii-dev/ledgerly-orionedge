import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, CheckCircle2, Layers, Move } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LiquidGlassSegmented } from "@/components/ui/liquid-glass-pills";

function ConfettiIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 19L9.5 7.5L16.5 14.5L5 19Z" fill="#3DDC97" stroke="#3DDC97" strokeWidth="1.5" />
      <path d="M12.5 5.5C13.5 4 15.5 3.5 16.5 4.5C17.5 5.5 16.5 7.5 18 8.5" stroke="#FBBF24" strokeWidth="1.9" />
      <path d="M15.5 11.5C17.2 10.8 18.8 11.6 19.5 13.2" stroke="#38BDF8" strokeWidth="1.9" />
      <circle cx="9.5" cy="4.5" r="1.2" fill="#FB7185" />
      <rect x="19.2" y="5.8" width="2.4" height="2.4" rx="0.6" transform="rotate(25 19.2 5.8)" fill="#3DDC97" />
      <circle cx="19" cy="17.5" r="1.2" fill="#FBBF24" />
    </svg>
  );
}

function ChangelogPage() {
  const { plannerId } = Route.useParams();
  const stageRef = useRef<HTMLDivElement>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [showConfetti, setShowConfetti] = useState(true);
  const [lensShape, setLensShape] = useState<"pill" | "dock">("pill");
  const [glint, setGlint] = useState({ x: 30, y: 25 });

  useEffect(() => {
    setShowConfetti(true);
    const timer = window.setTimeout(() => setShowConfetti(false), 2300);
    return () => window.clearTimeout(timer);
  }, [confettiKey]);

  const replayConfetti = () => {
    setConfettiKey((k) => k + 1);
  };

  const otherChanges = [
    {
      title: "Introducing Lumen AI Workspace Assistant",
      detail: "Ask Lumen for live financial summaries, search transactions/invoices/notes, run instant math, or jump to any tab — with named chat history, word-by-word blur fade-in, Quick Questions drop-up, and mobile dock transformation.",
    },
    {
      title: "Auto-Update Reload Banner & Landing Liquid Glass",
      detail: "Automatic new-version detection strip prompting users to reload on updates, faster landing page loader shimmer, and Liquid Glass widget tables.",
    },
    {
      title: "Wave Gradient KPI Cards & Winter Update",
      detail: "Layered wave gradients with 180deg text lighting across Dashboard, Analytics, Notifications, and Investments, plus inside-card snowfall and blurred bottom snowdrifts.",
    },
    {
      title: "Full-Page Invoice PDF Studio & Analytics",
      detail: "Dedicated full-screen PDF Studio with 50%–140% live preview zoom, top-lit gradient histogram bars, glowing capsule candles, and a redesigned Calculator UI.",
    },
    {
      title: "Counters, Sound Effects & Custom Context Menus",
      detail: "Animated KPI number counters on tab loads, synthesized Web Audio cues, and Liquid Glass right-click menus globally and for sidebar planners.",
    },
  ];

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-20 md:pb-8 font-['Questrial',_sans-serif] relative">
      {/* Confetti Burst Animation Overlay */}
      <AnimatePresence>
        {showConfetti && (
          <div
            key={confettiKey}
            aria-hidden
            className="fixed inset-0 z-[90] flex items-start justify-center pt-24 overflow-hidden pointer-events-none"
          >
            {Array.from({ length: 28 }).map((_, i) => {
              const colors = ["#3DDC97", "#38BDF8", "#FBBF24", "#FB7185", "#FFFFFF"];
              const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.12;
              const dist = 130 + (i % 5) * 48;
              const dx = Math.cos(angle) * dist;
              const dy = Math.sin(angle) * (dist * 0.6) - 40;
              const isCircle = i % 3 === 0;
              const color = colors[i % colors.length];
              return (
                <motion.span
                  key={i}
                  initial={{ opacity: 0, x: 0, y: 0, scale: 0.2, rotate: 0 }}
                  animate={{
                    opacity: [0, 1, 1, 0],
                    x: [0, dx * 0.72, dx],
                    y: [0, dy, dy + 145],
                    scale: [0.3, 1.08, 0.82],
                    rotate: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
                  }}
                  transition={{
                    duration: 1.9 + (i % 3) * 0.2,
                    delay: (i % 6) * 0.025,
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
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={replayConfetti}
              title="Replay Confetti"
              aria-label="Replay Confetti"
              className="liquid-glass press h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ConfettiIcon className="h-5 w-5" />
            </button>
            <h1 className="font-['Samsung_Sharp_Sans',_sans-serif] text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Changelog
            </h1>
            <span className="liquid-glass text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full text-[#3DDC97]">
              v0.35
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            What&apos;s new in Capient.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          asChild
          className="liquid-glass press rounded-full text-xs text-white/85 hover:text-white gap-1.5 h-9 px-4 self-start sm:self-auto border-0"
        >
          <Link to="/app/p/$plannerId/dashboard" params={{ plannerId }}>
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </Link>
        </Button>
      </div>

      {/* Capient v0.35 Release Section */}
      <section className="rounded-2xl border border-white/10 bg-[#0c100e] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base sm:text-lg text-white">
              Capient v0.35
            </span>
            <span className="liquid-glass px-2.5 py-0.5 rounded-full text-[#3DDC97] text-[10px] font-semibold uppercase tracking-wider">
              Latest
            </span>
          </div>
          <span className="text-xs text-muted-foreground">December 2026</span>
        </div>

        {/* Highlighted Headline: Introducing Liquid Glass to UI */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Layers className="h-4 w-4 text-[#3DDC97]" />
              </span>
              <h2 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base sm:text-lg text-white">
                Introducing Liquid Glass to UI
              </h2>
            </div>

            <LiquidGlassSegmented
              layoutId="changelogLensModePill"
              value={lensShape}
              onChange={setLensShape}
              buttonClassName="px-3 py-1 text-[11px] font-semibold"
              options={[
                { id: "pill", label: "Pill" },
                { id: "dock", label: "Bar" },
              ]}
            />
          </div>

          <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
            A new refractive Liquid Glass material across docks, navigation pills, dropdowns, modals, and cards with real-time optical lensing and specular rim light.
          </p>

          {/* Interactive Visual Demo of Liquid Glass with Layered Wave Gradients */}
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
              setGlint({ x, y });
            }}
            className="relative h-56 sm:h-60 w-full rounded-2xl border border-white/10 bg-[#040706] overflow-hidden flex items-center justify-center select-none"
          >
            <style>{`
              @keyframes cl-scroll-left {
                0% { transform: translate3d(0%, 0px, 0); }
                50% { transform: translate3d(-25%, -14px, 0); }
                100% { transform: translate3d(-50%, 0px, 0); }
              }
              @keyframes cl-scroll-right {
                0% { transform: translate3d(-50%, 6px, 0); }
                50% { transform: translate3d(-25%, -12px, 0); }
                100% { transform: translate3d(0%, 6px, 0); }
              }
              @keyframes cl-scroll-fast {
                0% { transform: translate3d(0%, 10px, 0); }
                50% { transform: translate3d(-25%, -10px, 0); }
                100% { transform: translate3d(-50%, 10px, 0); }
              }
              .cl-w1 { animation: cl-scroll-left 7s linear infinite; will-change: transform; }
              .cl-w2 { animation: cl-scroll-right 9.5s linear infinite; will-change: transform; }
              .cl-w3 { animation: cl-scroll-fast 5.8s linear infinite; will-change: transform; }
              .cl-w4 { animation: cl-scroll-right 6.8s linear infinite; will-change: transform; }
            `}</style>

            {/* Flowing Green-Spectrum Wave Gradients + Bright White Bottom Wave */}
            <div aria-hidden className="absolute -inset-x-6 -inset-y-4 opacity-95 filter blur-[20px] pointer-events-none">
              <svg viewBox="0 0 1600 320" className="w-[200%] h-full cl-w1" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="cl-grad-green-1" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#065F46" />
                    <stop offset="25%" stopColor="#047857" />
                    <stop offset="50%" stopColor="#065F46" />
                    <stop offset="75%" stopColor="#0D9488" />
                    <stop offset="100%" stopColor="#065F46" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0,95 Q 200,20 400,95 T 800,95 T 1200,95 T 1600,95 L 1600,340 L 0,340 Z"
                  fill="url(#cl-grad-green-1)"
                  opacity="0.88"
                />
              </svg>

              <svg viewBox="0 0 1600 320" className="w-[200%] h-full cl-w2 absolute inset-0" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="cl-grad-green-2" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#059669" />
                    <stop offset="25%" stopColor="#10B981" />
                    <stop offset="50%" stopColor="#14B8A6" />
                    <stop offset="75%" stopColor="#10B981" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0,145 Q 200,65 400,145 T 800,145 T 1200,145 T 1600,145 L 1600,340 L 0,340 Z"
                  fill="url(#cl-grad-green-2)"
                  opacity="0.85"
                />
              </svg>

              <svg viewBox="0 0 1600 320" className="w-[200%] h-full cl-w3 absolute inset-0" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="cl-grad-green-3" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#3DDC97" />
                    <stop offset="25%" stopColor="#4ADE80" />
                    <stop offset="50%" stopColor="#2DD4BF" />
                    <stop offset="75%" stopColor="#6EE7B7" />
                    <stop offset="100%" stopColor="#3DDC97" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0,188 Q 200,118 400,188 T 800,188 T 1200,188 T 1600,188 L 1600,340 L 0,340 Z"
                  fill="url(#cl-grad-green-3)"
                  opacity="0.88"
                />
              </svg>

              <svg viewBox="0 0 1600 320" className="w-[200%] h-full cl-w4 absolute inset-0" preserveAspectRatio="none">
                <path
                  d="M 0,242 Q 200,188 400,242 T 800,242 T 1200,242 T 1600,242 L 1600,340 L 0,340 Z"
                  fill="#FFFFFF"
                  opacity="0.92"
                />
              </svg>
            </div>

            {/* Subtle Contrast Veil & Micro Grid */}
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-b from-[#040706]/45 via-transparent to-transparent pointer-events-none"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:20px_20px] opacity-30 pointer-events-none"
            />

            {/* Backdrop Sample Typography Behind the Glass */}
            <div aria-hidden className="pointer-events-none relative z-0 flex flex-col items-center gap-1 text-center px-4">
              <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-white/65">
                OPTICAL REFRACTION DEMO
              </span>
              <span className="font-['Samsung_Sharp_Sans',_sans-serif] text-3xl sm:text-4xl font-bold tracking-tight text-white/90">
                $24,850.00
              </span>
              <span className="text-xs text-white/65">
                Real-time wave lensing &amp; specular rim highlight
              </span>
            </div>

            {/* Draggable Capient Liquid Glass Surface (crystal refraction over waves) */}
            <motion.div
              drag
              dragConstraints={stageRef}
              dragElastic={0.12}
              dragMomentum={false}
              whileHover={{ scale: 1.03 }}
              whileDrag={{ scale: 1.06, cursor: "grabbing" }}
              className={`liquid-glass-dock touch-none cursor-grab relative z-10 overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.28)] flex items-center justify-between gap-4 ${
                lensShape === "pill"
                  ? "rounded-full px-5 py-3 min-w-[215px] sm:min-w-[245px]"
                  : "rounded-[24px] px-5 py-3.5 w-[270px] sm:w-[320px]"
              }`}
              style={{
                background:
                  "linear-gradient(135deg, rgba(255,255,255,0.09) 0%, rgba(6,10,8,0.32) 48%, rgba(4,8,7,0.42) 100%)",
                backdropFilter: "url(#liquid-lens-bar) blur(1px) saturate(165%) contrast(1.08) brightness(0.92)",
                WebkitBackdropFilter: "blur(3px) saturate(165%) brightness(0.92)",
              }}
            >
              <div
                aria-hidden
                className="glass-border-fade"
                style={{
                  background: `radial-gradient(circle at ${glint.x}% ${glint.y}%, rgba(255,255,255,0.58) 0%, rgba(61,220,151,0.22) 34%, rgba(255,255,255,0.08) 70%, transparent 100%)`,
                }}
              />
              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <span className="h-7 w-7 rounded-full bg-white/[0.1] border border-white/20 flex items-center justify-center shrink-0">
                  <ConfettiIcon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white truncate">
                    Capient v0.35
                  </div>
                  <div className="text-[10px] text-white/75 truncate">
                    {lensShape === "pill" ? "Nav Pill Preview" : "Action Bar Preview"}
                  </div>
                </div>
              </div>
              <span className="relative z-10 inline-flex items-center gap-1 text-[10px] font-medium text-white/85 bg-white/[0.1] border border-white/20 rounded-full px-2.5 py-0.5 shrink-0">
                <Move className="h-3 w-3" /> Drag
              </span>
            </motion.div>

            <span className="pointer-events-none absolute bottom-2.5 left-3.5 text-[10px] text-white/55 font-mono">
              Drag the glass over the waves &amp; numbers
            </span>
          </div>
        </div>

        {/* Remaining v0.30 Release Notes */}
        <ul className="space-y-3 border-t border-white/10 pt-4">
          {otherChanges.map((item) => (
            <li key={item.title} className="flex items-start gap-3">
              <span className="liquid-glass h-7 w-7 rounded-xl inline-flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#3DDC97]" />
              </span>
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-white">{item.title}</div>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Previous Release */}
      <section className="rounded-2xl border border-white/10 bg-[#0c100e] p-5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-sm text-white/90">
              Capient v0.25
            </span>
            <span className="liquid-glass px-2 py-0.5 rounded-full text-[10px] text-white/70 font-medium">
              Archive
            </span>
          </div>
          <span className="text-xs text-muted-foreground">Prior Release</span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Multi-workspace financial planner suite covering Monthly Ledgers, Accounts, Investments, Loans, Goals, Invoicing Studio, Financial Calendar, Notifications, and Tax Center.
        </p>
      </section>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/changelog")({
  component: ChangelogPage,
});
