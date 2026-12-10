import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Fingerprint,
  GitBranch,
  Globe,
  Info,
  Languages,
  Monitor,
  Pause,
  Pencil,
  Play,
  Plus,
  Server,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  Gateway,
  GatewayDeliveryMode,
  GatewayDeviceFilter,
  GatewayEntryMode,
  GatewayGeoListMode,
  GatewayOnBlock,
} from '../types';

export interface GatewayDraftPayload {
  id: string;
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
}

interface GatewayStudioProps {
  gateways: Gateway[];
  isLoading: boolean;
  subView: 'list' | 'wizard';
  editingGateway: Gateway | null;
  onSubViewChange: (view: 'list' | 'wizard') => void;
  onOpenWizard: (gw: Gateway | null) => void;
  onSaveGateway: (payload: GatewayDraftPayload, isEdit: boolean) => Promise<void>;
  onTogglePacing: (gw: Gateway) => Promise<void>;
  onDeleteGateway: (code: string) => Promise<void>;
  onViewLogs: (filterValue: string) => void;
  onCopyText: (text: string, msg: string) => void;
  onToast: (msg: string) => void;
}

type RuleSliceId =
  | 'geo'
  | 'lang'
  | 'os'
  | 'device'
  | 'security'
  | 'bots'
  | 'fingerprint'
  | 'network';

const SAVED_A_SIDES_KEY = 'lcbs_saved_a_sides';
const DEFAULT_A_SIDES = ['https://example.com/about'];

const OS_OPTIONS = [
  { id: 'android', label: 'Android' },
  { id: 'ios', label: 'iOS' },
  { id: 'windows', label: 'Windows' },
  { id: 'macos', label: 'macOS' },
] as const;

const SLICE_TABS: { id: RuleSliceId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'geo', label: 'Geo / IP', icon: Globe },
  { id: 'lang', label: 'Language', icon: Languages },
  { id: 'os', label: 'OS', icon: Monitor },
  { id: 'device', label: 'Browser / device', icon: Smartphone },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'bots', label: 'Bots & review', icon: Bot },
  { id: 'fingerprint', label: 'Fingerprint', icon: Fingerprint },
  { id: 'network', label: 'IP network', icon: Cloud },
];

function generateRandomCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function getGatewayShareUrl(code: string, customDomain = ''): string {
  const cleanCode = (code || '7x9k2m').trim();
  if (customDomain.trim()) {
    const cleanHost = customDomain
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    return `https://${cleanHost}/?g=${encodeURIComponent(cleanCode)}`;
  }
  return `${window.location.origin}${window.location.pathname}?g=${encodeURIComponent(cleanCode)}`;
}

export const GatewayStudio: React.FC<GatewayStudioProps> = ({
  gateways,
  isLoading,
  subView,
  editingGateway,
  onSubViewChange,
  onOpenWizard,
  onSaveGateway,
  onTogglePacing,
  onDeleteGateway,
  onViewLogs,
  onCopyText,
  onToast,
}) => {
  const isEdit = Boolean(editingGateway);

  // Wizard state
  const [entryMode, setEntryMode] = useState<GatewayEntryMode>('hosted');
  const [name, setName] = useState('');
  const [domainMode, setDomainMode] = useState<'current' | 'custom'>('current');
  const [customDomain, setCustomDomain] = useState('');
  const [routeCode, setRouteCode] = useState(() => generateRandomCode());
  const [deliveryMode, setDeliveryMode] = useState<GatewayDeliveryMode>('ssr');

  const [sideBUrl, setSideBUrl] = useState('');
  const [onBlock, setOnBlock] = useState<GatewayOnBlock>('side_a');
  const [sideAUrl, setSideAUrl] = useState('https://example.com/about');
  const [autoSafePage, setAutoSafePage] = useState(false);

  const [savedASides, setSavedASides] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_A_SIDES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage error
    }
    return DEFAULT_A_SIDES;
  });

  const [oneClickProtection, setOneClickProtection] = useState(true);
  const [enableRules, setEnableRules] = useState(true);
  const [activeSlice, setActiveSlice] = useState<RuleSliceId>('geo');
  const [geoListMode, setGeoListMode] = useState<GatewayGeoListMode>('allow');
  const [countries, setCountries] = useState('PH');
  const [languages, setLanguages] = useState('');
  const [selectedOs, setSelectedOs] = useState<string[]>([
    'android',
    'ios',
    'windows',
    'macos',
  ]);
  const [deviceFilter, setDeviceFilter] = useState<GatewayDeviceFilter>('all');
  const [guardProxy, setGuardProxy] = useState(true);
  const [guardReferrer, setGuardReferrer] = useState(false);
  const [guardMetaBot, setGuardMetaBot] = useState(true);
  const [guardHeadless, setGuardHeadless] = useState(true);
  const [guardEmulator, setGuardEmulator] = useState(true);
  const [guardDatacenter, setGuardDatacenter] = useState(true);

  const [isSaving, setIsSaving] = useState(false);
  const [pendingDeleteCode, setPendingDeleteCode] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (subView !== 'wizard') return;

    if (editingGateway) {
      setEntryMode(editingGateway.entryMode || 'hosted');
      setName(editingGateway.name || '');
      if (editingGateway.customDomain) {
        setDomainMode('custom');
        setCustomDomain(editingGateway.customDomain);
      } else {
        setDomainMode('current');
        setCustomDomain('');
      }
      setRouteCode(editingGateway.id);
      setDeliveryMode(editingGateway.deliveryMode || 'ssr');
      setSideBUrl(editingGateway.sideBUrl || '');
      setOnBlock(editingGateway.onBlock || 'side_a');
      setSideAUrl(editingGateway.sideAUrl || 'https://example.com/about');
      setAutoSafePage(Boolean(editingGateway.autoSafePage));
      setOneClickProtection(editingGateway.oneClickProtection !== false);
      setEnableRules(editingGateway.enableRules !== false);
      setGeoListMode(editingGateway.geoListMode || 'allow');
      setCountries(editingGateway.countries || '');
      setLanguages(editingGateway.languages || '');
      const osArr = (editingGateway.allowedOs || 'android,ios,windows,macos')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      setSelectedOs(osArr.length > 0 ? osArr : ['android', 'ios', 'windows', 'macos']);
      setDeviceFilter(editingGateway.deviceFilter || 'all');
      setGuardProxy(editingGateway.guardProxy !== false);
      setGuardReferrer(Boolean(editingGateway.guardReferrer));
      setGuardMetaBot(editingGateway.guardMetaBot !== false);
      setGuardHeadless(editingGateway.guardHeadless !== false);
      setGuardEmulator(editingGateway.guardEmulator !== false);
      setGuardDatacenter(editingGateway.guardDatacenter !== false);
    } else {
      setEntryMode('hosted');
      setName('');
      setDomainMode('current');
      setCustomDomain('');
      setRouteCode(generateRandomCode());
      setDeliveryMode('ssr');
      setSideBUrl('');
      setOnBlock('side_a');
      setSideAUrl('https://example.com/about');
      setAutoSafePage(false);
      setOneClickProtection(true);
      setEnableRules(true);
      setActiveSlice('geo');
      setGeoListMode('allow');
      setCountries('PH');
      setLanguages('');
      setSelectedOs(['android', 'ios', 'windows', 'macos']);
      setDeviceFilter('all');
      setGuardProxy(true);
      setGuardReferrer(false);
      setGuardMetaBot(true);
      setGuardHeadless(true);
      setGuardEmulator(true);
      setGuardDatacenter(true);
    }
  }, [subView, editingGateway]);

  const summaryAdLink = useMemo(
    () =>
      getGatewayShareUrl(
        routeCode,
        domainMode === 'custom' ? customDomain : ''
      ),
    [routeCode, domainMode, customDomain]
  );

  const handleToggleOneClick = (nextVal: boolean) => {
    setOneClickProtection(nextVal);
    setGuardProxy(nextVal);
    setGuardMetaBot(nextVal);
    setGuardHeadless(nextVal);
    setGuardEmulator(nextVal);
    setGuardDatacenter(nextVal);
    onToast(nextVal ? 'Recommended protection enabled.' : 'Minimal protection mode.');
  };

  const handleAppendCountry = (code: string) => {
    const existing = countries
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    if (!existing.includes(code)) {
      setCountries([...existing, code].join(', '));
    }
  };

  const handleToggleOs = (osId: string) => {
    setSelectedOs((prev) =>
      prev.includes(osId) ? prev.filter((item) => item !== osId) : [...prev, osId]
    );
  };

  const handleSaveCurrentASide = () => {
    const clean = sideAUrl.trim();
    if (!clean) {
      onToast('Enter an A-side URL first.');
      return;
    }
    const next = savedASides.includes(clean) ? savedASides : [clean, ...savedASides];
    setSavedASides(next);
    try {
      localStorage.setItem(SAVED_A_SIDES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
    onToast('Saved A-side URL for reuse.');
  };

  const handleDownloadPhpStub = () => {
    const cleanCode = (routeCode || '7x9k2m').trim();
    const targetUrl = getGatewayShareUrl(cleanCode);
    const phpContent = `<?php
// Self-Hosted Gateway Mount Stub (Code: ${cleanCode})
if (isset($_GET['_deploy_check'])) {
    header('Content-Type: application/json');
    echo json_encode(['status' => 'ok', 'gateway_code' => '${cleanCode}', 'php_version' => PHP_VERSION]);
    exit;
}
$qs = $_SERVER['QUERY_STRING'] ? '&' . $_SERVER['QUERY_STRING'] : '';
header('Location: ${targetUrl}' . $qs, true, 302);
exit;
`;
    const blob = new Blob([phpContent], { type: 'application/x-php' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.php';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Downloaded self-hosted index.php stub.');
  };

  const handleSubmitWizard = async () => {
    const cleanCode = routeCode.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    const cleanSideB = sideBUrl.trim();

    if (!cleanCode || !FIELD_LIMITS.ID_PATTERN.test(cleanCode)) {
      onToast('Route code may only contain letters, numbers, hyphens, and underscores.');
      return;
    }
    if (!isEdit && gateways.some((g) => g.id === cleanCode)) {
      onToast(`Route code "${cleanCode}" already exists. Choose a different code.`);
      return;
    }
    if (!cleanSideB) {
      onToast('Please enter a Side B target URL.');
      return;
    }

    const activeCustomDomain =
      domainMode === 'custom'
        ? customDomain.trim().slice(0, FIELD_LIMITS.CUSTOM_DOMAIN_MAX)
        : '';

    const payload: GatewayDraftPayload = {
      id: cleanCode.slice(0, FIELD_LIMITS.GATEWAY_CODE_MAX),
      name: (name.trim() || activeCustomDomain || `Gateway-${cleanCode}`).slice(
        0,
        FIELD_LIMITS.GATEWAY_NAME_MAX
      ),
      entryMode,
      customDomain: activeCustomDomain,
      deliveryMode,
      sideBUrl: cleanSideB.slice(0, FIELD_LIMITS.URL_MAX),
      onBlock,
      sideAUrl: (sideAUrl.trim() || 'https://example.com/about').slice(
        0,
        FIELD_LIMITS.URL_MAX
      ),
      autoSafePage,
      oneClickProtection,
      enableRules,
      geoListMode,
      countries: countries.trim().toUpperCase().slice(0, FIELD_LIMITS.GEOS_MAX),
      languages: languages.trim().toLowerCase().slice(0, FIELD_LIMITS.LANGUAGES_MAX),
      allowedOs: selectedOs.join(',').slice(0, FIELD_LIMITS.ALLOWED_OS_MAX),
      deviceFilter,
      guardProxy,
      guardReferrer,
      guardMetaBot,
      guardHeadless,
      guardEmulator,
      guardDatacenter,
    };

    setIsSaving(true);
    try {
      await onSaveGateway(payload, isEdit);
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDeleteCode) return;
    setIsDeleting(true);
    try {
      await onDeleteGateway(pendingDeleteCode);
      setPendingDeleteCode(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Sub-Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display font-extrabold text-slate-900 text-base">
              Gateway &amp; A/B Routing Studio
            </h2>
            <span className="text-xs text-slate-500">· Separate A/B Entry Module</span>
          </div>
          <p className="text-xs text-slate-500">
            Configure A/B entry routing, deterministic B-side delivery modes, and multi-slice visitor protection rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSubViewChange('list')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              subView === 'list'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            Saved Gateways ({gateways.length})
          </button>
          <button
            type="button"
            onClick={() => onOpenWizard(null)}
            className="px-4 py-2 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Gateway Route</span>
          </button>
        </div>
      </div>

      {/* Sub-view A: Saved Gateway Routes List */}
      {subView === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map((s) => (
                <div key={s} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : gateways.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1D5CE6] flex items-center justify-center mx-auto mb-3">
                <GitBranch className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-slate-900 text-base">
                No Gateway Routes Configured Yet
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5 leading-relaxed">
                Create a separate A/B Gateway route with SSR, Fullscreen iframe, Top-nav redirect, or Skeleton SSR delivery and multi-slice protection rules.
              </p>
              <button
                type="button"
                onClick={() => onOpenWizard(null)}
                className="px-4 py-2.5 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Launch Gateway Wizard
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {gateways.map((gw) => {
                const shareUrl = getGatewayShareUrl(gw.id, gw.customDomain);
                const isReview = gw.pacingState === 'review';

                return (
                  <div
                    key={gw.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-slate-900 text-sm">
                          {gw.name || gw.id}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-xs font-semibold text-[#1D5CE6]">
                          ?g={gw.id}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs font-semibold uppercase text-slate-600">
                          {gw.deliveryMode || 'ssr'}
                        </span>
                        <span className="text-xs text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={() => onTogglePacing(gw)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                            isReview
                              ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {isReview ? (
                            <>
                              <Pause className="w-3 h-3" />
                              <span>Review Mode (All Side A)</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3" />
                              <span>Promote Mode (Active A/B)</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 max-w-xl bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-xs font-mono text-slate-700 truncate flex-1">
                          {shareUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => onCopyText(shareUrl, 'Gateway Ad Link Copied!')}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-[#1D5CE6] border border-slate-200 text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Ad Link</span>
                        </button>
                      </div>

                      <div className="text-xs text-slate-500 truncate">
                        <span className="font-semibold text-slate-700">Side B:</span>{' '}
                        {gw.sideBUrl} ·{' '}
                        <span className="font-semibold text-slate-700">On Block:</span>{' '}
                        {gw.onBlock === '404'
                          ? 'HTTP 404'
                          : gw.autoSafePage
                          ? 'Auto-generated safe page'
                          : gw.sideAUrl}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                      <span className="text-xs font-semibold text-slate-600 px-2 tabular-nums">
                        {gw.hits || 0} hits
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewLogs(`gateway:${gw.id}`)}
                        className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>Logs</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenWizard(gw)}
                        className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D5CE6] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteCode(gw.id)}
                        aria-label="Delete gateway route"
                        className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Sub-View B: 4-Step Gateway & A/B Routing Wizard + Sticky Summary */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns: Steps 1 to 4 */}
          <div className="lg:col-span-8 space-y-6">
            {/* STEP 1: Choose entry */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1D5CE6] text-white text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  Choose entry
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Hosted Gateway */}
                <button
                  type="button"
                  onClick={() => setEntryMode('hosted')}
                  className={`text-left rounded-2xl p-4 cursor-pointer transition-all space-y-2.5 ${
                    entryMode === 'hosted'
                      ? 'border-2 border-[#1D5CE6] bg-blue-50/30'
                      : 'border border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-blue-100 text-[#1D5CE6] flex items-center justify-center">
                      <Globe className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#1D5CE6]">Hosted</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">Gateway</div>
                    <div className="font-mono text-xs text-[#1D5CE6] font-medium mt-0.5">
                      short domain / random code
                    </div>
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1.5 pt-1 list-disc pl-4">
                    <li>No domain purchase or PHP install</li>
                    <li>Copy the short link for Meta / Google</li>
                    <li>All four render modes available</li>
                  </ul>
                </button>

                {/* Self-hosted PHP */}
                <button
                  type="button"
                  onClick={() => setEntryMode('php')}
                  className={`text-left rounded-2xl p-4 cursor-pointer transition-all space-y-2.5 ${
                    entryMode === 'php'
                      ? 'border-2 border-[#1D5CE6] bg-blue-50/30'
                      : 'border border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                      <Server className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-emerald-700">Self-hosted PHP</span>
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">Server mount</div>
                    <div className="font-mono text-xs text-emerald-600 font-medium mt-0.5">
                      https://your-domain/
                    </div>
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1.5 pt-1 list-disc pl-4">
                    <li>Upload index.php to the site root</li>
                    <li>Self-check root?_deploy_check=1 before traffic</li>
                    <li>Visitors hit the root; A/B are subpaths</li>
                    <li>All four render modes available</li>
                  </ul>
                </button>
              </div>

              {entryMode === 'php' && (
                <div className="bg-slate-900 text-slate-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-emerald-400">
                      Self-Hosted PHP Gateway Stub Ready
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Download <code className="text-white">index.php</code> with built-in{' '}
                      <code className="text-amber-300">?_deploy_check=1</code> diagnostics.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadPhpStub}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download index.php</span>
                  </button>
                </div>
              )}
            </div>

            {/* STEP 2: Basics & render */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1D5CE6] text-white text-xs font-bold flex items-center justify-center">
                  2
                </span>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  Basics &amp; render
                </h3>
                <span className="text-xs font-semibold text-[#1D5CE6]">
                  · {entryMode === 'php' ? 'Self-hosted PHP' : 'Platform gateway'}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.GATEWAY_NAME_MAX}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Optional, e.g. US-offer-03 (blank uses domain)"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    For list recognition only; blank uses domain or route code.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <span className="text-rose-500">*</span> Ad short-link domain / host
                    </label>
                    <select
                      value={domainMode}
                      onChange={(e) => setDomainMode(e.target.value as 'current' | 'custom')}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-100 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none"
                    >
                      <option value="current">Current Host (Active App Domain)</option>
                      <option value="custom">Custom Domain...</option>
                    </select>
                    {domainMode === 'custom' && (
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.CUSTOM_DOMAIN_MAX}
                        value={customDomain}
                        onChange={(e) => setCustomDomain(e.target.value)}
                        placeholder="e.g. alderhill.xyz"
                        className="mt-2 w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                      />
                    )}
                    <p className="text-[11px] text-slate-500 mt-1">
                      Pick a domain; ad links look like domain/?g=code
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Random / Custom Route Code
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        disabled={isEdit}
                        maxLength={FIELD_LIMITS.GATEWAY_CODE_MAX}
                        value={routeCode}
                        onChange={(e) =>
                          setRouteCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))
                        }
                        placeholder="7x9k2m"
                        className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-800 disabled:bg-slate-100 disabled:text-slate-500"
                      />
                      {!isEdit && (
                        <button
                          type="button"
                          onClick={() => setRouteCode(generateRandomCode())}
                          title="Regenerate code"
                          aria-label="Regenerate code"
                          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          <Shuffle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* A/B cloak vs delivery mode */}
              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-700">
                <Info className="w-4 h-4 text-[#1D5CE6] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">A/B cloak vs delivery mode</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Layer 1: cloak shows Side A (safe) or Side B (offer). Layer 2: only for Side B — SSR / skeleton SSR / top-nav redirect / fullscreen iframe (only iframe mode). Each mode stays deterministic on the same URL — never auto-switches mode.
                  </p>
                </div>
              </div>

              {/* 2x2 Delivery mode radio cards */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  <span className="text-rose-500">*</span> B-side delivery mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'ssr',
                        title: 'Server-side render',
                        tag: 'Gateway primary',
                        desc: 'Gateway fetches B HTML and writes it into the response (true SSR, no iframe)',
                      },
                      {
                        id: 'iframe',
                        title: 'Fullscreen iframe',
                        tag: 'Secondary',
                        desc: 'Only mode that embeds B in a fullscreen iframe (history SPA, etc.)',
                      },
                      {
                        id: 'topnav',
                        title: 'Top-nav redirect',
                        tag: 'Secondary',
                        desc: 'Browser top-nav opens your B URL (address bar becomes B domain)',
                      },
                      {
                        id: 'skeleton',
                        title: 'Skeleton SSR',
                        tag: '',
                        desc: 'Loading skeleton first, then SSR-output B HTML (no iframe)',
                      },
                    ] as const
                  ).map((mode) => {
                    const active = deliveryMode === mode.id;
                    return (
                      <label
                        key={mode.id}
                        className={`rounded-xl p-3.5 cursor-pointer flex items-start gap-2.5 transition-all ${
                          active
                            ? 'border-2 border-[#1D5CE6] bg-blue-50/30'
                            : 'border border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <input
                          type="radio"
                          name="gw-delivery-mode"
                          checked={active}
                          onChange={() => setDeliveryMode(mode.id)}
                          className="mt-0.5 accent-[#1D5CE6]"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {mode.title}
                            </span>
                            {mode.tag && (
                              <span
                                className={`text-[11px] font-semibold ${
                                  mode.id === 'ssr' ? 'text-emerald-700' : 'text-[#1D5CE6]'
                                }`}
                              >
                                · {mode.tag}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 leading-snug">
                            {mode.desc}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* STEP 3: A / B sides */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#1D5CE6] text-white text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  A / B sides
                </h3>
              </div>

              <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3 flex items-center gap-2 text-xs text-slate-700">
                <Info className="w-4 h-4 text-[#1D5CE6] shrink-0" />
                <span>
                  B is the gateway redirect target; run ads with the short link from the domain above.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  <span className="text-rose-500">*</span> Side B target (offer / conversion)
                </label>
                <input
                  type="url"
                  maxLength={FIELD_LIMITS.URL_MAX}
                  value={sideBUrl}
                  onChange={(e) => setSideBUrl(e.target.value)}
                  placeholder="Side B URL, e.g. https://offer.example.com/landing"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                />
              </div>

              {/* On block selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">On block</label>
                  <span className="text-[11px] text-slate-500">
                    Visitors who fail protection rules
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setOnBlock('side_a')}
                    className={`text-left rounded-2xl p-3.5 cursor-pointer space-y-1 transition-all ${
                      onBlock === 'side_a'
                        ? 'border-2 border-[#1D5CE6] bg-blue-50/20'
                        : 'border border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-emerald-700">Side A</div>
                    <div className="text-xs font-bold text-slate-900">Open safe URL</div>
                    <p className="text-[11px] text-slate-500">
                      Show or redirect to the A-side URL below
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOnBlock('404')}
                    className={`text-left rounded-2xl p-3.5 cursor-pointer space-y-1 transition-all ${
                      onBlock === '404'
                        ? 'border-2 border-[#1D5CE6] bg-blue-50/20'
                        : 'border border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-amber-700">404</div>
                    <div className="text-xs font-bold text-slate-900">Not Found</div>
                    <p className="text-[11px] text-slate-500">
                      Return HTTP 404 — no A-side URL needed
                    </p>
                  </button>
                </div>
              </div>

              {onBlock === 'side_a' && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <span className="text-rose-500">*</span> A-side safe URL
                    </label>
                    <input
                      type="url"
                      maxLength={FIELD_LIMITS.URL_MAX}
                      value={sideAUrl}
                      onChange={(e) => setSideAUrl(e.target.value)}
                      placeholder="https://example.com/about"
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setSideAUrl(e.target.value);
                      }}
                      className="px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-xl text-slate-700 min-w-[190px]"
                    >
                      <option value="">Pick a saved A side</option>
                      {savedASides.map((url) => (
                        <option key={url} value={url}>
                          {url}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleSaveCurrentASide}
                      className="px-3.5 py-2 rounded-xl border border-blue-300 text-[#1D5CE6] hover:bg-blue-50 text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    <span className="text-[11px] text-slate-500">
                      Enter a URL first; tap Save to reuse.
                    </span>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSafePage}
                      onChange={(e) => setAutoSafePage(e.target.checked)}
                      className="accent-[#1D5CE6] rounded"
                    />
                    <span>
                      Auto-generate a compliant landing page (app-download style, impersonates no platform)
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* STEP 4: Protection rules */}
            <div className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center gap-3">
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={oneClickProtection}
                    onChange={(e) => handleToggleOneClick(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#1D5CE6]" />
                </label>
                <span className="text-xs font-semibold text-slate-800">
                  One-click recommended protection{' '}
                  <span className="text-slate-500 font-normal">
                    (On = block review / datacenter / emulator / fingerprint / proxy; Off = minimal)
                  </span>
                </span>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#1D5CE6] text-white text-xs font-bold flex items-center justify-center">
                    4
                  </span>
                  <h3 className="font-display font-bold text-slate-900 text-base">
                    Protection rules
                  </h3>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableRules}
                    onChange={(e) => setEnableRules(e.target.checked)}
                    className="accent-[#1D5CE6] rounded"
                  />
                  <span>
                    Enable protection rules{' '}
                    <span className="text-slate-500 font-normal ml-1">
                      Name, A/B, domain, and rules are saved together in this wizard
                    </span>
                  </span>
                </label>

                <div className="bg-blue-50/70 border border-blue-100 rounded-xl px-3.5 py-2.5 text-[11px] text-slate-700">
                  Configure geo, language, device, and guards as needed. Empty = no limit on that slice.
                </div>

                {/* 8 Filter Slice Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  {SLICE_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeSlice === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveSlice(tab.id)}
                        className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-blue-50 text-[#1D5CE6] font-bold'
                            : 'hover:bg-slate-100 text-slate-600 font-semibold'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Slice Panels */}
                {activeSlice === 'geo' && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <div className="text-xs font-bold text-slate-900">Countries / regions</div>
                      <p className="text-[11px] text-slate-500">
                        Allow-list: only selected countries. Block-list: block selected. Empty = no geo limit.
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setGeoListMode('allow')}
                        className={`px-3.5 py-1.5 flex items-center gap-1.5 cursor-pointer ${
                          geoListMode === 'allow'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-50 text-slate-600'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Allow-list only</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGeoListMode('block')}
                        className={`px-3.5 py-1.5 flex items-center gap-1.5 cursor-pointer ${
                          geoListMode === 'block'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-50 text-slate-600'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Block-list</span>
                      </button>
                    </div>
                    <div className="space-y-2">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.GEOS_MAX}
                        value={countries}
                        onChange={(e) => setCountries(e.target.value.toUpperCase())}
                        placeholder="Search or enter country codes e.g. PH, US, SG"
                        className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { code: 'PH', flag: '🇵🇭' },
                          { code: 'US', flag: '🇺🇸' },
                          { code: 'SG', flag: '🇸🇬' },
                          { code: 'MY', flag: '🇲🇾' },
                        ].map((chip) => (
                          <button
                            key={chip.code}
                            type="button"
                            onClick={() => handleAppendCountry(chip.code)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            + {chip.flag} {chip.code}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeSlice === 'lang' && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-900">
                      Browser Accept-Language Allow-list
                    </div>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.LANGUAGES_MAX}
                      value={languages}
                      onChange={(e) => setLanguages(e.target.value.toLowerCase())}
                      placeholder="e.g. en, tl, fil (Empty = all languages)"
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                    />
                  </div>
                )}

                {activeSlice === 'os' && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-900">
                      Allowed Operating Systems
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                      {OS_OPTIONS.map((opt) => (
                        <label
                          key={opt.id}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedOs.includes(opt.id)}
                            onChange={() => handleToggleOs(opt.id)}
                            className="accent-[#1D5CE6] rounded"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {activeSlice === 'device' && (
                  <div className="space-y-2 pt-1">
                    <div className="text-xs font-bold text-slate-900">Device Form Factor</div>
                    <select
                      value={deviceFilter}
                      onChange={(e) =>
                        setDeviceFilter(e.target.value as GatewayDeviceFilter)
                      }
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="all">All Devices (Mobile &amp; Desktop)</option>
                      <option value="mobile_only">
                        Mobile Only (Block Desktop Reviewers)
                      </option>
                      <option value="desktop_only">Desktop Only</option>
                    </select>
                  </div>
                )}

                {activeSlice === 'security' && (
                  <div className="space-y-2 pt-1 text-xs text-slate-700">
                    <div className="font-bold text-slate-900">Security &amp; Proxy Guards</div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guardProxy}
                        onChange={(e) => setGuardProxy(e.target.checked)}
                        className="accent-[#1D5CE6]"
                      />
                      <span>Block VPN / Proxy / Tor exit nodes</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guardReferrer}
                        onChange={(e) => setGuardReferrer(e.target.checked)}
                        className="accent-[#1D5CE6]"
                      />
                      <span>Require valid social ad referrer / fbclid</span>
                    </label>
                  </div>
                )}

                {activeSlice === 'bots' && (
                  <div className="space-y-2 pt-1 text-xs text-slate-700">
                    <div className="font-bold text-slate-900">
                      Bots &amp; Ad Platform Review Crawlers
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guardMetaBot}
                        onChange={(e) => setGuardMetaBot(e.target.checked)}
                        className="accent-[#1D5CE6]"
                      />
                      <span>Route Meta / Facebook / Google review crawlers to Side A</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guardHeadless}
                        onChange={(e) => setGuardHeadless(e.target.checked)}
                        className="accent-[#1D5CE6]"
                      />
                      <span>Block Headless Chrome / Puppeteer / Automated spiders</span>
                    </label>
                  </div>
                )}

                {activeSlice === 'fingerprint' && (
                  <div className="space-y-2 pt-1 text-xs text-slate-700">
                    <div className="font-bold text-slate-900">
                      Browser Fingerprint &amp; Emulator Check
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guardEmulator}
                        onChange={(e) => setGuardEmulator(e.target.checked)}
                        className="accent-[#1D5CE6]"
                      />
                      <span>Detect Android Studio / iOS Simulator / WebDriver flags</span>
                    </label>
                  </div>
                )}

                {activeSlice === 'network' && (
                  <div className="space-y-2 pt-1 text-xs text-slate-700">
                    <div className="font-bold text-slate-900">
                      IP Network / ASN Classification
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={guardDatacenter}
                        onChange={(e) => setGuardDatacenter(e.target.checked)}
                        className="accent-[#1D5CE6]"
                      />
                      <span>Route AWS / GCP / Azure / DigitalOcean cloud ASNs to Side A</span>
                    </label>
                  </div>
                )}

                {/* Wizard Actions */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onSubViewChange('list')}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSubmitWizard}
                    className="px-5 py-2.5 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {isSaving
                        ? 'Saving...'
                        : isEdit
                        ? 'Save Gateway Route'
                        : 'Confirm & Create Gateway Link'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 Columns: Sticky "After create you get" Summary Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-5 lg:sticky lg:top-24">
            <h3 className="font-display font-bold text-slate-900 text-base">
              After create you get
            </h3>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold text-[#1D5CE6]">
                {entryMode === 'php' ? 'Server mount (PHP)' : 'Hosted gateway'}
              </div>
              <div className="text-[11px] font-medium text-slate-500">Ad link</div>
              <div className="font-mono font-bold text-slate-900 text-sm break-all leading-snug">
                {summaryAdLink}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                After create, copy this short link from the list card into Meta / Google final URL.
              </p>
            </div>

            <ol className="space-y-3.5 text-xs">
              {[
                {
                  num: '1',
                  title: 'Confirm create',
                  desc: 'Review summary, then confirm',
                },
                {
                  num: '2',
                  title: 'Copy ad link',
                  desc: 'One-click from the list card',
                },
                {
                  num: '3',
                  title: 'Paste into ads',
                  desc: 'Meta / Google final URL',
                },
                {
                  num: '4',
                  title: 'Manage pacing',
                  desc: 'Switch review / promote on the list card',
                },
              ].map((step) => (
                <li key={step.num} className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    {step.num}
                  </span>
                  <div>
                    <div className="font-bold text-slate-800">{step.title}</div>
                    <div className="text-[11px] text-slate-500">{step.desc}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDeleteCode && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Delete Gateway Route?</h3>
                <p className="text-xs text-slate-500">
                  Ad links pointing to ?g={pendingDeleteCode} will return 404.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteCode(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete Route'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
