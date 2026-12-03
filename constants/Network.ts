export const ADMIN_LAPTOP_IP = '192.168.137.199';

export const LARAVEL_PORT = '8007';
export const API_BASE_URL = `http://${ADMIN_LAPTOP_IP}:${LARAVEL_PORT}/api`;
export const API_TIMEOUT = 8000; // 8s timeout for live Admin Server database queries

// ⚙️ SERVER MODE TOGGLE:
// • Set to `false` when developing without a server (instant 0ms offline mock simulation).
// • Set to `true` when your Laravel backend is running.
export const USE_REAL_API = true;

// When true, seamlessly falls back to interactive mock data if the server is offline/unreachable
export const DEV_MOCK_FALLBACK = false;

export const ENABLE_CLEARTEXT_DEV = true;

// Centralized Class Cohort Configuration (Open/Closed Principle)
export const CLASS_COHORTS = ['2026', '2027', '2028'] as const;
export const CLASS_FILTER_OPTIONS = ['All', ...CLASS_COHORTS] as const;
