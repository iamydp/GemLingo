// HuggingFace API service for fetching LiteRT model collection

import {GGUF_MODEL_REGISTRY} from '../constants/models';

const COLLECTION_SLUG =
  'litert-community/gemma-family-68c1cd9c54fc1e0c9c759ccc';
const HF_API = 'https://huggingface.co/api';

export type ModelCapability = 'text' | 'vision' | 'audio';
export type InferenceEngine = 'litert' | 'llama.cpp';

export type HFCollectionItem = {
  id: string; // repo id, e.g. "litert-community/gemma-4-E2B-it-litert-lm"
  author: string;
  gated: boolean | string; // false, "auto", "manual"
  downloads: number;
  likes: number;
  lastModified: string;
};

export type HFFileSibling = {
  rfilename: string;
  size: number;
  lfs?: {
    sha256: string;
    size: number;
  };
};

export type HFModelDetail = {
  id: string;
  author: string;
  gated: boolean | string;
  downloads: number;
  likes: number;
  lastModified: string;
  siblings: HFFileSibling[];
  cardData?: {
    base_model?: string[];
    tags?: string[];
  };
};

export type RemoteModel = {
  repoId: string;
  name: string;
  fileName: string;
  sizeBytes: number;
  downloadUrl: string;
  downloads: number;
  likes: number;
  capabilities: ModelCapability[];
  engine: InferenceEngine;
};

/**
 * Fetch the Gemma family collection from HuggingFace.
 * Returns only non-gated models that have .litertlm files.
 */
export async function fetchAvailableModels(): Promise<RemoteModel[]> {
  // 1. Fetch collection to get model repo IDs
  const collectionRes = await fetch(
    `${HF_API}/collections/${COLLECTION_SLUG}`,
  );
  if (!collectionRes.ok) {
    throw new Error(`Failed to fetch collection: ${collectionRes.status}`);
  }
  const collection = await collectionRes.json();

  // 2. Filter: only non-gated models (gated === false)
  const nonGatedItems: HFCollectionItem[] = (collection.items || []).filter(
    (item: HFCollectionItem) =>
      item.gated === false && item.id.toLowerCase().includes('gemma'),
  );

  // 3. For each model, fetch file details in parallel
  const modelPromises = nonGatedItems.map(item => fetchModelFiles(item));
  const results = await Promise.allSettled(modelPromises);

  const models: RemoteModel[] = [];
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      models.push(result.value);
    }
  }

  // 4. Merge static GGUF models (Hy-MT)
  const ggufModels: RemoteModel[] = GGUF_MODEL_REGISTRY.map(m => ({
    repoId: m.id,
    name: m.name,
    fileName: m.fileName,
    sizeBytes: m.sizeBytes,
    downloadUrl: m.url,
    downloads: 0,
    likes: 0,
    capabilities: m.capabilities as ModelCapability[],
    engine: 'llama.cpp' as const,
  }));

  return [...models, ...ggufModels];
}

/**
 * Infer model capabilities from base model name.
 * Gemma 4 / 3n = text + vision + audio (multimodal)
 * Gemma 3 4B+ = text + vision
 * Others = text only
 */
function inferCapabilities(baseModels?: string[]): ModelCapability[] {
  const name = (baseModels?.[0] || '').toLowerCase();

  // Gemma 4 is any-to-any multimodal
  if (name.includes('gemma-4')) {
    return ['text', 'vision', 'audio'];
  }
  // Gemma 3n is multimodal (vision + audio)
  if (name.includes('gemma-3n')) {
    return ['text', 'vision', 'audio'];
  }
  // Gemma 3 large models support vision
  if (name.includes('gemma-3') || name.includes('gemma3')) {
    if (name.includes('1b') || name.includes('270m')) {
      return ['text'];
    }
    return ['text', 'vision'];
  }
  return ['text'];
}

async function fetchModelFiles(
  item: HFCollectionItem,
): Promise<RemoteModel | null> {
  const res = await fetch(`${HF_API}/models/${item.id}?blobs=true`);
  if (!res.ok) {
    return null;
  }
  const detail: HFModelDetail = await res.json();

  // Find the primary .litertlm file (exclude web, qualcomm, mediatek variants)
  const litertFile = detail.siblings.find(
    s =>
      s.rfilename.endsWith('.litertlm') &&
      !s.rfilename.includes('web') &&
      !s.rfilename.includes('qualcomm') &&
      !s.rfilename.includes('mediatek'),
  );

  if (!litertFile) {
    return null;
  }

  // Build a readable model name from the repo ID
  // e.g. "litert-community/gemma-4-E2B-it-litert-lm" -> "Gemma 4 E2B-it"
  const repoName = item.id.split('/').pop() || item.id;
  const displayName = repoName
    .replace(/-litert-lm$/i, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());

  return {
    repoId: item.id,
    name: displayName,
    fileName: litertFile.rfilename,
    sizeBytes: litertFile.size,
    downloadUrl: `https://huggingface.co/${item.id}/resolve/main/${litertFile.rfilename}`,
    downloads: item.downloads,
    likes: item.likes,
    capabilities: inferCapabilities(detail.cardData?.base_model),
    engine: 'litert',
  };
}
