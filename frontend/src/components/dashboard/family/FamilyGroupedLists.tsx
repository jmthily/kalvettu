"use client";

import { RELATIONSHIP_GROUPS, type RelationshipGroup } from "@/lib/family-groups";
import type { FamilyMember } from "@/lib/types";
import { MoveButtons } from "@/components/ui/MoveButtons";

export type FamilyGroupedListsProps = {
  groupLists: Record<RelationshipGroup, FamilyMember[]>;
  orderDirty: Partial<Record<RelationshipGroup, boolean>>;
  saving: boolean;
  saveGroupOrder: (group: RelationshipGroup) => void;
  moveInGroup: (group: RelationshipGroup, index: number, direction: -1 | 1) => void;
  people: FamilyMember[];
  openEditForm: (person: FamilyMember) => void;
  handleDelete: (personId: string) => void;
  selectedIds: string[];
  toggleSelected: (personId: string) => void;
  toggleGroupSelected: (group: RelationshipGroup) => void;
  toggleAllSelected: () => void;
  handleBulkDelete: () => void;
};

export function FamilyGroupedLists({
  groupLists,
  orderDirty,
  saving,
  saveGroupOrder,
  moveInGroup,
  people,
  openEditForm,
  handleDelete,
  selectedIds,
  toggleSelected,
  toggleGroupSelected,
  toggleAllSelected,
  handleBulkDelete,
}: FamilyGroupedListsProps) {
  const selected = new Set(selectedIds);
  const allSelected = people.length > 0 && selectedIds.length === people.length;

  return (
        <div className="mt-8 space-y-10">
          {people.length > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAllSelected}
                  disabled={saving}
                />
                Select all family members
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-stone-500">
                  {selectedIds.length === 0
                    ? "Select members to remove several at once."
                    : `${selectedIds.length} selected`}
                </p>
                <button
                  type="button"
                  disabled={saving || selectedIds.length === 0}
                  onClick={handleBulkDelete}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-800 hover:bg-red-100 disabled:opacity-50"
                >
                  Remove selected
                </button>
              </div>
            </div>
          )}
          {RELATIONSHIP_GROUPS.map((group) => {
            const members = groupLists[group.value];
            if (members.length === 0) return null;
            const groupSelected = members.every((member) =>
              selected.has(member.personId)
            );
            return (
              <section key={group.value}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-serif text-lg text-maroon-800">
                      {group.label} ({members.length})
                    </h3>
                    <label className="flex items-center gap-2 text-xs text-stone-600">
                      <input
                        type="checkbox"
                        checked={groupSelected}
                        onChange={() => toggleGroupSelected(group.value)}
                        disabled={saving}
                      />
                      Select group
                    </label>
                  </div>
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
                      <label className="mt-1 flex shrink-0 items-center">
                        <input
                          type="checkbox"
                          checked={selected.has(p.personId)}
                          onChange={() => toggleSelected(p.personId)}
                          disabled={saving}
                          aria-label={`Select ${p.fullName}`}
                        />
                      </label>
                      {members.length > 1 && (
                        <MoveButtons
                          label={p.fullName}
                          index={index}
                          count={members.length}
                          disabled={saving}
                          upAriaLabel="Move up"
                          downAriaLabel="Move down"
                          className="flex shrink-0 flex-col gap-1 pt-1"
                          onMove={(direction) =>
                            moveInGroup(group.value, index, direction)
                          }
                        />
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
                            {p.linkedMemorialSlug
                              ? ` · memorial /${p.linkedMemorialSlug}`
                              : ""}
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
  );
}
