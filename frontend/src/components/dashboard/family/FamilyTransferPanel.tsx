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
  FamilyMember,
  Memorial,
} from "@/lib/types";
import {
  importTempIdToTreeId,
  loadMemorialFamilyTree,
  mergeTargetFamilyWithPreview,
  previewPeopleToMembers,
  toggleImportSelectionFromPreviewMembers,
  toggleImportSelectionFromSourceFamily,
  treeIdToImportTempId,
} from "@/lib/family-import-tree";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { FamilyTreeSelectionToolbar } from "@/components/FamilyTreeSelectionToolbar";
import { ImportFamilyIncludeControls } from "@/components/ImportFamilyIncludeControls";
import { SearchableSelect } from "@/components/SearchableSelect";

export type FamilyTransferPanelProps = {
  memorialId: string;
  targetFamily: FamilyMember[];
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
  targetFamily,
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
  const [anchorConfirmed, setAnchorConfirmed] = useState(false);
  const [drafts, setDrafts] = useState<MappingDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [targetMemorial, setTargetMemorial] = useState<Memorial | null>(null);
  const [sourceMemorial, setSourceMemorial] = useState<Memorial | null>(null);
  const [sourceFamily, setSourceFamily] = useState<FamilyMember[]>([]);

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

  useEffect(() => {
    let cancelled = false;
    api.memorials
      .get(memorialId)
      .then((row) => {
        if (!cancelled) setTargetMemorial(row);
      })
      .catch(() => {
        if (!cancelled) setTargetMemorial(null);
      });
    return () => {
      cancelled = true;
    };
  }, [memorialId]);

  const groupedDrafts = useMemo(() => {
    return RELATIONSHIP_GROUPS.map((group) => ({
      ...group,
      members: drafts.filter((draft) => draft.relationshipGroup === group.value),
    })).filter((group) => group.members.length > 0);
  }, [drafts]);

  const includedCount = drafts.filter((draft) => draft.include).length;
  const includedTempIds = useMemo(
    () => drafts.filter((draft) => draft.include).map((draft) => draft.tempId),
    [drafts]
  );

  const selectionTreeIds = useMemo(
    () => includedTempIds.map(importTempIdToTreeId),
    [includedTempIds]
  );

  const highlightedIds = useMemo(() => {
    if (!anchorConfirmed) return [];
    return selectionTreeIds;
  }, [anchorConfirmed, selectionTreeIds]);

  const previewMembersAll = useMemo(() => {
    if (!preview?.people || !targetMemorial) return [];
    return previewPeopleToMembers(preview.people, targetMemorial.memorialId);
  }, [preview?.people, targetMemorial]);

  const previewTreeMembers = useMemo(() => {
    if (!preview?.remapped || !targetMemorial) return [];
    return mergeTargetFamilyWithPreview(targetFamily, previewMembersAll);
  }, [preview?.remapped, previewMembersAll, targetFamily, targetMemorial]);

  async function loadPreview(
    nextSourceId: string,
    nextAnchor?: string,
    nextBranch?: string
  ) {
    if (!nextSourceId) {
      setPreview(null);
      setDrafts([]);
      setSourceMemorial(null);
      setSourceFamily([]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const source = sources.find((row) => row.memorialId === nextSourceId);
      if (source && (!sourceMemorial || sourceMemorial.memorialId !== nextSourceId)) {
        try {
          const loaded = await loadMemorialFamilyTree(source);
          setSourceMemorial(loaded.memorial);
          setSourceFamily(loaded.people);
        } catch {
          setSourceMemorial(null);
          setSourceFamily([]);
        }
      }
      const next = await api.people.previewImportFromMemorial(
        memorialId,
        nextSourceId,
        nextAnchor,
        nextBranch
      );
      setPreview(next);
      if (next.remapped) {
        setDrafts(draftsFromPeople(next.people));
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
    await loadPreview(sourceId, anchorTempId);
  }

  function applyIncludedIds(nextIds: string[]) {
    const included = new Set(nextIds);
    setDrafts((prev) =>
      prev.map((draft) => ({ ...draft, include: included.has(draft.tempId) }))
    );
  }

  async function importFromSelected() {
    if (!sourceId || !anchorTempId || !anchorConfirmed) {
      setError("Identify the memorial person on that family tree first.");
      return;
    }
    if (includedCount === 0) {
      setError(
        "Include at least one family member to import."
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
        mode,
        mappings,
      });
      await handleImportedFromMemorial(
        `Imported ${result.imported} people (${result.mode}) from “${preview?.source.fullName ?? "another memorial"}”. Relationships were confirmed for this memorial.`
      );
      setPreview(null);
      setSourceId("");
      setAnchorTempId("");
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

  function handleSourceTreeClick(treeId: string) {
    const tempId = treeIdToImportTempId(treeId);
    if (!anchorConfirmed) {
      setAnchorTempId(tempId);
      return;
    }
    if (!preview?.remapped) return;
    applyIncludedIds(
      toggleImportSelectionFromSourceFamily(
        sourceFamily,
        preview.people,
        includedTempIds,
        treeId,
        anchorTempId
      )
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h3 className="font-serif text-base text-maroon-800">
        Import family from another Kalvettu
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        First identify this memorial person on the other family tree. Then
        include the relatives you want, such as parents, siblings, and
        siblings’ children, so the same links come across.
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

      {sourceMemorial && preview && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-stone-700">
            {anchorConfirmed
              ? "Click a person to select their branch below them. Click again to remove."
              : `Click who ${preview.target.fullName} is on ${sourceMemorial.fullName}'s tree.`}
          </p>
          {anchorConfirmed && sourceMemorial && (
            <FamilyTreeSelectionToolbar
              memorial={sourceMemorial}
              members={sourceFamily}
              selectedIds={includedTempIds}
            />
          )}
          <FamilyTreeView
            memorial={sourceMemorial}
            members={sourceFamily}
            interactive
            selectedId={
              anchorConfirmed ? null : importTempIdToTreeId(anchorTempId)
            }
            selectedIds={anchorConfirmed ? selectionTreeIds : undefined}
            highlightedIds={highlightedIds}
            dimUnselected={anchorConfirmed}
            expandSiblingTrees
            onTileClick={handleSourceTreeClick}
            interactiveHint="Click to select"
            interactiveHelp={
              anchorConfirmed
                ? "Click a person to add or remove them and everyone below them on this tree."
                : `Click the person who is ${preview.target.fullName} on this tree.`
            }
            showPrintControls={false}
          />
        </div>
      )}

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
                Step 2 · Include family members, then confirm relationships
              </p>
              <p className="mt-1 text-sm text-stone-700">
                {preview.target.fullName} is{" "}
                <span className="font-medium">
                  {selectedAnchor?.fullName ?? "the selected person"}
                </span>{" "}
                on {preview.source.fullName}&apos;s tree. Include parents,
                siblings, siblings’ children, descendants, and anyone else who
                should keep the same links here.
              </p>
            </div>
            <button
              type="button"
              className="text-sm text-maroon-700 underline"
              onClick={() => {
                setAnchorConfirmed(false);
                setDrafts([]);
              }}
            >
              Change person
            </button>
          </div>

          <ImportFamilyIncludeControls
            people={preview.people}
            includedIds={includedTempIds}
            onChange={applyIncludedIds}
          />

          {targetMemorial && (
            <FamilyTreeSelectionToolbar
              memorial={targetMemorial}
              members={previewMembersAll}
              selectedIds={includedTempIds}
            />
          )}

          {drafts.length === 0 && (
            <p className="text-sm text-stone-600">
              No family members were found on that tree after identifying this
              memorial person.
            </p>
          )}

          {targetMemorial && previewMembersAll.length > 0 && (
            <div>
              <p className="mb-2 text-sm text-stone-700">
                Preview on this memorial, with the family links:
              </p>
              <FamilyTreeView
                memorial={targetMemorial}
                members={previewTreeMembers}
                interactive
                selectedIds={selectionTreeIds}
                highlightedIds={selectionTreeIds}
                dimUnselected
                expandSiblingTrees
                onTileClick={(treeId) => {
                  if (!preview?.remapped || !targetMemorial) return;
                  applyIncludedIds(
                    toggleImportSelectionFromPreviewMembers(
                      preview.people,
                      targetMemorial.memorialId,
                      includedTempIds,
                      treeId,
                      anchorTempId
                    )
                  );
                }}
                interactiveHint="Click to select"
                interactiveHelp="Click a person to add or remove their branch on the import."
                showPrintControls={false}
              />
            </div>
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
            disabled={busy || transferBusy || includedCount === 0}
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
