"use client";

import Link from "next/link";
import { FormInput } from "@/components/FormInput";
import { FamilyTreeView } from "@/components/FamilyTreeView";
import { FamilyTreeSelectionToolbar } from "@/components/FamilyTreeSelectionToolbar";
import { FamilyTreeTileForm } from "@/components/FamilyTreeTileForm";
import { FamilyMemberBirthOrderControl } from "@/components/FamilyMemberBirthOrderControl";
import { MemorialSiblingOrderControl } from "@/components/MemorialSiblingOrderControl";
import type { TreeAddAction, TreeTileContext } from "@/lib/family-setup-options";
import type { FamilyMember, Memorial } from "@/lib/types";
import type { Dispatch, SetStateAction } from "react";

export type FamilyTreePanelProps = {
  id: string;
  memorial: Memorial;
  people: FamilyMember[];
  treeLayoutKey: string;
  selectedTileId: string | null;
  hierarchySelectedIds: string[];
  handleTileClick: (personId: string) => void;
  tileContext: TreeTileContext | null;
  handleMemorialOrderSaved: (updated: Memorial) => void;
  handleSiblingOrderSaved: (personId: string, sortOrder: number) => void;
  openEditForm: (person: FamilyMember) => void;
  setTileAction: Dispatch<SetStateAction<TreeAddAction | null>>;
  allowFamilyInvites: boolean;
  editorEmail: string;
  setEditorEmail: Dispatch<SetStateAction<string>>;
  editorName: string;
  setEditorName: Dispatch<SetStateAction<string>>;
  editorIncludeChildren: boolean;
  setEditorIncludeChildren: Dispatch<SetStateAction<boolean>>;
  editorBusy: boolean;
  handleInviteEditor: (rootPersonId: string, rootName: string) => void;
  editorMessage: string | null;
  tileActions: TreeAddAction[];
  atTreeLimit: boolean;
  tileAction: TreeAddAction | null;
  handleTileAddSaved: () => void;
};

export function FamilyTreePanel({
  id,
  memorial,
  people,
  treeLayoutKey,
  selectedTileId,
  hierarchySelectedIds,
  handleTileClick,
  tileContext,
  handleMemorialOrderSaved,
  handleSiblingOrderSaved,
  openEditForm,
  setTileAction,
  allowFamilyInvites,
  editorEmail,
  setEditorEmail,
  editorName,
  setEditorName,
  editorIncludeChildren,
  setEditorIncludeChildren,
  editorBusy,
  handleInviteEditor,
  editorMessage,
  tileActions,
  atTreeLimit,
  tileAction,
  handleTileAddSaved,
}: FamilyTreePanelProps) {

  return (
        <div className="mt-8">
          <h3 className="mb-4 font-serif text-lg text-maroon-800">
            Family tree — click to select a branch, edit, or add family
          </h3>
          <FamilyTreeSelectionToolbar
            memorial={memorial}
            members={people}
            selectedIds={hierarchySelectedIds}
          />
          <FamilyTreeView
            key={treeLayoutKey}
            memorial={memorial}
            members={people}
            interactive
            selectedId={selectedTileId}
            selectedIds={hierarchySelectedIds}
            dimUnselected={hierarchySelectedIds.length > 0}
            interactiveHint="Select branch"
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

                {tileContext.member &&
                  !tileContext.member.isLiving &&
                  tileContext.member.linkedMemorialSlug && (
                    <Link
                      href={`/memorial/${tileContext.member.linkedMemorialSlug}`}
                      className="block text-sm text-maroon-700 underline"
                    >
                      Open {tileContext.fullName}&apos;s memorial
                    </Link>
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
                            : action === "sibling"
                              ? "Add sibling"
                              : "Add children and siblings"}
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
  );
}
