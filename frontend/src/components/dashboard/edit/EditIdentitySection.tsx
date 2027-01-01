"use client";

import { AdminEnglishTranslationField } from "@/components/AdminEnglishTranslationField";
import { FormInput } from "@/components/FormInput";
import { memorialTamilNameScope } from "@/lib/translation-scope";
import { MEMORIAL_TIMEZONE_OPTIONS, toDateInputValue } from "@/lib/utils";
import type { Memorial } from "@/lib/types";

export type EditIdentitySectionProps = {
  memorial: Memorial;
};

export function EditIdentitySection({ memorial }: EditIdentitySectionProps) {

  return (
    <>
          <FormInput
            label="Full name"
            name="full_name"
            required
            defaultValue={memorial.fullName}
          />
          <FormInput
            label="Tamil name"
            name="tamil_name"
            defaultValue={memorial.tamilName ?? ""}
          />
          {memorial.tamilName?.trim() ? (
            <AdminEnglishTranslationField
              memorialId={memorial.memorialId}
              scope={memorialTamilNameScope(memorial.memorialId)}
              sourceText={memorial.tamilName}
              rows={2}
              label="English for Tamil name (optional)"
              helpText="Shown when visitors translate the Tamil name on the public memorial page."
            />
          ) : null}
          <FormInput
            label="Known as"
            name="known_as"
            defaultValue={memorial.knownAs ?? ""}
          />
          <div className="space-y-1.5">
            <label htmlFor="gender" className="block text-sm font-medium text-stone-700">
              Gender
            </label>
            <select
              id="gender"
              name="gender"
              defaultValue={memorial.gender ?? ""}
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              <option value="">Not specified</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
            <p className="text-xs text-stone-500">
              Used on the family tree to label the partner as Wife or Husband.
            </p>
          </div>
          <FormInput
            label="Birth order among siblings"
            name="sibling_order"
            type="number"
            min={1}
            defaultValue={
              memorial.siblingOrder != null ? String(memorial.siblingOrder) : "1"
            }
          />
          <p className="-mt-2 text-xs text-stone-500">
            1 = eldest. Controls where the memorial person sits among siblings in
            the family tree (left, centre, or right).
          </p>
          <div className="space-y-1.5">
            <label htmlFor="privacy_level" className="block text-sm font-medium text-stone-700">
              Public visibility
            </label>
            <select
              id="privacy_level"
              name="privacy_level"
              defaultValue={memorial.privacyLevel ?? "public"}
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              <option value="public">Public — anyone can view the memorial page</option>
              <option value="family">Family only — hidden from public page</option>
              <option value="private">Private — hidden from public page</option>
            </select>
          </div>
          <FormInput
            label="Village"
            name="village"
            defaultValue={memorial.village ?? ""}
          />
          <FormInput
            label="Date of birth"
            name="date_of_birth"
            type="date"
            defaultValue={toDateInputValue(memorial.dateOfBirth)}
          />
          <FormInput
            label="Date of passing"
            name="date_of_passing"
            type="date"
            defaultValue={toDateInputValue(memorial.dateOfPassing)}
          />
          <div className="space-y-1.5">
            <label
              htmlFor="timezone"
              className="block text-sm font-medium text-stone-700"
            >
              Memorial timezone
            </label>
            <select
              id="timezone"
              name="timezone"
              defaultValue={memorial.timezone ?? "Australia/Sydney"}
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
            >
              {(["Australia", "Canada", "Asia", "Europe", "Pacific", "Other"] as const).map(
                (group) => (
                  <optgroup key={group} label={group}>
                    {MEMORIAL_TIMEZONE_OPTIONS.filter((o) => o.group === group).map(
                      (o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      )
                    )}
                  </optgroup>
                )
              )}
            </select>
            <p className="text-xs text-stone-500">
              Birth and passing dates are calendar days — they show the same date
              worldwide (e.g. 26 November in Australia and Canada). Timezone is
              kept for event times and timestamps.
            </p>
          </div>
    </>
  );
}
