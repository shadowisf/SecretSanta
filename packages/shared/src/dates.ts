/**
 * Dates as people say them: "Today", "Yesterday" and "Tomorrow" for the days around now, the full
 * date otherwise. Days are compared on the viewer's own calendar.
 */

const RELATIVE: Record<number, string> = { [-1]: "Yesterday", 0: "Today", 1: "Tomorrow" };

/** Short month names with a period, the usual way ("Dec. 20"); short months stay whole. */
const MONTHS = [
  "Jan.",
  "Feb.",
  "March",
  "April",
  "May",
  "June",
  "July",
  "Aug.",
  "Sept.",
  "Oct.",
  "Nov.",
  "Dec.",
];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "2026-12-20" as a local date (at noon, so it never slips a day). */
function fromIsoDay(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

/** Calendar days from today to `date`: -1 yesterday, 0 today, 1 tomorrow. */
function daysFromToday(date: Date) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((day.getTime() - today.getTime()) / 86_400_000);
}

function relative(date: Date) {
  return Number.isNaN(date.getTime()) ? undefined : RELATIVE[daysFromToday(date)];
}

/** A planned day ("2026-12-20"): "Today", "Tomorrow", or "Sunday, Dec. 20". */
export function formatDate(isoDate: string) {
  const date = fromIsoDay(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return (
    relative(date) ?? `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`
  );
}

/** A moment something happened: "Today", "Yesterday", or "Dec. 4, 2026". */
export function formatTimestamp(ms: number) {
  const date = new Date(ms);
  return relative(date) ?? `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/**
 * The same, worded to sit inside a sentence: "today", "yesterday", "tomorrow", or "on Sunday,
 * Dec. 20". Pass an ISO day or a timestamp.
 */
export function onDay(when: string | number) {
  const text = typeof when === "string" ? formatDate(when) : formatTimestamp(when);
  return Object.values(RELATIVE).includes(text) ? text.toLowerCase() : `on ${text}`;
}

/** The day (lowercase if relative) for after a word like "drawing day is …". */
export function dayInSentence(isoDate: string) {
  const text = formatDate(isoDate);
  return Object.values(RELATIVE).includes(text) ? text.toLowerCase() : text;
}

/** Whether a planned day ("2026-12-20") is already over. */
export function isPastDay(isoDate: string) {
  const date = fromIsoDay(isoDate);
  return !Number.isNaN(date.getTime()) && daysFromToday(date) < 0;
}

/** Whether a planned day is today. */
export function isToday(isoDate: string) {
  const date = fromIsoDay(isoDate);
  return !Number.isNaN(date.getTime()) && daysFromToday(date) === 0;
}
