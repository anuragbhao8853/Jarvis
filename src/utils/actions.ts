import type { AppShortcut, ContactRecord } from '../types/assistant';

/** Strips unsafe schemes so only https, http, mailto, tel, sms, or known app links run */
export function sanitizeExternalUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    const allowed = ['https:', 'http:', 'tel:', 'sms:', 'mailto:'];
    if (allowed.includes(parsed.protocol)) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return undefined;
  }
}

export function cleanPhoneDigits(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[^\d]/g, '');
}

export function buildWhatsAppUrl(phone?: string, message?: string): string {
  const digits = cleanPhoneDigits(phone);
  const encodedText = message ? encodeURIComponent(message) : '';
  if (digits && encodedText) {
    return `https://wa.me/${digits}?text=${encodedText}`;
  }
  if (digits) {
    return `https://wa.me/${digits}`;
  }
  if (encodedText) {
    return `https://wa.me/?text=${encodedText}`;
  }
  return 'https://web.whatsapp.com';
}

export function buildWhatsAppDeepLink(phone?: string, message?: string): string {
  const digits = cleanPhoneDigits(phone);
  const params = new URLSearchParams();
  if (digits) params.set('phone', digits);
  if (message) params.set('text', message);
  const qs = params.toString();
  return qs ? `whatsapp://send?${qs}` : 'whatsapp://';
}

export function buildSmsUrl(phone?: string, message?: string): string {
  const digits = phone ? phone.replace(/[^\d+]/g, '') : '';
  if (message) {
    return `sms:${digits}?body=${encodeURIComponent(message)}`;
  }
  return `sms:${digits}`;
}

export function buildCallUrl(phone?: string): string {
  const digits = phone ? phone.replace(/[^\d+]/g, '') : '';
  return `tel:${digits}`;
}

export function buildEmailUrl(email?: string, subject?: string, body?: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const qs = params.toString();
  return `mailto:${email ?? ''}${qs ? `?${qs}` : ''}`;
}

export function buildYouTubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export function buildMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildGoogleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function matchApp(apps: AppShortcut[], appName?: string): AppShortcut | undefined {
  if (!appName) return undefined;
  const target = appName.toLowerCase().trim();

  // 1. Exact name match
  const exact = apps.find((a) => a.name.toLowerCase() === target || a.id.toLowerCase() === target);
  if (exact) return exact;

  // 2. Alias match
  const aliasMatch = apps.find((a) =>
    a.aliases.some((alias) => alias.toLowerCase() === target || target.includes(alias.toLowerCase()))
  );
  if (aliasMatch) return aliasMatch;

  // 3. Partial containment
  return apps.find(
    (a) => a.name.toLowerCase().includes(target) || target.includes(a.name.toLowerCase())
  );
}

export function matchContact(
  contacts: ContactRecord[],
  nameOrAlias?: string
): ContactRecord | undefined {
  if (!nameOrAlias) return undefined;
  const target = nameOrAlias.toLowerCase().trim();

  return (
    contacts.find((c) => c.name.toLowerCase() === target) ||
    contacts.find((c) => c.alias && c.alias.toLowerCase() === target) ||
    contacts.find(
      (c) =>
        c.name.toLowerCase().includes(target) ||
        target.includes(c.name.toLowerCase()) ||
        (c.alias &&
          (c.alias.toLowerCase().includes(target) || target.includes(c.alias.toLowerCase())))
    )
  );
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** Triggers a link via an ephemeral anchor element (never calls window.open / window.alert) */
export function triggerAnchorLaunch(url: string): void {
  if (typeof document === 'undefined' || !url) return;
  const anchor = document.createElement('a');
  anchor.href = url;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  }
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.round((Date.now() - timestamp) / 1000);
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function escapeWakePhrase(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[\\s,.-]+');
  return new RegExp(`(?:^|\\b)(?:${escaped})[\\s,.:;-]*(.*)$`, 'i');
}
