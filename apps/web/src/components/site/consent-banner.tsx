'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { t } from '@sc/shared';
import { Button } from '@sc/ui';

const STORAGE_KEY = 'sc-consent-v1';
export const OPEN_CONSENT_EVENT = 'sc:open-consent';
const CHANGE_EVENT = 'sc:consent-change';
const SERVER = 'ssr'; // during server rendering the choice is unknown: show nothing

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function snapshot(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

type Choice = { analytics: boolean; at: string };

function parseChoice(raw: string | null): Choice | null {
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<Choice>) : null;
    return parsed && typeof parsed.analytics === 'boolean' ? (parsed as Choice) : null;
  } catch {
    return null; // storage blocked or corrupted: ask again
  }
}

/** Cloudflare Web Analytics beacon (cookieless). Loaded only after consent; allowed by the CSP through 'strict-dynamic'. */
function loadAnalytics(token: string) {
  if (document.getElementById('cf-beacon')) return;
  const s = document.createElement('script');
  s.id = 'cf-beacon';
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.dataset.cfBeacon = JSON.stringify({ token });
  document.body.appendChild(s);
}

/**
 * Consent banner of the public site: accept, decline and customize carry the same weight.
 * Necessary cookies (session) need no consent; only the audience measurement waits for it.
 */
export function ConsentBanner({ analyticsToken }: { analyticsToken?: string }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => SERVER);
  const choice = raw === SERVER ? null : parseChoice(raw);
  const [reopened, setReopened] = useState(false);
  const [dismissed, setDismissed] = useState(false); // storage blocked: hide for this visit anyway
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const open = reopened || (raw !== SERVER && !choice && !dismissed);

  useEffect(() => {
    if (choice?.analytics && analyticsToken) loadAnalytics(analyticsToken);
  }, [choice?.analytics, analyticsToken]);

  useEffect(() => {
    const reopen = () => {
      setAnalytics(parseChoice(snapshot())?.analytics ?? false);
      setCustom(true);
      setReopened(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  function save(value: boolean) {
    const previous = choice?.analytics;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ analytics: value, at: new Date().toISOString() }));
    } catch {
      // storage blocked: the choice applies to this visit only
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setReopened(false);
    setDismissed(true);
    setCustom(false);
    if (value && analyticsToken) loadAnalytics(analyticsToken);
    else if (previous && !value) window.location.reload(); // unload an already running beacon
  }

  if (!open) return null;
  return (
    <section
      aria-labelledby="consent-title"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl animate-pop flex-col gap-4 rounded-xl border border-glass-line bg-surface p-5 shadow-level3 sm:inset-x-6 sm:bottom-6 sm:p-6"
    >
      <h2 id="consent-title" className="font-heading text-h3 font-bold text-navy-900">
        {t('consent.bannerTitle')}
      </h2>
      <p className="text-app text-ink">
        {t('consent.text')}{' '}
        <Link href="/confidentialite" className="font-semibold text-navy-900 underline underline-offset-2">
          {t('consent.more')}
        </Link>
      </p>
      {custom && (
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line p-4">
          <legend className="sr-only">{t('consent.customize')}</legend>
          <label className="flex min-h-11 items-center gap-3 text-app text-muted-strong">
            <input type="checkbox" checked disabled className="size-5 accent-navy-900" />
            {t('consent.necessary')}
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-app text-ink">
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="size-5 accent-navy-900"
            />
            {t('consent.analytics')}
          </label>
        </fieldset>
      )}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Button variant="ghost" onClick={() => save(false)}>
          {t('consent.refuse')}
        </Button>
        {custom ? (
          <Button variant="ghost" onClick={() => save(analytics)}>
            {t('consent.save')}
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => setCustom(true)}>
            {t('consent.customize')}
          </Button>
        )}
        <Button variant="ghost" onClick={() => save(true)}>
          {t('consent.accept')}
        </Button>
      </div>
    </section>
  );
}

/** Footer link that reopens the banner. */
export function ConsentSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className="inline-flex min-h-11 items-center hover:text-navy-900"
    >
      {t('site.footer.cookies')}
    </button>
  );
}
