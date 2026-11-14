import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface Props {
  location: Location.LocationObject | null;
  errorMsg: string | null;
}

export const LocationCard = ({ location, errorMsg }: Props) => {
  const statusText = errorMsg ? 'GPS Error' : location ? 'GPS Telemetry Live' : 'Acquiring GPS...';
  const statusColor = errorMsg ? '#EF4444' : location ? '#10B981' : '#F59E0B';
  const statusIcon = errorMsg ? 'alert-circle' : location ? 'radar' : 'loading';

  return (
    <View style={styles.wrapper}>
      <View style={styles.card}>
        <View style={styles.leftSection}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons name="navigation-variant-outline" size={20} color="#4F46E5" />
          </View>
          <View style={styles.textContainer}>
            <Text style={styles.label}>LIVE COORDINATES</Text>
            <View style={styles.statusRow}>
              {statusIcon !== 'loading' ? (
                <MaterialCommunityIcons
                  name={statusIcon as any}
                  size={14}
                  color={statusColor}
                  style={styles.statusIcon}
                />
              ) : (
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              )}
              <Text style={[styles.statusText, { color: statusColor }]}>{statusText}</Text>
            </View>
          </View>
        </View>

        <View style={styles.rightSection}>
          <View style={styles.coordPill}>
            <Text style={styles.coordLabel}>LAT</Text>
            <Text style={styles.coordValue}>
              {location ? `${location.coords.latitude.toFixed(4)}°` : '—'}
            </Text>
          </View>
          <View style={styles.coordPill}>
            <Text style={styles.coordLabel}>LON</Text>
            <Text style={styles.coordValue}>
              {location ? `${location.coords.longitude.toFixed(4)}°` : '—'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#F1F5F9',
  },
  card: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    backgroundColor: '#EEF2FF',
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  textContainer: {
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    marginRight: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  coordPill: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'flex-end',
  },
  coordLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#94A3B8',
  },
  coordValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
});
