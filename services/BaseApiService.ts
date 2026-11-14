import axios, { AxiosInstance, CreateAxiosDefaults } from 'axios';
import { API_BASE_URL, API_TIMEOUT, DEV_MOCK_FALLBACK, USE_REAL_API } from '../constants/Network';

/**
 * Abstract base class for all HTTP API services (OOP Inheritance & Abstraction).
 * Encapsulates the Axios client configuration, network error detection, and
 * the polymorphic online/offline execution template method.
 */
export abstract class BaseApiService {
  protected readonly client: AxiosInstance;

  constructor(configOverrides?: CreateAxiosDefaults) {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: API_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'GTrack-Mobile/1.0 (Student Tracking System)',
      },
      ...configOverrides,
    });
  }

  /**
   * Returns whether live backend requests are enabled.
   */
  protected get isRealApiEnabled(): boolean {
    return USE_REAL_API;
  }

  /**
   * Returns whether offline mock fallback is permitted when the real server is unreachable.
   */
  protected get isMockFallbackEnabled(): boolean {
    return !USE_REAL_API || DEV_MOCK_FALLBACK;
  }

  /**
   * Determines whether an error was caused by network connectivity / unreachable server.
   */
  protected isNetworkError(error: any): boolean {
    return Boolean(
      error?.code === 'ERR_NETWORK' ||
      error?.code === 'ECONNABORTED' ||
      error?.code === 'ETIMEDOUT' ||
      error?.message?.includes('Network') ||
      error?.message?.includes('timeout') ||
      !error?.response
    );
  }

  /**
   * Template Method Pattern (OOP Polymorphism & Liskov Substitution):
   * Executes the live API operation when `USE_REAL_API` is enabled, and seamlessly
   * falls back to the offline/mock strategy if offline mode is active or an error occurs.
   */
  protected async executeWithFallback<T>(
    onlineOperation: () => Promise<T>,
    fallbackOperation: () => Promise<T> | T,
    operationName?: string
  ): Promise<T> {
    if (!this.isRealApiEnabled) {
      return await fallbackOperation();
    }

    try {
      return await onlineOperation();
    } catch (error: any) {
      if (operationName && !this.isNetworkError(error)) {
        const serverDetail =
          error?.response?.data?.message || error?.response?.data?.error || '';
        console.warn(
          `⚠️ [${operationName}] API fallback triggered:`,
          error?.message || error,
          serverDetail ? `| Server: ${serverDetail}` : ''
        );
      }
      return await fallbackOperation();
    }
  }
}

