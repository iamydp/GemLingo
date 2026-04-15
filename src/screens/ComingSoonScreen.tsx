import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {useTranslation} from 'react-i18next';
import {COLORS} from '../constants';

type Props = {
  featureKey: string;
};

const ComingSoonScreen: React.FC<Props> = ({featureKey}) => {
  const {t} = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>🚧</Text>
      <Text style={styles.title}>{t(`home.${featureKey}`)}</Text>
      <Text style={styles.desc}>{t('home.comingSoon')}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  icon: {
    fontSize: 48,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  desc: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
});

export default ComingSoonScreen;
