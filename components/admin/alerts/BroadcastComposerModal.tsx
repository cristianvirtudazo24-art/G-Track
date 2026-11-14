import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CLASS_COHORTS } from '../../../constants/Network';
import { sendAnnouncement } from '../../../services/api';

interface BroadcastComposerModalProps {
  visible: boolean;
  adminId?: string | number | null;
  adminName?: string | null;
  onClose: () => void;
  onBroadcastSent: () => Promise<void>;
}

const AUDIENCE_OPTIONS = ['all', ...CLASS_COHORTS] as const;

export function BroadcastComposerModal({
  visible,
  adminId,
  adminName,
  onClose,
  onBroadcastSent,
}: BroadcastComposerModalProps) {
  const [showAudienceDropdown, setShowAudienceDropdown] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [composerForm, setComposerForm] = useState({
    targetAudience: 'all',
    subjectLine: '',
    messageContent: '',
  });

  const resetAndClose = () => {
    setShowAudienceDropdown(false);
    setComposerForm({
      targetAudience: 'all',
      subjectLine: '',
      messageContent: '',
    });
    onClose();
  };

  const handleSendBroadcast = async () => {
    if (!composerForm.subjectLine.trim() || !composerForm.messageContent.trim()) {
      Alert.alert('Missing Fields', 'Please fill in both Subject Line and Message Content');
      return;
    }

    setSendingBroadcast(true);
    try {
      const result = await sendAnnouncement({
        title: composerForm.subjectLine,
        message: composerForm.messageContent,
        targetClass: composerForm.targetAudience as 'all' | '2026' | '2027' | '2028',
        adminId: adminId || undefined,
        adminName: adminName || undefined,
      });

      if (result) {
        Alert.alert('Success', 'Announcement sent successfully!', [
          {
            text: 'OK',
            onPress: async () => {
              resetAndClose();
              await onBroadcastSent();
            },
          },
        ]);
      } else {
        Alert.alert('Error', 'Failed to send announcement. Please check your connection and try again.');
      }
    } catch (error: any) {
      Alert.alert('Error', `Failed to send announcement: ${error?.message || 'Unknown error'}`);
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={resetAndClose}
    >
      <SafeAreaView style={styles.composerContainer}>
        <View style={styles.composerHeader}>
          <View>
            <Text style={styles.composerTitle}>New Announcement</Text>
            <Text style={styles.composerSubtitle}>Broadcast notification to student devices</Text>
          </View>
          <TouchableOpacity onPress={resetAndClose} style={styles.closeModalButton}>
            <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.composerForm}
        >
          <View style={styles.composerField}>
            <Text style={styles.composerFieldLabel}>TARGET AUDIENCE</Text>
            <View style={styles.dropdownContainer}>
              <TouchableOpacity
                style={styles.dropdown}
                onPress={() => setShowAudienceDropdown(!showAudienceDropdown)}
              >
                <Text style={styles.dropdownText}>
                  {composerForm.targetAudience === 'all'
                    ? 'All Students (Entire Roster)'
                    : `Class ${composerForm.targetAudience}`}
                </Text>
                <MaterialCommunityIcons
                  name={showAudienceDropdown ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#64748B"
                />
              </TouchableOpacity>
              {showAudienceDropdown && (
                <View style={styles.dropdownMenu}>
                  {AUDIENCE_OPTIONS.map((option) => (
                    <TouchableOpacity
                      key={option}
                      style={[
                        styles.dropdownMenuItem,
                        composerForm.targetAudience === option && styles.dropdownMenuItemActive,
                      ]}
                      onPress={() => {
                        setComposerForm((prev) => ({
                          ...prev,
                          targetAudience: option,
                        }));
                        setShowAudienceDropdown(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.dropdownMenuItemText,
                          composerForm.targetAudience === option &&
                            styles.dropdownMenuItemTextActive,
                        ]}
                      >
                        {option === 'all' ? 'All Students (Entire Roster)' : `Class ${option}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>

          <View style={styles.composerField}>
            <Text style={styles.composerFieldLabel}>ANNOUNCEMENT TITLE</Text>
            <TextInput
              style={styles.composerInput}
              placeholder="Enter title or subject..."
              placeholderTextColor="#94A3B8"
              value={composerForm.subjectLine}
              onChangeText={(text) =>
                setComposerForm((prev) => ({
                  ...prev,
                  subjectLine: text,
                }))
              }
              maxLength={100}
            />
          </View>

          <View style={styles.composerField}>
            <Text style={styles.composerFieldLabel}>MESSAGE CONTENT</Text>
            <TextInput
              style={styles.composerMessageInput}
              placeholder="Type your official announcement here..."
              placeholderTextColor="#94A3B8"
              value={composerForm.messageContent}
              onChangeText={(text) =>
                setComposerForm((prev) => ({
                  ...prev,
                  messageContent: text,
                }))
              }
              multiline={true}
              maxLength={1000}
            />
          </View>

          <View style={styles.composerActions}>
            <TouchableOpacity
              style={[
                styles.sendAnnouncementButton,
                sendingBroadcast && styles.sendAnnouncementButtonDisabled,
              ]}
              onPress={handleSendBroadcast}
              disabled={sendingBroadcast}
              activeOpacity={0.85}
            >
              {sendingBroadcast ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.sendAnnouncementButtonText}>Send Announcement Now</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={resetAndClose}
              disabled={sendingBroadcast}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  composerContainer: { flex: 1, backgroundColor: '#F9FAFB' },
  composerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  composerTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  composerSubtitle: { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  closeModalButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerForm: { flex: 1, paddingHorizontal: 24, paddingVertical: 20 },
  composerField: { marginBottom: 20 },
  composerFieldLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#374151',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  composerInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  composerMessageInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    color: '#1F2937',
    textAlignVertical: 'top',
    minHeight: 150,
  },
  dropdownContainer: { position: 'relative' },
  dropdown: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownText: { fontSize: 14, color: '#1F2937', fontWeight: '500' },
  dropdownMenu: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 6,
    marginTop: 4,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  dropdownMenuItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  dropdownMenuItemActive: { backgroundColor: '#EEF2FF' },
  dropdownMenuItemText: { fontSize: 14, color: '#64748B' },
  dropdownMenuItemTextActive: { color: '#4F46E5', fontWeight: '700' },
  composerActions: { flexDirection: 'column', gap: 12, marginTop: 24, marginBottom: 20 },
  cancelButton: {
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  cancelButtonText: { fontSize: 14, fontWeight: '700', color: '#64748B' },
  sendAnnouncementButton: {
    paddingVertical: 13,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#4F46E5',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sendAnnouncementButtonDisabled: { opacity: 0.6 },
  sendAnnouncementButtonText: { fontSize: 14, fontWeight: '800', color: '#fff' },
});

