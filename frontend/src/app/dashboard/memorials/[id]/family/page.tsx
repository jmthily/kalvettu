"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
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
import { FamilyTreeTileForm } from "@/components/FamilyTreeTileForm";
import { FamilyMemberBirthOrderControl } from "@/components/FamilyMemberBirthOrderControl";
import { MemorialSiblingOrderControl } from "@/components/MemorialSiblingOrderControl";
import { MemorialAdminTabs } from "@/components/MemorialAdminTabs";
import { getPlan } from "@/lib/plans";
import type { FamilyMember, FamilyTreeExport, Memorial } from "@/lib/types";

type PersonFormData = {
  fullName: string;
  relationshipLabel: string;
  relationshipGroup: RelationshipGroup;
  parentSide: "" | "deceased" | "partner";
  parentRole: "" | "father" | "mother";
  parentPersonId: string;
  spousePersonId: string;
  gender: "" | "male" | "female" | "other";
  sortOrder: string;
  email: string;
  dateOfBirth: string;
  isLiving: boolean;
};

const emptyForm: PersonFormData = {
  fullName: "",
  relationshipLabel: "",
  relationshipGroup: "child",
  parentSide: "",
  parentRole: "",
  parentPersonId: "",
  spousePersonId: "",
  gender: "",
  sortOrder: "",
  email: "",
  dateOfBirth: "",
  isLiving: true,
};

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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load family");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const treeLimit = memorial
    ? getPlan(memorial.plan).maxFamilyTreeMembers
    : Number.POSITIVE_INFINITY;
  const atTreeLimit = people.length >= treeLimit;
  const allowFamilyInvites = memorial?.plan !== "free";

  useEffect(() => {
    if (memorial && people.length === 0 && !showForm) {
      setShowWizard(true);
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
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete");
    }
  }

  function moveInGroup(group: RelationshipGroup, index: number, direction: -1 | 1) {
    const list = [...groupLists[group]];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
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
    <div className="p-4 sm:p-6 lg:p-8">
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

      <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <h3 className="font-serif text-base text-maroon-800">
          Export / import family tree
        </h3>
        <p className="mt-1 text-sm text-stone-600">
          Download this tree as a JSON file, then import it on another memorial
          (for example a spouse created separately). Photos are not copied —
          relationship labels may need a quick edit after import.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={transferBusy}
            onClick={() => void handleExportTree()}
            className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
          >
            {transferBusy ? "Working…" : "Export tree"}
          </button>
          <button
            type="button"
            disabled={transferBusy}
            onClick={() => importInputRef.current?.click()}
            className="rounded-lg border border-maroon-300 px-4 py-2 text-sm text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            Import tree
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>
        {transferMessage && (
          <p className="mt-2 text-sm text-green-700">{transferMessage}</p>
        )}
      </div>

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
        <div className="mt-8">
          <h3 className="mb-4 font-serif text-lg text-maroon-800">
            Family tree — click a person to edit or add family
          </h3>
          <FamilyTreeView
            key={treeLayoutKey}
            memorial={memorial}
            members={people}
            interactive
            selectedId={selectedTileId}
            onTileClick={handleTileClick}
          />

          {tileContext && (
            <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
              <h4 className="font-serif text-base text-maroon-800">
                {tileContext.fullName}
              </h4>

              <div className="mt-3 space-y-3">
                {tileContext.role === "memorial" && memorial && (
                  <MemorialSiblingOrderControl
                    memorialId={id}
                    memorial={memorial}
                    onSaved={handleMemorialOrderSaved}
                  />
                )}

                {(tileContext.role === "sibling" ||
                  tileContext.role === "main_partner") &&
                  tileContext.member && (
                  <FamilyMemberBirthOrderControl
                    memorialId={id}
                    person={tileContext.member}
                    hint={
                      tileContext.role === "main_partner"
                        ? "Order among the partner's siblings (1 = eldest). Lower numbers appear left of the partner; higher appear right."
                        : undefined
                    }
                    onSaved={(sortOrder) =>
                      handleSiblingOrderSaved(tileContext.member!.personId, sortOrder)
                    }
                  />
                )}

                {tileContext.member && (
                  <button
                    type="button"
                    onClick={() => {
                      setTileAction(null);
                      openEditForm(tileContext.member!);
                    }}
                    className="text-sm text-maroon-700 underline"
                  >
                    Edit full details (name, relationship, living status…)
                  </button>
                )}

                {tileContext.member && allowFamilyInvites && (
                  <div className="rounded-lg border border-stone-100 bg-stone-50 p-3">
                    <p className="text-sm font-medium text-maroon-800">
                      Invite someone to update {tileContext.fullName}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      Example: invite a cousin by email so they can update their
                      mum’s details{editorIncludeChildren ? " and children" : ""}.
                      Children must be linked with “parent” on the tree.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <FormInput
                        label="Invitee email"
                        type="email"
                        value={editorEmail}
                        onChange={(e) => setEditorEmail(e.target.value)}
                        required
                      />
                      <FormInput
                        label="Invitee name (optional)"
                        value={editorName}
                        onChange={(e) => setEditorName(e.target.value)}
                      />
                    </div>
                    <label className="mt-2 flex items-center gap-2 text-sm text-stone-700">
                      <input
                        type="checkbox"
                        checked={editorIncludeChildren}
                        onChange={(e) => setEditorIncludeChildren(e.target.checked)}
                      />
                      Also allow editing their children
                    </label>
                    <button
                      type="button"
                      disabled={editorBusy}
                      onClick={() =>
                        void handleInviteEditor(
                          tileContext.member!.personId,
                          tileContext.fullName
                        )
                      }
                      className="mt-3 rounded-lg bg-maroon-700 px-3 py-1.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
                    >
                      {editorBusy ? "Sending…" : "Send invite by email"}
                    </button>
                    {editorMessage && (
                      <p className="mt-2 break-all text-xs text-green-700">
                        {editorMessage}
                      </p>
                    )}
                  </div>
                )}

                {tileContext.role === "memorial" && (
                  <Link
                    href={`/dashboard/memorials/${id}/edit`}
                    className="block text-sm text-maroon-700 underline"
                  >
                    Edit memorial profile (photo, biography…)
                  </Link>
                )}
              </div>

              {tileActions.length > 0 && !atTreeLimit && (
                <>
                  <p className="mt-5 text-xs font-medium uppercase tracking-wider text-stone-400">
                    Add family
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {tileActions.map((action) => (
                      <button
                        key={action}
                        type="button"
                        onClick={() => setTileAction(action)}
                        className={`rounded-lg px-4 py-2 text-sm ${
                          tileAction === action
                            ? "bg-maroon-700 text-white"
                            : "border border-maroon-300 text-maroon-800 hover:bg-maroon-50"
                        }`}
                      >
                        {action === "partner"
                          ? "Add partner"
                          : action === "child"
                            ? "Add child"
                            : "Add sibling"}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {tileActions.length === 0 && tileContext.role === "parent" && (
                <p className="mt-3 text-sm text-stone-500">
                  Add parents via Family tree setup. Use other tiles to add
                  partners, children, or siblings.
                </p>
              )}

              {tileAction && tileContext && (
                <FamilyTreeTileForm
                  memorialId={id}
                  memorial={memorial}
                  members={people}
                  action={tileAction}
                  context={tileContext}
                  onSaved={handleTileAddSaved}
                  onCancel={() => setTileAction(null)}
                />
              )}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 max-w-lg space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <h3 className="font-serif text-lg text-maroon-800">Edit family member</h3>
          <div className="space-y-1.5">
            <label htmlFor="relationship-group" className="block text-sm font-medium text-stone-700">
              Family group
            </label>
            <select
              id="relationship-group"
              value={form.relationshipGroup}
              onChange={(e) =>
                setForm({
                  ...form,
                  relationshipGroup: e.target.value as RelationshipGroup,
                  sortOrder: "",
                })
              }
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              {RELATIONSHIP_GROUPS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <FormInput
            label="Full name"
            name="full_name"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
          {editingId ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-stone-700">Photo</p>
              <div className="flex items-center gap-3">
                {editingPhotoUrl ? (
                  <div className="relative h-16 w-16 overflow-hidden rounded-full ring-2 ring-gold-200">
                    <Image
                      src={editingPhotoUrl}
                      alt={form.fullName || "Family member"}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-maroon-100 font-serif text-xl text-maroon-700">
                    {(form.fullName || "?").charAt(0).toUpperCase()}
                  </div>
                )}
                <label className="cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50">
                  {photoUploading ? "Uploading…" : editingPhotoUrl ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    disabled={photoUploading}
                    onChange={handlePersonPhotoChange}
                  />
                </label>
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-500">
              Save this person first, then edit them to add a photo.
            </p>
          )}
          {form.relationshipGroup === "spouse" && !form.spousePersonId ? (
            <div className="space-y-1.5">
              <label htmlFor="spouse-rel-pick" className="block text-sm font-medium text-stone-700">
                Relationship to memorial person
              </label>
              <select
                id="spouse-rel-pick"
                value={
                  partnerRelOptions.some((o) => o.value === form.relationshipLabel)
                    ? form.relationshipLabel
                    : partnerRelOptions[0]?.value ?? "Spouse"
                }
                onChange={(e) =>
                  setForm({ ...form, relationshipLabel: e.target.value })
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
              >
                {partnerRelOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <FormInput
              label="Relationship label"
              name="relationship"
              required
              value={form.relationshipLabel}
              onChange={(e) =>
                setForm({ ...form, relationshipLabel: e.target.value })
              }
              placeholder={
                form.relationshipGroup === "parent"
                  ? "e.g. Father, Mother, Appa, Amma"
                  : "e.g. Son, Daughter, Anna, Akka"
              }
            />
          )}
          {form.relationshipGroup === "parent" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="parent-side" className="block text-sm font-medium text-stone-700">
                  Whose parent?
                </label>
                <select
                  id="parent-side"
                  value={form.parentSide}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      parentSide: e.target.value as PersonFormData["parentSide"],
                    })
                  }
                  className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
                >
                  <option value="">Select…</option>
                  <option value="deceased">Memorial person&apos;s parent</option>
                  <option value="partner">Partner&apos;s parent</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="parent-role" className="block text-sm font-medium text-stone-700">
                  Role
                </label>
                <select
                  id="parent-role"
                  value={form.parentRole}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      parentRole: e.target.value as PersonFormData["parentRole"],
                    })
                  }
                  className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
                >
                  <option value="">Select…</option>
                  <option value="father">Father</option>
                  <option value="mother">Mother</option>
                </select>
              </div>
            </div>
          )}
          {(form.relationshipGroup === "child" ||
            (form.relationshipGroup === "spouse" && form.parentPersonId)) && (
            <div className="space-y-1.5">
              <label htmlFor="parent-person" className="block text-sm font-medium text-stone-700">
                {form.relationshipGroup === "child"
                  ? "Parent (leave blank for memorial couple's children)"
                  : "Linked to person"}
              </label>
              <select
                id="parent-person"
                value={form.parentPersonId}
                onChange={(e) =>
                  setForm({ ...form, parentPersonId: e.target.value })
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
              >
                <option value="">
                  {form.relationshipGroup === "child"
                    ? "Memorial person & partner (main row)"
                    : "None"}
                </option>
                {people.map((p) => (
                  <option key={p.personId} value={p.personId}>
                    {p.fullName} ({p.relationship})
                  </option>
                ))}
              </select>
            </div>
          )}
          {form.relationshipGroup === "spouse" && (
            <div className="space-y-1.5">
              <label htmlFor="spouse-person" className="block text-sm font-medium text-stone-700">
                Partner of (for child&apos;s spouse)
              </label>
              <select
                id="spouse-person"
                value={form.spousePersonId}
                onChange={(e) =>
                  setForm({ ...form, spousePersonId: e.target.value })
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
              >
                <option value="">Memorial person (main partner)</option>
                {people
                  .filter((p) => p.relationshipGroup === "child")
                  .map((p) => (
                    <option key={p.personId} value={p.personId}>
                      {p.fullName} ({p.relationship})
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="person-gender" className="block text-sm font-medium text-stone-700">
              Gender (optional)
            </label>
            <select
              id="person-gender"
              value={form.gender}
              onChange={(e) =>
                setForm({
                  ...form,
                  gender: e.target.value as PersonFormData["gender"],
                })
              }
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              <option value="">Not specified</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
          <FormInput
            label="Order in group"
            name="sort_order"
            type="number"
            min={1}
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            placeholder={String(nextOrder)}
          />
          <p className="-mt-2 text-xs text-stone-500">
            {orderHintFor(form.relationshipGroup)}. Leave blank to add at the end (#{nextOrder}).
          </p>
          <FormInput
            label="Email (optional)"
            name="email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <FormInput
            label="Date of birth (optional)"
            name="date_of_birth"
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={form.isLiving}
              onChange={(e) => setForm({ ...form, isLiving: e.target.checked })}
            />
            Living
          </label>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
            >
              {saving ? "Saving…" : editingId ? "Save changes" : "Add"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
                setEditingPhotoUrl(null);
                setForm(emptyForm);
              }}
              className="w-full rounded-lg border border-stone-300 px-4 py-2.5 text-sm text-stone-600 sm:w-auto sm:py-2"
            >
              Cancel
            </button>
          </div>
        </form>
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
        <div className="mt-8 space-y-10">
          {RELATIONSHIP_GROUPS.map((group) => {
            const members = groupLists[group.value];
            if (members.length === 0) return null;
            return (
              <section key={group.value}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-lg text-maroon-800">
                    {group.label} ({members.length})
                  </h3>
                  <div className="flex gap-2">
                    {orderDirty[group.value] && members.length > 1 && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => saveGroupOrder(group.value)}
                        className="rounded-lg bg-maroon-700 px-3 py-1.5 text-xs text-white hover:bg-maroon-800 disabled:opacity-50"
                      >
                        Save order
                      </button>
                    )}
                  </div>
                </div>
                <ul className="mt-4 space-y-3">
                  {members.map((p, index) => (
                    <li
                      key={p.personId}
                      className="flex items-start gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
                    >
                      {members.length > 1 && (
                        <div className="flex shrink-0 flex-col gap-1 pt-1">
                          <button
                            type="button"
                            aria-label="Move up"
                            disabled={index === 0 || saving}
                            onClick={() => moveInGroup(group.value, index, -1)}
                            className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            disabled={index === members.length - 1 || saving}
                            onClick={() => moveInGroup(group.value, index, 1)}
                            className="rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-600 hover:bg-cream-50 disabled:opacity-30"
                          >
                            ↓
                          </button>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <p className="font-medium text-maroon-800">{p.fullName}</p>
                          <span className="text-xs text-stone-400">
                            #{p.sortOrder ?? index + 1} in group
                          </span>
                        </div>
                        <p className="text-sm text-stone-500">{p.relationship}</p>
                        {(p.parentSide || p.parentRole) && (
                          <p className="text-xs text-stone-400">
                            {p.parentSide === "partner" ? "Partner's" : "Memorial's"}{" "}
                            {p.parentRole ?? "parent"}
                          </p>
                        )}
                        {p.parentPersonId && (
                          <p className="text-xs text-stone-400">
                            Child of{" "}
                            {people.find((x) => x.personId === p.parentPersonId)?.fullName ??
                              "linked parent"}
                          </p>
                        )}
                        {!p.isLiving && (
                          <span className="mt-1 inline-block text-xs text-stone-400">
                            In memory
                          </span>
                        )}
                        {p.email && (
                          <p className="mt-1 text-xs text-stone-400">{p.email}</p>
                        )}
                        <div className="mt-3 flex gap-3">
                          <button
                            type="button"
                            onClick={() => openEditForm(p)}
                            className="text-sm text-maroon-700 underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.personId)}
                            className="text-sm text-stone-500 underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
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
    </div>
  );
}
