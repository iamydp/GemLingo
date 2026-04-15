import ReactNativeBlobUtil from 'react-native-blob-util';
import {SCENE_PROMPTS} from '../constants';
import type {LanguageCode, SceneMode} from '../constants';
import {getFewShotBlock, lookupTerms, verifyTranslation} from './dictionaryService';

export type ExternalModelConfig = {
  enabled: boolean;
  apiUrl: string;
  apiKey: string;
  modelName: string;
};

type StateListener = () => void;

const CONFIG_FILE = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/external_model.json`;

const DEFAULT_CONFIG: ExternalModelConfig = {
  enabled: false,
  apiUrl: '',
  apiKey: '',
  modelName: '',
};

let config: ExternalModelConfig = {...DEFAULT_CONFIG};
const listeners: StateListener[] = [];

function notify() {
  listeners.forEach(fn => fn());
}

// --- Persistence ---

export async function loadExternalModelConfig(): Promise<ExternalModelConfig> {
  try {
    const exists = await ReactNativeBlobUtil.fs.exists(CONFIG_FILE);
    if (!exists) {
      return config;
    }
    const raw = await ReactNativeBlobUtil.fs.readFile(CONFIG_FILE, 'utf8');
    const saved = JSON.parse(raw);
    config = {
      enabled: saved.enabled ?? false,
      apiUrl: saved.apiUrl ?? '',
      apiKey: saved.apiKey ?? '',
      modelName: saved.modelName ?? '',
    };
  } catch {
    config = {...DEFAULT_CONFIG};
  }
  return config;
}

async function saveConfig(): Promise<void> {
  const data = JSON.stringify(config);
  await ReactNativeBlobUtil.fs.writeFile(CONFIG_FILE, data, 'utf8');
}

// --- Getters ---

export function getExternalModelConfig(): ExternalModelConfig {
  return {...config};
}

export function isExternalModelEnabled(): boolean {
  return config.enabled && config.apiUrl.length > 0 && config.modelName.length > 0;
}

// --- Setters ---

export async function setExternalModelEnabled(enabled: boolean): Promise<void> {
  config.enabled = enabled;
  notify();
  await saveConfig();
}

export async function setExternalModelConfig(
  update: Partial<Omit<ExternalModelConfig, 'enabled'>>,
): Promise<void> {
  if (update.apiUrl !== undefined) {
    config.apiUrl = update.apiUrl;
  }
  if (update.apiKey !== undefined) {
    config.apiKey = update.apiKey;
  }
  if (update.modelName !== undefined) {
    config.modelName = update.modelName;
  }
  notify();
  await saveConfig();
}

// --- Listeners ---

export function onExternalModelChange(listener: StateListener): () => void {
  listeners.push(listener);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx >= 0) {
      listeners.splice(idx, 1);
    }
  };
}

// --- Build chat completions URL from user-provided base ---

function buildApiUrl(userUrl: string): string {
  let base = userUrl.trim().replace(/\/+$/, '');
  // If user pasted .../models, strip it to get the base
  if (base.endsWith('/models')) {
    base = base.slice(0, -'/models'.length);
  }
  // If the base already ends with /chat/completions, use as-is
  if (base.endsWith('/chat/completions')) {
    return base;
  }
  return `${base}/chat/completions`;
}

// --- Prompt builder (same as local, reused for consistency) ---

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

type TranslateParams = {
  text: string;
  sourceLang: LanguageCode | 'auto';
  targetLang: LanguageCode;
  scene: SceneMode;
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

  const fewShot = getFewShotBlock(targetLang);
  if (fewShot) {
    prompt += fewShot + '\n\n';
  }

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

export type ExternalInferenceStats = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  totalTimeMs: number;
  ttftMs: number;
};

let lastExternalStats: ExternalInferenceStats | null = null;

export function getLastExternalStats(): ExternalInferenceStats | null {
  return lastExternalStats;
}

// --- External API call ---

export async function translateWithExternalModel(
  params: TranslateParams,
): Promise<string> {
  const {apiUrl, apiKey, modelName} = config;

  if (!apiUrl || !modelName) {
    throw new Error('External model not configured');
  }

  const prompt = buildPrompt(params);
  const url = buildApiUrl(apiUrl);

  console.log('[ExternalModel] Calling:', url, 'model:', modelName);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const body = JSON.stringify({
    model: modelName,
    messages: [{role: 'user', content: prompt}],
    temperature: 0.3,
  });

  const startTime = Date.now();

  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body,
  });

  const ttftMs = Date.now() - startTime;

  if (!resp.ok) {
    const errBody = await resp.text();
    throw new Error(errBody || `HTTP ${resp.status}`);
  }

  const data = await resp.json();
  const totalTimeMs = Date.now() - startTime;

  const content = data?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error(JSON.stringify(data));
  }

  const usage = data?.usage;
  lastExternalStats = {
    promptTokens: usage?.prompt_tokens ?? 0,
    completionTokens: usage?.completion_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? (usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0),
    totalTimeMs,
    ttftMs,
  };

  console.log(
    `[ExternalModel] ${lastExternalStats.totalTokens} tokens, ${totalTimeMs}ms, TTFT ${ttftMs}ms`,
  );

  const trimmed = content.trim();

  // Post-verification (same as local)
  const verification = verifyTranslation(params.text, trimmed, params.targetLang);
  if (verification.total > 0) {
    if (verification.missing.length > 0) {
      console.warn(
        `[ExternalModel] Verification: ${verification.missing.length}/${verification.total} terms may be incorrect:`,
        verification.missing.join(', '),
      );
    } else {
      console.log(
        `[ExternalModel] Verification: ${verification.total} key terms matched`,
      );
    }
  }

  return trimmed;
}
