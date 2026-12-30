export type PackageServiceRow = {
  id: string;
  nameEn: string;
  nameTa: string;
  free: string;
  family: string;
  kalvettu: string;
};

/** Package vs standalone coverage shown on /pricing. Keep in sync with catalogue v2. */
export const PACKAGE_SERVICE_COVERAGE: PackageServiceRow[] = [
  {
    id: "basicDeathNotice",
    nameEn: "Basic death notice",
    nameTa: "அடிப்படை மரண அறிவிப்பு",
    free: "Included",
    family: "Included",
    kalvettu: "Included",
  },
  {
    id: "premiumDeathNotice",
    nameEn: "Premium death notice",
    nameTa: "பிரீமியம் மரண அறிவிப்பு",
    free: "Coming soon",
    family: "Included",
    kalvettu: "Included",
  },
  {
    id: "venueQr",
    nameEn: "Venue QR attendance",
    nameTa: "இட QR வருகை",
    free: "Coming soon",
    family: "Included",
    kalvettu: "Included",
  },
  {
    id: "eventRsvp",
    nameEn: "Event invitation and RSVP",
    nameTa: "நிகழ்வு அழைப்பு மற்றும் RSVP",
    free: "Coming soon",
    family: "Included",
    kalvettu: "Included",
  },
  {
    id: "photoGallery",
    nameEn: "Photo gallery",
    nameTa: "புகைப்பட கேலரி",
    free: "Coming soon",
    family: "Included",
    kalvettu: "Included",
  },
  {
    id: "avTributes",
    nameEn: "Audio/video tributes",
    nameTa: "ஒலி/காணொளி அஞ்சலி",
    free: "Coming soon",
    family: "Included",
    kalvettu: "Included",
  },
  {
    id: "bookDesigner",
    nameEn: "Kalvettu book designer",
    nameTa: "கல்வெட்டு புத்தக வடிவமைப்பாளர்",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Included",
  },
  {
    id: "printPdf",
    nameEn: "Print-ready PDF",
    nameTa: "அச்சுக்குத் தயாரான PDF",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Included",
  },
  {
    id: "kalvettuPdf",
    nameEn: "PDF from Kalvettu",
    nameTa: "கல்வெட்டிலிருந்து PDF",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Included",
  },
  {
    id: "bookQr",
    nameEn: "Memorial book QR",
    nameTa: "நினைவு புத்தக QR",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Included",
  },
  {
    id: "extraStorage",
    nameEn: "Extra storage",
    nameTa: "கூடுதல் சேமிப்பு",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Coming soon",
  },
  {
    id: "assistedMemorial",
    nameEn: "Assisted memorial creation",
    nameTa: "உதவியுடன் நினைவு உருவாக்கம்",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Coming soon",
  },
  {
    id: "assistedBook",
    nameEn: "Assisted book design",
    nameTa: "உதவியுடன் புத்தக வடிவமைப்பு",
    free: "Coming soon",
    family: "Coming soon",
    kalvettu: "Coming soon",
  },
];

const TA_CELLS: Record<string, string> = {
  Included: "உள்ளடக்கம்",
  "Coming soon": "விரைவில்",
};

export function coverageCellLabel(value: string, lang: "en" | "ta"): string {
  if (lang === "en") return value;
  return TA_CELLS[value] ?? value;
}
