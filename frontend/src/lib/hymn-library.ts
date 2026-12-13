export type HymnLibraryCategory =
  | "thevaram"
  | "thiruvasagam"
  | "panchapuranam"
  | "vinayagarThuthi"
  | "vinayagarAgaval"
  | "thiruvasagamSivapuranam"
  | "thirumurugatruppadai"
  | "sakalakalavalliMalai"
  | "skanthaSashtiKavasam"
  | "general";

export type HymnLibraryStatus =
  | "approved"
  | "pending_new"
  | "pending_edit"
  | "rejected";

export interface HymnLibraryItem {
  hymnId: string;
  category: HymnLibraryCategory;
  title: string;
  tamilTitle?: string;
  text: string;
  status: HymnLibraryStatus;
  targetHymnId?: string;
  proposedByEmail: string;
  proposedAt: string;
  approvedByEmail?: string;
  approvedAt?: string;
  memorialId?: string;
  memorialName?: string;
  note?: string;
  updatedAt: string;
}

export const HYMN_LIBRARY_CATEGORY_OPTIONS: {
  value: HymnLibraryCategory;
  label: string;
}[] = [
  { value: "thevaram", label: "தேவாரம் (Thevaram)" },
  { value: "thiruvasagam", label: "திருவாசகம்" },
  { value: "panchapuranam", label: "பஞ்சபுராணம்" },
  { value: "vinayagarThuthi", label: "விநாயகர் துதி" },
  { value: "vinayagarAgaval", label: "விநாயகர் அகவல்" },
  { value: "thiruvasagamSivapuranam", label: "சிவபுராணம்" },
  { value: "thirumurugatruppadai", label: "திருமுருகாற்றுப்படை" },
  { value: "sakalakalavalliMalai", label: "சகலகலாவல்லி மாலை" },
  { value: "skanthaSashtiKavasam", label: "ஸ்கந்த சஷ்டி கவசம்" },
  { value: "general", label: "Other / பொது" },
];

/** Map thothiram section keys → shared pool category. */
export function categoryForThothiramKey(
  key: string
): HymnLibraryCategory {
  if (key === "panchapuranam") return "thevaram";
  if (
    key === "vinayagarThuthi" ||
    key === "vinayagarAgaval" ||
    key === "thiruvasagamSivapuranam" ||
    key === "thirumurugatruppadai" ||
    key === "sakalakalavalliMalai" ||
    key === "skanthaSashtiKavasam"
  ) {
    return key;
  }
  return "general";
}
