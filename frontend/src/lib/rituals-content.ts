export type RitualTradition = "shared" | "sri_lankan" | "indian";

export type RitualStep = {
  title: string;
  titleTa: string;
  detail: string;
  detailTa: string;
};

export type RitualOccasion = {
  slug: string;
  name: string;
  nameTa: string;
  summary: string;
  summaryTa: string;
  traditions: RitualTradition[];
  /** Notes that differ by community */
  traditionNotes?: Partial<
    Record<
      Exclude<RitualTradition, "shared">,
      { heading: string; headingTa: string; body: string; bodyTa: string }
    >
  >;
  steps: RitualStep[];
};

export const TRADITION_LABELS: Record<
  RitualTradition,
  { en: string; ta: string }
> = {
  shared: { en: "Shared Tamil practice", ta: "பொதுவான தமிழ் மரபு" },
  sri_lankan: { en: "Sri Lankan Tamil", ta: "இலங்கைத் தமிழ்" },
  indian: { en: "Indian Tamil", ta: "இந்தியத் தமிழ்" },
};

export const RITUAL_OCCASIONS: RitualOccasion[] = [
  {
    slug: "naming-ceremony",
    name: "Naming ceremony",
    nameTa: "நாமகரணம்",
    summary:
      "The child’s name is formally given with blessings from elders, often with a simple home ritual and offerings.",
    summaryTa:
      "குழந்தையின் பெயர் பெரியோர் ஆசியுடன் அறிவிக்கப்படும். வீட்டில் எளிய பூஜை மற்றும் பிரசாதத்துடன் நடைபெறும்.",
    traditions: ["shared", "sri_lankan", "indian"],
    traditionNotes: {
      sri_lankan: {
        heading: "Sri Lankan Tamil notes",
        headingTa: "இலங்கைத் தமிழ் குறிப்புகள்",
        body: "Often held at home with oil lamp, turmeric, and blessings from maternal and paternal elders. Timing may follow family custom rather than a fixed temple calendar day.",
        bodyTa:
          "பெரும்பாலும் வீட்டில் விளக்கு, மஞ்சள், அம்மா/அப்பா வழி பெரியோர் ஆசி ஆகியவற்றுடன். நாள் குடும்ப வழக்கத்தைப் பின்பற்றும்.",
      },
      indian: {
        heading: "Indian Tamil notes",
        headingTa: "இந்தியத் தமிழ் குறிப்புகள்",
        body: "May include horoscope consultation for an auspicious syllable, and sometimes a temple visit alongside the home ceremony.",
        bodyTa:
          "ஜாதக அடிப்படையில் எழுத்து தேர்வும், வீட்டுச் சடங்குடன் கோயில் வருகையும் இணைந்திருக்கலாம்.",
      },
    },
    steps: [
      {
        title: "Prepare the space",
        titleTa: "இடத்தைத் தயார் செய்தல்",
        detail: "Clean the prayer area; light a lamp; place fruits, sweets, and flowers.",
        detailTa: "பூஜை இடத்தை சுத்தம் செய்து விளக்கேற்றி பழம், இனிப்பு, மலர் வைக்கவும்.",
      },
      {
        title: "Elders’ blessings",
        titleTa: "பெரியோர் ஆசி",
        detail: "Parents present the child; grandparents or elders whisper or announce the name.",
        detailTa: "பெற்றோர் குழந்தையை அமர்த்தி பெரியோர் பெயரை அறிவிக்க/ஆசி அளிக்க.",
      },
      {
        title: "Share prasadam",
        titleTa: "பிரசாதம் பகிர்தல்",
        detail: "Offer sweets to guests and seek continued blessings for the child’s health.",
        detailTa: "இனிப்பு பகிர்ந்து குழந்தையின் நலனுக்கான ஆசியை வேண்டவும்.",
      },
    ],
  },
  {
    slug: "puberty-ceremony",
    name: "Coming-of-age (girl)",
    nameTa: "பூப்புனித நீராட்டு / சடங்கு",
    summary:
      "A family observance marking a girl’s coming of age, with ritual bathing, new clothes, and community blessings.",
    summaryTa:
      "பெண் பூப்படைதல் குறித்த குடும்பச் சடங்கு — நீராட்டு, புத்தாடை, உறவினர் ஆசி.",
    traditions: ["shared", "sri_lankan", "indian"],
    traditionNotes: {
      sri_lankan: {
        heading: "Sri Lankan Tamil notes",
        headingTa: "இலங்கைத் தமிழ் குறிப்புகள்",
        body: "Often called பூப்புனித நீராட்டு; may be a private home event with maternal aunts playing a central role.",
        bodyTa:
          "பெரும்பாலும் வீட்டு நிகழ்வு; தாய்வழி பெரியம்மா/சித்திகள் முக்கிய பங்கு வகிப்பர்.",
      },
      indian: {
        heading: "Indian Tamil notes",
        headingTa: "இந்தியத் தமிழ் குறிப்புகள்",
        body: "Scale varies widely — from intimate family rites to larger gatherings with music and gifts.",
        bodyTa:
          "சிறிய குடும்பச் சடங்கிலிருந்து இசை மற்றும் பரிசுகளுடன் பெரிய விழா வரை வேறுபடும்.",
      },
    },
    steps: [
      {
        title: "Ritual bath & new attire",
        titleTa: "நீராட்டு மற்றும் புத்தாடை",
        detail: "Guided by elder women; turmeric and sacred items as per family custom.",
        detailTa: "பெரியம்மாக்கள் வழிகாட்டலில் நீராட்டு; மஞ்சள் போன்ற குடும்ப வழக்கம்.",
      },
      {
        title: "Blessings & gifts",
        titleTa: "ஆசி மற்றும் பரிசு",
        detail: "Relatives offer blessings, gold or clothes according to means.",
        detailTa: "உறவினர் ஆசி, ஆடை அல்லது தங்கம் — குடும்ப நிலைக்கு ஏற்ப.",
      },
    ],
  },
  {
    slug: "wedding-preliminaries",
    name: "Wedding preliminaries",
    nameTa: "திருமண முன் சடங்குகள்",
    summary:
      "Engagement, nichayathartham, and household preparations that precede the wedding day.",
    summaryTa:
          "நிச்சயதார்த்தம் மற்றும் திருமணத்திற்கு முன் நடக்கும் வீட்டுத் தயார்நிலைகள்.",
    traditions: ["shared", "sri_lankan", "indian"],
    traditionNotes: {
      sri_lankan: {
        heading: "Sri Lankan Tamil notes",
        headingTa: "இலங்கைத் தமிழ் குறிப்புகள்",
        body: "Nichayathartham and porutham discussions with elders remain central; diaspora families often simplify while keeping lamp and betel traditions.",
        bodyTa:
          "நிச்சயதார்த்தம், பொருத்தம் பேச்சு முக்கியம்; புலம்பெயர் குடும்பங்கள் விளக்கு/வெற்றிலை மரபை வைத்து எளிமைப்படுத்துவர்.",
      },
      indian: {
        heading: "Indian Tamil notes",
        headingTa: "இந்தியத் தமிழ் குறிப்புகள்",
        body: "May include formal temple bookings, muhurtham selection with a priest, and separate bride/groom house events (e.g. nalangu).",
        bodyTa:
          "கோயில் முன்பதிவு, முகூர்த்தம், மணமகள்/மணமகன் வீட்டு நிகழ்ச்சிகள் (நலங்கு போன்றவை) இருக்கலாம்.",
      },
    },
    steps: [
      {
        title: "Family agreement",
        titleTa: "குடும்ப ஒப்புதல்",
        detail: "Elders meet; marriage alliance is confirmed with dates.",
        detailTa: "பெரியோர் சந்தித்து திருமண உடன்பாடும் நாட்களும் உறுதி.",
      },
      {
        title: "Nichayathartham",
        titleTa: "நிச்சயதார்த்தம்",
        detail: "Formal pledge with rings/gifts, lamp, and blessings.",
        detailTa: "மோதிரம்/பரிசு, விளக்கு, ஆசியுடன் உறுதிப்பாடு.",
      },
    ],
  },
  {
    slug: "funeral-rites",
    name: "Funeral & last rites",
    nameTa: "இறுதிச் சடங்குகள்",
    summary:
      "Immediate rites after passing — washing, shroud, cremation or burial, and the first days of mourning with family support.",
    summaryTa:
      "மறைவுக்குப் பின் நீராட்டு, ஆடை, தகனம்/அடக்கம், முதல் நாட்கள் துக்கம் மற்றும் உறவினர் உதவி.",
    traditions: ["shared", "sri_lankan", "indian"],
    traditionNotes: {
      sri_lankan: {
        heading: "Sri Lankan Tamil notes",
        headingTa: "இலங்கைத் தமிழ் குறிப்புகள்",
        body: "Temple or community hall wakes are common in the diaspora; timing of 31st day remembrance is widely observed.",
        bodyTa:
          "புலம்பெயர் சமூகத்தில் கோயில்/கூட்டரங்க நினைவு நிகழ்வுகள் உண்டு; 31ம் நாள் நினைவு பரவலாகப் பின்பற்றப்படும்.",
      },
      indian: {
        heading: "Indian Tamil notes",
        headingTa: "இந்தியத் தமிழ் குறிப்புகள்",
        body: "Priest-led rites and regional village customs vary; ash immersion and specific shraddha calendars may apply.",
        bodyTa:
          "பூசாரி வழிகாட்டல், ஊர் வழக்கம் வேறுபடும்; அஸ்தி விடலும் சிராத்த நாட்களும் பின்பற்றப்படலாம்.",
      },
    },
    steps: [
      {
        title: "Immediate care",
        titleTa: "உடனடி பணிகள்",
        detail: "Family gathers; arrange washing, clothing, and legal/medical formalities.",
        detailTa: "குடும்பம் கூடுதல்; நீராட்டு, ஆடை, அதிகாரப்பூர்வ நடைமுறைகள்.",
      },
      {
        title: "Final journey",
        titleTa: "இறுதி யாத்திரை",
        detail: "Cremation or burial as per faith and local law; prayers by priest or elders.",
        detailTa: "நம்பிக்கை மற்றும் சட்டத்திற்கு ஏற்ப தகனம்/அடக்கம்; வேத/பெரியோர் பிரார்த்தனை.",
      },
      {
        title: "Early mourning support",
        titleTa: "துக்க கால ஆதரவு",
        detail: "Relatives bring food, keep company, and plan the next remembrance days.",
        detailTa: "உறவினர் உணவு, துணை; அடுத்த நினைவு நாட்களைத் திட்டமிடல்.",
      },
    ],
  },
  {
    slug: "31st-day-remembrance",
    name: "31st day remembrance",
    nameTa: "31ம் நாள் நினைவு",
    summary:
      "A gathering about a month after passing to honour the deceased with prayers, food offering, and family unity.",
    summaryTa:
      "மறைவுக்குப் பின் சுமார் ஒரு மாதத்தில் பிரார்த்தனை, அன்னதானம், குடும்ப ஒற்றுமையுடன் நினைவு.",
    traditions: ["shared", "sri_lankan", "indian"],
    traditionNotes: {
      sri_lankan: {
        heading: "Sri Lankan Tamil notes",
        headingTa: "இலங்கைத் தமிழ் குறிப்புகள்",
        body: "Very commonly observed among Sri Lankan Tamil families at home or a hall; often paired with charity.",
        bodyTa:
          "இலங்கைத் தமிழ் குடும்பங்களில் வீடு/மண்டபத்தில் அடிக்கடி; தானதர்மத்துடன் இணைக்கப்படும்.",
      },
      indian: {
        heading: "Indian Tamil notes",
        headingTa: "இந்தியத் தமிழ் குறிப்புகள்",
        body: "May align with monthly thithi / masikam cycles rather than a strict “31st calendar day.”",
        bodyTa:
          "நாட்காட்டி 31க்குப் பதிலாக மாத திதி / மாசிகம் சுழற்சியுடன் அமையலாம்.",
      },
    },
    steps: [
      {
        title: "Invite close family",
        titleTa: "நெருங்கிய உறவினரை அழைத்தல்",
        detail: "Share time and place; prepare vegetarian offerings if that is the family custom.",
        detailTa: "நேரம்/இடம் அறிவிக்க; குடும்ப வழக்கப்படி சைவ உணவு தயார்.",
      },
      {
        title: "Prayers & remembrance",
        titleTa: "பிரார்த்தனை மற்றும் நினைவு",
        detail: "Light a lamp, speak the name with honour, offer food in remembrance.",
        detailTa: "விளக்கேற்றி பெயருடன் நினைவு; அன்ன நிவேதனம்.",
      },
    ],
  },
  {
    slug: "death-anniversary",
    name: "Death anniversary",
    nameTa: "திதி / ஆண்டு நினைவு",
    summary:
      "Annual remembrance with prayers, charity, and gathering of descendants.",
    summaryTa:
      "ஆண்டுதோறும் பிரார்த்தனை, தானம், பரம்பரையினர் கூடல்.",
    traditions: ["shared", "sri_lankan", "indian"],
    steps: [
      {
        title: "Choose the day",
        titleTa: "நாள் தேர்வு",
        detail: "By English calendar anniversary or traditional thithi — follow your family’s practice.",
        detailTa: "ஆங்கில ஆண்டு நாள் அல்லது திதி — குடும்ப வழக்கப்படி.",
      },
      {
        title: "Honour & give",
        titleTa: "மரியாதை மற்றும் தானம்",
        detail: "Home prayers, temple visit, or feeding those in need.",
        detailTa: "வீட்டுப் பிரார்த்தனை, கோயில், அல்லது அன்னதானம்.",
      },
    ],
  },
];

export function getRitualBySlug(slug: string): RitualOccasion | undefined {
  return RITUAL_OCCASIONS.find((r) => r.slug === slug);
}
