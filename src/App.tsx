import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserPopupRedirectResolver,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Headphones, Link2 } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  buildDestinationUrlWithParams,
  captureAndSyncMetaAttribution,
  fireMetaConversionEvent,
  injectAndFireMetaPixel,
} from './lib/attribution';
import { detectVisitorTelemetry } from './lib/telemetry';
import { Campaign, FIELD_LIMITS, VisitLog } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomerSupportView } from './components/CustomerSupportView';
import { AdminDashboard } from './components/AdminDashboard';
import {
  CampaignDraftPayload,
  CampaignEditorModal,
} from './components/CampaignEditorModal';

const ADMIN_EMAIL = 'k9258479@gmail.com';

function AppContent() {
  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const requestedCampaignId = urlParams.get('c')?.trim() || '';
  const attribution = useMemo(() => captureAndSyncMetaAttribution(), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const signingInRef = useRef(false);

  // Public customer mode state (?c=<id>)
  const [publicCampaign, setPublicCampaign] = useState<Campaign | null>(null);
  const [publicLoading, setPublicLoading] = useState(Boolean(requestedCampaignId));
  const [publicNotFound, setPublicNotFound] = useState(false);
  const viewRecordedRef = useRef(false);

  // Admin dashboard state
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [visitLogs, setVisitLogs] = useState<VisitLog[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [previewCampaign, setPreviewCampaign] = useState<Campaign | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [isSimulatingTraffic, setIsSimulatingTraffic] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const copyText = useCallback(
    async (text: string, message: string) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          showToast(message);
          return;
        }
      } catch {
        // Fallback to textarea copy
      }
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand('copy');
        showToast(message);
      } catch {
        showToast('Could not copy automatically.');
      }
      document.body.removeChild(el);
    },
    [showToast]
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Public Campaign Loader (?c=<id>)
  useEffect(() => {
    if (!requestedCampaignId) return;

    let cancelled = false;
    async function fetchPublic() {
      setPublicLoading(true);
      setPublicNotFound(false);

      if (!FIELD_LIMITS.ID_PATTERN.test(requestedCampaignId)) {
        setPublicNotFound(true);
        setPublicLoading(false);
        return;
      }

      const path = `campaigns/${requestedCampaignId}`;
      try {
        const snap = await getDoc(doc(db, 'campaigns', requestedCampaignId));
        if (cancelled) return;

        if (!snap.exists()) {
          setPublicNotFound(true);
          setPublicLoading(false);
          return;
        }

        const loaded = { id: snap.id, ...snap.data() } as Campaign;
        setPublicCampaign(loaded);
        setPublicLoading(false);

        if (!viewRecordedRef.current) {
          viewRecordedRef.current = true;
          if (loaded.pixelId) {
            injectAndFireMetaPixel(loaded.pixelId, 'PageView', attribution);
          }

          updateDoc(doc(db, 'campaigns', loaded.id), {
            views: increment(1),
          }).catch(() => {});

          detectVisitorTelemetry(loaded).then((telemetry) => {
            addDoc(collection(db, 'visit_logs'), telemetry).catch(() => {});
          });
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.GET, path);
        }
      }
    }

    fetchPublic();
    return () => {
      cancelled = true;
    };
  }, [requestedCampaignId, attribution]);

  // Admin Live Subscriptions
  useEffect(() => {
    if (requestedCampaignId || !authReady || !user || !user.emailVerified) {
      setCampaigns([]);
      setVisitLogs([]);
      return;
    }

    setIsLoadingData(true);
    const isAdminUser = user.email === ADMIN_EMAIL && user.emailVerified;

    const campaignsQuery = isAdminUser
      ? query(collection(db, 'campaigns'), limit(100))
      : query(
          collection(db, 'campaigns'),
          where('ownerId', '==', user.uid),
          limit(100)
        );

    const logsQuery = isAdminUser
      ? query(collection(db, 'visit_logs'), limit(100))
      : query(
          collection(db, 'visit_logs'),
          where('campaignOwnerId', '==', user.uid),
          limit(100)
        );

    const unsubCampaigns = onSnapshot(
      campaignsQuery,
      (snapshot) => {
        const list: Campaign[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as Campaign);
        });
        list.sort((a, b) => {
          const aTime = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
          const bTime = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
          return bTime - aTime;
        });
        setCampaigns(list);
        setIsLoadingData(false);
      },
      (err) => {
        setIsLoadingData(false);
        handleFirestoreError(err, OperationType.LIST, 'campaigns');
      }
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snapshot) => {
        const logs: VisitLog[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data() as VisitLog;
          const tsSec = (d.timestamp as { seconds?: number } | undefined)?.seconds;
          logs.push({
            ...d,
            id: docSnap.id,
            timestampMs: tsSec ? tsSec * 1000 : Date.now(),
          });
        });
        logs.sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0));
        setVisitLogs(logs.slice(0, 100));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'visit_logs');
      }
    );

    return () => {
      unsubCampaigns();
      unsubLogs();
    };
  }, [requestedCampaignId, authReady, user]);

  const handleSignInGoogle = async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setIsSigningIn(true);
    setAuthError(null);

    try {
      await auth.authStateReady();
      await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      let message = 'Google sign-in failed. Please try again.';

      if (code === 'auth/popup-blocked') {
        message =
          'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        message = 'Sign-in popup was closed before completing. Please try again.';
      } else if (code === 'auth/web-storage-unsupported') {
        message =
          'Browser storage/third-party cookies appear blocked in this frame. Please enable storage/cookies or open the app directly in a new tab.';
      } else if (code === 'auth/unauthorized-domain') {
        message =
          'This domain is not authorized for Google Sign-In in Firebase Authentication settings.';
      } else if (err instanceof Error && err.message) {
        message = err.message;
      }

      setAuthError(message);
      showToast(message);
    } finally {
      signingInRef.current = false;
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
    showToast('Signed out.');
  };

  const handleSaveCampaign = async (payload: CampaignDraftPayload, isEdit: boolean) => {
    if (!user) return;
    const path = `campaigns/${payload.id}`;

    try {
      if (isEdit) {
        await updateDoc(doc(db, 'campaigns', payload.id), {
          campaignName: payload.campaignName,
          pixelId: payload.pixelId,
          pixelEvent: payload.pixelEvent,
          pixelValue: payload.pixelValue,
          pixelCurrency: payload.pixelCurrency,
          pixelDelay: payload.pixelDelay,
          ctaLabel: payload.ctaLabel,
          brandColor: payload.brandColor,
          redirectUrl: payload.redirectUrl,
          welcomeCardText: payload.welcomeCardText,
          agentName: payload.agentName,
          agentTitle: payload.agentTitle,
          brandName: payload.brandName,
          eyebrow: payload.eyebrow,
          headline: payload.headline,
          subtext: payload.subtext,
          allowedGeos: payload.allowedGeos,
          crawlerAction: payload.crawlerAction,
          bubbles: payload.bubbles,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'campaigns', payload.id), {
          ownerId: user.uid,
          campaignName: payload.campaignName,
          pixelId: payload.pixelId,
          pixelEvent: payload.pixelEvent,
          pixelValue: payload.pixelValue,
          pixelCurrency: payload.pixelCurrency,
          pixelDelay: payload.pixelDelay,
          ctaLabel: payload.ctaLabel,
          brandColor: payload.brandColor,
          redirectUrl: payload.redirectUrl,
          welcomeCardText: payload.welcomeCardText,
          agentName: payload.agentName,
          agentTitle: payload.agentTitle,
          brandName: payload.brandName,
          eyebrow: payload.eyebrow,
          headline: payload.headline,
          subtext: payload.subtext,
          allowedGeos: payload.allowedGeos,
          crawlerAction: payload.crawlerAction,
          bubbles: payload.bubbles,
          views: 0,
          clicks: 0,
          fbclidClicks: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setEditorOpen(false);
      setEditingCampaign(null);
      const shareUrl = `${window.location.origin}${window.location.pathname}?c=${encodeURIComponent(
        payload.id
      )}`;
      await copyText(shareUrl, 'Saved & Generated Link Copied!');
    } catch (err) {
      handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    const path = `campaigns/${campaignId}`;
    try {
      await deleteDoc(doc(db, 'campaigns', campaignId));
      showToast('Support link deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSeedTemplate = async () => {
    if (!user) return;
    const baseId = campaigns.some((c) => c.id === '13515134')
      ? Math.floor(10000000 + Math.random() * 90000000).toString()
      : '13515134';
    const path = `campaigns/${baseId}`;

    try {
      await setDoc(doc(db, 'campaigns', baseId), {
        ownerId: user.uid,
        campaignName: 'Official App & Support Desk (Meta-Safe)',
        pixelId: '',
        pixelEvent: 'Lead',
        pixelValue: '',
        pixelCurrency: 'PHP',
        pixelDelay: 350,
        ctaLabel: 'Get App',
        brandColor: '#1D5CE6',
        redirectUrl: 'https://example.com/onboarding',
        welcomeCardText: 'Welcome! Tap the button below to continue with our support team.',
        agentName: 'Customer Support',
        agentTitle: 'Product Expert',
        brandName: 'Customer Support',
        eyebrow: 'CHAT WITH OUR SUPPORT TEAM',
        headline: 'Hello!',
        subtext:
          'Get instant, personalized support with our live chat desk. Tap the button in the chat window to connect with our team or access the official app.',
        allowedGeos: 'PH',
        crawlerAction: 'neutral_support',
        bubbles: [
          { text: 'Hello. How may I help you?', includeLink: false },
          {
            text: "It's nice to meet you! Tap the button below to continue.",
            includeLink: false,
          },
        ],
        views: 0,
        clicks: 0,
        fbclidClicks: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Meta-Safe Support Link (${baseId}) created!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleSimulateSampleTraffic = async () => {
    if (!user) return;
    const targetCampaign = campaigns[0];
    if (!targetCampaign) {
      showToast('Create or load a support link first to attach sample traffic.');
      return;
    }

    setIsSimulatingTraffic(true);
    try {
      const samples: Omit<VisitLog, 'id'>[] = [
        {
          campaignId: targetCampaign.id,
          campaignOwnerId: targetCampaign.ownerId,
          timestamp: serverTimestamp(),
          country: 'Philippines',
          countryCode: 'PH',
          flag: '🇵🇭',
          deviceType: 'Mobile',
          os: 'android',
          ip: '136.158.37.50',
          maskedIp: '136.158.***.***',
          networkLabel: 'Standard ISP (Globe/PLDT)',
          networkType: 'isp',
          decision: 'Target Flow',
          decisionType: 'allow',
          reason: '[Verified Traffic] Passed Geo (PH) & ISP checks',
        },
        {
          campaignId: targetCampaign.id,
          campaignOwnerId: targetCampaign.ownerId,
          timestamp: serverTimestamp(),
          country: 'United States',
          countryCode: 'US',
          flag: '🇺🇸',
          deviceType: 'Desktop',
          os: 'unknown',
          ip: '2a03:2880:24ff:59::face',
          maskedIp: '2a03:2880:24ff:***',
          networkLabel: 'Meta/Facebook Crawler (DC)',
          networkType: 'bot',
          decision: 'Support Desk',
          decisionType: 'bot',
          reason: '[Crawler Detected] Meta/Facebook User-Agent matched',
        },
      ];

      for (const sample of samples) {
        await addDoc(collection(db, 'visit_logs'), sample);
      }
      showToast('Added sample visitor & crawler telemetry logs.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'visit_logs');
    } finally {
      setIsSimulatingTraffic(false);
    }
  };

  const handlePublicCtaClick = (
    campaign: Campaign,
    isPreview: boolean,
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    e.preventDefault();
    const destUrl = buildDestinationUrlWithParams(campaign.redirectUrl, attribution);

    if (isPreview) {
      showToast(`Preview click captured! Would redirect to: ${destUrl}`);
      return;
    }

    fireMetaConversionEvent(campaign, attribution);

    const updatePayload: Record<string, unknown> = {
      clicks: increment(1),
      lastClickedAt: Date.now(),
    };
    if (attribution.fbclid) {
      updatePayload.fbclidClicks = increment(1);
      updatePayload.lastFbclid = attribution.fbclid.slice(0, FIELD_LIMITS.FBCLID_MAX);
    }

    updateDoc(doc(db, 'campaigns', campaign.id), updatePayload).catch(() => {});

    if (attribution.fbclid) {
      addDoc(collection(db, 'click_logs'), {
        campaignId: campaign.id,
        campaignOwnerId: campaign.ownerId,
        ctaLabel: (campaign.ctaLabel || 'Get App').slice(0, FIELD_LIMITS.CTA_LABEL_MAX),
        fbclid: attribution.fbclid.slice(0, FIELD_LIMITS.FBCLID_MAX),
        fbc: (attribution.fbc || '').slice(0, FIELD_LIMITS.COOKIE_MAX),
        fbp: (attribution.fbp || '').slice(0, FIELD_LIMITS.COOKIE_MAX),
        timestamp: serverTimestamp(),
      }).catch(() => {});
    }

    if (destUrl && destUrl !== '#') {
      const delayMs = Math.max(150, Number(campaign.pixelDelay) || 350);
      window.setTimeout(() => {
        window.location.href = destUrl;
      }, delayMs);
    } else {
      showToast('No destination URL configured yet.');
    }
  };

  // Mode 1: Public Customer View (?c=<id>)
  if (requestedCampaignId) {
    if (publicLoading) {
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#1D5CE6] text-white flex items-center justify-center mb-3 animate-pulse">
            <Headphones className="w-6 h-6" />
          </div>
          <h1 className="font-display text-base font-bold text-slate-900">
            Customer Support Desk
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Connecting you with an available support specialist...
          </p>
        </div>
      );
    }

    if (publicNotFound || !publicCampaign) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-200 text-slate-500 flex items-center justify-center mb-4">
            <Link2 className="w-7 h-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Support Channel Unavailable
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-sm">
            This support link may have been updated or no longer exists.
          </p>
          <a
            href={window.location.pathname}
            className="mt-5 px-4 py-2.5 rounded-xl bg-[#1D5CE6] text-white text-xs font-semibold"
          >
            Open Link Studio
          </a>
        </div>
      );
    }

    return (
      <>
        <CustomerSupportView
          campaign={publicCampaign}
          attribution={attribution}
          isPreviewMode={false}
          onCtaClick={(e) => handlePublicCtaClick(publicCampaign, false, e)}
          onNotify={showToast}
        />
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  // Mode 2: Admin Previewing Customer View
  if (previewCampaign) {
    return (
      <>
        <CustomerSupportView
          campaign={previewCampaign}
          attribution={attribution}
          isPreviewMode={true}
          onExitPreview={() => setPreviewCampaign(null)}
          onCtaClick={(e) => handlePublicCtaClick(previewCampaign, true, e)}
          onNotify={showToast}
        />
        {toastMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  // Mode 3: Admin Dashboard
  return (
    <>
      <AdminDashboard
        user={user}
        authReady={authReady}
        isSigningIn={isSigningIn}
        authError={authError}
        campaigns={campaigns}
        visitLogs={visitLogs}
        isLoadingData={isLoadingData}
        isSimulatingTraffic={isSimulatingTraffic}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onCreateNew={() => {
          setEditingCampaign(null);
          setEditorOpen(true);
        }}
        onEditCampaign={(c) => {
          setEditingCampaign(c);
          setEditorOpen(true);
        }}
        onPreviewCampaign={(c) => setPreviewCampaign(c)}
        onDeleteCampaign={handleDeleteCampaign}
        onSeedTemplate={handleSeedTemplate}
        onSimulateSampleTraffic={handleSimulateSampleTraffic}
        onCopyText={copyText}
      />

      <CampaignEditorModal
        isOpen={editorOpen}
        editingCampaign={editingCampaign}
        existingIds={campaigns.map((c) => c.id)}
        onClose={() => {
          setEditorOpen(false);
          setEditingCampaign(null);
        }}
        onSave={handleSaveCampaign}
        onToast={showToast}
      />

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
