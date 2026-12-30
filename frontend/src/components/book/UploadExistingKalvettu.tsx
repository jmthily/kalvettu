"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { uploadBookPdf } from "@/lib/upload-book-pdf";
import { generateKalvettuPdfFromBook } from "@/lib/generate-kalvettu-pdf";
import type { StaticBookStatus } from "@/lib/types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadExistingKalvettu({
  memorialId,
  slug,
}: {
  memorialId: string;
  slug: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<StaticBookStatus | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [createLabel, setCreateLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [localFile, setLocalFile] = useState<{
    name: string;
    size: number;
  } | null>(null);

  const refresh = useCallback(async () => {
    const next = await api.books.current(memorialId);
    setStatus(next);
    return next;
  }, [memorialId]);

  useEffect(() => {
    refresh().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not load book status");
    });
  }, [refresh]);

  useEffect(() => {
    if (status?.processingStatus !== "PROCESSING") return;
    const timer = window.setInterval(() => {
      refresh().catch(() => undefined);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [refresh, status?.processingStatus]);

  const limits = status?.limits;
  const maxPdfBytes = limits?.maxPdfBytes;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    const contentType = (file.type || "").split(";")[0].trim().toLowerCase();
    const isPdf =
      contentType === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("Upload a PDF file.");
      return;
    }
    if (maxPdfBytes && file.size > maxPdfBytes) {
      setError(
        `This PDF is larger than the ${formatBytes(maxPdfBytes)} limit.`
      );
      return;
    }
    setLocalFile({ name: file.name, size: file.size });
    setBusy(true);
    setUploadPercent(0);
    try {
      const next = await uploadBookPdf(memorialId, file, setUploadPercent);
      setStatus(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      await refresh().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function createFromKalvettu() {
    setError(null);
    setBusy(true);
    setUploadPercent(null);
    try {
      const file = await generateKalvettuPdfFromBook(slug, (label, percent) => {
        setCreateLabel(label);
        setUploadPercent(percent);
      });
      if (maxPdfBytes && file.size > maxPdfBytes) {
        throw new Error(
          `The Kalvettu PDF is larger than the ${formatBytes(maxPdfBytes)} limit.`
        );
      }
      setLocalFile({ name: file.name, size: file.size });
      setCreateLabel("Uploading Kalvettu PDF…");
      const next = await uploadBookPdf(memorialId, file, setUploadPercent);
      setStatus(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the PDF");
      await refresh().catch(() => undefined);
    } finally {
      setBusy(false);
      setCreateLabel(null);
    }
  }

  async function retry() {
    setError(null);
    setBusy(true);
    try {
      const next = await api.books.retry(memorialId);
      setStatus(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retry failed");
    } finally {
      setBusy(false);
    }
  }

  const processing = status?.processingStatus === "PROCESSING";
  const ready = status?.processingStatus === "READY";
  const failed = status?.processingStatus === "FAILED";
  const conversionPercent =
    status?.pageCount && status.processedPages != null
      ? Math.round((status.processedPages / status.pageCount) * 100)
      : processing
        ? 5
        : 0;

  return (
    <section className="mb-6 rounded-2xl border border-maroon-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3">
        <h3 className="font-serif text-lg text-maroon-800">
          Kalvettu PDF
        </h3>
        <p className="mt-1 text-sm text-stone-600">
          Included in the Kalvettu USD 99 package. Create a PDF from this
          Kalvettu, or upload a finished Kalvettu PDF. The original file is kept
          for print and download, and each page is converted into a static book
          image.
        </p>
      </div>

      <div className="mb-4">
        <button
          type="button"
          disabled={busy || processing}
          onClick={() => void createFromKalvettu()}
          className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          Create PDF from this Kalvettu
        </button>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          void handleFile(event.dataTransfer.files[0]);
        }}
        className={`rounded-xl border-2 border-dashed px-4 py-6 text-center ${
          dragOver
            ? "border-maroon-500 bg-maroon-50"
            : "border-stone-300 bg-stone-50"
        }`}
      >
        <p className="text-sm text-stone-700">
          Drag and drop a PDF here, or choose a file.
        </p>
        {maxPdfBytes && limits && (
          <p className="mt-1 text-xs text-stone-500">
            Maximum {formatBytes(maxPdfBytes)}, up to {limits.maxPages} pages.
          </p>
        )}
        <button
          type="button"
          disabled={busy || processing}
          onClick={() => inputRef.current?.click()}
          className="mt-3 rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          Choose PDF
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          disabled={busy || processing}
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>

      {(localFile || status?.fileName) && (
        <dl className="mt-4 grid gap-2 text-sm text-stone-700 sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">
              File name
            </dt>
            <dd className="break-all">{localFile?.name ?? status?.fileName}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">
              File size
            </dt>
            <dd>{formatBytes(localFile?.size ?? status?.fileSize ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">
              Page count
            </dt>
            <dd>{status?.pageCount ?? (processing ? "Reading PDF…" : "—")}</dd>
          </div>
        </dl>
      )}

      {uploadPercent != null && busy && (
        <Progress
          label={createLabel ?? "Upload progress"}
          percent={uploadPercent}
        />
      )}
      {processing && (
        <Progress
          label={`Conversion progress${
            status?.pageCount
              ? ` · ${status.processedPages ?? 0} of ${status.pageCount} pages`
              : ""
          }`}
          percent={conversionPercent}
        />
      )}

      {status?.processingStatus && (
        <p className="mt-3 text-sm text-stone-600">
          Processing: {status.processingStatus}
          {status.publicationState
            ? ` · Publication: ${status.publicationState}`
            : ""}
        </p>
      )}

      {(error || status?.error) && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error || status?.error}
        </p>
      )}

      {failed && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void retry()}
          className="mt-3 rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
        >
          Retry failed processing
        </button>
      )}

      {ready && status.originalPdfUrl && (
        <p className="mt-3">
          <a
            href={status.originalPdfUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-maroon-800 underline"
          >
            Download Kalvettu PDF
          </a>
        </p>
      )}

      {ready && status.pages.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-sm font-medium text-maroon-800">
            Converted pages
          </h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {status.pages.map((page) => (
              <a
                key={page.pageNumber}
                href={page.url}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-lg border border-stone-200 bg-stone-50"
              >
                {/* Signed S3 URLs are short-lived preview links. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={page.thumbnailUrl}
                  alt={`Kalvettu page ${page.pageNumber}`}
                  className="h-36 w-full object-contain"
                />
                <p className="px-2 py-1 text-center text-xs text-stone-600">
                  Page {page.pageNumber}
                </p>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function Progress({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="mt-3">
      <div className="mb-1 flex justify-between text-xs text-stone-600">
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-200">
        <div
          className="h-full bg-maroon-700 transition-all"
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      </div>
    </div>
  );
}
