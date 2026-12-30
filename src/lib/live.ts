'use client';

import { useEffect, useRef } from 'react';

export const DATA_UPDATED_EVENT = 'layers3d:data-updated';
export const SETTINGS_UPDATED_EVENT = 'layers3d:settings-updated';
const STORAGE_PING_KEY = 'layers3d:last-mutation';

export interface DataUpdateDetail {
  scope?: string;
  at: number;
}

/**
 * Broadcasts a live mutation event across the current tab (CustomEvent)
 * and all other open tabs (localStorage storage event) so KPI cards,
 * lists, charts, and notification bells refresh immediately.
 */
export function emitDataUpdated(scope: string = 'all'): void {
  if (typeof window === 'undefined') return;
  const detail: DataUpdateDetail = { scope, at: Date.now() };
  try {
    window.dispatchEvent(new CustomEvent<DataUpdateDetail>(DATA_UPDATED_EVENT, { detail }));
    window.localStorage.setItem(STORAGE_PING_KEY, JSON.stringify(detail));
  } catch {
    // ignore storage quota / private mode errors
  }
}

export function emitSettingsUpdated(settings?: any): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(SETTINGS_UPDATED_EVENT, { detail: settings }));
  } catch {}
  emitDataUpdated('settings');
}

/**
 * Wrapper around fetch that disables HTTP caching so dynamic BOS reads
 * always reflect the latest database state.
 */
export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    cache: 'no-store',
  });
}

export interface LiveRefreshOptions {
  /** Polling interval in ms. Defaults to 15000 (15s). Set 0 to disable polling. */
  intervalMs?: number;
  /** Whether live updates are active. Defaults to true. */
  enabled?: boolean;
  /** Optional list of scopes that trigger an immediate refresh (always accepts 'all'). */
  scopes?: string[];
  /** Refresh when window regains focus / tab becomes visible. Defaults to true. */
  refreshOnFocus?: boolean;
}

/**
 * Keeps a component's info cards, lists, and alerts live:
 * 1. Polls every `intervalMs` while the tab is visible
 * 2. Refreshes immediately when any mutation calls `emitDataUpdated(...)`
 * 3. Syncs immediately across browser tabs via `localStorage` storage events
 * 4. Refreshes immediately when the user switches back to this tab
 */
export function useLiveRefresh(callback: () => void | Promise<void>, options: LiveRefreshOptions = {}) {
  const { intervalMs = 15000, enabled = true, scopes, refreshOnFocus = true } = options;
  const cbRef = useRef(callback);
  cbRef.current = callback;

  const scopesRef = useRef(scopes);
  scopesRef.current = scopes;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const shouldRunForScope = (scope?: string) => {
      const allowed = scopesRef.current;
      if (!allowed || allowed.length === 0) return true;
      if (!scope || scope === 'all') return true;
      return allowed.includes(scope);
    };

    const runSafe = () => {
      try {
        void cbRef.current();
      } catch (err) {
        console.error('Live refresh error:', err);
      }
    };

    const onCustomUpdate = (event: Event) => {
      const detail = (event as CustomEvent<DataUpdateDetail>).detail;
      if (shouldRunForScope(detail?.scope)) {
        runSafe();
      }
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_PING_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as DataUpdateDetail;
        if (shouldRunForScope(parsed?.scope)) {
          runSafe();
        }
      } catch {
        runSafe();
      }
    };

    const onFocus = () => {
      if (refreshOnFocus && document.visibilityState === 'visible') {
        runSafe();
      }
    };

    const onVisibility = () => {
      if (refreshOnFocus && document.visibilityState === 'visible') {
        runSafe();
      }
    };

    window.addEventListener(DATA_UPDATED_EVENT, onCustomUpdate);
    window.addEventListener('storage', onStorage);
    if (refreshOnFocus) {
      window.addEventListener('focus', onFocus);
      document.addEventListener('visibilitychange', onVisibility);
    }

    let timer: ReturnType<typeof setInterval> | null = null;
    if (intervalMs > 0) {
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') {
          runSafe();
        }
      }, intervalMs);
    }

    return () => {
      window.removeEventListener(DATA_UPDATED_EVENT, onCustomUpdate);
      window.removeEventListener('storage', onStorage);
      if (refreshOnFocus) {
        window.removeEventListener('focus', onFocus);
        document.removeEventListener('visibilitychange', onVisibility);
      }
      if (timer) clearInterval(timer);
    };
  }, [enabled, intervalMs, refreshOnFocus]);
}

export function formatRelativeTime(value?: string | Date | null): string {
  if (!value) return 'just now';
  const ts = new Date(value).getTime();
  if (!Number.isFinite(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
