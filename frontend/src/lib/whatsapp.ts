export function buildEventWhatsAppShare(opts: {
  memorialName: string;
  title: string;
  date: string;
  location?: string;
  rsvpUrl: string;
}): string {
  const lines = [
    `You are invited to ${opts.title}`,
    `In memory of ${opts.memorialName}`,
    `Date: ${opts.date}`,
  ];
  if (opts.location) lines.push(`Location: ${opts.location}`);
  lines.push(`RSVP: ${opts.rsvpUrl}`);
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
