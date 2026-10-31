import React from 'react';
import { Slot } from 'expo-router';
import { LocationDisabledModal } from '../components/LocationDisabledModal';

/**
 * This layout wraps the entire app. It injects the global
 * `LocationDisabledModal` so the warning appears on every screen.
 */
export default function RootLayout() {
  return (
    <>
      <LocationDisabledModal />
      <Slot />
    </>
  );
}

