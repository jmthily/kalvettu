"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import {
  childPartnerRelationshipOptions,
  childRelationshipOptionsForContext,
  defaultPartnerRelationship,
  partnerRelationshipOptions,
  siblingPartnerRelationshipOptions,
  siblingRelationshipOptions,
  type TreeAddAction,
  type TreeTileContext,
} from "@/lib/family-setup-options";
import { suggestNewSiblingOrder, resolveMemorialSiblingOrder } from "@/lib/family-sibling-order";
import type { FamilyMember, Memorial } from "@/lib/types";

type Props = {
  memorialId: string;
  memorial: Memorial;
  members: FamilyMember[];
  action: TreeAddAction;
  context: TreeTileContext;
  onSaved: () => void;
  onCancel: () => void;
};

function resolveChildParentId(
  ctx: TreeTileContext,
  action: TreeAddAction
): string | undefined {
  if (action !== "child") return undefined;
  if (ctx.role === "memorial" || ctx.role === "main_partner") return undefined;
  if (ctx.role === "child" || ctx.role === "sibling") return ctx.personId;
  if (ctx.role === "child_partner") return ctx.childParentId;
  return undefined;
}

export function FamilyTreeTileForm({
  memorialId,
  memorial,
  members,
  action,
  context,
  onSaved,
  onCancel,
}: Props) {
  const relOptions = useMemo(() => {
    if (action === "partner") {
      if (context.role === "memorial") {
        return partnerRelationshipOptions(memorial.gender);
      }
      if (context.role === "sibling" && context.member) {
        return siblingPartnerRelationshipOptions(context.member);
      }
      if (context.member) {
        return childPartnerRelationshipOptions(context.member);
      }
      return partnerRelationshipOptions(memorial.gender);
    }
    if (action === "child") return childRelationshipOptionsForContext(context, members);
    return siblingRelationshipOptions(context.role);
  }, [action, context, memorial.gender, members]);

  const defaultRel = useMemo(() => {
    if (action === "partner") {
      if (context.role === "memorial") {
        return defaultPartnerRelationship(memorial.gender);
      }
      if (context.role === "sibling" && context.member) {
        return siblingPartnerRelationshipOptions(context.member)[0]?.value ?? "Spouse";
      }
      return relOptions[0]?.value ?? "Spouse";
    }
    return relOptions[0]?.value ?? "Son";
  }, [action, context.role, memorial.gender, relOptions]);

  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState(defaultRel);
  const [sortOrder, setSortOrder] = useState(() =>
    action === "sibling" &&
    (context.role === "memorial" || context.role === "main_partner")
      ? String(suggestNewSiblingOrder(memorial, members))
      : ""
  );
  const [isLiving, setIsLiving] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const actionLabel =
    action === "partner"
      ? "Add partner"
      : action === "child"
        ? "Add child"
        : "Add sibling";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    setError(null);

    try {
      if (action === "partner") {
        await api.people.create(memorialId, {
          fullName: fullName.trim(),
          relationshipLabel: relationship,
          relationshipGroup: "spouse",
          spousePersonId:
            context.role === "memorial" ? undefined : context.personId,
          sortOrder: 1,
          isLiving,
          gender:
            context.role === "child" && context.member?.gender === "male"
              ? "female"
              : context.role === "child" && context.member?.gender === "female"
                ? "male"
                : undefined,
        });
      } else if (action === "child") {
        await api.people.create(memorialId, {
          fullName: fullName.trim(),
          relationshipLabel: relationship,
          relationshipGroup: "child",
          parentPersonId: resolveChildParentId(context, action),
          sortOrder: 1,
          isLiving,
        });
      } else {
        if (context.role === "memorial" || context.role === "main_partner") {
          const order = sortOrder ? Number(sortOrder) : undefined;
          await api.people.create(memorialId, {
            fullName: fullName.trim(),
            relationshipLabel: relationship,
            relationshipGroup: "sibling",
            parentSide: context.role === "main_partner" ? "partner" : "deceased",
            sortOrder: order,
            isLiving,
          });
        } else {
          await api.people.create(memorialId, {
            fullName: fullName.trim(),
            relationshipLabel: relationship,
            relationshipGroup: "child",
            parentPersonId: context.childParentId,
            sortOrder: 1,
            isLiving,
          });
        }
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  const parentHint =
    action === "child"
      ? context.role === "memorial" || context.role === "main_partner"
        ? `Child of ${memorial.fullName} & partner (shown below them)`
        : context.role === "sibling"
          ? `Child of ${context.fullName} (shown when hovering that sibling on the tree)`
          : `Child of ${context.fullName} (shown below ${context.fullName}'s row)`
      : action === "partner"
        ? `Partner on the same row as ${context.fullName}`
        : context.role === "memorial"
          ? `Sibling of ${memorial.fullName} — use birth order: lower than memorial's (${resolveMemorialSiblingOrder(memorial)}) for left, higher for right`
          : context.role === "main_partner"
            ? `Sibling of the partner — shown on the partner row; their children appear on hover`
            : `Sibling of ${context.fullName} (same row)`;

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-4 space-y-3 rounded-lg border border-maroon-200 bg-maroon-50/30 p-4"
    >
      <h4 className="font-medium text-maroon-800">
        {actionLabel} for {context.fullName}
      </h4>
      <p className="text-xs text-stone-600">{parentHint}</p>
      <FormInput
        label="Full name"
        name="tile_full_name"
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        required
      />
      <div className="space-y-1.5">
        <label htmlFor="tile-rel" className="block text-sm font-medium text-stone-700">
          Relationship
        </label>
        <select
          id="tile-rel"
          value={relationship}
          onChange={(e) => setRelationship(e.target.value)}
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5"
        >
          {relOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {action === "sibling" &&
        (context.role === "memorial" || context.role === "main_partner") && (
        <FormInput
          label="Birth order in family"
          name="tile_sort_order"
          type="number"
          min={1}
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          required
        />
      )}
      {action === "sibling" && context.role === "memorial" && (
        <p className="-mt-1 text-xs text-stone-500">
          1 = eldest. Memorial person is order {resolveMemorialSiblingOrder(memorial)}.
          Siblings with a lower number appear left; higher numbers appear right.
        </p>
      )}
      {action === "sibling" && context.role === "main_partner" && (
        <p className="-mt-1 text-xs text-stone-500">
          1 = eldest among the partner&apos;s siblings. Lower numbers appear left of the partner.
        </p>
      )}
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          checked={isLiving}
          onChange={(e) => setIsLiving(e.target.checked)}
        />
        Living
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="w-full rounded-lg border border-stone-300 px-4 py-2.5 text-sm text-stone-600 sm:w-auto sm:py-2"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
