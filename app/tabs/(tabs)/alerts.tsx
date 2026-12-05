import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StudentBroadcastsView } from '../../../components/student/alerts/StudentBroadcastsView';
import { StudentMessagesView } from '../../../components/student/alerts/StudentMessagesView';
import { Shadows } from '../../../constants/theme';
import { useSosStatus } from '../../../hooks/useSosStatus';
import { useStudentAlerts } from '../../../hooks/useStudentAlerts';

export default function AlertsScreen() {
  const { isEmergency } = useSosStatus();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 36 : 44,
    36
  );

  const {
    activeTab,
    setActiveTab,
    activeSubTab,
    setActiveSubTab,
    filteredAlerts,
    unreadCount,
    totalUnreadMessages,
    readAlertIds,
    selectedAlert,
    setSelectedAlert,
    markAlertAsRead,
    markAllAlertsAsRead,
    markAllMessagesAsRead,
    markAdminMessagesAsRead,
    getUnreadCountForAdmin,
    adminList,
    filteredAdminList,
    adminThreads,
    filteredAdminThreads,
    messages,
    selectedAdminId,
    setSelectedAdminId,
    selectedAdminName,
    selectedAdminFromList,
    selectedAdminThread,
    selectedAdminMessages,
    isAdminOnline,
    searchQuery,
    setSearchQuery,
    replyText,
    setReplyText,
    sending,
    handleSendReply,
    loading,
    refreshing,
    onRefresh,
    newMessageAlert,
    setNewMessageAlert,
  } = useStudentAlerts();

  if (loading && !refreshing) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
    >
      {!selectedAdminId && (
        <View style={[styles.headerWrap, { paddingTop: topInset + 6 }]}>
          <View style={[styles.header, isEmergency && styles.headerEmergency]}>
            <View style={styles.headerTitleRow}>
              <Text
                style={styles.headerTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                Alerts & Admin Chat
              </Text>
              {isEmergency && (
                <View style={styles.sosBadge}>
                  <Text style={styles.sosBadgeText}>🚨 SOS ACTIVE</Text>
                </View>
              )}
            </View>

            <View style={styles.mainTabsBox}>
              <TouchableOpacity
                style={[styles.mainTabBtn, activeTab === 'broadcasts' && styles.mainTabBtnActive]}
                onPress={() => {
                  setActiveTab('broadcasts');
                  markAllAlertsAsRead();
                }}
                activeOpacity={0.8}
              >
                <View style={styles.mainTabLabelRow}>
                  <Text
                    style={[
                      styles.mainTabText,
                      activeTab === 'broadcasts' && styles.mainTabTextActive,
                    ]}
                  >
                    Broadcasts{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.mainTabBtn, activeTab === 'messages' && styles.mainTabBtnActive]}
                onPress={() => {
                  setActiveTab('messages');
                  setSelectedAdminId(null);
                  markAllMessagesAsRead();
                }}
                activeOpacity={0.8}
              >
                <View style={styles.mainTabLabelRow}>
                  <Text
                    style={[
                      styles.mainTabText,
                      activeTab === 'messages' && styles.mainTabTextActive,
                    ]}
                  >
                    Admin Chat{totalUnreadMessages > 0 ? ` (${totalUnreadMessages})` : ''}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {activeTab === 'broadcasts' ? (
        <StudentBroadcastsView
          activeSubTab={activeSubTab}
          setActiveSubTab={setActiveSubTab}
          unreadCount={unreadCount}
          filteredAlerts={filteredAlerts}
          readAlertIds={readAlertIds}
          refreshing={refreshing}
          onRefresh={onRefresh}
          selectedAlert={selectedAlert}
          setSelectedAlert={setSelectedAlert}
          markAlertAsRead={markAlertAsRead}
          markAllAlertsAsRead={markAllAlertsAsRead}
        />
      ) : (
        <StudentMessagesView
          topInset={topInset}
          adminList={adminList}
          filteredAdminList={filteredAdminList}
          adminThreads={adminThreads}
          filteredAdminThreads={filteredAdminThreads}
          messages={messages}
          selectedAdminId={selectedAdminId}
          setSelectedAdminId={setSelectedAdminId}
          selectedAdminName={selectedAdminName}
          selectedAdminFromList={selectedAdminFromList}
          selectedAdminThread={selectedAdminThread}
          selectedAdminMessages={selectedAdminMessages}
          isAdminOnline={isAdminOnline}
          getUnreadCountForAdmin={getUnreadCountForAdmin}
          markAdminMessagesAsRead={markAdminMessagesAsRead}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          replyText={replyText}
          setReplyText={setReplyText}
          sending={sending}
          handleSendReply={handleSendReply}
          refreshing={refreshing}
          onRefresh={onRefresh}
          isEmergency={isEmergency}
        />
      )}

      {newMessageAlert && activeTab === 'messages' && (
        <View style={styles.newMessageAlertBanner}>
          <View style={styles.newMessageAlertContent}>
            <MaterialCommunityIcons name="message-text-outline" size={18} color="#fff" />
            <View style={styles.newMessageAlertText}>
              <Text style={styles.newMessageAlertTitle}>
                New message from {newMessageAlert.sender}
              </Text>
              <Text style={styles.newMessageAlertSubtitle}>Tap the messages tab to view</Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => setNewMessageAlert(null)}>
            <MaterialCommunityIcons name="close" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  centered: { justifyContent: 'center', alignItems: 'center' },
  headerWrap: {
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  header: {
    backgroundColor: '#0F172A',
    padding: 18,
    borderRadius: 22,
    ...Shadows.md,
  },
  headerEmergency: {
    backgroundColor: '#DC2626',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'left',
    flexShrink: 1,
  },
  sosBadge: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sosBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  mainTabsBox: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 11,
    padding: 4,
    width: '100%',
    gap: 6,
  },
  mainTabBtn: {
    flex: 1,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  mainTabBtnActive: {
    backgroundColor: '#FFFFFF',
    ...Shadows.sm,
  },
  mainTabText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontWeight: '800',
    fontSize: 11.5,
  },
  mainTabTextActive: { color: '#0F172A' },
  mainTabLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mainTabBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  mainTabBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  newMessageAlertBanner: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#059669',
  },
  newMessageAlertContent: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  newMessageAlertText: { marginLeft: 12, flex: 1 },
  newMessageAlertTitle: { color: '#fff', fontSize: 13, fontWeight: '600' },
  newMessageAlertSubtitle: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 11,
    marginTop: 2,
  },
});
