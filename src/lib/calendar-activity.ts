import { format } from "date-fns";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Encodes a scheduled YYYY-MM-DD calendar date in `activity_events.ref_table`
 * (guaranteed TEXT column present in the live database schema).
 */
export function formatCalendarRefTable(dateStr: string): string {
  return `cal:${dateStr}`;
}

/**
 * Extracts whether an `activity_events` row belongs on the calendar/notifications
 * feed and returns its scheduled YYYY-MM-DD date if explicitly stored.
 */
export function extractScheduledActivityDate(row: any): {
  scheduledDate: string | null;
  isCalendarEvent: boolean;
} {
  if (!row || row.kind === "notification_state") {
    return { scheduledDate: null, isCalendarEvent: false };
  }

  const refTable = typeof row.ref_table === "string" ? row.ref_table.trim() : "";
  let scheduledDate: string | null = null;

  if (refTable.startsWith("cal:")) {
    const candidate = refTable.slice(4).trim();
    if (ISO_DATE_RE.test(candidate)) scheduledDate = candidate;
  } else if (ISO_DATE_RE.test(refTable)) {
    scheduledDate = refTable;
  }

  const isCalendarEvent =
    row.kind === "tax" ||
    row.kind === "subscription" ||
    row.kind === "custom" ||
    row.kind === "reminder" ||
    refTable.startsWith("cal:") ||
    Boolean(scheduledDate);

  return { scheduledDate, isCalendarEvent };
}

/**
 * Resolves the effective YYYY-MM-DD local date for a calendar activity event,
 * preferring the explicit scheduled date and falling back to local `created_at`.
 */
export function resolveActivityEventDate(row: any): string {
  const { scheduledDate } = extractScheduledActivityDate(row);
  if (scheduledDate) return scheduledDate;

  if (row?.created_at) {
    const parsed = new Date(row.created_at);
    if (!Number.isNaN(parsed.getTime())) {
      return format(parsed, "yyyy-MM-dd");
    }
  }
  return format(new Date(), "yyyy-MM-dd");
}
