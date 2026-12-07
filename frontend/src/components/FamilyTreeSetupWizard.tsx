"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { FormInput } from "@/components/FormInput";
import { formatGender } from "@/lib/gender";
import {
  buildSetupStateFromMembers,
  defaultPartnerRelationship,
  emptySetupState,
  findMainPartner,
  findParent,
  memorialPersonLabel,
  partnerRelationshipOptions,
  type FamilySetupState,
} from "@/lib/family-setup-options";
import type { FamilyMember, Memorial } from "@/lib/types";

type StepId = "gender" | "partner" | "deceasedParents" | "partnerParents";

type Props = {
  memorialId: string;
  memorial: Memorial;
  members: FamilyMember[];
  onSaved: () => void;
  onCancel?: () => void;
};

function YesNo({
  value,
  onChange,
  name,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  name: string;
}) {
  return (
    <div className="flex gap-3">
      <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-700">
        <input
          type="radio"
          name={name}
          checked={value === true}
          onChange={() => onChange(true)}
        />
        Yes
      </label>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-700">
        <input
          type="radio"
          name={name}
          checked={value === false}
          onChange={() => onChange(false)}
        />
        No
      </label>
    </div>
  );
}

export function FamilyTreeSetupWizard({
  memorialId,
  memorial,
  members,
  onSaved,
  onCancel,
}: Props) {
  const [setup, setSetup] = useState<FamilySetupState>(() =>
    members.length > 0
      ? buildSetupStateFromMembers(memorial, members)
      : emptySetupState(memorial)
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const personName = memorialPersonLabel(memorial);
  const effectiveGender = setup.memorialGender || memorial.gender;
  const genderLabel = formatGender(effectiveGender);
  const partnerOptions = useMemo(
    () => partnerRelationshipOptions(effectiveGender),
    [effectiveGender]
  );

  const steps: StepId[] = useMemo(() => {
    const list: StepId[] = ["gender", "partner", "deceasedParents"];
    if (setup.hasPartner === true) list.push("partnerParents");
    return list;
  }, [setup.hasPartner]);

  const currentStep = steps[stepIndex] ?? "gender";

  useEffect(() => {
    if (stepIndex >= steps.length) {
      setStepIndex(Math.max(0, steps.length - 1));
    }
  }, [stepIndex, steps.length]);

  useEffect(() => {
    if (
      setup.partnerRelationship &&
      !partnerOptions.some((o) => o.value === setup.partnerRelationship)
    ) {
      setSetup((s) => ({
        ...s,
        partnerRelationship: defaultPartnerRelationship(effectiveGender),
      }));
    }
  }, [partnerOptions, setup.partnerRelationship, effectiveGender]);

  async function savePerson(
    existing: FamilyMember | undefined,
    body: Parameters<typeof api.people.create>[1]
  ) {
    if (existing) {
      await api.people.update(memorialId, existing.personId, body);
      return existing.personId;
    }
    const created = await api.people.create(memorialId, body);
    return created.personId;
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      if (effectiveGender && effectiveGender !== memorial.gender) {
        await api.memorials.update(memorialId, { gender: effectiveGender });
      }

      const existingPartner = findMainPartner(members);
      const existingDf = findParent(members, "deceased", "father");
      const existingDm = findParent(members, "deceased", "mother");
      const existingPf = findParent(members, "partner", "father");
      const existingPm = findParent(members, "partner", "mother");

      if (setup.hasPartner && setup.partnerName.trim()) {
        await savePerson(existingPartner, {
          fullName: setup.partnerName.trim(),
          relationshipLabel: setup.partnerRelationship,
          relationshipGroup: "spouse",
          sortOrder: 1,
          isLiving: setup.partnerIsLiving,
          gender:
            effectiveGender === "female"
              ? "male"
              : effectiveGender === "male"
                ? "female"
                : undefined,
        });
      } else if (existingPartner && setup.hasPartner === false) {
        await api.people.delete(memorialId, existingPartner.personId);
      }

      if (setup.addDeceasedParents) {
        if (setup.deceasedFatherName.trim()) {
          await savePerson(existingDf, {
            fullName: setup.deceasedFatherName.trim(),
            relationshipLabel: "Father",
            relationshipGroup: "parent",
            parentSide: "deceased",
            parentRole: "father",
            sortOrder: 1,
            isLiving: setup.deceasedFatherLiving,
            gender: "male",
          });
        } else if (existingDf) {
          await api.people.delete(memorialId, existingDf.personId);
        }
        if (setup.deceasedMotherName.trim()) {
          await savePerson(existingDm, {
            fullName: setup.deceasedMotherName.trim(),
            relationshipLabel: "Mother",
            relationshipGroup: "parent",
            parentSide: "deceased",
            parentRole: "mother",
            sortOrder: 2,
            isLiving: setup.deceasedMotherLiving,
            gender: "female",
          });
        } else if (existingDm) {
          await api.people.delete(memorialId, existingDm.personId);
        }
      } else {
        if (existingDf) await api.people.delete(memorialId, existingDf.personId);
        if (existingDm) await api.people.delete(memorialId, existingDm.personId);
      }

      if (setup.hasPartner && setup.addPartnerParents) {
        if (setup.partnerFatherName.trim()) {
          await savePerson(existingPf, {
            fullName: setup.partnerFatherName.trim(),
            relationshipLabel: "Father",
            relationshipGroup: "parent",
            parentSide: "partner",
            parentRole: "father",
            sortOrder: 1,
            isLiving: setup.partnerFatherLiving,
            gender: "male",
          });
        } else if (existingPf) {
          await api.people.delete(memorialId, existingPf.personId);
        }
        if (setup.partnerMotherName.trim()) {
          await savePerson(existingPm, {
            fullName: setup.partnerMotherName.trim(),
            relationshipLabel: "Mother",
            relationshipGroup: "parent",
            parentSide: "partner",
            parentRole: "mother",
            sortOrder: 2,
            isLiving: setup.partnerMotherLiving,
            gender: "female",
          });
        } else if (existingPm) {
          await api.people.delete(memorialId, existingPm.personId);
        }
      } else {
        if (existingPf) await api.people.delete(memorialId, existingPf.personId);
        if (existingPm) await api.people.delete(memorialId, existingPm.personId);
      }

      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save family tree");
    } finally {
      setSaving(false);
    }
  }

  function canProceed(): boolean {
    switch (currentStep) {
      case "gender":
        return Boolean(setup.memorialGender);
      case "partner":
        if (setup.hasPartner === null) return false;
        if (setup.hasPartner && !setup.partnerName.trim()) return false;
        return true;
      case "deceasedParents":
        if (setup.addDeceasedParents === null) return false;
        if (setup.addDeceasedParents) {
          return (
            setup.deceasedFatherName.trim().length > 0 ||
            setup.deceasedMotherName.trim().length > 0
          );
        }
        return true;
      case "partnerParents":
        if (setup.addPartnerParents === null) return false;
        if (setup.addPartnerParents) {
          return (
            setup.partnerFatherName.trim().length > 0 ||
            setup.partnerMotherName.trim().length > 0
          );
        }
        return true;
      default:
        return true;
    }
  }

  function handleNext() {
    if (stepIndex < steps.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      void handleSave();
    }
  }

  return (
    <div className="rounded-xl border border-maroon-200 bg-white p-4 shadow-sm sm:p-6">
      <h3 className="font-serif text-xl text-maroon-800">Family tree setup</h3>
      <p className="mt-1 text-sm text-stone-600">
        Step {stepIndex + 1} of {steps.length} — guided setup for{" "}
        <strong>{memorial.fullName}</strong>
      </p>

      <div className="mt-4 flex gap-1">
        {steps.map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full ${
              i <= stepIndex ? "bg-maroon-600" : "bg-stone-200"
            }`}
          />
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {currentStep === "gender" && (
          <>
            <p className="text-sm text-stone-700">
              Confirm the gender of <strong>{personName}</strong>. This controls
              partner labels on the family tree (Husband, Wife, etc.).
            </p>
            <div className="space-y-1.5">
              <label htmlFor="setup-gender" className="block text-sm font-medium text-stone-700">
                Gender
              </label>
              <select
                id="setup-gender"
                value={setup.memorialGender}
                onChange={(e) =>
                  setSetup({
                    ...setup,
                    memorialGender: e.target.value as FamilySetupState["memorialGender"],
                    partnerRelationship: defaultPartnerRelationship(
                      e.target.value as Memorial["gender"]
                    ),
                  })
                }
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5"
              >
                <option value="">Select gender…</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
          </>
        )}

        {currentStep === "partner" && (
          <>
            <p className="text-sm text-stone-700">
              {genderLabel === "Female" &&
                `Did ${personName} have a partner to display beside her on the family tree?`}
              {genderLabel === "Male" &&
                `Did ${personName} have a partner to display beside him on the family tree?`}
              {!genderLabel &&
                `Did ${personName} have a partner to display on the family tree?`}
            </p>
            <YesNo
              name="has-partner"
              value={setup.hasPartner}
              onChange={(v) => setSetup({ ...setup, hasPartner: v })}
            />
            {setup.hasPartner && (
              <div className="space-y-4 rounded-lg border border-stone-200 bg-cream-50/50 p-4">
                <FormInput
                  label="Partner's full name"
                  name="partner_name"
                  value={setup.partnerName}
                  onChange={(e) =>
                    setSetup({ ...setup, partnerName: e.target.value })
                  }
                  required
                />
                <div className="space-y-1.5">
                  <label htmlFor="partner-rel" className="block text-sm font-medium text-stone-700">
                    Relationship to {personName}
                  </label>
                  <select
                    id="partner-rel"
                    value={setup.partnerRelationship}
                    onChange={(e) =>
                      setSetup({ ...setup, partnerRelationship: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5"
                  >
                    {partnerOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={setup.partnerIsLiving}
                    onChange={(e) =>
                      setSetup({ ...setup, partnerIsLiving: e.target.checked })
                    }
                  />
                  Partner is living
                </label>
              </div>
            )}
          </>
        )}

        {currentStep === "deceasedParents" && (
          <>
            <p className="text-sm text-stone-700">
              Add <strong>{personName}&apos;s parents</strong> (father and mother)
              to the top row of the family tree?
            </p>
            <YesNo
              name="deceased-parents"
              value={setup.addDeceasedParents}
              onChange={(v) => setSetup({ ...setup, addDeceasedParents: v })}
            />
            {setup.addDeceasedParents && (
              <div className="space-y-4 rounded-lg border border-stone-200 bg-cream-50/50 p-4">
                <FormInput
                  label={`${personName}'s father — full name`}
                  name="df_name"
                  value={setup.deceasedFatherName}
                  onChange={(e) =>
                    setSetup({ ...setup, deceasedFatherName: e.target.value })
                  }
                  placeholder="Father's name"
                />
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={setup.deceasedFatherLiving}
                    onChange={(e) =>
                      setSetup({ ...setup, deceasedFatherLiving: e.target.checked })
                    }
                  />
                  Father is living
                </label>
                <FormInput
                  label={`${personName}'s mother — full name`}
                  name="dm_name"
                  value={setup.deceasedMotherName}
                  onChange={(e) =>
                    setSetup({ ...setup, deceasedMotherName: e.target.value })
                  }
                  placeholder="Mother's name"
                />
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={setup.deceasedMotherLiving}
                    onChange={(e) =>
                      setSetup({ ...setup, deceasedMotherLiving: e.target.checked })
                    }
                  />
                  Mother is living
                </label>
              </div>
            )}
          </>
        )}

        {currentStep === "partnerParents" && (
          <>
            <p className="text-sm text-stone-700">
              Add <strong>{setup.partnerName || "partner"}&apos;s parents</strong>{" "}
              (father and mother) beside {personName}&apos;s parents on the top
              row?
            </p>
            <YesNo
              name="partner-parents"
              value={setup.addPartnerParents}
              onChange={(v) => setSetup({ ...setup, addPartnerParents: v })}
            />
            {setup.addPartnerParents && (
              <div className="space-y-4 rounded-lg border border-stone-200 bg-cream-50/50 p-4">
                <FormInput
                  label="Partner's father — full name"
                  name="pf_name"
                  value={setup.partnerFatherName}
                  onChange={(e) =>
                    setSetup({ ...setup, partnerFatherName: e.target.value })
                  }
                  placeholder="Father's name"
                />
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={setup.partnerFatherLiving}
                    onChange={(e) =>
                      setSetup({ ...setup, partnerFatherLiving: e.target.checked })
                    }
                  />
                  Father is living
                </label>
                <FormInput
                  label="Partner's mother — full name"
                  name="pm_name"
                  value={setup.partnerMotherName}
                  onChange={(e) =>
                    setSetup({ ...setup, partnerMotherName: e.target.value })
                  }
                  placeholder="Mother's name"
                />
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    checked={setup.partnerMotherLiving}
                    onChange={(e) =>
                      setSetup({ ...setup, partnerMotherLiving: e.target.checked })
                    }
                  />
                  Mother is living
                </label>
              </div>
            )}
          </>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      <div className="mt-6 flex flex-wrap gap-2">
        {stepIndex > 0 && (
          <button
            type="button"
            onClick={() => setStepIndex((i) => i - 1)}
            disabled={saving}
            className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600"
          >
            Back
          </button>
        )}
        <button
          type="button"
          disabled={!canProceed() || saving}
          onClick={handleNext}
          className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
        >
          {stepIndex < steps.length - 1
            ? "Next"
            : saving
              ? "Saving…"
              : "Save family tree"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
