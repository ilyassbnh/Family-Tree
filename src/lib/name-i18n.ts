import type { Locale } from "./i18n";
import type { Member } from "./types";

const ARABIC_RE = /[\u0600-\u06FF]/;
const LATIN_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]/;

function normalizeLatinKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`-]/g, " ")
    .replace(/\s+/g, " ");
}

function normalizeArabicKey(raw: string): string {
  return raw
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ");
}

function titleCase(str: string): string {
  return str
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        .split("-")
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ""))
        .join("-")
    )
    .join(" ");
}

// Curated Moroccan, Maghrebi & Arabic personal & family names (Latin normalized -> Arabic)
const LATIN_TO_AR_NAMES: Record<string, string> = {
  // User's family & Moroccan heritage names
  hmadani: "حمداني",
  elmadani: "المدني",
  "el madani": "المدني",
  madani: "مدني",
  benhida: "بنحيدة",
  "ben hida": "بنحيدة",
  mohammed: "محمد",
  mohamed: "محمد",
  muhammad: "محمد",
  "el mehdi": "المهدي",
  mehdi: "المهدي",
  mahdi: "مهدي",
  arbaoui: "عرباوي",
  arboui: "عرباوي",
  lkbira: "الكبيرة",
  lekbira: "الكبيرة",
  "el kbira": "الكبيرة",
  kbira: "الكبيرة",
  abdelkader: "عبد القادر",
  "abdel kader": "عبد القادر",
  abdalkader: "عبد القادر",
  hmed: "أحمد",
  ahmed: "أحمد",
  ahmad: "أحمد",
  lahcen: "لحسن",
  lhacen: "الحسن",
  lhucein: "الحسين",
  hassan: "حسن",
  hasan: "حسن",
  "el hassan": "الحسن",
  latifa: "لطيفة",
  boufala: "بوفالة",
  abdelmalek: "عبد المالك",
  abdelmalik: "عبد المالك",
  abdelmak: "عبد المالك",
  "abdel malek": "عبد المالك",
  abdelouahed: "عبد الواحد",
  abdelwahed: "عبد الواحد",
  hlima: "حليمة",
  elhachmi: "الهاشمي",
  "el hachmi": "الهاشمي",
  hachmi: "الهاشمي",
  korachi: "قريشي",
  assia: "آسيا",
  mustapha: "مصطفى",
  mostafa: "مصطفى",
  mustafa: "مصطفى",
  abdelali: "عبد العالي",
  "abdel ali": "عبد العالي",
  fatima: "فاطمة",
  "fatima zahra": "فاطمة الزهراء",
  "fatima ezzahra": "فاطمة الزهراء",
  ilyass: "إلياس",
  ilyas: "إلياس",
  elias: "إلياس",

  // Common Moroccan & Arabic male names
  abdellah: "عبد الله",
  abdallah: "عبد الله",
  abderrahim: "عبد الرحيم",
  abderrahman: "عبد الرحمن",
  abderrahmane: "عبد الرحمن",
  abdelaziz: "عبد العزيز",
  abdelilah: "عبد الإله",
  abdelhak: "عبد الحق",
  abdelkrim: "عبد الكريم",
  abdelkarim: "عبد الكريم",
  abdelmajid: "عبد المجيد",
  abdelhamid: "عبد الحميد",
  abdelatif: "عبد اللطيف",
  abdellatif: "عبد اللطيف",
  abdessamad: "عبد الصمد",
  abdelwahab: "عبد الوهاب",
  abdelghani: "عبد الغني",
  abdelhadi: "عبد الهادي",
  abdeljalil: "عبد الجليل",
  abdelkabir: "عبد الكبير",
  abdelmounaim: "عبد المنعم",
  abdennour: "عبد النور",
  abdessalam: "عبد السلام",
  abdeslam: "عبد السلام",
  adam: "آدم",
  adil: "عادل",
  ali: "علي",
  amine: "أمين",
  amin: "أمين",
  anas: "أنس",
  anass: "أنس",
  anouar: "أنور",
  anwar: "أنور",
  ayman: "أيمن",
  aymane: "أيمن",
  ayoub: "أيوب",
  aziz: "عزيز",
  badr: "بدر",
  bilal: "بلال",
  brahim: "إبراهيم",
  ibrahim: "إبراهيم",
  chakib: "شكيب",
  driss: "إدريس",
  idris: "إدريس",
  farid: "فريد",
  fouad: "فؤاد",
  hakim: "حكيم",
  hamid: "حميد",
  hamza: "حمزة",
  hatim: "حاتم",
  hicham: "هشام",
  hisham: "هشام",
  houssam: "حسام",
  houssine: "الحسين",
  hussein: "حسين",
  imad: "عماد",
  ismail: "إسماعيل",
  issam: "عصام",
  jaafar: "جعفر",
  jalal: "جلال",
  jamal: "جمال",
  jawad: "جواد",
  kamal: "كمال",
  karim: "كريم",
  khalid: "خالد",
  khalil: "خليل",
  larbi: "العربي",
  maati: "المعطي",
  marouane: "مروان",
  marwan: "مروان",
  miloud: "ميلود",
  mohcine: "محسن",
  mohssine: "محسن",
  mokhtar: "المختار",
  moncef: "منصف",
  mounir: "منير",
  mourad: "مراد",
  moussa: "موسى",
  nabil: "نبيل",
  nasser: "ناصر",
  noureddine: "نور الدين",
  omar: "عمر",
  othman: "عثمان",
  othmane: "عثمان",
  oussama: "أسامة",
  rachid: "رشيد",
  rashid: "رشيد",
  rayan: "ريان",
  rayane: "ريان",
  reda: "رضا",
  rida: "رضا",
  saad: "سعد",
  said: "سعيد",
  salah: "صلاح",
  salaheddine: "صلاح الدين",
  salim: "سليم",
  sami: "سامي",
  samir: "سمير",
  simo: "سيمو",
  soufiane: "سفيان",
  sufyan: "سفيان",
  taha: "طه",
  taoufik: "توفيق",
  tarik: "طارق",
  tariq: "طارق",
  walid: "وليد",
  wassim: "وسيم",
  yahya: "يحيى",
  yassin: "ياسين",
  yassine: "ياسين",
  yassir: "ياسر",
  younes: "يونس",
  youness: "يونس",
  youssef: "يوسف",
  yusuf: "يوسف",
  zakaria: "زكرياء",
  zakariya: "زكرياء",
  zouhair: "زهير",

  // Common Moroccan & Arabic female names
  aicha: "عائشة",
  aisha: "عائشة",
  amal: "أمل",
  amina: "أمينة",
  asma: "أسماء",
  asmaa: "أسماء",
  asmae: "أسماء",
  aya: "آية",
  bouchra: "بشرى",
  chaimaa: "شيماء",
  chaimae: "شيماء",
  dounia: "دنيا",
  fadwa: "فدوى",
  farah: "فرح",
  firdaous: "فردوس",
  ghita: "غيثة",
  ghizlane: "غزلان",
  habiba: "حبيبة",
  hafida: "حفيظة",
  hafsa: "حفصة",
  hajar: "هاجر",
  halima: "حليمة",
  hanae: "هناء",
  hanan: "حنان",
  hanane: "حنان",
  hasna: "حسناء",
  hasnaa: "حسناء",
  hasnae: "حسناء",
  hayat: "حياة",
  hiba: "هبة",
  hind: "هند",
  houda: "هدى",
  ikram: "إكرام",
  ilham: "إلهام",
  iman: "إيمان",
  imane: "إيمان",
  inass: "إيناس",
  ines: "إيناس",
  intissar: "انتصار",
  jamila: "جميلة",
  kaoutar: "كوثر",
  kawtar: "كوثر",
  karima: "كريمة",
  keltoum: "كلثوم",
  kenza: "كنزة",
  khadija: "خديجة",
  khaoula: "خولة",
  khawla: "خولة",
  laila: "ليلى",
  leila: "ليلى",
  lamia: "لمياء",
  lamiae: "لمياء",
  lina: "لينا",
  loubna: "لبنى",
  maha: "مها",
  majda: "ماجدة",
  malak: "ملاك",
  malika: "مليكة",
  manal: "منال",
  mariam: "مريم",
  maryam: "مريم",
  meriem: "مريم",
  meryem: "مريم",
  mina: "مينة",
  mouna: "منى",
  nada: "ندى",
  nadia: "نادية",
  naima: "نعيمة",
  najat: "نجاة",
  nawal: "نوال",
  nezha: "نزهة",
  nisrine: "نسرين",
  nour: "نور",
  noura: "نورة",
  ouafae: "وفاء",
  oumaima: "أميمة",
  rabia: "ربيعة",
  rajaa: "رجاء",
  rajae: "رجاء",
  rania: "رانيا",
  rim: "ريم",
  rkia: "رقية",
  rokia: "رقية",
  saadia: "السعدية",
  sadia: "سعدية",
  safa: "صفاء",
  safaa: "صفاء",
  safae: "صفاء",
  saida: "سعيدة",
  salima: "سليمة",
  salma: "سلمى",
  saloua: "سلوى",
  salwa: "سلوى",
  samia: "سامية",
  samira: "سميرة",
  sana: "سناء",
  sanaa: "سناء",
  sanae: "سناء",
  sara: "سارة",
  sarah: "سارة",
  siham: "سهام",
  sofia: "صوفيا",
  sonia: "صونيا",
  souad: "سعاد",
  soukaina: "سكينة",
  touria: "ثريا",
  wafa: "وفاء",
  wafaa: "وفاء",
  wafae: "وفاء",
  wiam: "وئام",
  wissal: "وصال",
  yasmin: "ياسمين",
  yasmine: "ياسمين",
  yousra: "يسرى",
  zahra: "الزهراء",
  zakia: "زكية",
  zhor: "زهور",
  zineb: "زينب",
  zoubida: "زبيدة",
};

// Build reverse map Arabic normalized -> canonical Latin
const AR_TO_LATIN_NAMES: Record<string, string> = {};
for (const [latin, ar] of Object.entries(LATIN_TO_AR_NAMES)) {
  const arKey = normalizeArabicKey(ar);
  if (!AR_TO_LATIN_NAMES[arKey]) {
    AR_TO_LATIN_NAMES[arKey] = titleCase(latin);
  }
}

// Common cities & countries across EN / FR / AR
const PLACE_DICTIONARY: Array<{ en: string; fr: string; ar: string; aliases?: string[] }> = [
  { en: "Azrou", fr: "Azrou", ar: "أزرو" },
  { en: "Ain Leuh", fr: "Aïn Leuh", ar: "عين اللوح", aliases: ["ainleuh", "ain leuh"] },
  { en: "Sidi Addi", fr: "Sidi Addi", ar: "سيدي عدي" },
  { en: "Tamesna", fr: "Tamesna", ar: "تامسنا" },
  { en: "Nouaceur", fr: "Nouaceur", ar: "النواصر", aliases: ["nouacer"] },
  { en: "Salé", fr: "Salé", ar: "سلا", aliases: ["sale"] },
  { en: "Meknes", fr: "Meknès", ar: "مكناس" },
  { en: "Fez", fr: "Fès", ar: "فاس", aliases: ["fes"] },
  { en: "Rabat", fr: "Rabat", ar: "الرباط" },
  { en: "Casablanca", fr: "Casablanca", ar: "الدار البيضاء", aliases: ["casa"] },
  { en: "Marrakech", fr: "Marrakech", ar: "مراكش", aliases: ["marrakesh"] },
  { en: "Tangier", fr: "Tanger", ar: "طنجة" },
  { en: "Agadir", fr: "Agadir", ar: "أكادير" },
  { en: "Oujda", fr: "Oujda", ar: "وجدة" },
  { en: "Kenitra", fr: "Kénitra", ar: "القنيطرة" },
  { en: "Tetouan", fr: "Tétouan", ar: "تطوان" },
  { en: "Ifrane", fr: "Ifrane", ar: "إفران" },
  { en: "Temara", fr: "Témara", ar: "تمارة" },
  { en: "Mohammedia", fr: "Mohammédia", ar: "المحمدية" },
  { en: "El Jadida", fr: "El Jadida", ar: "الجديدة" },
  { en: "Safi", fr: "Safi", ar: "آسفي" },
  { en: "Beni Mellal", fr: "Béni Mellal", ar: "بني ملال" },
  { en: "Nador", fr: "Nador", ar: "الناظور" },
  { en: "Khemisset", fr: "Khémisset", ar: "الخميسات" },
  { en: "Khenifra", fr: "Khénifra", ar: "خنيفرة" },
  { en: "Errachidia", fr: "Errachidia", ar: "الرشيدية" },
  { en: "Midelt", fr: "Midelt", ar: "ميدلت" },
  { en: "Sidi Kacem", fr: "Sidi Kacem", ar: "سيدي قاسم" },
  { en: "Settat", fr: "Settat", ar: "سطات" },
  { en: "Taza", fr: "Taza", ar: "تازة" },
  { en: "Morocco", fr: "Maroc", ar: "المغرب" },
  { en: "France", fr: "France", ar: "فرنسا" },
  { en: "Spain", fr: "Espagne", ar: "إسبانيا" },
  { en: "Italy", fr: "Italie", ar: "إيطاليا" },
  { en: "Germany", fr: "Allemagne", ar: "ألمانيا" },
  { en: "Belgium", fr: "Belgique", ar: "بلجيكا" },
  { en: "Netherlands", fr: "Pays-Bas", ar: "هولندا" },
  { en: "Switzerland", fr: "Suisse", ar: "سويسرا" },
  { en: "United Kingdom", fr: "Royaume-Uni", ar: "المملكة المتحدة", aliases: ["uk", "england"] },
  { en: "United States", fr: "États-Unis", ar: "الولايات المتحدة", aliases: ["usa", "us"] },
  { en: "Canada", fr: "Canada", ar: "كندا" },
  { en: "UAE", fr: "Émirats arabes unis", ar: "الإمارات", aliases: ["dubai"] },
  { en: "Saudi Arabia", fr: "Arabie saoudite", ar: "السعودية" },
  { en: "Qatar", fr: "Qatar", ar: "قطر" },
  { en: "Paris", fr: "Paris", ar: "باريس" },
  { en: "Lyon", fr: "Lyon", ar: "ليون" },
  { en: "Marseille", fr: "Marseille", ar: "مرسيليا" },
  { en: "Brussels", fr: "Bruxelles", ar: "بروكسل" },
  { en: "Montreal", fr: "Montréal", ar: "مونتريال" },
  { en: "Madrid", fr: "Madrid", ar: "مدريد" },
  { en: "Barcelona", fr: "Barcelone", ar: "برشلونة" },
  { en: "London", fr: "Londres", ar: "لندن" },
];

const PLACE_LOOKUP = new Map<string, { en: string; fr: string; ar: string }>();
for (const entry of PLACE_DICTIONARY) {
  PLACE_LOOKUP.set(normalizeLatinKey(entry.en), entry);
  PLACE_LOOKUP.set(normalizeLatinKey(entry.fr), entry);
  PLACE_LOOKUP.set(normalizeArabicKey(entry.ar), entry);
  for (const a of entry.aliases ?? []) {
    PLACE_LOOKUP.set(normalizeLatinKey(a), entry);
  }
}

/**
 * Phonetic Latin -> Arabic transliterator for Moroccan/French/English names not in the exact dictionary.
 */
function transliterateLatinWordToArabic(word: string): string {
  const norm = normalizeLatinKey(word);
  if (!norm) return word;
  if (LATIN_TO_AR_NAMES[norm]) return LATIN_TO_AR_NAMES[norm];

  // Handle common Maghrebi prefixes cleanly: ben..., bou..., ait..., el..., al...
  if (norm.startsWith("ben") && norm.length >= 6) {
    return "بن" + transliterateLatinWordToArabic(norm.slice(3));
  }
  if (norm.startsWith("bou") && norm.length >= 6) {
    return "بو" + transliterateLatinWordToArabic(norm.slice(3));
  }
  if (norm.startsWith("abdel") && norm.length >= 8) {
    return "عبد ال" + transliterateLatinWordToArabic(norm.slice(5));
  }

  let out = "";
  let i = 0;
  const len = norm.length;

  while (i < len) {
    const two = norm.slice(i, i + 2);
    const three = norm.slice(i, i + 3);

    if (three === "oui" && i + 3 === len) {
      out += "وي";
      i += 3;
      continue;
    }
    if (two === "ch" || two === "sh") {
      out += "ش";
      i += 2;
      continue;
    }
    if (two === "kh") {
      out += "خ";
      i += 2;
      continue;
    }
    if (two === "gh") {
      out += "غ";
      i += 2;
      continue;
    }
    if (two === "ph") {
      out += "ف";
      i += 2;
      continue;
    }
    if (two === "th") {
      out += "ث";
      i += 2;
      continue;
    }
    if (two === "dh") {
      out += "ذ";
      i += 2;
      continue;
    }
    if (two === "ou" || two === "oo") {
      out += "و";
      i += 2;
      continue;
    }
    if (two === "ai" || two === "ei" || two === "ey" || two === "ay") {
      out += i === 0 ? "أي" : "ي";
      i += 2;
      continue;
    }
    if (two === "aa") {
      out += "اء";
      i += 2;
      continue;
    }
    if (two === "ae" && i + 2 === len) {
      out += "اء";
      i += 2;
      continue;
    }

    const ch = norm[i];
    // Skip silent double consonants (e.g. mm, ss, ll)
    if (i > 0 && ch === norm[i - 1] && !/[aeiouy]/.test(ch)) {
      i += 1;
      continue;
    }

    const isStart = i === 0;
    const isEnd = i === len - 1;

    switch (ch) {
      case "a":
        out += isStart ? "أ" : isEnd ? "ة" : "ا";
        break;
      case "b":
        out += "ب";
        break;
      case "c":
        out += norm[i + 1] === "e" || norm[i + 1] === "i" ? "س" : "ك";
        break;
      case "d":
        out += "د";
        break;
      case "e":
        if (isStart) out += "إ";
        else if (isEnd) out += "";
        break;
      case "f":
        out += "ف";
        break;
      case "g":
        out += "غ";
        break;
      case "h":
        out += isStart ? "ح" : "ه";
        break;
      case "i":
        out += isStart ? "إي" : "ي";
        break;
      case "j":
        out += "ج";
        break;
      case "k":
        out += "ك";
        break;
      case "l":
        out += "ل";
        break;
      case "m":
        out += "م";
        break;
      case "n":
        out += "ن";
        break;
      case "o":
        out += isStart ? "أو" : "و";
        break;
      case "p":
        out += "ب";
        break;
      case "q":
        out += "ق";
        break;
      case "r":
        out += "ر";
        break;
      case "s":
        out += "س";
        break;
      case "t":
        out += "ت";
        break;
      case "u":
        out += "و";
        break;
      case "v":
        out += "ف";
        break;
      case "w":
        out += "و";
        break;
      case "x":
        out += "كس";
        break;
      case "y":
        out += "ي";
        break;
      case "z":
        out += "ز";
        break;
      default:
        out += ch;
        break;
    }
    i += 1;
  }

  return out || word;
}

/**
 * Phonetic Arabic -> Latin transliterator for custom Arabic names when viewed in EN or FR.
 */
function transliterateArabicWordToLatin(word: string, locale: Locale): string {
  const norm = normalizeArabicKey(word);
  if (!norm) return word;
  if (AR_TO_LATIN_NAMES[norm]) return AR_TO_LATIN_NAMES[norm];

  const useFrench = locale === "fr";
  const map: Record<string, string> = {
    ا: "a",
    ب: "b",
    ت: "t",
    ث: "th",
    ج: "j",
    ح: "h",
    خ: "kh",
    د: "d",
    ذ: "dh",
    ر: "r",
    ز: "z",
    س: "s",
    ش: useFrench ? "ch" : "sh",
    ص: "s",
    ض: "d",
    ط: "t",
    ظ: "z",
    ع: "a",
    غ: "gh",
    ف: "f",
    ق: "k",
    ك: "k",
    ل: "l",
    م: "m",
    ن: "n",
    ه: "h",
    و: useFrench ? "ou" : "u",
    ي: "i",
    ة: "a",
    ئ: "i",
    ؤ: "o",
    ء: "",
  };

  let out = "";
  let idx = 0;
  if (norm.startsWith("ال") && norm.length > 3) {
    out += "El ";
    idx = 2;
  }
  for (; idx < norm.length; idx++) {
    const ch = norm[idx];
    out += map[ch] ?? ch;
  }
  return titleCase(out);
}

/**
 * Translates seed/template role-style names like "Grandfather", "Uncle 3", "Aunt 1", "Grandchild 12"
 */
function translateTemplateName(raw: string, locale: Locale): string | null {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "grandfather" || lower === "grand-père" || trimmed === "الجد") {
    return locale === "ar" ? "الجد" : locale === "fr" ? "Grand-père" : "Grandfather";
  }
  if (lower === "grandmother" || lower === "grand-mère" || trimmed === "الجدة") {
    return locale === "ar" ? "الجدة" : locale === "fr" ? "Grand-mère" : "Grandmother";
  }

  const uncleMatch = trimmed.match(/^(?:uncle|oncle|العم)\s*(\d+)$/i);
  if (uncleMatch) {
    const n = uncleMatch[1];
    return locale === "ar" ? `العم ${n}` : locale === "fr" ? `Oncle ${n}` : `Uncle ${n}`;
  }

  const auntMatch = trimmed.match(/^(?:aunt|tante|العم[ةّ]+)\s*(\d+)$/i);
  if (auntMatch) {
    const n = auntMatch[1];
    return locale === "ar" ? `العمّة ${n}` : locale === "fr" ? `Tante ${n}` : `Aunt ${n}`;
  }

  const gcMatch = trimmed.match(/^(?:grandchild|petit-enfant|الحفيد|حفيد)\s*(\d+)$/i);
  if (gcMatch) {
    const n = gcMatch[1];
    return locale === "ar"
      ? `الحفيد ${n}`
      : locale === "fr"
        ? `Petit-enfant ${n}`
        : `Grandchild ${n}`;
  }

  return null;
}

/**
 * Translate or transliterate a person's name string into the target locale script.
 */
export function translatePersonName(raw: string, locale: Locale): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const templateHit = translateTemplateName(trimmed, locale);
  if (templateHit) return templateHit;

  const hasArabic = ARABIC_RE.test(trimmed);
  const hasLatin = LATIN_RE.test(trimmed);

  // Target: Arabic
  if (locale === "ar") {
    if (hasArabic && !hasLatin) return trimmed;
    const fullKey = normalizeLatinKey(trimmed);
    if (LATIN_TO_AR_NAMES[fullKey]) return LATIN_TO_AR_NAMES[fullKey];

    const tokens = trimmed.split(/\s+/);
    const out: string[] = [];
    for (let i = 0; i < tokens.length; i++) {
      // Check two-word compound names first (e.g., "El Mehdi", "Abdel Kader", "Fatima Zahra")
      if (i + 1 < tokens.length) {
        const pairKey = normalizeLatinKey(`${tokens[i]} ${tokens[i + 1]}`);
        if (LATIN_TO_AR_NAMES[pairKey]) {
          out.push(LATIN_TO_AR_NAMES[pairKey]);
          i += 1;
          continue;
        }
      }
      const tok = tokens[i];
      if (ARABIC_RE.test(tok)) {
        out.push(tok);
      } else if (/^\d+$/.test(tok)) {
        out.push(tok);
      } else {
        out.push(transliterateLatinWordToArabic(tok));
      }
    }
    return out.join(" ");
  }

  // Target: EN or FR (Latin script)
  if (hasLatin && !hasArabic) {
    return trimmed;
  }

  const arFullKey = normalizeArabicKey(trimmed);
  if (AR_TO_LATIN_NAMES[arFullKey]) return AR_TO_LATIN_NAMES[arFullKey];

  const tokens = trimmed.split(/\s+/);
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (i + 1 < tokens.length) {
      const pairKey = normalizeArabicKey(`${tokens[i]} ${tokens[i + 1]}`);
      if (AR_TO_LATIN_NAMES[pairKey]) {
        out.push(AR_TO_LATIN_NAMES[pairKey]);
        i += 1;
        continue;
      }
    }
    const tok = tokens[i];
    if (ARABIC_RE.test(tok)) {
      out.push(transliterateArabicWordToLatin(tok, locale));
    } else {
      out.push(tok);
    }
  }
  return out.join(" ");
}

export function getLocalizedFirstName(
  member: Pick<Member, "firstName">,
  locale: Locale
): string {
  return translatePersonName(member.firstName, locale);
}

export function getLocalizedFullName(
  member: Pick<Member, "firstName" | "lastName">,
  locale: Locale
): string {
  const rawFull = `${member.firstName} ${member.lastName}`.trim();
  const templateHit = translateTemplateName(rawFull, locale);
  if (templateHit) return templateHit;

  const first = translatePersonName(member.firstName, locale);
  const last = translatePersonName(member.lastName, locale);
  return `${first} ${last}`.trim();
}

export function getLocalizedInitials(
  member: Pick<Member, "firstName" | "lastName">,
  locale: Locale
): string {
  const full = getLocalizedFullName(member, locale);
  const parts = full.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (locale === "ar") {
    const clean = parts[0].startsWith("ال") && parts[0].length > 2 ? parts[0].slice(2) : parts[0];
    return clean.slice(0, 1);
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function getLocalizedPlace(raw: string | undefined, locale: Locale): string {
  if (!raw?.trim()) return "";
  const trimmed = raw.trim();
  const key = ARABIC_RE.test(trimmed)
    ? normalizeArabicKey(trimmed)
    : normalizeLatinKey(trimmed);
  const hit = PLACE_LOOKUP.get(key);
  if (hit) return hit[locale];
  return translatePersonName(trimmed, locale);
}

export function getLocalizedLocation(
  member: Pick<Member, "city" | "country">,
  locale: Locale
): string {
  const parts = [
    getLocalizedPlace(member.city, locale),
    getLocalizedPlace(member.country, locale),
  ].filter(Boolean);
  return parts.join(", ");
}

/**
 * Match a search query against BOTH stored original fields AND localized fields,
 * so relatives can search in Arabic, French, or English regardless of how a name was typed.
 */
export function memberMatchesSearch(
  member: Member,
  query: string,
  locale: Locale,
  parentNameRaw?: string,
  parentNameLocalized?: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const fields = [
    `${member.firstName} ${member.lastName}`,
    getLocalizedFullName(member, "en"),
    getLocalizedFullName(member, "fr"),
    getLocalizedFullName(member, "ar"),
    member.city ?? "",
    member.country ?? "",
    getLocalizedLocation(member, locale),
    member.job ?? "",
    parentNameRaw ?? "",
    parentNameLocalized ?? "",
  ];
  return fields.some((f) => f.toLowerCase().includes(q));
}
