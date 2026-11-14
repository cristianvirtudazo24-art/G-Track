import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CLASS_COHORTS } from '../../../constants/Network';
import { sendAnnouncement } from '../../../services/api';
import { BroadcastNotification } from '../../../types/index';

interface AdminBroadcastListViewProps {
  broadcasts: BroadcastNotification[];
  loading: boolean;
  adminId?: string | number | null;
  adminName?: string | null;
  onBroadcastSent?: () => Promise<void>;
  onOpenComposer: () => void;
}

const AUDIENCE_PILLS = ['all', ...CLASS_COHORTS] as const;

export function AdminBroadcastListView({
  broadcasts,
  loading,
  adminId,
  adminName,
  onBroadcastSent,
}: AdminBroadcastListViewProps) {
  const [targetAudience, setTargetAudience] = useState<'all' | '2026' | '2027' | '2028'>('all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleDispatch = async () => {
    if (!title.trim() || !message.trim()) {
      Alert.alert('Missing Fields', 'Please enter both a Broadcast Title and Message Body.');
      return;
    }

    setSending(true);
    try {
      const result = await sendAnnouncement({
        title: title.trim(),
        message: message.trim(),
        targetClass: targetAudience,
        adminId: adminId || undefined,
        adminName: adminName || undefined,
      });

      if (result) {
        setTitle('');
        setMessage('');
        Alert.alert('Broadcast Dispatched', 'Your announcement has been sent to student devices.');
        if (onBroadcastSent) {
          await onBroadcastSent();
        }
      } else {
        Alert.alert('Error', 'Unable to dispatch broadcast. Please check your connection.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to dispatch announcement.');
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView
      style={styles.contentContainer}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Card 1: Broadcast Announcement Composer Bento Card (Matches Prototype) */}
      <View style={styles.bentoCard}>
        <Text style={styles.composerCardTitle}>Broadcast Announcement</Text>

        <Text style={styles.fieldLabel}>TARGET AUDIENCE</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.audienceRow}
        >
          {AUDIENCE_PILLS.map((opt) => {
            const active = targetAudience === opt;
            return (
              <TouchableOpacity
                key={opt}
                style={[styles.audiencePill, active && styles.audiencePillActive]}
                onPress={() => setTargetAudience(opt)}
                activeOpacity={0.8}
              >
                <Text style={[styles.audiencePillText, active && styles.audiencePillTextActive]}>
                  {opt === 'all' ? 'All Classes' : `Class ${opt}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TextInput
          style={styles.titleInput}
          placeholder="Announcement Title (e.g., Gate Closure Notice)"
          placeholderTextColor="#94A3B8"
          value={title}
          onChangeText={setTitle}
          maxLength={100}
        />

        <TextInput
          style={styles.bodyInput}
          placeholder="Write official safety instructions for students..."
          placeholderTextColor="#94A3B8"
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={1000}
        />

        <TouchableOpacity
          style={[styles.dispatchBtn, sending && { opacity: 0.6 }]}
          onPress={handleDispatch}
          disabled={sending}
          activeOpacity={0.85}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.dispatchBtnText}>📢 Dispatch Broadcast to Campus</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Card 2: Recent Dispatch Log Bento Card (Matches Prototype) */}
      <View style={styles.bentoCard}>
        <Text style={styles.logSectionHeader}>RECENT DISPATCH LOG</Text>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#4F46E5" />
            <Text style={styles.loadingText}>Loading dispatch log...</Text>
          </View>
        ) : broadcasts.length === 0 ? (
          <Text style={styles.emptyLogText}>No outbound broadcasts logged yet.</Text>
        ) : (
          broadcasts.map((item, idx) => {
            const targetLabel =
              Array.isArray(item.targetClasses) && item.targetClasses.length > 0
                ? item.targetClasses.join(', ')
                : item.targetClass === 'all'
                  ? 'All Classes'
                  : `Class ${item.targetClass || 'All'}`;
            const timeLabel = item.timestamp
              ? new Date(item.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recently';

            return (
              <View
                key={String(item.id || idx)}
                style={[
                  styles.logRow,
                  idx === broadcasts.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 },
                ]}
              >
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={styles.logItemTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.logItemMessage} numberOfLines={2}>
                    {item.message}
                  </Text>
                </View>
                <Text style={styles.logItemMeta}>
                  {targetLabel} • {timeLabel}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contentContainer: { flex: 1 },
  scrollContent: { paddingHorizontal: 14, paddingBottom: 40, gap: 10 },
  bentoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  composerCardTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  audienceRow: {
    gap: 6,
    marginBottom: 10,
  },
  audiencePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  audiencePillActive: {
    backgroundColor: '#4F46E5',
    borderColor: '#4F46E5',
  },
  audiencePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  audiencePillTextActive: {
    color: '#FFFFFF',
  },
  titleInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 8,
  },
  bodyInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
    minHeight: 74,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  dispatchBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  logSectionHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#4F46E5',
    fontWeight: '600',
  },
  emptyLogText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
    paddingVertical: 10,
    textAlign: 'center',
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  logItemTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  logItemMessage: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  logItemMeta: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
});

