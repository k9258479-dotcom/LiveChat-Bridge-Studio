export type PixelEventType =
  | 'Lead'
  | 'CompleteRegistration'
  | 'Contact'
  | 'Subscribe'
  | 'InitiateCheckout'
  | 'Purchase'
  | 'ViewContent';

export type PixelCurrencyType = 'PHP' | 'USD' | 'SGD' | 'MYR';
export type CrawlerActionType = 'hide_welcome_link' | 'neutral_support' | 'log_only';

export type GatewayEntryMode = 'hosted' | 'php';
export type GatewayDeliveryMode = 'ssr' | 'iframe' | 'topnav' | 'skeleton';
export type GatewayOnBlock = 'side_a' | '404';
export type GatewayGeoListMode = 'allow' | 'block';
export type GatewayDeviceFilter = 'all' | 'mobile_only' | 'desktop_only';
export type GatewayPacingState = 'promote' | 'review';

export interface ChatBubble {
  text: string;
  includeLink: boolean;
}

export interface Campaign {
  id: string;
  ownerId: string;
  campaignName: string;
  pixelId: string;
  pixelEvent: PixelEventType;
  pixelValue: string;
  pixelCurrency: PixelCurrencyType;
  pixelDelay: number;
  ctaLabel: string;
  brandColor: string;
  redirectUrl: string;
  welcomeCardText: string;
  agentName: string;
  agentTitle: string;
  brandName: string;
  eyebrow: string;
  headline: string;
  subtext: string;
  allowedGeos: string;
  crawlerAction: CrawlerActionType;
  bubbles: ChatBubble[];
  views: number;
  clicks: number;
  fbclidClicks: number;
  lastClickedAt?: number;
  lastFbclid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Gateway {
  id: string;
  ownerId: string;
  name: string;
  entryMode: GatewayEntryMode;
  customDomain: string;
  deliveryMode: GatewayDeliveryMode;
  sideBUrl: string;
  onBlock: GatewayOnBlock;
  sideAUrl: string;
  autoSafePage: boolean;
  oneClickProtection: boolean;
  enableRules: boolean;
  geoListMode: GatewayGeoListMode;
  countries: string;
  languages: string;
  allowedOs: string;
  deviceFilter: GatewayDeviceFilter;
  guardProxy: boolean;
  guardReferrer: boolean;
  guardMetaBot: boolean;
  guardHeadless: boolean;
  guardEmulator: boolean;
  guardDatacenter: boolean;
  pacingState: GatewayPacingState;
  hits: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VisitLog {
  id?: string;
  campaignId: string;
  campaignOwnerId: string;
  timestamp: unknown;
  timestampMs?: number;
  country: string;
  countryCode: string;
  flag: string;
  deviceType: 'Mobile' | 'Desktop';
  os: string;
  ip: string;
  maskedIp: string;
  networkLabel: string;
  networkType: 'isp' | 'bot' | 'geo_mismatch';
  decision: string;
  decisionType: 'allow' | 'bot';
  reason: string;
}

export interface ClickLog {
  id?: string;
  campaignId: string;
  campaignOwnerId: string;
  ctaLabel: string;
  fbclid: string;
  fbc: string;
  fbp: string;
  timestamp: unknown;
}

export interface MetaAttribution {
  fbclid: string;
  fbc: string;
  fbp: string;
}

export interface UrlSafetyIssue {
  severity: 'high' | 'warn';
  label: string;
  reason: string;
}

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  HEX_COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
  CAMPAIGN_ID_MAX: 128,
  CAMPAIGN_NAME_MAX: 120,
  PIXEL_ID_MAX: 32,
  PIXEL_VALUE_MAX: 20,
  PIXEL_DELAY_MIN: 150,
  PIXEL_DELAY_MAX: 1500,
  CTA_LABEL_MAX: 60,
  REDIRECT_URL_MAX: 500,
  WELCOME_CARD_MAX: 400,
  AGENT_NAME_MAX: 80,
  AGENT_TITLE_MAX: 80,
  BRAND_NAME_MAX: 80,
  EYEBROW_MAX: 100,
  HEADLINE_MAX: 120,
  SUBTEXT_MAX: 500,
  ALLOWED_GEOS_MAX: 120,
  BUBBLES_MAX_COUNT: 10,
  BUBBLE_TEXT_MAX: 500,
  FBCLID_MAX: 200,
  COOKIE_MAX: 240,
  REASON_MAX: 240,
  GATEWAY_CODE_MAX: 128,
  GATEWAY_NAME_MAX: 120,
  CUSTOM_DOMAIN_MAX: 160,
  URL_MAX: 500,
  GEOS_MAX: 120,
  LANGUAGES_MAX: 120,
  ALLOWED_OS_MAX: 80,
} as const;
