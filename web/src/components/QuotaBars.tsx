import type { QuotaLevel, QuotaResult } from '../../../shared/types';
import { Card } from './Card';

const LEVEL: Record<QuotaLevel, { color: string; label: string; icon: string }> = {
  ok: { color: 'var(--status-good)', label: 'Healthy', icon: '●' },
  watch: { color: 'var(--status-warning)', label: 'Watch', icon: '▲' },
  critical: { color: 'var(--status-critical)', label: 'Near limit', icon: '■' },
  unknown: { color: 'var(--status-unknown)', label: 'Unknown', icon: '○' },
};

function QuotaRow({ quota, showRegion }: { quota: QuotaResult; showRegion: boolean }) {
  const level = LEVEL[quota.level];
  const width = Math.min(100, quota.percent ?? 0);
  return (
    <li className="py-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>
          {quota.label}
          {showRegion && <span className="ml-2 text-xs text-neutral-500">{quota.region}</span>}
        </span>
        <span className="flex items-center gap-1 whitespace-nowrap text-xs font-medium">
          <span style={{ color: level.color }} aria-hidden>
            {level.icon}
          </span>
          {quota.percent !== null ? `${quota.percent}%` : level.label}
        </span>
      </div>
      <div
        className="relative mt-1 h-5 overflow-hidden rounded bg-neutral-100 dark:bg-neutral-800"
        role="meter"
        aria-label={quota.label}
        aria-valuemin={0}
        aria-valuemax={quota.limit ?? 0}
        aria-valuenow={quota.used ?? 0}
      >
        <div className="h-full rounded" style={{ width: `${width}%`, background: level.color }} />
        <span className="absolute inset-y-0 left-2 flex items-center text-xs font-medium text-neutral-900 dark:text-neutral-100">
          {quota.used ?? '?'} / {quota.limit ?? '?'}
        </span>
      </div>
      {quota.error && (
        <p className="mt-1 text-xs text-neutral-500">
          {quota.error.accessDenied ? 'No permission to read this quota' : quota.error.code}
        </p>
      )}
    </li>
  );
}

/** Quota usage bars, most constrained first. Colour changes at 70% and 90%. */
export function QuotaBars({ quotas, showRegion }: { quotas: QuotaResult[]; showRegion: boolean }) {
  return (
    <Card title="Quota usage">
      <ul className="mb-2 flex flex-wrap gap-3 text-xs text-neutral-500">
        {(['ok', 'watch', 'critical'] as const).map((l) => (
          <li key={l} className="flex items-center gap-1">
            <span style={{ color: LEVEL[l].color }} aria-hidden>
              {LEVEL[l].icon}
            </span>
            {l === 'ok' ? 'Under 70%' : l === 'watch' ? '70% to 89%' : '90% or more'}
          </li>
        ))}
      </ul>
      {quotas.length === 0 ? (
        <p className="py-8 text-center text-sm text-neutral-500">No quota data.</p>
      ) : (
        <ul className="max-h-[28rem] divide-y divide-neutral-100 overflow-y-auto pr-1 dark:divide-neutral-800">
          {quotas.map((q) => (
            <QuotaRow key={`${q.id}:${q.region}`} quota={q} showRegion={showRegion} />
          ))}
        </ul>
      )}
    </Card>
  );
}
