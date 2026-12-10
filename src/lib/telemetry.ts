import { serverTimestamp } from 'firebase/firestore';
import { Campaign, FIELD_LIMITS, VisitLog } from '../types';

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

export async function detectVisitorTelemetry(campaign: Campaign): Promise<VisitLog> {
  const { deviceType, os, ua } = parseDeviceAndOS();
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

  const lowerUa = ua.toLowerCase();
  const lowerOrg = (org || '').toLowerCase();
  const isMetaBot =
    /facebookexternalhit|facebot|meta-externalagent|instagram/i.test(lowerUa) ||
    /facebook|meta platforms/i.test(lowerOrg);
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
    decision = 'Support Desk';
    decisionType = 'bot';
    reason = '[Crawler Detected] Meta/Facebook User-Agent or ASN matched';
  } else if (isGeneralBot || isDatacenter) {
    networkLabel = isDatacenter
      ? `Cloud / Datacenter (${org.slice(0, 18)})`
      : 'Automated Bot UA';
    networkType = 'bot';
    decision = 'Support Desk';
    decisionType = 'bot';
    reason = '[Bot/DC Filter] Non-residential datacenter or bot signature';
  } else if (!geoAllowed) {
    networkLabel = `Standard ISP (${countryCode})`;
    networkType = 'geo_mismatch';
    decision = 'Support Desk';
    decisionType = 'bot';
    reason = `[Geo Filter] Visitor country (${countryCode}) outside target (${allowedList.join(',')})`;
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
