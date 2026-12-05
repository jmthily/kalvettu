import type { EventRsvp, MemorialEvent } from "@/lib/types";

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function buildRsvpCsv(event: MemorialEvent): string {
  const header = [
    "email",
    "name",
    "phone",
    "status",
    "guestCount",
    "isImportant",
    "note",
    "respondedAt",
  ];
  const rows = (event.rsvps ?? []).map((r: EventRsvp) =>
    [
      r.email,
      r.name ?? "",
      r.phone ?? "",
      r.status,
      r.guestCount != null ? String(r.guestCount) : "",
      r.isImportant ? "yes" : "no",
      r.note ?? "",
      r.respondedAt,
    ]
      .map(csvEscape)
      .join(",")
  );
  return [header.join(","), ...rows].join("\n");
}

export function downloadRsvpCsv(event: MemorialEvent) {
  const csv = buildRsvpCsv(event);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${event.title.replace(/[^\w\-]+/g, "_").slice(0, 40) || "event"}_rsvps.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
