import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  isVisible: boolean;
  type: 'help' | 'safe' | null;
  customTitle?: string;
  customSub?: string;
  onClose: () => void;
}

const INFO: Record<string, { icon: string; color: string; bg: string; label: string; sub: string }> = {
  help: {
    icon: 'alert-octagon',
    color: '#DC2626',
    bg: '#FEE2E2',
    label: 'Alert Sent!',
    sub: 'Admin has been alerted. Help is on the way.',
  },
  safe: {
    icon: 'shield-check',
    color: '#059669',
    bg: '#ECFDF5',
    label: 'Status Updated!',
    sub: 'You marked yourself as safe.',
  },
};

export const StatusSuccessModal = ({ isVisible, type, customTitle, customSub, onClose }: Props) => {
  const info = type ? INFO[type] : null;
  if (!info) return null;

  const displayTitle = customTitle || info.label;
  const displaySub = customSub || info.sub;

  return (
    <Modal visible={isVisible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={[styles.card, { borderTopColor: info.color }]}>
          <View style={[styles.iconCircle, { backgroundColor: info.bg }]}>
            <MaterialCommunityIcons name={info.icon as any} size={38} color={info.color} />
          </View>
          <Text style={styles.title}>{displayTitle}</Text>
          <Text style={styles.sub}>{displaySub}</Text>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: info.color }]}
            onPress={onClose}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopWidth: 5,
    elevation: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  iconCircle: { padding: 16, borderRadius: 20, marginBottom: 16 },
  title: {
    fontSize: 19,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  sub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  btn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    elevation: 2,
  },
  btnText: { color: 'white', fontWeight: '800', fontSize: 14 },
});
