import { Campaign, MetaAttribution } from '../types';

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & {
      callMethod?: (...args: unknown[]) => void;
      queue?: unknown[];
      push?: (...args: unknown[]) => void;
      loaded?: boolean;
      version?: string;
    };
    _fbq?: unknown;
  }
}

export const SAMPLE_FBCLID = 'IwAR3x9K8mN2pQ7vL4wZ1cR5tY8uI0oP3aS6dF9gH2jK';

export function getCookieValue(name: string): string {
  const escaped = name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

export function setCookieValue(name: string, value: string, days = 90): void {
  try {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie restriction in sandboxed iframes
  }
}

export function captureAndSyncMetaAttribution(): MetaAttribution {
  const params = new URLSearchParams(window.location.search);
  const incomingFbclid = (params.get('fbclid') || '').trim();
  let fbc = getCookieValue('_fbc');
  let fbp = getCookieValue('_fbp');

  if (!fbp) {
    fbp = `fb.1.${Date.now()}.${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    setCookieValue('_fbp', fbp, 90);
  }

  if (incomingFbclid) {
    fbc = `fb.1.${Date.now()}.${incomingFbclid}`;
    setCookieValue('_fbc', fbc, 90);
    return { fbclid: incomingFbclid, fbc, fbp };
  }

  const extractedFromCookie =
    fbc && fbc.split('.').length >= 4 ? fbc.split('.').slice(3).join('.') : '';

  return {
    fbclid: extractedFromCookie,
    fbc: fbc || '',
    fbp,
  };
}

export function buildDestinationUrlWithParams(
  baseUrl: string,
  attrOverride?: Partial<MetaAttribution> | null
): string {
  if (!baseUrl || baseUrl === '#') return '#';
  const attr = attrOverride ? { ...captureAndSyncMetaAttribution(), ...attrOverride } : captureAndSyncMetaAttribution();

  try {
    const dest = new URL(baseUrl);
    const incoming = new URLSearchParams(window.location.search);

    if (attr.fbclid && !dest.searchParams.has('fbclid')) {
      dest.searchParams.set('fbclid', attr.fbclid);
    }
    if (attr.fbc && !dest.searchParams.has('fbc')) {
      dest.searchParams.set('fbc', attr.fbc);
    }

    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((param) => {
      const val = incoming.get(param);
      if (val && !dest.searchParams.has(param)) {
        dest.searchParams.set(param, val);
      }
    });

    return dest.toString();
  } catch {
    return baseUrl;
  }
}

export function injectAndFireMetaPixel(
  pixelId: string,
  initialEvent = 'PageView',
  attr?: MetaAttribution | null
): void {
  const cleanId = (pixelId || '').trim();
  if (!cleanId || !/^\d{10,20}$/.test(cleanId)) return;

  const attribution = attr || captureAndSyncMetaAttribution();

  try {
    if (!window.fbq) {
      const n: NonNullable<Window['fbq']> = function (...args: unknown[]) {
        if (n.callMethod) {
          n.callMethod(...args);
        } else {
          n.queue?.push(args);
        }
      };
      if (!window._fbq) window._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      window.fbq = n;

      const scriptEl = document.createElement('script');
      scriptEl.async = true;
      scriptEl.src = 'https://connect.facebook.net/en_US/fbevents.js';
      const firstScript = document.getElementsByTagName('script')[0];
      if (firstScript && firstScript.parentNode) {
        firstScript.parentNode.insertBefore(scriptEl, firstScript);
      } else {
        document.head.appendChild(scriptEl);
      }
    }

    const initData: Record<string, string> = {};
    if (attribution.fbc) initData.fbc = attribution.fbc;
    if (attribution.fbp) initData.fbp = attribution.fbp;

    window.fbq('init', cleanId, initData);
    if (initialEvent) {
      const pvParams: Record<string, string> = {};
      if (attribution.fbclid) pvParams.fbclid = attribution.fbclid;
      if (attribution.fbc) pvParams.fbc = attribution.fbc;
      window.fbq('track', initialEvent, pvParams);
    }
  } catch (err) {
    console.error('Meta Pixel error:', err);
  }
}

export function fireMetaConversionEvent(campaign: Campaign, attr: MetaAttribution): void {
  if (!campaign.pixelId || typeof window.fbq !== 'function') return;

  const ev = campaign.pixelEvent || 'Lead';
  const eventPayload: Record<string, string | number> = {
    content_name: campaign.ctaLabel || 'Get App',
    campaign_id: campaign.id,
  };

  if (attr.fbclid) eventPayload.fbclid = attr.fbclid;
  if (attr.fbc) eventPayload.fbc = attr.fbc;
  if (attr.fbp) eventPayload.fbp = attr.fbp;
  if (campaign.pixelValue && Number(campaign.pixelValue) > 0) {
    eventPayload.value = Number(campaign.pixelValue);
    eventPayload.currency = campaign.pixelCurrency || 'PHP';
  }

  window.fbq('track', ev, eventPayload, {
    eventID: `cta_${campaign.id}_${Date.now()}`,
  });
}
