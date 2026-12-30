"use client";

import Image from "next/image";
import { FormInput } from "@/components/FormInput";
import {
  RELATIONSHIP_GROUPS,
  orderHintFor,
  type RelationshipGroup,
} from "@/lib/family-groups";
import type { PartnerRelationshipOption } from "@/lib/family-setup-options";
import type { FamilyMember } from "@/lib/types";
import type { Dispatch, SetStateAction } from "react";
import { emptyForm, type PersonFormData } from "@/components/dashboard/family/person-form";
import { MemorialLinkPicker } from "@/components/dashboard/family/MemorialLinkPicker";
import { SearchableSelect } from "@/components/SearchableSelect";

export type FamilyPersonFormProps = {
  memorialId: string;
  handleSubmit: (e: React.FormEvent) => void;
  form: PersonFormData;
  setForm: Dispatch<SetStateAction<PersonFormData>>;
  editingId: string | null;
  editingPhotoUrl: string | null;
  photoUploading: boolean;
  handlePersonPhotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  partnerRelOptions: PartnerRelationshipOption[];
  people: FamilyMember[];
  nextOrder: number;
  saving: boolean;
  setShowForm: Dispatch<SetStateAction<boolean>>;
  setEditingId: Dispatch<SetStateAction<string | null>>;
  setEditingPhotoUrl: Dispatch<SetStateAction<string | null>>;
};

export function FamilyPersonForm({
  memorialId,
  handleSubmit,
  form,
  setForm,
  editingId,
  editingPhotoUrl,
  photoUploading,
  handlePersonPhotoChange,
  partnerRelOptions,
  people,
  nextOrder,
  saving,
  setShowForm,
  setEditingId,
  setEditingPhotoUrl,
}: FamilyPersonFormProps) {

  return (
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
              <SearchableSelect
                id="parent-person"
                value={form.parentPersonId}
                onChange={(parentPersonId) =>
                  setForm({ ...form, parentPersonId })
                }
                searchPlaceholder="Search family members…"
                emptyOption={{
                  value: "",
                  label:
                    form.relationshipGroup === "child"
                      ? "Memorial person & partner (main row)"
                      : "None",
                }}
                options={people.map((p) => ({
                  value: p.personId,
                  label: `${p.fullName} (${p.relationship})`,
                }))}
              />
            </div>
          )}
          {form.relationshipGroup === "spouse" && (
            <div className="space-y-1.5">
              <label htmlFor="spouse-person" className="block text-sm font-medium text-stone-700">
                Partner of (for child&apos;s spouse)
              </label>
              <SearchableSelect
                id="spouse-person"
                value={form.spousePersonId}
                onChange={(spousePersonId) =>
                  setForm({ ...form, spousePersonId })
                }
                searchPlaceholder="Search children…"
                emptyOption={{
                  value: "",
                  label: "Memorial person (main partner)",
                }}
                options={people
                  .filter((p) => p.relationshipGroup === "child")
                  .map((p) => ({
                    value: p.personId,
                    label: `${p.fullName} (${p.relationship})`,
                  }))}
              />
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
              onChange={(e) =>
                setForm({
                  ...form,
                  isLiving: e.target.checked,
                  linkedMemorialId: e.target.checked ? "" : form.linkedMemorialId,
                  linkedMemorialSlug: e.target.checked
                    ? ""
                    : form.linkedMemorialSlug,
                })
              }
            />
            Living
          </label>
          <MemorialLinkPicker
            memorialId={memorialId}
            fullName={form.fullName}
            isLiving={form.isLiving}
            linkedMemorialId={form.linkedMemorialId}
            linkedMemorialSlug={form.linkedMemorialSlug}
            onChange={(link) =>
              setForm({
                ...form,
                linkedMemorialId: link.linkedMemorialId ?? "",
                linkedMemorialSlug: link.linkedMemorialSlug ?? "",
              })
            }
          />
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
  );
}
