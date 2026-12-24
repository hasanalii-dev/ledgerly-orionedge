import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { EditableTable, CellInput, CellSelect } from "@/components/editable-table";
import { ACCOUNT_KINDS, formatMoney } from "@/lib/format";
import { useEffect, useRef, useState } from "react";
import { Download, Wallet, Pencil } from "lucide-react";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/export-excel";
import { haptics } from "@/lib/haptics";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/accounts")({
  component: AccountsPage,
});

type Row = { id: string; name: string; kind: string; currency: string; opening_balance: number; color: string | null };

function buildSineWavePath(
  yBase: number,
  amp1: number,
  amp2: number,
  phase: number,
): string {
  const width = 320;
  const height = 460;
  const steps = 16;
  const pts: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = -20 + t * (width + 40);
    const y =
      yBase +
      Math.sin(t * Math.PI * 2 + phase) * amp1 +
      Math.cos(t * Math.PI * 3.5 + phase * 1.4) * amp2;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)},${y.toFixed(1)}`);
  }

  return `${pts.join(" ")} L 340,${height} L -20,${height} Z`;
}

function getCardWaveTheme(kind: string, seedIndex: number) {
  const k = (kind || "bank").toLowerCase().replace(/[\s_]+/g, "");
  const v = Math.abs(seedIndex) % 4;

  switch (k) {
    case "forexaccount":
    case "forex": {
      const variants = [
        { bg: "#040812", dark: "#17325c", mid: "#2563eb", light: "#60a5fa", phase: 0.3 },
        { bg: "#040811", dark: "#1e3a5f", mid: "#0284c7", light: "#7dd3fc", phase: 1.7 },
      ];
      return variants[v % variants.length];
    }
    case "creditcard":
    case "credit": {
      const variants = [
        { bg: "#090307", dark: "#6b1033", mid: "#be185d", light: "#fb7185", phase: 0.8 },
        { bg: "#080306", dark: "#7f1d1d", mid: "#e11d48", light: "#fda4af", phase: 2.3 },
      ];
      return variants[v % variants.length];
    }
    case "wallet":
    case "digitalwallet": {
      const variants = [
        { bg: "#080602", dark: "#5c3409", mid: "#b45309", light: "#f59e0b", phase: 0.4 },
        { bg: "#080502", dark: "#78350f", mid: "#d97706", light: "#fbbf24", phase: 1.9 },
        { bg: "#070502", dark: "#713f12", mid: "#ca8a04", light: "#fde047", phase: 3.1 },
      ];
      return variants[v % variants.length];
    }
    case "cash": {
      const variants = [
        { bg: "#03090b", dark: "#0f4c5c", mid: "#0891b2", light: "#22d3ee", phase: 0.6 },
        { bg: "#03090a", dark: "#115e59", mid: "#0d9488", light: "#5eead4", phase: 2.2 },
      ];
      return variants[v % variants.length];
    }
    case "cryptowallet":
    case "crypto": {
      const variants = [
        { bg: "#040812", dark: "#0c4a6e", mid: "#0284c7", light: "#38bdf8", phase: 1.1 },
        { bg: "#040911", dark: "#155e75", mid: "#0ea5e9", light: "#67e8f9", phase: 2.7 },
      ];
      return variants[v % variants.length];
    }
    case "loanaccount":
    case "loan":
    case "debt":
      return { bg: "#080402", dark: "#6c2710", mid: "#c2410c", light: "#fb923c", phase: 1.4 };
    case "bank":
    case "bankaccount":
    default: {
      // Richer emerald shade variations keeping unified bank theme
      const variants = [
        { bg: "#030806", dark: "#064e3b", mid: "#059669", light: "#3DDC97", phase: 0.2 },
        { bg: "#030807", dark: "#0f5448", mid: "#0d9488", light: "#5eead4", phase: 1.6 },
        { bg: "#030805", dark: "#14532d", mid: "#16a34a", light: "#4ade80", phase: 2.9 },
        { bg: "#030806", dark: "#065f46", mid: "#10b981", light: "#6ee7b7", phase: 4.1 },
      ];
      return variants[v];
    }
  }
}

function getCardNetwork(id: string, index: number): "visa" | "mastercard" {
  const charCode = id ? id.charCodeAt(0) : index;
  return (charCode + index) % 2 === 0 ? "visa" : "mastercard";
}

interface PremiumPortraitCardProps {
  account: Row;
  cardIndex: number;
  liveBalance: number;
  cardCurrency: string;
  isActive: boolean;
  onEdit: (e: React.MouseEvent) => void;
}

function PremiumPortraitCard({
  account,
  cardIndex,
  liveBalance,
  cardCurrency,
  isActive,
  onEdit,
}: PremiumPortraitCardProps) {
  const theme = getCardWaveTheme(account.kind || "bank", cardIndex);
  const network = getCardNetwork(account.id, cardIndex);
  const kindLabel =
    ACCOUNT_KINDS.find((k) => k.value === account.kind)?.label ||
    (account.kind || "Bank Account").replace(/_/g, " ");

  // 4 layered sine waves across different Y axes:
  // Highest wave = darkest color shade -> mid -> light -> lowest bottom wave = white
  const waveHighestDark = buildSineWavePath(96 + (cardIndex % 3) * 14, 24, 10, theme.phase);
  const waveMid = buildSineWavePath(178 + (cardIndex % 2) * 14, 26, 12, theme.phase + 1.45);
  const waveLowLight = buildSineWavePath(252, 22, 9, theme.phase + 2.85);
  const waveLowestWhite = buildSineWavePath(322, 18, 8, theme.phase + 4.1);

  return (
    <div
      style={{ backgroundColor: theme.bg }}
      className="relative overflow-hidden group w-full h-full rounded-[24px] p-5 flex flex-col justify-between select-none"
    >
      {/* Blurred Multi-Layer Sine Wave Gradient Mesh */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-8 blur-[28px] sm:blur-[32px]"
      >
        <svg viewBox="0 0 320 440" preserveAspectRatio="none" className="h-full w-full">
          <path d={waveHighestDark} fill={theme.dark} />
          <path d={waveMid} fill={theme.mid} opacity="0.92" />
          <path d={waveLowLight} fill={theme.light} opacity="0.88" />
          <path d={waveLowestWhite} fill="#ffffff" opacity="0.86" />
        </svg>
      </div>

      {/* Subtle legibility gradient so crisp white text gleams clearly over bright bottom wave */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.45)_0%,transparent_28%,transparent_58%,rgba(0,0,0,0.52)_100%)]"
      />

      {/* Specular hover sweep */}
      <div className="pointer-events-none absolute inset-0 w-[200%] h-full bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-[160%] -skew-x-[20deg] group-hover:translate-x-[60%] transition-transform duration-1000 ease-out" />

      {/* Top row: Account name/digits left + Discreet Edit, Golden NFC & Gold EMV Chip at top-right */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12px] font-semibold tracking-wide text-white/90 truncate">
            {account.name}
          </div>
          <div className="text-[10px] font-mono tracking-[0.18em] text-white/60 mt-0.5">
            •••• {account.id.slice(0, 4).toUpperCase()}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onEdit}
            className="h-7 w-7 rounded-full bg-black/25 hover:bg-black/45 text-white/85 hover:text-white border-0 backdrop-blur-sm md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0"
            title="Edit Account Balance"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>

          {/* Flat Matte Gold EMV Chip (no shine) */}
          <div
            aria-hidden
            className="h-[22px] w-[30px] rounded-[5px] relative overflow-hidden shrink-0 border border-[#b68928]/60 bg-[#d4a644]"
          >
            <svg viewBox="0 0 30 22" className="w-full h-full opacity-55" fill="none" stroke="rgba(45,28,5,0.75)" strokeWidth="0.9">
              <rect x="3" y="3" width="24" height="16" rx="2.5" />
              <line x1="10.5" y1="3" x2="10.5" y2="19" />
              <line x1="19.5" y1="3" x2="19.5" y2="19" />
              <line x1="3" y1="8.5" x2="10.5" y2="8.5" />
              <line x1="3" y1="13.5" x2="10.5" y2="13.5" />
              <line x1="19.5" y1="8.5" x2="27" y2="8.5" />
              <line x1="19.5" y1="13.5" x2="27" y2="13.5" />
            </svg>
          </div>

          {/* Golden Tap-to-Pay / Contactless NFC Icon */}
          <svg
            aria-label="Contactless NFC"
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px] text-[#F5C451] shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
          >
            <path d="M7 14.5a3.5 3.5 0 0 0 0-5" />
            <path d="M10.5 16.8a6.8 6.8 0 0 0 0-9.6" />
            <path d="M14.2 19.2a10.2 10.2 0 0 0 0-14.4" />
          </svg>
        </div>
      </div>

      {/* Bottom row: Balance left + Larger VISA / Mastercard emblem right */}
      <div className="relative z-10 flex items-end justify-between gap-2 mt-auto">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.14em] text-white/75 font-semibold truncate">
            {kindLabel}
          </div>
          <div className="font-display text-xl sm:text-[23px] font-bold text-white tracking-tight tabular-nums leading-tight mt-0.5 truncate">
            {formatMoney(liveBalance, cardCurrency)}
          </div>
        </div>

        {/* Larger Visa / Mastercard Brand Emblem (bottom-right) */}
        {network === "visa" ? (
          <div
            aria-label="Visa"
            className="text-[24px] sm:text-[26px] font-['Samsung_Sharp_Sans',_sans-serif] font-black italic tracking-tight text-white leading-none shrink-0"
            style={{ writingMode: "vertical-rl" }}
          >
            VISA
          </div>
        ) : (
          <div aria-label="Mastercard" className="relative flex flex-col items-center shrink-0">
            <div className="flex flex-col -space-y-3">
              <span className="h-7 w-7 rounded-full bg-[#EB001B]/95" />
              <span className="h-7 w-7 rounded-full bg-[#F79E1B]/90 mix-blend-screen" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface TiltedCardCarouselProps {
  rows: Row[];
  balMap: Map<string, number>;
  currency: string;
  onEdit: (account: Row, liveBalance: number) => void;
}

const DESKTOP_CARD_W = 224;
const DESKTOP_STEP = 256;
const MOBILE_CARD_W = 204;
const MOBILE_STEP = 230;

function TiltedCardCarousel({ rows, balMap, currency, onEdit }: TiltedCardCarouselProps) {
  const initialMid = Math.floor((Math.max(1, rows.length) - 1) / 2);
  const [focusFloat, setFocusFloat] = useState(initialMid);
  const focusFloatRef = useRef(initialMid);
  const targetFloatRef = useRef(initialMid);
  const hasCenteredRef = useRef(rows.length > 0);
  const lastHapticIndexRef = useRef(initialMid);
  const [isDragging, setIsDragging] = useState(false);
  const [isCompact, setIsCompact] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; startFloat: number; locked: "x" | "y" | null } | null>(null);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);
  const didDragRef = useRef(false);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const maxIndex = Math.max(0, rows.length - 1);
  const cardW = isCompact ? MOBILE_CARD_W : DESKTOP_CARD_W;
  const cardH = Math.round(cardW / 0.65);
  const stepPx = isCompact ? MOBILE_STEP : DESKTOP_STEP;

  const setFloatImmediate = (val: number) => {
    const clamped = Math.max(-0.35, Math.min(maxIndex + 0.35, val));
    const roundedIdx = Math.max(0, Math.min(maxIndex, Math.round(clamped)));
    if (roundedIdx !== lastHapticIndexRef.current) {
      lastHapticIndexRef.current = roundedIdx;
      haptics.selection();
    }
    focusFloatRef.current = clamped;
    setFocusFloat(clamped);
  };

  const animateTo = (target: number, fireHaptic = false) => {
    const clampedTarget = Math.max(0, Math.min(maxIndex, target));
    if (fireHaptic && clampedTarget !== lastHapticIndexRef.current) {
      lastHapticIndexRef.current = clampedTarget;
      haptics.selection();
    }
    targetFloatRef.current = clampedTarget;
    if (animRef.current) cancelAnimationFrame(animRef.current);

    let vel = 0;
    const tick = () => {
      const curr = focusFloatRef.current;
      const diff = clampedTarget - curr;
      vel = (vel + diff * 0.2) * 0.7;
      const next = curr + vel;
      if (Math.abs(diff) < 0.002 && Math.abs(vel) < 0.002) {
        focusFloatRef.current = clampedTarget;
        setFocusFloat(clampedTarget);
        animRef.current = null;
        return;
      }
      focusFloatRef.current = next;
      setFocusFloat(next);
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasCenteredRef.current && rows.length > 0) {
      const mid = Math.floor((rows.length - 1) / 2);
      hasCenteredRef.current = true;
      lastHapticIndexRef.current = mid;
      focusFloatRef.current = mid;
      targetFloatRef.current = mid;
      setFocusFloat(mid);
      return;
    }
    if (focusFloatRef.current > maxIndex) {
      setFloatImmediate(maxIndex);
    }
  }, [maxIndex, rows.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rows.length <= 1) return;
    if ((e.target as HTMLElement).closest("button")) return;
    if (animRef.current) cancelAnimationFrame(animRef.current);

    didDragRef.current = false;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startFloat: focusFloatRef.current,
      locked: null,
    };
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;

    if (!drag.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.locked = "y";
        return;
      }
      drag.locked = "x";
      setIsDragging(true);
      didDragRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }

    if (drag.locked !== "x") return;

    const now = performance.now();
    const dt = Math.max(8, now - lastTimeRef.current);
    velocityRef.current = ((lastXRef.current - e.clientX) / stepPx) * (16 / dt);
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;

    setFloatImmediate(drag.startFloat - dx / stepPx);
  };

  const handlePointerUp = () => {
    const drag = dragStartRef.current;
    dragStartRef.current = null;
    if (!drag || drag.locked !== "x") return;
    setIsDragging(false);
    const projected = focusFloatRef.current + velocityRef.current * 4.5;
    animateTo(Math.round(projected), true);
  };

  const activeIndex = Math.max(0, Math.min(maxIndex, Math.round(focusFloat)));

  // Continuous presence for empty outer slots beside first (index 0) and last (maxIndex) cards
  const endLogoSlots = [
    {
      key: "start-logo",
      x: (-1 - focusFloat) * stepPx,
      presence: Math.max(0, Math.min(1, 1 - focusFloat)),
      rotateDeg: -6,
    },
    {
      key: "end-logo",
      x: (rows.length - focusFloat) * stepPx,
      presence: Math.max(0, Math.min(1, 1 - (maxIndex - focusFloat))),
      rotateDeg: 6,
    },
  ];

  return (
    <div className="relative w-full flex flex-col items-center">
      {/* Centered Tilted Coverflow Stage - Horizontal fade mask on ends */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          height: cardH + 56,
          touchAction: "pan-y",
          WebkitMaskImage:
            "linear-gradient(to right, transparent 0%, black 11%, black 89%, transparent 100%)",
          maskImage:
            "linear-gradient(to right, transparent 0%, black 11%, black 89%, transparent 100%)",
        }}
        className="no-scrollbar relative w-full overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
      >
        {/* Empty Start & End Slots: Capient symbol fades, scales & unblurs dynamically as cards move */}
        {endLogoSlots.map((slot) => (
          <div
            key={slot.key}
            aria-hidden
            style={{
              width: cardW,
              height: cardH,
              zIndex: 5,
              opacity: slot.presence,
              transform: `translate3d(${slot.x}px, 14px, 0) scale(${0.84 + 0.14 * slot.presence}) rotate(${slot.rotateDeg * (0.4 + 0.6 * slot.presence)}deg)`,
              filter: slot.presence > 0.99 ? "none" : `blur(${((1 - slot.presence) * 10).toFixed(1)}px)`,
              transition: isDragging
                ? "none"
                : "transform 360ms cubic-bezier(0.22, 1.08, 0.36, 1), opacity 300ms ease, filter 300ms ease",
              willChange: "transform, opacity, filter",
            }}
            className="pointer-events-none absolute flex items-center justify-center"
          >
            <div className="relative flex flex-col items-center justify-center">
              <div className="absolute h-44 w-44 rounded-full bg-[#3DDC97]/15 blur-3xl" />
              <div className="relative h-32 w-32 sm:h-40 sm:w-40">
                <img
                  src="/logowg.png"
                  alt="Capient"
                  className="h-full w-full object-contain opacity-65"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{
                    WebkitMaskImage: "url('/logowg.png')",
                    maskImage: "url('/logowg.png')",
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                  }}
                >
                  <div
                    className="h-full w-full -skew-x-12 bg-gradient-to-r from-transparent via-white/85 to-transparent"
                    style={{ animation: "shimmer 2.8s ease-in-out infinite" }}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}

        {rows.map((a, i) => {
          const live = Number(a.opening_balance ?? 0) + (balMap.get(a.id) ?? 0);
          const cardCurrency = a.currency || currency || "USD";
          const d = i - focusFloat;
          const absD = Math.abs(d);

          if (absD > 3.2) return null;

          const translateX = d * stepPx;
          const translateY = Math.min(absD, 2.2) * 14;
          const rotateDeg = Math.max(-14, Math.min(14, d * 7.5));
          const scale = Math.max(0.84, 1 - absD * 0.1);
          const opacity = absD > 2.25 ? Math.max(0, 1 - (absD - 2.25) * 1.1) : Math.max(0.8, 1 - absD * 0.11);
          const zIndex = Math.round(30 - absD * 10);
          const isCenter = Math.round(focusFloat) === i;

          return (
            <div
              key={a.id}
              onClick={() => {
                if (didDragRef.current) return;
                if (activeIndex !== i) animateTo(i, true);
              }}
              style={{
                width: cardW,
                height: cardH,
                zIndex,
                opacity,
                transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale}) rotate(${rotateDeg}deg)`,
                transition: isDragging
                  ? "none"
                  : "transform 360ms cubic-bezier(0.22, 1.08, 0.36, 1), opacity 260ms ease",
                willChange: "transform, opacity",
              }}
              className="absolute cursor-pointer"
            >
              <PremiumPortraitCard
                account={a}
                cardIndex={i}
                liveBalance={live}
                cardCurrency={cardCurrency}
                isActive={isCenter}
                onEdit={(e) => {
                  e.stopPropagation();
                  onEdit(a, live);
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Dotted Navigator */}
      {rows.length > 1 && (
        <div className="flex items-center gap-2 -mt-1">
          {rows.map((r, i) => (
            <button
              key={r.id}
              type="button"
              onClick={() => animateTo(i, true)}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                activeIndex === i ? "w-6 bg-[#3DDC97]" : "w-1.5 bg-white/20 hover:bg-white/50",
              )}
              title={`Go to account ${i + 1}`}
              aria-label={`Go to account ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AccountsPage() {
  const { plannerId } = Route.useParams();
  const [uid, setUid] = useState("");
  const currency = usePlannerCurrency(plannerId);
  const qc = useQueryClient();

  const [editAcc, setEditAcc] = useState<Row | null>(null);
  const [editAmt, setEditAmt] = useState("");
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? ""));
  }, []);

  const { data: rows = [] } = useQuery({
    queryKey: ["accounts", plannerId],
    queryFn: async () =>
      ((await supabase.from("accounts").select("*").eq("planner_id", plannerId).order("name")).data ?? []) as unknown as Row[],
  });

  const { data: bals = [] } = useQuery({
    queryKey: ["account_balances", plannerId],
    queryFn: async () => {
      const [{ data: inc }, { data: exp }, { data: trf }] = await Promise.all([
        supabase.from("income_entries").select("account_id, amount").eq("planner_id", plannerId),
        supabase.from("expense_entries").select("account_id, amount").eq("planner_id", plannerId),
        supabase.from("transfers").select("from_account_id, to_account_id, amount").eq("planner_id", plannerId),
      ]);
      const map = new Map<string, number>();
      (inc ?? []).forEach((r) => {
        if (r.account_id) map.set(r.account_id, (map.get(r.account_id) ?? 0) + Number(r.amount));
      });
      (exp ?? []).forEach((r) => {
        if (r.account_id) map.set(r.account_id, (map.get(r.account_id) ?? 0) - Number(r.amount));
      });
      (trf ?? []).forEach((r) => {
        if (r.to_account_id) map.set(r.to_account_id, (map.get(r.to_account_id) ?? 0) + Number(r.amount));
        if (r.from_account_id) map.set(r.from_account_id, (map.get(r.from_account_id) ?? 0) - Number(r.amount));
      });
      return Array.from(map.entries());
    },
  });
  const balMap = new Map(bals);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editAcc || !editAmt) return;
      const { error } = await supabase.from("accounts").update({ opening_balance: Number(editAmt) }).eq("id", editAcc.id);
      if (error) throw error;
    },
    onSuccess: () => {
      haptics.success();
      toast.success("Account balance updated!");
      setEditAcc(null);
      qc.invalidateQueries({ queryKey: ["accounts", plannerId] });
    },
    onError: (e) => {
      haptics.error();
      toast.error(e.message);
    },
  });

  const handleExport = () => {
    haptics.light();
    const headers = ["Account Name", "Category Kind", "Opening Balance", "Live Calculated Balance", "Currency"];
    const exportRows = rows.map((r) => [
      r.name,
      r.kind,
      r.opening_balance ?? 0,
      Number(r.opening_balance ?? 0) + (balMap.get(r.id) ?? 0),
      r.currency || currency,
    ]);
    exportToExcel("Accounts_Registry", headers, exportRows);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
              <Wallet className="h-4.5 w-4.5 text-[#3DDC97]" />
            </span>
            Accounts & Wallets
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Wallets, banks and cash — with live balances.</p>
        </div>
        <Button
          variant="ghost"
          onClick={handleExport}
          className="liquid-glass press text-white hover:text-white text-xs gap-2 rounded-full px-4 self-start sm:self-auto"
        >
          <Download className="h-4 w-4 text-[#3DDC97]" /> Export Excel
        </Button>
      </div>

      {rows.length > 0 && (
        <TiltedCardCarousel
          rows={rows}
          balMap={balMap}
          currency={currency}
          onEdit={(account, live) => {
            haptics.medium();
            setEditAcc(account);
            setEditAmt(String(live));
          }}
        />
      )}

      <EditableTable<Row>
        table="accounts"
        rows={rows}
        planner_id={plannerId}
        user_id={uid}
        invalidateKeys={[["accounts", plannerId]]}
        onNewRow={() => ({ name: "New account", kind: "bank", currency, opening_balance: 0 })}
        columns={[
          { key: "name", label: "Name", render: (r, on) => <CellInput value={r.name ?? ""} onChange={(v) => on({ name: v })} /> },
          { key: "kind", label: "Type", width: "140px", render: (r, on) => <CellSelect value={r.kind ?? "bank"} onChange={(v) => on({ kind: v })} options={ACCOUNT_KINDS} /> },
          { key: "currency", label: "CCY", width: "80px", render: (r, on) => <CellInput value={r.currency ?? currency} onChange={(v) => on({ currency: v.toUpperCase() })} className="uppercase" /> },
          { key: "opening_balance", label: "Opening", width: "140px", render: (r, on) => <CellInput type="number" value={String(r.opening_balance ?? 0)} onChange={(v) => on({ opening_balance: parseFloat(v) || 0 })} className="text-right font-mono" /> },
        ]}
      />

      <Dialog open={!!editAcc} onOpenChange={(open) => !open && setEditAcc(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Account Balance</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-sm text-muted-foreground">
              Force set the exact balance for <strong>{editAcc?.name}</strong>. This ignores tracking data and resets the starting balance.
            </p>
            <div className="space-y-2">
              <label className="text-sm font-medium">New Balance</label>
              <Input type="number" value={editAmt} onChange={(e) => setEditAmt(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { haptics.light(); setEditAcc(null); }}>
              Cancel
            </Button>
            <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending || !editAmt} className="glow-emerald">
              Save Balance
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
