import React, { useMemo, useState } from 'react';
import { Copy, Plus } from 'lucide-react';
import { Campaign, Gateway, VisitLog } from '../types';

interface TrafficLogsTableProps {
  logs: VisitLog[];
  campaigns: Campaign[];
  gateways: Gateway[];
  selectedLinkFilter: string;
  onSelectLinkFilter: (filterValue: string) => void;
  onCopyIp: (ip: string) => void;
  onSimulateSample: (selectedLinkFilter: string) => void;
  isSimulating: boolean;
}

export const TrafficLogsTable: React.FC<TrafficLogsTableProps> = ({
  logs,
  campaigns,
  gateways,
  selectedLinkFilter,
  onSelectLinkFilter,
  onCopyIp,
  onSimulateSample,
  isSimulating,
}) => {
  const [filterDecision, setFilterDecision] = useState<'ALL' | 'ALLOWED' | 'CRAWLER'>('ALL');

  const { supportOptions, gatewayOptions, extraOptions, campaignMap, gatewayMap } = useMemo(() => {
    const cMap = new Map<string, Campaign>();
    campaigns.forEach((c) => cMap.set(c.id, c));

    const gMap = new Map<string, Gateway>();
    gateways.forEach((g) => gMap.set(g.id, g));

    const sOpts = campaigns.map((c) => ({
      value: `support:${c.id}`,
      label: `Support ?c=${c.id} (${c.campaignName || 'Untitled'})`,
    }));

    const gOpts = gateways.map((g) => ({
      value: `gateway:${g.id}`,
      label: `Gateway ?g=${g.id} (${g.name || g.id})`,
    }));

    const extras: { value: string; label: string }[] = [];
    const seenExtras = new Set<string>();
    logs.forEach((log) => {
      const cid = log.campaignId;
      if (!cid) return;
      const cleanGwCode = cid.startsWith('gw_') ? cid.slice(3) : cid;
      const isKnownSupport = cMap.has(cid);
      const isKnownGateway = gMap.has(cid) || (cid.startsWith('gw_') && gMap.has(cleanGwCode));
      if (!isKnownSupport && !isKnownGateway && !seenExtras.has(cid)) {
        seenExtras.add(cid);
        extras.push({
          value: `raw:${cid}`,
          label: cid.startsWith('gw_') ? `Gateway ?g=${cleanGwCode}` : cid,
        });
      }
    });

    return {
      supportOptions: sOpts,
      gatewayOptions: gOpts,
      extraOptions: extras,
      campaignMap: cMap,
      gatewayMap: gMap,
    };
  }, [campaigns, gateways, logs]);

  const effectiveFilter = useMemo(() => {
    if (selectedLinkFilter === 'ALL') return 'ALL';
    const allValues = new Set([
      ...supportOptions.map((o) => o.value),
      ...gatewayOptions.map((o) => o.value),
      ...extraOptions.map((o) => o.value),
    ]);
    return allValues.has(selectedLinkFilter) ? selectedLinkFilter : selectedLinkFilter;
  }, [selectedLinkFilter, supportOptions, gatewayOptions, extraOptions]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (effectiveFilter !== 'ALL') {
        if (effectiveFilter.startsWith('support:')) {
          const targetId = effectiveFilter.slice('support:'.length);
          if (item.campaignId !== targetId) return false;
        } else if (effectiveFilter.startsWith('gateway:')) {
          const targetCode = effectiveFilter.slice('gateway:'.length);
          if (item.campaignId !== targetCode && item.campaignId !== `gw_${targetCode}`) {
            return false;
          }
        } else if (effectiveFilter.startsWith('raw:')) {
          const rawId = effectiveFilter.slice('raw:'.length);
          if (item.campaignId !== rawId) return false;
        } else if (item.campaignId !== effectiveFilter) {
          return false;
        }
      }

      if (filterDecision === 'ALLOWED') return item.decisionType === 'allow';
      if (filterDecision === 'CRAWLER') return item.decisionType !== 'allow';
      return true;
    });
  }, [logs, effectiveFilter, filterDecision]);

  const resolveLinkDisplay = (log: VisitLog) => {
    const cid = log.campaignId || 'unknown';
    const gwCandidate = gatewayMap.get(cid) || (cid.startsWith('gw_') ? gatewayMap.get(cid.slice(3)) : undefined);
    if (gwCandidate || cid.startsWith('gw_')) {
      const code = gwCandidate ? gwCandidate.id : cid.slice(3);
      return {
        badge: `?g=${code}`,
        sublabel: gwCandidate ? gwCandidate.name || code : code,
        isGateway: true,
      };
    }

    const campCandidate = campaignMap.get(cid);
    return {
      badge: `?c=${cid}`,
      sublabel: campCandidate ? campCandidate.campaignName || cid : cid,
      isGateway: false,
    };
  };

  const formatTimestamp = (log: VisitLog): string => {
    if (log.timestampMs) {
      return new Date(log.timestampMs).toLocaleTimeString([], {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    }
    const ts = log.timestamp as { toMillis?: () => number; seconds?: number } | number | undefined;
    if (typeof ts === 'number') {
      return new Date(ts).toLocaleTimeString([], {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    }
    if (ts && typeof ts === 'object') {
      if (typeof ts.toMillis === 'function') {
        return new Date(ts.toMillis()).toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
      }
      if (typeof ts.seconds === 'number') {
        return new Date(ts.seconds * 1000).toLocaleTimeString([], {
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
      }
    }
    return '--:--:--';
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display font-bold text-slate-900 text-base">
              Visitor Traffic &amp; Bot/ISP Telemetry
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              <span>Live Stream</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time GeoIP, device OS, ISP/datacenter detection, and crawler diagnostics separated by each generated link or gateway route.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter logs by link or gateway route"
            value={effectiveFilter}
            onChange={(e) => onSelectLinkFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-blue-50/70 border border-blue-200 text-slate-800 font-semibold rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D5CE6] max-w-[260px]"
          >
            <option value="ALL">All Links (?c= &amp; ?g=)</option>
            {supportOptions.length > 0 && (
              <optgroup label="Generated Support Links">
                {supportOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            )}
            {gatewayOptions.length > 0 && (
              <optgroup label="Gateway & A/B Routes">
                {gatewayOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            )}
            {extraOptions.length > 0 && (
              <optgroup label="Other Logged Links">
                {extraOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'ALLOWED', label: 'Target Flow' },
                { id: 'CRAWLER', label: 'Crawler / DC' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterDecision(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterDecision === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onSimulateSample(effectiveFilter)}
            disabled={isSimulating}
            className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isSimulating ? 'Simulating...' : 'Simulate Sample Traffic'}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[920px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-3 px-4">Time</th>
              <th className="py-3 px-4">Link / Route</th>
              <th className="py-3 px-4">Geo</th>
              <th className="py-3 px-4">Visitor</th>
              <th className="py-3 px-4">IP Address</th>
              <th className="py-3 px-4">Network</th>
              <th className="py-3 px-4">Decision</th>
              <th className="py-3 px-4">Diagnostic Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 px-6 text-center text-slate-500">
                  <p className="font-semibold text-slate-800 text-sm">
                    No visitor telemetry logs recorded for this filter yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    When visitors or crawlers open your generated link (?c=... or ?g=...), GeoIP, ISP, and diagnostic decisions appear here separated by route.
                  </p>
                </td>
              </tr>
            ) : (
              filteredLogs.map((log, idx) => {
                const isBotOrBlocked = log.decisionType !== 'allow';
                const linkMeta = resolveLinkDisplay(log);

                return (
                  <tr
                    key={log.id || `${log.campaignId}-${idx}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatTimestamp(log)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span
                          className={`font-mono text-xs font-bold ${
                            linkMeta.isGateway ? 'text-indigo-700' : 'text-[#1D5CE6]'
                          }`}
                        >
                          {linkMeta.badge}
                        </span>
                        <span
                          className="text-[11px] text-slate-500 max-w-[160px] truncate"
                          title={linkMeta.sublabel}
                        >
                          {linkMeta.sublabel}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                        <span className="text-base leading-none">{log.flag || '🌐'}</span>
                        <span>{log.country || 'Unknown'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      <span className="font-medium text-slate-800">{log.deviceType}</span>
                      <span className="text-slate-400"> / {log.os} · </span>
                      <span className="font-mono text-slate-500">{log.maskedIp}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <code className="text-slate-700 font-mono text-[11px] max-w-[160px] truncate">
                          {log.ip}
                        </code>
                        <button
                          type="button"
                          onClick={() => onCopyIp(log.ip)}
                          title="Copy IP address"
                          aria-label="Copy IP address"
                          className="p-1 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-medium ${
                          isBotOrBlocked ? 'text-amber-700' : 'text-slate-700'
                        }`}
                      >
                        {log.networkLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          isBotOrBlocked ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {log.decision}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 text-slate-600 text-xs max-w-xs truncate"
                      title={log.reason}
                    >
                      {log.reason}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
