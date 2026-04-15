import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import {COLORS} from '../constants';
import {startDebugServer, stopDebugServer} from '../services/debugServerService';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {SettingsStackParamList} from '../App';

type Props = {
  navigation: NativeStackNavigationProp<SettingsStackParamList, 'SettingsMain'>;
};

const SettingsScreen: React.FC<Props> = ({navigation}) => {
  const {t} = useTranslation();
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [debugPort, setDebugPort] = useState('8080');
  const [serverIp, setServerIp] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  const handleToggleDebug = useCallback(async (value: boolean) => {
    if (value) {
      const port = parseInt(debugPort, 10);
      if (isNaN(port) || port < 1024 || port > 65535) {
        Alert.alert(t('settings.debugServer.invalidPort'));
        return;
      }
      setIsStarting(true);
      try {
        const ip = await startDebugServer(port);
        setServerIp(ip);
        setDebugEnabled(true);
      } catch (err: any) {
        Alert.alert(
          t('settings.debugServer.startFailed'),
          err?.message || 'Unknown error',
        );
      } finally {
        setIsStarting(false);
      }
    } else {
      await stopDebugServer();
      setServerIp(null);
      setDebugEnabled(false);
    }
  }, [debugPort, t]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer} keyboardShouldPersistTaps="handled">
      <TouchableOpacity
        style={styles.item}
        onPress={() => navigation.navigate('ModelManagement')}
        activeOpacity={0.6}>
        <Text style={styles.itemIcon}>M</Text>
        <Text style={styles.itemText}>{t('model.title')}</Text>
        <Text style={styles.arrow}>›</Text>
      </TouchableOpacity>

      {/* Debug Server Section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('settings.debugServer.title')}</Text>
      </View>

      <View style={styles.debugCard}>
        <View style={styles.debugRow}>
          <Text style={styles.debugLabel}>{t('settings.debugServer.enable')}</Text>
          <Switch
            value={debugEnabled}
            onValueChange={handleToggleDebug}
            disabled={isStarting}
            trackColor={{false: COLORS.border, true: COLORS.primary}}
            thumbColor={COLORS.white}
          />
        </View>

        <View style={styles.debugRow}>
          <Text style={styles.debugLabel}>{t('settings.debugServer.port')}</Text>
          <TextInput
            style={styles.portInput}
            value={debugPort}
            onChangeText={setDebugPort}
            keyboardType="number-pad"
            editable={!debugEnabled}
            maxLength={5}
            selectTextOnFocus
          />
        </View>

        {debugEnabled && serverIp && (
          <View style={styles.serverInfo}>
            <Text style={styles.serverInfoLabel}>
              {t('settings.debugServer.endpoint')}
            </Text>
            <Text style={styles.serverInfoUrl} selectable>
              http://{serverIp}:{debugPort}/v1/chat/completions
            </Text>
            <Text style={styles.serverInfoHint}>
              {t('settings.debugServer.hint')}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentContainer: {
    paddingTop: 8,
    paddingBottom: 24,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryBg,
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 36,
    marginRight: 12,
    overflow: 'hidden',
  },
  itemText: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  arrow: {
    fontSize: 22,
    color: COLORS.disabled,
    fontWeight: '300',
  },
  sectionHeader: {
    marginTop: 20,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  debugCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  debugRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  debugLabel: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  portInput: {
    width: 80,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  serverInfo: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  serverInfoLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  serverInfoUrl: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 8,
  },
  serverInfoHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
});

export default SettingsScreen;
