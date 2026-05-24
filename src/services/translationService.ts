import {createLLM, type LiteRTLMInstance} from 'react-native-litert-lm';
import {SCENE_PROMPTS} from '../constants';
import type {LanguageCode, SceneMode} from '../constants';
import {getActiveModel} from './modelService';
import {getFewShotBlock, lookupTerms, verifyTranslation} from './dictionaryService';
import {isExternalModelEnabled, translateWithExternalModel} from './externalModelService';
import {
  loadLlamaModel,
  translateWithLlama,
  releaseLlamaModel,
  getLlamaLoadedPath,
  preloadLlamaModel,
} from './llamaService';

type TranslateParams = {
  text: string;
  sourceLang: LanguageCode | 'auto';
  targetLang: LanguageCode;
  scene: SceneMode;
};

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

function buildPrompt(params: TranslateParams): string {
  const {text, sourceLang, targetLang, scene} = params;
  const scenePrompt = SCENE_PROMPTS[scene];
  const sourceLabel =
    sourceLang === 'auto'
      ? 'the detected language'
      : LANGUAGE_NAMES[sourceLang] || sourceLang;
  const targetLabel = LANGUAGE_NAMES[targetLang] || targetLang;

  let prompt = scenePrompt + '\n\n';

  // Few-shot examples for the target language
  const fewShot = getFewShotBlock(targetLang);
  if (fewShot) {
    prompt += fewShot + '\n\n';
  }

  // Dictionary terms found in the input
  const dictTerms = lookupTerms(text, targetLang);
  if (dictTerms) {
    prompt += `Reference vocabulary: ${dictTerms}\n\n`;
  }

  prompt += `Translate from ${sourceLabel} to ${targetLabel}.\n`;
  prompt += 'Output ONLY the translated text, nothing else.\n';
  prompt +=
    'For person names, do NOT translate the meaning. Instead, transliterate the pronunciation into the target language.\n\n';
  prompt += text;

  return prompt;
}

// Singleton LLM engine
let llm: LiteRTLMInstance | null = null;
let loadedModelPath: string | null = null;
let currentBackend: 'gpu' | 'cpu' = 'gpu';

async function loadModel(
  filePath: string,
  backend: 'gpu' | 'cpu',
): Promise<void> {
  if (llm) {
    try {
      llm.close();
    } catch {}
  }
  llm = createLLM();
  const config = {maxTokens: 1024, temperature: 0.3, topK: 20};
  await llm.loadModel(filePath, {...config, backend});
  currentBackend = backend;
  loadedModelPath = filePath;
  console.log(`[Translation] Model loaded (${backend})`);
}

async function ensureModel(): Promise<LiteRTLMInstance> {
  const active = getActiveModel();
  if (!active) {
    throw new Error('NO_MODEL');
  }

  // Release llama context if switching back to LiteRT
  if (getLlamaLoadedPath()) {
    await releaseLlamaModel();
  }

  // Reuse if same model is already loaded
  if (llm && loadedModelPath === active.filePath) {
    try {
      if (llm.isReady()) {
        return llm;
      }
    } catch {
      // isReady failed — engine is stale, reload below
    }
  }

  console.log('[Translation] Loading model:', active.filePath);

  try {
    await loadModel(active.filePath, 'gpu');
  } catch (gpuErr) {
    console.warn('[Translation] GPU loadModel failed, falling back to CPU:', gpuErr);
    await loadModel(active.filePath, 'cpu');
  }

  return llm!;
}

export async function translateText(params: TranslateParams): Promise<string> {
  // Route to external model when enabled
  if (isExternalModelEnabled()) {
    return translateWithExternalModel(params);
  }

  const active = getActiveModel();
  if (!active) {
    throw new Error('NO_MODEL');
  }

  // Route to llama.cpp engine for GGUF models
  if (active.engine === 'llama.cpp') {
    return translateWithLlamaCpp(params);
  }

  // LiteRT path
  const engine = await ensureModel();

  // Reset conversation to avoid context from previous translations
  engine.resetConversation();

  const prompt = buildPrompt(params);
  console.log('[Translation] Prompt length:', prompt.length);

  let result: string;
  try {
    result = await engine.sendMessage(prompt);
  } catch (err: any) {
    // GPU inference can fail at runtime (e.g. missing OpenCL)
    // Fall back to CPU and retry
    if (currentBackend === 'gpu' && loadedModelPath) {
      console.warn('[Translation] sendMessage failed on GPU, reloading with CPU:', err?.message);
      await loadModel(loadedModelPath, 'cpu');
      llm!.resetConversation();
      result = await llm!.sendMessage(prompt);
    } else {
      throw err;
    }
  }

  const stats = engine.getStats();
  let memoryMB = 0;
  try {
    const mem = engine.getMemoryUsage();
    memoryMB = Math.round(mem.residentBytes / (1024 * 1024));
  } catch {}
  console.log(
    `[Translation] ${stats.tokensPerSecond.toFixed(1)} tok/s, ${stats.totalTime}ms, ${memoryMB}MB`,
  );

  lastInferenceStats = {
    engine: 'litert',
    backend: currentBackend,
    tokensPerSecond: stats.tokensPerSecond,
    totalTime: stats.totalTime,
    promptTokens: stats.promptTokens,
    completionTokens: stats.completionTokens,
    memoryMB,
  };

  const trimmed = result.trim();

  // Post-verification: check if key dictionary terms appear in the output
  const verification = verifyTranslation(params.text, trimmed, params.targetLang);
  if (verification.total > 0) {
    if (verification.missing.length > 0) {
      console.warn(
        `[Translation] Verification: ${verification.missing.length}/${verification.total} terms may be incorrect:`,
        verification.missing.join(', '),
      );
    } else {
      console.log(
        `[Translation] Verification: ${verification.total} key terms matched`,
      );
    }
  }

  return trimmed;
}

async function translateWithLlamaCpp(params: TranslateParams): Promise<string> {
  const active = getActiveModel();
  if (!active) {
    throw new Error('NO_MODEL');
  }

  // Release LiteRT engine if loaded (memory mutual exclusion)
  if (llm) {
    try {
      llm.close();
    } catch {}
    llm = null;
    loadedModelPath = null;
  }

  // Load llama model
  await loadLlamaModel(active.filePath);

  const {text, stats} = await translateWithLlama(params);

  lastInferenceStats = {
    engine: 'llama.cpp',
    backend: 'cpu',
    tokensPerSecond: stats.tokensPerSecond,
    totalTime: stats.totalTime,
    promptTokens: stats.promptTokens,
    completionTokens: stats.completionTokens,
    memoryMB: 0,
  };

  // Post-verification: check if key dictionary terms appear in the output
  const verification = verifyTranslation(params.text, text, params.targetLang);
  if (verification.total > 0) {
    if (verification.missing.length > 0) {
      console.warn(
        `[LlamaCpp] Verification: ${verification.missing.length}/${verification.total} terms may be incorrect:`,
        verification.missing.join(', '),
      );
    } else {
      console.log(
        `[LlamaCpp] Verification: ${verification.total} key terms matched`,
      );
    }
  }

  return text;
}

export type InferenceStats = {
  engine: 'litert' | 'llama.cpp';
  backend: 'gpu' | 'cpu';
  tokensPerSecond: number;
  totalTime: number;
  promptTokens: number;
  completionTokens: number;
  memoryMB: number;
};

let lastInferenceStats: InferenceStats | null = null;

export function getLastInferenceStats(): InferenceStats | null {
  return lastInferenceStats;
}

export type RawInferenceResult = {
  text: string;
  promptTokens: number;
  completionTokens: number;
};

export async function rawInference(prompt: string): Promise<RawInferenceResult> {
  const engine = await ensureModel();
  engine.resetConversation();

  const result = await engine.sendMessage(prompt);
  const stats = engine.getStats();

  return {
    text: result.trim(),
    promptTokens: stats.promptTokens,
    completionTokens: stats.completionTokens,
  };
}

export function releaseModel() {
  if (llm) {
    try {
      llm.close();
    } catch {}
    llm = null;
    loadedModelPath = null;
  }
  // Also release llama if loaded
  releaseLlamaModel();
}

export async function preloadModel(): Promise<boolean> {
  try {
    const active = getActiveModel();
    if (!active) {
      return false;
    }

    if (active.engine === 'llama.cpp') {
      // Release LiteRT if loaded
      if (llm) {
        try {
          llm.close();
        } catch {}
        llm = null;
        loadedModelPath = null;
      }
      return await preloadLlamaModel(active.filePath);
    }

    // LiteRT path
    const engine = await ensureModel();
    // Warmup: first inference has extra latency (KV cache init, GPU shader compilation).
    // Send a tiny message to absorb that cost during preload instead of first real translation.
    try {
      engine.resetConversation();
      await engine.sendMessage('hi');
      engine.resetConversation();
    } catch {}
    return true;
  } catch {
    return false;
  }
}
