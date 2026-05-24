import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
  NativeModules,
  ToastAndroid,
  InteractionManager,
  Switch,
  TextInput,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {COLORS} from '../constants';
import {fetchAvailableModels} from '../services/huggingfaceService';
import type {RemoteModel, ModelCapability, InferenceEngine} from '../services/huggingfaceService';
import {
  isModelDownloaded,
  getActiveModelId,
  setActiveModel,
  downloadModel,
  deleteModel,
  pauseDownload,
  resumeDownload,
  cancelDownload,
  getCurrentDownload,
  onDownloadProgress,
  onStateChange,
  getDownloadedModels,
  formatBytes,
  formatSpeed,
  loadState,
} from '../services/modelService';
import type {DownloadProgress, DownloadedModel} from '../services/modelService';
import {preloadModel, releaseModel} from '../services/translationService';
import {
  getExternalModelConfig,
  setExternalModelEnabled,
  setExternalModelConfig,
  onExternalModelChange,
  loadExternalModelConfig,
} from '../services/externalModelService';
import type {ExternalModelConfig} from '../services/externalModelService';

// --- Helpers ---

function formatETA(seconds: number): string {
  if (seconds <= 0 || !isFinite(seconds)) return '';
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = Math.ceil(seconds % 60);
    return `${m}m${s > 0 ? ` ${s}s` : ''}`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.ceil((seconds % 3600) / 60);
  return `${h}h${m > 0 ? ` ${m}m` : ''}`;
}

// --- Model Card ---

const CAP_COLORS: Record<ModelCapability, string> = {
  text: '#4A90D9',
  vision: '#8E44AD',
  audio: '#E67E22',
};

const CAP_LABELS: Record<ModelCapability, string> = {
  text: 'model.capText',
  vision: 'model.capVision',
  audio: 'model.capAudio',
};

const ModelCard: React.FC<{
  name: string;
  sizeBytes: number;
  repoId: string;
  capabilities: ModelCapability[];
  engine: InferenceEngine;
  downloaded: boolean;
  isActive: boolean;
  downloading: boolean;
  paused: boolean;
  progress: number;
  downloadedBytes: number;
  speed: number;
  etaSeconds: number;
  onDownload: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onSetActive: () => void;
  t: any;
}> = ({
  name,
  sizeBytes,
  repoId,
  capabilities,
  engine,
  downloaded,
  isActive,
  downloading,
  paused,
  progress,
  downloadedBytes,
  speed,
  etaSeconds,
  onDownload,
  onPause,
  onResume,
  onCancel,
  onDelete,
  onSetActive,
  t,
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.modelName}>{name}</Text>
        {isActive && (
          <View style={styles.activeBadge}>
            <Text style={styles.activeText}>{t('model.active')}</Text>
          </View>
        )}
      </View>

      {/* Capability badges */}
      <View style={styles.capRow}>
        {capabilities.map(cap => (
          <View key={cap} style={[styles.capBadge, {backgroundColor: CAP_COLORS[cap] + '18'}]}>
            <Text style={[styles.capText, {color: CAP_COLORS[cap]}]}>{t(CAP_LABELS[cap])}</Text>
          </View>
        ))}
        <View style={[styles.capBadge, {backgroundColor: engine === 'llama.cpp' ? '#16a08518' : '#6c757d18'}]}>
          <Text style={[styles.capText, {color: engine === 'llama.cpp' ? '#16a085' : '#6c757d'}]}>
            {engine === 'llama.cpp' ? 'GGUF' : 'LiteRT'}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Text style={styles.metaLabel}>{t('model.size')}</Text>
          <Text style={styles.metaValue}>{formatBytes(sizeBytes)}</Text>
        </View>
        <Text style={styles.repoText}>{repoId}</Text>
      </View>

      {/* Progress bar during download or paused */}
      {(downloading || paused) && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, paused && styles.progressPaused, {width: `${progress}%`}]} />
          </View>
          <Text style={styles.progressText}>
            {paused
              ? `${t('model.paused')} - ${formatBytes(downloadedBytes)} / ${formatBytes(sizeBytes)}`
              : progress > 0
                ? `${formatBytes(downloadedBytes)} / ${formatBytes(sizeBytes)}${speed > 0 ? `  ${formatSpeed(speed)}` : ''}${etaSeconds > 0 ? `  ~${formatETA(etaSeconds)}` : ''}`
                : t('model.starting')}
          </Text>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.actionRow}>
        {!downloaded && !downloading && !paused && (
          <TouchableOpacity style={styles.downloadBtn} onPress={onDownload}>
            <Text style={styles.downloadBtnText}>{t('model.download')}</Text>
          </TouchableOpacity>
        )}
        {downloading && !paused && (
          <TouchableOpacity style={styles.pauseBtn} onPress={onPause}>
            <Text style={styles.pauseBtnText}>{t('model.pause')}</Text>
          </TouchableOpacity>
        )}
        {paused && (
          <TouchableOpacity style={styles.downloadBtn} onPress={onResume}>
            <Text style={styles.downloadBtnText}>{t('model.resume')}</Text>
          </TouchableOpacity>
        )}
        {(downloading || paused) && (
          <TouchableOpacity style={styles.deleteBtn} onPress={onCancel}>
            <Text style={styles.deleteBtnText}>{t('model.cancel')}</Text>
          </TouchableOpacity>
        )}
        {downloaded && !isActive && (
          <TouchableOpacity style={styles.useBtn} onPress={onSetActive}>
            <Text style={styles.useBtnText}>{t('model.setActive')}</Text>
          </TouchableOpacity>
        )}
        {downloaded && (
          <TouchableOpacity style={styles.deleteBtn} onPress={onDelete}>
            <Text style={styles.deleteBtnText}>{t('model.delete')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// --- Main Screen ---

const ModelManagementScreen: React.FC = () => {
  const {t} = useTranslation();
  const [, setTick] = useState(0);
  const [progressMap, setProgressMap] = useState<
    Record<string, {progress: number; downloadedBytes: number; speed: number; etaSeconds: number}>
  >({});
  const [remoteModels, setRemoteModels] = useState<RemoteModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // External model state
  const [extEnabled, setExtEnabled] = useState(false);
  const [extApiUrl, setExtApiUrl] = useState('');
  const [extApiKey, setExtApiKey] = useState('');
  const [extModelName, setExtModelName] = useState('');

  // Re-render when model state changes
  useEffect(() => {
    const unsub = onStateChange(() => setTick(n => n + 1));
    return unsub;
  }, []);

  // Track download progress
  useEffect(() => {
    const unsub = onDownloadProgress((p: DownloadProgress) => {
      setProgressMap(prev => ({
        ...prev,
        [p.modelId]: {progress: p.progress, downloadedBytes: p.downloadedBytes, speed: p.speed, etaSeconds: p.etaSeconds},
      }));
    });
    return unsub;
  }, []);

  // Load external model config
  useEffect(() => {
    loadExternalModelConfig().then(cfg => {
      setExtEnabled(cfg.enabled);
      setExtApiUrl(cfg.apiUrl);
      setExtApiKey(cfg.apiKey);
      setExtModelName(cfg.modelName);
    });
    const unsub = onExternalModelChange(() => {
      const cfg = getExternalModelConfig();
      setExtEnabled(cfg.enabled);
    });
    return unsub;
  }, []);

  const handleExtToggle = useCallback(async (value: boolean) => {
    setExtEnabled(value);
    await setExternalModelEnabled(value);
  }, []);

  // Track whether external config was edited (to show toast on leave)
  const extDirtyRef = useRef(false);

  const handleExtConfigSave = useCallback(async () => {
    await setExternalModelConfig({
      apiUrl: extApiUrl,
      apiKey: extApiKey,
      modelName: extModelName,
    });
    extDirtyRef.current = true;
  }, [extApiUrl, extApiKey, extModelName]);

  // Show toast once when leaving the page (if config was edited)
  const navigation = useNavigation();
  useEffect(() => {
    const unsub = navigation.addListener('beforeRemove', () => {
      if (extDirtyRef.current) {
        ToastAndroid.show(t('model.external.saved'), ToastAndroid.SHORT);
        extDirtyRef.current = false;
      }
    });
    return unsub;
  }, [navigation, t]);

  // Load persisted state + fetch remote models
  const loadModels = useCallback(async () => {
    setError(null);
    try {
      await loadState();
      const models = await fetchAvailableModels();
      setRemoteModels(models);
    } catch (err: any) {
      setError(err.message || t('model.fetchError'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadModels();
  }, [loadModels]);

  const activeId = getActiveModelId();
  const dl = getCurrentDownload();
  const downloaded = getDownloadedModels();
  const hasDownload = dl != null;

  // Keep screen on during download (including paused), deactivate when done/cancelled
  useEffect(() => {
    if (hasDownload) {
      NativeModules.KeepAwake?.activate();
    } else {
      NativeModules.KeepAwake?.deactivate();
    }
    return () => NativeModules.KeepAwake?.deactivate();
  }, [hasDownload]);

  const handleDownload = useCallback(
    async (model: RemoteModel) => {
      setProgressMap(prev => ({
        ...prev,
        [model.repoId]: {progress: 0, downloadedBytes: 0, speed: 0, etaSeconds: 0},
      }));
      try {
        await downloadModel(model);
      } catch (err: any) {
        const isStorageError = /ENOSPC/i.test(err?.message || '');
        Alert.alert(
          isStorageError ? t('model.noSpace') : t('model.downloadFailed'),
          isStorageError ? t('model.noSpaceDesc') : err.message || t('model.downloadFailedDesc'),
        );
      } finally {
        setProgressMap(prev => {
          const next = {...prev};
          delete next[model.repoId];
          return next;
        });
      }
    },
    [t],
  );

  const handleDelete = useCallback(
    (repoId: string, name: string) => {
      Alert.alert(t('model.deleteConfirm'), t('model.deleteDesc'), [
        {text: t('model.cancel'), style: 'cancel'},
        {
          text: t('model.delete'),
          style: 'destructive',
          onPress: () => deleteModel(repoId),
        },
      ]);
    },
    [t],
  );

  const handleSetActive = useCallback(
    async (repoId: string) => {
      // Release current model first to free memory before loading new one
      releaseModel();
      await setActiveModel(repoId);
      ToastAndroid.show(t('model.preloading'), ToastAndroid.SHORT);
      // Defer loading to let UI update (badge change) render first
      InteractionManager.runAfterInteractions(async () => {
        const ok = await preloadModel();
        ToastAndroid.show(
          ok ? t('model.preloaded') : t('model.preloadFailed'),
          ToastAndroid.SHORT,
        );
      });
    },
    [t],
  );

  // Split remote models into downloaded and available
  const downloadedList = downloaded;
  const availableList = remoteModels.filter(m => !isModelDownloaded(m.repoId));

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>{t('model.loading')}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[COLORS.primary]}
        />
      }>
      {/* Error banner */}
      {error && (
        <TouchableOpacity style={styles.errorBanner} onPress={onRefresh}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.errorRetry}>{t('model.tapRetry')}</Text>
        </TouchableOpacity>
      )}

      {/* External model section */}
      <Text style={styles.sectionTitle}>{t('model.external.title')}</Text>
      <View style={styles.card}>
        <View style={styles.extRow}>
          <Text style={styles.extLabel}>{t('model.external.enable')}</Text>
          <Switch
            value={extEnabled}
            onValueChange={handleExtToggle}
            trackColor={{false: COLORS.border, true: COLORS.primary}}
            thumbColor={COLORS.white}
          />
        </View>

        {extEnabled && (
          <View style={styles.extBadgeRow}>
            <View style={styles.extActiveBadge}>
              <Text style={styles.extActiveText}>{t('model.external.activeHint')}</Text>
            </View>
          </View>
        )}

        <View style={styles.extInputGroup}>
          <Text style={styles.extInputLabel}>API URL</Text>
          <TextInput
            style={styles.extInput}
            value={extApiUrl}
            onChangeText={setExtApiUrl}
            onBlur={handleExtConfigSave}
            placeholder="https://api.openai.com/v1/chat/completions"
            placeholderTextColor={COLORS.disabled}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.extInputGroup}>
          <Text style={styles.extInputLabel}>API Key</Text>
          <TextInput
            style={styles.extInput}
            value={extApiKey}
            onChangeText={setExtApiKey}
            onBlur={handleExtConfigSave}
            placeholder="sk-..."
            placeholderTextColor={COLORS.disabled}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        <View style={styles.extInputGroup}>
          <Text style={styles.extInputLabel}>{t('model.external.modelName')}</Text>
          <TextInput
            style={styles.extInput}
            value={extModelName}
            onChangeText={setExtModelName}
            onBlur={handleExtConfigSave}
            placeholder="gemini-3.1-flash-lite-preview"
            placeholderTextColor={COLORS.disabled}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      {/* Downloaded models section */}
      {downloadedList.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>{t('model.downloaded')}</Text>
          {downloadedList.map(model => (
            <ModelCard
              key={model.repoId}
              name={model.name}
              sizeBytes={model.sizeBytes}
              repoId={model.repoId}
              capabilities={model.capabilities || ['text']}
              engine={model.engine || 'litert'}
              downloaded={true}
              isActive={activeId === model.repoId && !extEnabled}
              downloading={false}
              paused={false}
              progress={0}
              downloadedBytes={0}
              speed={0}
              etaSeconds={0}
              onDownload={() => {}}
              onPause={() => {}}
              onResume={() => {}}
              onCancel={() => {}}
              onDelete={() => handleDelete(model.repoId, model.name)}
              onSetActive={() => handleSetActive(model.repoId)}
              t={t}
            />
          ))}
        </>
      )}

      {/* No model hint */}
      {downloadedList.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{t('model.noModel')}</Text>
          <Text style={styles.emptyDesc}>{t('model.noModelDesc')}</Text>
        </View>
      )}

      {/* Available models section */}
      {availableList.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>{t('model.available')}</Text>
          {availableList.map(model => {
            const isDownloading = dl?.modelId === model.repoId && !dl?.paused;
            const isPaused = dl?.modelId === model.repoId && dl?.paused;
            const prog = progressMap[model.repoId];
            return (
              <ModelCard
                key={model.repoId}
                name={model.name}
                sizeBytes={model.sizeBytes}
                repoId={model.repoId}
                capabilities={model.capabilities}
                engine={model.engine}
                downloaded={false}
                isActive={false}
                downloading={isDownloading}
                paused={isPaused}
                progress={prog?.progress ?? 0}
                downloadedBytes={prog?.downloadedBytes ?? 0}
                speed={prog?.speed ?? 0}
                etaSeconds={prog?.etaSeconds ?? 0}
                onDownload={() => handleDownload(model)}
                onPause={() => pauseDownload()}
                onResume={() => handleDownload(model)}
                onCancel={() => cancelDownload()}
                onDelete={() => {}}
                onSetActive={() => {}}
                t={t}
              />
            );
          })}
        </>
      )}

      {/* No available models (all downloaded or fetch failed) */}
      {availableList.length === 0 && !error && downloadedList.length > 0 && (
        <Text style={styles.allDownloaded}>{t('model.allDownloaded')}</Text>
      )}

      {/* Keep-awake hint */}
      <Text style={styles.keepAwakeHint}>{t('model.keepAwakeHint')}</Text>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorBanner: {
    backgroundColor: '#ffeaea',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 13,
    color: '#e74c3c',
    textAlign: 'center',
  },
  errorRetry: {
    fontSize: 12,
    color: COLORS.primary,
    marginTop: 4,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 12,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modelName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
  },
  activeBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  activeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },
  capRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  capBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  capText: {
    fontSize: 11,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaLabel: {
    fontSize: 12,
    color: COLORS.disabled,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  repoText: {
    fontSize: 11,
    color: COLORS.disabled,
    flex: 1,
    textAlign: 'right',
  },
  progressContainer: {
    marginBottom: 10,
  },
  progressBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },
  progressPaused: {
    backgroundColor: COLORS.warning,
  },
  progressText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  downloadBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  downloadBtnText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 14,
  },
  pauseBtn: {
    flex: 1,
    backgroundColor: COLORS.warning,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  pauseBtnText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 14,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  useBtn: {
    flex: 1,
    backgroundColor: COLORS.primaryBg,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  useBtnText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  deleteBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#ffeaea',
    alignItems: 'center',
  },
  deleteBtnText: {
    color: '#e74c3c',
    fontWeight: '600',
    fontSize: 14,
  },
  emptyBox: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: COLORS.disabled,
  },
  allDownloaded: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 20,
  },
  keepAwakeHint: {
    fontSize: 12,
    color: COLORS.disabled,
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 8,
  },
  extRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  extLabel: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '600',
  },
  extBadgeRow: {
    marginTop: 6,
    marginBottom: 2,
  },
  extActiveBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.success + '18',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  extActiveText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.success,
  },
  extInputGroup: {
    marginTop: 12,
  },
  extInputLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
    fontWeight: '500',
  },
  extInput: {
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});

export default ModelManagementScreen;
