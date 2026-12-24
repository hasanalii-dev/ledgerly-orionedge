import { useState, useEffect, useRef, useMemo, useCallback, useId } from "react";
import { useNavigate, useParams, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Send,
  ArrowUp,
  X,
  ArrowUpRight,
  RotateCcw,
  Search,
  Wallet,
  FileText,
  TrendingUp,
  Calculator,
  Compass,
  Bell,
  StickyNote,
  Target,
  Landmark,
  Shield,
  Calendar,
  PieChart,
  Receipt,
  Settings,
  User,
  Clock,
  Maximize2,
  LayoutDashboard,
  History,
  ChevronDown,
  ChevronUp,
  Plus,
  Pencil,
  Trash2,
  Check,
  Copy,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
} from "lucide-react";
import SideRays from "@/components/magic/SideRays";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, formatDate } from "@/lib/format";
import { sounds } from "@/lib/sounds";
import { haptics } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import {
  useLumenOpen,
  closeLumen,
  toggleLumen,
  useLumenMessages,
  useLumenSessions,
  useActiveLumenChat,
  appendLumenMessage,
  startNewLumenChat,
  selectLumenChat,
  renameLumenChat,
  deleteLumenChat,
  setLumenMessageFeedback,
  syncLumenChatsFromSupabase,
  type LumenMessage,
} from "@/lib/lumen-store";

/**
 * Geometric Lumen "L" monogram logo SVG with unique per-instance gradient IDs.
 */
export function LumenOrbIcon({
  className,
}: {
  className?: string;
  animated?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const gradId = `lumenLGrad-${uid}`;
  const shineId = `lumenLShine-${uid}`;

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="5" y1="4" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A7F3D0" />
          <stop offset="50%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id={shineId} x1="6" y1="4" x2="22" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Rounded glass badge frame */}
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="8.5"
        fill="rgba(255,255,255,0.06)"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1.2"
      />
      {/* Sleek beveled L monogram */}
      <path
        d="M10.5 7.5C10.5 6.95 10.95 6.5 11.5 6.5H14.5C15.05 6.5 15.5 6.95 15.5 7.5V19.5H22.5C23.05 19.5 23.5 19.95 23.5 20.5V23.5C23.5 24.05 23.05 24.5 22.5 24.5H11.5C10.95 24.5 10.5 24.05 10.5 23.5V7.5Z"
        fill={`url(#${gradId})`}
      />
      {/* Specular top-left bevel highlight on L */}
      <path
        d="M11.2 7.5H14.5V19.5H22.5"
        stroke={`url(#${shineId})`}
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface RouteCatalogItem {
  id: string;
  label: string;
  description: string;
  path: (plannerId: string) => string;
  keywords: string[];
  iconKey: string;
}

const ROUTE_CATALOG: RouteCatalogItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    description: "KPI overview, cashflow summary, and live widgets",
    path: (p) => `/app/p/${p}/dashboard`,
    keywords: ["dashboard", "home", "overview", "kpi", "main", "summary"],
    iconKey: "compass",
  },
  {
    id: "income",
    label: "Income",
    description: "Track client payments, retainers, and revenue streams",
    path: (p) => `/app/p/${p}/income`,
    keywords: ["income", "revenue", "earnings", "salary", "sales", "deposit", "money in"],
    iconKey: "trending",
  },
  {
    id: "expenses",
    label: "Expenses",
    description: "Log and categorize business or personal spending",
    path: (p) => `/app/p/${p}/expenses`,
    keywords: ["expense", "expenses", "spending", "cost", "bills", "outgoing", "money out"],
    iconKey: "receipt",
  },
  {
    id: "accounts",
    label: "Accounts",
    description: "Manage bank accounts, wallets, and live balances",
    path: (p) => `/app/p/${p}/accounts`,
    keywords: ["account", "accounts", "bank", "wallet", "balance", "cash"],
    iconKey: "wallet",
  },
  {
    id: "invoices",
    label: "Invoices",
    description: "Create, send, and track client invoices",
    path: (p) => `/app/p/${p}/invoices`,
    keywords: ["invoice", "invoices", "billing", "client bill", "unpaid", "overdue"],
    iconKey: "file",
  },
  {
    id: "invoice-studio",
    label: "PDF Studio",
    description: "Full-page custom invoice designer and preset manager",
    path: (p) => `/app/p/${p}/invoice-studio`,
    keywords: ["pdf", "studio", "pdf studio", "template", "preset", "design invoice"],
    iconKey: "file",
  },
  {
    id: "monthly",
    label: "Monthly Planner",
    description: "Month-by-month breakdown of income and expenses",
    path: (p) => `/app/p/${p}/monthly`,
    keywords: ["monthly", "month", "recurring", "planner"],
    iconKey: "calendar",
  },
  {
    id: "charts",
    label: "Analytics & Charts",
    description: "Visual trends, category breakdowns, and comparisons",
    path: (p) => `/app/p/${p}/charts`,
    keywords: ["analytics", "chart", "charts", "graph", "graphs", "visual", "trends"],
    iconKey: "pie",
  },
  {
    id: "cashflow",
    label: "Cash Flow",
    description: "Inflow vs outflow runway and net movement",
    path: (p) => `/app/p/${p}/cashflow`,
    keywords: ["cashflow", "cash flow", "runway", "burn", "net"],
    iconKey: "trending",
  },
  {
    id: "loans",
    label: "Loans & Debts",
    description: "Track borrowed/lent balances and repayment progress",
    path: (p) => `/app/p/${p}/loans`,
    keywords: ["loan", "loans", "debt", "debts", "owe", "borrowed", "repay"],
    iconKey: "landmark",
  },
  {
    id: "investments",
    label: "Investments",
    description: "Monitor portfolio holdings, assets, and returns",
    path: (p) => `/app/p/${p}/investments`,
    keywords: ["investment", "investments", "stocks", "crypto", "portfolio", "assets"],
    iconKey: "trending",
  },
  {
    id: "taxes",
    label: "Taxes",
    description: "Tax estimator, reserves, and deductions",
    path: (p) => `/app/p/${p}/taxes`,
    keywords: ["tax", "taxes", "fbr", "deduction", "reserve"],
    iconKey: "landmark",
  },
  {
    id: "budget",
    label: "Budget",
    description: "Set monthly spending caps and category limits",
    path: (p) => `/app/p/${p}/budget`,
    keywords: ["budget", "budgets", "limit", "cap", "allocation"],
    iconKey: "wallet",
  },
  {
    id: "goals",
    label: "Goals",
    description: "Savings targets and milestone progress",
    path: (p) => `/app/p/${p}/goals`,
    keywords: ["goal", "goals", "target", "saving", "savings", "milestone"],
    iconKey: "target",
  },
  {
    id: "calendar",
    label: "Calendar",
    description: "Scheduled events, due dates, and reminders",
    path: (p) => `/app/p/${p}/calendar`,
    keywords: ["calendar", "schedule", "event", "events", "date", "reminder"],
    iconKey: "calendar",
  },
  {
    id: "notifications",
    label: "Notifications",
    description: "Alerts, planner invites, and system activity",
    path: (p) => `/app/p/${p}/notifications`,
    keywords: ["notification", "notifications", "alert", "alerts", "invite", "invites"],
    iconKey: "bell",
  },
  {
    id: "notes",
    label: "Notes",
    description: "Financial notes, meeting logs, and pinned memos",
    path: (p) => `/app/p/${p}/notes`,
    keywords: ["note", "notes", "memo", "memos", "write", "scratchpad"],
    iconKey: "note",
  },
  {
    id: "vault",
    label: "Vault",
    description: "Encrypted documents and sensitive records",
    path: (p) => `/app/p/${p}/vault`,
    keywords: ["vault", "documents", "files", "secure", "lock"],
    iconKey: "shield",
  },
  {
    id: "timeline",
    label: "Timeline",
    description: "Chronological activity stream across your planner",
    path: (p) => `/app/p/${p}/timeline`,
    keywords: ["timeline", "history", "activity", "audit", "feed"],
    iconKey: "clock",
  },
  {
    id: "calculator",
    label: "Calculator",
    description: "Quick financial calculations and conversions",
    path: (p) => `/app/p/${p}/calculator`,
    keywords: ["calculator", "calc", "math", "compute", "convert"],
    iconKey: "calc",
  },
  {
    id: "profile",
    label: "Profile & Account",
    description: "Your account details, avatar, and security",
    path: () => `/app/profile`,
    keywords: ["profile", "account settings", "avatar", "user", "sign out"],
    iconKey: "user",
  },
  {
    id: "preferences",
    label: "Preferences",
    description: "Theme, sounds, haptics, and workspace preferences",
    path: () => `/app/preferences`,
    keywords: ["preference", "preferences", "setting", "settings", "sound", "theme"],
    iconKey: "settings",
  },
  {
    id: "changelog",
    label: "Changelog",
    description: "What's new in Capient v0.35",
    path: () => `/app/changelog`,
    keywords: ["changelog", "version", "update", "whats new", "what's new", "release"],
    iconKey: "compass",
  },
];

function ActionIcon({ iconKey }: { iconKey: string }) {
  const cls = "w-3.5 h-3.5 text-emerald-400 shrink-0";
  switch (iconKey) {
    case "wallet":
      return <Wallet className={cls} />;
    case "file":
      return <FileText className={cls} />;
    case "trending":
      return <TrendingUp className={cls} />;
    case "calc":
      return <Calculator className={cls} />;
    case "bell":
      return <Bell className={cls} />;
    case "note":
      return <StickyNote className={cls} />;
    case "target":
      return <Target className={cls} />;
    case "landmark":
      return <Landmark className={cls} />;
    case "shield":
      return <Shield className={cls} />;
    case "calendar":
      return <Calendar className={cls} />;
    case "pie":
      return <PieChart className={cls} />;
    case "receipt":
      return <Receipt className={cls} />;
    case "settings":
      return <Settings className={cls} />;
    case "user":
      return <User className={cls} />;
    case "clock":
      return <Clock className={cls} />;
    default:
      return <Compass className={cls} />;
  }
}

function tryEvaluateMath(input: string): { expr: string; result: number } | null {
  const trimmed = input.trim().toLowerCase();

  const pctMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*%\s*(?:of|\*)\s*(-?\d+(?:\.\d+)?)$/);
  if (pctMatch) {
    const pct = parseFloat(pctMatch[1]);
    const base = parseFloat(pctMatch[2]);
    if (!Number.isNaN(pct) && !Number.isNaN(base)) {
      return { expr: `${pct}% of ${base}`, result: (pct / 100) * base };
    }
  }

  const cleaned = trimmed
    .replace(/^(calculate|calc|compute|what is|whats|what's)\s+/i, "")
    .replace(/,/g, "")
    .trim();

  if (!/^[0-9+\-*/().\s%]+$/.test(cleaned) || !/[0-9]/.test(cleaned)) {
    return null;
  }
  if (!/[+\-*/%]/.test(cleaned)) {
    return null;
  }

  try {
    const tokens = cleaned
      .replace(/(\d+(?:\.\d+)?)%/g, "($1/100)")
      .match(/\d+(?:\.\d+)?|[+\-*/()]/g);
    if (!tokens || tokens.length === 0) return null;

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): number => {
      let left = parseTerm();
      while (peek() === "+" || peek() === "-") {
        const op = consume();
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parseFactor();
      while (peek() === "*" || peek() === "/") {
        const op = consume();
        const right = parseFactor();
        left = op === "*" ? left * right : right === 0 ? NaN : left / right;
      }
      return left;
    };

    const parseFactor = (): number => {
      const tok = peek();
      if (tok === "(") {
        consume();
        const val = parseExpr();
        if (peek() === ")") consume();
        return val;
      }
      if (tok === "-") {
        consume();
        return -parseFactor();
      }
      if (tok === "+") {
        consume();
        return parseFactor();
      }
      consume();
      return parseFloat(tok ?? "NaN");
    };

    const value = parseExpr();
    if (pos !== tokens.length || Number.isNaN(value) || !Number.isFinite(value)) {
      return null;
    }
    return { expr: cleaned, result: value };
  } catch {
    return null;
  }
}

const QUICK_PROMPTS = [
  "Summarize my finances",
  "Unpaid invoices",
  "Where is PDF Studio?",
  "15% of 590000",
  "My savings goals",
  "Loans & debts",
];

const LIQUID_GLASS_STYLE = {
  boxShadow:
    "inset 1.5px 1.5px 1px -0.5px rgba(255,255,255,0.44), inset -1px -1px 1px -0.5px rgba(255,255,255,0.16), inset 0 1px 0 rgba(255,255,255,0.22), 0 22px 60px rgba(0,0,0,0.52)",
} as const;

export function LumenChatSurface({
  mode = "floating",
  onClose,
}: {
  mode?: "floating" | "page";
  onClose?: () => void;
}) {
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const messages = useLumenMessages();
  const sessions = useLumenSessions();
  const activeChat = useActiveLumenChat();
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  let plannerId = (params as any)?.plannerId as string | undefined;

  useEffect(() => {
    void syncLumenChatsFromSupabase(plannerId ?? null);
  }, [plannerId]);

  const { data: profileFallback } = useQuery({
    queryKey: ["lumen_profile_fallback"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const prof = (
        await supabase
          .from("profiles")
          .select("last_planner_id")
          .eq("id", user.id)
          .maybeSingle()
      ).data;
      const rawName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        user.email?.split("@")[0] ||
        "";
      const firstName = rawName.trim().split(/\s+/)[0] || "There";
      return {
        last_planner_id: prof?.last_planner_id ?? null,
        firstName: firstName.toUpperCase(),
      };
    },
    staleTime: 60_000,
  });

  if (!plannerId && profileFallback?.last_planner_id) {
    plannerId = profileFallback.last_planner_id;
  }

  const { data: workspace } = useQuery({
    queryKey: ["lumen_workspace_snapshot", plannerId],
    enabled: !!plannerId,
    staleTime: 20_000,
    queryFn: async () => {
      const [
        plannerRes,
        incomeRes,
        expenseRes,
        accountsRes,
        invoicesRes,
        goalsRes,
        loansRes,
        notesRes,
        clientsRes,
      ] = await Promise.all([
        supabase.from("planners").select("id, name, currency").eq("id", plannerId!).maybeSingle(),
        supabase
          .from("income_entries")
          .select("id, description, amount, date, notes")
          .eq("planner_id", plannerId!)
          .order("date", { ascending: false })
          .limit(50),
        supabase
          .from("expense_entries")
          .select("id, description, amount, date, notes")
          .eq("planner_id", plannerId!)
          .order("date", { ascending: false })
          .limit(50),
        supabase
          .from("accounts")
          .select("id, name, opening_balance, kind")
          .eq("planner_id", plannerId!),
        supabase
          .from("invoices")
          .select("id, invoice_number, amount, status, due_date, notes")
          .eq("planner_id", plannerId!)
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("goals")
          .select("id, name, saved_amount, target_amount, deadline")
          .eq("planner_id", plannerId!),
        (supabase as any)
          .from("loans")
          .select("id, title, counterparty, total_amount, remaining_amount, direction, status")
          .eq("planner_id", plannerId!),
        supabase
          .from("notes")
          .select("id, title, content, updated_at")
          .eq("planner_id", plannerId!)
          .order("updated_at", { ascending: false })
          .limit(30),
        supabase
          .from("clients")
          .select("id, name, email, company")
          .eq("planner_id", plannerId!),
      ]);

      return {
        planner: plannerRes.data,
        currency: plannerRes.data?.currency || "USD",
        income: incomeRes.data || [],
        expenses: expenseRes.data || [],
        accounts: accountsRes.data || [],
        invoices: invoicesRes.data || [],
        goals: goalsRes.data || [],
        loans: loansRes.data || [],
        notes: notesRes.data || [],
        clients: clientsRes.data || [],
      };
    },
  });

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 140);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages, isThinking]);

  const activeCurrency = workspace?.currency || "USD";

  const matchedQuickRoutes = useMemo(() => {
    if (!plannerId) return [];
    return ROUTE_CATALOG.slice(0, 4).map((r) => ({
      label: r.label,
      subtitle: r.description,
      href: r.path(plannerId!),
      iconKey: r.iconKey,
    }));
  }, [plannerId]);

  const generateReply = useCallback(
    (rawQuery: string): Omit<LumenMessage, "id" | "role" | "timestamp"> => {
      const q = rawQuery.trim();
      const lower = q.toLowerCase();
      const cur = activeCurrency;

      const math = tryEvaluateMath(q);
      if (math) {
        const formatted = Number.isInteger(math.result)
          ? math.result.toLocaleString("en-US")
          : math.result.toLocaleString("en-US", { maximumFractionDigits: 4 });
        return {
          text: `Here's the result for **${math.expr}**:`,
          stats: [
            { label: "Result", value: formatted, tone: "emerald" },
            { label: `In ${cur}`, value: formatMoney(math.result, cur), tone: "sky" },
          ],
          actions: plannerId
            ? [
                {
                  label: "Open Calculator",
                  subtitle: "Full Capient calculator & converter",
                  href: `/app/p/${plannerId}/calculator`,
                  iconKey: "calc",
                },
              ]
            : [],
        };
      }

      const isNavIntent =
        /\b(where|open|go to|take me|find tab|navigate|show me|how do i|switch to)\b/i.test(lower);
      const routeMatches = ROUTE_CATALOG.filter((item) =>
        item.keywords.some((kw) => lower.includes(kw))
      );

      if (isNavIntent && routeMatches.length > 0 && plannerId) {
        const top = routeMatches.slice(0, 3);
        return {
          text:
            top.length === 1
              ? `You can access **${top[0].label}** right here:`
              : `Here are the matching sections in your workspace:`,
          actions: top.map((r) => ({
            label: r.label,
            subtitle: r.description,
            href: r.path(plannerId!),
            iconKey: r.iconKey,
          })),
        };
      }

      if (
        /\b(summary|summarize|overview|how am i doing|balance|net worth|cashflow|cash flow|savings rate|total income|total expense|finances)\b/i.test(
          lower
        )
      ) {
        if (!workspace) {
          return {
            text: "Loading your workspace snapshot — try again in a moment, or open your Dashboard directly.",
            actions: plannerId
              ? [{ label: "Open Dashboard", href: `/app/p/${plannerId}/dashboard`, iconKey: "compass" }]
              : [],
          };
        }

        const totalIncome = workspace.income.reduce((s, x: any) => s + Number(x.amount || 0), 0);
        const totalExpense = workspace.expenses.reduce((s, x: any) => s + Number(x.amount || 0), 0);
        const net = totalIncome - totalExpense;
        const rate = totalIncome > 0 ? Math.round((net / totalIncome) * 100) : 0;
        const totalBalance = workspace.accounts.reduce(
          (s, a: any) => s + Number(a.opening_balance || 0),
          0
        );

        return {
          text: `Here is your live snapshot for **${workspace.planner?.name || "this planner"}**:`,
          stats: [
            { label: "Total Income", value: formatMoney(totalIncome, cur, true), tone: "emerald" },
            { label: "Total Expenses", value: formatMoney(totalExpense, cur, true), tone: "rose" },
            {
              label: "Net Cashflow",
              value: formatMoney(net, cur, true),
              tone: net >= 0 ? "emerald" : "rose",
            },
            { label: "Accounts Balance", value: formatMoney(totalBalance, cur, true), tone: "sky" },
            { label: "Savings Rate", value: `${rate}%`, tone: "neutral" },
          ],
          actions: plannerId
            ? [
                {
                  label: "Dashboard",
                  subtitle: "Full KPI view",
                  href: `/app/p/${plannerId}/dashboard`,
                  iconKey: "compass",
                },
                {
                  label: "Analytics",
                  subtitle: "Charts & trends",
                  href: `/app/p/${plannerId}/charts`,
                  iconKey: "pie",
                },
              ]
            : [],
        };
      }

      if (/\b(invoice|invoices|unpaid|overdue|pending bill)\b/i.test(lower)) {
        const invoices = workspace?.invoices || [];
        const unpaid = invoices.filter((inv: any) =>
          ["pending", "unpaid", "overdue", "sent", "draft"].includes(
            String(inv.status || "").toLowerCase()
          )
        );
        const unpaidTotal = unpaid.reduce((s, inv: any) => s + Number(inv.amount || 0), 0);

        return {
          text:
            unpaid.length > 0
              ? `You have **${unpaid.length}** open/unpaid invoice${unpaid.length === 1 ? "" : "s"} totaling **${formatMoney(unpaidTotal, cur)}**.`
              : invoices.length > 0
              ? `All **${invoices.length}** recent invoices are settled!`
              : `No invoices found yet in this planner.`,
          highlights: unpaid.slice(0, 4).map((inv: any) => ({
            title: `${inv.invoice_number || "Invoice"}`,
            meta: `${String(inv.status || "pending").toUpperCase()}${
              inv.due_date ? ` · Due ${formatDate(inv.due_date, "short")}` : ""
            }`,
            amount: formatMoney(inv.amount, cur),
          })),
          actions: plannerId
            ? [
                {
                  label: "Invoices",
                  subtitle: "Manage & track bills",
                  href: `/app/p/${plannerId}/invoices`,
                  iconKey: "file",
                },
                {
                  label: "PDF Studio",
                  subtitle: "Customize invoice design",
                  href: `/app/p/${plannerId}/invoice-studio`,
                  iconKey: "file",
                },
              ]
            : [],
        };
      }

      if (/\b(goal|goals|target|saving)\b/i.test(lower) && workspace) {
        const goals = workspace.goals;
        return {
          text:
            goals.length > 0
              ? `You have **${goals.length}** active savings goal${goals.length === 1 ? "" : "s"}:`
              : `No savings goals set up yet.`,
          highlights: goals.slice(0, 4).map((g: any) => {
            const pct =
              g.target_amount > 0
                ? Math.min(100, Math.round((g.saved_amount / g.target_amount) * 100))
                : 0;
            return {
              title: g.name || "Untitled Goal",
              meta: `${pct}% funded`,
              amount: `${formatMoney(g.saved_amount, cur, true)} / ${formatMoney(
                g.target_amount,
                cur,
                true
              )}`,
            };
          }),
          actions: plannerId
            ? [{ label: "Open Goals", href: `/app/p/${plannerId}/goals`, iconKey: "target" }]
            : [],
        };
      }

      if (/\b(loan|loans|debt|debts|owe)\b/i.test(lower) && workspace) {
        const loans = workspace.loans;
        return {
          text:
            loans.length > 0
              ? `Found **${loans.length}** loan/debt record${loans.length === 1 ? "" : "s"}:`
              : `No loans or debts recorded in this planner.`,
          highlights: loans.slice(0, 4).map((l: any) => ({
            title: `${l.title || "Loan"}${l.counterparty ? ` · ${l.counterparty}` : ""}`,
            meta: `${l.direction || "borrowed"} · ${l.status || "active"}`,
            amount: formatMoney(l.remaining_amount ?? l.total_amount, cur),
          })),
          actions: plannerId
            ? [{ label: "Loans & Debts", href: `/app/p/${plannerId}/loans`, iconKey: "landmark" }]
            : [],
        };
      }

      const searchTerm = lower
        .replace(/^(find|search|look up|lookup|show|get|locate)\s+/i, "")
        .trim();

      if (searchTerm.length >= 2 && workspace) {
        const hits: { title: string; meta: string; amount?: string }[] = [];

        workspace.income.forEach((item: any) => {
          if (`${item.description || ""} ${item.notes || ""}`.toLowerCase().includes(searchTerm)) {
            hits.push({
              title: item.description || item.notes || "Income",
              meta: `Income · ${formatDate(item.date, "short")}`,
              amount: `+${formatMoney(item.amount, cur)}`,
            });
          }
        });

        workspace.expenses.forEach((item: any) => {
          if (`${item.description || ""} ${item.notes || ""}`.toLowerCase().includes(searchTerm)) {
            hits.push({
              title: item.description || item.notes || "Expense",
              meta: `Expense · ${formatDate(item.date, "short")}`,
              amount: `-${formatMoney(item.amount, cur)}`,
            });
          }
        });

        workspace.accounts.forEach((acc: any) => {
          if (`${acc.name || ""} ${acc.kind || ""}`.toLowerCase().includes(searchTerm)) {
            hits.push({
              title: acc.name || "Account",
              meta: `Account · ${acc.kind || "General"}`,
              amount: formatMoney(acc.opening_balance, cur),
            });
          }
        });

        workspace.invoices.forEach((inv: any) => {
          if (
            `${inv.invoice_number || ""} ${inv.notes || ""} ${inv.status || ""}`
              .toLowerCase()
              .includes(searchTerm)
          ) {
            hits.push({
              title: `${inv.invoice_number || "Invoice"}`,
              meta: `Invoice · ${inv.status || "pending"}`,
              amount: formatMoney(inv.amount, cur),
            });
          }
        });

        workspace.notes.forEach((n: any) => {
          if (`${n.title || ""} ${n.content || ""}`.toLowerCase().includes(searchTerm)) {
            hits.push({
              title: n.title || "Note",
              meta: `Note · ${formatDate(n.updated_at, "short")}`,
            });
          }
        });

        workspace.clients.forEach((c: any) => {
          if (`${c.name || ""} ${c.company || ""} ${c.email || ""}`.toLowerCase().includes(searchTerm)) {
            hits.push({
              title: c.name || c.company || "Client",
              meta: `Client${c.email ? ` · ${c.email}` : ""}`,
            });
          }
        });

        if (hits.length > 0 || routeMatches.length > 0) {
          return {
            text:
              hits.length > 0
                ? `I found **${hits.length}** match${hits.length === 1 ? "" : "es"} for **"${searchTerm}"**:`
                : `Here's where **"${searchTerm}"** lives in Capient:`,
            highlights: hits.slice(0, 5),
            actions:
              plannerId && routeMatches.length > 0
                ? routeMatches.slice(0, 3).map((r) => ({
                    label: r.label,
                    subtitle: r.description,
                    href: r.path(plannerId!),
                    iconKey: r.iconKey,
                  }))
                : [],
          };
        }
      }

      if (routeMatches.length > 0 && plannerId) {
        return {
          text: `Here are the Capient pages matching your request:`,
          actions: routeMatches.slice(0, 3).map((r) => ({
            label: r.label,
            subtitle: r.description,
            href: r.path(plannerId!),
            iconKey: r.iconKey,
          })),
        };
      }

      return {
        text: `I can help you **find anything** in Capient. Try asking:\n• **"Summarize my finances"** for live income, expenses & balance\n• **"Find unpaid invoices"** or **"Search [client/item]"**\n• **"Where is PDF Studio?"** or **"Open Changelog"**\n• **"15% of 590000"** for instant math`,
        actions: matchedQuickRoutes,
      };
    },
    [activeCurrency, matchedQuickRoutes, plannerId, workspace]
  );

  const handleSend = useCallback(
    (overrideText?: string) => {
      const text = (overrideText ?? input).trim();
      if (!text || isThinking) return;

      sounds.click();
      haptics.light();

      appendLumenMessage(
        {
          id: `u-${Date.now()}`,
          role: "user",
          text,
          timestamp: Date.now(),
        },
        plannerId ?? null
      );
      if (!overrideText) setInput("");
      setPromptsOpen(false);
      setIsThinking(true);

      setTimeout(() => {
        const reply = generateReply(text);
        appendLumenMessage(
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            timestamp: Date.now(),
            ...reply,
          },
          plannerId ?? null
        );
        setIsThinking(false);
        sounds.notification();
      }, 380);
    },
    [generateReply, input, isThinking]
  );

  const handleNavigate = (href: string) => {
    sounds.click();
    haptics.selection();
    navigate({ to: href as any });
    onClose?.();
  };

  const handleOpenTab = () => {
    sounds.click();
    haptics.selection();
    if (plannerId) {
      navigate({ to: `/app/p/${plannerId}/lumen` as any });
    } else {
      navigate({ to: "/app/lumen" as any });
    }
    onClose?.();
  };

  const renderFormattedText = (txt: string, animateWords = false) => {
    let wordCounter = 0;

    return txt.split("\n").map((line, li) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <span key={li} className="block leading-relaxed">
          {parts.map((part, pi) => {
            const isBold = part.startsWith("**") && part.endsWith("**");
            const content = isBold ? part.slice(2, -2) : part;

            if (!animateWords) {
              return isBold ? (
                <strong key={pi} className="font-semibold text-white">
                  {content}
                </strong>
              ) : (
                <span key={pi}>{content}</span>
              );
            }

            // Split into word + whitespace tokens so spaces stay crisp
            const tokens = content.split(/(\s+)/);
            return tokens.map((tok, ti) => {
              if (!tok) return null;
              if (/^\s+$/.test(tok)) {
                return <span key={`${pi}-${ti}`}>{tok}</span>;
              }
              const delay = Math.min(wordCounter * 0.022, 0.75);
              wordCounter += 1;
              return (
                <motion.span
                  key={`${pi}-${ti}`}
                  initial={{ opacity: 0, filter: "blur(8px)", y: 3 }}
                  animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                  transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
                  className={cn("inline-block", isBold && "font-semibold text-white")}
                >
                  {tok}
                </motion.span>
              );
            });
          })}
        </span>
      );
    });
  };

  const hasUserMessages = messages.some((m) => m.role === "user");
  const showHeroWelcome = mode === "page" && !hasUserMessages;

  const STARTER_CARDS = [
    {
      title: "Financial Snapshot",
      subtitle: "Summarize my income, expenses & net balance",
      prompt: "Summarize my finances",
      icon: TrendingUp,
    },
    {
      title: "Invoices & Cashflow",
      subtitle: "Check unpaid or overdue invoices right now",
      prompt: "Unpaid invoices",
      icon: FileText,
    },
    {
      title: "Workspace Explorer",
      subtitle: "Jump to PDF Studio, Analytics, Goals & more",
      prompt: "Where is PDF Studio?",
      icon: Compass,
    },
  ];

  return (
    <div
      className={cn(
        "relative flex flex-col h-full w-full overflow-hidden",
        mode === "floating" ? "bg-transparent" : "bg-transparent"
      )}
    >
      {/* High-refraction Liquid Glass SVG Lens Filter for Lumen */}
      <svg className="absolute w-0 h-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <defs>
          <filter
            id="liquid-lens-lumen"
            x="0"
            y="0"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" edgeMode="duplicate" result="lumen-soft" />
            <feImage
              href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cdefs%3E%3ClinearGradient id='r' x1='0' x2='1'%3E%3Cstop offset='0' stop-color='%23000'/%3E%3Cstop offset='1' stop-color='%23f00'/%3E%3C/linearGradient%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%23000'/%3E%3Cstop offset='1' stop-color='%230f0'/%3E%3C/linearGradient%3E%3Cfilter id='b'%3E%3CfeGaussianBlur stdDeviation='8'/%3E%3C/filter%3E%3C/defs%3E%3Crect width='200' height='200' fill='url(%23r)'/%3E%3Crect width='200' height='200' fill='url(%23g)' style='mix-blend-mode:screen'/%3E%3Crect x='14' y='14' width='172' height='172' rx='36' fill='%23808000' filter='url(%23b)'/%3E%3C/svg%3E"
              preserveAspectRatio="none"
              result="lumen-map"
            />
            <feDisplacementMap
              in="lumen-soft"
              in2="lumen-map"
              scale="52"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
      {/* Top-Right Emerald Spotlight (exact SideRays config from auth.tsx) — fades out when chat starts */}
      {mode === "page" && (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 z-0 mix-blend-screen transition-opacity duration-700 ease-out",
            hasUserMessages ? "opacity-0" : "opacity-100"
          )}
        >
          <SideRays
            speed={2.0}
            rayColor1="#10B981"
            rayColor2="#34D399"
            intensity={1.2}
            spread={1.8}
            origin="top-right"
            tilt={-15}
            saturation={1.2}
            blend={0.5}
            opacity={0.6}
          />
        </div>
      )}

      {/* Liquid Glass Specular Sheen (floating drawer only) */}
      {mode === "floating" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(125deg,rgba(255,255,255,0.12)_0%,rgba(255,255,255,0.03)_28%,transparent_55%)] z-0"
        />
      )}

      {/* Header */}
      <div className="relative z-20 px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <LumenOrbIcon className="w-8 h-8" />
          <div className="min-w-0 relative">
            <div className="flex items-center gap-1.5">
              {renamingId === activeChat.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    renameLumenChat(activeChat.id, renameDraft);
                    setRenamingId(null);
                    sounds.click();
                  }}
                  className="flex items-center gap-1"
                >
                  <input
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      if (renameDraft.trim()) renameLumenChat(activeChat.id, renameDraft);
                      setRenamingId(null);
                    }}
                    className="bg-white/[0.08] border border-emerald-400/40 rounded-lg px-2 py-0.5 text-xs text-white focus:outline-none w-36"
                  />
                </form>
              ) : (
                <DropdownMenu open={historyOpen} onOpenChange={setHistoryOpen}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => sounds.click()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full liquid-glass bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold tracking-tight text-white transition-all cursor-pointer max-w-[190px] sm:max-w-[260px] outline-none"
                      title="Switch or manage saved chats"
                    >
                      <History className="w-3 h-3 text-emerald-300 shrink-0" />
                      <span className="truncate">{activeChat.title}</span>
                      <ChevronDown
                        className={cn(
                          "w-3 h-3 text-white/55 transition-transform shrink-0",
                          historyOpen && "rotate-180"
                        )}
                      />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="bottom"
                    align="start"
                    sideOffset={8}
                    className="liquid-glass-dropdown w-72 max-h-80 overflow-y-auto !rounded-2xl p-2 space-y-1"
                  >
                    <DropdownMenuItem
                      onClick={() => {
                        sounds.toggle();
                        haptics.selection();
                        startNewLumenChat(plannerId ?? null);
                      }}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 focus:bg-emerald-500/25 text-xs font-semibold text-emerald-200 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Chat
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="bg-white/10" />
                    {sessions.map((s) => {
                      const isActive = s.id === activeChat.id;
                      return (
                        <div
                          key={s.id}
                          className={cn(
                            "flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl transition-colors group",
                            isActive
                              ? "bg-white/[0.1] text-white"
                              : "hover:bg-white/[0.06] text-white/75"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              sounds.click();
                              selectLumenChat(s.id);
                              setHistoryOpen(false);
                            }}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-300/80 shrink-0" />
                            <span className="text-xs font-medium truncate">{s.title}</span>
                          </button>
                          <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(s.id);
                                setRenameDraft(s.title);
                                setHistoryOpen(false);
                              }}
                              title="Rename"
                              className="p-1 rounded-md hover:bg-white/[0.1] text-white/60 hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.click();
                                void deleteLumenChat(s.id, plannerId ?? null);
                              }}
                              title="Delete"
                              className="p-1 rounded-md hover:bg-rose-500/20 text-white/60 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {renamingId !== activeChat.id && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.click();
                    setRenamingId(activeChat.id);
                    setRenameDraft(activeChat.title);
                  }}
                  title="Rename chat"
                  className="p-1.5 rounded-full text-white/45 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
            <p className="text-[10.5px] text-white/50 mt-0.5 leading-none truncate pl-0.5">
              {workspace?.planner?.name ? `${workspace.planner.name} · Lumen` : "Capient Lumen"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {mode === "floating" && (
            <button
              type="button"
              onClick={handleOpenTab}
              title="Open Lumen in full tab"
              className="p-2 rounded-full text-white/65 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sounds.toggle();
              haptics.selection();
              startNewLumenChat(plannerId ?? null);
            }}
            title="New Chat"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full liquid-glass bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[11px] font-medium text-white/85 hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden sm:inline">New</span>
          </button>
          {mode === "floating" && onClose && (
            <button
              type="button"
              onClick={() => {
                sounds.click();
                haptics.selection();
                onClose();
              }}
              title="Close Lumen"
              className="p-2 rounded-full text-white/65 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Stream / Hero Welcome */}
      <div
        ref={scrollRef}
        className="relative z-10 flex-1 overflow-y-auto px-4 pt-4 pb-24 space-y-5 scrollbar-thin"
      >
        {showHeroWelcome ? (
          <>
            {/* Mobile Hero Welcome (< md) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="flex md:hidden flex-col justify-center min-h-full max-w-md mx-auto py-4 space-y-6"
            >
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-white uppercase">
                  HI {profileFallback?.firstName || "THERE"}!
                </h2>
                <p className="text-xs text-white/60">
                  What Do You Want To Chat About Today?
                </p>
              </div>

              <div className="space-y-2.5">
                {STARTER_CARDS.map((card, i) => {
                  const Icon = card.icon;
                  return (
                    <motion.button
                      key={card.title}
                      type="button"
                      initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      transition={{ delay: 0.06 * i, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => handleSend(card.prompt)}
                      style={LIQUID_GLASS_STYLE}
                      className="relative overflow-hidden w-full rounded-2xl p-3.5 liquid-glass bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.15] hover:border-emerald-400/45 backdrop-blur-xl flex items-center gap-3.5 text-left transition-all cursor-pointer group"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.16)_0%,transparent_45%)] opacity-75 group-hover:opacity-100 transition-opacity"
                      />
                      <div className="relative z-10 w-9 h-9 rounded-full liquid-glass bg-white/[0.07] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] flex items-center justify-center shrink-0 group-hover:border-emerald-400/45 transition-colors">
                        <Icon className="w-4 h-4 text-emerald-300" />
                      </div>
                      <div className="relative z-10 min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-white">{card.title}</p>
                        <p className="text-[11px] text-white/55 truncate mt-0.5">{card.subtitle}</p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>

            {/* Desktop Centered Hero Welcome (md+) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              className="hidden md:flex flex-col items-center justify-center min-h-full max-w-2xl mx-auto py-8 text-center"
            >
              <div className="mb-4 relative">
                <LumenOrbIcon className="w-12 h-12" />
              </div>
              <p className="text-xs font-medium tracking-wide text-emerald-300/75 mb-1.5">
                Welcome to Lumen AI
              </p>
              <h2 className="text-3xl font-semibold tracking-tight text-white mb-7">
                How Can I Assist You?
              </h2>

              <div className="grid grid-cols-3 gap-3 w-full">
                {STARTER_CARDS.map((card, i) => {
                  const Icon = card.icon;
                  return (
                    <motion.button
                      key={card.title}
                      type="button"
                      initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      transition={{ delay: 0.06 * i, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => handleSend(card.prompt)}
                      style={LIQUID_GLASS_STYLE}
                      className="relative overflow-hidden rounded-2xl p-4 min-h-[116px] liquid-glass bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.15] hover:border-emerald-400/45 backdrop-blur-xl flex flex-col justify-between text-left transition-all cursor-pointer group"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.03)_35%,transparent_60%)] opacity-80 group-hover:opacity-100 transition-opacity"
                      />
                      <div className="relative z-10">
                        <p className="text-[12.5px] font-medium text-white/90 group-hover:text-white leading-snug">
                          {card.subtitle}
                        </p>
                      </div>
                      <div className="relative z-10 w-8 h-8 rounded-full liquid-glass bg-white/[0.07] border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] flex items-center justify-center group-hover:border-emerald-400/45 transition-colors mt-3">
                        <Icon className="w-3.5 h-3.5 text-emerald-300" />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 34 }}
                className={cn(
                  "flex flex-col gap-2.5",
                  mode === "page" && "max-w-2xl mx-auto w-full",
                  isUser ? "items-end" : "items-start"
                )}
              >
                {isUser ? (
                  <div className="flex flex-col items-end gap-1 max-w-[85%]">
                    <span className="md:hidden text-[10px] font-medium text-white/45 pr-1">
                      You
                    </span>
                    <div className="rounded-2xl rounded-br-md px-3.5 py-2.5 text-[13px] bg-gradient-to-r from-[#3DDC97] to-[#10B981] text-[#04150D] font-medium shadow-[0_6px_20px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.45)]">
                      {renderFormattedText(msg.text, false)}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 w-full">
                    <LumenOrbIcon className="w-6 h-6 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <span className="md:hidden block text-[10.5px] font-medium text-white/50 -mb-1">
                        Lumen
                      </span>
                      {/* Bubble-free editorial response text */}
                      <div className="text-[13.5px] leading-relaxed text-white/90">
                        {renderFormattedText(msg.text, true)}
                      </div>

                      {msg.stats && msg.stats.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full">
                          {msg.stats.map((st, idx) => (
                            <div
                              key={idx}
                              style={{
                                boxShadow:
                                  "inset 1px 1px 0 rgba(255,255,255,0.16), 0 8px 24px rgba(0,0,0,0.28)",
                              }}
                              className="rounded-xl px-3 py-2 liquid-glass bg-white/[0.045] border border-white/[0.1] backdrop-blur-xl flex flex-col"
                            >
                              <span className="text-[10px] uppercase tracking-wider text-white/55">
                                {st.label}
                              </span>
                              <span
                                className={cn(
                                  "text-[13px] font-semibold mt-0.5 tabular-nums",
                                  st.tone === "emerald" && "text-emerald-300",
                                  st.tone === "rose" && "text-rose-300",
                                  st.tone === "sky" && "text-sky-300",
                                  (!st.tone || st.tone === "neutral") && "text-white"
                                )}
                              >
                                {st.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.highlights && msg.highlights.length > 0 && (
                        <div className="w-full space-y-1.5">
                          {msg.highlights.map((h, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl px-3 py-2 liquid-glass bg-white/[0.045] border border-white/[0.1] backdrop-blur-xl flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-white truncate">{h.title}</p>
                                <p className="text-[10px] text-white/55 truncate">{h.meta}</p>
                              </div>
                              {h.amount && (
                                <span className="text-xs font-semibold text-emerald-300 shrink-0 tabular-nums">
                                  {h.amount}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.actions && msg.actions.length > 0 && (
                        <div className="w-full space-y-1.5">
                          {msg.actions.map((act, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleNavigate(act.href)}
                              className="w-full rounded-xl px-3 py-2 liquid-glass bg-white/[0.05] hover:bg-white/[0.11] border border-white/[0.11] hover:border-emerald-400/40 backdrop-blur-xl flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer group"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center shrink-0">
                                  <ActionIcon iconKey={act.iconKey} />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-white truncate">{act.label}</p>
                                  {act.subtitle && (
                                    <p className="text-[10px] text-white/55 truncate">{act.subtitle}</p>
                                  )}
                                </div>
                              </div>
                              <ArrowUpRight className="w-3.5 h-3.5 text-white/45 group-hover:text-emerald-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Like / Dislike / Copy Action Bar (Gemini / ChatGPT style) */}
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            sounds.click();
                            setLumenMessageFeedback(msg.id, "like");
                          }}
                          title="Good response"
                          className={cn(
                            "p-1.5 rounded-lg transition-colors cursor-pointer",
                            msg.feedback === "like"
                              ? "text-emerald-300 bg-emerald-500/15"
                              : "text-white/40 hover:text-white/80 hover:bg-white/[0.06]"
                          )}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.click();
                            setLumenMessageFeedback(msg.id, "dislike");
                          }}
                          title="Needs improvement"
                          className={cn(
                            "p-1.5 rounded-lg transition-colors cursor-pointer",
                            msg.feedback === "dislike"
                              ? "text-rose-300 bg-rose-500/15"
                              : "text-white/40 hover:text-white/80 hover:bg-white/[0.06]"
                          )}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const plain = msg.text.replace(/\*\*/g, "");
                            void navigator.clipboard?.writeText(plain);
                            sounds.click();
                            setCopiedId(msg.id);
                            setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1600);
                          }}
                          title="Copy response"
                          className="p-1.5 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-300" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })
        )}

        {isThinking && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl rounded-bl-md bg-white/[0.08] border border-white/[0.1]"
          >
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                animate={{ y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
                transition={{
                  duration: 0.75,
                  repeat: Infinity,
                  delay: i * 0.14,
                  ease: "easeInOut",
                }}
              />
            ))}
          </motion.div>
        )}
      </div>

      {/* Fade-masked Floating Liquid Glass Prompt Bar + Internal Drop-Up */}
      <div
        className={cn(
          "pointer-events-none inset-x-0 bottom-0 px-3 md:px-6",
          mode === "page"
            ? "fixed md:left-[var(--sidebar-width)] z-30 bg-gradient-to-t from-[#060908] via-[#060908]/75 to-transparent pt-5 pb-2.5 md:pb-4"
            : "absolute z-20 pt-2 pb-3"
        )}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="pointer-events-auto relative max-w-2xl mx-auto"
        >
          {/* Mobile: Transformed Dock -> [Home Button] + [Liquid Glass Prompt Pill] + [Emerald Send Button] (< md) */}
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 460, damping: 32 }}
            className="flex md:hidden items-center gap-2"
          >
            {mode === "page" && (
              <button
                type="button"
                onClick={() => {
                  sounds.click();
                  haptics.selection();
                  navigate({
                    to: (plannerId ? `/app/p/${plannerId}/dashboard` : "/app") as any,
                  });
                }}
                style={LIQUID_GLASS_STYLE}
                title="Back to Dashboard"
                aria-label="Back to Dashboard"
                className="w-10 h-10 rounded-full liquid-glass bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.16] flex items-center justify-center text-white/85 hover:text-white transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <LayoutDashboard className="w-4 h-4 stroke-[1.9]" />
              </button>
            )}

            <div
              className="flex-1 flex items-center gap-1.5 rounded-full liquid-glass-bar pl-3.5 pr-1.5 py-1.5 transition-colors min-w-0"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="What is on your mind?"
                className="flex-1 bg-transparent text-[13px] text-white placeholder:text-white/50 focus:outline-none min-w-0"
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    onClick={() => sounds.click()}
                    title="Quick questions"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10.5px] font-medium bg-white/[0.07] hover:bg-white/[0.12] text-white/75 border border-white/[0.12] transition-all cursor-pointer shrink-0 outline-none"
                  >
                    <span>Prompts</span>
                    <ChevronUp className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="top"
                  align="end"
                  sideOffset={10}
                  className="liquid-glass-dropdown w-60 !rounded-2xl p-1.5"
                >
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-white/50 font-semibold px-2.5 py-1">
                    Quick Questions
                  </DropdownMenuLabel>
                  {QUICK_PROMPTS.map((prompt) => (
                    <DropdownMenuItem
                      key={prompt}
                      onClick={() => handleSend(prompt)}
                      className="rounded-xl text-xs text-white/85 focus:text-white focus:bg-white/[0.1] cursor-pointer px-2.5 py-1.5"
                    >
                      {prompt}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <motion.button
              type="submit"
              disabled={!input.trim() || isThinking}
              whileTap={{ scale: 0.9 }}
              className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0",
                input.trim() && !isThinking
                  ? "bg-gradient-to-tr from-[#10B981] to-[#3DDC97] text-[#04150D] shadow-[0_0_22px_rgba(61,220,151,0.5),inset_0_1px_0_rgba(255,255,255,0.5)]"
                  : "bg-gradient-to-tr from-[#10B981]/40 to-[#3DDC97]/40 text-white/50 border border-emerald-400/25 cursor-not-allowed"
              )}
              aria-label="Send message"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.4]" />
            </motion.button>
          </motion.div>

          {/* Desktop: Unified Liquid Glass Prompt Bar (md+) */}
          <div
            className="hidden md:flex items-center gap-1.5 rounded-full liquid-glass-bar pl-2.5 pr-1.5 py-1.5 transition-colors"
          >
            <DropdownMenu open={promptsOpen} onOpenChange={setPromptsOpen}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onClick={() => sounds.click()}
                  title="Quick questions"
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer shrink-0 outline-none",
                    promptsOpen
                      ? "liquid-glass bg-white/[0.14] text-white border border-white/[0.28] shadow-[inset_1px_1px_0_rgba(255,255,255,0.45),inset_-1px_-1px_0_rgba(255,255,255,0.16),0_4px_14px_rgba(0,0,0,0.28)]"
                      : "bg-white/[0.07] hover:bg-white/[0.12] text-white/75 hover:text-white border border-white/[0.1]"
                  )}
                >
                  <span>Prompts</span>
                  <ChevronUp
                    className={cn(
                      "w-3 h-3 transition-transform",
                      promptsOpen && "rotate-180"
                    )}
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                sideOffset={10}
                className="liquid-glass-dropdown w-64 !rounded-2xl p-1.5"
              >
                <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-white/50 font-semibold px-2.5 py-1">
                  Quick Questions
                </DropdownMenuLabel>
                {QUICK_PROMPTS.map((prompt) => (
                  <DropdownMenuItem
                    key={prompt}
                    onClick={() => handleSend(prompt)}
                    className="rounded-xl text-xs text-white/85 focus:text-white focus:bg-white/[0.1] cursor-pointer px-2.5 py-1.5"
                  >
                    {prompt}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={mode === "page" ? "Ask Lumen anything..." : "What is on your mind?"}
              className="flex-1 bg-transparent text-[13px] text-white placeholder:text-white/45 focus:outline-none min-w-0 px-1.5"
            />

            <motion.button
              type="submit"
              disabled={!input.trim() || isThinking}
              whileTap={{ scale: 0.9 }}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0",
                input.trim() && !isThinking
                  ? "bg-gradient-to-tr from-[#10B981] to-[#3DDC97] text-[#04150D] shadow-[0_0_16px_rgba(61,220,151,0.45)]"
                  : "bg-white/[0.08] border border-white/[0.1] text-white/30 cursor-not-allowed"
              )}
              aria-label="Send message"
            >
              <ArrowUp className="w-4 h-4 stroke-[2.2]" />
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LumenChatbot() {
  const isOpen = useLumenOpen();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isOnLumenPage = pathname.startsWith("/app/lumen") || pathname.endsWith("/lumen");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        sounds.toggle();
        toggleLumen();
      } else if (e.key === "Escape" && isOpen) {
        sounds.click();
        closeLumen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Hide floating widget when already viewing the dedicated /app/lumen page
  if (isOnLumenPage) return null;

  return (
    <>
      {/* Desktop Floating Liquid Glass Trigger */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            onClick={() => {
              sounds.toggle();
              haptics.selection();
              toggleLumen();
            }}
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 16 }}
            whileHover={{ scale: 1.04, y: -2 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 460, damping: 28 }}
            aria-label="Open Lumen Assistant (Ctrl+J)"
            title="Ask Lumen (Ctrl+J)"
            className="hidden md:flex fixed bottom-5 right-5 z-40 items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full liquid-glass-bar cursor-pointer group overflow-hidden"
          >
            {/* Specular diagonal liquid-glass sheen */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full bg-[linear-gradient(115deg,rgba(255,255,255,0.22)_0%,transparent_48%)] opacity-80 group-hover:opacity-100 transition-opacity"
            />
            <LumenOrbIcon className="w-7 h-7 relative z-10" />
            <div className="relative z-10 flex flex-col items-start text-left">
              <span className="text-[13px] font-semibold tracking-tight text-white leading-none">
                Lumen
              </span>
              <span className="text-[10px] text-white/60 font-medium leading-none mt-1">
                Ask anything · ⌘J
              </span>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Liquid Glass Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 24 }}
            transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.85 }}
            className="fixed bottom-[82px] md:bottom-5 right-3 left-3 md:left-auto md:right-5 md:w-[400px] h-[min(560px,calc(100dvh-110px))] z-50 rounded-[26px] liquid-glass-dropdown overflow-hidden"
          >
            <LumenChatSurface mode="floating" onClose={closeLumen} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
