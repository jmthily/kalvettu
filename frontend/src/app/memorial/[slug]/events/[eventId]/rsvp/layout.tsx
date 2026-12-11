import type { Metadata } from "next";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3021/api";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; eventId: string }>;
}): Promise<Metadata> {
  const { slug, eventId } = await params;
  try {
    const mRes = await fetch(`${API_URL}/memorials/public/${encodeURIComponent(slug)}`, {
      next: { revalidate: 60 },
    });
    if (!mRes.ok) return {};
    const memorial = (await mRes.json()) as {
      memorialId: string;
      fullName: string;
      profilePhotoUrl?: string;
    };

    const eRes = await fetch(
      `${API_URL}/memorials/${encodeURIComponent(memorial.memorialId)}/events/public`,
      { next: { revalidate: 60 } }
    );
    const events = eRes.ok
      ? ((await eRes.json()) as {
          eventId: string;
          title: string;
          date: string;
          location?: string;
          photos?: { url: string }[];
        }[])
      : [];
    const ev = events.find((e) => e.eventId === eventId);
    if (!ev) return {};

    const title = `${ev.title} — In memory of ${memorial.fullName}`;
    const description = [ev.date, ev.location].filter(Boolean).join(" · ");
    const firstPhoto = ev.photos?.[0]?.url ?? memorial.profilePhotoUrl;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        ...(firstPhoto ? { images: [{ url: firstPhoto }] } : {}),
      },
    };
  } catch {
    return {};
  }
}

export default function EventRsvpLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
