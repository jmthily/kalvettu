import type { HomeVisitThanksTemplate } from '../common/types';

export function buildVoteOfThanksMessage(input: {
  template: HomeVisitThanksTemplate;
  memorialName: string;
  visitorName: string;
  familySignOff: string;
  personalNote?: string;
}): { subject: string; text: string; html: string } {
  const greeting = input.visitorName.trim() || 'Friend';
  const signOff = input.familySignOff.trim() || `The family of ${input.memorialName}`;
  const memorial = input.memorialName.trim() || 'our loved one';

  const visitParagraph =
    `Your kind visit to our home during this difficult time meant more than words can say. ` +
    `Knowing you took the time to be with us brought comfort as we mourn ${memorial}.`;

  const foodParagraph =
    `The warm meal and thoughtful care you shared lifted a heavy burden from our shoulders. ` +
    `Your generosity around food has been a true blessing to our family in these days of grief.`;

  let body: string;
  switch (input.template) {
    case 'food':
      body = foodParagraph;
      break;
    case 'both':
      body = `${visitParagraph}\n\n${foodParagraph}`;
      break;
    case 'visit':
    default:
      body = visitParagraph;
      break;
  }

  const note = input.personalNote?.trim();
  const text =
    `Dear ${greeting},\n\n` +
    `${body}` +
    (note ? `\n\n${note}` : '') +
    `\n\nWith heartfelt thanks,\n${signOff}`;

  const htmlBody = body
    .split('\n\n')
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('');
  const html =
    `<p>Dear ${escapeHtml(greeting)},</p>` +
    htmlBody +
    (note ? `<p>${escapeHtml(note)}</p>` : '') +
    `<p>With heartfelt thanks,<br/>${escapeHtml(signOff)}</p>`;

  const subject = `With heartfelt thanks — ${memorial} family`;

  return { subject, text, html };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}