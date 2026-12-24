import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { 
  Bell, ArrowLeft, Calendar as CalendarIcon, Clock, AlertTriangle, 
  CheckCircle2, Plus, Filter, Trash2, FileText, Landmark, Target, 
  ShieldCheck, AlertCircle, UserPlus, ExternalLink, Moon, RotateCcw,
  CheckSquare, Square, X, CalendarDays, Zap, Loader2
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { WinterCardSnow } from "@/components/ui/winter-overlay";
import { Link, useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { LiquidGlassPillBean } from "@/components/ui/liquid-glass-pills";
import { formatMoney } from "@/lib/format";
import { usePlannerCurrency } from "@/hooks/use-planner-currency";
import { addDays, format } from "date-fns";
import { setMobileDockBulkActions } from "@/lib/mobile-dock-override";
import {
  extractScheduledActivityDate,
  formatCalendarRefTable,
  resolveActivityEventDate,
} from "@/lib/calendar-activity";

export const Route = createFileRoute("/_authenticated/app/p/$plannerId/notifications")({
  component: NotificationsPage,
});

export type CalendarNotificationItem = {
  id: string;
  rawId?: string;
  type: 'invoice' | 'loan' | 'goal' | 'tax' | 'subscription' | 'custom' | 'invite';
  title: string;
  subtitle: string;
  date?: string;
  amount?: number;
  urgency: 'overdue' | 'today' | 'this_week' | 'upcoming';
  daysDiff: number;
  inviteData?: any;
};

function parseLocalDate(dateStr: string): Date {
  const clean = dateStr.split("T")[0];
  const parts = clean.split("-");
  if (parts.length === 3) {
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }
  return new Date(dateStr);
}

function calculateUrgency(dateStr?: string): { urgency: 'overdue' | 'today' | 'this_week' | 'upcoming'; daysDiff: number } {
  if (!dateStr) return { urgency: 'upcoming', daysDiff: 99 };
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = parseLocalDate(dateStr);
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - today.getTime();
  const daysDiff = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (daysDiff < 0) return { urgency: 'overdue', daysDiff };
  if (daysDiff === 0) return { urgency: 'today', daysDiff: 0 };
  if (daysDiff <= 7) return { urgency: 'this_week', daysDiff };
  return { urgency: 'upcoming', daysDiff };
}

function NotificationsPage() {
  const { plannerId } = Route.useParams();
  const currency = usePlannerCurrency(plannerId);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'active' | 'deadlines' | 'invites' | 'snoozed'>('active');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | 'overdue' | 'today' | 'this_week'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal State for Adding Custom Reminder / Deadline
  const [addOpen, setAddOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [eventAmount, setEventAmount] = useState("");
  const [eventKind, setEventKind] = useState<"tax" | "subscription" | "custom">("tax");
  const [eventSubtitle, setEventSubtitle] = useState("");

  // Custom Snooze Date Modal
  const [customSnoozeOpen, setCustomSnoozeOpen] = useState(false);
  const [customSnoozeDate, setCustomSnoozeDate] = useState(format(addDays(new Date(), 2), "yyyy-MM-dd"));
  const [targetSnoozeIds, setTargetSnoozeIds] = useState<string[]>([]);
  const [actingInviteId, setActingInviteId] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email };
    },
  });

  // 1. Fetch Backend Notification States (Snoozed & Dismissed Persisted in Supabase DB)
  const { data: backendStates = [], isLoading: isStatesLoading } = useQuery({
    queryKey: ["backend_notification_states", plannerId],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from("activity_events")
        .select("*")
        .eq("planner_id", plannerId)
        .eq("kind", "notification_state");

      if (error) {
        console.error("Error fetching notification states:", error);
        return [];
      }
      return data ?? [];
    },
  });

  // 2. Fetch Pending Planner Invites (RPC with direct table fallback)
  const { data: pendingInvites = [], isLoading: isInvitesLoading } = useQuery({
    queryKey: ["pending_invites_notifications", profile?.email],
    queryFn: async () => {
      const email = profile?.email?.trim();
      if (!email) return [];

      const { data, error } = await supabase.rpc("get_pending_invites_with_details", { p_email: email });
      if (!error && Array.isArray(data)) {
        return data;
      }

      // Fallback if RPC returns 400 (type mismatch / unapplied migration)
      const { data: directInvites, error: directErr } = await (supabase as any)
        .from("planner_invites")
        .select("id, planner_id, inviter_id, invitee_email, role, status, created_at")
        .ilike("invitee_email", email)
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (directErr) {
        console.error("Error fetching pending invites:", directErr);
        return [];
      }

      return (directInvites ?? []).map((inv: any) => ({
        ...inv,
        planner_name: inv.planner_name || "Shared Planner Workspace",
        inviter_email: inv.inviter_email || "Collaborator",
      }));
    },
    enabled: !!profile?.email,
  });

  // 3. Aggregate All Calendar Deadlines & Reminders Across Planner Modules
  const { data: rawCalendarNotifications = [], isLoading: isCalendarLoading } = useQuery({
    queryKey: ["calendar_notifications", plannerId],
    queryFn: async () => {
      const [
        { data: invoices },
        { data: loans },
        { data: goals },
        { data: activityEvents },
      ] = await Promise.all([
        supabase.from("invoices").select("*").eq("planner_id", plannerId),
        supabase.from("loans" as any).select("*").eq("planner_id", plannerId),
        supabase.from("goals").select("*").eq("planner_id", plannerId),
        supabase.from("activity_events").select("*").eq("planner_id", plannerId),
      ]);

      const items: CalendarNotificationItem[] = [];

      // Invoices Due / Overdue
      (invoices ?? []).forEach((inv: any) => {
        if (inv.status !== "paid" && (inv.due_date || inv.issue_date)) {
          const dt = String(inv.due_date || inv.issue_date || new Date().toISOString()).split("T")[0];
          const { urgency, daysDiff } = calculateUrgency(dt);
          const invNum = inv.invoice_number || inv.number || inv.title || String(inv.id).slice(0, 6).toUpperCase();
          const statusLabel = String(inv.status || "pending").toUpperCase();
          items.push({
            id: `inv_${inv.id}`,
            rawId: inv.id,
            type: "invoice",
            title: `Invoice #${invNum} Due`,
            subtitle: `Client payment ${urgency === 'overdue' ? 'overdue' : 'pending'} (${statusLabel})`,
            date: dt,
            amount: Number(inv.amount ?? inv.total_amount ?? 0),
            urgency,
            daysDiff,
          });
        }
      });

      // Loans Due
      (loans ?? []).forEach((l: any) => {
        if (l.due_date && Number(l.remaining_amount || 0) > 0) {
          const { urgency, daysDiff } = calculateUrgency(l.due_date);
          items.push({
            id: `loan_${l.id}`,
            rawId: l.id,
            type: "loan",
            title: `Loan Payment Due: ${l.name}`,
            subtitle: `Counterparty: ${l.counterparty || "Lender"}`,
            date: l.due_date,
            amount: Number(l.monthly_payment || l.remaining_amount || 0),
            urgency,
            daysDiff,
          });
        }
      });

      // Goals Target Milestone
      (goals ?? []).forEach((g: any) => {
        if (g.target_date && Number(g.current_amount || 0) < Number(g.target_amount || 0)) {
          const { urgency, daysDiff } = calculateUrgency(g.target_date);
          items.push({
            id: `goal_${g.id}`,
            rawId: g.id,
            type: "goal",
            title: `Goal Target Deadline: ${g.name}`,
            subtitle: `Target savings milestone date`,
            date: g.target_date,
            amount: Number(g.target_amount || 0) - Number(g.current_amount || 0),
            urgency,
            daysDiff,
          });
        }
      });

      // Custom Calendar Activity Events (Tax, Subscriptions, Deadlines)
      (activityEvents ?? []).forEach((a: any) => {
        const { isCalendarEvent } = extractScheduledActivityDate(a);
        if (isCalendarEvent) {
          const dt = resolveActivityEventDate(a);
          const { urgency, daysDiff } = calculateUrgency(dt);
          items.push({
            id: `act_${a.id}`,
            rawId: a.id,
            type: (a.kind as any) || "custom",
            title: a.title,
            subtitle: a.subtitle || "Scheduled calendar deadline",
            date: dt,
            urgency,
            daysDiff,
          });
        }
      });

      const priorityMap = { overdue: 0, today: 1, this_week: 2, upcoming: 3 };
      items.sort((a, b) => priorityMap[a.urgency] - priorityMap[b.urgency] || a.daysDiff - b.daysDiff);

      return items;
    },
    enabled: !!plannerId,
  });

  // Evaluate Snoozed & Dismissed Items from Backend States
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const dismissedSet = new Set<string>();
  const snoozedMap = new Map<string, string>(); // id -> snooze_until

  backendStates.forEach((st: any) => {
    const refId = st.ref_table || st.ref_id;
    if (!refId) return;

    let parsed: any = null;
    if (typeof st.subtitle === "string" && st.subtitle.startsWith("{")) {
      try {
        parsed = JSON.parse(st.subtitle);
      } catch {
        parsed = null;
      }
    }
    const meta = parsed || (st.metadata as any) || (st.meta as any) || {};
    const status =
      meta.status ||
      (st.title === "Notification Dismissed"
        ? "dismissed"
        : st.title === "Notification Snoozed"
          ? "snoozed"
          : "");

    if (status === "dismissed") {
      dismissedSet.add(refId);
    } else if (status === "snoozed" && meta.snooze_until) {
      if (meta.snooze_until > todayStr) {
        snoozedMap.set(refId, meta.snooze_until);
      }
    }
  });

  // Categorize Items into Active vs Snoozed
  const activeCalendarItems = rawCalendarNotifications.filter(
    (item) => !dismissedSet.has(item.id) && !snoozedMap.has(item.id)
  );

  const snoozedCalendarItems = rawCalendarNotifications.filter(
    (item) => !dismissedSet.has(item.id) && snoozedMap.has(item.id)
  ).map((item) => ({
    ...item,
    snoozeUntil: snoozedMap.get(item.id),
  }));

  const activeInvites = pendingInvites.filter((inv: any) => {
    const invId = `inv_pkg_${inv.id}`;
    return !dismissedSet.has(invId) && !snoozedMap.has(invId);
  });

  // KPI Metrics
  const overdueCount = activeCalendarItems.filter(i => i.urgency === 'overdue').length;
  const todayCount = activeCalendarItems.filter(i => i.urgency === 'today').length;
  const thisWeekCount = activeCalendarItems.filter(i => i.urgency === 'this_week').length;
  const totalActiveNotificationsCount = activeCalendarItems.length + activeInvites.length;

  // Filter Active Feed Items
  const filteredCalendarItems = activeCalendarItems.filter(i => {
    if (urgencyFilter === 'overdue') return i.urgency === 'overdue';
    if (urgencyFilter === 'today') return i.urgency === 'today';
    if (urgencyFilter === 'this_week') return i.urgency === 'this_week' || i.urgency === 'today' || i.urgency === 'overdue';
    return true;
  });

  // --- MUTATIONS WITH BACKEND PERSISTENCE ---

  // 1. Backend Snooze Mutation
  const snoozeBackendMutation = useMutation({
    mutationFn: async ({ ids, untilDate }: { ids: string[]; untilDate: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Delete existing notification_state records for these ids
      await supabase
        .from("activity_events")
        .delete()
        .eq("planner_id", plannerId)
        .eq("kind", "notification_state")
        .in("ref_table", ids);

      // Insert new snoozed state records using guaranteed TEXT columns
      const insertRows = ids.map((id) => ({
        planner_id: plannerId,
        user_id: user.id,
        kind: "notification_state",
        ref_table: id,
        title: "Notification Snoozed",
        subtitle: JSON.stringify({ status: "snoozed", snooze_until: untilDate }),
      }));

      const { error } = await supabase.from("activity_events").insert(insertRows);
      if (error) throw error;
    },
    onSuccess: (_, { ids, untilDate }) => {
      toast.success(`Snoozed ${ids.length} notification${ids.length > 1 ? 's' : ''} until ${untilDate}`);
      setSelectedIds([]);
      setCustomSnoozeOpen(false);
      qc.invalidateQueries({ queryKey: ["backend_notification_states", plannerId] });
      qc.invalidateQueries({ queryKey: ["urgent_calendar_reminders_count", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  // 2. Backend Dismiss / Delete Mutation
  const dismissBackendMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Delete existing notification_state records for these ids
      await supabase
        .from("activity_events")
        .delete()
        .eq("planner_id", plannerId)
        .eq("kind", "notification_state")
        .in("ref_table", ids);

      // Insert dismissed state records using guaranteed TEXT columns
      const insertRows = ids.map((id) => ({
        planner_id: plannerId,
        user_id: user.id,
        kind: "notification_state",
        ref_table: id,
        title: "Notification Dismissed",
        subtitle: JSON.stringify({ status: "dismissed" }),
      }));

      const { error: insertError } = await supabase.from("activity_events").insert(insertRows);
      if (insertError) throw insertError;

      // If any of the IDs are custom activity events (`act_...`), delete the original activity event from DB
      const customRawIds = ids
        .filter((id) => id.startsWith("act_"))
        .map((id) => id.replace("act_", ""));

      if (customRawIds.length > 0) {
        const { error: delError } = await supabase.from("activity_events").delete().in("id", customRawIds);
        if (delError) throw delError;
      }
    },
    onSuccess: (_, ids) => {
      toast.success(`Dismissed ${ids.length} notification${ids.length > 1 ? 's' : ''}`);
      setSelectedIds([]);
      qc.invalidateQueries({ queryKey: ["backend_notification_states", plannerId] });
      qc.invalidateQueries({ queryKey: ["calendar_notifications", plannerId] });
      qc.invalidateQueries({ queryKey: ["urgent_calendar_reminders_count", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  // 3. Backend Un-Snooze / Restore Mutation
  const unSnoozeBackendMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from("activity_events")
        .delete()
        .eq("planner_id", plannerId)
        .eq("kind", "notification_state")
        .in("ref_table", ids);

      if (error) throw error;
    },
    onSuccess: (_, ids) => {
      toast.success(`Restored ${ids.length} notification${ids.length > 1 ? 's' : ''} to active feed`);
      setSelectedIds([]);
      qc.invalidateQueries({ queryKey: ["backend_notification_states", plannerId] });
      qc.invalidateQueries({ queryKey: ["urgent_calendar_reminders_count", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Create Custom Calendar Reminder Mutation
  const createReminderMutation = useMutation({
    mutationFn: async () => {
      if (!eventTitle.trim()) throw new Error("Title is required");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const parsedAmount = eventAmount ? parseFloat(eventAmount) : NaN;
      const hasValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
      const formattedSubtitle = eventSubtitle.trim()
        ? hasValidAmount
          ? `${eventSubtitle.trim()} (${formatMoney(parsedAmount, currency)})`
          : eventSubtitle.trim()
        : hasValidAmount
          ? formatMoney(parsedAmount, currency)
          : null;

      const { error } = await supabase.from("activity_events").insert({
        planner_id: plannerId,
        user_id: user.id,
        kind: eventKind,
        title: eventTitle.trim(),
        subtitle: formattedSubtitle,
        ref_table: formatCalendarRefTable(eventDate || format(new Date(), "yyyy-MM-dd")),
      });

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Reminder added to Calendar & Notifications!");
      setAddOpen(false);
      setEventTitle("");
      setEventAmount("");
      setEventSubtitle("");
      qc.invalidateQueries({ queryKey: ["calendar_notifications", plannerId] });
      qc.invalidateQueries({ queryKey: ["financial_calendar_events", plannerId] });
      qc.invalidateQueries({ queryKey: ["urgent_calendar_reminders_count", plannerId] });
    },
    onError: (err: any) => toast.error(err.message),
  });

  const handleInviteAction = async (invite: any, action: 'accepted' | 'declined') => {
    const inviteId = typeof invite === "string" ? invite : invite.id;
    let targetPlannerId: string | undefined = typeof invite === "string" ? undefined : invite.planner_id;

    setActingInviteId(inviteId);
    try {
      if (action === "accepted") {
        const { data: rpcPlannerId, error: rpcErr } = await (supabase as any).rpc("accept_planner_invite", { p_invite_id: inviteId });
        if (!rpcErr) {
          targetPlannerId = rpcPlannerId || targetPlannerId;
        } else {
          const { error } = await (supabase as any).from("planner_invites").update({ status: "accepted" }).eq("id", inviteId);
          if (error) {
            toast.error(error.message);
            return;
          }
        }
      } else {
        const { error } = await (supabase as any).from("planner_invites").update({ status: action }).eq("id", inviteId);
        if (error) {
          toast.error(error.message);
          return;
        }
      }

      toast.success(`Invitation ${action}`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["pending_invites_notifications"] }),
        qc.invalidateQueries({ queryKey: ["unread_invites_badge"] }),
        qc.invalidateQueries({ queryKey: ["planners"] }),
        qc.invalidateQueries({ queryKey: ["route_planner"] }),
        qc.invalidateQueries({ queryKey: ["collaborators"] }),
      ]);

      if (action === "accepted" && targetPlannerId) {
        navigate({ to: "/app/p/$plannerId/dashboard", params: { plannerId: targetPlannerId } });
      }
    } finally {
      setActingInviteId(null);
    }
  };

  // Checkbox Selection Handling
  const handleToggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleSelectAllVisible = () => {
    const visibleIds = [
      ...(tab === 'active' || tab === 'invites' ? activeInvites.map((i: any) => `inv_pkg_${i.id}`) : []),
      ...(tab === 'active' || tab === 'deadlines' ? filteredCalendarItems.map((i) => i.id) : []),
      ...(tab === 'snoozed' ? snoozedCalendarItems.map((i) => i.id) : []),
    ];

    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(selectedIds.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])));
    }
  };

  const handleSnoozePreset = (days: number, targetIds = selectedIds) => {
    if (targetIds.length === 0) return;
    const untilDate = format(addDays(new Date(), days), "yyyy-MM-dd");
    snoozeBackendMutation.mutate({ ids: targetIds, untilDate });
  };

  const handleOpenCustomSnooze = (targetIds = selectedIds) => {
    if (targetIds.length === 0) return;
    setTargetSnoozeIds(targetIds);
    setCustomSnoozeOpen(true);
  };

  const dockHandlersRef = useRef({
    onSnoozePreset: (days: number) => handleSnoozePreset(days),
    onOpenCustomSnooze: () => handleOpenCustomSnooze(),
    onWakeUp: () => unSnoozeBackendMutation.mutate(selectedIds),
    onDismiss: () => dismissBackendMutation.mutate(selectedIds),
    onClear: () => setSelectedIds([]),
  });
  dockHandlersRef.current = {
    onSnoozePreset: (days: number) => handleSnoozePreset(days),
    onOpenCustomSnooze: () => handleOpenCustomSnooze(),
    onWakeUp: () => unSnoozeBackendMutation.mutate(selectedIds),
    onDismiss: () => dismissBackendMutation.mutate(selectedIds),
    onClear: () => setSelectedIds([]),
  };

  useEffect(() => {
    if (selectedIds.length > 0) {
      setMobileDockBulkActions({
        count: selectedIds.length,
        isSnoozedTab: tab === "snoozed",
        onSnoozePreset: (days) => dockHandlersRef.current.onSnoozePreset(days),
        onOpenCustomSnooze: () => dockHandlersRef.current.onOpenCustomSnooze(),
        onWakeUp: () => dockHandlersRef.current.onWakeUp(),
        onDismiss: () => dockHandlersRef.current.onDismiss(),
        onClear: () => dockHandlersRef.current.onClear(),
      });
    } else {
      setMobileDockBulkActions(null);
    }
  }, [selectedIds.length, tab]);

  useEffect(() => {
    return () => setMobileDockBulkActions(null);
  }, []);

  return (
    <div className="relative min-h-[calc(100vh-4rem)] font-['Questrial',_sans-serif]">
      <div className="relative z-10 space-y-6 max-w-5xl mx-auto pb-32 pt-6 px-4 sm:px-0">
        
        {/* Top Navigation Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.07] pb-6">
          <div className="flex items-center gap-3.5">
            <Button variant="ghost" size="icon" asChild className="liquid-glass press rounded-full h-10 w-10 text-white hover:text-white border-0 shrink-0">
              <Link to="/app/p/$plannerId/dashboard" params={{ plannerId }}>
                <ArrowLeft className="h-4.5 w-4.5" />
              </Link>
            </Button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-['Samsung_Sharp_Sans',_sans-serif] font-bold tracking-tight text-white flex items-center gap-2.5">
                <span className="liquid-glass h-9 w-9 rounded-2xl inline-flex items-center justify-center shrink-0">
                  <Bell className="h-4.5 w-4.5 text-[#3DDC97]" />
                </span>
                Notifications
              </h1>
              <p className="text-muted-foreground text-xs sm:text-sm mt-1">
                Manage your invitations, calendar deadlines, and snooze alerts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <Button 
              size="sm" 
              onClick={() => setAddOpen(true)} 
              className="press rounded-full bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold gap-1.5 h-9 px-4 text-xs shadow-[0_6px_22px_rgba(61,220,151,0.28)]"
            >
              <Plus className="h-4 w-4" /> Add Reminder
            </Button>

            <Button 
              size="sm" 
              variant="ghost"
              onClick={() => navigate({ to: `/app/p/${plannerId}/calendar`, params: { plannerId } })}
              className="liquid-glass press rounded-full text-white hover:text-white font-['Samsung_Sharp_Sans',_sans-serif] font-bold gap-1.5 h-9 px-4 text-xs border-0"
            >
              <CalendarIcon className="h-4 w-4 text-[#3DDC97]" /> View Calendar
            </Button>
          </div>
        </div>

        {/* Overview KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {(isStatesLoading || isInvitesLoading || isCalendarLoading) ? (
            Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="rounded-[26px] border border-white/10 bg-[#0c100e]/90 p-4 sm:p-5 flex flex-col justify-between h-[126px]">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-20 rounded-md" />
                  <Skeleton className="h-9 w-9 rounded-full" />
                </div>
                <div className="space-y-2 mt-4">
                  <Skeleton className="h-7 w-12 rounded-lg" />
                  <Skeleton className="h-2.5 w-24 rounded-md" />
                </div>
              </div>
            ))
          ) : (
            [
              {
                label: "Total Active",
                value: totalActiveNotificationsCount,
                caption: "Open alerts",
                icon: Bell,
                iconColor: "text-[#3DDC97]",
                labelColor: "text-[#3DDC97]/95",
                rimGradient: "linear-gradient(135deg, rgba(255,255,255,0.44) 0%, rgba(61,220,151,0.32) 38%, rgba(255,255,255,0.06) 100%)",
                waveA: "linear-gradient(95deg, #10B981 0%, #3DDC97 42%, #2DD4BF 75%, rgba(255,255,255,0.6) 100%)",
                waveB: "linear-gradient(110deg, #059669 0%, #6EE7B7 55%, rgba(255,255,255,0.7) 100%)",
                textGradient: "linear-gradient(180deg, #FFFFFF 0%, #ECFDF5 48%, #6EE7B7 100%)",
                onClick: () => { setTab("active"); setUrgencyFilter("all"); },
              },
              {
                label: "Overdue",
                value: overdueCount,
                caption: "Past due date",
                icon: AlertCircle,
                iconColor: "text-[#FF3366]",
                labelColor: "text-[#FF3366]/95",
                rimGradient: "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,51,102,0.32) 38%, rgba(255,255,255,0.06) 100%)",
                waveA: "linear-gradient(95deg, #E11D48 0%, #FF3366 45%, #FB7185 78%, rgba(255,255,255,0.55) 100%)",
                waveB: "linear-gradient(110deg, #BE123C 0%, #FDA4AF 55%, rgba(255,255,255,0.65) 100%)",
                textGradient: "linear-gradient(180deg, #FFFFFF 0%, #FFF1F2 48%, #FDA4AF 100%)",
                onClick: () => { setTab("deadlines"); setUrgencyFilter("overdue"); },
              },
              {
                label: "Due This Week",
                value: thisWeekCount,
                caption: "Next 7 days",
                icon: Clock,
                iconColor: "text-amber-400",
                labelColor: "text-amber-400/95",
                rimGradient: "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(251,191,36,0.32) 38%, rgba(255,255,255,0.06) 100%)",
                waveA: "linear-gradient(95deg, #D97706 0%, #FBBF24 45%, #FDE047 78%, rgba(255,255,255,0.55) 100%)",
                waveB: "linear-gradient(110deg, #B45309 0%, #FEF08A 55%, rgba(255,255,255,0.65) 100%)",
                textGradient: "linear-gradient(180deg, #FFFFFF 0%, #FEFCE8 48%, #FDE047 100%)",
                onClick: () => { setTab("deadlines"); setUrgencyFilter("this_week"); },
              },
              {
                label: "Snoozed",
                value: snoozedCalendarItems.length,
                caption: "Paused reminders",
                icon: Moon,
                iconColor: "text-sky-400",
                labelColor: "text-sky-400/95",
                rimGradient: "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(56,189,248,0.32) 38%, rgba(255,255,255,0.06) 100%)",
                waveA: "linear-gradient(95deg, #2563EB 0%, #38BDF8 45%, #60A5FA 78%, rgba(255,255,255,0.55) 100%)",
                waveB: "linear-gradient(110deg, #1D4ED8 0%, #BAE6FD 55%, rgba(255,255,255,0.65) 100%)",
                textGradient: "linear-gradient(180deg, #FFFFFF 0%, #F0F9FF 48%, #7DD3FC 100%)",
                onClick: () => setTab("snoozed"),
              },
            ].map((card, idx) => {
              const CardIcon = card.icon;
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={card.onClick}
                  className="liquid-glass-panel press group relative rounded-[26px] p-4 sm:p-5 text-left overflow-hidden flex flex-col justify-between cursor-pointer select-none transition-transform duration-300 hover:-translate-y-0.5"
                >
                  {/* iOS Directional Specular Glass Rim */}
                  <div className="glass-border-fade" style={{ background: card.rimGradient }} />

                  {/* Layered Wave Gradient Background (Matching Dashboard Featured Cards) */}
                  <div
                    className="kpi-wave-enter pointer-events-none absolute inset-0 overflow-hidden rounded-[26px] z-0"
                    style={{ "--wave-delay": `${idx * 65}ms` } as React.CSSProperties}
                  >
                    <div
                      className="kpi-wave-a absolute -bottom-10 -left-8 right-[-20%] h-24 rounded-[50%] blur-2xl opacity-32"
                      style={{ background: card.waveA }}
                    />
                    <div
                      className="kpi-wave-b absolute -bottom-12 left-[10%] right-[-15%] h-20 rounded-[50%] blur-2xl opacity-24"
                      style={{ background: card.waveB }}
                    />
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
                  <WinterCardSnow showParticles={idx % 2 === 0} />

                  <div className="flex items-center justify-between gap-2 relative z-10">
                    <span className={`text-[10.5px] uppercase tracking-[0.12em] font-bold ${card.labelColor}`}>{card.label}</span>
                    <div className="liquid-glass h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                      <CardIcon className={`h-4 w-4 ${card.iconColor}`} />
                    </div>
                  </div>

                  <div className="mt-4 relative z-10">
                    <div
                      className="text-3xl sm:text-[34px] font-['Samsung_Sharp_Sans',_sans-serif] font-bold tabular-nums leading-none bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]"
                      style={{ backgroundImage: card.textGradient }}
                    >
                      <AnimatedNumber value={card.value} />
                    </div>
                    <p className="text-[11px] text-white/55 mt-1.5 font-medium">{card.caption}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Tab Filters & Selection Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <LayoutGroup id="notif-filter-tabs">
            <motion.div
              layoutScroll
              className="liquid-glass-dark inline-flex items-center gap-0.5 p-1 rounded-full self-start overflow-x-auto max-w-full no-scrollbar"
            >
              {[
                { id: 'active' as const, label: `Active (${totalActiveNotificationsCount})` },
                { id: 'deadlines' as const, label: `Deadlines (${activeCalendarItems.length})` },
                { id: 'invites' as const, label: `Invites (${activeInvites.length})` },
                { id: 'snoozed' as const, label: `Snoozed (${snoozedCalendarItems.length})` },
              ].map((item) => {
                const isActive = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`press relative z-10 px-3.5 py-1.5 rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? item.id === 'snoozed'
                          ? "text-sky-400"
                          : "text-[#3DDC97]"
                        : "text-white/65 hover:text-white"
                    }`}
                  >
                    {isActive && <LiquidGlassPillBean layoutId="notifFilterTabPill" className="-z-10" />}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </motion.div>
          </LayoutGroup>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSelectAllVisible}
              className="liquid-glass press rounded-full text-white hover:text-white text-xs h-9 px-3.5 gap-1.5 border-0"
            >
              <CheckSquare className="h-3.5 w-3.5 text-[#3DDC97]" />
              Toggle Select All
            </Button>

            {(tab === 'active' || tab === 'deadlines') && (
              <Select value={urgencyFilter} onValueChange={(v: any) => setUrgencyFilter(v)}>
                <SelectTrigger className="liquid-glass press rounded-full w-[150px] text-white h-9 text-xs border-0 px-3.5">
                  <SelectValue placeholder="Filter..." />
                </SelectTrigger>
                <SelectContent className="liquid-glass-dropdown text-white !rounded-[24px] p-1.5">
                  <SelectItem value="all">All Reminders</SelectItem>
                  <SelectItem value="overdue">Overdue Only</SelectItem>
                  <SelectItem value="today">Due Today</SelectItem>
                  <SelectItem value="this_week">Due Within 7 Days</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {/* Notification Feed */}
        {(isStatesLoading || isInvitesLoading || isCalendarLoading) ? (
          <div className="space-y-3 pt-1">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-[24px] bg-[#0c100e]/90 border border-white/10 py-4 px-5 flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 w-full">
                  <Skeleton className="h-4 w-4 rounded-md mt-2 shrink-0" />
                  <Skeleton className="h-11 w-11 rounded-2xl shrink-0" />
                  <div className="space-y-2 flex-1 max-w-md">
                    <Skeleton className="h-4 w-28 rounded-full" />
                    <Skeleton className="h-4 w-3/4 rounded-lg" />
                    <Skeleton className="h-3 w-1/2 rounded-md" />
                  </div>
                </div>
                <Skeleton className="h-8 w-24 rounded-full shrink-0 hidden sm:block" />
              </div>
            ))}
          </div>
        ) : tab !== 'snoozed' && totalActiveNotificationsCount === 0 ? (
          <div className="liquid-glass-dropdown relative overflow-hidden rounded-[26px] p-12 text-center flex flex-col items-center justify-center my-6">
            <div
              aria-hidden
              className="glass-border-fade"
              style={{ background: "radial-gradient(circle at 50% 0%, rgba(61,220,151,0.45) 0%, rgba(255,255,255,0.06) 45%, transparent 85%)" }}
            />
            <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 h-32 w-52 rounded-full bg-[#3DDC97]/12 blur-2xl" />
            <div className="liquid-glass h-16 w-16 rounded-3xl flex items-center justify-center mb-4 relative z-10">
              <CheckCircle2 className="h-8 w-8 text-[#3DDC97]" />
            </div>
            <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg text-white relative z-10">You're completely caught up!</h3>
            <p className="text-muted-foreground text-xs sm:text-sm mt-1 max-w-md relative z-10">
              No pending invitations or urgent calendar deadlines at the moment.
            </p>
          </div>
        ) : tab === 'snoozed' && snoozedCalendarItems.length === 0 ? (
          <div className="liquid-glass-dropdown relative overflow-hidden rounded-[26px] p-12 text-center flex flex-col items-center justify-center my-6">
            <div
              aria-hidden
              className="glass-border-fade"
              style={{ background: "radial-gradient(circle at 50% 0%, rgba(59,130,246,0.45) 0%, rgba(255,255,255,0.06) 45%, transparent 85%)" }}
            />
            <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 h-32 w-52 rounded-full bg-blue-500/12 blur-2xl" />
            <div className="liquid-glass h-16 w-16 rounded-3xl flex items-center justify-center mb-4 relative z-10">
              <Moon className="h-8 w-8 text-blue-400" />
            </div>
            <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-lg text-white relative z-10">No Snoozed Notifications</h3>
            <p className="text-muted-foreground text-xs sm:text-sm mt-1 max-w-md relative z-10">
              When you snooze a notification, it will appear here until its snooze date expires.
            </p>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <AnimatePresence mode="popLayout">

            {/* Active Planner Invitations */}
            {(tab === 'active' || tab === 'invites') && activeInvites.map((inv: any) => {
              const invId = `inv_pkg_${inv.id}`;
              const isSelected = selectedIds.includes(invId);

              const borderGradient = isSelected
                ? "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.9) 0%, rgba(61,220,151,0.34) 34%, rgba(255,255,255,0.08) 64%, transparent 92%)"
                : "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.72) 0%, rgba(61,220,151,0.22) 28%, rgba(255,255,255,0.05) 58%, transparent 90%)";

              return (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  key={inv.id}
                  className={`relative overflow-hidden rounded-[24px] border border-white/10 bg-[#0c100e]/90 py-3.5 px-4 sm:py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isSelected ? "!bg-[#3DDC97]/[0.08]" : ""
                  }`}
                >
                  <div aria-hidden className="glass-border-fade" style={{ background: borderGradient }} />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -top-12 -left-10 h-32 w-44 rounded-full"
                    style={{ background: "radial-gradient(ellipse at center, rgba(61,220,151,0.16) 0%, transparent 72%)" }}
                  />

                  <div className="flex items-start gap-3.5 relative z-10">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleToggleSelect(invId)}
                      className="mt-1.5 border-white/30 data-[state=checked]:bg-[#3DDC97] data-[state=checked]:text-black rounded-md"
                    />

                    <div className="liquid-glass h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 text-[#3DDC97]">
                      <UserPlus className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="liquid-glass text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-[#3DDC97]">
                          Planner Invitation
                        </span>
                      </div>
                      <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base text-white">
                        Collaboration Request for <span className="text-[#3DDC97]">{inv.planner_name}</span>
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        <strong className="text-white">{inv.inviter_email}</strong> invited you to collaborate on their planner workspace.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center relative z-10">
                    <Button
                      size="sm"
                      disabled={actingInviteId === inv.id}
                      className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black font-['Samsung_Sharp_Sans',_sans-serif] font-bold rounded-full h-8 px-4 text-xs gap-1.5"
                      onClick={() => handleInviteAction(inv, 'accepted')}
                    >
                      {actingInviteId === inv.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={actingInviteId === inv.id}
                      className="liquid-glass press text-red-400 hover:text-red-300 rounded-full h-8 px-3.5 text-xs border-0"
                      onClick={() => handleInviteAction(inv, 'declined')}
                    >
                      Decline
                    </Button>
                  </div>
                </motion.div>
              );
            })}

            {/* Active Calendar Reminders & Deadlines */}
            {(tab === 'active' || tab === 'deadlines') && filteredCalendarItems.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const isOverdue = item.urgency === 'overdue';
              const isToday = item.urgency === 'today';
              const isThisWeek = item.urgency === 'this_week';

              const IconComponent = 
                item.type === 'invoice' ? FileText :
                item.type === 'loan' ? Landmark :
                item.type === 'goal' ? Target :
                item.type === 'tax' ? AlertCircle :
                item.type === 'subscription' ? Clock : ShieldCheck;

              const auraGlowClass = isOverdue
                ? "bg-red-500/14"
                : isToday
                  ? "bg-orange-500/14"
                  : isThisWeek
                    ? "bg-yellow-400/10"
                    : "bg-[#3DDC97]/10";

              const borderGradient = isSelected
                ? "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.9) 0%, rgba(61,220,151,0.34) 34%, rgba(255,255,255,0.08) 64%, transparent 92%)"
                : isOverdue
                  ? "radial-gradient(circle at 0% 0%, rgba(255,51,102,0.82) 0%, rgba(255,51,102,0.26) 28%, rgba(255,255,255,0.05) 58%, transparent 90%)"
                  : isToday
                    ? "radial-gradient(circle at 0% 0%, rgba(249,115,22,0.78) 0%, rgba(249,115,22,0.24) 28%, rgba(255,255,255,0.05) 58%, transparent 90%)"
                    : isThisWeek
                      ? "radial-gradient(circle at 0% 0%, rgba(234,179,8,0.74) 0%, rgba(234,179,8,0.22) 28%, rgba(255,255,255,0.05) 58%, transparent 90%)"
                      : "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.68) 0%, rgba(61,220,151,0.2) 28%, rgba(255,255,255,0.05) 58%, transparent 90%)";

              return (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  key={item.id}
                  className={`relative overflow-hidden rounded-[24px] border border-white/10 bg-[#0c100e]/90 py-3.5 px-4 sm:py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isSelected ? "!bg-[#3DDC97]/[0.08]" : ""
                  }`}
                >
                  <div aria-hidden className="glass-border-fade" style={{ background: borderGradient }} />
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute -top-12 -left-10 h-32 w-48 rounded-full opacity-40 ${auraGlowClass}`}
                  />

                  <div className="flex items-start gap-3.5 relative z-10">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleToggleSelect(item.id)}
                      className="mt-1.5 border-white/30 data-[state=checked]:bg-[#3DDC97] data-[state=checked]:text-black rounded-md"
                    />

                    <div className={`liquid-glass h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isOverdue 
                        ? "text-red-400" 
                        : isToday 
                          ? "text-orange-400" 
                          : isThisWeek 
                            ? "text-yellow-400" 
                            : "text-[#3DDC97]"
                    }`}>
                      <IconComponent className="h-5 w-5" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`liquid-glass text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          isOverdue 
                            ? "text-red-400" 
                            : isToday 
                              ? "text-orange-400" 
                              : isThisWeek 
                                ? "text-yellow-400" 
                                : "text-[#3DDC97]"
                        }`}>
                          {isOverdue 
                            ? `Overdue by ${Math.abs(item.daysDiff)} ${Math.abs(item.daysDiff) === 1 ? 'day' : 'days'}` 
                            : isToday 
                              ? 'Due Today' 
                              : `Due in ${item.daysDiff} ${item.daysDiff === 1 ? 'day' : 'days'}`}
                        </span>

                        <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                          {item.type}
                        </span>
                      </div>

                      <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base text-white">
                        {item.title}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        {item.subtitle} {item.date && `· Date: ${item.date}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center relative z-10">
                    {item.amount !== undefined && item.amount > 0 && (
                      <div className="liquid-glass px-3 py-1 rounded-full hidden sm:flex items-center gap-1.5 mr-1">
                        <span className="text-[10px] text-white/55 font-medium">Amount</span>
                        <span className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white tabular-nums">
                          {formatMoney(item.amount, currency)}
                        </span>
                      </div>
                    )}

                    <Button 
                      size="sm" 
                      variant="ghost"
                      onClick={() => navigate({ to: `/app/p/${plannerId}/calendar`, params: { plannerId } })}
                      className="liquid-glass press rounded-full text-white hover:text-white text-xs gap-1.5 h-8 px-3.5 border-0"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#3DDC97]" /> Calendar
                    </Button>

                    {/* Single Item Snooze Menu */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="liquid-glass press rounded-full text-white/75 hover:text-blue-300 text-xs h-8 w-8 p-0 border-0"
                          title="Snooze reminder"
                        >
                          <Moon className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="liquid-glass-dropdown text-white !rounded-[24px] p-1.5">
                        <DropdownMenuItem onClick={() => handleSnoozePreset(1, [item.id])} className="text-xs gap-2 cursor-pointer">
                          <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 1 Day (Tomorrow)
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleSnoozePreset(3, [item.id])} className="text-xs gap-2 cursor-pointer">
                          <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 3 Days
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleSnoozePreset(7, [item.id])} className="text-xs gap-2 cursor-pointer">
                          <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 1 Week
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleOpenCustomSnooze([item.id])} className="text-xs gap-2 cursor-pointer">
                          <CalendarDays className="h-3.5 w-3.5 text-[#3DDC97]" /> Choose Custom Date...
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Single Item Dismiss/Delete */}
                    <Button 
                      size="sm" 
                      variant="ghost"
                      onClick={() => dismissBackendMutation.mutate([item.id])}
                      className="liquid-glass press rounded-full text-white/75 hover:text-red-400 text-xs h-8 w-8 p-0 border-0"
                      title="Dismiss notification"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </motion.div>
              );
            })}

            {/* Snoozed Items View */}
            {tab === 'snoozed' && snoozedCalendarItems.map((item: any) => {
              const isSelected = selectedIds.includes(item.id);
              const borderGradient = isSelected
                ? "radial-gradient(circle at 0% 0%, rgba(61,220,151,0.9) 0%, rgba(61,220,151,0.34) 34%, rgba(255,255,255,0.08) 64%, transparent 92%)"
                : "radial-gradient(circle at 0% 0%, rgba(59,130,246,0.78) 0%, rgba(59,130,246,0.24) 28%, rgba(255,255,255,0.05) 58%, transparent 90%)";

              return (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  key={item.id}
                  className={`relative overflow-hidden rounded-[24px] border border-white/10 bg-[#0c100e]/90 py-3.5 px-4 sm:py-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isSelected ? "!bg-[#3DDC97]/[0.08]" : ""
                  }`}
                >
                  <div aria-hidden className="glass-border-fade" style={{ background: borderGradient }} />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -top-12 -left-10 h-32 w-44 rounded-full"
                    style={{ background: "radial-gradient(ellipse at center, rgba(59,130,246,0.16) 0%, transparent 72%)" }}
                  />

                  <div className="flex items-start gap-3.5 relative z-10">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => handleToggleSelect(item.id)}
                      className="mt-1.5 border-white/30 data-[state=checked]:bg-[#3DDC97] data-[state=checked]:text-black rounded-md"
                    />

                    <div className="liquid-glass h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 text-blue-400">
                      <Moon className="h-5 w-5" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="liquid-glass text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-blue-400">
                          Snoozed until {item.snoozeUntil}
                        </span>
                      </div>

                      <h3 className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base text-white">
                        {item.title}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center relative z-10">
                    <Button 
                      size="sm" 
                      disabled={unSnoozeBackendMutation.isPending}
                      onClick={() => unSnoozeBackendMutation.mutate([item.id])}
                      className="press bg-blue-500 hover:bg-blue-600 text-white rounded-full text-xs gap-1.5 h-8 px-4 font-bold"
                    >
                      {unSnoozeBackendMutation.isPending ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Wake Up Now
                    </Button>
                  </div>
                </motion.div>
              );
            })}

            </AnimatePresence>
          </div>
        )}

      </div>

      {/* Desktop Floating Bulk Actions Bar (Mobile morphs the bottom nav dock directly) */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="hidden sm:flex fixed bottom-6 left-1/2 -translate-x-1/2 z-50 liquid-glass-bar p-2.5 rounded-full items-center gap-3 max-w-[95vw]"
          >
            <div className="flex items-center gap-2 text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white pl-1.5 pr-1">
              <span className="h-6 w-6 rounded-full bg-[#3DDC97] text-black flex items-center justify-center text-xs tabular-nums">
                {selectedIds.length}
              </span>
              <span className="hidden xs:inline">Selected</span>
            </div>

            <div className="h-4 w-px bg-white/15" />

            {/* Bulk Snooze Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost" className="liquid-glass press rounded-full text-white hover:text-white text-xs gap-1.5 h-8 px-3.5 border-0">
                  <Moon className="h-3.5 w-3.5 text-blue-400" /> Snooze
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="liquid-glass-dropdown text-white !rounded-[24px] p-1.5">
                <DropdownMenuItem onClick={() => handleSnoozePreset(1)} className="text-xs gap-2 cursor-pointer">
                  <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 1 Day (Tomorrow)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSnoozePreset(3)} className="text-xs gap-2 cursor-pointer">
                  <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 3 Days
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSnoozePreset(7)} className="text-xs gap-2 cursor-pointer">
                  <Clock className="h-3.5 w-3.5 text-blue-400" /> Snooze 1 Week
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleOpenCustomSnooze()} className="text-xs gap-2 cursor-pointer">
                  <CalendarDays className="h-3.5 w-3.5 text-[#3DDC97]" /> Choose Custom Date...
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Bulk Dismiss / Delete */}
            {tab === 'snoozed' ? (
              <Button
                size="sm"
                onClick={() => unSnoozeBackendMutation.mutate(selectedIds)}
                className="press bg-blue-500 hover:bg-blue-600 text-white rounded-full text-xs gap-1.5 h-8 px-3.5 font-bold"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Wake Up
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => dismissBackendMutation.mutate(selectedIds)}
                className="press bg-red-500 hover:bg-red-600 text-white rounded-full text-xs gap-1.5 h-8 px-3.5 font-bold"
              >
                <Trash2 className="h-3.5 w-3.5" /> Dismiss
              </Button>
            )}

            {/* Clear Selection */}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
              className="liquid-glass press rounded-full text-white/75 hover:text-white text-xs h-8 w-8 p-0 border-0"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Snooze Date Dialog */}
      <Dialog open={customSnoozeOpen} onOpenChange={setCustomSnoozeOpen}>
        <DialogContent className="liquid-glass-dropdown text-white !rounded-[26px] font-['Questrial',_sans-serif] max-w-[350px] sm:max-w-[390px]">
          <DialogHeader>
            <DialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base sm:text-lg text-white flex items-center gap-2.5">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <Moon className="h-4 w-4 text-blue-400" />
              </span>
              Snooze Until Date
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div>
              <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">
                Snooze Until Date (Backend Persisted)
              </label>
              <Input 
                type="date"
                value={customSnoozeDate} 
                onChange={(e) => setCustomSnoozeDate(e.target.value)} 
                className="bg-black/45 border-white/15 text-white rounded-full focus:border-[#3DDC97] text-xs h-10 px-4" 
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Notifications will remain hidden across all your devices until the chosen date.
            </p>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setCustomSnoozeOpen(false)} className="liquid-glass press rounded-full text-xs font-bold text-white/80 hover:text-white h-9 px-4 border-0">Cancel</Button>
            <Button 
              onClick={() => snoozeBackendMutation.mutate({ ids: targetSnoozeIds, untilDate: customSnoozeDate })} 
              className="press bg-blue-500 hover:bg-blue-600 text-white rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold h-9 px-4"
            >
              Confirm Snooze
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Custom Calendar Reminder Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="liquid-glass-dropdown text-white !rounded-[26px] font-['Questrial',_sans-serif] max-w-[350px] sm:max-w-[410px]">
          <DialogHeader>
            <DialogTitle className="font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-base sm:text-lg text-white flex items-center gap-2.5">
              <span className="liquid-glass h-8 w-8 rounded-xl inline-flex items-center justify-center shrink-0">
                <CalendarIcon className="h-4 w-4 text-[#3DDC97]" />
              </span>
              Add Reminder
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5 py-1">
            <div>
              <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Reminder Title</label>
              <Input 
                value={eventTitle} 
                onChange={(e) => setEventTitle(e.target.value)} 
                placeholder="e.g. Q3 Estimated Tax Filing / AWS Renewal" 
                className="bg-black/45 border-white/15 text-white rounded-full focus:border-[#3DDC97] text-xs h-10 px-4" 
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Category</label>
                <Select value={eventKind} onValueChange={(v: any) => setEventKind(v)}>
                  <SelectTrigger className="bg-black/45 border-white/15 text-white rounded-full text-xs h-10 px-3.5">
                    <SelectValue placeholder="Category..." />
                  </SelectTrigger>
                  <SelectContent className="liquid-glass-dropdown text-white !rounded-[24px] p-1.5">
                    <SelectItem value="tax">Tax Deadline</SelectItem>
                    <SelectItem value="subscription">Subscription / Bill</SelectItem>
                    <SelectItem value="custom">Custom Reminder</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Target Date</label>
                <Input 
                  type="date"
                  value={eventDate} 
                  onChange={(e) => setEventDate(e.target.value)} 
                  className="bg-black/45 border-white/15 text-white rounded-full focus:border-[#3DDC97] text-xs h-10 px-3.5" 
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Associated Amount (Optional)</label>
              <Input 
                type="number"
                value={eventAmount} 
                onChange={(e) => setEventAmount(e.target.value)} 
                placeholder="0.00" 
                className="bg-black/45 border-white/15 text-white rounded-full focus:border-[#3DDC97] text-xs h-10 px-4" 
              />
            </div>

            <div>
              <label className="text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold text-white/80 block mb-1.5">Notes / Description (Optional)</label>
              <Input 
                value={eventSubtitle} 
                onChange={(e) => setEventSubtitle(e.target.value)} 
                placeholder="e.g. IRS quarterly payment due" 
                className="bg-black/45 border-white/15 text-white rounded-full focus:border-[#3DDC97] text-xs h-10 px-4" 
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="ghost" onClick={() => setAddOpen(false)} className="liquid-glass press rounded-full text-xs font-bold text-white/80 hover:text-white h-9 px-4 border-0">Cancel</Button>
            <Button
              disabled={createReminderMutation.isPending || !eventTitle.trim()}
              onClick={() => createReminderMutation.mutate()}
              className="press bg-[#3DDC97] hover:bg-[#3DDC97]/90 text-black rounded-full text-xs font-['Samsung_Sharp_Sans',_sans-serif] font-bold h-9 px-4 gap-1.5"
            >
              {createReminderMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {createReminderMutation.isPending ? "Saving..." : "Save Reminder"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
