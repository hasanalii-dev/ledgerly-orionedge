import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { extractScheduledActivityDate } from "@/lib/calendar-activity";

/**
 * Shared unread/active notification counter matching NotificationsPage's active feed:
 * invoices (unpaid), loans (remaining > 0), goals (unmet milestones),
 * calendar/custom activity reminders, and non-dismissed pending planner invites.
 */
export function useUnreadNotificationCount(plannerId?: string, userEmail?: string | null) {
  const { data: activeRemindersCount = 0 } = useQuery({
    queryKey: ["urgent_calendar_reminders_count", plannerId],
    queryFn: async () => {
      if (!plannerId) return 0;

      const [
        { data: invoices },
        { data: loans },
        { data: goals },
        { data: activityEvents },
        { data: states },
      ] = await Promise.all([
        supabase.from("invoices").select("id, due_date, issue_date, status").eq("planner_id", plannerId),
        supabase.from("loans" as any).select("id, due_date, remaining_amount").eq("planner_id", plannerId),
        supabase.from("goals").select("id, deadline, saved_amount, target_amount").eq("planner_id", plannerId),
        supabase.from("activity_events").select("id, kind, ref_table").eq("planner_id", plannerId),
        supabase.from("activity_events").select("*").eq("planner_id", plannerId).eq("kind", "notification_state"),
      ]);

      const todayStr = format(new Date(), "yyyy-MM-dd");
      const hiddenSet = new Set<string>();

      (states ?? []).forEach((st: any) => {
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
          hiddenSet.add(refId);
        } else if (status === "snoozed" && meta.snooze_until && meta.snooze_until > todayStr) {
          hiddenSet.add(refId);
        }
      });

      let count = 0;

      (invoices ?? []).forEach((inv: any) => {
        if (inv.status !== "paid" && (inv.due_date || inv.issue_date) && !hiddenSet.has(`inv_${inv.id}`)) {
          count++;
        }
      });

      (loans ?? []).forEach((l: any) => {
        if (l.due_date && Number(l.remaining_amount || 0) > 0 && !hiddenSet.has(`loan_${l.id}`)) {
          count++;
        }
      });

      (goals ?? []).forEach((g: any) => {
        if (
          g.deadline &&
          Number(g.saved_amount || 0) < Number(g.target_amount || 0) &&
          !hiddenSet.has(`goal_${g.id}`)
        ) {
          count++;
        }
      });

      (activityEvents ?? []).forEach((a: any) => {
        const { isCalendarEvent } = extractScheduledActivityDate(a);
        if (isCalendarEvent && !hiddenSet.has(`act_${a.id}`)) {
          count++;
        }
      });

      return count;
    },
    enabled: !!plannerId,
  });

  const { data: invitesCount = 0 } = useQuery({
    queryKey: ["unread_invites_badge", userEmail],
    queryFn: async () => {
      if (!userEmail) return 0;
      const { data } = await (supabase as any)
        .from("planner_invites")
        .select("id")
        .ilike("invitee_email", userEmail.trim())
        .eq("status", "pending");
      return (data ?? []).length;
    },
    enabled: !!userEmail,
  });

  return activeRemindersCount + invitesCount;
}
