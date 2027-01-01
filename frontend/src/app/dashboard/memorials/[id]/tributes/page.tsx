"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { SectionTitle } from "@/components/SectionTitle";
import { TributeForm } from "@/components/TributeEditForm";
import { formatDate } from "@/lib/utils";
import { AdminEnglishTranslationField } from "@/components/AdminEnglishTranslationField";
import { TributeContent } from "@/components/TributeContent";
import { biographyPlainText } from "@/lib/tribute-html";
import { TributeViewScale } from "@/components/TributeViewScale";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { mergeTributeHtml, splitTributeAv } from "@/lib/tribute-html";
import { getPlan, memorialHasFeature } from "@/lib/plans";
import type { Memorial, Tribute } from "@/lib/types";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { tributeBodyScope } from "@/lib/translation-scope";

function sortTributes(tributes: Tribute[]): Tribute[] {
  return [...tributes].sort((a, b) => {
    const ao = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export default function MemorialTributesPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [tributes, setTributes] = useState<Tribute[]>([]);
  const [orderedApproved, setOrderedApproved] = useState<Tribute[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFocusVoice, setEditFocusVoice] = useState(false);
  const [editFocusMode, setEditFocusMode] = useState<"audio" | "video">("audio");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createFocusVoice, setCreateFocusVoice] = useState(false);
  const [createFocusMode, setCreateFocusMode] = useState<"audio" | "video">("audio");
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderDirty, setOrderDirty] = useState(false);
  const [entitlementFeatures, setEntitlementFeatures] = useState<string[]>([]);
  const allowTributeMedia = memorial
    ? memorialHasFeature(memorial, "tributeMediaFull", entitlementFeatures)
    : false;
  const allowTributeImages = memorial
    ? (memorial.tributeImageLimit ?? getPlan(memorial.plan).maxTributeImages) >
        0 || entitlementFeatures.includes("photoGallery")
    : false;
  const load = useCallback(() => {
    Promise.all([
      api.memorials.get(id),
      api.tributes.list(id),
      api.billing.entitlements(id).catch(() => null),
    ])
      .then(([m, t, ent]) => {
        setMemorial(m);
        setEntitlementFeatures(
          Array.isArray(ent?.features)
            ? (ent.features as string[])
            : Array.isArray(m.features)
              ? m.features
              : []
        );
        setTributes(t);
        setOrderedApproved(sortTributes(t.filter((x) => x.approved)));
        setOrderDirty(false);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load tributes")
      );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleApprove(tributeId: string) {
    setBusyId(tributeId);
    setError(null);
    try {
      await api.tributes.approve(id, tributeId);
      setEditingId(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not approve tribute");
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(tributeId: string) {
    if (!window.confirm("Delete this tribute permanently?")) return;
    setBusyId(tributeId);
    setError(null);
    try {
      await api.tributes.reject(id, tributeId);
      setEditingId(null);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete tribute");
    } finally {
      setBusyId(null);
    }
  }

  /** Admin-only: remove one voice/video clip from a saved tribute. */
  async function handleDeleteMedia(tribute: Tribute, avIndex: number) {
    if (
      !window.confirm(
        "Delete this voice/video from the tribute? The rest of the tribute stays."
      )
    ) {
      return;
    }
    setBusyId(tribute.tributeId);
    setError(null);
    try {
      const { textHtml, avHtml } = splitTributeAv(tribute.message);
      const nextAv = avHtml.filter((_, i) => i !== avIndex);
      const message = mergeTributeHtml(textHtml, nextAv);
      await api.tributes.update(id, tribute.tributeId, {
        name: tribute.name ?? undefined,
        relationship: tribute.relationship ?? undefined,
        location: tribute.location ?? undefined,
        message,
      });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete recording");
    } finally {
      setBusyId(null);
    }
  }

  function moveApproved(index: number, direction: -1 | 1) {
    const next = [...orderedApproved];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrderedApproved(next);
    setOrderDirty(true);
  }

  async function saveOrder() {
    if (orderedApproved.length === 0) return;
    setSavingOrder(true);
    setError(null);
    try {
      const updated = await api.tributes.reorder(
        id,
        orderedApproved.map((t) => t.tributeId)
      );
      setTributes(updated);
      setOrderedApproved(sortTributes(updated.filter((x) => x.approved)));
      setOrderDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save order");
    } finally {
      setSavingOrder(false);
    }
  }

  function handleEditSaved() {
    setEditingId(null);
    setEditFocusVoice(false);
    setEditFocusMode("audio");
    setShowCreateForm(false);
    setCreateFocusVoice(false);
    setCreateFocusMode("audio");
    load();
  }

  function openCreate(focusVoice = false, mode: "audio" | "video" = "audio") {
    setEditingId(null);
    setEditFocusVoice(false);
    setCreateFocusVoice(focusVoice);
    setCreateFocusMode(mode);
    setShowCreateForm(true);
  }

  function openEdit(
    tributeId: string,
    focusVoice = false,
    mode: "audio" | "video" = "audio"
  ) {
    setShowCreateForm(false);
    setCreateFocusVoice(false);
    setEditFocusVoice(focusVoice);
    setEditFocusMode(mode);
    setEditingId(tributeId);
  }

  function renderFromWhom(t: Tribute) {
    return (
      <>
        <p className="font-bold text-maroon-800">
          Tribute from {t.name || "Anonymous"}
        </p>
        {t.relationship && (
          <p className="text-sm text-stone-500">{t.relationship}</p>
        )}
        {t.location && (
          <p className="text-sm text-stone-500">📍 {t.location}</p>
        )}
      </>
    );
  }

  function renderActions(t: Tribute, extra?: React.ReactNode) {
    const isEditing = editingId === t.tributeId;
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        {extra}
        {!isEditing && (
          <>
            <button
              type="button"
              disabled={busyId === t.tributeId}
              onClick={() => openEdit(t.tributeId, false)}
              className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-white disabled:opacity-50"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busyId === t.tributeId}
              onClick={() => openEdit(t.tributeId, true, "audio")}
              className="rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-100 disabled:opacity-50"
            >
              🎙 Add voice
            </button>
            <button
              type="button"
              disabled={busyId === t.tributeId}
              onClick={() => openEdit(t.tributeId, true, "video")}
              className="rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-100 disabled:opacity-50"
            >
              🎬 Add video
            </button>
            <button
              type="button"
              disabled={busyId === t.tributeId}
              onClick={() => handleReject(t.tributeId)}
              className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Delete tribute
            </button>
          </>
        )}
      </div>
    );
  }

  const pending = sortTributes(tributes.filter((t) => !t.approved));

  return (
    <DashboardShell>
      <div className="mb-6">
        <Link
          href="/dashboard/memorials"
          className="text-sm text-maroon-700 underline"
        >
          ← Back to memorials
        </Link>
      </div>

      <MemorialAdminTabs memorialId={id} active="tributes" />

      <SectionTitle
        title={memorial ? `Tributes — ${memorial.fullName}` : "Tributes"}
        subtitle="Add, edit, approve, and arrange tributes — including ones submitted by others"
      />

      {!showCreateForm && !editingId && (
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openCreate(false)}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800"
          >
            + Add tribute
          </button>
          {allowTributeMedia && (
          <button
            type="button"
            onClick={() => openCreate(true)}
            className="rounded-lg border border-maroon-300 bg-maroon-50 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-100"
          >
            🎙 Voice a new tribute
          </button>
          )}
        </div>
      )}

      {showCreateForm && (
        <div className="mt-6 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <h3 className="font-serif text-lg text-maroon-800">
            {createFocusVoice ? "Voice a new tribute" : "New tribute"}
          </h3>
          <p className="mt-1 text-sm text-stone-500">
            Admin-added tributes are published immediately on the memorial page.
          </p>
          <TributeForm
            memorialId={id}
            focusVoice={createFocusVoice && allowTributeMedia}
            focusMode={createFocusMode}
            allowImages={allowTributeImages}
            allowAv={allowTributeMedia}
            onSaved={handleEditSaved}
            onCancel={() => {
              setShowCreateForm(false);
              setCreateFocusVoice(false);
            }}
          />
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {!memorial && !error ? (
        <p className="mt-8 text-stone-500">Loading…</p>
      ) : (
        <div className="mt-8 space-y-10">
          <section>
            <h3 className="font-serif text-lg text-maroon-800">
              Pending approval ({pending.length})
            </h3>
            {pending.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">
                No tributes waiting for review.
              </p>
            ) : (
              <ul className="mt-4 space-y-4">
                {pending.map((t) => (
                  <li
                    key={t.tributeId}
                    className="rounded-xl border border-gold-200 bg-gold-50/50 p-5"
                  >
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                      <div>{renderFromWhom(t)}</div>
                      <time className="text-xs text-stone-400">
                        {formatDate(t.createdAt)}
                      </time>
                    </div>
                    {editingId === t.tributeId ? (
                      <TributeForm
                        memorialId={id}
                        tribute={t}
                        focusVoice={editFocusVoice}
                        focusMode={editFocusMode}
                        allowImages={allowTributeImages}
                        allowAv={allowTributeMedia}
                        onSaved={handleEditSaved}
                        onCancel={() => {
                          setEditingId(null);
                          setEditFocusVoice(false);
                        }}
                      />
                    ) : (
                      <>
                        <TributeViewScale
                          tributeId={t.tributeId}
                          className="mt-3"
                          contentClassName="text-sm"
                        >
                          <TributeContent
                            content={t.message}
                            translateCacheScope={tributeBodyScope(
                              id,
                              t.tributeId
                            )}
                            deleteLabel="Delete recording"
                            onDeleteMedia={
                              busyId === t.tributeId
                                ? undefined
                                : (avIndex) => void handleDeleteMedia(t, avIndex)
                            }
                          />
                        </TributeViewScale>
                        {biographyPlainText(t.message) ? (
                          <div className="mt-3">
                            <AdminEnglishTranslationField
                              memorialId={id}
                              scope={tributeBodyScope(id, t.tributeId)}
                              sourceText={biographyPlainText(t.message)}
                              rows={4}
                            />
                          </div>
                        ) : null}
                        {renderActions(
                          t,
                          <button
                            type="button"
                            disabled={busyId === t.tributeId}
                            onClick={() => handleApprove(t.tributeId)}
                            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-serif text-lg text-maroon-800">
                Published tributes &amp; memories ({orderedApproved.length})
              </h3>
              {orderedApproved.length > 1 && (
                <button
                  type="button"
                  onClick={saveOrder}
                  disabled={!orderDirty || savingOrder}
                  className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
                >
                  {savingOrder ? "Saving…" : "Save order"}
                </button>
              )}
            </div>
            <p className="mt-2 text-sm text-stone-500">
              Use ↑ ↓ to set the order of tributes and memories on the public memorial
              page and book view, then click <strong>Save order</strong>.
            </p>
            {orderedApproved.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">
                Approved tributes will appear on the public memorial page.
              </p>
            ) : (
              <ul className="mt-4 space-y-4">
                {orderedApproved.map((t, index) => (
                  <li
                    key={t.tributeId}
                    className="rounded-xl border border-stone-200 bg-white p-5"
                  >
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {editingId !== t.tributeId && (
                          <div className="flex shrink-0 flex-col gap-1">
                            <button
                              type="button"
                              aria-label="Move up"
                              disabled={index === 0 || savingOrder}
                              onClick={() => moveApproved(index, -1)}
                              className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              aria-label="Move down"
                              disabled={
                                index === orderedApproved.length - 1 || savingOrder
                              }
                              onClick={() => moveApproved(index, 1)}
                              className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                            >
                              ↓
                            </button>
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="break-words font-bold text-maroon-800">
                            {index + 1}. Tribute from {t.name || "Anonymous"}
                          </p>
                          {t.relationship && (
                            <p className="text-sm text-stone-500">{t.relationship}</p>
                          )}
                          {t.location && (
                            <p className="text-sm text-stone-500">📍 {t.location}</p>
                          )}
                        </div>
                      </div>
                      <time className="shrink-0 text-xs text-stone-400">
                        {formatDate(t.createdAt)}
                      </time>
                    </div>
                    {editingId === t.tributeId ? (
                      <TributeForm
                        memorialId={id}
                        tribute={t}
                        focusVoice={editFocusVoice}
                        focusMode={editFocusMode}
                        allowImages={allowTributeImages}
                        allowAv={allowTributeMedia}
                        onSaved={handleEditSaved}
                        onCancel={() => {
                          setEditingId(null);
                          setEditFocusVoice(false);
                        }}
                      />
                    ) : (
                      <>
                        <TributeViewScale
                          tributeId={t.tributeId}
                          className="mt-3 pl-11"
                          contentClassName="text-sm"
                        >
                          <TributeContent
                            content={t.message}
                            translateCacheScope={tributeBodyScope(
                              id,
                              t.tributeId
                            )}
                            deleteLabel="Delete recording"
                            onDeleteMedia={
                              busyId === t.tributeId
                                ? undefined
                                : (avIndex) => void handleDeleteMedia(t, avIndex)
                            }
                          />
                        </TributeViewScale>
                        {biographyPlainText(t.message) ? (
                          <div className="mt-3 pl-11">
                            <AdminEnglishTranslationField
                              memorialId={id}
                              scope={tributeBodyScope(id, t.tributeId)}
                              sourceText={biographyPlainText(t.message)}
                              rows={4}
                            />
                          </div>
                        ) : null}
                        {renderActions(t)}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {orderDirty && orderedApproved.length > 1 && (
              <p className="mt-3 text-sm text-gold-700">
                Order changed — click Save order to update the public page.
              </p>
            )}
          </section>

          {memorial && (
            <p className="text-sm text-stone-500">
              Public page:{" "}
              <Link
                href={`/memorial/${memorial.slug}`}
                className="text-maroon-700 underline"
              >
                /memorial/{memorial.slug}
              </Link>
            </p>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
