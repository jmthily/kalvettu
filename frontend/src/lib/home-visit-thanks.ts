import type { HomeVisitThanksTemplate } from "@/lib/types";

export const HOME_VISIT_THANKS_LABELS: Record<HomeVisitThanksTemplate, string> = {
  visit: "Thank you for your visit",
  food: "Thank you for food & care",
  both: "Visit and food together",
};

export function buildVoteOfThanksMessage(input: {
  template: HomeVisitThanksTemplate;
  memorialName: string;
  visitorName: string;
  familySignOff: string;
  personalNote?: string;
}): { subject: string; text: string } {
  const greeting = input.visitorName.trim() || "Friend";
  const signOff = input.familySignOff.trim() || `The family of ${input.memorialName}`;
  const memorial = input.memorialName.trim() || "our loved one";

  const visitParagraph =
    "Your kind visit to our home during this difficult time meant more than words can say. " +
    `Knowing you took the time to be with us brought comfort as we mourn ${memorial}.`;

  const foodParagraph =
    "The warm meal and thoughtful care you shared lifted a heavy burden from our shoulders. " +
    "Your generosity around food has been a true blessing to our family in these days of grief.";

  let body: string;
  switch (input.template) {
    case "food":
      body = foodParagraph;
      break;
    case "both":
      body = `${visitParagraph}\n\n${foodParagraph}`;
      break;
    default:
      body = visitParagraph;
      break;
  }

  const note = input.personalNote?.trim();
  const text =
    `Dear ${greeting},\n\n` +
    body +
    (note ? `\n\n${note}` : "") +
    `\n\nWith heartfelt thanks,\n${signOff}`;

  const subject = `With heartfelt thanks — ${memorial} family`;
  return { subject, text };
}