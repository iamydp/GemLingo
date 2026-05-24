import {initLlama, type LlamaContext} from '@pocketpalai/llama.rn';
import type {LanguageCode, SceneMode} from '../constants';

export type TranslateParams = {
  text: string;
  sourceLang: LanguageCode | 'auto';
  targetLang: LanguageCode;
  scene: SceneMode;
};

export type LlamaInferenceStats = {
  tokensPerSecond: number;
  totalTime: number;
  promptTokens: number;
  completionTokens: number;
};

// Singleton context
let context: LlamaContext | null = null;
let loadedModelPath: string | null = null;

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  zh: 'Chinese',
  hi: 'Hindi',
  es: 'Spanish',
  ar: 'Arabic',
  fr: 'French',
  pt: 'Portuguese',
  ru: 'Russian',
  ur: 'Urdu',
  id: 'Indonesian',
  de: 'German',
  ja: 'Japanese',
  fa: 'Persian',
  tr: 'Turkish',
  ko: 'Korean',
  vi: 'Vietnamese',
  it: 'Italian',
  th: 'Thai',
  pl: 'Polish',
  uk: 'Ukrainian',
  my: 'Burmese',
  ms: 'Malay',
  tl: 'Filipino',
  uz: 'Uzbek',
  ne: 'Nepali',
  nl: 'Dutch',
  ro: 'Romanian',
  az: 'Azerbaijani',
  el: 'Greek',
  kk: 'Kazakh',
  hu: 'Hungarian',
  cs: 'Czech',
  sr: 'Serbian',
  sv: 'Swedish',
  he: 'Hebrew',
  bg: 'Bulgarian',
  hy: 'Armenian',
  da: 'Danish',
  fi: 'Finnish',
  no: 'Norwegian',
  sk: 'Slovak',
  mn: 'Mongolian',
  hr: 'Croatian',
  ka: 'Georgian',
  lt: 'Lithuanian',
  sl: 'Slovenian',
  lv: 'Latvian',
  et: 'Estonian',
  lo: 'Lao',
  km: 'Khmer',
};

// Hy-MT uses Hunyuan chat template with special tokens
function buildHyMTPrompt(params: TranslateParams): string {
  const sourceLabel =
    params.sourceLang === 'auto'
      ? ''
      : `from ${LANGUAGE_NAMES[params.sourceLang] || params.sourceLang} `;
  const targetLabel = LANGUAGE_NAMES[params.targetLang] || params.targetLang;

  const system = `You are a professional translator. Translate ${sourceLabel}to ${targetLabel}. Output ONLY the translated text.`;

  // Hunyuan chat template format
  return (
    `<｜hy_begin▁of▁sentence｜>${system}<｜hy_place▁holder▁no▁3｜>` +
    `<｜hy_User｜>${params.text}` +
    `<｜hy_Assistant｜>`
  );
}

export async function loadLlamaModel(filePath: string): Promise<void> {
  // Already loaded
  if (context && loadedModelPath === filePath) {
    return;
  }

  // Release previous context
  if (context) {
    await context.release();
    context = null;
    loadedModelPath = null;
  }

  console.log('[LlamaService] Loading model:', filePath);

  context = await initLlama({
    model: filePath,
    n_ctx: 2048,
    n_threads: 4,
    n_gpu_layers: 0, // CPU-only for broad device compatibility
    use_mlock: true,
  });

  loadedModelPath = filePath;
  console.log('[LlamaService] Model loaded successfully');
}

export async function translateWithLlama(
  params: TranslateParams,
): Promise<{text: string; stats: LlamaInferenceStats}> {
  if (!context) {
    throw new Error('Llama model not loaded');
  }

  const prompt = buildHyMTPrompt(params);
  console.log('[LlamaService] Prompt length:', prompt.length);

  const startTime = Date.now();

  const result = await context.completion({
    prompt,
    n_predict: 512,
    temperature: 0.3,
    top_k: 20,
    stop: ['<｜hy_place▁holder▁no▁2｜>', '<｜hy_User｜>', '<｜hy_begin▁of▁sentence｜>'],
  });

  const totalTime = Date.now() - startTime;
  const completionTokens = result.timings?.predicted_n ?? 0;
  const promptTokens = result.timings?.prompt_n ?? 0;
  const tokensPerSecond = result.timings?.predicted_per_second ?? 0;

  console.log(
    `[LlamaService] ${tokensPerSecond.toFixed(1)} tok/s, ${totalTime}ms`,
  );

  return {
    text: result.text.trim(),
    stats: {
      tokensPerSecond,
      totalTime,
      promptTokens,
      completionTokens,
    },
  };
}

export async function preloadLlamaModel(filePath: string): Promise<boolean> {
  try {
    await loadLlamaModel(filePath);
    // Warmup inference
    if (context) {
      await context.completion({
        prompt: '<｜hy_begin▁of▁sentence｜>hi<｜hy_place▁holder▁no▁3｜><｜hy_User｜>hello<｜hy_Assistant｜>',
        n_predict: 5,
        temperature: 0.1,
      });
    }
    return true;
  } catch (err) {
    console.warn('[LlamaService] Preload failed:', err);
    return false;
  }
}

export async function releaseLlamaModel(): Promise<void> {
  if (context) {
    try {
      await context.release();
    } catch {}
    context = null;
    loadedModelPath = null;
    console.log('[LlamaService] Model released');
  }
}

export function getLlamaLoadedPath(): string | null {
  return loadedModelPath;
}

export function isLlamaReady(): boolean {
  return context !== null;
}
