/**
 * Default Tamil hymn texts for Kalvettu section 4 (தோத்திரப் பாடல்கள்).
 * Families can edit/replace these in Print Kalvettu. Texts are traditional
 * public-domain liturgical verses (opening / representative portions).
 */

import {
  ORNATE_PARCHMENT_NEUTRAL,
  PARCHMENT_LAYOUT,
  type DeityOverlayPlacement,
  type SectionLayoutMode,
  type ThothiramKey,
  type ThothiramSectionData,
} from "@/lib/kalvettu-book-config";

export type HymnDefaultPage = {
  text: string;
  /** Suggested section image (deity art path). */
  imageRef?: string;
  showHeading?: boolean;
  align?: "left" | "center" | "right";
  fontSize?: number;
  /** Prefer parchment + deity overlay for ornate hymn openers. */
  layoutMode?: SectionLayoutMode;
  headingText?: string;
  pageTemplateRef?: string;
  deityOverlayRef?: string;
  deityOverlayPlacement?: DeityOverlayPlacement;
};

export type HymnDefault = {
  pages: HymnDefaultPage[];
};

/** Opening Vinayagar Thuthi (Avvaiyar). */
const VINAYAGAR_THUTHI = `வாக்குண்டாம் நல்ல மனமுண்டாம் மாமலராள்
நோக்குண்டாம் மேனி நுடங்காது பூக்கும்
சருக்கண்டாம் தீமைகள் யாவும் தவிரும்
அருக்கண்டாம் தேறும் அருள்.`;

/** Short representative Panchapuranam opening lines (family may paste full set). */
const PANCHAPURANAM = `தேவாரம்

திருஞானசம்பந்தர் தேவாரம்

தோடுடைய செவியன் விடையேறியோர் தூவெண் மதிசூடிக்
காடுடைய சுடலைப் பொடிபூசி என் உள்ளங் கவர்கள்வன்
ஏடுடைய மலரான் முனைநாட்பணிந்து ஏத்த அருள்செய்வன்
பீடுடைய பிரமாபுரம் மேவிய பெம்மானிவனன்றே.

திருவாசகம் · திருவிசைப்பா · திருப்பல்லாண்டு · பெரியபுராணம்
(முழு பஞ்சபுராணப் பாடல்களை இங்கே ஒட்டலாம்.)`;

/** Opening of Vinayagar Agaval (Avvaiyar). */
const VINAYAGAR_AGAVAL_P1 = `சீதக் களபச் செந்தாமரைப் பூம்பாதச்
சிலம்பு கிண்கிணிச் செறிந்தார்ப்பப்
போதக மலர்ப் புனைந்தாற்போல்
மின்னொளி வீசு மிடைந்தார்ப் பசும்பொன்
விநாயக மூர்த்தி யெனுமாறின்
அருட்சீர்க் கணபதி யடியிணைப் போற்றி.`;

const VINAYAGAR_AGAVAL_P2 = `படைத்தோன் வகுத்தோன் காத்தோன் அழித்தோன்
எனும்நான் மறைகளின் எல்லைகடந்தோன்
ஐங்கரத்தோன் யானைமுகத்தோன்
மங்கல மூர்த்தி மறையோர் போற்றும்
விநாயகனே! நின்மலர்ப் பாதமே
என்மனம் வாழ்த்தி இருக்குமாறு அருள்வாயே.`;

/** Thiruvasagam Sivapuranam — opening (Manikkavasagar). */
const SIVAPURANAM_P1 = `நமச்சிவாய வாழ்க நாதன் தாள் வாழ்க
இமைப்பொழுதும் என்நெஞ்சில் நீங்காதான் தாள் வாழ்க
கோகழி ஆண்ட குருமணி தன் தாள் வாழ்க
ஆகமம் ஆகிநின்று அண்ணிப்பான் தாள் வாழ்க
ஏகன் அநேகன் இறைவன் அடிவாழ்க.`;

const SIVAPURANAM_P2 = `வேகம் கெடுத்தாண்ட வேந்தன் அடிவெல்க
பிறப்பறுக்கும் பிஞ்ஞகன்தன் பெய்கழல்கள் வெல்க
புறந்தார்க்குச் சேயோன் அன் பொன்மலர்ப் பாதங்கள் வெல்க
கரங்குவிவார் உள்மகிழும் கோன்அடிகள் வெல்க
சிரங்குவிவார் ஓங்குவிக்கும் சீரோன் அடிவெல்க
ஐயன் அடிவெல்க ஆன்டகை ஆடுவான் வெல்க.`;

/** Thirumurugatruppadai opening (Nakkirar) — two pages. */
const MURUGATRUPPADAI_P1 = `உலகம் உவப்ப வலன்ஏர்பு திரிதரு
பல்லிசை யுவணம் பறந்துபெயர் வியன்சுடர்
வலன்ஏர்பு திரிதரும் வானம் தோய்பு
மலர்தலை உலகத்து மன்னுயிர் காக்கும்
முருகவேள் தாள் பணிவோம்.`;

const MURUGATRUPPADAI_P2 = `செவ்வேள் சேவல் கொடியோன்
வேல் வீரச் செல்வன்
குன்றுதோறாடும் குமரவேள்
ஆறுடை அந்தணர் அருளால்
முருகா! நின் அடிபணிந்து வாழ்த்துவோம்.`;

/** Sakalakalavalli Malai opening (Kumaraguruparar). */
const SAKALAKALAVALLI = `வெண்தாமரைக் கன்றி நின்பதம் தாங்க என்
வெள்ளையுள்ளத் தாமரை மலர்மீது அமர்ந்தருளி
எண்திசையும் புகழும் இன்னமுதென்னும்
எழில்வள்ளல் கலைமகள் ஏற்றுக வென்றே
அண்டம் அனைத்தும் அளித்து அருளும்
சரஸ்வதி தேவி தாள் பணிவோம்.`;

/**
 * Skanda Sashti Kavasam (Devaraya Swamigal) — opening & well-known verses.
 * Full kavasam is long; families can paste the complete text across pages.
 */
const SKANDA_SASHTI_P1 = `துயில் எழுந்தருளாயோ சண்முகா சூரபத்மன்
சொல்லி அழித்தருள் தாரகனைக் கொன்றருளும்
கயிலை மலை வாழும் கந்தா கடம்பா
கருணைக்கடல் என்னும் கடலாழி வேலாயுதனே.

அமரர் இடர் தீர அமரம் புரிந்த
குமரேசன் வேலென்றே கூறினால்
அவனருள் பெறுவது கண்டேன் அடியேன்.`;

const SKANDA_SASHTI_P2 = `சாஷ்டாங்கமாக வணங்கித் துதிப்பேன்
சண்முகனே உன் புகழ் சொல்லுவேன்
காஷ்டம் எல்லாம் களைந்தருள்வாய்
கந்தா உன் காவல் தா என்றழைப்பேன்.

என் செவிகளில் உன் நாமம் ஒலிக்கட்டும்
என் நாவில் உன் மந்திரம் நிற்கட்டும்
என் நெஞ்சில் உன் திருவுருவம் விளங்கட்டும்
ஸ்கந்தா சரணம் சரணம் சரணம்.`;

export const THOTHIRAM_HYMN_DEFAULTS: Record<ThothiramKey, HymnDefault> = {
  vinayagarThuthi: {
    pages: [
      {
        text: VINAYAGAR_THUTHI,
        imageRef: "/kalvettu/deities/vinayagar.svg",
        align: "center",
        fontSize: 14,
      },
    ],
  },
  panchapuranam: {
    pages: [
      {
        text: PANCHAPURANAM,
        imageRef: "/kalvettu/deities/shiva-lingam.svg",
        align: "center",
        fontSize: 12,
      },
    ],
  },
  vinayagarAgaval: {
    pages: [
      {
        text: VINAYAGAR_AGAVAL_P1,
        imageRef: "/kalvettu/deities/vinayagar.svg",
        align: "center",
        fontSize: 13,
      },
      {
        text: VINAYAGAR_AGAVAL_P2,
        imageRef: "/kalvettu/deities/vinayagar.svg",
        align: "center",
        fontSize: 13,
      },
    ],
  },
  thiruvasagamSivapuranam: {
    pages: [
      {
        text: SIVAPURANAM_P1,
        imageRef: "/kalvettu/deities/shiva-lingam.svg",
        align: "center",
        fontSize: 14,
      },
      {
        text: SIVAPURANAM_P2,
        imageRef: "/kalvettu/deities/shiva-lingam.svg",
        align: "center",
        fontSize: 14,
      },
    ],
  },
  thirumurugatruppadai: {
    pages: [
      {
        text: MURUGATRUPPADAI_P1,
        imageRef: "/kalvettu/deities/murugan-vel.svg",
        align: "center",
        fontSize: 13,
      },
      {
        text: MURUGATRUPPADAI_P2,
        imageRef: "/kalvettu/deities/murugan-vel.svg",
        align: "center",
        fontSize: 13,
      },
    ],
  },
  sakalakalavalliMalai: {
    pages: [
      {
        text: SAKALAKALAVALLI,
        layoutMode: "parchment",
        pageTemplateRef: ORNATE_PARCHMENT_NEUTRAL,
        deityOverlayRef: "/kalvettu/deities/saraswathi-veena.svg",
        deityOverlayPlacement: "belowBanner",
        headingText: "சகலகலாவல்லி மாலை",
        align: "center",
        fontSize: 13,
      },
    ],
  },
  skanthaSashtiKavasam: {
    pages: [
      {
        text: SKANDA_SASHTI_P1,
        layoutMode: "parchment",
        pageTemplateRef: ORNATE_PARCHMENT_NEUTRAL,
        deityOverlayRef: "/kalvettu/deities/murugan-vel.svg",
        deityOverlayPlacement: "aboveBanner",
        headingText: "ஸ்கந்த சஷ்டி கவசம்",
        align: "center",
        fontSize: 13,
      },
      {
        text: SKANDA_SASHTI_P2,
        layoutMode: "parchment",
        pageTemplateRef: ORNATE_PARCHMENT_NEUTRAL,
        deityOverlayRef: "/kalvettu/deities/murugan-vel.svg",
        deityOverlayPlacement: "aboveBanner",
        headingText: "ஸ்கந்த சஷ்டி கவசம்",
        align: "center",
        fontSize: 13,
      },
    ],
  },
};

function formattingFromHymnPage(page: HymnDefaultPage) {
  if (page.layoutMode === "parchment") {
    return {
      layoutMode: "parchment" as const,
      align: page.align ?? ("center" as const),
      fontSize: page.fontSize ?? 13,
      showHeading: page.showHeading !== false,
      headingText: page.headingText,
      pageTemplateRef: page.pageTemplateRef ?? ORNATE_PARCHMENT_NEUTRAL,
      deityOverlayRef: page.deityOverlayRef ?? page.imageRef,
      deityOverlayPlacement: page.deityOverlayPlacement ?? "belowBanner",
      headingOnImageTopPct: PARCHMENT_LAYOUT.bannerTopPct,
      headingOnImage: false,
      imageRef: undefined,
    };
  }
  return {
    layoutMode: (page.layoutMode ?? "default") as SectionLayoutMode,
    align: page.align ?? ("center" as const),
    fontSize: page.fontSize ?? 13,
    imageRef: page.imageRef,
    imagePosition: "top" as const,
    imageHeightPct: 22,
    showHeading: page.showHeading !== false,
    headingText: page.headingText,
  };
}

/** Build a full thothiram section (page 1 + continuation pages) from hymn defaults. */
export function buildThothiramSectionFromDefaults(
  key: ThothiramKey
): ThothiramSectionData {
  const def = THOTHIRAM_HYMN_DEFAULTS[key];
  const [first, ...rest] = def.pages;
  const firstFmt = formattingFromHymnPage(first);
  return {
    text: first.text,
    deityImage: first.deityOverlayRef ?? first.imageRef,
    imagePosition: "top",
    formatting: firstFmt,
    continuationPages: rest.map((page, i) => ({
      id: `default-${key}-p${i + 2}`,
      text: page.text,
      formatting: formattingFromHymnPage(page),
    })),
  };
}

function hymnHasUserContent(data?: ThothiramSectionData): boolean {
  if (!data) return false;
  return Boolean(
    data.text?.trim() ||
      data.deityImage ||
      data.formatting?.imageRef ||
      data.formatting?.pageTemplateRef ||
      data.formatting?.deityOverlayRef ||
      data.formatting?.richHtml?.trim() ||
      data.formatting?.customCanvas?.useCustom ||
      Boolean(data.formatting?.customCanvas?.elements?.length) ||
      (data.continuationPages && data.continuationPages.length > 0)
  );
}

/**
 * Fill empty hymn slots with defaults (does not overwrite existing content).
 * Optional memorial field fallbacks apply before hymn-default text.
 */
export function mergeEmptyThothiramWithDefaults(
  existing: Partial<Record<ThothiramKey, ThothiramSectionData>>,
  memorialFallbacks?: {
    panchapuranam?: string;
    sivapuranam?: string;
  }
): Partial<Record<ThothiramKey, ThothiramSectionData>> {
  const next: Partial<Record<ThothiramKey, ThothiramSectionData>> = {
    ...existing,
  };
  (Object.keys(THOTHIRAM_HYMN_DEFAULTS) as ThothiramKey[]).forEach((key) => {
    if (hymnHasUserContent(next[key])) return;

    if (key === "panchapuranam" && memorialFallbacks?.panchapuranam?.trim()) {
      const base = buildThothiramSectionFromDefaults(key);
      next[key] = { ...base, text: memorialFallbacks.panchapuranam.trim() };
      return;
    }
    if (
      key === "thiruvasagamSivapuranam" &&
      memorialFallbacks?.sivapuranam?.trim()
    ) {
      const base = buildThothiramSectionFromDefaults(key);
      next[key] = { ...base, text: memorialFallbacks.sivapuranam.trim() };
      return;
    }

    next[key] = buildThothiramSectionFromDefaults(key);
  });
  return next;
}
