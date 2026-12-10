import { UrlSafetyIssue } from '../types';

export const META_RESTRICTED_KEYWORDS = [
  'casino',
  'slot',
  'slots',
  'roulette',
  'spin',
  'free spin',
  'jackpot',
  'bet',
  'betting',
  'gamble',
  'gambling',
  'deposit',
  'cashout',
  'cash out',
  'new player',
  'player',
  'free 399',
  'free bonus',
  'claim bonus',
  'win money',
  'real money',
  'poker',
  'baccarat',
  'sabong',
  'scatter',
  'gcash free',
];

export const RISKY_URL_DOMAINS_AND_SHORTENERS = [
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'cutt.ly',
  'rb.gy',
  'is.gd',
  'shorturl.at',
  'vercel.app',
  'netlify.app',
  'herokuapp.com',
  'pages.dev',
  'blogspot.com',
  '000webhostapp.com',
];

export function scanTextForMetaPolicyRisks(textBlock: string): string[] {
  const lower = (textBlock || '').toLowerCase();
  const found: string[] = [];
  META_RESTRICTED_KEYWORDS.forEach((kw) => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) {
      found.push(kw);
    }
  });
  return found;
}

export function scanDestinationUrlSafety(rawUrl: string): UrlSafetyIssue[] {
  const urlStr = (rawUrl || '').trim();
  const issues: UrlSafetyIssue[] = [];

  if (!urlStr || urlStr === '#') {
    return [
      {
        severity: 'warn',
        label: 'Empty URL',
        reason: 'No destination URL is set for the CTA button.',
      },
    ];
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return [
      {
        severity: 'high',
        label: 'Invalid URL Format',
        reason: 'Destination link must be a valid URL starting with https://.',
      },
    ];
  }

  if (parsed.protocol !== 'https:') {
    issues.push({
      severity: 'high',
      label: 'Not HTTPS',
      reason: 'Meta rejects non-HTTPS destination URLs.',
    });
  }

  const hostname = parsed.hostname.toLowerCase();
  const fullLower = urlStr.toLowerCase();

  if (/\.(apk|exe|dmg|ipa|zip|rar)(\?|#|$)/i.test(parsed.pathname)) {
    issues.push({
      severity: 'high',
      label: 'Direct APK/File Download',
      reason: 'Direct .apk/.exe file download links trigger automatic ad rejection.',
    });
  }

  const matchedDomain = RISKY_URL_DOMAINS_AND_SHORTENERS.find(
    (d) => hostname === d || hostname.endsWith('.' + d)
  );
  if (matchedDomain) {
    const isShortener = [
      'bit.ly',
      'tinyurl.com',
      't.co',
      'goo.gl',
      'cutt.ly',
      'rb.gy',
      'is.gd',
      'shorturl.at',
    ].includes(matchedDomain);

    issues.push({
      severity: isShortener ? 'high' : 'warn',
      label: isShortener
        ? `URL Shortener (${matchedDomain})`
        : `Shared Subdomain (${matchedDomain})`,
      reason: isShortener
        ? 'Third-party URL shorteners violate Circumventing Systems policies.'
        : 'Free shared subdomains have a higher review rejection rate than custom domains.',
    });
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    issues.push({
      severity: 'high',
      label: 'Raw IP Address URL',
      reason: 'Use a proper custom domain name instead of a raw IP address.',
    });
  }

  META_RESTRICTED_KEYWORDS.forEach((kw) => {
    const cleanKw = kw.replace(/\s+/g, '');
    const dashedKw = kw.replace(/\s+/g, '-');
    if (fullLower.includes(cleanKw) || fullLower.includes(dashedKw)) {
      issues.push({
        severity: 'high',
        label: `URL Keyword: "${kw}"`,
        reason: `Destination URL contains restricted keyword ("${kw}").`,
      });
    }
  });

  return issues;
}
