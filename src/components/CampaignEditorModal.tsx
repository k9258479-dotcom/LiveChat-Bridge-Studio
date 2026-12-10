import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Headset,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  Shuffle,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  Campaign,
  ChatBubble,
  CrawlerActionType,
  FIELD_LIMITS,
  PixelCurrencyType,
  PixelEventType,
} from '../types';
import { scanDestinationUrlSafety, scanTextForMetaPolicyRisks } from '../lib/policyGuard';
import {
  buildDestinationUrlWithParams,
  captureAndSyncMetaAttribution,
  SAMPLE_FBCLID,
  setCookieValue,
} from '../lib/attribution';

export interface CampaignDraftPayload {
  id: string;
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
}

interface CampaignEditorModalProps {
  isOpen: boolean;
  editingCampaign: Campaign | null;
  existingIds: string[];
  onClose: () => void;
  onSave: (payload: CampaignDraftPayload, isEdit: boolean) => Promise<void>;
  onToast: (message: string) => void;
}

const CTA_PRESETS = ['Get App', 'Start the chat', 'Install', 'Sign Up', 'Contact Support'];

function generate8DigitId(): string {
  return Math.floor(10000000 + Math.random() * 90000000).toString();
}

export const CampaignEditorModal: React.FC<CampaignEditorModalProps> = ({
  isOpen,
  editingCampaign,
  existingIds,
  onClose,
  onSave,
  onToast,
}) => {
  const [slug, setSlug] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [pixelId, setPixelId] = useState('');
  const [pixelEvent, setPixelEvent] = useState<PixelEventType>('Lead');
  const [pixelValue, setPixelValue] = useState('');
  const [pixelCurrency, setPixelCurrency] = useState<PixelCurrencyType>('PHP');
  const [pixelDelay, setPixelDelay] = useState(350);
  const [ctaLabel, setCtaLabel] = useState('Get App');
  const [brandColor, setBrandColor] = useState('#1D5CE6');
  const [redirectUrl, setRedirectUrl] = useState('https://example.com/onboarding');
  const [welcomeCardText, setWelcomeCardText] = useState('');
  const [agentName, setAgentName] = useState('Customer Support');
  const [agentTitle, setAgentTitle] = useState('Product Expert');
  const [brandName, setBrandName] = useState('Customer Support');
  const [eyebrow, setEyebrow] = useState('CHAT WITH OUR SUPPORT TEAM');
  const [headline, setHeadline] = useState('Hello!');
  const [subtext, setSubtext] = useState('');
  const [allowedGeos, setAllowedGeos] = useState('PH');
  const [crawlerAction, setCrawlerAction] = useState<CrawlerActionType>('hide_welcome_link');
  const [bubbles, setBubbles] = useState<ChatBubble[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [simTick, setSimTick] = useState(0);

  const isEdit = Boolean(editingCampaign);

  useEffect(() => {
    if (!isOpen) return;

    if (editingCampaign) {
      setSlug(editingCampaign.id);
      setCampaignName(editingCampaign.campaignName || '');
      setPixelId(editingCampaign.pixelId || '');
      setPixelEvent(editingCampaign.pixelEvent || 'Lead');
      setPixelValue(editingCampaign.pixelValue || '');
      setPixelCurrency(editingCampaign.pixelCurrency || 'PHP');
      setPixelDelay(editingCampaign.pixelDelay || 350);
      setCtaLabel(editingCampaign.ctaLabel || 'Get App');
      setBrandColor(editingCampaign.brandColor || '#1D5CE6');
      setRedirectUrl(editingCampaign.redirectUrl || '');
      setWelcomeCardText(editingCampaign.welcomeCardText || '');
      setAgentName(editingCampaign.agentName || 'Customer Support');
      setAgentTitle(editingCampaign.agentTitle || 'Product Expert');
      setBrandName(editingCampaign.brandName || 'Customer Support');
      setEyebrow(editingCampaign.eyebrow || 'CHAT WITH OUR SUPPORT TEAM');
      setHeadline(editingCampaign.headline || 'Hello!');
      setSubtext(editingCampaign.subtext || '');
      setAllowedGeos(editingCampaign.allowedGeos ?? 'PH');
      setCrawlerAction(editingCampaign.crawlerAction || 'hide_welcome_link');
      setBubbles(
        Array.isArray(editingCampaign.bubbles) && editingCampaign.bubbles.length > 0
          ? editingCampaign.bubbles.map((b) => ({ ...b }))
          : [{ text: 'Hello. How may I help you?', includeLink: false }]
      );
    } else {
      const freshSlug = generate8DigitId();
      setSlug(freshSlug);
      setCampaignName(`Customer Support Desk #${freshSlug.slice(-4)}`);
      setPixelId('');
      setPixelEvent('Lead');
      setPixelValue('');
      setPixelCurrency('PHP');
      setPixelDelay(350);
      setCtaLabel('Get App');
      setBrandColor('#1D5CE6');
      setRedirectUrl('https://example.com/onboarding');
      setAllowedGeos('PH');
      setCrawlerAction('hide_welcome_link');
      applySafeCopy(false);
    }
  }, [isOpen, editingCampaign]);

  const applySafeCopy = (notify = true) => {
    setBrandName('Customer Support');
    setEyebrow('CHAT WITH OUR SUPPORT TEAM');
    setHeadline('Hello!');
    setSubtext(
      'Get instant, personalized support with our live chat desk. Tap the button in the chat window to connect with our team or access the official app.'
    );
    setAgentName('Customer Support');
    setAgentTitle('Product Expert');
    setWelcomeCardText('Welcome! Tap the button below to continue with our support team.');
    setBubbles([
      { text: 'Hello. How may I help you?', includeLink: false },
      { text: "It's nice to meet you! Tap the button below to continue.", includeLink: false },
    ]);
    if (notify) onToast('Applied 100% Meta-Compliant Support Copy.');
  };

  const shareableUrl = useMemo(() => {
    const cleanSlug = (slug || '13515134').trim();
    return `${window.location.origin}${window.location.pathname}?c=${encodeURIComponent(cleanSlug)}`;
  }, [slug]);

  const { textRisks, urlIssues, totalRisks, hasHighUrlRisk } = useMemo(() => {
    const fullCopy = [
      headline,
      subtext,
      welcomeCardText,
      ctaLabel,
      ...bubbles.map((b) => b.text),
    ].join(' ');
    const foundTextRisks = scanTextForMetaPolicyRisks(fullCopy);
    const foundUrlIssues = scanDestinationUrlSafety(redirectUrl);
    return {
      textRisks: foundTextRisks,
      urlIssues: foundUrlIssues,
      totalRisks: foundTextRisks.length + foundUrlIssues.length,
      hasHighUrlRisk: foundUrlIssues.some((i) => i.severity === 'high'),
    };
  }, [headline, subtext, welcomeCardText, ctaLabel, bubbles, redirectUrl]);

  const attributionPreview = useMemo(() => {
    const current = captureAndSyncMetaAttribution();
    const activeFbclid = current.fbclid || SAMPLE_FBCLID;
    const simFbc = `fb.1.${Date.now()}.${activeFbclid}`;
    const finalSimRedirect = buildDestinationUrlWithParams(
      redirectUrl || 'https://example.com/onboarding',
      {
        fbclid: activeFbclid,
        fbc: simFbc,
      }
    );
    return { activeFbclid, simFbc, finalSimRedirect };
  }, [redirectUrl, simTick, isOpen]);

  if (!isOpen) return null;

  const handleSimulateClick = () => {
    const activeFbclid = attributionPreview.activeFbclid;
    const simFbc = `fb.1.${Date.now()}.${activeFbclid}`;
    setCookieValue('_fbc', simFbc, 90);
    setSimTick((t) => t + 1);
    onToast(`Button "${ctaLabel || 'Get App'}" captured fbclid & simulated Meta "${pixelEvent}".`);
  };

  const handleSave = async () => {
    const cleanSlug = slug.trim();
    if (!cleanSlug || !FIELD_LIMITS.ID_PATTERN.test(cleanSlug)) {
      onToast('Link ID may only contain letters, numbers, hyphens, and underscores.');
      return;
    }
    if (!isEdit && existingIds.includes(cleanSlug)) {
      onToast(`Link ID "${cleanSlug}" already exists. Choose a different ID.`);
      return;
    }

    const safeColor = FIELD_LIMITS.HEX_COLOR_PATTERN.test(brandColor) ? brandColor : '#1D5CE6';
    const clampedDelay = Math.min(
      FIELD_LIMITS.PIXEL_DELAY_MAX,
      Math.max(FIELD_LIMITS.PIXEL_DELAY_MIN, Number(pixelDelay) || 350)
    );

    const payload: CampaignDraftPayload = {
      id: cleanSlug.slice(0, FIELD_LIMITS.CAMPAIGN_ID_MAX),
      campaignName: (campaignName.trim() || `Support Desk ${cleanSlug}`).slice(
        0,
        FIELD_LIMITS.CAMPAIGN_NAME_MAX
      ),
      pixelId: pixelId.trim().slice(0, FIELD_LIMITS.PIXEL_ID_MAX),
      pixelEvent,
      pixelValue: pixelValue.trim().slice(0, FIELD_LIMITS.PIXEL_VALUE_MAX),
      pixelCurrency,
      pixelDelay: clampedDelay,
      ctaLabel: (ctaLabel.trim() || 'Get App').slice(0, FIELD_LIMITS.CTA_LABEL_MAX),
      brandColor: safeColor,
      redirectUrl: (redirectUrl.trim() || 'https://example.com/onboarding').slice(
        0,
        FIELD_LIMITS.REDIRECT_URL_MAX
      ),
      welcomeCardText: welcomeCardText.slice(0, FIELD_LIMITS.WELCOME_CARD_MAX),
      agentName: (agentName.trim() || 'Customer Support').slice(0, FIELD_LIMITS.AGENT_NAME_MAX),
      agentTitle: agentTitle.trim().slice(0, FIELD_LIMITS.AGENT_TITLE_MAX),
      brandName: (brandName.trim() || 'Customer Support').slice(0, FIELD_LIMITS.BRAND_NAME_MAX),
      eyebrow: eyebrow.trim().slice(0, FIELD_LIMITS.EYEBROW_MAX),
      headline: (headline.trim() || 'Hello!').slice(0, FIELD_LIMITS.HEADLINE_MAX),
      subtext: subtext.trim().slice(0, FIELD_LIMITS.SUBTEXT_MAX),
      allowedGeos: allowedGeos.trim().toUpperCase().slice(0, FIELD_LIMITS.ALLOWED_GEOS_MAX),
      crawlerAction,
      bubbles: bubbles.slice(0, FIELD_LIMITS.BUBBLES_MAX_COUNT).map((b) => ({
        text: (b.text || '').slice(0, FIELD_LIMITS.BUBBLE_TEXT_MAX),
        includeLink: Boolean(b.includeLink),
      })),
    };

    setIsSaving(true);
    try {
      await onSave(payload, isEdit);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-modal-title"
    >
      <div className="bg-white w-full max-w-6xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[94vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <h2 id="editor-modal-title" className="font-display font-bold text-slate-900 text-lg">
              {isEdit ? 'Edit Support Link' : 'Create Meta-Safe Support Link'}
            </h2>
            <span className="text-xs text-slate-500">
              · {isEdit ? `ID: ${slug}` : 'New Link'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: 7-col Form + 5-col Live Preview & Policy Scanner */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Form */}
          <div className="lg:col-span-7 p-6 space-y-6 border-b lg:border-b-0 lg:border-r border-slate-200">
            {/* 1. Identity & Generated URL */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-700">
                  1. Link Identity &amp; Generated URL
                </h3>
                <button
                  type="button"
                  onClick={() => applySafeCopy(true)}
                  className="text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-Fill Meta-Safe Support Copy</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Campaign Label (Internal)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.CAMPAIGN_NAME_MAX}
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g. App Support Desk PH"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Link ID / Custom Slug
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      disabled={isEdit}
                      maxLength={FIELD_LIMITS.CAMPAIGN_ID_MAX}
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                      placeholder="20036233"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6] font-mono disabled:bg-slate-100 disabled:text-slate-500"
                    />
                    {!isEdit && (
                      <button
                        type="button"
                        onClick={() => setSlug(generate8DigitId())}
                        title="Generate Random 8-Digit ID"
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        <Shuffle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500 shrink-0">Shareable URL:</span>
                <code className="text-[#1D5CE6] font-mono font-semibold truncate">
                  {shareableUrl}
                </code>
              </div>
            </div>

            {/* 2. CTA Button, Redirect URL & Meta Pixel */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  2. CTA Button, Link &amp; Meta Pixel (fbclid)
                </h3>
                <span className="text-xs font-medium text-slate-500">Button Conversion</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Button Text (Select Preset or Type Custom)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {CTA_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCtaLabel(preset)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        ctaLabel === preset
                          ? 'bg-[#1D5CE6] text-white border-[#1D5CE6]'
                          : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.CTA_LABEL_MAX}
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Get App"
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6] font-medium"
                    />
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
                    <input
                      type="color"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      aria-label="Brand color"
                      className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="text-xs font-mono text-slate-600 uppercase">
                      {brandColor}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Button Destination Link (Redirect URL)
                  </label>
                  <span
                    className={`text-xs font-semibold ${
                      urlIssues.length === 0
                        ? 'text-emerald-700'
                        : hasHighUrlRisk
                        ? 'text-rose-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {urlIssues.length === 0
                      ? 'URL Safe'
                      : `${urlIssues.length} URL ${hasHighUrlRisk ? 'Risk' : 'Tip'}`}
                  </span>
                </div>
                <input
                  type="url"
                  maxLength={FIELD_LIMITS.REDIRECT_URL_MAX}
                  value={redirectUrl}
                  onChange={(e) => setRedirectUrl(e.target.value)}
                  placeholder="https://your-clean-onboarding-page.com"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6] font-mono"
                />
                {urlIssues.length > 0 && (
                  <div
                    className={`mt-2 p-2.5 rounded-xl border text-xs space-y-1 ${
                      hasHighUrlRisk
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    {urlIssues.map((issue, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span className="font-bold shrink-0">{issue.label}:</span>
                        <span>{issue.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-slate-500 mt-1">
                  Meta Ads crawlers follow destination links—use a clean HTTPS custom domain and avoid direct .apk downloads or shorteners.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Meta Pixel ID (Dataset ID)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.PIXEL_ID_MAX}
                    value={pixelId}
                    onChange={(e) => setPixelId(e.target.value)}
                    placeholder="e.g. 123456789012345"
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Button Conversion Event
                  </label>
                  <select
                    value={pixelEvent}
                    onChange={(e) => setPixelEvent(e.target.value as PixelEventType)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                  >
                    <option value="Lead">Lead (Recommended)</option>
                    <option value="CompleteRegistration">CompleteRegistration</option>
                    <option value="Contact">Contact</option>
                    <option value="Subscribe">Subscribe</option>
                    <option value="InitiateCheckout">InitiateCheckout</option>
                    <option value="Purchase">Purchase</option>
                    <option value="ViewContent">ViewContent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Event Value
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    maxLength={FIELD_LIMITS.PIXEL_VALUE_MAX}
                    value={pixelValue}
                    onChange={(e) => setPixelValue(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Currency
                  </label>
                  <select
                    value={pixelCurrency}
                    onChange={(e) => setPixelCurrency(e.target.value as PixelCurrencyType)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-xl"
                  >
                    <option value="PHP">PHP (₱)</option>
                    <option value="USD">USD ($)</option>
                    <option value="SGD">SGD (S$)</option>
                    <option value="MYR">MYR (RM)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Beacon Delay (ms)
                  </label>
                  <input
                    type="number"
                    min={FIELD_LIMITS.PIXEL_DELAY_MIN}
                    max={FIELD_LIMITS.PIXEL_DELAY_MAX}
                    step={50}
                    value={pixelDelay}
                    onChange={(e) => setPixelDelay(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl font-mono"
                  />
                </div>
              </div>
            </div>

            {/* 3. Auto-Reply Messages */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-700">
                  3. Auto-Reply Customer Service Messages
                </h3>
                {bubbles.length < FIELD_LIMITS.BUBBLES_MAX_COUNT && (
                  <button
                    type="button"
                    onClick={() =>
                      setBubbles((prev) => [
                        ...prev,
                        {
                          text: 'Our specialist is ready to assist you. Tap the button below to continue.',
                          includeLink: false,
                        },
                      ])
                    }
                    className="text-xs font-semibold text-[#1D5CE6] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Message Bubble</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Agent Name
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.AGENT_NAME_MAX}
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Agent Role
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.AGENT_TITLE_MAX}
                    value={agentTitle}
                    onChange={(e) => setAgentTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {bubbles.map((b, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600">
                        Auto-Reply Bubble #{idx + 1}
                      </span>
                      {bubbles.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBubbles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-600 hover:text-rose-700 text-xs font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      maxLength={FIELD_LIMITS.BUBBLE_TEXT_MAX}
                      value={b.text}
                      onChange={(e) =>
                        setBubbles((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, text: e.target.value } : item
                          )
                        )
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                    />
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={b.includeLink}
                        onChange={(e) =>
                          setBubbles((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, includeLink: e.target.checked } : item
                            )
                          )
                        }
                        className="accent-[#1D5CE6] rounded"
                      />
                      <span>Append clickable Redirect URL inside this bubble</span>
                    </label>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bottom Welcome Card Text (Above CTA Button)
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.WELCOME_CARD_MAX}
                  value={welcomeCardText}
                  onChange={(e) => setWelcomeCardText(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                />
              </div>
            </div>

            {/* 4. Left Side Page Headlines */}
            <details className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <summary className="text-xs font-bold text-slate-700 cursor-pointer">
                4. Left Landing Page Text (Optional)
              </summary>
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Top Brand Label
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.BRAND_NAME_MAX}
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Eyebrow Subtitle
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.EYEBROW_MAX}
                      value={eyebrow}
                      onChange={(e) => setEyebrow(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Main Headline
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.HEADLINE_MAX}
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Description Paragraph
                  </label>
                  <textarea
                    rows={2}
                    maxLength={FIELD_LIMITS.SUBTEXT_MAX}
                    value={subtext}
                    onChange={(e) => setSubtext(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </details>

            {/* 5. Geo-Filter, Crawler Shield & Welcome Link Visibility */}
            <details open className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <summary className="text-xs font-bold text-slate-700 cursor-pointer">
                5. Geo-Filter, Crawler Shield &amp; Welcome Link Visibility
              </summary>
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Target Allowed Country Codes (CSV)
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.ALLOWED_GEOS_MAX}
                      value={allowedGeos}
                      onChange={(e) => setAllowedGeos(e.target.value.toUpperCase())}
                      placeholder="e.g. PH (Blank for all)"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      When Meta Crawler / Non-Target Visits
                    </label>
                    <select
                      value={crawlerAction}
                      onChange={(e) =>
                        setCrawlerAction(e.target.value as CrawlerActionType)
                      }
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl"
                    >
                      <option value="hide_welcome_link">
                        Hide Welcome Card Link &amp; CTA (Recommended)
                      </option>
                      <option value="neutral_support">
                        Serve Clean Customer Support Desk
                      </option>
                      <option value="log_only">Show Full Card &amp; Log Telemetry Only</option>
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  When <strong>Hide Welcome Card Link &amp; CTA</strong> is active, review crawlers and non-target visitors see only a neutral support inquiry prompt with no destination link or CTA button, while all visits record GeoIP, ISP/datacenter, and decision logs.
                </p>
              </div>
            </details>
          </div>

          {/* Right Preview + Policy Scanner + fbclid Tester */}
          <div className="lg:col-span-5 chat-gradient-bg p-5 flex flex-col items-center justify-between gap-4">
            {/* Real-Time Meta Ads Policy Safety Scanner */}
            <div
              className={`w-full max-w-[360px] bg-white rounded-2xl p-4 border space-y-2 ${
                totalRisks === 0 ? 'border-emerald-200' : 'border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold flex items-center gap-1.5 ${
                    totalRisks === 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {totalRisks === 0 ? (
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {totalRisks === 0
                      ? 'Copy & Destination URL: Safe'
                      : `Policy & Link Check: ${totalRisks} Alert(s)`}
                  </span>
                </span>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    totalRisks === 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {totalRisks} flagged
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {totalRisks === 0
                  ? 'Clean customer support phrasing and safe HTTPS destination URL detected.'
                  : 'Review the flagged terms or destination URL alerts below before publishing.'}
              </p>
              {totalRisks > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 text-xs font-mono">
                  {textRisks.map((w) => (
                    <span
                      key={w}
                      className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200"
                    >
                      Text: {w}
                    </span>
                  ))}
                  {urlIssues.map((u, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200"
                    >
                      URL: {u.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Mini Chat Card Preview */}
            <div className="w-full max-w-[340px] bg-[#F7F8FA] rounded-[24px] shadow-lg border border-white/80 overflow-hidden">
              <div className="p-3.5 text-center border-b border-slate-200/70 bg-white/70">
                <div className="inline-flex items-center gap-2.5 bg-white px-3.5 py-2 rounded-2xl border border-slate-200/80">
                  <div
                    className="w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold"
                    style={{ backgroundColor: brandColor }}
                  >
                    <Headset className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="text-xs font-bold text-slate-900">
                      {agentName || 'Customer Support'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {agentTitle || 'Product Expert'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3.5 space-y-2.5 max-h-[210px] overflow-y-auto">
                {bubbles.map((b, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <div
                      className="w-6 h-6 rounded-full text-white flex items-center justify-center shrink-0 mt-1"
                      style={{ backgroundColor: brandColor }}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </div>
                    <div className="bg-white rounded-2xl rounded-tl-sm px-3 py-2 text-xs text-slate-800 border border-slate-200/70 leading-relaxed max-w-[85%]">
                      <div className="whitespace-pre-line">{b.text}</div>
                      {b.includeLink && redirectUrl && redirectUrl !== '#' && (
                        <div className="mt-1 underline break-all text-[#1D5CE6]">
                          {redirectUrl}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3.5 pt-1">
                <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80">
                  <div className="flex items-start gap-2 mb-3">
                    <div
                      className="w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: brandColor }}
                    >
                      <User className="w-3 h-3" />
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium">
                      {welcomeCardText ||
                        'Welcome! Tap the button below to continue with our support team.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSimulateClick}
                    className="w-full py-2.5 px-4 rounded-xl hover:opacity-95 active:scale-[0.98] text-white font-semibold text-xs text-center cursor-pointer transition-all"
                    style={{ backgroundColor: brandColor }}
                  >
                    {ctaLabel || 'Get App'}
                  </button>
                </div>
              </div>
            </div>

            {/* Live fbclid & Meta Pixel Button Payload Inspector */}
            <div className="w-full max-w-[360px] bg-slate-900 text-slate-100 rounded-2xl p-3.5 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald-400">
                  Button fbclid Attribution Tester
                </span>
                <button
                  type="button"
                  onClick={handleSimulateClick}
                  className="px-2.5 py-1 rounded-md bg-[#1D5CE6] hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Test Click
                </button>
              </div>
              <div className="bg-slate-950 rounded-xl p-2.5 font-mono text-[11px] text-blue-300 overflow-x-auto space-y-1">
                <div>
                  <span className="text-slate-400">fbclid: </span>
                  <span className="text-amber-300 break-all">
                    {attributionPreview.activeFbclid}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">_fbc: </span>
                  <span className="text-emerald-300 break-all">
                    {attributionPreview.simFbc}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Redirect: </span>
                  <span className="text-sky-300 break-all">
                    {attributionPreview.finalSimRedirect}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : 'Save & Copy Generated Link'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
