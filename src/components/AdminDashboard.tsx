import React, { useMemo, useState } from 'react';
import {
  Activity,
  Copy,
  Eye,
  Globe,
  Link2,
  LogOut,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { Campaign, Gateway, VisitLog } from '../types';
import { scanDestinationUrlSafety, scanTextForMetaPolicyRisks } from '../lib/policyGuard';
import { TrafficLogsTable } from './TrafficLogsTable';
import { GatewayDraftPayload, GatewayStudio } from './GatewayStudio';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  campaigns: Campaign[];
  gateways: Gateway[];
  visitLogs: VisitLog[];
  isLoadingData: boolean;
  isSimulatingTraffic: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateNew: () => void;
  onEditCampaign: (campaign: Campaign) => void;
  onPreviewCampaign: (campaign: Campaign) => void;
  onDeleteCampaign: (campaignId: string) => Promise<void>;
  onSaveGateway: (payload: GatewayDraftPayload, isEdit: boolean) => Promise<void>;
  onToggleGatewayPacing: (gateway: Gateway) => Promise<void>;
  onDeleteGateway: (code: string) => Promise<void>;
  onSeedTemplate: () => Promise<void>;
  onSimulateSampleTraffic: (selectedLinkFilter: string) => Promise<void>;
  onCopyText: (text: string, toastMessage: string) => void;
  onToast: (message: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  authReady,
  isSigningIn,
  authError,
  campaigns,
  gateways,
  visitLogs,
  isLoadingData,
  isSimulatingTraffic,
  onSignInGoogle,
  onSignOut,
  onCreateNew,
  onEditCampaign,
  onPreviewCampaign,
  onDeleteCampaign,
  onSaveGateway,
  onToggleGatewayPacing,
  onDeleteGateway,
  onSeedTemplate,
  onSimulateSampleTraffic,
  onCopyText,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'links' | 'gateway' | 'traffic'>('links');
  const [gatewaySubView, setGatewaySubView] = useState<'list' | 'wizard'>('list');
  const [editingGateway, setEditingGateway] = useState<Gateway | null>(null);
  const [selectedLogLinkFilter, setSelectedLogLinkFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleOpenLinkLogs = (filterValue: string) => {
    setSelectedLogLinkFilter(filterValue);
    setActiveTab('traffic');
  };

  const openGatewayWizard = (gw: Gateway | null) => {
    setActiveTab('gateway');
    setEditingGateway(gw);
    setGatewaySubView('wizard');
  };

  const handleSaveGatewayAndClose = async (
    payload: GatewayDraftPayload,
    isEdit: boolean
  ) => {
    await onSaveGateway(payload, isEdit);
    setEditingGateway(null);
    setGatewaySubView('list');
  };

  const stats = useMemo(() => {
    let totalViews = 0;
    let totalClicks = 0;
    let totalFbclid = 0;
    campaigns.forEach((c) => {
      totalViews += c.views || 0;
      totalClicks += c.clicks || 0;
      totalFbclid += c.fbclidClicks || 0;
    });
    return {
      totalLinks: campaigns.length,
      totalViews,
      totalClicks,
      totalFbclid,
    };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return campaigns;
    return campaigns.filter(
      (c) =>
        (c.campaignName || '').toLowerCase().includes(q) ||
        (c.id || '').toLowerCase().includes(q) ||
        (c.ctaLabel || '').toLowerCase().includes(q)
    );
  }, [campaigns, searchQuery]);

  const getShareUrl = (id: string) =>
    `${window.location.origin}${window.location.pathname}?c=${encodeURIComponent(id)}`;

  const confirmDelete = async () => {
    if (!pendingDeleteId) return;
    setIsDeleting(true);
    try {
      await onDeleteCampaign(pendingDeleteId);
      setPendingDeleteId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-[#1D5CE6] text-white flex items-center justify-center mx-auto">
            <Link2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800">Loading LiveChat Bridge Studio</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-xl bg-[#1D5CE6] text-white flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
              LiveChat Bridge Studio
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in with Google to create Meta-safe customer support links, manage Gateway A/B routes, and monitor live visitor telemetry.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={onSignInGoogle}
            className="w-full py-3 px-4 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <p className="text-xs text-slate-500 text-center">
            Public support links (?c=...) and gateway routes (?g=...) remain accessible to ad visitors without signing in.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href={window.location.pathname}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            LiveChat Bridge Studio
          </a>

          {/* Zone 2: Clean Single-Line Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('links')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                activeTab === 'links'
                  ? 'text-[#1D5CE6] border-b-2 border-[#1D5CE6] font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Generated Links
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gateway')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'gateway'
                  ? 'text-[#1D5CE6] border-b-2 border-[#1D5CE6] font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Gateway &amp; A/B Studio</span>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({gateways.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('traffic')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'traffic'
                  ? 'text-[#1D5CE6] border-b-2 border-[#1D5CE6] font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Live Visitor Logs</span>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                ({visitLogs.length})
              </span>
            </button>
          </nav>

          {/* Zone 3: Primary CTA + Sign Out */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                activeTab === 'gateway' ? openGatewayWizard(null) : onCreateNew()
              }
              className="px-4 py-2 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'gateway' ? 'New Gateway Route' : 'Create New Link'}
              </span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              title={`Sign out (${user.email || 'Account'})`}
              aria-label="Sign out"
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
        {/* Mobile Tab Switcher */}
        <div className="flex md:hidden items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('links')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              activeTab === 'links' ? 'bg-white text-slate-900' : 'text-slate-600'
            }`}
          >
            Support Links
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gateway')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              activeTab === 'gateway' ? 'bg-white text-slate-900' : 'text-slate-600'
            }`}
          >
            Gateway ({gateways.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('traffic')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer ${
              activeTab === 'traffic' ? 'bg-white text-slate-900' : 'text-slate-600'
            }`}
          >
            Logs ({visitLogs.length})
          </button>
        </div>

        {/* Policy Guard Guidance Strip */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1D5CE6] flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                Meta Policy Guard &amp; fbclid Attribution
              </p>
              <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                Use a custom HTTPS domain for destination links and ensure your chat copy passes the real-time Policy Guard before running ads. Every click preserves{' '}
                <code className="font-mono text-[#1D5CE6]">fbclid</code>,{' '}
                <code className="font-mono text-[#1D5CE6]">_fbc</code>, and UTM tags.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSeedTemplate}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold shrink-0 whitespace-nowrap transition-colors cursor-pointer"
          >
            + Generate Meta-Safe Template
          </button>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500 mb-1">Active Links</div>
            <div className="text-2xl font-display font-extrabold text-slate-900 tabular-nums">
              {stats.totalLinks}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500 mb-1">Total PageViews</div>
            <div className="text-2xl font-display font-extrabold text-[#1D5CE6] tabular-nums">
              {stats.totalViews.toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500 mb-1">Total Button Clicks</div>
            <div className="text-2xl font-display font-extrabold text-emerald-600 tabular-nums">
              {stats.totalClicks.toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Meta <code className="font-mono text-[11px]">fbclid</code> Hits
            </div>
            <div className="text-2xl font-display font-extrabold text-slate-900 tabular-nums">
              {stats.totalFbclid.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Tab Panels */}
        {activeTab === 'links' ? (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-slate-900 text-base">
                Your Generated Support Links
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search link, ID, or button label..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D5CE6]"
                />
              </div>
            </div>

            {isLoadingData ? (
              <div className="p-6 space-y-3">
                {[1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-20 rounded-xl bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : campaigns.length === 0 ? (
              <div className="py-16 px-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1D5CE6] flex items-center justify-center mx-auto mb-3">
                  <Link2 className="w-6 h-6" />
                </div>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  No Generated Links Yet
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5 leading-relaxed">
                  Create a Meta-safe customer support link with custom auto-reply messages, editable CTA buttons, and Meta Pixel fbclid attribution tracking.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={onCreateNew}
                    className="px-4 py-2.5 rounded-xl bg-[#1D5CE6] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    + Create Your First Link
                  </button>
                  <button
                    type="button"
                    onClick={onSeedTemplate}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Load Meta-Compliant Sample
                  </button>
                </div>
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No matching links found for &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredCampaigns.map((c) => {
                  const shareUrl = getShareUrl(c.id);
                  const views = c.views || 0;
                  const clicks = c.clicks || 0;
                  const fbclidClicks = c.fbclidClicks || 0;
                  const ctr = views > 0 ? `${((clicks / views) * 100).toFixed(1)}%` : '0%';
                  const hasPixel = Boolean(c.pixelId && c.pixelId.trim());

                  const combinedText = [
                    c.headline,
                    c.subtext,
                    c.welcomeCardText,
                    c.ctaLabel,
                    ...(Array.isArray(c.bubbles) ? c.bubbles.map((b) => b.text) : []),
                  ].join(' ');
                  const totalRisks =
                    scanTextForMetaPolicyRisks(combinedText).length +
                    scanDestinationUrlSafety(c.redirectUrl).length;

                  return (
                    <div
                      key={c.id}
                      className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: c.brandColor || '#1D5CE6' }}
                          />
                          <h3 className="font-display font-bold text-slate-900 text-sm truncate">
                            {c.campaignName || 'Untitled Campaign'}
                          </h3>
                        </div>

                        {/* Unboxed clean metadata with typographic separators */}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono text-slate-700">?c={c.id}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              totalRisks === 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {totalRisks === 0
                              ? 'Copy & URL Safe'
                              : `${totalRisks} Policy/URL Alert(s)`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {hasPixel ? `Pixel: ${c.pixelEvent || 'Lead'}` : 'No Pixel'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>CTA: &ldquo;{c.ctaLabel || 'Get App'}&rdquo;</span>
                        </div>

                        <div className="flex items-center gap-2 max-w-xl bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                          <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="text-xs font-mono text-slate-700 truncate flex-1">
                            {shareUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() => onCopyText(shareUrl, 'Generated link copied!')}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-[#1D5CE6] border border-slate-200 text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-5 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                        <div className="flex items-center gap-5 text-right tabular-nums">
                          <div>
                            <div className="text-sm font-bold text-slate-900">{views}</div>
                            <div className="text-[11px] text-slate-500">Views</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-emerald-600">{clicks}</div>
                            <div className="text-[11px] text-slate-500">Clicks</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#1D5CE6]">{fbclidClicks}</div>
                            <div className="text-[11px] text-slate-500">fbclid</div>
                          </div>
                          <div>
                            <div className="text-sm font-bold text-slate-700">{ctr}</div>
                            <div className="text-[11px] text-slate-500">CTR</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenLinkLogs(`support:${c.id}`)}
                            className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Activity className="w-3.5 h-3.5" />
                            <span>Logs</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onPreviewCampaign(c)}
                            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCampaign(c)}
                            className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D5CE6] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(c.id)}
                            aria-label="Delete link"
                            className="p-2 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'gateway' ? (
          <GatewayStudio
            gateways={gateways}
            isLoading={isLoadingData}
            subView={gatewaySubView}
            editingGateway={editingGateway}
            onSubViewChange={setGatewaySubView}
            onOpenWizard={openGatewayWizard}
            onSaveGateway={handleSaveGatewayAndClose}
            onTogglePacing={onToggleGatewayPacing}
            onDeleteGateway={onDeleteGateway}
            onViewLogs={handleOpenLinkLogs}
            onCopyText={onCopyText}
            onToast={onToast}
          />
        ) : (
          <TrafficLogsTable
            logs={visitLogs}
            campaigns={campaigns}
            gateways={gateways}
            selectedLinkFilter={selectedLogLinkFilter}
            onSelectLinkFilter={setSelectedLogLinkFilter}
            onCopyIp={(ip) => onCopyText(ip, 'IP address copied!')}
            onSimulateSample={onSimulateSampleTraffic}
            isSimulating={isSimulatingTraffic}
          />
        )}
      </main>

      {/* Delete Confirmation Modal */}
      {pendingDeleteId && (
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
                <h3 className="font-bold text-slate-900 text-sm">Delete Generated Link?</h3>
                <p className="text-xs text-slate-500">
                  Visitors opening this link will no longer see your support page.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteId(null)}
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
                {isDeleting ? 'Deleting...' : 'Delete Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
