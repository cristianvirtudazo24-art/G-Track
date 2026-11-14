import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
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
        name="home"
        options={{
          title: 'Safety Hub',
          tabBarIcon: ({ color }) => (
            <Ionicons name="shield-checkmark" size={22} color={(color ?? '#000') as any} />
          ),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color }) => (
            <Ionicons name="notifications" size={22} color={(color ?? '#000') as any} />
          ),
        }}
      />
      <Tabs.Screen
        name="timeline"
        options={{
          title: 'Timeline',
          tabBarIcon: ({ color }) => (
            <Ionicons name="time" size={22} color={(color ?? '#000') as any} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'ID & Profile',
          tabBarIcon: ({ color }) => (
            <Ionicons name="person" size={22} color={(color ?? '#000') as any} />
          ),
        }}
      />
    </Tabs>
  );
}
