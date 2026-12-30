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
}: FamilyGroupedListsProps) {

  return (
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
