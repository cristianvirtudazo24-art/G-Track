import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LocationTimeline } from '../../../components/LocationTimeline';
import { useLocation } from '../../../hooks/useLocation';

export default function TimelineScreen() {
  const { timeline, refreshLocationAndTimeline } = useLocation();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshLocationAndTimeline();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <LocationTimeline
        entries={timeline}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
});
