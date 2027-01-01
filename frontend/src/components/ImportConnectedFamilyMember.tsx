"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";
import {
  descendantBranchTreeIds,
  importTempIdToTreeId,
  loadMemorialFamilyTree,
  mergeTargetFamilyWithPreview,
  previewPeopleToMembers,
  SOURCE_MEMORIAL_TEMP_ID,
  toggleImportSelectionFromPreviewMembers,
  toggleImportSelectionFromSourceFamily,
  treeIdToImportTempId,
} from "@/lib/family-import-tree";
import type {
  FamilyImportPreview,
  FamilyImportSource,
  FamilyMember,
  Memorial,
} from "@/lib/types";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { FamilyTreeSelectionToolbar } from "@/components/FamilyTreeSelectionToolbar";
import { ImportFamilyIncludeControls } from "@/components/ImportFamilyIncludeControls";
import { SearchableSelect } from "@/components/SearchableSelect";

function isConnectedToMemorialPerson(member: FamilyMember): boolean {
  const group = member.relationshipGroup ?? "other";
  if (
    group === "parent" ||
    group === "spouse" ||
    group === "sibling" ||
    group === "child"
  ) {
    return true;
  }
  return Boolean(member.parentPersonId || member.spousePersonId);
}

function namesMatch(a?: string | null, b?: string | null): boolean {
  return Boolean(
    a && b && a.trim().toLowerCase() === b.trim().toLowerCase()
  );
}

export function ImportConnectedFamilyMember({
  memorial,
  family,
  onImported,
}: {
  memorial: Memorial;
  family: FamilyMember[];
  onImported?: () => Promise<void> | void;
}) {
  const [signedIn, setSignedIn] = useState(false);
  const [canManageThis, setCanManageThis] = useState(false);
  const [otherMemorials, setOtherMemorials] = useState<Memorial[]>([]);

  useEffect(() => {
    if (!isAuthenticated()) {
      setSignedIn(false);
      setCanManageThis(false);
      setOtherMemorials([]);
      return;
    }
    setSignedIn(true);
    let cancelled = false;
    api.memorials
      .list()
      .then((rows) => {
        if (cancelled) return;
        setCanManageThis(
          rows.some((row) => row.memorialId === memorial.memorialId)
        );
        setOtherMemorials(
          rows.filter((row) => row.memorialId !== memorial.memorialId)
        );
      })
      .catch(() => {
        if (cancelled) return;
        setCanManageThis(false);
        setOtherMemorials([]);
      });
    return () => {
      cancelled = true;
    };
  }, [memorial.memorialId]);

  if (!signedIn) return null;
  if (!canManageThis && otherMemorials.length === 0) return null;

  return (
    <div className="mt-4 space-y-4">
      {canManageThis && (
        <ImportOntoThisMemorial
          memorial={memorial}
          family={family}
          onImported={onImported}
        />
      )}
      {otherMemorials.length > 0 && family.some(isConnectedToMemorialPerson) && (
        <CopyConnectedToOtherMemorial
          sourceMemorial={memorial}
          family={family}
          destinations={otherMemorials}
        />
      )}
    </div>
  );
}

function ImportOntoThisMemorial({
  memorial,
  family,
  onImported,
}: {
  memorial: Memorial;
  family: FamilyMember[];
  onImported?: () => Promise<void> | void;
}) {
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<FamilyImportSource[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [sourceMemorial, setSourceMemorial] = useState<Memorial | null>(null);
  const [sourceFamily, setSourceFamily] = useState<FamilyMember[]>([]);
  const [preview, setPreview] = useState<FamilyImportPreview | null>(null);
  const [anchorTempId, setAnchorTempId] = useState("");
  const [includedIds, setIncludedIds] = useState<string[]>([]);
  const [anchorConfirmed, setAnchorConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.people
      .importSources(memorial.memorialId, query)
      .then((rows) => {
        if (!cancelled) setSources(rows);
      })
      .catch(() => {
        if (!cancelled) setSources([]);
      });
    return () => {
      cancelled = true;
    };
  }, [memorial.memorialId, query]);

  const selectedSource = sources.find((row) => row.memorialId === sourceId);

  const selectionTreeIds = useMemo(
    () => includedIds.map(importTempIdToTreeId),
    [includedIds]
  );

  const highlightedIds = useMemo(() => {
    if (!anchorConfirmed) return [];
    return selectionTreeIds;
  }, [anchorConfirmed, selectionTreeIds]);

  const includedPeople = useMemo(
    () =>
      preview?.remapped
        ? preview.people.filter((person) => includedIds.includes(person.tempId))
        : [],
    [includedIds, preview]
  );

  const previewMembers = useMemo(
    () => previewPeopleToMembers(includedPeople, memorial.memorialId),
    [includedPeople, memorial.memorialId]
  );

  const previewMembersAll = useMemo(
    () =>
      preview?.people
        ? previewPeopleToMembers(preview.people, memorial.memorialId)
        : [],
    [memorial.memorialId, preview?.people]
  );

  const previewTreeMembers = useMemo(
    () => mergeTargetFamilyWithPreview(family, previewMembersAll),
    [family, previewMembersAll]
  );

  async function chooseSource(nextSourceId: string) {
    setSourceId(nextSourceId);
    setAnchorConfirmed(false);
    setAnchorTempId("");
    setIncludedIds([]);
    setPreview(null);
    setSourceMemorial(null);
    setSourceFamily([]);
    setError(null);
    setMessage(null);
    if (!nextSourceId) return;
    const source = sources.find((row) => row.memorialId === nextSourceId);
    if (!source) return;
    setBusy(true);
    try {
      const nextPreview = await api.people.previewImportFromMemorial(
        memorial.memorialId,
        nextSourceId
      );
      setPreview(nextPreview);
      try {
        const loaded = await loadMemorialFamilyTree(source);
        setSourceMemorial(loaded.memorial);
        setSourceFamily(loaded.people);
      } catch {
        setSourceMemorial(null);
        setSourceFamily([]);
      }
      setAnchorTempId(nextPreview.suggestedAnchorTempId ?? "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not read that family tree"
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmAnchor() {
    if (!sourceId || !anchorTempId) {
      setError("Click this memorial person on the other family tree first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await api.people.previewImportFromMemorial(
        memorial.memorialId,
        sourceId,
        anchorTempId
      );
      setPreview(next);
      setAnchorConfirmed(true);
      setIncludedIds(next.people.map((person) => person.tempId));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remap that family tree"
      );
    } finally {
      setBusy(false);
    }
  }

  function handleSourceTreeClick(treeId: string) {
    const tempId = treeIdToImportTempId(treeId);
    if (!anchorConfirmed) {
      setAnchorTempId(tempId);
      return;
    }
    if (!preview?.remapped) return;
    setIncludedIds((current) =>
      toggleImportSelectionFromSourceFamily(
        sourceFamily,
        preview.people,
        current,
        treeId,
        anchorTempId
      )
    );
  }

  async function importSelected() {
    if (!sourceId || !anchorTempId || !preview?.remapped) {
      setError("Choose the family members on the tree first.");
      return;
    }
    if (includedPeople.length === 0) {
      setError("Include at least one family member to bring onto this memorial.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api.people.importFromMemorial(
        memorial.memorialId,
        sourceId,
        {
          anchorTempId,
          mode: "merge",
          mappings: preview.people.map((person) => ({
            tempId: person.tempId,
            include: includedIds.includes(person.tempId),
            relationshipGroup: person.relationshipGroup,
            relationshipLabel: person.relationshipLabel,
          })),
        }
      );
      await onImported?.();
      setMessage(
        `Imported ${result.imported} connected ${
          result.imported === 1 ? "person" : "people"
        } onto this memorial, with their family links.`
      );
      setAnchorConfirmed(false);
      setIncludedIds([]);
      setPreview(null);
      setSourceId("");
      setSourceMemorial(null);
      setSourceFamily([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not import that family member"
      );
    } finally {
      setBusy(false);
    }
  }

  const selectedAnchor = preview?.anchorChoices.find(
    (choice) => choice.tempId === anchorTempId
  );
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h3 className="font-serif text-base text-maroon-800">
        Import a connected family member
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        Choose another Kalvettu, identify this memorial person on that tree,
        then include the relatives you want. Parents, siblings, siblings’
        children, and descendants can come across with the same family links.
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
            onChange={(e) => void chooseSource(e.target.value)}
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

      {sourceMemorial && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-stone-700">
            {anchorConfirmed
              ? `Click a person to select their branch below them. Click again to remove.`
              : `Click who ${memorial.fullName} is on ${sourceMemorial.fullName}'s tree.`}
          </p>
          {anchorConfirmed && sourceMemorial && (
            <FamilyTreeSelectionToolbar
              memorial={sourceMemorial}
              members={sourceFamily}
              selectedIds={includedIds}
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
                : `Click the person who is ${memorial.fullName} on this tree.`
            }
            showPrintControls={false}
          />
        </div>
      )}

      {preview && !anchorConfirmed && (
        <div className="mt-3 space-y-3 rounded-lg border border-stone-100 bg-stone-50 p-3">
          <div className="block text-sm text-stone-700">
            <label htmlFor="import-here-anchor" className="block">
              Who is {memorial.fullName} on{" "}
              {selectedSource?.fullName ?? "that"}&apos;s tree?
            </label>
            <div className="mt-1">
              <SearchableSelect
                id="import-here-anchor"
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
          <button
            type="button"
            disabled={busy || !anchorTempId}
            onClick={() => void confirmAnchor()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy ? "Checking…" : "Confirm this person"}
          </button>
        </div>
      )}

      {preview && anchorConfirmed && preview.remapped && (
        <div className="mt-3 space-y-3 rounded-lg border border-stone-100 bg-stone-50 p-3">
          <p className="text-sm text-stone-700">
            {memorial.fullName} is{" "}
            <span className="font-medium">
              {selectedAnchor?.fullName ?? "the selected person"}
            </span>{" "}
            on the other tree. Include parents, siblings, siblings’ children,
            and anyone else who should keep the same links here.
          </p>
          <ImportFamilyIncludeControls
            people={preview.people}
            includedIds={includedIds}
            onChange={setIncludedIds}
          />
          <FamilyTreeSelectionToolbar
            memorial={memorial}
            members={previewMembersAll}
            selectedIds={includedIds}
          />
          <button
            type="button"
            className="text-sm text-maroon-700 underline"
            onClick={() => {
              setAnchorConfirmed(false);
              setIncludedIds([]);
            }}
          >
            Change who {memorial.fullName} is
          </button>
          {previewMembersAll.length > 0 ? (
            <div>
              <p className="mb-2 text-sm text-stone-700">
                Preview on this memorial, with the family links:
              </p>
              <FamilyTreeView
                memorial={memorial}
                members={previewTreeMembers}
                interactive
                selectedIds={selectionTreeIds}
                highlightedIds={selectionTreeIds}
                dimUnselected
                expandSiblingTrees
                onTileClick={(treeId) => {
                  if (!preview?.remapped) return;
                  setIncludedIds((current) =>
                    toggleImportSelectionFromPreviewMembers(
                      preview.people,
                      memorial.memorialId,
                      current,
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
          ) : (
            <p className="text-sm text-stone-600">
              No family members are included yet. Click people on the tree, or
              use the include buttons.
            </p>
          )}
          <button
            type="button"
            disabled={busy || includedPeople.length === 0}
            onClick={() => void importSelected()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy
              ? "Importing…"
              : `Import ${includedPeople.length} ${
                  includedPeople.length === 1 ? "person" : "people"
                } with links`}
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-2 text-sm text-green-700">{message}</p>}
    </div>
  );
}

function CopyConnectedToOtherMemorial({
  sourceMemorial,
  family,
  destinations,
}: {
  sourceMemorial: Memorial;
  family: FamilyMember[];
  destinations: Memorial[];
}) {
  const [personId, setPersonId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [destination, setDestination] = useState<Memorial | null>(null);
  const [preview, setPreview] = useState<FamilyImportPreview | null>(null);
  const [anchorTempId, setAnchorTempId] = useState("");
  const [includedIds, setIncludedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const connected = useMemo(
    () => family.filter(isConnectedToMemorialPerson),
    [family]
  );
  const highlightedIds = useMemo(() => {
    if (preview?.remapped) return includedIds.map(importTempIdToTreeId);
    return personId ? descendantBranchTreeIds(family, personId) : [];
  }, [family, includedIds, personId, preview]);
  const selected = connected.find((member) => member.personId === personId);
  const includedPeople = useMemo(
    () =>
      preview?.remapped
        ? preview.people.filter((person) => includedIds.includes(person.tempId))
        : [],
    [includedIds, preview]
  );
  const previewMembers = useMemo(
    () =>
      destination
        ? previewPeopleToMembers(includedPeople, destination.memorialId)
        : [],
    [destination, includedPeople]
  );

  useEffect(() => {
    if (!destinationId) {
      setDestination(null);
      return;
    }
    const listed = destinations.find((row) => row.memorialId === destinationId);
    if (listed) setDestination(listed);
  }, [destinationId, destinations]);

  useEffect(() => {
    if (!destinationId || !personId) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setBusy(true);
    setError(null);
    api.people
      .previewImportFromMemorial(destinationId, sourceMemorial.memorialId)
      .then((next) => {
        if (cancelled) return;
        const selectedMember = connected.find(
          (member) => member.personId === personId
        );
        const selectedIsDestination = namesMatch(
          selectedMember?.fullName,
          next.target.fullName
        );
        const nextAnchor = selectedIsDestination
          ? personId
          : next.suggestedAnchorTempId ?? SOURCE_MEMORIAL_TEMP_ID;
        setAnchorTempId(nextAnchor);
        return api.people.previewImportFromMemorial(
          destinationId,
          sourceMemorial.memorialId,
          nextAnchor
        );
      })
      .then((remapped) => {
        if (cancelled || !remapped) return;
        setPreview(remapped);
        const branchIds = new Set(
          descendantBranchTreeIds(family, personId).map(treeIdToImportTempId)
        );
        setIncludedIds(
          remapped.people
            .filter((person) => branchIds.has(person.tempId))
            .map((person) => person.tempId)
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPreview(null);
        setError(
          err instanceof Error ? err.message : "Could not read this family tree"
        );
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [connected, destinationId, family, personId, sourceMemorial.memorialId]);

  async function importSelected() {
    if (!destinationId || !personId || !anchorTempId) {
      setError("Click a connected family member on the tree first.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const remapped = await api.people.previewImportFromMemorial(
        destinationId,
        sourceMemorial.memorialId,
        anchorTempId
      );
      if (includedIds.length === 0) {
        throw new Error("Include at least one family member to import.");
      }
      const result = await api.people.importFromMemorial(
        destinationId,
        sourceMemorial.memorialId,
        {
          anchorTempId,
          mode: "merge",
          mappings: remapped.people.map((person) => ({
            tempId: person.tempId,
            include: includedIds.includes(person.tempId),
            relationshipGroup: person.relationshipGroup,
            relationshipLabel: person.relationshipLabel,
          })),
        }
      );
      const dest = destinations.find((row) => row.memorialId === destinationId);
      setMessage(
        `Imported ${result.imported} connected ${
          result.imported === 1 ? "person" : "people"
        } into ${dest?.fullName ?? "the chosen memorial"}, with their family links.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not import that family member"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h3 className="font-serif text-base text-maroon-800">
        Copy a connected family member to another memorial
      </h3>
      <p className="mt-1 text-sm text-stone-600">
        Click someone on this tree who is connected to {sourceMemorial.fullName}.
        They, their partner, and their descendants can be copied with the family
        links.
      </p>
      <div className="mt-3">
        <FamilyTreeView
          memorial={sourceMemorial}
          members={family}
          interactive
          selectedId={personId || null}
          highlightedIds={highlightedIds}
          dimUnselected={Boolean(preview?.remapped)}
          expandSiblingTrees
          onTileClick={(treeId) => {
            if (preview?.remapped) {
              const tempId = treeIdToImportTempId(treeId);
              if (tempId === anchorTempId) return;
              setIncludedIds((current) =>
                toggleImportSelectionFromSourceFamily(
                  family,
                  preview.people,
                  current,
                  treeId,
                  anchorTempId
                )
              );
              return;
            }
            if (treeId === "memorial") return;
            if (connected.some((member) => member.personId === treeId)) {
              setPersonId(treeId);
            }
          }}
          interactiveHint="Click to select"
          interactiveHelp={
            preview?.remapped
              ? "Click a person to include or remove them. Parents, siblings, and siblings’ children can keep the same links."
              : "Click a connected family member. Then include other relatives so the same links come across."
          }
          showPrintControls={false}
        />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="block text-sm text-stone-700">
          <label htmlFor="import-connected-person" className="block">
            Connected family member
          </label>
          <div className="mt-1">
            <SearchableSelect
              id="import-connected-person"
              value={personId}
              onChange={setPersonId}
              searchPlaceholder="Search this family tree…"
              emptyOption={{ value: "", label: "Choose a family member" }}
              selectClassName="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
              options={connected.map((member) => ({
                value: member.personId,
                label: `${member.fullName} · ${member.relationship}`,
              }))}
            />
          </div>
        </div>
        <label className="block text-sm text-stone-700">
          Import into memorial
          <select
            value={destinationId}
            onChange={(e) => setDestinationId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
          >
            <option value="">Choose your memorial</option>
            {destinations.map((row) => (
              <option key={row.memorialId} value={row.memorialId}>
                {row.fullName}
              </option>
            ))}
          </select>
        </label>
      </div>

      {preview && selected && destination && (
        <div className="mt-3 space-y-3 rounded-lg border border-stone-100 bg-stone-50 p-3">
          <div className="block text-sm text-stone-700">
            <label htmlFor="import-connected-anchor" className="block">
              Who is {preview.target.fullName} on this tree?
            </label>
            <div className="mt-1">
              <SearchableSelect
                id="import-connected-anchor"
                value={anchorTempId}
                onChange={setAnchorTempId}
                searchPlaceholder="Search people on this tree…"
                emptyOption={{ value: "", label: "Choose the matching person" }}
                selectClassName="w-full rounded-lg border border-stone-200 bg-white px-3 py-2"
                options={preview.anchorChoices.map((choice) => ({
                  value: choice.tempId,
                  label: `${choice.fullName} · ${choice.relationshipLabel}`,
                }))}
              />
            </div>
          </div>
          <ImportFamilyIncludeControls
            people={preview.people}
            includedIds={includedIds}
            onChange={setIncludedIds}
          />
          {previewMembers.length > 0 && (
            <div>
              <p className="mb-2 text-sm text-stone-700">
                Preview on {destination.fullName}&apos;s memorial, with the
                family links:
              </p>
              <FamilyTreeView
                memorial={destination}
                members={previewMembers}
                interactive
                highlightedIds={previewMembers.map((member) => member.personId)}
                expandSiblingTrees
                onTileClick={(treeId) => {
                  if (!preview?.remapped || !destination) return;
                  setIncludedIds((current) =>
                    toggleImportSelectionFromPreviewMembers(
                      preview.people,
                      destination.memorialId,
                      current,
                      treeId,
                      anchorTempId
                    )
                  );
                }}
                interactiveHint="Click to select"
                interactiveHelp="Click a person on this preview to include or remove them. Selected people keep their family links."
                showPrintControls={false}
              />
            </div>
          )}
          <button
            type="button"
            disabled={busy || !anchorTempId || includedIds.length === 0}
            onClick={() => void importSelected()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {busy ? "Importing…" : "Import this family member with links"}
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-2 text-sm text-green-700">{message}</p>}
    </div>
  );
}
