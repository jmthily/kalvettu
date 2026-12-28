"use client";

import { formatDate } from "@/lib/utils";
import type { MemorialEvent } from "@/lib/types";
import type { Dispatch, SetStateAction } from "react";

export type EventQrModalProps = {
  qrEvent: MemorialEvent;
  venueCheckInUrl: (ev: MemorialEvent) => string;
  setMessage: Dispatch<SetStateAction<string | null>>;
  setQrEvent: Dispatch<SetStateAction<MemorialEvent | null>>;
};

export function EventQrModal({
  qrEvent,
  venueCheckInUrl,
  setMessage,
  setQrEvent,
}: EventQrModalProps) {

  return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setQrEvent(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif text-xl text-maroon-900">
              {qrEvent.title} — Venue Sign-In QR
            </h3>
            <p className="mt-1 text-xs text-stone-600">
              {formatDate(qrEvent.date)}
              {qrEvent.location ? ` · ${qrEvent.location}` : ""}
            </p>
            <div className="my-4 flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(venueCheckInUrl(qrEvent))}`}
                alt="Venue Sign-In QR Code"
                className="h-64 w-64 rounded-lg border border-stone-200 p-2"
              />
            </div>
            <p className="text-xs text-stone-500">
              {qrEvent.venueLat != null && qrEvent.venueLng != null
                ? `Venue geofence active: works within ${qrEvent.venueRadiusMeters ?? 300}m of venue GPS coordinates.`
                : "Tip: Edit this event and add venue GPS coordinates to restrict sign-in strictly to the venue."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(venueCheckInUrl(qrEvent));
                  setMessage("Venue sign-in link copied.");
                }}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
              >
                Copy link
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-maroon-800"
              >
                Print QR Poster
              </button>
              <button
                type="button"
                onClick={() => setQrEvent(null)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
  );
}
