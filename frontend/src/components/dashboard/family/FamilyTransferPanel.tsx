"use client";

import { useEffect, useMemo, useState, type RefObject } from "react";
import { api } from "@/lib/api";
import {
  RELATIONSHIP_GROUPS,
  type RelationshipGroup,
} from "@/lib/family-groups";
import type {
  FamilyImportPersonMapping,
  FamilyImportPreview,
  FamilyImportPreviewPerson,
  FamilyImportSource,
} from "@/lib/types";
import { SearchableSelect } from "@/components/SearchableSelect";

export type FamilyTransferPanelProps = {
  memorialId: string;
  peopleCount: number;
  transferBusy: boolean;
  handleExportTree: () => void;
  importInputRef: RefObject<HTMLInputElement | null>;
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleImportedFromMemorial: (message: string) => Promise<void> | void;
  transferMessage: string | null;
};

type MappingDraft = {
  tempId: string;
  fullName: string;
  sourceRelationshipLabel: string;
  include: boolean;
  relationshipGroup: RelationshipGroup;
  relationshipLabel: string;
};

function draftsFromPeople(people: FamilyImportPreviewPerson[]): MappingDraft[] {
  return people.map((person) => ({
    tempId: person.tempId,
    fullName: person.fullName,
    sourceRelationshipLabel:
      person.sourceRelationshipLabel ?? person.relationshipLabel,
    include: true,
    relationshipGroup: person.relationshipGroup ?? "other",
    relationshipLabel: person.relationshipLabel,
  }));
}

export function FamilyTransferPanel({
  memorialId,
  peopleCount,
  transferBusy,
  handleExportTree,
  importInputRef,
  handleImportFile,
  handleImportedFromMemorial,
  transferMessage,
}: FamilyTransferPanelProps) {
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<FamilyImportSource[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [preview, setPreview] = useState<FamilyImportPreview | null>(null);
  const [anchorTempId, setAnchorTempId] = useState("");
  const [branchTempId, setBranchTempId] = useState("");
  const [anchorConfirmed, setAnchorConfirmed] = useState(false);
  const [drafts, setDrafts] = useState<MappingDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.people
      .importSources(memorialId, query)
      .then((rows) => {
        if (!cancelled) setSources(rows);
      })
      .catch(() => {
        if (!cancelled) setSources([]);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialId, query]);

  const groupedDrafts = useMemo(() => {
    return RELATIONSHIP_GROUPS.map((group) => ({
      ...group,
      members: drafts.filter((draft) => draft.relationshipGroup === group.value),
    })).filter((group) => group.members.length > 0);
  }, [drafts]);

  const includedCount = drafts.filter((draft) => draft.include).length;

  async function loadPreview(
    nextSourceId: string,
    nextAnchor?: string,
    nextBranch?: string
  ) {
    if (!nextSourceId) {
      setPreview(null);
      setDrafts([]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await api.people.previewImportFromMemorial(
        memorialId,
        nextSourceId,
        nextAnchor,
        nextBranch
      );
      setPreview(next);
      if (next.remapped) {
        setDrafts(draftsFromPeople(next.people));
        setBranchTempId(next.branchTempId ?? nextAnchor ?? "");
      } else {
        setDrafts([]);
        setAnchorTempId(next.suggestedAnchorTempId ?? "");
      }
    } catch (err) {
      setPreview(null);
      setDrafts([]);
      setError(err instanceof Error ? err.message : "Could not read that family tree");
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(tempId: string, patch: Partial<MappingDraft>) {
    setDrafts((prev) =>
      prev.map((draft) => (draft.tempId === tempId ? { ...draft, ...patch } : draft))
    );
  }

  function setGroupIncluded(group: RelationshipGroup, include: boolean) {
    setDrafts((prev) =>
      prev.map((draft) =>
        draft.relationshipGroup === group ? { ...draft, include } : draft
      )
    );
  }

  function setGroupRelationship(group: RelationshipGroup, nextGroup: RelationshipGroup) {
    setDrafts((prev) =>
      prev.map((draft) =>
        draft.relationshipGroup === group
          ? { ...draft, relationshipGroup: nextGroup }
          : draft
      )
    );
  }

  async function confirmAnchor() {
    if (!sourceId || !anchorTempId) {
      setError("Identify the memorial person on that family tree first.");
      return;
    }
    setAnchorConfirmed(true);
    setBranchTempId(anchorTempId);
    await loadPreview(sourceId, anchorTempId, anchorTempId);
  }

  async function changeBranch(nextBranch: string) {
    setBranchTempId(nextBranch);
    if (!sourceId || !anchorTempId || !nextBranch) return;
    await loadPreview(sourceId, anchorTempId, nextBranch);
  }

  async function importFromSelected() {
    if (!sourceId || !anchorTempId || !anchorConfirmed) {
      setError("Identify the memorial person on that family tree first.");
      return;
    }
    if (includedCount === 0) {
      setError(
        "That person has no descendants to import. Choose another person, or include someone from the branch."
      );
      return;
    }
    let mode: "merge" | "replace" = "merge";
    if (peopleCount > 0) {
      mode = window.confirm(
        `This memorial already has ${peopleCount} people.\n\nOK = replace the current tree\nCancel = merge (keep existing and add imported)`
      )
        ? "replace"
        : "merge";
    }
    const mappings: FamilyImportPersonMapping[] = drafts.map((draft) => ({
      tempId: draft.tempId,
      include: draft.include,
      relationshipGroup: draft.relationshipGroup,
      relationshipLabel: draft.relationshipLabel.trim() || draft.fullName,
    }));
    setBusy(true);
    setError(null);
    try {
      const result = await api.people.importFromMemorial(memorialId, sourceId, {
        anchorTempId,
        branchTempId: branchTempId || anchorTempId,
        mode,
        mappings,
      });
      await handleImportedFromMemorial(
        `Imported ${result.imported} people (${result.mode}) from “${preview?.source.fullName ?? "another memorial"}”. Relationships were confirmed for this memorial.`
      );
      setPreview(null);
      setSourceId("");
      setAnchorTempId("");
      setBranchTempId("");
      setAnchorConfirmed(false);
      setDrafts([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import family tree");
    } finally {
      setBusy(false);
    }
  }

  const selectedAnchor = preview?.anchorChoices.find(
    (choice) => choice.tempId === anchorTempId
  );

  return (
    <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h3 className="font-serif text-base text-maroon-800">
        Import family from another Kalvettu
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        First identify this memorial person on the other family tree. Then
        choose whose branch to import: that person, their partner, and their
        descendants only.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="block text-sm text-stone-700">
          Find a memorial
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or Tamil name"
            className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm text-stone-700">
          Source memorial
          <select
            value={sourceId}
            onChange={(e) => {
              const next = e.target.value;
              setSourceId(next);
              setAnchorConfirmed(false);
              setAnchorTempId("");
              setBranchTempId("");
              setDrafts([]);
              void loadPreview(next);
            }}
            className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
          >
            <option value="">Choose a memorial</option>
            {sources.map((source) => (
              <option key={source.memorialId} value={source.memorialId}>
                {source.fullName}
                {source.tamilName ? ` · ${source.tamilName}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {preview && !anchorConfirmed && (
        <div className="mt-3 space-y-3 rounded-lg border border-stone-100 bg-stone-50 p-3">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-400">
            Step 1 · Identify the memorial person
          </p>
          <div className="block text-sm text-stone-700">
            <label htmlFor="import-anchor-person" className="block">
              Who is {preview.target.fullName} on {preview.source.fullName}&apos;s
              family tree?
            </label>
            <div className="mt-1">
              <SearchableSelect
                id="import-anchor-person"
                value={anchorTempId}
                onChange={setAnchorTempId}
                searchPlaceholder="Search people on that tree…"
                emptyOption={{ value: "", label: "Choose the matching person" }}
                selectClassName="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
                options={preview.anchorChoices.map((choice) => ({
                  value: choice.tempId,
                  label: `${choice.fullName} · ${choice.relationshipLabel}`,
                }))}
              />
            </div>
          </div>
          {preview.suggestedAnchorTempId && (
            <p className="text-xs text-stone-500">
              Suggested match:{" "}
              {preview.anchorChoices.find(
                (choice) => choice.tempId === preview.suggestedAnchorTempId
              )?.fullName ?? "a person on that tree"}
              . Confirm this, or choose someone else.
            </p>
          )}
          <button
            type="button"
            disabled={busy || transferBusy || !anchorTempId}
            onClick={() => void confirmAnchor()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy ? "Checking…" : "Confirm this person"}
          </button>
        </div>
      )}

      {preview && anchorConfirmed && preview.remapped && (
        <div className="mt-3 space-y-4 rounded-lg border border-stone-100 bg-stone-50 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-stone-400">
                Step 2 · Choose the branch, then confirm relationships
              </p>
              <p className="mt-1 text-sm text-stone-700">
                {preview.target.fullName} is{" "}
                <span className="font-medium">
                  {selectedAnchor?.fullName ?? "the selected person"}
                </span>{" "}
                on {preview.source.fullName}&apos;s tree. Import only the chosen
                person, their partner, and their children and later descendants.
              </p>
            </div>
            <button
              type="button"
              className="text-sm text-maroon-700 underline"
              onClick={() => {
                setAnchorConfirmed(false);
                setBranchTempId("");
                setDrafts([]);
              }}
            >
              Change person
            </button>
          </div>

          <div className="block text-sm text-stone-700">
            <label htmlFor="import-branch-person" className="block">
              Import this person and their descendants
            </label>
            <div className="mt-1">
              <SearchableSelect
                id="import-branch-person"
                value={branchTempId}
                onChange={(next) => void changeBranch(next)}
                searchPlaceholder="Search people on that tree…"
                emptyOption={{ value: "", label: "Choose the branch person" }}
                selectClassName="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
                options={preview.anchorChoices.map((choice) => ({
                  value: choice.tempId,
                  label: `${choice.fullName} · ${choice.relationshipLabel}`,
                }))}
              />
            </div>
          </div>

          {drafts.length === 0 && (
            <p className="text-sm text-stone-600">
              This person has no partner or descendants to import. Choose
              someone else on the tree.
            </p>
          )}

          {groupedDrafts.map((group) => {
            const includedInGroup = group.members.filter((member) => member.include)
              .length;
            return (
              <section
                key={group.value}
                className="rounded-lg border border-stone-200 bg-white p-3"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h4 className="font-medium text-maroon-800">
                      {group.label} ({group.members.length})
                    </h4>
                    <label className="mt-1 flex items-center gap-2 text-sm text-stone-700">
                      <input
                        type="checkbox"
                        checked={includedInGroup === group.members.length}
                        onChange={(e) =>
                          setGroupIncluded(group.value, e.target.checked)
                        }
                      />
                      Include this group
                    </label>
                  </div>
                  <label className="block text-sm text-stone-700">
                    Relationship on this memorial
                    <select
                      value={group.value}
                      onChange={(e) =>
                        setGroupRelationship(
                          group.value,
                          e.target.value as RelationshipGroup
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 sm:w-56"
                    >
                      {RELATIONSHIP_GROUPS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <ul className="mt-3 space-y-3">
                  {group.members.map((member) => (
                    <li
                      key={member.tempId}
                      className="rounded-lg border border-stone-100 bg-stone-50 p-3"
                    >
                      <label className="flex items-start gap-2 text-sm text-stone-800">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={member.include}
                          onChange={(e) =>
                            updateDraft(member.tempId, {
                              include: e.target.checked,
                            })
                          }
                        />
                        <span>
                          <span className="font-medium">{member.fullName}</span>
                          <span className="mt-0.5 block text-xs text-stone-500">
                            On {preview.source.fullName}&apos;s tree:{" "}
                            {member.sourceRelationshipLabel}
                          </span>
                        </span>
                      </label>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <label className="block text-xs text-stone-600">
                          Relationship group
                          <select
                            value={member.relationshipGroup}
                            disabled={!member.include}
                            onChange={(e) =>
                              updateDraft(member.tempId, {
                                relationshipGroup: e.target
                                  .value as RelationshipGroup,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-50"
                          >
                            {RELATIONSHIP_GROUPS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block text-xs text-stone-600">
                          Relationship label
                          <input
                            value={member.relationshipLabel}
                            disabled={!member.include}
                            onChange={(e) =>
                              updateDraft(member.tempId, {
                                relationshipLabel: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm disabled:opacity-50"
                          />
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <button
            type="button"
            disabled={busy || transferBusy || includedCount === 0 || !branchTempId}
            onClick={() => void importFromSelected()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy
              ? "Importing…"
              : `Import ${includedCount} confirmed ${
                  includedCount === 1 ? "person" : "people"
                }`}
          </button>
        </div>
      )}

      <div className="mt-4 border-t border-stone-100 pt-4">
        <h4 className="text-sm font-medium text-maroon-800">
          Export / import family tree file
        </h4>
        <p className="mt-1 text-sm text-stone-600">
          Download this tree as a JSON file, then import it on another memorial.
          Photos are not copied.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={transferBusy || busy}
            onClick={() => void handleExportTree()}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            {transferBusy ? "Working…" : "Export tree"}
          </button>
          <button
            type="button"
            disabled={transferBusy || busy}
            onClick={() => importInputRef.current?.click()}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            Import tree file
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {transferMessage && (
        <p className="mt-2 text-sm text-green-700">{transferMessage}</p>
      )}
    </div>
  );
}
