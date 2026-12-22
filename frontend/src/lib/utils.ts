/**
 * Date helpers for Kalvettu.
 *
 * Birth / passing / event "day" values must NOT shift by the viewer's timezone
 * (e.g. Australia seeing 26 Nov while Canada sees 25 Nov). Those are calendar
 * dates — we format the YYYY-MM-DD parts in UTC so every locale sees the same day.
 *
 * Timestamps (createdAt, etc.) keep normal absolute-time formatting, optionally
 * in the memorial's configured IANA timezone.
 */

const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

/** True for date-only strings or midnight ISO values from `<input type="date">`. */
export function isCalendarDateValue(raw: string): boolean {
  const s = raw.trim();
  if (!CALENDAR_DATE_RE.test(s)) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return true;
  // Midnight UTC / local midnight from date inputs → treat as calendar day
  return /T00:00:00(\.\d+)?(Z|[+-]00:00)?$/i.test(s) || !s.includes("T");
}

export function calendarDateParts(
  raw: string | null | undefined
): { year: number; month: number; day: number } | null {
  if (!raw) return null;
  const m = CALENDAR_DATE_RE.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/** Format a birth/passing/event calendar day the same in every timezone. */
export function formatCalendarDate(date: string | null | undefined): string {
  const parts = calendarDateParts(date);
  if (!parts) return "";
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return dt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function calendarYear(date: string | null | undefined): string {
  const parts = calendarDateParts(date);
  return parts ? String(parts.year) : "";
}

/** Normalize any date string to `YYYY-MM-DD` for `<input type="date">` and storage. */
export function toDateInputValue(date: string | null | undefined): string {
  const parts = calendarDateParts(date);
  if (!parts) return "";
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

/** Absolute timestamp (createdAt, etc.), optionally in a memorial timezone. */
export function formatDateTime(
  date: string | null | undefined,
  timeZone?: string | null
): string {
  if (!date) return "";
  const opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  };
  if (timeZone) opts.timeZone = timeZone;
  try {
    return new Date(date).toLocaleDateString("en-GB", opts);
  } catch {
    return new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
}

/**
 * Smart formatter: calendar dates stay stable worldwide; other values use
 * absolute time (optionally in `timeZone`).
 */
export function formatDate(
  date: string | null | undefined,
  timeZone?: string | null
): string {
  if (!date) return "";
  if (isCalendarDateValue(date)) return formatCalendarDate(date);
  return formatDateTime(date, timeZone);
}

export function formatLifeDates(
  birth: string | null | undefined,
  passing: string | null | undefined
): string {
  const birthStr = birth ? formatCalendarDate(birth) : "";
  const passStr = passing ? formatCalendarDate(passing) : "";
  if (birthStr && passStr) return `${birthStr} — ${passStr}`;
  if (birthStr) return `Born ${birthStr}`;
  if (passStr) return `Passed ${passStr}`;
  return "";
}

/** Common IANA zones for Tamil Marabu families (AU / CA / LK / UK / MY / NZ). */
export const MEMORIAL_TIMEZONE_OPTIONS: {
  value: string;
  label: string;
  group: string;
}[] = [
  { value: "Australia/Sydney", label: "Sydney (AEDT/AEST)", group: "Australia" },
  {
    value: "Australia/Melbourne",
    label: "Melbourne (AEDT/AEST)",
    group: "Australia",
  },
  { value: "Australia/Brisbane", label: "Brisbane (AEST)", group: "Australia" },
  { value: "Australia/Perth", label: "Perth (AWST)", group: "Australia" },
  { value: "Australia/Adelaide", label: "Adelaide (ACDT/ACST)", group: "Australia" },
  { value: "America/Toronto", label: "Toronto (EST/EDT)", group: "Canada" },
  { value: "America/Vancouver", label: "Vancouver (PST/PDT)", group: "Canada" },
  { value: "America/Edmonton", label: "Edmonton / Calgary (MST/MDT)", group: "Canada" },
  { value: "America/Halifax", label: "Halifax (AST/ADT)", group: "Canada" },
  { value: "Asia/Colombo", label: "Colombo (Sri Lanka)", group: "Asia" },
  { value: "Asia/Kuala_Lumpur", label: "Kuala Lumpur", group: "Asia" },
  { value: "Asia/Singapore", label: "Singapore", group: "Asia" },
  { value: "Europe/London", label: "London (GMT/BST)", group: "Europe" },
  { value: "Pacific/Auckland", label: "Auckland (NZ)", group: "Pacific" },
  { value: "UTC", label: "UTC", group: "Other" },
];

export function normalizeMemorialTimezone(
  raw: string | null | undefined
): string | null {
  if (!raw?.trim()) return null;
  const match = MEMORIAL_TIMEZONE_OPTIONS.find((o) => o.value === raw.trim());
  return match ? match.value : raw.trim();
}

function copyWithExecCommand(
  text: string,
  field?: HTMLInputElement | HTMLTextAreaElement | null
): boolean {
  const el = field ?? document.createElement("textarea");
  const created = el !== field;
  if (created) {
    const ta = el as HTMLTextAreaElement;
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
  }
  const wasReadOnly = el.readOnly;
  el.readOnly = false;
  el.value = text;
  el.focus();
  el.select();
  el.setSelectionRange(0, text.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    el.readOnly = wasReadOnly;
    if (created && el.parentNode) el.parentNode.removeChild(el);
  }
}

/** Copy text with Clipboard API, falling back to a selectable field / execCommand. */
export async function copyTextToClipboard(
  text: string,
  field?: HTMLInputElement | HTMLTextAreaElement | null
): Promise<boolean> {
  if (!text) return false;
  // Run the legacy copy first so the click gesture is still active.
  if (typeof document !== "undefined" && copyWithExecCommand(text, field)) {
    return true;
  }
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Secure-context, permission, or focus failures.
  }
  return false;
}
