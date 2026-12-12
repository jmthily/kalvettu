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

type ChildDraftRow = {
  key: string;
  fullName: string;
  relationship: string;
  sortOrder: string;
  isLiving: boolean;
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

/** Next birth order among children of the same parent (1 = eldest). */
function suggestNextChildOrder(
  members: FamilyMember[],
  parentPersonId: string | undefined
): number {
  const siblings = members.filter(
    (m) =>
      m.relationshipGroup === "child" &&
      (parentPersonId
        ? m.parentPersonId === parentPersonId
        : !m.parentPersonId)
  );
  const orders = siblings
    .map((m) => m.sortOrder)
    .filter((n): n is number => n != null && n > 0);
  return orders.length > 0 ? Math.max(...orders) + 1 : 1;
}

function newRowKey() {
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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

  const childParentId = useMemo(
    () => resolveChildParentId(context, action),
    [context, action]
  );

  const suggestedChildOrder = useMemo(
    () => suggestNextChildOrder(members, childParentId),
    [members, childParentId]
  );

  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState(defaultRel);
  const [sortOrder, setSortOrder] = useState(() => {
    if (action !== "sibling") return "";
    if (context.role === "memorial" || context.role === "main_partner") {
      return String(suggestNewSiblingOrder(memorial, members));
    }
    if (context.role === "child" || context.role === "child_partner") {
      return String(suggestNextChildOrder(members, context.childParentId));
    }
    return "";
  });
  const [isLiving, setIsLiving] = useState(true);
  const [childRows, setChildRows] = useState<ChildDraftRow[]>(() => [
    {
      key: newRowKey(),
      fullName: "",
      relationship: defaultRel,
      sortOrder: String(suggestedChildOrder),
      isLiving: true,
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const actionLabel =
    action === "partner"
      ? "Add partner"
      : action === "child"
        ? "Add children"
        : "Add sibling";

  function updateChildRow(key: string, patch: Partial<ChildDraftRow>) {
    setChildRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  }

  function addChildRow() {
    setChildRows((prev) => {
      const usedOrders = prev
        .map((r) => Number(r.sortOrder))
        .filter((n) => Number.isFinite(n) && n > 0);
      const nextOrder =
        usedOrders.length > 0
          ? Math.max(...usedOrders, suggestedChildOrder - 1) + 1
          : suggestedChildOrder;
      return [
        ...prev,
        {
          key: newRowKey(),
          fullName: "",
          relationship: defaultRel,
          sortOrder: String(nextOrder),
          isLiving: true,
        },
      ];
    });
  }

  function removeChildRow(key: string) {
    setChildRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.key !== key)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      if (action === "partner") {
        if (!fullName.trim()) {
          setError("Enter a name.");
          setSaving(false);
          return;
        }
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
        const rows = childRows
          .map((row) => ({
            ...row,
            fullName: row.fullName.trim(),
            order: Number(row.sortOrder),
          }))
          .filter((row) => row.fullName.length > 0);

        if (rows.length === 0) {
          setError("Enter at least one child's name.");
          setSaving(false);
          return;
        }
        for (const row of rows) {
          if (!Number.isFinite(row.order) || row.order < 1) {
            setError(`Birth order for "${row.fullName}" must be 1 or higher (1 = eldest).`);
            setSaving(false);
            return;
          }
        }

        for (const row of rows) {
          await api.people.create(memorialId, {
            fullName: row.fullName,
            relationshipLabel: row.relationship,
            relationshipGroup: "child",
            parentPersonId: childParentId,
            sortOrder: row.order,
            isLiving: row.isLiving,
          });
        }
      } else {
        if (!fullName.trim()) {
          setError("Enter a name.");
          setSaving(false);
          return;
        }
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
          const order = sortOrder ? Number(sortOrder) : suggestNextChildOrder(
            members,
            context.childParentId
          );
          await api.people.create(memorialId, {
            fullName: fullName.trim(),
            relationshipLabel: relationship,
            relationshipGroup: "child",
            parentPersonId: context.childParentId,
            sortOrder: order,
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
        ? `Children of ${memorial.fullName} & partner (shown below them). Add several at once and set birth order (1 = eldest).`
        : context.role === "sibling"
          ? `Children of ${context.fullName} (shown when hovering that sibling on the tree). Add several at once with birth order.`
          : `Children of ${context.fullName}. Add several at once and set birth order (1 = eldest).`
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

      {action === "child" ? (
        <div className="space-y-3">
          {childRows.map((row, index) => (
            <div
              key={row.key}
              className="space-y-2 rounded-lg border border-stone-200 bg-white p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-stone-600">
                  Child {index + 1}
                </p>
                {childRows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeChildRow(row.key)}
                    className="text-xs text-red-700 underline hover:text-red-800"
                  >
                    Remove
                  </button>
                )}
              </div>
              <FormInput
                label="Full name"
                name={`child_name_${row.key}`}
                value={row.fullName}
                onChange={(e) =>
                  updateChildRow(row.key, { fullName: e.target.value })
                }
                required={index === 0}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`child-rel-${row.key}`}
                    className="block text-sm font-medium text-stone-700"
                  >
                    Relationship
                  </label>
                  <select
                    id={`child-rel-${row.key}`}
                    value={row.relationship}
                    onChange={(e) =>
                      updateChildRow(row.key, { relationship: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5"
                  >
                    {relOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <FormInput
                  label="Birth order (1 = eldest)"
                  name={`child_order_${row.key}`}
                  type="number"
                  min={1}
                  value={row.sortOrder}
                  onChange={(e) =>
                    updateChildRow(row.key, { sortOrder: e.target.value })
                  }
                  required
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-stone-700">
                <input
                  type="checkbox"
                  checked={row.isLiving}
                  onChange={(e) =>
                    updateChildRow(row.key, { isLiving: e.target.checked })
                  }
                />
                Living
              </label>
            </div>
          ))}
          <button
            type="button"
            onClick={addChildRow}
            className="w-full rounded-lg border border-dashed border-maroon-300 bg-white px-3 py-2 text-sm font-medium text-maroon-800 hover:bg-maroon-50"
          >
            + Add another child
          </button>
          <p className="text-xs text-stone-500">
            Birth order controls left-to-right order on the tree (1 = eldest). Empty name rows are skipped on save.
          </p>
        </div>
      ) : (
        <>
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
            (context.role === "memorial" ||
              context.role === "main_partner" ||
              context.role === "child" ||
              context.role === "child_partner") && (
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
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-maroon-700 px-4 py-2.5 text-sm text-white hover:bg-maroon-800 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {(() => {
            if (saving) return "Saving…";
            if (action !== "child") return "Save";
            const n = childRows.filter((r) => r.fullName.trim()).length;
            if (n <= 0) return "Save children";
            return n === 1 ? "Save 1 child" : `Save ${n} children`;
          })()}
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
