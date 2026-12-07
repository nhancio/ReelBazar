import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';

/**
 * Rava creator app shell.
 *
 * Native: real system tab bars (UITabBar / Material 3).
 * Web: a compact styled tab bar.
 *
 * Legacy reels tabs (ai, search, create, collaborations) stay as hidden routes
 * so old deep links keep working while the app is rebuilt around creators.
 */
export default function CreatorTabsLayout() {
  const { palette, theme } = useTheme();
  const { user } = useAuth();
  const isLight = theme === 'light';
  const isBrand = user?.role === 'brand' || user?.persona === 'Brand';

  const hiddenLegacy = ['ai', 'search', 'create', 'collaborations'] as const;

  if (Platform.OS !== 'web') {
    return (
      <NativeTabs
        tintColor={palette.accent}
        iconColor={{
          default: isLight ? 'rgba(18, 14, 18, 0.56)' : 'rgba(255, 255, 255, 0.62)',
          selected: palette.accent,
        }}
        labelStyle={{
          default: {
            fontSize: 11,
            fontWeight: '600',
            color: isLight ? 'rgba(18, 14, 18, 0.58)' : 'rgba(255, 255, 255, 0.62)',
          },
          selected: { fontSize: 11, fontWeight: '800', color: palette.accent },
        }}
        backgroundColor={Platform.OS === 'android' ? palette.chromeStrong : undefined}
        indicatorColor={isLight ? 'rgba(225, 29, 98, 0.14)' : 'rgba(255, 45, 120, 0.22)'}
        rippleColor={isLight ? 'rgba(225, 29, 98, 0.18)' : 'rgba(255, 45, 120, 0.26)'}
        blurEffect={isLight ? 'systemUltraThinMaterialLight' : 'systemUltraThinMaterialDark'}
        minimizeBehavior="onScrollDown"
        labelVisibilityMode="labeled"
        tabBarRespectsIMEInsets
      >
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
          <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="deals">
          <NativeTabs.Trigger.Icon sf={{ default: 'briefcase', selected: 'briefcase.fill' }} md="work" />
          <NativeTabs.Trigger.Label>Deals</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        {isBrand ? (
          <NativeTabs.Trigger name="creators">
            <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
            <NativeTabs.Trigger.Label>Creators</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        ) : null}
        <NativeTabs.Trigger name="conductor">
          <NativeTabs.Trigger.Icon sf={{ default: 'sparkles', selected: 'sparkles' }} md="auto_awesome" />
          <NativeTabs.Trigger.Label>Conductor</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
          <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        {hiddenLegacy.map((name) => (
          <NativeTabs.Trigger key={name} name={name} hidden />
        ))}
      </NativeTabs>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.chrome,
          borderTopColor: palette.border,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="deals"
        options={{ title: 'Deals', tabBarIcon: ({ color, size }) => <Ionicons name="briefcase" size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="creators"
        options={
          isBrand
            ? { title: 'Creators', tabBarIcon: ({ color, size }) => <Ionicons name="people" size={size} color={color} /> }
            : { href: null }
        }
      />
      <Tabs.Screen
        name="conductor"
        options={{ title: 'Conductor', tabBarIcon: ({ color, size }) => <Ionicons name="sparkles" size={size} color={color} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} /> }}
      />
      {hiddenLegacy.map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
