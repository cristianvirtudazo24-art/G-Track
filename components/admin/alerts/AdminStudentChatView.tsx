import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getChatMessages, sendChatMessage } from '../../../services/api';
import { ChatMessage } from '../../../types/index';
import { normalizeHtml } from '../../../utils/helpers';

interface AdminStudentChatViewProps {
  student: any;
  adminDbId?: string | number | null;
  adminName?: string | null;
  onBack: () => void;
}

export function AdminStudentChatView({
  student,
  adminDbId,
  adminName,
  onBack,
}: AdminStudentChatViewProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const [hasInitialScrolled, setHasInitialScrolled] = useState(false);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const lastMessageCountRef = useRef(0);

  const loadChatMessages = async (showLoader = true) => {
    if (!student) return;
    try {
      if (showLoader) setChatLoading(true);
      const messages = await getChatMessages(student.id);
      setChatMessages(messages || []);
    } catch (error) {
      console.error('Error loading chat messages:', error);
    } finally {
      if (showLoader) setChatLoading(false);
    }
  };

  useEffect(() => {
    setHasInitialScrolled(false);
    lastMessageCountRef.current = 0;
    setIsUserScrolling(false);
    loadChatMessages(true);
    const interval = setInterval(() => {
      loadChatMessages(false);
    }, 3000);
    return () => clearInterval(interval);
  }, [student.id]);

  useEffect(() => {
    if (chatMessages.length > 0) {
      if (!hasInitialScrolled) {
        const timer = setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: false });
          setHasInitialScrolled(true);
          lastMessageCountRef.current = chatMessages.length;
        }, 100);
        return () => clearTimeout(timer);
      } else if (chatMessages.length > lastMessageCountRef.current) {
        const lastMsg = chatMessages[chatMessages.length - 1];
        const isSelfSent =
          lastMsg?.sender === 'admin' ||
          (lastMsg?.adminId && String(lastMsg.adminId) === String(adminDbId));
        if (isSelfSent || !isUserScrolling) {
          flatListRef.current?.scrollToEnd({ animated: true });
        }
        lastMessageCountRef.current = chatMessages.length;
      }
    }
  }, [chatMessages, hasInitialScrolled, isUserScrolling, adminDbId]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !student) return;

    const messageText = newMessage;
    setNewMessage('');
    setSending(true);

    try {
      const result = await sendChatMessage(
        student.id,
        messageText,
        adminDbId ? String(adminDbId) : undefined,
        adminName || undefined
      );

      if (result) {
        setChatMessages((prev) => [...prev, result]);
        setTimeout(() => {
          loadChatMessages(false);
        }, 500);
      } else {
        Alert.alert(
          'Send Failed',
          'Unable to send message. Please check your connection and try again.',
          [{ text: 'OK', onPress: () => setNewMessage(messageText) }]
        );
      }
    } catch (error: any) {
      Alert.alert(
        'Error',
        `Failed to send message: ${error?.message || 'Unknown error'}`,
        [{ text: 'OK', onPress: () => setNewMessage(messageText) }]
      );
    } finally {
      setSending(false);
    }
  };

  const renderMessageItem = ({ item }: { item: ChatMessage }) => {
    // Only messages sent by an Admin appear on the right (purple); Student messages appear on the left (white)
    const isCurrentUserMessage = item.sender === 'admin';
    const displayText = normalizeHtml(String(item.text || ''));

    const messageTime = new Date(item.timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    return (
      <View
        style={[
          styles.messageContainer,
          isCurrentUserMessage ? styles.adminMessageContainer : styles.studentMessageContainer,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isCurrentUserMessage ? styles.adminMessageBubble : styles.studentMessageBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isCurrentUserMessage ? styles.adminMessageText : styles.studentMessageText,
            ]}
          >
            {displayText}
          </Text>
          <Text
            style={[
              styles.messageTime,
              isCurrentUserMessage ? styles.adminMessageTime : styles.studentMessageTime,
            ]}
          >
            {messageTime}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.chatScreenContainer}
    >
      <View
        style={[
          styles.chatHeader,
          { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 12 },
        ]}
      >
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={22} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.chatHeaderTitleBlock}>
          <Text style={styles.chatHeaderTitle} numberOfLines={1}>
            {student.name || 'Student'}
          </Text>
          <Text style={styles.chatHeaderSub}>Class {student.class || '—'} • Direct Messages</Text>
        </View>

        <View style={styles.chatHeaderAvatar}>
          <Text style={styles.chatAvatarText}>
            {(student.name || 'S').charAt(0).toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.messagesContainerWrapper}>
        {chatLoading && chatMessages.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1E2F97" />
            <Text style={styles.loadingText}>Fetching conversation...</Text>
          </View>
        ) : chatMessages.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="forum-outline" size={48} color="#CBD5E1" />
            <Text style={styles.emptyText}>No messages yet</Text>
            <Text style={styles.emptySubText}>Send a direct message to {student.name}</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={chatMessages}
            keyExtractor={(item, index) => `${item.id}_${index}`}
            renderItem={renderMessageItem}
            contentContainerStyle={styles.messagesContent}
            scrollEnabled={true}
            showsVerticalScrollIndicator={true}
            removeClippedSubviews={false}
            keyboardShouldPersistTaps="handled"
            onScroll={(event) => {
              const contentOffsetY = event.nativeEvent.contentOffset.y;
              const contentHeight = event.nativeEvent.contentSize.height;
              const layoutHeight = event.nativeEvent.layoutMeasurement.height;
              const isAtBottom = contentHeight - layoutHeight - contentOffsetY < 10;
              setIsUserScrolling(!isAtBottom);
            }}
            scrollEventThrottle={16}
          />
        )}
      </View>

      <View
        style={[
          styles.inputContainer,
          { paddingBottom: Platform.OS === 'ios' ? Math.max(bottomInset, 10) : 10 },
        ]}
      >
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor="#94A3B8"
            value={newMessage}
            onChangeText={setNewMessage}
            multiline={true}
            maxLength={500}
            editable={!sending}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!newMessage.trim() || sending) && styles.sendButtonDisabled,
            ]}
            onPress={handleSendMessage}
            disabled={!newMessage.trim() || sending}
            activeOpacity={0.8}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <MaterialCommunityIcons name="send" size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  chatScreenContainer: { flex: 1, backgroundColor: '#F1F5F9' },
  chatHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: { padding: 8, marginLeft: -8, marginRight: 8 },
  chatHeaderTitleBlock: { flex: 1 },
  chatHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  chatHeaderSub: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 1 },
  chatHeaderAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatAvatarText: { color: '#FFF', fontWeight: '900', fontSize: 15 },
  messagesContainerWrapper: { flex: 1, backgroundColor: '#F1F5F9' },
  messagesContent: { paddingHorizontal: 16, paddingVertical: 12, paddingBottom: 20 },
  messageContainer: {
    marginVertical: 5,
    flexDirection: 'row',
    width: '100%',
    paddingHorizontal: 4,
  },
  adminMessageContainer: { justifyContent: 'flex-end' },
  studentMessageContainer: { justifyContent: 'flex-start' },
  messageBubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  adminMessageBubble: { backgroundColor: '#4F46E5', borderBottomRightRadius: 4 },
  studentMessageBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  messageText: { fontSize: 13.5, lineHeight: 19 },
  adminMessageText: { color: '#fff' },
  studentMessageText: { color: '#0F172A' },
  messageTime: { fontSize: 10.5, marginTop: 4, fontWeight: '500' },
  adminMessageTime: { color: 'rgba(255, 255, 255, 0.75)' },
  studentMessageTime: { color: '#64748B' },
  inputContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    maxHeight: 100,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 1,
  },
  sendButtonDisabled: { backgroundColor: '#94A3B8', opacity: 0.6 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, fontSize: 13, color: '#4F46E5', fontWeight: '600' },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  emptyText: { textAlign: 'center', color: '#64748B', fontSize: 14, marginTop: 10, fontWeight: '700' },
  emptySubText: { marginTop: 6, fontSize: 12.5, color: '#94A3B8', textAlign: 'center' },
});

