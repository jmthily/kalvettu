"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { formatDate } from "@/lib/utils";
import type { Memorial, MemorialEvent } from "@/lib/types";
import { SearchableSelect } from "@/components/SearchableSelect";

function VenueCheckInContent() {
  const { slug, eventId } = useParams<{ slug: string; eventId: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [events, setEvents] = useState<MemorialEvent[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [knownToSelect, setKnownToSelect] = useState("");
  const [knownToCustom, setKnownToCustom] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState<"idle" | "checking" | "ready" | "error">("idle");
  const [locError, setLocError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  useEffect(() => {
    api.memorials
      .getPublic(slug)
      .then(async (m) => {
        setMemorial(m);
        const ev = await api.events.listPublic(m.memorialId);
        setEvents(ev);
      })
      .catch(() => setLoadError("Memorial or event not found"));
  }, [slug]);

  const event = useMemo(
    () => events.find((e) => e.eventId === eventId) ?? null,
    [events, eventId]
  );

  const knownToOptions = useMemo(
    () => event?.venueKnownToOptions ?? [],
    [event]
  );

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocStatus("error");
      setLocError("Your browser does not support location verification.");
      return;
    }
    setLocStatus("checking");
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocStatus("ready");
      },
      (err) => {
        setLocStatus("error");
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Please allow location access to verify you are at the venue."
            : "Could not determine your location. Please try again while at the venue."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    if (event?.venueSignInEnabled && event.hasVenueLocation && locStatus === "idle") {
      requestLocation();
    }
  }, [event, locStatus, requestLocation]);

  const resolvedKnownTo =
    knownToOptions.length > 0
      ? knownToSelect === "__other__"
        ? knownToCustom.trim()
        : knownToSelect.trim()
      : knownToCustom.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!memorial || !event) return;
    if (!token) {
      setError("Missing venue QR code token. Please scan the QR code at the venue.");
      return;
    }
    if (!resolvedKnownTo) {
      setError("Please select or enter who is known to you.");
      return;
    }
    if (event.hasVenueLocation && !coords) {
      setError("Please verify your venue location first.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await api.events.venueSignIn(memorial.memorialId, event.eventId, {
        token,
        name: name.trim(),
        knownTo: resolvedKnownTo,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        lat: coords?.lat,
        lng: coords?.lng,
      });
      setSubmittedName(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete venue sign-in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl p-4 sm:p-6 lg:p-8">
      <Link href={`/memorial/${slug}`} className="text-sm text-maroon-700 underline">
        ← Back to memorial
      </Link>
      <div className="mt-4">
        <SectionTitle
          title={event ? `Venue Sign-In — ${event.title}` : "Venue Sign-In"}
          subtitle={
            event
              ? `${formatDate(event.date)}${event.location ? ` · ${event.location}` : ""}`
              : ""
          }
        />
      </div>

      {loadError && <p className="mt-4 text-sm text-red-600">{loadError}</p>}

      {!event && !loadError ? (
        <p className="mt-6 text-stone-500">Loading event…</p>
      ) : event && memorial ? (
        !event.venueSignInEnabled ? (
          <div className="mt-6 rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-600 shadow-sm">
            Venue sign-in is not currently enabled for this event.
          </div>
        ) : !token ? (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            Please scan the official QR code displayed at the venue to sign in.
          </div>
        ) : submittedName ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center shadow-sm">
            <h2 className="font-serif text-xl text-emerald-900">
              Thank you, {submittedName}
            </h2>
            <p className="mt-2 text-sm text-emerald-800">
              Your attendance has been recorded. The family of{" "}
              <span className="font-medium">{memorial.fullName}</span> deeply
              appreciates your presence and will keep you informed of future
              rituals and remembrances.
            </p>
            <Link
              href={`/memorial/${slug}`}
              className="mt-5 inline-block rounded-lg bg-maroon-700 px-5 py-2 text-sm text-white hover:bg-maroon-800"
            >
              Visit memorial page
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
          >
            <p className="text-sm text-stone-600">
              Thank you for attending in memory of{" "}
              <span className="font-medium text-maroon-900">
                {memorial.fullName}
              </span>
              . Please sign in below so the family can share future ritual
              invitations with you.
            </p>

            {event.hasVenueLocation && (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  locStatus === "ready"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : locStatus === "error"
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-stone-200 bg-cream-50 text-stone-700"
                }`}
              >
                {locStatus === "ready" ? (
                  <span>Venue location verified. You can sign in below.</span>
                ) : locStatus === "checking" ? (
                  <span>Checking your venue location…</span>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {locError ??
                        "Location verification is required to confirm you are at the venue."}
                    </span>
                    <button
                      type="button"
                      onClick={requestLocation}
                      className="rounded border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100"
                    >
                      Verify location
                    </button>
                  </div>
                )}
              </div>
            )}

            <label className="block text-sm text-stone-700">
              Your Name <span className="text-red-600">*</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              />
            </label>

            {knownToOptions.length > 0 ? (
              <div className="space-y-2">
                <div className="block text-sm text-stone-700">
                  <label htmlFor="known-to-person" className="block">
                    Who is known to you? <span className="text-red-600">*</span>
                  </label>
                  <div className="mt-1">
                    <SearchableSelect
                      id="known-to-person"
                      required
                      value={knownToSelect}
                      onChange={setKnownToSelect}
                      searchPlaceholder="Search family members…"
                      emptyOption={{
                        value: "",
                        label: "Select a family member / contact…",
                      }}
                      alwaysOptions={[
                        { value: "__other__", label: "Other (add name)" },
                      ]}
                      selectClassName="w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
                      options={knownToOptions.map((person) => ({
                        value: person,
                        label: person,
                      }))}
                    />
                  </div>
                </div>
                {knownToSelect === "__other__" && (
                  <input
                    required
                    value={knownToCustom}
                    onChange={(e) => setKnownToCustom(e.target.value)}
                    placeholder="Enter the person's name"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                )}
              </div>
            ) : (
              <label className="block text-sm text-stone-700">
                Who is known to you? <span className="text-red-600">*</span>
                <input
                  required
                  value={knownToCustom}
                  onChange={(e) => setKnownToCustom(e.target.value)}
                  placeholder="Name of family member or contact"
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </label>
            )}

            <label className="block text-sm text-stone-700">
              Email <span className="text-xs text-stone-400">(optional)</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              />
            </label>

            <label className="block text-sm text-stone-700">
              Address <span className="text-xs text-stone-400">(optional)</span>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, suburb, postcode (for future ritual invitations)"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              />
            </label>

            <label className="block text-sm text-stone-700">
              Phone <span className="text-xs text-stone-400">(optional)</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile number"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2"
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={busy || (Boolean(event.hasVenueLocation) && locStatus !== "ready")}
              className="w-full rounded-lg bg-maroon-700 py-2.5 text-sm font-medium text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {busy ? "Signing in…" : "Complete Venue Sign-In"}
            </button>
          </form>
        )
      ) : null}
    </div>
  );
}

export default function VenueCheckInPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-xl p-6 text-stone-500">Loading…</div>}>
      <VenueCheckInContent />
    </Suspense>
  );
}
