import { serverTimestamp } from 'firebase/firestore';
import { Campaign, FIELD_LIMITS, Gateway, VisitLog } from '../types';

export function parseDeviceAndOS(): {
  deviceType: 'Mobile' | 'Desktop';
  os: string;
  ua: string;
} {
  const ua = navigator.userAgent || '';
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const deviceType: 'Mobile' | 'Desktop' = isMobile ? 'Mobile' : 'Desktop';

  let os = 'unknown';
  if (/Windows/i.test(ua)) os = 'windows';
  else if (/Android/i.test(ua)) os = 'android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'ios';
  else if (/Mac OS X/i.test(ua)) os = 'macos';
  else if (/Linux/i.test(ua)) os = 'linux';

  return { deviceType, os, ua };
}

export function maskIpAddress(ip: string): string {
  if (!ip) return '0.0.0.***';
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return parts.slice(0, 3).join(':') + ':***';
  }
  const parts = ip.split('.');
  if (parts.length === 4) {
    return `${parts[0]}.${parts[1]}.***.***`;
  }
  return ip;
}

export function countryCodeToFlag(code: string): string {
  if (!code || code.length !== 2) return '🌐';
  const upper = code.toUpperCase();
  return String.fromCodePoint(...[...upper].map((c) => 127397 + c.charCodeAt(0)));
}

async function fetchGeoSignals(): Promise<{
  ip: string;
  country: string;
  countryCode: string;
  org: string;
}> {
  let ip = '136.158.37.50';
  let country = 'Philippines';
  let countryCode = 'PH';
  let org = 'Standard Residential ISP';

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1800);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const geo = await res.json();
      if (geo.ip) ip = String(geo.ip).slice(0, 64);
      if (geo.country_name) country = String(geo.country_name).slice(0, 80);
      if (geo.country_code) countryCode = String(geo.country_code).slice(0, 10);
      if (geo.org) org = String(geo.org).slice(0, 120);
    }
  } catch {
    // Fallback if offline or blocked
  }

  return { ip, country, countryCode, org };
}

export async function detectVisitorTelemetry(
  campaign: Pick<Campaign, 'id' | 'ownerId' | 'allowedGeos'>
): Promise<VisitLog> {
  const { deviceType, os, ua } = parseDeviceAndOS();
  const { ip, country, countryCode, org } = await fetchGeoSignals();

  const lowerUa = ua.toLowerCase();
  const lowerOrg = (org || '').toLowerCase();
  const isMetaBot =
    /facebookexternalhit|facebot|meta-externalagent|instagram/i.test(lowerUa) ||
    /facebook|meta platforms/i.test(lowerOrg) ||
    Boolean(navigator.webdriver);
  const isGeneralBot = /bot|crawler|spider|headless|lighthouse|python|curl|wget/i.test(lowerUa);
  const isDatacenter =
    isMetaBot ||
    /amazon|aws|google cloud|microsoft|azure|digitalocean|linode|vultr|hetzner|ovh/i.test(lowerOrg);

  const allowedGeosRaw = (campaign.allowedGeos || '').trim().toUpperCase();
  const allowedList = allowedGeosRaw
    ? allowedGeosRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const geoAllowed =
    allowedList.length === 0 || allowedList.includes(countryCode.toUpperCase());

  let networkLabel = 'Standard ISP';
  let networkType: VisitLog['networkType'] = 'isp';
  let decision = 'Target Flow';
  let decisionType: VisitLog['decisionType'] = 'allow';
  let reason = `[Verified Traffic] Passed Geo (${countryCode}) & ISP checks`;

  if (isMetaBot) {
    networkLabel = 'Meta/Facebook Crawler (DC)';
    networkType = 'bot';
    decision = 'Welcome Link Hidden';
    decisionType = 'bot';
    reason = '[Crawler Detected] Meta/Facebook User-Agent or ASN matched — welcome link hidden';
  } else if (isGeneralBot || isDatacenter) {
    networkLabel = isDatacenter
      ? `Cloud / Datacenter (${org.slice(0, 18)})`
      : 'Automated Bot UA';
    networkType = 'bot';
    decision = 'Welcome Link Hidden';
    decisionType = 'bot';
    reason = '[Bot/DC Filter] Non-residential datacenter or bot signature — welcome link hidden';
  } else if (!geoAllowed) {
    networkLabel = `Standard ISP (${countryCode})`;
    networkType = 'geo_mismatch';
    decision = 'Welcome Link Hidden';
    decisionType = 'bot';
    reason = `[Geo Filter] Visitor country (${countryCode}) outside target (${allowedList.join(',')}) — welcome link hidden`;
  } else {
    networkLabel = org ? org.replace(/^AS\d+\s+/i, '').slice(0, 24) : 'Standard ISP';
  }

  return {
    campaignId: campaign.id.slice(0, FIELD_LIMITS.CAMPAIGN_ID_MAX),
    campaignOwnerId: campaign.ownerId.slice(0, FIELD_LIMITS.CAMPAIGN_ID_MAX),
    timestamp: serverTimestamp(),
    country: country.slice(0, 80),
    countryCode: countryCode.slice(0, 10),
    flag: countryCodeToFlag(countryCode).slice(0, 16),
    deviceType,
    os: os.slice(0, 32),
    ip: ip.slice(0, 64),
    maskedIp: maskIpAddress(ip).slice(0, 64),
    networkLabel: networkLabel.slice(0, 80),
    networkType,
    decision: decision.slice(0, 40),
    decisionType,
    reason: reason.slice(0, FIELD_LIMITS.REASON_MAX),
  };
}

export interface GatewayEvaluationResult {
  routeToSideB: boolean;
  visitLog: VisitLog;
}

export async function evaluateGatewayVisit(gw: Gateway): Promise<GatewayEvaluationResult> {
  const { deviceType, os, ua } = parseDeviceAndOS();
  const { ip, country, countryCode, org } = await fetchGeoSignals();

  const lowerUa = ua.toLowerCase();
  const lowerOrg = (org || '').toLowerCase();
  const browserLang = (navigator.language || 'en').toLowerCase();
  const searchParams = new URLSearchParams(window.location.search);
  const referrer = (document.referrer || '').toLowerCase();

  const isMetaBot =
    /facebookexternalhit|facebot|meta-externalagent|googlebot|adsbot-google|instagram/i.test(
      lowerUa
    ) || /facebook|meta platforms|googlebot/i.test(lowerOrg);
  const isHeadless =
    /headless|puppeteer|playwright|phantomjs|lighthouse|bot|crawler|spider|python|curl|wget/i.test(
      lowerUa
    );
  const isEmulator =
    Boolean(navigator.webdriver) ||
    /android sdk built for|emulator|simulator|genymotion/i.test(lowerUa);
  const isDatacenter =
    /amazon|aws|google cloud|microsoft|azure|digitalocean|linode|vultr|hetzner|ovh/i.test(
      lowerOrg
    );
  const isProxyOrVpn = /vpn|proxy|tor exit|mullvad|nordvpn|expressvpn|surfshark/i.test(lowerOrg);
  const hasSocialReferrerOrFbclid =
    Boolean(searchParams.get('fbclid')) ||
    Boolean(searchParams.get('gclid')) ||
    /facebook\.com|instagram\.com|fb\.com|l\.instagram\.com|google\./i.test(referrer);

  let blockedReason = '';
  let networkType: VisitLog['networkType'] = 'isp';
  let networkLabel = org ? org.replace(/^AS\d+\s+/i, '').slice(0, 24) : 'Standard ISP';

  if (gw.pacingState === 'review') {
    blockedReason = '[Pacing: Review Mode] Forced Side A';
  } else if (gw.enableRules !== false) {
    if (gw.guardMetaBot && isMetaBot) {
      networkType = 'bot';
      networkLabel = 'Meta/Ad Review Crawler';
      blockedReason = '[Crawler Guard] Meta/Google review bot routed to Side A';
    } else if (gw.guardHeadless && isHeadless) {
      networkType = 'bot';
      networkLabel = 'Headless / Automated UA';
      blockedReason = '[Headless Guard] Automated browser signature blocked';
    } else if (gw.guardEmulator && isEmulator) {
      networkType = 'bot';
      networkLabel = 'WebDriver / Emulator Flag';
      blockedReason = '[Fingerprint Guard] WebDriver or simulator environment detected';
    } else if (gw.guardDatacenter && isDatacenter) {
      networkType = 'bot';
      networkLabel = `Cloud / Datacenter (${org.slice(0, 18)})`;
      blockedReason = '[IP Network Guard] Cloud/datacenter ASN routed to Side A';
    } else if (gw.guardProxy && isProxyOrVpn) {
      networkType = 'bot';
      networkLabel = `VPN / Proxy (${org.slice(0, 18)})`;
      blockedReason = '[Security Guard] VPN or proxy network detected';
    } else if (gw.guardReferrer && !hasSocialReferrerOrFbclid) {
      networkType = 'bot';
      networkLabel = 'Missing Ad Referrer / fbclid';
      blockedReason = '[Security Guard] Valid social ad referrer or fbclid required';
    } else if (gw.countries) {
      const list = gw.countries
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      const inList = list.includes(countryCode.toUpperCase());
      if (gw.geoListMode === 'block' && inList) {
        networkType = 'geo_mismatch';
        networkLabel = `Standard ISP (${countryCode})`;
        blockedReason = `[Geo Block-list] ${countryCode} blocked`;
      } else if (gw.geoListMode !== 'block' && list.length > 0 && !inList) {
        networkType = 'geo_mismatch';
        networkLabel = `Standard ISP (${countryCode})`;
        blockedReason = `[Geo Allow-list] ${countryCode} not in ${list.join(',')}`;
      }
    }

    if (!blockedReason && gw.languages) {
      const langList = gw.languages
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const matchesLang =
        langList.length === 0 ||
        langList.some((l) => browserLang === l || browserLang.startsWith(`${l}-`));
      if (!matchesLang) {
        networkType = 'geo_mismatch';
        blockedReason = `[Language Filter] Browser language (${browserLang}) outside (${langList.join(',')})`;
      }
    }

    if (!blockedReason && gw.deviceFilter && gw.deviceFilter !== 'all') {
      if (gw.deviceFilter === 'mobile_only' && deviceType !== 'Mobile') {
        blockedReason = '[Device Filter] Mobile only — desktop visitor routed to Side A';
      } else if (gw.deviceFilter === 'desktop_only' && deviceType !== 'Desktop') {
        blockedReason = '[Device Filter] Desktop only — mobile visitor routed to Side A';
      }
    }

    if (!blockedReason && gw.allowedOs) {
      const osList = gw.allowedOs
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (osList.length > 0 && os !== 'unknown' && !osList.includes(os.toLowerCase())) {
        blockedReason = `[OS Filter] OS (${os}) not in allowed list (${osList.join(',')})`;
      }
    }
  }

  const routeToSideB = !blockedReason;

  const visitLog: VisitLog = {
    campaignId: gw.id.slice(0, FIELD_LIMITS.GATEWAY_CODE_MAX),
    campaignOwnerId: gw.ownerId.slice(0, FIELD_LIMITS.CAMPAIGN_ID_MAX),
    timestamp: serverTimestamp(),
    country: country.slice(0, 80),
    countryCode: countryCode.slice(0, 10),
    flag: countryCodeToFlag(countryCode).slice(0, 16),
    deviceType,
    os: os.slice(0, 32),
    ip: ip.slice(0, 64),
    maskedIp: maskIpAddress(ip).slice(0, 64),
    networkLabel: networkLabel.slice(0, 80),
    networkType,
    decision: routeToSideB ? 'Allow to B' : 'Show A',
    decisionType: routeToSideB ? 'allow' : 'bot',
    reason: (routeToSideB
      ? `[Gateway ${gw.id}] Passed rules -> Side B (${gw.deliveryMode})`
      : blockedReason
    ).slice(0, FIELD_LIMITS.REASON_MAX),
  };

  return { routeToSideB, visitLog };
}
