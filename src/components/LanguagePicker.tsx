import React, {useState, useMemo, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  StyleSheet,
  Dimensions,
} from 'react-native';
import {useTranslation} from 'react-i18next';
import {COLORS, SUPPORTED_LANGUAGES} from '../constants';
import type {LanguageCode} from '../constants';

const SCREEN_HEIGHT = Dimensions.get('window').height;

type Props = {
  visible: boolean;
  selected: LanguageCode | 'auto';
  showAutoDetect?: boolean;
  onSelect: (code: LanguageCode | 'auto') => void;
  onClose: () => void;
};

type LangItem = {code: string; flag: string};

const languages: LangItem[] = [...SUPPORTED_LANGUAGES];

const LanguagePicker: React.FC<Props> = ({
  visible,
  selected,
  showAutoDetect = false,
  onSelect,
  onClose,
}) => {
  const {t} = useTranslation();
  const [search, setSearch] = useState('');

  const filteredLanguages = useMemo(() => {
    if (!search.trim()) return languages;
    const q = search.toLowerCase();
    return languages.filter(lang => {
      const name = t(`languages.${lang.code}`).toLowerCase();
      return name.includes(q) || lang.code.includes(q);
    });
  }, [search, t]);

  const handleSelect = useCallback(
    (code: LanguageCode | 'auto') => {
      onSelect(code);
      onClose();
      setSearch('');
    },
    [onSelect, onClose],
  );

  const handleClose = useCallback(() => {
    onClose();
    setSearch('');
  }, [onClose]);

  const renderItem = useCallback(
    ({item}: {item: LangItem}) => {
      const isSelected = selected === item.code;
      return (
        <TouchableOpacity
          style={[styles.item, isSelected && styles.itemSelected]}
          onPress={() => handleSelect(item.code as LanguageCode)}
          activeOpacity={0.6}>
          <Text style={styles.flag}>{item.flag}</Text>
          <Text
            style={[styles.itemText, isSelected && styles.itemTextSelected]}>
            {t(`languages.${item.code}`)}
          </Text>
          {isSelected && <Text style={styles.checkmark}>✓</Text>}
        </TouchableOpacity>
      );
    },
    [selected, handleSelect, t],
  );

  const keyExtractor = useCallback((item: LangItem) => item.code, []);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{t('languagePicker.title')}</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeArea}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Search */}
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder={t('languagePicker.search')}
              placeholderTextColor={COLORS.disabled}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>

          {/* Auto Detect option */}
          {showAutoDetect && !search.trim() && (
            <TouchableOpacity
              style={[
                styles.item,
                styles.autoItem,
                selected === 'auto' && styles.itemSelected,
              ]}
              onPress={() => handleSelect('auto')}
              activeOpacity={0.6}>
              <Text style={styles.flag}>🔍</Text>
              <Text
                style={[
                  styles.itemText,
                  selected === 'auto' && styles.itemTextSelected,
                ]}>
                {t('languageSetup.autoDetect')}
              </Text>
              {selected === 'auto' && (
                <Text style={styles.checkmark}>✓</Text>
              )}
            </TouchableOpacity>
          )}

          {/* Language list */}
          <FlatList
            data={filteredLanguages}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            getItemLayout={(_data, index) => ({
              length: 48,
              offset: 48 * index,
              index,
            })}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: SCREEN_HEIGHT * 0.7,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  closeArea: {
    padding: 4,
  },
  closeBtn: {
    fontSize: 20,
    color: COLORS.textSecondary,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchInput: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
  },
  list: {
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    height: 48,
  },
  itemSelected: {
    backgroundColor: COLORS.primaryBg,
  },
  autoItem: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  flag: {
    fontSize: 22,
    marginRight: 12,
  },
  itemText: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
  },
  itemTextSelected: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '700',
  },
});

export default LanguagePicker;
