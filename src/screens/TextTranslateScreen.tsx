import React, {useState, useCallback, useEffect} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import {COLORS, SCENE_MODES} from '../constants';
import type {LanguageCode, SceneMode} from '../constants';
import {translateText, getLastInferenceStats} from '../services/translationService';
import type {InferenceStats} from '../services/translationService';
import {isExternalModelEnabled, getExternalModelConfig, onExternalModelChange, getLastExternalStats} from '../services/externalModelService';
import type {ExternalInferenceStats} from '../services/externalModelService';
import {getActiveModel, onStateChange} from '../services/modelService';
import LanguagePicker from '../components/LanguagePicker';

const TextTranslateScreen: React.FC = () => {
  const {t} = useTranslation();
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [sourceLang, setSourceLang] = useState<LanguageCode | 'auto'>('auto');
  const [targetLang, setTargetLang] = useState<LanguageCode>('en');
  const [scene, setScene] = useState<SceneMode>('general');
  const [isTranslating, setIsTranslating] = useState(false);
  const [inferenceStats, setInferenceStats] = useState<InferenceStats | null>(null);
  const [externalStats, setExternalStats] = useState<ExternalInferenceStats | null>(null);
  const [showSourcePicker, setShowSourcePicker] = useState(false);
  const [showTargetPicker, setShowTargetPicker] = useState(false);

  // Model indicator
  const [modelLabel, setModelLabel] = useState('');

  const updateModelLabel = useCallback(() => {
    if (isExternalModelEnabled()) {
      const cfg = getExternalModelConfig();
      setModelLabel(`external/${cfg.modelName || '?'}`);
    } else {
      const m = getActiveModel();
      setModelLabel(m ? `local/${m.name}` : '');
    }
  }, []);

  useEffect(() => {
    updateModelLabel();
    const unsub1 = onExternalModelChange(updateModelLabel);
    const unsub2 = onStateChange(updateModelLabel);
    return () => { unsub1(); unsub2(); };
  }, [updateModelLabel]);

  const handleTranslate = useCallback(async () => {
    if (!inputText.trim()) {
      return;
    }
    setIsTranslating(true);
    try {
      const result = await translateText({
        text: inputText,
        sourceLang,
        targetLang,
        scene,
      });
      setOutputText(result);
      if (isExternalModelEnabled()) {
        setExternalStats(getLastExternalStats());
        setInferenceStats(null);
      } else {
        setInferenceStats(getLastInferenceStats());
        setExternalStats(null);
      }
    } catch (error) {
      setOutputText(
        `[Translation Error] ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    } finally {
      setIsTranslating(false);
    }
  }, [inputText, sourceLang, targetLang, scene]);

  const handleSwap = useCallback(() => {
    if (sourceLang === 'auto') {
      return;
    }
    setSourceLang(targetLang);
    setTargetLang(sourceLang as LanguageCode);
    setInputText(outputText);
    setOutputText('');
  }, [sourceLang, targetLang, outputText]);

  const getLanguageLabel = (code: LanguageCode | 'auto'): string => {
    if (code === 'auto') {
      return t('languageSetup.autoDetect');
    }
    return t(`languages.${code}`);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      keyboardShouldPersistTaps="handled">
      {/* Language selector bar */}
      <View style={styles.langBar}>
        <TouchableOpacity
          style={styles.langButton}
          onPress={() => setShowSourcePicker(true)}>
          <Text style={styles.langText}>
            {getLanguageLabel(sourceLang)} ▼
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleSwap} style={styles.swapButton}>
          <Text style={styles.swapIcon}>⇄</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.langButton}
          onPress={() => setShowTargetPicker(true)}>
          <Text style={styles.langText}>
            {getLanguageLabel(targetLang)} ▼
          </Text>
        </TouchableOpacity>
      </View>

      {/* Language pickers */}
      <LanguagePicker
        visible={showSourcePicker}
        selected={sourceLang}
        showAutoDetect
        onSelect={code => setSourceLang(code)}
        onClose={() => setShowSourcePicker(false)}
      />
      <LanguagePicker
        visible={showTargetPicker}
        selected={targetLang}
        onSelect={code => {
          if (code !== 'auto') setTargetLang(code);
        }}
        onClose={() => setShowTargetPicker(false)}
      />

      {/* Scene mode selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.sceneBar}
        contentContainerStyle={styles.sceneBarContent}>
        {SCENE_MODES.map(mode => (
          <TouchableOpacity
            key={mode}
            style={[
              styles.sceneChip,
              scene === mode && styles.sceneChipActive,
            ]}
            onPress={() => setScene(mode)}>
            <Text
              style={[
                styles.sceneChipText,
                scene === mode && styles.sceneChipTextActive,
              ]}>
              {t(`scene.${mode}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Model indicator */}
      {modelLabel.length > 0 && (
        <View style={styles.modelIndicator}>
          <Text style={styles.modelIndicatorText}>{modelLabel}</Text>
        </View>
      )}

      {/* Input area */}
      <View style={styles.inputCard}>
        <TextInput
          style={styles.textInput}
          placeholder={t('translate.inputPlaceholder')}
          placeholderTextColor={COLORS.disabled}
          multiline
          value={inputText}
          onChangeText={setInputText}
        />
        {inputText.length > 0 && (
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setInputText('');
              setOutputText('');
            }}>
            <Text style={styles.clearText}>{t('translate.clear')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Translate button */}
      <TouchableOpacity
        style={[
          styles.translateButton,
          (!inputText.trim() || isTranslating) && styles.translateButtonDisabled,
        ]}
        onPress={handleTranslate}
        disabled={!inputText.trim() || isTranslating}>
        {isTranslating ? (
          <ActivityIndicator color={COLORS.white} />
        ) : (
          <Text style={styles.translateButtonText}>{t('translate.translate')}</Text>
        )}
      </TouchableOpacity>

      {/* Output area */}
      {outputText.length > 0 && (
        <View style={styles.outputCard}>
          <Text style={styles.outputText}>{outputText}</Text>
          <View style={styles.outputActions}>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionText}>{t('translate.copy')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Text style={styles.actionText}>{t('translate.favorite')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Inference stats bar — local model */}
      {inferenceStats && (
        <View style={styles.statsBar}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Backend</Text>
            <Text style={[styles.statValue, inferenceStats.backend === 'gpu' ? styles.statGpu : styles.statCpu]}>
              {inferenceStats.backend.toUpperCase()}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Speed</Text>
            <Text style={styles.statValue}>
              {inferenceStats.tokensPerSecond.toFixed(1)} tok/s
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Tokens</Text>
            <Text style={styles.statValue}>
              {Math.round(inferenceStats.promptTokens)}+{Math.round(inferenceStats.completionTokens)}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Time</Text>
            <Text style={styles.statValue}>
              {inferenceStats.totalTime < 1000
                ? `${Math.round(inferenceStats.totalTime)}ms`
                : `${(inferenceStats.totalTime / 1000).toFixed(1)}s`}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>RAM</Text>
            <Text style={styles.statValue}>
              {inferenceStats.memoryMB >= 1024
                ? `${(inferenceStats.memoryMB / 1024).toFixed(1)}GB`
                : `${inferenceStats.memoryMB}MB`}
            </Text>
          </View>
        </View>
      )}

      {/* Inference stats bar — external model */}
      {externalStats && (
        <View style={styles.statsBar}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Tokens</Text>
            <Text style={styles.statValue}>
              {externalStats.promptTokens}+{externalStats.completionTokens}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>
              {externalStats.totalTimeMs < 1000
                ? `${externalStats.totalTimeMs}ms`
                : `${(externalStats.totalTimeMs / 1000).toFixed(1)}s`}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>TTFT</Text>
            <Text style={styles.statValue}>
              {externalStats.ttftMs < 1000
                ? `${externalStats.ttftMs}ms`
                : `${(externalStats.ttftMs / 1000).toFixed(1)}s`}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>API</Text>
            <Text style={[styles.statValue, {color: '#4A90D9'}]}>
              External
            </Text>
          </View>
        </View>
      )}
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
    gap: 12,
  },
  langBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 8,
  },
  langButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  langText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
  },
  swapButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapIcon: {
    fontSize: 18,
    color: COLORS.primary,
  },
  sceneBar: {
    maxHeight: 40,
  },
  sceneBarContent: {
    gap: 8,
    paddingHorizontal: 2,
  },
  sceneChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sceneChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  sceneChipText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  sceneChipTextActive: {
    color: COLORS.white,
    fontWeight: '600',
  },
  modelIndicator: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.white,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modelIndicatorText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontFamily: 'monospace',
  },
  inputCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 14,
    minHeight: 120,
  },
  textInput: {
    fontSize: 16,
    color: COLORS.text,
    textAlignVertical: 'top',
    minHeight: 80,
  },
  clearButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  clearText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  translateButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  translateButtonDisabled: {
    opacity: 0.5,
  },
  translateButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
  outputCard: {
    backgroundColor: COLORS.successBg,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  outputText: {
    fontSize: 16,
    color: COLORS.text,
    lineHeight: 24,
  },
  outputActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 10,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.white,
  },
  actionText: {
    fontSize: 13,
    color: COLORS.success,
    fontWeight: '600',
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },
  statGpu: {
    color: '#4CAF50',
  },
  statCpu: {
    color: '#FF9800',
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.border,
  },
});

export default TextTranslateScreen;
