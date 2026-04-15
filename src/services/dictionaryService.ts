import {FEWSHOT_EXAMPLES} from '../data/fewshots';
import {DICTIONARY} from '../data/dictionary';

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English', zh: 'Chinese', hi: 'Hindi', es: 'Spanish', ar: 'Arabic',
  fr: 'French', pt: 'Portuguese', ru: 'Russian', ur: 'Urdu', id: 'Indonesian',
  de: 'German', ja: 'Japanese', fa: 'Persian', tr: 'Turkish', ko: 'Korean',
  vi: 'Vietnamese', it: 'Italian', th: 'Thai', pl: 'Polish', uk: 'Ukrainian',
  my: 'Burmese', ms: 'Malay', tl: 'Filipino', uz: 'Uzbek', ne: 'Nepali',
  nl: 'Dutch', ro: 'Romanian', az: 'Azerbaijani', el: 'Greek', kk: 'Kazakh',
  hu: 'Hungarian', cs: 'Czech', sr: 'Serbian', sv: 'Swedish', he: 'Hebrew',
  bg: 'Bulgarian', hy: 'Armenian', da: 'Danish', fi: 'Finnish', no: 'Norwegian',
  sk: 'Slovak', mn: 'Mongolian', hr: 'Croatian', ka: 'Georgian', lt: 'Lithuanian',
  sl: 'Slovenian', lv: 'Latvian', et: 'Estonian', lo: 'Lao', km: 'Khmer',
};

/**
 * Build a few-shot example block for the target language.
 * Returns empty string if no examples are available.
 */
export function getFewShotBlock(targetLang: string): string {
  const examples = FEWSHOT_EXAMPLES[targetLang];
  if (!examples || examples.length === 0) {
    return '';
  }
  const langName = LANGUAGE_NAMES[targetLang] || targetLang;
  const lines = examples.map(
    ex => `English: ${ex.src} → ${langName}: ${ex.tgt}`,
  );
  return 'Translation examples:\n' + lines.join('\n');
}

/**
 * Look up dictionary terms that appear in the input text.
 * Returns a formatted string like "hospital=საავადმყოფო, water=წყალი"
 * Limited to maxTerms to avoid bloating the prompt.
 */
export function lookupTerms(
  text: string,
  targetLang: string,
  maxTerms: number = 12,
): string {
  const dict = DICTIONARY[targetLang];
  if (!dict) {
    return '';
  }

  const textLower = text.toLowerCase();
  const matches: string[] = [];

  // Check multi-word phrases first (longer matches are more valuable)
  const entries = Object.entries(dict).sort(
    (a, b) => b[0].length - a[0].length,
  );

  for (const [en, target] of entries) {
    // Word boundary check: the English term must appear as a word in the text
    const regex = new RegExp(`\\b${escapeRegex(en)}\\b`, 'i');
    if (regex.test(textLower)) {
      matches.push(`${en}=${target}`);
      if (matches.length >= maxTerms) {
        break;
      }
    }
  }

  return matches.join(', ');
}

/**
 * Post-verification: check if key dictionary terms appear in the output.
 * Returns list of terms that were expected but missing from the translation.
 */
export function verifyTranslation(
  input: string,
  output: string,
  targetLang: string,
): {missing: string[]; total: number} {
  const dict = DICTIONARY[targetLang];
  if (!dict) {
    return {missing: [], total: 0};
  }

  const inputLower = input.toLowerCase();
  const missing: string[] = [];
  let total = 0;

  for (const [en, target] of Object.entries(dict)) {
    const regex = new RegExp(`\\b${escapeRegex(en)}\\b`, 'i');
    if (regex.test(inputLower)) {
      total++;
      // Check if the expected translation appears in the output
      if (!output.includes(target)) {
        missing.push(`${en}(${target})`);
      }
    }
  }

  return {missing, total};
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
