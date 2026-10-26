export const ADMIN_LAPTOP_IP = '10.148.157.132';

export const LARAVEL_PORT = '8000';
export const API_BASE_URL = `http://${ADMIN_LAPTOP_IP}:${LARAVEL_PORT}/api`;
export const API_TIMEOUT = 3000; // Snappy 3s timeout for fast offline detection

// ⚙️ SERVER MODE TOGGLE:
// • Set to `false` when developing without a server (instant 0ms offline mock simulation).
// • Set to `true` when your Laravel backend is running.
export const USE_REAL_API = false;

// When true, seamlessly falls back to interactive mock data if the server is offline/unreachable
export const DEV_MOCK_FALLBACK = true;

export const ENABLE_CLEARTEXT_DEV = true;