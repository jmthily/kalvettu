import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
import {
  getRitualBySlug,
  RITUAL_OCCASIONS,
  TRADITION_LABELS,
} from "@/lib/rituals-content";

export function generateStaticParams() {
  return RITUAL_OCCASIONS.map((r) => ({ slug: r.slug }));
}

export default async function RitualDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ritual = getRitualBySlug(slug);
  if (!ritual) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
        <Link
          href="/tamilmarabu/rituals"
          className="text-sm text-maroon-700 underline"
        >
          ← All rituals
        </Link>

        <p className="mt-6 text-sm text-stone-500">{ritual.nameTa}</p>
        <h1 className="font-serif text-4xl text-maroon-800">{ritual.name}</h1>
        <p className="mt-4 text-lg text-stone-600">{ritual.summary}</p>
        <p className="mt-2 text-stone-500">{ritual.summaryTa}</p>

        <div className="mt-4 flex flex-wrap gap-2">
          {ritual.traditions.map((t) => (
            <span
              key={t}
              className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs text-stone-600"
            >
              {TRADITION_LABELS[t].en} · {TRADITION_LABELS[t].ta}
            </span>
          ))}
        </div>

        {ritual.traditionNotes && (
          <section className="mt-10 space-y-4">
            <h2 className="font-serif text-2xl text-maroon-800">
              By community
            </h2>
            {(["sri_lankan", "indian"] as const).map((key) => {
              const note = ritual.traditionNotes?.[key];
              if (!note) return null;
              return (
                <article
                  key={key}
                  className="rounded-xl border border-stone-200 bg-white p-5"
                >
                  <h3 className="font-medium text-maroon-800">{note.heading}</h3>
                  <p className="text-sm text-stone-500">{note.headingTa}</p>
                  <p className="mt-3 text-stone-700">{note.body}</p>
                  <p className="mt-2 text-sm text-stone-500">{note.bodyTa}</p>
                </article>
              );
            })}
          </section>
        )}

        <section className="mt-10">
          <h2 className="font-serif text-2xl text-maroon-800">Process</h2>
          <ol className="mt-4 space-y-4">
            {ritual.steps.map((step, i) => (
              <li
                key={step.title}
                className="rounded-xl border border-stone-200 bg-white p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-700">
                  Step {i + 1}
                </p>
                <h3 className="mt-1 font-medium text-maroon-800">{step.title}</h3>
                <p className="text-sm text-stone-500">{step.titleTa}</p>
                <p className="mt-2 text-stone-700">{step.detail}</p>
                <p className="mt-1 text-sm text-stone-500">{step.detailTa}</p>
              </li>
            ))}
          </ol>
        </section>

        <p className="mt-10 text-sm text-stone-500">
          These pages are living guides — not a substitute for your family priest
          or elders. Variations by village and diaspora are welcome as we expand
          the library.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
