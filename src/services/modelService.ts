import ReactNativeBlobUtil from 'react-native-blob-util';
import type {RemoteModel, ModelCapability, InferenceEngine} from './huggingfaceService';

export type DownloadedModel = {
  repoId: string;
  name: string;
  fileName: string;
  filePath: string;
  sizeBytes: number;
  downloadedAt: number;
  capabilities: ModelCapability[];
  engine: InferenceEngine;
};

export type DownloadProgress = {
  modelId: string;
  progress: number; // 0-100
  downloadedBytes: number;
  totalBytes: number;
  speed: number; // bytes per second
  etaSeconds: number; // estimated remaining time in seconds
};

type DownloadListener = (progress: DownloadProgress) => void;
type StateListener = () => void;

// State
let downloadedModels: DownloadedModel[] = [];
let activeModelId: string | null = null;
let currentDownload: {
  modelId: string;
  model: RemoteModel;
  progress: number;
  downloadedBytes: number;
  paused: boolean;
  _userInitiatedPause: boolean;
  fetchTask: any | null;
  destPath: string;
  lastSpeedTime: number;
  lastSpeedBytes: number;
  speed: number;
  retryCount: number;
} | null = null;

const downloadListeners: DownloadListener[] = [];
const stateListeners: StateListener[] = [];

// Persistence file path
const MODELS_DIR = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/models`;
const STATE_FILE = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/model_state.json`;

function notifyState() {
  stateListeners.forEach(fn => fn());
}

// --- Persistence ---

async function ensureModelsDir() {
  const exists = await ReactNativeBlobUtil.fs.isDir(MODELS_DIR);
  if (!exists) {
    await ReactNativeBlobUtil.fs.mkdir(MODELS_DIR);
  }
}

async function saveState() {
  const state = JSON.stringify({downloadedModels, activeModelId});
  await ReactNativeBlobUtil.fs.writeFile(STATE_FILE, state, 'utf8');
}

export async function loadState() {
  try {
    const exists = await ReactNativeBlobUtil.fs.exists(STATE_FILE);
    if (!exists) {
      return;
    }
    const raw = await ReactNativeBlobUtil.fs.readFile(STATE_FILE, 'utf8');
    const state = JSON.parse(raw);
    downloadedModels = state.downloadedModels || [];
    activeModelId = state.activeModelId || null;

    // Verify files still exist
    const verified: DownloadedModel[] = [];
    for (const m of downloadedModels) {
      const fileExists = await ReactNativeBlobUtil.fs.exists(m.filePath);
      if (fileExists) {
        verified.push({...m, engine: m.engine || 'litert'});
      }
    }
    downloadedModels = verified;
    if (activeModelId && !downloadedModels.some(m => m.repoId === activeModelId)) {
      activeModelId = downloadedModels.length > 0 ? downloadedModels[0].repoId : null;
    }
    notifyState();
  } catch {
    downloadedModels = [];
    activeModelId = null;
  }
}

// --- Getters ---

export function getDownloadedModels(): DownloadedModel[] {
  return [...downloadedModels];
}
export function getActiveModelId(): string | null {
  return activeModelId;
}
export function getActiveModel(): DownloadedModel | null {
  if (!activeModelId) {
    return null;
  }
  return downloadedModels.find(m => m.repoId === activeModelId) || null;
}
export function isModelDownloaded(repoId: string): boolean {
  return downloadedModels.some(m => m.repoId === repoId);
}
export function getCurrentDownload() {
  if (!currentDownload) {
    return null;
  }
  return {
    modelId: currentDownload.modelId,
    progress: currentDownload.progress,
    paused: currentDownload.paused,
  };
}
export function getModelFilePath(repoId: string): string | null {
  const m = downloadedModels.find(dm => dm.repoId === repoId);
  return m ? m.filePath : null;
}

// --- Setters ---

export async function setActiveModel(repoId: string) {
  if (!isModelDownloaded(repoId)) {
    return;
  }
  activeModelId = repoId;
  notifyState();
  await saveState();
}

// --- Listeners ---

export function onDownloadProgress(listener: DownloadListener): () => void {
  downloadListeners.push(listener);
  return () => {
    const idx = downloadListeners.indexOf(listener);
    if (idx >= 0) {
      downloadListeners.splice(idx, 1);
    }
  };
}

export function onStateChange(listener: StateListener): () => void {
  stateListeners.push(listener);
  return () => {
    const idx = stateListeners.indexOf(listener);
    if (idx >= 0) {
      stateListeners.splice(idx, 1);
    }
  };
}

// No longer pre-resolving redirects — let the native HTTP client (OkHttp)
// handle HuggingFace's 302 redirect to CDN natively, since the CDN URL
// may contain signed params bound to the resolving session.

// --- Get partial file size (for resume) ---

async function getPartialFileSize(path: string): Promise<number> {
  try {
    const exists = await ReactNativeBlobUtil.fs.exists(path);
    if (!exists) {
      return 0;
    }
    const stat = await ReactNativeBlobUtil.fs.stat(path);
    return parseInt(String(stat.size), 10) || 0;
  } catch {
    return 0;
  }
}

// --- Download (start or resume) ---

async function checkDiskSpace(requiredBytes: number): Promise<void> {
  try {
    const stat = await ReactNativeBlobUtil.fs.df();
    const freeBytes = stat.free;
    console.log(`[ModelService] Disk space: free=${freeBytes}, required=${requiredBytes}`);
    if (freeBytes < requiredBytes * 1.05) {
      // Need at least 5% more than file size for safety margin
      throw new Error(
        `ENOSPC:${formatBytes(freeBytes)}:${formatBytes(requiredBytes)}`,
      );
    }
  } catch (err: any) {
    if (err?.message?.startsWith('ENOSPC:')) {
      throw err;
    }
    // If df() fails, proceed anyway
  }
}

export async function downloadModel(model: RemoteModel): Promise<void> {
  if (isModelDownloaded(model.repoId)) {
    return;
  }

  // If resuming the same model
  if (currentDownload && currentDownload.modelId === model.repoId && currentDownload.paused) {
    return resumeDownload();
  }

  if (currentDownload) {
    return; // Another download in progress
  }

  await ensureModelsDir();
  await checkDiskSpace(model.sizeBytes);

  const destPath = `${MODELS_DIR}/${model.fileName}`;

  currentDownload = {
    modelId: model.repoId,
    model,
    progress: 0,
    downloadedBytes: 0,
    paused: false,
    _userInitiatedPause: false,
    fetchTask: null,
    destPath,
    lastSpeedTime: Date.now(),
    lastSpeedBytes: 0,
    speed: 0,
    retryCount: 0,
  };
  notifyState();

  await executeDownload();
}

async function executeDownload(): Promise<void> {
  const dl = currentDownload;
  if (!dl) {
    return;
  }

  try {
    // Check if partial file exists (for resume)
    const existingSize = await getPartialFileSize(dl.destPath);

    // Use original HuggingFace URL — let native OkHttp follow the 302 redirect
    const downloadUrl = dl.model.downloadUrl;
    console.log('[ModelService] Starting download:', downloadUrl);
    console.log('[ModelService] Dest path:', dl.destPath);
    console.log('[ModelService] Existing size (resume):', existingSize);

    // Build headers
    const headers: Record<string, string> = {
      'User-Agent': 'GemLingo/1.0',
    };
    if (existingSize > 0) {
      headers['Range'] = `bytes=${existingSize}-`;
    }

    const task = ReactNativeBlobUtil.config({
      path: dl.destPath,
      overwrite: existingSize === 0, // append when resuming
      timeout: 0, // No timeout for large model downloads (2-4 GB)
    }).fetch('GET', downloadUrl, headers);

    dl.fetchTask = task;

    task.progress({interval: 500}, (received: string | number, total: string | number) => {
      const receivedNum = typeof received === 'string' ? parseInt(received, 10) : received;
      const totalNum = typeof total === 'string' ? parseInt(total, 10) : total;

      const actualReceived = existingSize + receivedNum;
      const actualTotal = existingSize + (totalNum || dl.model.sizeBytes - existingSize);
      const pct = actualTotal > 0 ? Math.min(Math.round((actualReceived / actualTotal) * 100), 99) : 0;

      // Calculate speed
      const now = Date.now();
      const timeDelta = (now - dl.lastSpeedTime) / 1000; // seconds
      if (timeDelta >= 1) {
        const bytesDelta = actualReceived - dl.lastSpeedBytes;
        dl.speed = bytesDelta / timeDelta;
        dl.lastSpeedTime = now;
        dl.lastSpeedBytes = actualReceived;
      }

      dl.progress = pct;
      dl.downloadedBytes = actualReceived;

      const remainingBytes = dl.model.sizeBytes - actualReceived;
      const etaSeconds = dl.speed > 0 ? remainingBytes / dl.speed : 0;

      const progress: DownloadProgress = {
        modelId: dl.modelId,
        progress: pct,
        downloadedBytes: actualReceived,
        totalBytes: dl.model.sizeBytes,
        speed: dl.speed,
        etaSeconds,
      };
      downloadListeners.forEach(fn => fn(progress));
    });

    const res = await task;

    // Verify the response was successful
    const status = res.info().status;
    if (status >= 400) {
      throw new Error(`HTTP ${status}`);
    }

    // Register the downloaded model
    downloadedModels.push({
      repoId: dl.modelId,
      name: dl.model.name,
      fileName: dl.model.fileName,
      filePath: dl.destPath,
      sizeBytes: dl.model.sizeBytes,
      downloadedAt: Date.now(),
      capabilities: dl.model.capabilities || ['text'],
      engine: dl.model.engine || 'litert',
    });

    if (!activeModelId) {
      activeModelId = dl.modelId;
    }

    currentDownload = null;
    notifyState();
    await saveState();
  } catch (err: any) {
    console.log('[ModelService] Download error:', JSON.stringify(err));
    console.log('[ModelService] Error message:', err?.message);
    console.log('[ModelService] User initiated pause?', dl._userInitiatedPause);

    if (dl._userInitiatedPause) {
      // User explicitly pressed pause — don't retry, keep partial file
      notifyState();
      return;
    }

    // Don't retry on disk space errors — retrying won't help
    const isStorageError = /ENOSPC/i.test(err?.message || '');

    // Any other error (network drop, CDN timeout, "canceled" race condition,
    // "Download interrupted.", etc.) — auto-retry with resume
    const MAX_RETRIES = 5;
    if (!isStorageError && dl.retryCount < MAX_RETRIES) {
      dl.retryCount++;
      console.log(`[ModelService] Auto-retry ${dl.retryCount}/${MAX_RETRIES}...`);
      // Reset state for retry
      dl.paused = false;
      dl.lastSpeedTime = Date.now();
      dl.lastSpeedBytes = dl.downloadedBytes;
      dl.speed = 0;
      dl.fetchTask = null;
      notifyState();
      // Exponential backoff: 2s, 4s, 8s, 16s, 32s
      const delay = 2000 * Math.pow(2, dl.retryCount - 1);
      await new Promise<void>(resolve => setTimeout(() => resolve(), delay));
      if (dl._userInitiatedPause) {
        // User paused during the retry delay
        notifyState();
        return;
      }
      return executeDownload();
    }

    // All retries exhausted — clean up and fail
    try {
      const mainExists = await ReactNativeBlobUtil.fs.exists(dl.destPath);
      if (mainExists) {
        await ReactNativeBlobUtil.fs.unlink(dl.destPath);
      }
    } catch {}

    currentDownload = null;
    notifyState();
    throw new Error(err?.message || 'Download failed');
  }
}

// --- Pause ---

export function pauseDownload() {
  if (!currentDownload || currentDownload.paused) {
    return;
  }
  console.log('[ModelService] pauseDownload called by user');
  currentDownload.paused = true;
  currentDownload._userInitiatedPause = true;
  if (currentDownload.fetchTask) {
    currentDownload.fetchTask.cancel();
    currentDownload.fetchTask = null;
  }
  notifyState();
}

// --- Resume ---

export async function resumeDownload(): Promise<void> {
  if (!currentDownload || !currentDownload.paused) {
    return;
  }
  currentDownload.paused = false;
  currentDownload._userInitiatedPause = false;
  notifyState();
  await executeDownload();
}

// --- Cancel (stop and clean up) ---

export async function cancelDownload(): Promise<void> {
  if (!currentDownload) {
    return;
  }
  const destPath = currentDownload.destPath;

  if (currentDownload.fetchTask) {
    currentDownload.fetchTask.cancel();
  }

  currentDownload = null;
  notifyState();

  // Clean up partial file
  try {
    const exists = await ReactNativeBlobUtil.fs.exists(destPath);
    if (exists) {
      await ReactNativeBlobUtil.fs.unlink(destPath);
    }
  } catch {}
}

// --- Delete ---

export async function deleteModel(repoId: string): Promise<void> {
  const model = downloadedModels.find(m => m.repoId === repoId);
  if (!model) {
    return;
  }
  try {
    const exists = await ReactNativeBlobUtil.fs.exists(model.filePath);
    if (exists) {
      await ReactNativeBlobUtil.fs.unlink(model.filePath);
    }
  } catch {}

  downloadedModels = downloadedModels.filter(m => m.repoId !== repoId);
  if (activeModelId === repoId) {
    activeModelId = downloadedModels.length > 0 ? downloadedModels[0].repoId : null;
  }
  notifyState();
  await saveState();
}

// --- Helpers ---

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1048576) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  if (bytes < 1073741824) {
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec < 1024) {
    return `${bytesPerSec.toFixed(0)} B/s`;
  }
  if (bytesPerSec < 1048576) {
    return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  }
  return `${(bytesPerSec / 1048576).toFixed(1)} MB/s`;
}
