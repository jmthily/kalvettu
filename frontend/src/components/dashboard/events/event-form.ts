import type { EventType } from "@/lib/types";

export const EVENT_TEMPLATES: { type: EventType; title: string }[] = [
  { type: "day_31", title: "31st Day Remembrance" },
  { type: "death_anniversary", title: "Death Anniversary" },
  { type: "birthday_remembrance", title: "Birthday Remembrance" },
  { type: "custom", title: "Custom Memorial Event" },
];

export const emptyEventForm = {
  eventType: "day_31" as EventType,
  title: "31st Day Remembrance",
  date: "",
  startTime: "",
  endTime: "",
  location: "",
  description: "",
  reminderNote: "",
  guestEmails: "",
  importantGuestEmails: "",
  autoRemindersEnabled: true,
  venueSignInEnabled: false,
  venueLat: "",
  venueLng: "",
  venueRadiusMeters: "300",
  venueKnownToOptions: "",
};

export type EventFormData = typeof emptyEventForm;
export const MAX_EVENT_PHOTOS = 8;
