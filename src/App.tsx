import React, {useEffect} from 'react';
import {Text, StyleSheet, StatusBar} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ToastAndroid, InteractionManager} from 'react-native';

import './i18n';
import i18n from './i18n';
import TextTranslateScreen from './screens/TextTranslateScreen';
import ModelManagementScreen from './screens/ModelManagementScreen';
import SettingsScreen from './screens/SettingsScreen';
import ComingSoonScreen from './screens/ComingSoonScreen';
import {COLORS} from './constants';
import {useTranslation} from 'react-i18next';
import {loadState, getActiveModelId} from './services/modelService';
import {preloadModel} from './services/translationService';
import {loadExternalModelConfig, isExternalModelEnabled} from './services/externalModelService';

export type SettingsStackParamList = {
  SettingsMain: undefined;
  ModelManagement: undefined;
};

const SettingsStack = createNativeStackNavigator<SettingsStackParamList>();

const SettingsTab: React.FC = () => {
  const {t} = useTranslation();
  return (
    <SettingsStack.Navigator
      screenOptions={{
        headerStyle: {backgroundColor: COLORS.primary},
        headerTintColor: COLORS.white,
        headerTitleStyle: {fontWeight: '600'},
      }}>
      <SettingsStack.Screen
        name="SettingsMain"
        component={SettingsScreen}
        options={{title: t('home.settings')}}
      />
      <SettingsStack.Screen
        name="ModelManagement"
        component={ModelManagementScreen}
        options={{title: t('model.title')}}
      />
    </SettingsStack.Navigator>
  );
};

// Wrapper components for ComingSoonScreen (tabs need component, not render prop)
const ConversationTab = () => (
  <ComingSoonScreen featureKey="conversationTranslate" />
);
const PhotoTab = () => <ComingSoonScreen featureKey="photoTranslate" />;
const CameraTab = () => <ComingSoonScreen featureKey="cameraTranslate" />;

const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, string> = {
  TextTranslate: 'T',
  Conversation: '🎙',
  Photo: '🖼',
  Camera: '📷',
  Settings: '⚙',
};

const App: React.FC = () => {
  const {t} = useTranslation();

  useEffect(() => {
    const init = async () => {
      await loadState();
      await loadExternalModelConfig();

      // Skip local model preload if external model is active
      if (isExternalModelEnabled()) {
        return;
      }

      const activeId = getActiveModelId();
      if (activeId) {
        InteractionManager.runAfterInteractions(async () => {
          const tr = i18n.t.bind(i18n);
          ToastAndroid.show(tr('model.preloading'), ToastAndroid.SHORT);
          const ok = await preloadModel();
          ToastAndroid.show(
            ok ? tr('model.preloaded') : tr('model.preloadFailed'),
            ToastAndroid.SHORT,
          );
        });
      }
    };
    init();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={({route}) => ({
            headerStyle: {backgroundColor: COLORS.primary},
            headerTintColor: COLORS.white,
            headerTitleStyle: {fontWeight: '600'},
            tabBarActiveTintColor: COLORS.primary,
            tabBarInactiveTintColor: COLORS.disabled,
            tabBarStyle: styles.tabBar,
            tabBarLabelStyle: styles.tabLabel,
            tabBarIcon: ({color}) => (
              <Text style={[styles.tabIcon, {color}]}>
                {TAB_ICONS[route.name] || '?'}
              </Text>
            ),
          })}>
          <Tab.Screen
            name="TextTranslate"
            component={TextTranslateScreen}
            options={{
              title: t('home.textTranslate'),
              headerTitle: 'GemLingo',
            }}
          />
          <Tab.Screen
            name="Conversation"
            component={ConversationTab}
            options={{
              title: t('home.conversationTranslate'),
              headerTitle: 'GemLingo',
            }}
          />
          <Tab.Screen
            name="Photo"
            component={PhotoTab}
            options={{
              title: t('home.photoTranslate'),
              headerTitle: 'GemLingo',
            }}
          />
          <Tab.Screen
            name="Camera"
            component={CameraTab}
            options={{
              title: t('home.cameraTranslate'),
              headerTitle: 'GemLingo',
            }}
          />
          <Tab.Screen
            name="Settings"
            component={SettingsTab}
            options={{
              title: t('home.settings'),
              headerShown: false,
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.white,
    borderTopColor: COLORS.border,
    borderTopWidth: 1,
    paddingTop: 4,
    height: 56,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  tabIcon: {
    fontSize: 18,
  },
});

export default App;
