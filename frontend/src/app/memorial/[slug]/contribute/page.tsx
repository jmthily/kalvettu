"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { RichTextEditor } from "@/components/RichTextEditor";
import { LocationInput } from "@/components/LocationInput";
import { SiteHeader, SiteFooter } from "@/components/home/HomeChrome";
import { countTributeImages, MAX_TRIBUTE_IMAGES, stripHtml } from "@/lib/tribute-html";
import type { Memorial } from "@/lib/types";

export default function ContributePage() {
  const { slug } = useParams<{ slug: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.memorials.getPublic(slug).then(setMemorial).catch(() => setMemorial(null));
  }, [slug]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!memorial) return;

    if (stripHtml(message).length === 0) {
      setError("Please write your memory before submitting.");
      return;
    }
    if (countTributeImages(message) > MAX_TRIBUTE_IMAGES) {
      setError(`Please use at most ${MAX_TRIBUTE_IMAGES} images in your memory.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    try {
      await api.tributes.create(memorial.memorialId, {
        name: String(fd.get("name")),
        relationship: String(fd.get("relationship") || ""),
        location: location.trim() || undefined,
        message,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit tribute");
    } finally {
      setSubmitting(false);
    }
  }

  if (!memorial) {
    return (
      <div className="flex min-h-screen flex-col bg-cream-50">
        <SiteHeader />
        <p className="flex flex-1 items-center justify-center p-12 text-center text-stone-500">
          Loading…
        </p>
        <SiteFooter />
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex min-h-screen flex-col bg-cream-50">
        <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
        <div className="flex flex-1 items-center justify-center px-4">
          <div className="max-w-md text-center">
            <h1 className="font-serif text-2xl text-maroon-800">Thank you</h1>
            <p className="mt-4 text-stone-600">
              Your memory will appear on the tribute wall after family approval.
            </p>
            <Link
              href={`/memorial/${slug}`}
              className="mt-6 inline-block text-maroon-700 underline"
            >
              Back to {memorial.fullName}
            </Link>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream-50">
      <SiteHeader memorialSlug={slug} memorialName={memorial.fullName} />
      <div className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-2xl">
          <nav className="text-sm text-stone-500" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-maroon-700">
              Home
            </Link>
            <span className="mx-2">/</span>
            <Link href={`/memorial/${slug}`} className="hover:text-maroon-700">
              {memorial.fullName}
            </Link>
            <span className="mx-2">/</span>
            <span className="text-stone-700">Share a memory</span>
          </nav>
          <h1 className="mt-4 font-serif text-2xl text-maroon-800">
            Share a memory of {memorial.fullName}
          </h1>
          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <FormInput
              label="Tribute from (your name)"
              name="name"
              required
              placeholder="Who is this memory from?"
            />
            <FormInput
              label="Your relationship to them"
              name="relationship"
              placeholder="e.g. niece, childhood friend"
            />
            <LocationInput value={location} onChange={setLocation} />
            <RichTextEditor
              memorialId={memorial.memorialId}
              onChange={setMessage}
              required
            />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-maroon-700 py-2.5 font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {submitting ? "Submitting…" : "Submit"}
            </button>
          </form>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
