import React, { useState } from 'react';
import { Copy, Plus } from 'lucide-react';
import { VisitLog } from '../types';

interface TrafficLogsTableProps {
  logs: VisitLog[];
  onCopyIp: (ip: string) => void;
  onSimulateSample: () => void;
  isSimulating: boolean;
}

export const TrafficLogsTable: React.FC<TrafficLogsTableProps> = ({
  logs,
  onCopyIp,
  onSimulateSample,
  isSimulating,
}) => {
  const [filterDecision, setFilterDecision] = useState<'ALL' | 'ALLOWED' | 'CRAWLER'>('ALL');

  const filteredLogs = logs.filter((item) => {
    if (filterDecision === 'ALLOWED') return item.decisionType === 'allow';
    if (filterDecision === 'CRAWLER') return item.decisionType !== 'allow';
    return true;
  });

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
            Real-time GeoIP, device OS, ISP/datacenter detection, and crawler diagnostics across your generated links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            onClick={onSimulateSample}
            disabled={isSimulating}
            className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isSimulating ? 'Simulating...' : 'Simulate Sample Traffic'}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-3 px-4">Time</th>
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
                <td colSpan={7} className="py-14 px-6 text-center text-slate-500">
                  <p className="font-semibold text-slate-800 text-sm">
                    No visitor telemetry logs recorded yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    When visitors or crawlers open your generated link (?c=...), GeoIP, ISP, and diagnostic decisions appear here in real time.
                  </p>
                </td>
              </tr>
            ) : (
              filteredLogs.map((log, idx) => {
                const isBotOrBlocked = log.decisionType !== 'allow';
                return (
                  <tr
                    key={log.id || `${log.campaignId}-${idx}`}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatTimestamp(log)}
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
