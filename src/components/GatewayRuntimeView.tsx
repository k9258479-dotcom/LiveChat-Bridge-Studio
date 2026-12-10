import React, { useEffect } from 'react';
import { GitBranch, Smartphone } from 'lucide-react';
import { Gateway } from '../types';
import { buildDestinationUrlWithParams } from '../lib/attribution';

export type GatewayRuntimeOutcome =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: '404' }
  | { status: 'auto_safe_page'; gateway: Gateway }
  | { status: 'redirect_a'; url: string }
  | { status: 'deliver_b'; gateway: Gateway; url: string };

interface GatewayRuntimeViewProps {
  outcome: GatewayRuntimeOutcome;
}

export const GatewayRuntimeView: React.FC<GatewayRuntimeViewProps> = ({ outcome }) => {
  useEffect(() => {
    if (outcome.status === '404' || outcome.status === 'not_found') {
      document.title = '404 Not Found';
    } else if (outcome.status === 'auto_safe_page') {
      document.title = 'Official Utility & Support App';
    } else if (outcome.status === 'redirect_a') {
      window.location.href = outcome.url;
    } else if (outcome.status === 'deliver_b') {
      const targetB = buildDestinationUrlWithParams(outcome.url);
      const mode = outcome.gateway.deliveryMode;
      if (mode === 'skeleton') {
        const timer = window.setTimeout(() => {
          window.location.href = targetB;
        }, 450);
        return () => window.clearTimeout(timer);
      }
      if (mode !== 'iframe') {
        window.location.href = targetB;
      }
    }
  }, [outcome]);

  if (outcome.status === 'loading') {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#1D5CE6] text-white flex items-center justify-center mb-3 animate-pulse">
          <GitBranch className="w-6 h-6" />
        </div>
        <h1 className="font-display text-base font-bold text-slate-900">
          Routing Request
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Verifying destination route...
        </p>
      </div>
    );
  }

  if (outcome.status === 'not_found') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-8 text-center">
        <h1 className="font-display text-lg font-bold text-slate-800">
          404 — Gateway Route Not Found
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          This route code may have been removed or is unavailable.
        </p>
      </div>
    );
  }

  if (outcome.status === '404') {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 text-center">
        <h1 className="font-display text-4xl font-extrabold text-slate-900">404</h1>
        <p className="text-sm text-slate-500 mt-1">Not Found</p>
      </div>
    );
  }

  if (outcome.status === 'auto_safe_page') {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="max-w-lg mx-auto space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1D5CE6] text-white flex items-center justify-center mx-auto">
            <Smartphone className="w-7 h-7" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Official Utility &amp; Support App
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Manage your daily schedule, notifications, and customer support inquiries in one lightweight mobile companion.
          </p>
          <div className="pt-2">
            <span className="inline-block px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold">
              Version 2.4 · Verified Build
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (outcome.status === 'deliver_b') {
    const targetB = buildDestinationUrlWithParams(outcome.url);

    if (outcome.gateway.deliveryMode === 'iframe') {
      return (
        <div className="min-h-screen w-full bg-white">
          <iframe
            src={targetB}
            title={outcome.gateway.name || 'Gateway Content'}
            className="w-full h-screen border-0 block"
            allow="autoplay; fullscreen"
          />
        </div>
      );
    }

    if (outcome.gateway.deliveryMode === 'skeleton') {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-md mx-auto w-full p-8 space-y-4 animate-pulse">
            <div className="h-8 bg-slate-200 rounded-xl w-2/3" />
            <div className="h-40 bg-slate-100 rounded-2xl" />
            <div className="h-10 bg-blue-100 rounded-xl" />
          </div>
        </div>
      );
    }
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-6 text-xs text-slate-500">
      Opening destination...
    </div>
  );
};
