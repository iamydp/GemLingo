import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {COLORS} from '../constants';
import {getActiveModel, onStateChange} from '../services/modelService';
import type {RootStackParamList} from '../App';

type HomeScreenProps = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Home'>;
};

type FeatureCardProps = {
  title: string;
  description: string;
  icon: string;
  enabled: boolean;
  onPress: () => void;
};

const FeatureCard: React.FC<FeatureCardProps> = ({
  title,
  description,
  icon,
  enabled,
  onPress,
}) => {
  const {t} = useTranslation();
  return (
    <TouchableOpacity
      style={[styles.card, !enabled && styles.cardDisabled]}
      onPress={onPress}
      disabled={!enabled}
      activeOpacity={0.7}>
      <Text style={styles.cardIcon}>{icon}</Text>
      <View style={styles.cardContent}>
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardTitle, !enabled && styles.textDisabled]}>
            {title}
          </Text>
          {!enabled && (
            <View style={styles.comingSoonBadge}>
              <Text style={styles.comingSoonText}>{t('home.comingSoon')}</Text>
            </View>
          )}
        </View>
        <Text style={[styles.cardDesc, !enabled && styles.textDisabled]}>
          {description}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const HomeScreen: React.FC<HomeScreenProps> = ({navigation}) => {
  const {t} = useTranslation();
  const [activeModel, setActiveModel] = useState(getActiveModel());

  useEffect(() => {
    const unsub = onStateChange(() => setActiveModel(getActiveModel()));
    return unsub;
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.title}>{t('home.title')}</Text>
            <Text style={styles.subtitle}>{t('home.subtitle')}</Text>
          </View>
          <TouchableOpacity
            style={styles.modelBtn}
            onPress={() => navigation.navigate('ModelManagement')}>
            <Text style={styles.modelBtnIcon}>M</Text>
            <Text style={styles.modelBtnLabel} numberOfLines={1}>
              {activeModel ? activeModel.name : t('home.noModel')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}>
        <FeatureCard
          icon="T"
          title={t('home.textTranslate')}
          description={t('home.textTranslateDesc')}
          enabled={true}
          onPress={() => navigation.navigate('TextTranslate')}
        />
        <FeatureCard
          icon="D"
          title={t('home.conversationTranslate')}
          description={t('home.conversationTranslateDesc')}
          enabled={false}
          onPress={() => {}}
        />
        <FeatureCard
          icon="P"
          title={t('home.photoTranslate')}
          description={t('home.photoTranslateDesc')}
          enabled={false}
          onPress={() => {}}
        />
        <FeatureCard
          icon="C"
          title={t('home.cameraTranslate')}
          description={t('home.cameraTranslateDesc')}
          enabled={false}
          onPress={() => {}}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingTop: 20,
    paddingBottom: 30,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.white,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.primaryLight,
    marginTop: 4,
  },
  modelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
    maxWidth: 160,
  },
  modelBtnIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 24,
    overflow: 'hidden',
  },
  modelBtnLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
    flexShrink: 1,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardDisabled: {
    opacity: 0.55,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primaryBg,
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 48,
    marginRight: 14,
    overflow: 'hidden',
  },
  cardContent: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  cardDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  textDisabled: {
    color: COLORS.disabled,
  },
  comingSoonBadge: {
    backgroundColor: COLORS.warning,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  comingSoonText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.text,
  },
});

export default HomeScreen;
