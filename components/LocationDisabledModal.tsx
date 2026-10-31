import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useLocationReminder } from '../hooks/useLocationReminder';

/**
 * Global modal that warns the admin when location services are disabled.
 * It plays an alert sound (handled inside the hook) and offers a button
 * to open the device's location settings.
 */
export const LocationDisabledModal = () => {
  const { showModal, openLocationSettings } = useLocationReminder();

  return (
    <Modal visible={showModal} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.container}>
          <Text style={styles.title}>Location Disabled</Text>
          <Text style={styles.message}>
            Hey admin, we won’t be able to see your location if an emergency occurs. Please turn location services back on.
          </Text>
          <TouchableOpacity style={styles.button} onPress={openLocationSettings}>
            <Text style={styles.buttonText}>Open Settings</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    elevation: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#D32F2F',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 16,
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#1976D2',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
});

