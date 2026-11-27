/** Human-readable gender label for memorial pages */
export function formatGender(
  gender?: "male" | "female" | "other" | null
): string | null {
  if (gender === "male") return "Male";
  if (gender === "female") return "Female";
  if (gender === "other") return "Other";
  return null;
}

/** Partner label for family tree based on memorial gender */
export function partnerLabelForGender(
  gender?: "male" | "female" | "other" | null
): string {
  if (gender === "female") return "Husband";
  if (gender === "male") return "Wife";
  return "Spouse";
}
