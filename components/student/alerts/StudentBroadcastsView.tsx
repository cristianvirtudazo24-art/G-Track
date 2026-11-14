import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import {
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Shadows } from '../../../constants/theme';
import { ALERT_CONFIG, AlertItem } from '../../../hooks/useStudentAlerts';

interface StudentBroadcastsViewProps {
  activeSubTab: 'unread' | 'read';
  setActiveSubTab: (tab: 'unread' | 'read') => void;
  unreadCount: number;
  filteredAlerts: AlertItem[];
  readAlertIds: string[];
  refreshing: boolean;
  onRefresh: () => void;
  selectedAlert: AlertItem | null;
  setSelectedAlert: (alert: AlertItem | null) => void;
  markAlertAsRead: (id: string) => void;
  markAllAlertsAsRead: () => void;
}

export function StudentBroadcastsView({
  activeSubTab,
  setActiveSubTab,
  unreadCount,
  filteredAlerts,
  readAlertIds,
  refreshing,
  onRefresh,
  selectedAlert,
  setSelectedAlert,
  markAlertAsRead,
  markAllAlertsAsRead,
}: StudentBroadcastsViewProps) {
  return (
    <View style={styles.tabContent}>
      <View style={styles.subTabsBox}>
        <TouchableOpacity
          style={[styles.subTabBtn, activeSubTab === 'unread' && styles.subTabBtnActive]}
          onPress={() => setActiveSubTab('unread')}
          activeOpacity={0.7}
        >
          <View style={styles.subTabLabelContainer}>
            <Text
              style={[styles.subTabText, activeSubTab === 'unread' && styles.subTabTextActive]}
            >
              Unread
            </Text>
            {unreadCount > 0 && (
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>{unreadCount}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.subTabBtn, activeSubTab === 'read' && styles.subTabBtnActive]}
          onPress={() => setActiveSubTab('read')}
          activeOpacity={0.7}
        >
          <Text style={[styles.subTabText, activeSubTab === 'read' && styles.subTabTextActive]}>
            Read
          </Text>
        </TouchableOpacity>
      </View>

      {activeSubTab === 'unread' && unreadCount > 0 && (
        <TouchableOpacity
          style={styles.ackAllButton}
          onPress={markAllAlertsAsRead}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="check-all" size={16} color="#4F46E5" />
          <Text style={styles.ackAllText}>Acknowledge All ({unreadCount})</Text>
        </TouchableOpacity>
      )}

      <FlatList
        data={filteredAlerts}
        keyExtractor={(item, index) => `${item.id}_${index}`}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4F46E5']} />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No {activeSubTab} alerts at this time.</Text>
        }
        renderItem={({ item }) => {
          const cfg = ALERT_CONFIG[item.type] ?? ALERT_CONFIG.info;
          const borderAccent =
            item.type === 'warning'
              ? '#F59E0B'
              : item.type === 'danger'
                ? '#EF4444'
                : '#4F46E5';
          const badgeLabel =
            item.type === 'warning'
              ? '⚠️ WEATHER ADVISORY'
              : item.type === 'danger'
                ? '🚨 EMERGENCY ALERT'
                : 'ℹ️ CAMPUS SAFETY';

          return (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setSelectedAlert(item)}
              style={[styles.alertCard, { borderLeftColor: borderAccent }]}
            >
              <View style={styles.alertContent}>
                <View style={styles.alertHeader}>
                  <Text style={[styles.alertBadgeText, { color: borderAccent }]}>
                    {badgeLabel}
                  </Text>
                  <Text style={styles.alertTime}>{item.time}</Text>
                </View>
                <Text style={styles.alertTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.alertBody} numberOfLines={2}>
                  {item.body}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal
        visible={!!selectedAlert}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedAlert(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            {selectedAlert &&
              (() => {
                const cfg = ALERT_CONFIG[selectedAlert.type] ?? ALERT_CONFIG.info;
                const isUnread = !readAlertIds.includes(selectedAlert.id);
                return (
                  <>
                    <View style={[styles.modalIconWrap, { backgroundColor: cfg.bg }]}>
                      <MaterialCommunityIcons name={cfg.icon as any} size={32} color={cfg.color} />
                    </View>
                    <Text style={[styles.modalTitle, { color: cfg.color }]}>
                      {selectedAlert.title}
                    </Text>
                    <Text style={styles.modalTime}>{selectedAlert.time}</Text>
                    <View style={styles.modalBodyContainer}>
                      <Text style={styles.modalBody}>{selectedAlert.body}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.modalBtn, { backgroundColor: cfg.color }]}
                      onPress={() => {
                        if (isUnread) markAlertAsRead(selectedAlert.id);
                        setSelectedAlert(null);
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.modalBtnText}>{isUnread ? 'Acknowledge' : 'Close'}</Text>
                    </TouchableOpacity>
                  </>
                );
              })()}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  tabContent: { flex: 1 },
  subTabsBox: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  subTabBtn: {
    paddingVertical: 10,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  subTabBtnActive: { borderBottomColor: '#4F46E5' },
  subTabText: { color: '#64748B', fontWeight: '700', fontSize: 13 },
  subTabTextActive: { color: '#4F46E5', fontWeight: '800' },
  subTabLabelContainer: { flexDirection: 'row', alignItems: 'center' },
  badgeContainer: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginLeft: 5,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  ackAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 14,
    marginTop: 10,
    paddingVertical: 10,
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  ackAllText: { fontSize: 12.5, fontWeight: '800', color: '#4F46E5' },
  list: { padding: 14, paddingBottom: 40 },
  alertCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginBottom: 10,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#4F46E5',
    ...Shadows.sm,
  },
  alertContent: { flex: 1 },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  alertBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  alertTitle: {
    fontWeight: '800',
    fontSize: 13.5,
    color: '#0F172A',
    marginBottom: 3,
  },
  alertTime: { fontSize: 10, color: '#64748B', fontWeight: '600' },
  alertBody: { fontSize: 11.5, color: '#64748B', lineHeight: 17 },
  emptyText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 50,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Shadows.lg,
  },
  modalIconWrap: { padding: 16, borderRadius: 16, marginBottom: 14 },
  modalTitle: { fontSize: 17, fontWeight: '900', marginBottom: 4, textAlign: 'center' },
  modalTime: { fontSize: 11.5, color: '#64748B', marginBottom: 14, fontWeight: '600' },
  modalBodyContainer: {
    backgroundColor: '#F8FAFC',
    width: '100%',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 18,
  },
  modalBody: { fontSize: 13.5, color: '#334155', lineHeight: 20, textAlign: 'center' },
  modalBtn: { width: '100%', paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  modalBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});

