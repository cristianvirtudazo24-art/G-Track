import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Shadows } from '../../../constants/theme';
import {
  AdminContact,
  AdminThread,
  formatAlertTime,
  MessageItem,
} from '../../../hooks/useStudentAlerts';

interface StudentMessagesViewProps {
  topInset: number;
  adminList: AdminContact[];
  filteredAdminList: AdminContact[];
  adminThreads: AdminThread[];
  filteredAdminThreads: AdminThread[];
  messages: MessageItem[];
  selectedAdminId: string | null;
  setSelectedAdminId: (id: string | null) => void;
  selectedAdminName: string;
  selectedAdminFromList?: AdminContact;
  selectedAdminThread?: AdminThread;
  selectedAdminMessages: MessageItem[];
  isAdminOnline: (admin: any) => boolean;
  getUnreadCountForAdmin: (adminId: string) => number;
  markAdminMessagesAsRead: (adminId: string, threadMessages: MessageItem[]) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  replyText: string;
  setReplyText: (text: string) => void;
  sending: boolean;
  handleSendReply: () => void;
  refreshing: boolean;
  onRefresh: () => void;
  isEmergency?: boolean;
}

export function StudentMessagesView({
  topInset,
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
  getUnreadCountForAdmin,
  markAdminMessagesAsRead,
  searchQuery,
  setSearchQuery,
  replyText,
  setReplyText,
  sending,
  handleSendReply,
  refreshing,
  onRefresh,
  isEmergency = false,
}: StudentMessagesViewProps) {
  return (
    <View style={styles.chatWrapper}>
      {!selectedAdminId ? (
        <View style={styles.threadListContainer}>
          <View style={styles.searchBarWrap}>
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color="#9CA3AF"
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search admins..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <MaterialCommunityIcons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          {adminList.length > 0 && !searchQuery && (
            <View style={styles.activeAdminsSection}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.activeAdminsScroll}
              >
                {adminList.map((admin) => {
                  const isOnline = isAdminOnline(admin);
                  const unread = getUnreadCountForAdmin(admin.id);

                  return (
                    <TouchableOpacity
                      key={admin.id}
                      style={styles.onlineAdminPill}
                      onPress={() => {
                        setSelectedAdminId(admin.id);
                        const threadMsgs = messages.filter(
                          (m) => String(m.adminId) === String(admin.id)
                        );
                        markAdminMessagesAsRead(admin.id, threadMsgs);
                      }}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.onlineAdminDot,
                          { color: isOnline ? '#10B981' : '#94A3B8' },
                        ]}
                      >
                        ●
                      </Text>
                      <Text style={styles.onlineAdminName} numberOfLines={1}>
                        {admin.name}
                      </Text>
                      {unread > 0 && (
                        <View style={styles.pillUnreadBadge}>
                          <Text style={styles.pillUnreadBadgeText}>
                            {unread > 9 ? '9+' : unread}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <Text style={styles.chatsSectionHeader}>CHATS</Text>

          {filteredAdminList.length > 0 ? (
            <FlatList
              data={filteredAdminList}
              keyExtractor={(item, index) => `${item.id}_${index}`}
              contentContainerStyle={styles.threadList}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={['#1E2F97']}
                />
              }
              ListEmptyComponent={<Text style={styles.emptyText}>No admins found.</Text>}
              renderItem={({ item }) => {
                const unread = getUnreadCountForAdmin(item.id);
                const isOnline = isAdminOnline(item);
                const thread = adminThreads.find((t) => t.id === item.id);
                const lastMsg = thread?.lastMessage || 'Tap to start conversation';
                const lastMsgTime = thread?.updatedAt
                  ? formatAlertTime(new Date(thread.updatedAt).toISOString())
                  : '';

                return (
                  <TouchableOpacity
                    style={styles.messengerThreadRow}
                    onPress={() => {
                      setSelectedAdminId(item.id);
                      const threadMsgs = messages.filter(
                        (m) => String(m.adminId) === String(item.id)
                      );
                      markAdminMessagesAsRead(item.id, threadMsgs);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.messengerAvatarWrap}>
                      <View style={styles.messengerAvatar}>
                        <Text style={styles.messengerAvatarText}>
                          {item.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      {isOnline && <View style={styles.onlineBadge} />}
                      {unread > 0 && <View style={styles.unreadMsgBadgeSmall} />}
                    </View>

                    <View style={styles.messengerContent}>
                      <View style={styles.messengerTopRow}>
                        <Text style={styles.messengerName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        {!!lastMsgTime && <Text style={styles.messengerTime}>{lastMsgTime}</Text>}
                      </View>
                      <View style={styles.messengerBottomRow}>
                        <Text
                          style={[
                            styles.messengerLastMsg,
                            unread > 0 && styles.messengerLastMsgUnread,
                          ]}
                          numberOfLines={1}
                        >
                          {lastMsg}
                        </Text>
                        {unread > 0 && <View style={styles.unreadBlueDot} />}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          ) : (
            <FlatList
              data={filteredAdminThreads}
              keyExtractor={(item, index) => `${item.id}_${index}`}
              contentContainerStyle={styles.threadList}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={['#1E2F97']}
                />
              }
              ListEmptyComponent={
                <Text style={styles.emptyText}>No admin conversations available yet.</Text>
              }
              renderItem={({ item }) => {
                const unread = getUnreadCountForAdmin(item.id);
                const isOnline = isAdminOnline(item);
                const lastMsgTime = item.updatedAt
                  ? formatAlertTime(new Date(item.updatedAt).toISOString())
                  : '';

                return (
                  <TouchableOpacity
                    style={styles.messengerThreadRow}
                    onPress={() => {
                      setSelectedAdminId(item.id);
                      markAdminMessagesAsRead(item.id, item.messages);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.messengerAvatarWrap}>
                      <View style={styles.messengerAvatar}>
                        <Text style={styles.messengerAvatarText}>
                          {item.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      {isOnline && <View style={styles.onlineBadge} />}
                      {unread > 0 && <View style={styles.unreadMsgBadgeSmall} />}
                    </View>

                    <View style={styles.messengerContent}>
                      <View style={styles.messengerTopRow}>
                        <Text style={styles.messengerName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        {!!lastMsgTime && <Text style={styles.messengerTime}>{lastMsgTime}</Text>}
                      </View>
                      <View style={styles.messengerBottomRow}>
                        <Text
                          style={[
                            styles.messengerLastMsg,
                            unread > 0 && styles.messengerLastMsgUnread,
                          ]}
                          numberOfLines={1}
                        >
                          {item.lastMessage}
                        </Text>
                        {unread > 0 && <View style={styles.unreadBlueDot} />}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>
      ) : (
        <>
          <View
            style={[
              styles.chatHeader,
              { paddingTop: topInset + 8 },
              isEmergency && styles.chatHeaderEmergency,
            ]}
          >
            <TouchableOpacity
              onPress={() => setSelectedAdminId(null)}
              style={styles.chatBackButton}
              activeOpacity={0.6}
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={24}
                color={isEmergency ? '#FFFFFF' : '#1F2937'}
              />
            </TouchableOpacity>

            <View style={styles.chatHeaderAvatarWrap}>
              <View style={[styles.chatHeaderAvatar, isEmergency && styles.chatHeaderAvatarEmergency]}>
                <Text
                  style={[
                    styles.chatHeaderAvatarText,
                    isEmergency && styles.chatHeaderAvatarTextEmergency,
                  ]}
                >
                  {(selectedAdminName || 'A').charAt(0).toUpperCase()}
                </Text>
              </View>
              {isAdminOnline(selectedAdminFromList || selectedAdminThread) && (
                <View style={styles.chatHeaderOnlineDot} />
              )}
            </View>

            <View style={styles.chatHeaderTitleWrap}>
              <Text style={[styles.chatHeaderTitle, isEmergency && styles.chatHeaderTitleEmergency]}>
                {selectedAdminName || 'Admin Chat'}
              </Text>
              <View style={styles.chatHeaderSubRow}>
                {isAdminOnline(selectedAdminFromList || selectedAdminThread) ? (
                  <>
                    <View style={styles.chatHeaderGreenDot} />
                    <Text
                      style={[
                        styles.chatHeaderSubtitle,
                        isEmergency && styles.chatHeaderSubtitleEmergency,
                      ]}
                    >
                      {isEmergency ? '🚨 SOS ACTIVE • Active Now' : 'Active Now • School Admin'}
                    </Text>
                  </>
                ) : (
                  <Text
                    style={[
                      styles.chatHeaderSubtitle,
                      isEmergency && styles.chatHeaderSubtitleEmergency,
                    ]}
                  >
                    {isEmergency ? '🚨 SOS ACTIVE • School Admin' : 'School Admin'}
                  </Text>
                )}
              </View>
            </View>
          </View>

          <FlatList
            data={selectedAdminMessages}
            keyExtractor={(item, index) => `${item.id}_${index}`}
            contentContainerStyle={styles.chatList}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#1E2F97']}
              />
            }
            ListEmptyComponent={
              <Text style={styles.emptyText}>No conversation yet. Send your first message.</Text>
            }
            renderItem={({ item }) => {
              const isStudent = item.sender_type === 'student';
              return (
                <View
                  style={[styles.bubbleWrap, isStudent ? styles.bubbleRight : styles.bubbleLeft]}
                >
                  <View
                    style={[styles.bubble, isStudent ? styles.studentBubble : styles.adminBubble]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        isStudent ? styles.studentText : styles.adminText,
                      ]}
                    >
                      {item.message}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.bubbleTime,
                      isStudent ? { textAlign: 'right' } : { textAlign: 'left' },
                    ]}
                  >
                    {item.created_at}
                  </Text>
                </View>
              );
            }}
          />

          <View style={styles.inputArea}>
            <TextInput
              style={styles.chatInput}
              placeholder="Reply to Admin..."
              placeholderTextColor="#94A3B8"
              value={replyText}
              onChangeText={setReplyText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, !replyText.trim() && { opacity: 0.5 }]}
              onPress={handleSendReply}
              disabled={sending || !replyText.trim()}
              activeOpacity={0.8}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.sendBtnText}>Send</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chatWrapper: { flex: 1, backgroundColor: '#F1F5F9' },
  threadListContainer: { flex: 1, paddingHorizontal: 14, paddingTop: 8 },
  threadList: { paddingBottom: 40 },
  emptyText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 50,
    fontWeight: '600',
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A', paddingVertical: 0 },
  activeAdminsSection: { marginBottom: 10 },
  activeAdminsScroll: { gap: 8, paddingVertical: 2 },
  onlineAdminPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  onlineAdminDot: { fontSize: 10, fontWeight: '900' },
  onlineAdminName: { fontSize: 11, fontWeight: '800', color: '#0F172A' },
  pillUnreadBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 2,
  },
  pillUnreadBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  onlineBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  unreadMsgBadgeSmall: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#EF4444',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    zIndex: 10,
  },
  chatsSectionHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginTop: 4,
  },
  messengerThreadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    ...Shadows.sm,
  },
  messengerAvatarWrap: { position: 'relative', marginRight: 12 },
  messengerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messengerAvatarText: { fontSize: 17, fontWeight: '900', color: '#4F46E5' },
  messengerContent: { flex: 1 },
  messengerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  messengerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  messengerTime: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  messengerBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  messengerLastMsg: { fontSize: 12, color: '#64748B', flex: 1, marginRight: 8 },
  messengerLastMsgUnread: { fontWeight: '800', color: '#0F172A' },
  unreadBlueDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#4F46E5' },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  chatHeaderEmergency: {
    backgroundColor: '#DC2626',
    borderBottomColor: '#B91C1C',
  },
  chatBackButton: { marginRight: 10, padding: 4 },
  chatHeaderAvatarWrap: { position: 'relative', marginRight: 10 },
  chatHeaderAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatHeaderAvatarEmergency: {
    backgroundColor: '#FFFFFF',
  },
  chatHeaderAvatarText: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  chatHeaderAvatarTextEmergency: { color: '#DC2626' },
  chatHeaderOnlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  chatHeaderTitleWrap: { flex: 1 },
  chatHeaderTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  chatHeaderTitleEmergency: { color: '#FFFFFF' },
  chatHeaderSubRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  chatHeaderGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 5,
  },
  chatHeaderSubtitle: { fontSize: 11, color: '#64748B', fontWeight: '600' },
  chatHeaderSubtitleEmergency: { color: 'rgba(255, 255, 255, 0.9)' },
  chatList: { paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 24 },
  bubbleWrap: { marginBottom: 10, maxWidth: '82%' },
  bubbleLeft: { alignSelf: 'flex-start' },
  bubbleRight: { alignSelf: 'flex-end' },
  bubble: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14, minWidth: 60 },
  adminBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  studentBubble: { backgroundColor: '#4F46E5', borderBottomRightRadius: 4 },
  bubbleText: { fontSize: 12.5, lineHeight: 18 },
  adminText: { color: '#0F172A' },
  studentText: { color: '#FFFFFF' },
  bubbleTime: { fontSize: 10, color: '#64748B', marginTop: 4, fontWeight: '500' },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 16 : 12,
    gap: 8,
  },
  chatInput: {
    flex: 1,
    maxHeight: 100,
    minHeight: 38,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    color: '#0F172A',
    fontSize: 12.5,
  },
  sendBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});

