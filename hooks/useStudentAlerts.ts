import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeviceEventEmitter, Keyboard } from 'react-native';
import { useNotificationSound } from './useNotificationSound';
import { getAdmins, getStudentNotifications, sendStudentMessage } from '../services/api';
import { normalizeHtml } from '../utils/helpers';

export interface AlertItem {
  id: string;
  title?: string;
  body: string;
  time: string;
  type: 'info' | 'warning' | 'danger';
}

export interface MessageItem {
  id: string;
  sender_type: 'student' | 'admin';
  message: string;
  created_at: string;
  timestamp?: number;
  adminId?: string;
  adminName?: string;
}

export interface AdminContact {
  id: string;
  name: string;
  email?: string;
  isOnline?: boolean;
  status?: string;
}

export interface AdminThread {
  id: string;
  name: string;
  lastMessage: string;
  updatedAt: number;
  messages: MessageItem[];
}

export const ALERT_CONFIG: Record<
  string,
  { color: string; bg: string; icon: string; defaultTitle: string }
> = {
  info: {
    color: '#1E2F97',
    bg: '#EEF2FF',
    icon: 'information-outline',
    defaultTitle: 'Announcement',
  },
  warning: {
    color: '#F97316',
    bg: '#FFF7ED',
    icon: 'alert-outline',
    defaultTitle: 'Security Warning',
  },
  danger: {
    color: '#EF4444',
    bg: '#FEE2E2',
    icon: 'alert-octagon-outline',
    defaultTitle: 'Urgent Alert',
  },
};

const DEFAULT_ADMIN_CONTACTS: AdminContact[] = [
  { id: '1', name: 'Stefan Flores', email: 'hazelmaefernandez@gmail.com', isOnline: true },
  { id: '3', name: 'Germaine Kalimut ko', email: 'education@example.com', isOnline: false },
  { id: '5', name: 'Nadezhda Jade Yncierto', email: 'nadezhdajade.yncierto001@gmail.com', isOnline: true },
];

export const formatAlertTime = (ts: string) => {
  if (!ts) return '';
  try {
    const date = new Date(ts);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return ts;
  }
};

export function useStudentAlerts() {
  const { playBroadcastSound, playMessageSound } = useNotificationSound();

  const [activeTab, setActiveTab] = useState<'broadcasts' | 'messages'>('broadcasts');
  const [activeSubTab, setActiveSubTab] = useState<'unread' | 'read'>('unread');

  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [adminList, setAdminList] = useState<AdminContact[]>(DEFAULT_ADMIN_CONTACTS);
  const [adminThreads, setAdminThreads] = useState<AdminThread[]>([]);
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null);
  const [readAlertIds, setReadAlertIds] = useState<string[]>([]);
  const [readMessageIds, setReadMessageIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlert, setSelectedAlert] = useState<AlertItem | null>(null);
  const [newMessageAlert, setNewMessageAlert] = useState<{ id: string; sender: string } | null>(
    null
  );

  const activeTabRef = useRef<'broadcasts' | 'messages'>('broadcasts');
  const hasInitializedRef = useRef<boolean>(false);
  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const seenAdminMsgIdsRef = useRef<Set<string>>(new Set());
  const messageCounterRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isAdminOnline = useCallback((admin: any): boolean => {
    if (!admin) return false;
    return Boolean(
      admin.isOnline === true ||
        admin.is_online === true ||
        admin.online === true ||
        admin.status === 'online' ||
        admin.is_active === true
    );
  }, []);

  const filteredAdminList = useMemo(() => {
    if (!searchQuery.trim()) return adminList;
    const q = searchQuery.toLowerCase();
    return adminList.filter(
      (a) => a.name.toLowerCase().includes(q) || (a.email && a.email.toLowerCase().includes(q))
    );
  }, [adminList, searchQuery]);

  const filteredAdminThreads = useMemo(() => {
    if (!searchQuery.trim()) return adminThreads;
    const q = searchQuery.toLowerCase();
    return adminThreads.filter((t) => t.name.toLowerCase().includes(q));
  }, [adminThreads, searchQuery]);

  const markAlertAsRead = async (id: string) => {
    if (!readAlertIds.includes(id)) {
      const newIds = [...readAlertIds, id];
      setReadAlertIds(newIds);
      try {
        await AsyncStorage.setItem('readAlerts', JSON.stringify(newIds));
      } catch {}
    }
  };

  const markAllAlertsAsRead = async () => {
    const allIds = alerts.map((a) => a.id);
    const merged = Array.from(new Set([...readAlertIds, ...allIds]));
    setReadAlertIds(merged);
    try {
      await AsyncStorage.setItem('readAlerts', JSON.stringify(merged));
    } catch {}
  };

  const markAllMessagesAsRead = async () => {
    const allMsgIds = messages.filter((m) => m.sender_type !== 'student').map((m) => m.id);
    const merged = Array.from(new Set([...readMessageIds, ...allMsgIds]));
    setReadMessageIds(merged);
    try {
      await AsyncStorage.setItem('readMessages', JSON.stringify(merged));
    } catch {}
  };

  const getUnreadCountForAdmin = (adminId: string): number => {
    return messages.filter(
      (m) =>
        String(m.adminId) === String(adminId) &&
        m.sender_type !== 'student' &&
        !readMessageIds.includes(m.id)
    ).length;
  };

  const markAdminMessagesAsRead = async (adminId: string, threadMessages: MessageItem[]) => {
    const adminMsgIds = threadMessages.filter((m) => m.sender_type !== 'student').map((m) => m.id);
    const merged = Array.from(new Set([...readMessageIds, ...adminMsgIds]));
    setReadMessageIds(merged);
    try {
      await AsyncStorage.setItem('readMessages', JSON.stringify(merged));
    } catch {}
  };

  const fetchData = useCallback(async () => {
    try {
      const storedDbId = await AsyncStorage.getItem('userDbId');
      const dbId = storedDbId || '7';

      const [alertsRaw, adminsRaw] = await Promise.all([
        getStudentNotifications(dbId),
        getAdmins(),
      ]);

      const dataArray = Array.isArray(alertsRaw)
        ? alertsRaw
        : alertsRaw?.notifications || alertsRaw?.data || [];

      let adminContacts: AdminContact[] = [];
      const adminsRawObj: any = adminsRaw;
      const parseAdmin = (item: any): AdminContact => ({
        id: String(
          item.id ??
            item.admin_id ??
            item.staff_id ??
            item.sender_id ??
            item.user_id ??
            item.userId
        ),
        name:
          item.name ||
          item.full_name ||
          item.admin_name ||
          item.sender_name ||
          item.username ||
          item.email ||
          'Admin',
        email: item.email,
        isOnline: item.isOnline ?? item.is_online ?? item.online ?? item.status === 'online',
      });

      if (Array.isArray(adminsRawObj)) {
        adminContacts = adminsRawObj.map(parseAdmin).filter((item: any) => item.id);
      } else if (adminsRawObj?.admins && Array.isArray(adminsRawObj.admins)) {
        adminContacts = adminsRawObj.admins.map(parseAdmin).filter((item: any) => item.id);
      } else if (adminsRawObj?.data && Array.isArray(adminsRawObj.data)) {
        adminContacts = adminsRawObj.data.map(parseAdmin).filter((item: any) => item.id);
      }

      setAdminList(adminContacts);

      const getNotificationStudentId = (item: any) =>
        item.student_id ??
        item.studentId ??
        item.user_id ??
        item.userId ??
        item.receiver_id ??
        item.recipient_id ??
        item.student?.id ??
        item.student?.student_id;

      const isForCurrentStudent = (item: any) => {
        const itemStudentId = getNotificationStudentId(item);
        if (itemStudentId === undefined || itemStudentId === null || itemStudentId === '') {
          return true;
        }
        return String(itemStudentId) === String(dbId);
      };

      const isMessageItem = (item: any) =>
        item.type === 'admin_reply' ||
        item.type === 'student_message' ||
        item.type === 'two_way' ||
        item.type === 'personal' ||
        item.type === 'chat' ||
        item.type === 'message' ||
        item.target === 'student_message' ||
        item.sender_type === 'student' ||
        item.sender === 'student' ||
        (item.student_id !== null && item.student_id !== undefined && item.type !== 'broadcast');

      const messageData = dataArray.filter(
        (item: any) => isMessageItem(item) && isForCurrentStudent(item)
      );
      const broadcastData = dataArray.filter(
        (item: any) =>
          !messageData.includes(item) &&
          item.sender_type !== 'student' &&
          item.sender !== 'student' &&
          item.target !== 'student_message' &&
          item.target !== 'admin'
      );

      const seenAlertIds = new Set<string>();
      const mappedAlerts: AlertItem[] = [];
      broadcastData.forEach((item: any, idx: number) => {
        const rawId = item.id !== undefined && item.id !== null ? String(item.id) : `alert_${idx}`;
        if (seenAlertIds.has(rawId)) return;
        seenAlertIds.add(rawId);

        mappedAlerts.push({
          id: rawId,
          title: normalizeHtml(
            item.subject || item.title || ALERT_CONFIG[item.type]?.defaultTitle || 'Broadcast Notification'
          ),
          body: normalizeHtml(item.message || item.text || ''),
          time: formatAlertTime(item.timestamp || item.created_at),
          type: item.type === 'warning' || item.type === 'danger' ? item.type : 'info',
        });
      });

      setAlerts(mappedAlerts);

      const getAdminId = (item: any) => {
        const id =
          item.admin_id ??
          item.staff_id ??
          item.sender_id ??
          item.sender?.id ??
          item.admin?.id;
        if (id !== null && id !== undefined && id !== '') return String(id);
        return adminContacts[0]?.id || '1';
      };

      const getAdminName = (item: any) =>
        item.admin_name ||
        item.sender_name ||
        item.sender?.name ||
        item.admin?.name ||
        'School Admin';

      const mappedMsgs: MessageItem[] = messageData
        .map((item: any) => {
          const itemTimestamp = item.created_at || item.timestamp || new Date().toISOString();
          const parsedTimestamp = new Date(itemTimestamp).getTime();
          return {
            id: String(item.id),
            sender_type: item.sender_type || item.sender || 'admin',
            message: normalizeHtml(String(item.message || item.text || '')),
            created_at: formatAlertTime(itemTimestamp),
            timestamp: parsedTimestamp,
            adminId: String(getAdminId(item)),
            adminName: getAdminName(item),
          };
        })
        .sort((a: any, b: any) => (a.timestamp || 0) - (b.timestamp || 0));

      setMessages(mappedMsgs);

      const threadMap = new Map<string, AdminThread>();
      mappedMsgs.forEach((message) => {
        const threadId = String(message.adminId || adminContacts[0]?.id || '1');
        const threadName = message.adminName || 'School Admin';

        if (!threadMap.has(threadId)) {
          threadMap.set(threadId, {
            id: threadId,
            name: threadName,
            lastMessage: message.message,
            updatedAt: message.timestamp || Date.now(),
            messages: [message],
          });
        } else {
          const thread = threadMap.get(threadId)!;
          thread.messages.push(message);
          if ((message.timestamp || 0) >= thread.updatedAt) {
            thread.updatedAt = message.timestamp || 0;
            thread.lastMessage = message.message;
          }
        }
      });

      const threads = Array.from(threadMap.values()).sort((a, b) => b.updatedAt - a.updatedAt);
      if (threads.length === 0) {
        threads.push({
          id: 'admin-default',
          name: 'School Admin',
          lastMessage: 'Start a new conversation',
          updatedAt: Date.now(),
          messages: [],
        });
      }

      setAdminThreads(threads);

      const adminMessages = mappedMsgs.filter((msg) => msg.sender_type !== 'student');

      if (!hasInitializedRef.current) {
        hasInitializedRef.current = true;
        seenAlertIdsRef.current = new Set(mappedAlerts.map((a) => String(a.id)));
        seenAdminMsgIdsRef.current = new Set(adminMessages.map((m) => String(m.id)));
      } else {
        const newlyArrivedAlerts = mappedAlerts.filter(
          (a) => !seenAlertIdsRef.current.has(String(a.id))
        );
        if (newlyArrivedAlerts.length > 0) {
          newlyArrivedAlerts.forEach((a) => seenAlertIdsRef.current.add(String(a.id)));
          void playBroadcastSound(newlyArrivedAlerts[0].id);
        }

        const newlyArrivedAdminMsgs = adminMessages.filter(
          (m) => !seenAdminMsgIdsRef.current.has(String(m.id))
        );
        if (newlyArrivedAdminMsgs.length > 0) {
          newlyArrivedAdminMsgs.forEach((m) => seenAdminMsgIdsRef.current.add(String(m.id)));
          const newestMessage = newlyArrivedAdminMsgs[newlyArrivedAdminMsgs.length - 1];
          setNewMessageAlert({
            id: newestMessage.id,
            sender: newestMessage.adminName || 'Admin',
          });
          void playMessageSound(newestMessage.id);
          setTimeout(() => setNewMessageAlert(null), 3000);
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [playBroadcastSound, playMessageSound]);

  useEffect(() => {
    let isMounted = true;
    const initStorageAndFetch = async () => {
      try {
        const [storedAlerts, storedMsgs] = await Promise.all([
          AsyncStorage.getItem('readAlerts'),
          AsyncStorage.getItem('readMessages'),
        ]);
        if (isMounted && storedAlerts) setReadAlertIds(JSON.parse(storedAlerts));
        if (isMounted && storedMsgs) setReadMessageIds(JSON.parse(storedMsgs));
      } catch {}
      if (isMounted) {
        fetchData();
      }
    };

    initStorageAndFetch();

    const sub = DeviceEventEmitter.addListener('refreshAlerts', () => {
      fetchData();
      setNewMessageAlert(null);
    });

    return () => {
      isMounted = false;
      sub.remove();
    };
  }, [fetchData]);

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (messageCounterRef.current) {
      clearInterval(messageCounterRef.current);
    }

    if (activeTab === 'messages') {
      messageCounterRef.current = setInterval(fetchData, 3000);
    } else {
      messageCounterRef.current = setInterval(fetchData, 3000);
    }

    return () => {
      if (messageCounterRef.current) {
        clearInterval(messageCounterRef.current);
      }
    };
  }, [activeTab, fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleSendReply = async () => {
    if (!replyText.trim()) return;
    setSending(true);
    try {
      let dbId = await AsyncStorage.getItem('userDbId');
      if (!dbId) dbId = '7';

      const res = await sendStudentMessage(
        dbId,
        replyText.trim(),
        selectedAdminId && selectedAdminId !== 'admin-default' ? selectedAdminId : undefined
      );
      if (res?.success !== false) {
        setReplyText('');
        fetchData();
        Keyboard.dismiss();
      } else {
        alert('Failed to send message');
      }
    } catch (error) {
      console.error(error);
    } finally {
      setSending(false);
    }
  };

  const filteredAlerts = alerts.filter((a) => {
    const isRead = readAlertIds.includes(a.id);
    return activeSubTab === 'read' ? isRead : !isRead;
  });

  const unreadCount = alerts.filter((a) => !readAlertIds.includes(a.id)).length;
  const totalUnreadMessages = messages.filter(
    (m) => m.sender_type !== 'student' && !readMessageIds.includes(m.id)
  ).length;

  const selectedAdminThread = adminThreads.find((thread) => thread.id === selectedAdminId);
  const selectedAdminFromList = adminList.find((admin) => admin.id === selectedAdminId);
  const selectedAdminName =
    selectedAdminFromList?.name || selectedAdminThread?.name || 'Stefan Flores';

  const selectedAdminMessages = useMemo(() => {
    if (!selectedAdminId) return [];
    const isFirstAdmin =
      adminList.length > 0 && String(adminList[0].id) === String(selectedAdminId);
    return messages.filter((msg) => {
      const msgAdminId = String(msg.adminId);
      if (msgAdminId === String(selectedAdminId)) return true;
      if (
        isFirstAdmin &&
        (msgAdminId === 'admin-default' ||
          msgAdminId === 'null' ||
          !msg.adminId ||
          msgAdminId === '1')
      )
        return true;
      return false;
    });
  }, [messages, selectedAdminId, adminList]);

  return {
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
  };
}

