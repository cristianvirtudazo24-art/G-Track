import { useEffect, useMemo, useState } from 'react';
import { Platform, RefreshControl, SectionList, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BorderRadius, Spacing, Typography } from '../constants/theme';
import { LocationTimelineEntry } from '../hooks/useLocation';
import { useSosStatus } from '../hooks/useSosStatus';
import { storageService } from '../services/StorageService';

interface Props {
  entries: LocationTimelineEntry[];
  refreshing?: boolean;
  onRefresh?: () => void;
}

interface GroupedEntries {
  title: string;
  dateString: string;
  data: LocationTimelineEntry[];
}

export const LocationTimeline = ({ entries, refreshing = false, onRefresh }: Props) => {
  const { isEmergency } = useSosStatus();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? (StatusBar.currentHeight || 36) : 44, 36);
  const [resolvedMap, setResolvedMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;
    (async () => {
      const updates: Record<string, string> = {};
      for (const item of entries) {
        if (
          !item.placeName ||
          item.placeName === 'Unknown location' ||
          storageService.hasPlusCode(item.placeName)
        ) {
          const exactAddr = await storageService.resolveExactAddress(item.latitude, item.longitude);
          if (exactAddr) {
            updates[item.id] = exactAddr;
          }
        }
      }
      if (isMounted && Object.keys(updates).length > 0) {
        setResolvedMap((prev) => ({ ...prev, ...updates }));
        const dbId = await storageService.getUserDbId();
        if (dbId) {
          await storageService.loadTimeline(dbId);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [entries]);

  // Group and sort entries by date
  const groupedEntries: GroupedEntries[] = useMemo(() => {
    const groups: { [key: string]: { title: string; dateString: string; data: LocationTimelineEntry[] } } = {};
    
    // Sort entries descending by timestamp first (latest first)
    const sorted = [...entries].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    sorted.forEach(entry => {
      const date = new Date(entry.timestamp);
      
      // Normalize to YYYY-MM-DD grouping key
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const key = `${year}-${month}-${day}`;
      
      if (!groups[key]) {
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);
        
        let title = '';
        if (date.toDateString() === today.toDateString()) {
          title = 'TODAY';
        } else if (date.toDateString() === yesterday.toDateString()) {
          title = 'YESTERDAY';
        } else {
          const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
          title = days[date.getDay()];
        }
        
        const dateString = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        
        groups[key] = {
          title,
          dateString,
          data: []
        };
      }
      
      groups[key].data.push(entry);
    });
    
    return Object.keys(groups)
      .sort((a, b) => b.localeCompare(a))
      .map(key => groups[key]);
  }, [entries]);

  const formatTimeText = (timestamp: string | number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatLocationText = (item: LocationTimelineEntry) => {
    if (resolvedMap[item.id]) {
      return resolvedMap[item.id];
    }
    if (item.placeName) {
      const cleaned = storageService.stripPlusCodes(item.placeName);
      if (cleaned) return cleaned;
    }

    const latStr = `${Math.abs(item.latitude).toFixed(4)}°${item.latitude >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(item.longitude).toFixed(4)}°${item.longitude >= 0 ? 'E' : 'W'}`;
    return `${latStr}, ${lonStr}`;
  };

  const renderHeader = () => (
    <View style={[styles.headerWrap, { paddingTop: topInset + 6 }]}>
      <View style={[styles.bentoHeader, isEmergency && styles.bentoHeaderEmergency]}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTextCol}>
            <Text style={styles.headerOverline} numberOfLines={1}>
              G!TRACK • LOCATION HISTORY
            </Text>
            <Text style={styles.title} numberOfLines={1}>
              Location Timeline
            </Text>
          </View>

          <View style={styles.snapshotBadge}>
            <Text style={styles.snapshotBadgeText}>
              {entries.length} {entries.length === 1 ? 'LOG' : 'LOGS'}
            </Text>
          </View>
        </View>

        {/* Telemetry Status Strip (Consistent with Safety Hub Header) */}
        <View style={styles.telemetryStrip}>
          <View style={styles.statusLeft}>
            <View style={[styles.statusDot, isEmergency && styles.statusDotEmergency]} />
            <Text style={styles.statusText}>
              {isEmergency ? '🚨 EMERGENCY SOS ACTIVE' : '✓ Location Tracking Active'}
            </Text>
          </View>
          <Text style={[styles.snapshotsCount, isEmergency && styles.snapshotsCountEmergency]}>
            Hourly Auto-Check
          </Text>
        </View>
      </View>
    </View>
  );

  const renderSectionHeader = ({ section }: { section: GroupedEntries }) => (
    <View style={styles.sectionHeaderRow}>
      <Text style={styles.sectionTitle}>{section.title}</Text>
      <Text style={styles.sectionDate}>{section.dateString}</Text>
    </View>
  );

  const renderItem = ({ item, index, section }: { item: LocationTimelineEntry; index: number; section: GroupedEntries }) => {
    const sectionIndex = groupedEntries.findIndex(g => g.title === section.title);
    const isFirst = index === 0 && sectionIndex === 0;
    const isLast = index === section.data.length - 1 && sectionIndex === groupedEntries.length - 1;

    return (
      <View style={styles.itemRow}>
        {/* Left Track (Vertical line & timeline dots) */}
        <View style={styles.timelineTrack}>
          <View 
            style={[
              styles.timelineLine,
              isFirst && { top: '50%' },
              isLast && { bottom: '50%' }
            ]} 
          />
          <View style={styles.timelineDotOuter}>
            <View style={styles.timelineDotInner} />
          </View>
        </View>

        {/* Right Content Card */}
        <View style={styles.itemCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTime}>{formatTimeText(item.timestamp)}</Text>
            <View style={styles.hourlyPill}>
              <MaterialCommunityIcons name="broadcast" size={12} color="#4F46E5" style={styles.pillIcon} />
              <Text style={styles.pillText}>Check-in</Text>
            </View>
          </View>
          <View style={styles.cardBody}>
            <MaterialCommunityIcons name="map-marker" size={16} color="#4F46E5" style={styles.pinIcon} />
            <Text style={styles.cardLocation} numberOfLines={2}>
              {formatLocationText(item)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {renderHeader()}
      {entries.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No location history yet.</Text>
          <Text style={styles.emptyHint}>
            The app will save an hourly snapshot as soon as the tracking service is active.
          </Text>
        </View>
      ) : (
        <SectionList
          sections={groupedEntries}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4F46E5']} />
            ) : undefined
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  headerWrap: {
    paddingHorizontal: 14,
    paddingBottom: 6,
    backgroundColor: '#F1F5F9',
    zIndex: 10,
  },
  bentoHeader: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  bentoHeaderEmergency: {
    backgroundColor: '#DC2626',
    shadowColor: '#DC2626',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTextCol: {
    flex: 1,
    marginRight: 10,
  },
  headerOverline: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.72)',
    marginBottom: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  snapshotBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
  },
  snapshotBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  telemetryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#34D399',
    marginRight: 7,
  },
  statusDotEmergency: {
    backgroundColor: '#FFFFFF',
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  snapshotsCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A5B4FC',
  },
  snapshotsCountEmergency: {
    color: 'rgba(255, 255, 255, 0.88)',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: Typography.fontWeight.bold,
    color: '#64748B',
    letterSpacing: 0.5,
  },
  sectionDate: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: Typography.fontWeight.semibold,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 10,
    paddingLeft: 8,
  },
  timelineTrack: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  timelineLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#E2E8F0',
  },
  timelineDotOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#4F46E5',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  timelineDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4F46E5',
  },
  itemCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginLeft: Spacing.xs,
    marginRight: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTime: {
    fontSize: 16,
    fontWeight: Typography.fontWeight.bold,
    color: '#0F172A',
  },
  hourlyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderRadius: BorderRadius.lg,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pillIcon: {
    marginRight: 4,
  },
  pillText: {
    fontSize: 11,
    fontWeight: Typography.fontWeight.bold,
    color: '#4F46E5',
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pinIcon: {
    marginRight: 6,
    marginTop: 2,
  },
  cardLocation: {
    fontSize: 13,
    fontWeight: Typography.fontWeight.medium,
    color: '#64748B',
    lineHeight: 18,
    flex: 1,
  },
  emptyState: {
    marginTop: Spacing.xl,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: '#F1F5F9',
  },
  emptyText: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.semibold,
    color: '#0F172A',
    marginBottom: Spacing.xs,
  },
  emptyHint: {
    fontSize: Typography.fontSize.sm,
    color: '#64748B',
  },
  list: {
    paddingBottom: Spacing.xl,
  },
});
