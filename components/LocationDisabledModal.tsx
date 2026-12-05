import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocationReminder } from '../hooks/useLocationReminder';

/**
 * Global non-dismissible modal that appears in real time whenever device location services
 * are turned off. Triggers continuous looping alarm audio and continuous vibration
 * until the user turns Location Services back ON.
 */
export const LocationDisabledModal = () => {
  const { showModal, openLocationSettings } = useLocationReminder();

  return (
    <Modal
      visible={showModal}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        // Prevent dismissing via Android back button until location is turned back on
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.container}>
          <View style={styles.iconBadge}>
            <MaterialCommunityIcons name="map-marker-off" size={34} color="#DC2626" />
          </View>

          <Text style={styles.title}>Location Services Turned Off</Text>

          <Text style={styles.message}>
            You should turn on the location of this device to use this app.
          </Text>

          <Text style={styles.subNote}>
            This alert and alarm will automatically stop once location is turned back on.
          </Text>

          <TouchableOpacity
            style={styles.button}
            onPress={openLocationSettings}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#FFFFFF" />
            <Text style={styles.buttonText}>Turn On Location Settings</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    borderTopWidth: 5,
    borderTopColor: '#DC2626',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 12,
  },
  iconBadge: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#FEF2F2',
    borderWidth: 2,
    borderColor: '#FECACA',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
    color: '#DC2626',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  subNote: {
    fontSize: 12.5,
    color: '#64748B',
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 18,
  },
  button: {
    width: '100%',
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14.5,
  },
});
