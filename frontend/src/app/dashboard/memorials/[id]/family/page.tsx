"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { moveItem } from "@/lib/move-item";
import { FormInput } from "@/components/FormInput";
import { SectionTitle } from "@/components/SectionTitle";
import { fileExtension } from "@/lib/file-hash";
import {
  RELATIONSHIP_GROUPS,
  orderHintFor,
  type RelationshipGroup,
} from "@/lib/family-groups";
import {
  availableActions,
  getTileContext,
  partnerRelationshipOptions,
  type TreeAddAction,
} from "@/lib/family-setup-options";
import { FamilyTreeSetupWizard } from "@/components/FamilyTreeSetupWizard";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { familyTreeOrderKey } from "@/lib/family-tree-builder";
import { toggleHierarchySelection } from "@/lib/family-tree-selection";
import { FamilyTreeTileForm } from "@/components/FamilyTreeTileForm";
import { FamilyMemberBirthOrderControl } from "@/components/FamilyMemberBirthOrderControl";
import { MemorialSiblingOrderControl } from "@/components/MemorialSiblingOrderControl";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { getPlan, memorialHasFeature } from "@/lib/plans";
import type { FamilyMember, FamilyTreeExport, Memorial } from "@/lib/types";

import { familyTreeHasFoundation } from "@/lib/family-tree-tiers";
import { emptyForm, type PersonFormData } from "@/components/dashboard/family/person-form";
import { FamilyTransferPanel } from "@/components/dashboard/family/FamilyTransferPanel";
import { FamilyTreePanel } from "@/components/dashboard/family/FamilyTreePanel";
import { FamilyPersonForm } from "@/components/dashboard/family/FamilyPersonForm";
import { FamilyGroupedLists } from "@/components/dashboard/family/FamilyGroupedLists";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

function sortInGroup(members: FamilyMember[]): FamilyMember[] {
  return [...members].sort((a, b) => {
    const ao = a.sortOrder ?? Number.MAX_SAFE_INTEGER;
    const bo = b.sortOrder ?? Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    return a.fullName.localeCompare(b.fullName);
  });
}

export default function MemorialFamilyPage() {
  const { id } = useParams<{ id: string }>();
  const [memorial, setMemorial] = useState<Memorial | null>(null);
  const [people, setPeople] = useState<FamilyMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PersonFormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [tileAction, setTileAction] = useState<TreeAddAction | null>(null);
  const [orderDirty, setOrderDirty] = useState<Partial<Record<RelationshipGroup, boolean>>>({});
  const [photoUploading, setPhotoUploading] = useState(false);
  const [editingPhotoUrl, setEditingPhotoUrl] = useState<string | null>(null);
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferMessage, setTransferMessage] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hierarchySelectedIds, setHierarchySelectedIds] = useState<string[]>(
    []
  );
  const importInputRef = useRef<HTMLInputElement>(null);
  const [editorEmail, setEditorEmail] = useState("");
  const [editorName, setEditorName] = useState("");
  const [editorIncludeChildren, setEditorIncludeChildren] = useState(true);
  const [editorBusy, setEditorBusy] = useState(false);
  const [editorMessage, setEditorMessage] = useState<string | null>(null);
  const [groupLists, setGroupLists] = useState<
    Record<RelationshipGroup, FamilyMember[]>
  >({
    parent: [],
    spouse: [],
    sibling: [],
    child: [],
    other: [],
  });

  const load = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([
        api.memorials.get(id),
        api.people.list(id),
      ]);
      setMemorial(m);
      setPeople(p);
      const grouped: Record<RelationshipGroup, FamilyMember[]> = {
        parent: [],
        spouse: [],
        sibling: [],
        child: [],
        other: [],
      };
      for (const person of p) {
        const g = person.relationshipGroup ?? "other";
        grouped[g].push(person);
      }
      for (const g of RELATIONSHIP_GROUPS) {
        grouped[g.value] = sortInGroup(grouped[g.value]);
      }
      setGroupLists(grouped);
      setOrderDirty({});
      setSelectedIds((prev) =>
        prev.filter((personId) => p.some((person) => person.personId === personId))
      );
      setHierarchySelectedIds((prev) =>
        prev.filter((personId) => p.some((person) => person.personId === personId))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load family");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const treeLimit = memorial
    ? memorial.planStatus === "pending_payment" &&
      memorial.plan &&
      memorial.plan !== "free" &&
      !memorial.grandfathered &&
      !memorial.features?.includes("familyTreeNested")
      ? getPlan("free").maxFamilyTreeMembers
      : getPlan(memorial.plan).maxFamilyTreeMembers
    : Number.POSITIVE_INFINITY;
  const atTreeLimit = people.length >= treeLimit;
  const allowFamilyInvites = memorial
    ? Boolean(memorial.features?.includes("familyInvites")) ||
      memorialHasFeature(memorial, "familyTreeFull")
    : false;

  useEffect(() => {
    if (!memorial || showForm) return;
    if (people.length === 0) {
      setShowWizard(true);
      return;
    }
    if (familyTreeHasFoundation(people)) {
      setShowWizard(false);
    }
  }, [memorial, people.length, showForm]);

  const partnerRelOptions = useMemo(
    () => partnerRelationshipOptions(memorial?.gender),
    [memorial?.gender]
  );

  const tileContext = useMemo(() => {
    if (!selectedTileId || !memorial) return null;
    return getTileContext(selectedTileId, memorial, people);
  }, [selectedTileId, memorial, people]);

  const tileActions = tileContext ? availableActions(tileContext) : [];

  const treeLayoutKey = useMemo(() => {
    if (!memorial) return "tree";
    return familyTreeOrderKey(memorial, people);
  }, [memorial, people]);

  function handleTileClick(personId: string) {
    setHierarchySelectedIds((prev) =>
      toggleHierarchySelection(people, prev, personId)
    );
    setSelectedTileId(personId);
    setTileAction(null);
    setEditorMessage(null);
    setEditorEmail("");
    setEditorName("");
    setEditorIncludeChildren(true);
  }

  async function handleInviteEditor(rootPersonId: string, rootName: string) {
    const email = editorEmail.trim().toLowerCase();
    if (!email) {
      setError("Enter an email address for the invitation");
      return;
    }
    setEditorBusy(true);
    setError(null);
    setEditorMessage(null);
    try {
      const res = await api.invites.sendFamilyEditor(id, {
        email,
        rootPersonId,
        includeChildren: editorIncludeChildren,
        inviteeName: editorName.trim() || undefined,
      });
      setEditorMessage(
        `Invitation sent to ${email} to update ${rootName}${
          editorIncludeChildren ? " and their children" : ""
        }. Link: ${res.inviteLink}`
      );
      setEditorEmail("");
      setEditorName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invitation");
    } finally {
      setEditorBusy(false);
    }
  }

  function handleTileAddSaved() {
    setSelectedTileId(null);
    setTileAction(null);
    load();
  }

  function handleSiblingOrderSaved(personId: string, sortOrder: number) {
    setPeople((prev) =>
      prev.map((p) =>
        p.personId === personId ? { ...p, sortOrder } : p
      )
    );
    void load();
  }

  function handleMemorialOrderSaved(updated: Memorial) {
    setMemorial(updated);
    void load();
  }

  const nextOrder = useMemo(() => {
    const g = form.relationshipGroup;
    const list = groupLists[g].filter((p) => p.personId !== editingId);
    const orders = list.map((p) => p.sortOrder).filter((n): n is number => n != null);
    return orders.length > 0 ? Math.max(...orders) + 1 : list.length + 1;
  }, [form.relationshipGroup, groupLists, editingId]);

  async function handlePersonPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editingId) return;
    setPhotoUploading(true);
    setError(null);
    try {
      const { fileKey, uploadUrl } = await api.people.presignPhoto(id, editingId, {
        contentType: file.type || "image/jpeg",
        fileSize: file.size,
        fileExtension: fileExtension(file.name),
      });
      const put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/jpeg" },
      });
      if (!put.ok) throw new Error("Upload to storage failed");
      const updated = await api.people.confirmPhoto(id, editingId, fileKey);
      setEditingPhotoUrl(updated.photoUrl ?? null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload person photo");
    } finally {
      setPhotoUploading(false);
      e.target.value = "";
    }
  }

  function openEditForm(person: FamilyMember) {
    setEditingId(person.personId);
    setEditingPhotoUrl(person.photoUrl ?? null);
    setForm({
      fullName: person.fullName,
      relationshipLabel: person.relationship,
      relationshipGroup: person.relationshipGroup ?? "other",
      parentSide: person.parentSide ?? "",
      parentRole: person.parentRole ?? "",
      parentPersonId: person.parentPersonId ?? "",
      spousePersonId: person.spousePersonId ?? "",
      gender: person.gender ?? "",
      sortOrder: person.sortOrder != null ? String(person.sortOrder) : "",
      email: person.email ?? "",
      dateOfBirth: person.dateOfBirth ?? "",
      isLiving: person.isLiving,
      linkedMemorialId: person.linkedMemorialId ?? "",
      linkedMemorialSlug: person.linkedMemorialSlug ?? "",
    });
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const sortOrder = form.sortOrder
      ? Number(form.sortOrder)
      : nextOrder;
    const body = {
      fullName: form.fullName.trim(),
      relationshipLabel: form.relationshipLabel.trim(),
      relationshipGroup: form.relationshipGroup,
      parentSide: form.parentSide || undefined,
      parentRole: form.parentRole || undefined,
      parentPersonId: form.parentPersonId || undefined,
      spousePersonId: form.spousePersonId || undefined,
      gender: form.gender || undefined,
      sortOrder,
      email: form.email.trim() || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      isLiving: form.isLiving,
      linkedMemorialId: form.isLiving ? null : form.linkedMemorialId || null,
      linkedMemorialSlug: form.isLiving ? null : form.linkedMemorialSlug || null,
    };
    try {
      if (editingId) {
        await api.people.update(id, editingId, body);
      } else {
        await api.people.create(id, body);
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(personId: string) {
    if (!confirm("Remove this family member from the memorial?")) return;
    setError(null);
    try {
      await api.people.delete(id, personId);
      setSelectedIds((prev) => prev.filter((idToKeep) => idToKeep !== personId));
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  function toggleSelected(personId: string) {
    setSelectedIds((prev) =>
      prev.includes(personId)
        ? prev.filter((idToKeep) => idToKeep !== personId)
        : [...prev, personId]
    );
  }

  function toggleGroupSelected(group: RelationshipGroup) {
    const groupIds = groupLists[group].map((person) => person.personId);
    const allGroupSelected = groupIds.every((personId) =>
      selectedIds.includes(personId)
    );
    setSelectedIds((prev) => {
      if (allGroupSelected) {
        return prev.filter((personId) => !groupIds.includes(personId));
      }
      return [...new Set([...prev, ...groupIds])];
    });
  }

  function toggleAllSelected() {
    setSelectedIds((prev) =>
      prev.length === people.length ? [] : people.map((person) => person.personId)
    );
  }

  async function handleBulkDelete() {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    if (
      !confirm(
        count === 1
          ? "Remove this family member from the memorial?"
          : `Remove ${count} family members from the memorial?`
      )
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.people.bulkDelete(id, selectedIds);
      setSelectedIds([]);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove selected family members");
    } finally {
      setSaving(false);
    }
  }

  function moveInGroup(group: RelationshipGroup, index: number, direction: -1 | 1) {
    const list = moveItem(groupLists[group], index, direction);
    if (list === groupLists[group]) return;
    setGroupLists((prev) => ({ ...prev, [group]: list }));
    setOrderDirty((prev) => ({ ...prev, [group]: true }));
  }

  async function saveGroupOrder(group: RelationshipGroup) {
    setSaving(true);
    setError(null);
    try {
      await api.people.reorder(
        id,
        group,
        groupLists[group].map((p) => p.personId)
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save order");
    } finally {
      setSaving(false);
    }
  }

  async function handleExportTree() {
    setTransferBusy(true);
    setError(null);
    setTransferMessage(null);
    try {
      const tree = await api.people.exportTree(id);
      const blob = new Blob([JSON.stringify(tree, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug =
        memorial?.fullName
          ?.trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || id;
      a.href = url;
      a.download = `kalvettu-family-tree-${slug}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setTransferMessage(
        `Exported ${tree.people.length} family member${tree.people.length === 1 ? "" : "s"}. Import this file on another memorial to copy the tree.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export family tree");
    } finally {
      setTransferBusy(false);
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setTransferBusy(true);
    setError(null);
    setTransferMessage(null);
    try {
      const text = await file.text();
      let tree: FamilyTreeExport;
      try {
        tree = JSON.parse(text) as FamilyTreeExport;
      } catch {
        throw new Error("That file is not valid JSON");
      }
      if (tree.version !== 1 || !Array.isArray(tree.people)) {
        throw new Error("This does not look like a Kalvettu family tree export");
      }

      const sourceLabel = tree.sourceMemorial?.fullName || "another memorial";
      if (
        !window.confirm(
          `Import ${tree.people.length} family member${tree.people.length === 1 ? "" : "s"} from “${sourceLabel}”?`
        )
      ) {
        setTransferBusy(false);
        return;
      }

      let mode: "merge" | "replace" = "merge";
      if (people.length > 0) {
        mode = window.confirm(
          `This memorial already has ${people.length} people.\n\nOK = replace the current tree\nCancel = merge (keep existing and add imported)`
        )
          ? "replace"
          : "merge";
      }

      const result = await api.people.importTree(id, { tree, mode });
      setTransferMessage(
        `Imported ${result.imported} people (${result.mode}) from “${sourceLabel}”. Review relationship labels — they were written for the source memorial.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import family tree");
    } finally {
      setTransferBusy(false);
    }
  }

  return (
    <DashboardShell>
      <Link
        href="/dashboard/memorials"
        className="text-sm text-maroon-700 underline"
      >
        ← Back to memorials
      </Link>

      <MemorialAdminTabs memorialId={id} active="family" plan={memorial?.plan} />
      {memorial && (
        <p className="mb-3 text-sm text-stone-600">
          Family tree: {people.length} of {treeLimit} members
          {atTreeLimit ? " — upgrade to add more." : ""}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <SectionTitle
          title={memorial ? `Family — ${memorial.fullName}` : "Family tree"}
          subtitle="Row 1: both sets of parents · Row 2: memorial person & partner · Row 3+: children and their families"
        />
        {!showForm && !showWizard && !atTreeLimit && (
          <button
            type="button"
            onClick={() => {
              setShowForm(false);
              setShowWizard(true);
            }}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50"
          >
            Family tree setup
          </button>
        )}
      </div>

      <FamilyTransferPanel
        memorialId={id}
        targetFamily={people}
        peopleCount={people.length}
        transferBusy={transferBusy}
        handleExportTree={() => void handleExportTree()}
        importInputRef={importInputRef}
        handleImportFile={(e) => void handleImportFile(e)}
        handleImportedFromMemorial={async (message) => {
          setTransferMessage(message);
          setShowWizard(false);
          await load();
        }}
        transferMessage={transferMessage}
      />

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {showWizard && memorial && (
        <div className="mt-6">
          <FamilyTreeSetupWizard
            memorialId={id}
            memorial={memorial}
            members={people}
            onSaved={() => {
              setShowWizard(false);
              load();
            }}
            onCancel={
              people.length > 0
                ? () => setShowWizard(false)
                : undefined
            }
          />
        </div>
      )}

      {memorial && !showWizard && (
        <FamilyTreePanel
          id={id}
          memorial={memorial}
          people={people}
          treeLayoutKey={treeLayoutKey}
          selectedTileId={selectedTileId}
          hierarchySelectedIds={hierarchySelectedIds}
          handleTileClick={handleTileClick}
          tileContext={tileContext}
          handleMemorialOrderSaved={handleMemorialOrderSaved}
          handleSiblingOrderSaved={handleSiblingOrderSaved}
          openEditForm={openEditForm}
          setTileAction={setTileAction}
          allowFamilyInvites={allowFamilyInvites}
          editorEmail={editorEmail}
          setEditorEmail={setEditorEmail}
          editorName={editorName}
          setEditorName={setEditorName}
          editorIncludeChildren={editorIncludeChildren}
          setEditorIncludeChildren={setEditorIncludeChildren}
          editorBusy={editorBusy}
          handleInviteEditor={(rootPersonId, rootName) =>
            void handleInviteEditor(rootPersonId, rootName)
          }
          editorMessage={editorMessage}
          tileActions={tileActions}
          atTreeLimit={atTreeLimit}
          tileAction={tileAction}
          handleTileAddSaved={handleTileAddSaved}
        />
      )}

      {showForm && (
        <FamilyPersonForm
          memorialId={id}
          handleSubmit={handleSubmit}
          form={form}
          setForm={setForm}
          editingId={editingId}
          editingPhotoUrl={editingPhotoUrl}
          photoUploading={photoUploading}
          handlePersonPhotoChange={handlePersonPhotoChange}
          partnerRelOptions={partnerRelOptions}
          people={people}
          nextOrder={nextOrder}
          saving={saving}
          setShowForm={setShowForm}
          setEditingId={setEditingId}
          setEditingPhotoUrl={setEditingPhotoUrl}
        />
      )}

      {!memorial && !error ? (
        <p className="mt-8 text-stone-500">Loading…</p>
      ) : people.length === 0 && !showForm && !showWizard ? (
        <div className="mt-8 rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center sm:p-12">
          <p className="text-stone-600">No family members yet.</p>
          <button
            type="button"
            onClick={() => setShowWizard(true)}
            className="mt-4 rounded-lg bg-maroon-700 px-6 py-2 text-sm text-white"
          >
            Start family tree setup
          </button>
        </div>
      ) : !showWizard ? (
        <FamilyGroupedLists
          groupLists={groupLists}
          orderDirty={orderDirty}
          saving={saving}
          saveGroupOrder={(group) => void saveGroupOrder(group)}
          moveInGroup={moveInGroup}
          people={people}
          openEditForm={openEditForm}
          handleDelete={(personId) => void handleDelete(personId)}
          selectedIds={selectedIds}
          toggleSelected={toggleSelected}
          toggleGroupSelected={toggleGroupSelected}
          toggleAllSelected={toggleAllSelected}
          handleBulkDelete={() => void handleBulkDelete()}
        />
      ) : null}

      {memorial && (
        <p className="mt-8 text-sm text-stone-500">
          Order is kept on the public page but numbers are not shown —{" "}
          <Link
            href={`/memorial/${memorial.slug}#family`}
            className="text-maroon-700 underline"
          >
            /memorial/{memorial.slug}#family
          </Link>
        </p>
      )}
    </DashboardShell>
  );
}
