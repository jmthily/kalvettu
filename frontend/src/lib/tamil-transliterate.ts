/**
 * Tanglish → Tamil transliteration.
 *
 * Type English letters the way Tamil sounds and get Tamil script:
 *   amma → அம்மா, appa → அப்பா, vanakkam → வணக்கம், nandri → நன்றி
 *
 * Longer vowels: aa, ii, uu, ee, oo (e.g. "paatti" → பாட்டி via dictionary,
 * "Kee" → கே). Retroflex with capitals: N → ண, L → ள, R → ற, T/D → ட.
 * Ambiguities exist (e.g. nda can be ந்த or ண்ட) — the on-screen keyboard
 * is there to fix individual letters.
 */

const DICTIONARY: Record<string, string> = {
  tamil: "தமிழ்",
  tamizh: "தமிழ்",
  vanakkam: "வணக்கம்",
  vanakam: "வணக்கம்",
  nandri: "நன்றி",
  nanri: "நன்றி",
  amma: "அம்மா",
  appa: "அப்பா",
  akka: "அக்கா",
  akkaa: "அக்கா",
  anna: "அண்ணா",
  annan: "அண்ணன்",
  thatha: "தாத்தா",
  thaatha: "தாத்தா",
  paatti: "பாட்டி",
  patti: "பாட்டி",
  periamma: "பெரியம்மா",
  periappa: "பெரியப்பா",
  chithappa: "சித்தப்பா",
  chithi: "சித்தி",
  mama: "மாமா",
  maama: "மாமா",
  mami: "மாமி",
  thambi: "தம்பி",
  thangai: "தங்கை",
  nanban: "நண்பன்",
  nanbi: "நண்பி",
  kudumbam: "குடும்பம்",
  uravu: "உறவு",
  anbu: "அன்பு",
  ninaivu: "நினைவு",
  sri: "ஸ்ரீ",
  shri: "ஸ்ரீ",
};

/** [latin, independent vowel, dependent sign] — longest first. */
const VOWELS: Array<[string, string, string]> = [
  ["au", "ஔ", "ௌ"],
  ["ai", "ஐ", "ை"],
  ["aa", "ஆ", "ா"],
  ["ii", "ஈ", "ீ"],
  ["uu", "ஊ", "ூ"],
  ["ee", "ஏ", "ே"],
  ["oo", "ஓ", "ோ"],
  ["ou", "ஔ", "ௌ"],
  ["a", "அ", ""],
  ["i", "இ", "ி"],
  ["u", "உ", "ு"],
  ["e", "எ", "ெ"],
  ["o", "ஒ", "ொ"],
];

/**
 * Consonants: [latin, bare form (with pulli), syllable base used when a
 * vowel follows]. Most are the same letter ± pulli; ங/ஞ only appear as
 * ங்க/ஞ்ச syllables.
 */
const CONSONANTS: Array<[string, string, string]> = [
  ["ksh", "க்ஷ", "க்ஷ"],
  ["zh", "ழ்", "ழ"],
  ["ng", "ங்", "ங்க"],
  ["nj", "ஞ்", "ஞ்ச"],
  ["ny", "ஞ்", "ஞ"],
  ["ch", "ச்", "ச"],
  ["th", "த்", "த"],
  ["dh", "த்", "த"],
  ["sh", "ஷ்", "ஷ"],
  ["k", "க்", "க"],
  ["g", "க்", "க"],
  ["c", "ச்", "ச"],
  ["s", "ச்", "ச"],
  ["j", "ஜ்", "ஜ"],
  ["t", "ட்", "ட"],
  ["d", "ட்", "ட"],
  ["n", "ந்", "ந"],
  ["p", "ப்", "ப"],
  ["b", "ப்", "ப"],
  ["m", "ம்", "ம"],
  ["y", "ய்", "ய"],
  ["r", "ர்", "ர"],
  ["l", "ல்", "ல"],
  ["v", "வ்", "வ"],
  ["w", "வ்", "வ"],
  ["h", "ஹ்", "ஹ"],
  ["K", "க்", "க"],
  ["G", "க்", "க"],
  ["C", "ச்", "ச"],
  ["S", "ஸ்", "ஸ"],
  ["J", "ஜ்", "ஜ"],
  ["T", "ட்", "ட"],
  ["D", "ட்", "ட"],
  ["N", "ண்", "ண"],
  ["P", "ப்", "ப"],
  ["B", "ப்", "ப"],
  ["M", "ம்", "ம"],
  ["Y", "ய்", "ய"],
  ["R", "ற்", "ற"],
  ["L", "ள்", "ள"],
  ["V", "வ்", "வ"],
  ["W", "வ்", "வ"],
  ["H", "ஹ்", "ஹ"],
];

function matchVowel(word: string, at: number): [string, string, string] | null {
  for (const v of VOWELS) {
    if (word.startsWith(v[0], at)) return v;
  }
  return null;
}

function convertWord(rawWord: string): string {
  const dict = DICTIONARY[rawWord.toLowerCase()];
  if (dict && rawWord === rawWord.toLowerCase()) return dict;
  if (dict && rawWord[0] === rawWord[0]?.toUpperCase()) return dict;

  // Sentence-case words ("Arjun") parse like their lowercase form;
  // capitals only carry retroflex meaning mid-word ("nalla" vs "naLLa").
  const word =
    rawWord.length > 1 && /^[A-Z][a-z]+$/.test(rawWord)
      ? rawWord[0].toLowerCase() + rawWord.slice(1)
      : rawWord;

  let out = "";
  let i = 0;
  while (i < word.length) {
    // ன்ற cluster: "ndra" → ன்ற, "ndri" → ன்றி
    if (word.startsWith("ndr", i)) {
      const v = matchVowel(word, i + 3);
      if (v) {
        out += "ன்ற" + v[2];
        i += 3 + v[0].length;
      } else {
        out += "ன்ற்";
        i += 3;
      }
      continue;
    }

    const consonant = CONSONANTS.find(([latin]) => word.startsWith(latin, i));
    if (consonant) {
      const [latin, bare, base] = consonant;
      const after = i + latin.length;
      const vowel = matchVowel(word, after);
      if (vowel) {
        // Word-final "a" is written ா in names/words: Priya → ப்ரியா
        const sign =
          vowel[0] === "a" && after + vowel[0].length === word.length
            ? "ா"
            : vowel[2];
        out += base + sign;
        i = after + vowel[0].length;
      } else if (latin === "n" && after === word.length) {
        // Word-final n is usually ன் (e.g. Arjun → அர்ஜுன்)
        out += "ன்";
        i = after;
      } else {
        out += bare;
        i = after;
      }
      continue;
    }

    const vowel = matchVowel(word, i);
    if (vowel) {
      out += vowel[1];
      i += vowel[0].length;
      continue;
    }

    out += word[i];
    i += 1;
  }
  return out;
}

/** Convert all Latin words in `text` to Tamil; Tamil/other text passes through. */
export function transliterateTanglishToTamil(text: string): string {
  return text.replace(/[A-Za-z]+/g, (word) => convertWord(word));
}
