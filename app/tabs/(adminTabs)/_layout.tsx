import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AdminTabLayout() {
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#4F46E5',
        tabBarInactiveTintColor: '#94A3B8',
        headerShown: false,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarStyle: {
          height: 60 + bottomInset,
          paddingBottom: bottomInset > 0 ? bottomInset : 8,
          paddingTop: 6,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E2E8F0',
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Command',
          tabBarIcon: ({ color }) => (
            <Ionicons name="grid" size={22} color={(color ?? '#000') as any} />
          ),
        }}
      />
      <Tabs.Screen
        name="tracking"
        options={{
          title: 'SOS Map',
          tabBarIcon: ({ color }) => (
            <Ionicons name="map" size={22} color={(color ?? '#000') as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: 'Roster',
          tabBarIcon: ({ color }) => <Ionicons name="people" size={22} color={color as any} />,
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Broadcast',
          tabBarIcon: ({ color }) => (
            <Ionicons name="megaphone" size={22} color={color as any} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <Ionicons name="settings" size={22} color={color as any} />,
        }}
      />
    </Tabs>
  );
}
