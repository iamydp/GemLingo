export type ModelCapability = 'text' | 'multimodal' | 'thinking';

export type ModelInfo = {
  id: string;
  name: string;
  fileName: string;
  size: string;
  sizeBytes: number;
  params: string;
  capabilities: ModelCapability[];
  description: string;
  url: string;
};

// Registry of known LiteRT-LM compatible models.
// Users see this list and can download whichever model they want.
export const MODEL_REGISTRY: ModelInfo[] = [
  {
    id: 'gemma-4-e2b-it',
    name: 'Gemma 4 E2B-it',
    fileName: 'gemma-4-e2b-it.litertlm',
    size: '1.5 GB',
    sizeBytes: 1610612736,
    params: '2.3B',
    capabilities: ['text', 'multimodal', 'thinking'],
    description:
      'Latest Gemma 4 model. Best translation quality with multimodal and thinking support.',
    url: 'https://huggingface.co/google/gemma-4-e2b-it-litert-lm/resolve/main/gemma-4-e2b-it.litertlm',
  },
  {
    id: 'gemma-3-1b-it',
    name: 'Gemma 3 1B-it',
    fileName: 'gemma-3-1b-it.litertlm',
    size: '0.6 GB',
    sizeBytes: 644245094,
    params: '1B',
    capabilities: ['text'],
    description:
      'Lightweight model for basic text translation. Fast and low memory usage.',
    url: 'https://huggingface.co/google/gemma-3-1b-it-litert-lm/resolve/main/gemma-3-1b-it.litertlm',
  },
  {
    id: 'gemma-3-4b-it',
    name: 'Gemma 3 4B-it',
    fileName: 'gemma-3-4b-it.litertlm',
    size: '2.5 GB',
    sizeBytes: 2684354560,
    params: '4B',
    capabilities: ['text', 'multimodal'],
    description:
      'Larger Gemma 3 model with multimodal support. Good balance of quality and speed.',
    url: 'https://huggingface.co/google/gemma-3-4b-it-litert-lm/resolve/main/gemma-3-4b-it.litertlm',
  },
  {
    id: 'gemma-4-e4b-it',
    name: 'Gemma 4 E4B-it',
    fileName: 'gemma-4-e4b-it.litertlm',
    size: '3.2 GB',
    sizeBytes: 3435973837,
    params: '4.6B',
    capabilities: ['text', 'multimodal', 'thinking'],
    description:
      'Larger Gemma 4 variant. Higher quality but requires more memory (8GB+ RAM recommended).',
    url: 'https://huggingface.co/google/gemma-4-e4b-it-litert-lm/resolve/main/gemma-4-e4b-it.litertlm',
  },
];
