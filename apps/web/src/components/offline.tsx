'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { t } from '@sc/shared';

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

/** Registers the service worker and shows a banner while offline (cached pages may be out of date). */
export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => console.error('[pwa] service worker registration failed'));
    }
  }, []);
  if (online) return null;
  return (
    <p role="status" className="rounded-xl border border-line bg-orange-100 p-3 text-app font-semibold text-navy-900">
      {t('offline.banner')}
    </p>
  );
}

/** Sign-out lands on the login page: drop the offline copies so the next person on this device sees nothing. */
export function ClearOfflineCache() {
  useEffect(() => {
    if ('caches' in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
  }, []);
  return null;
}
