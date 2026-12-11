import type { DashboardView } from '../derive';

export function SummaryTiles({ totals }: { totals: DashboardView['totals'] }) {
  const tiles = [
    { label: 'Total resources', value: totals.total },
    { label: 'Active', value: totals.active },
    { label: 'Inactive / stopped', value: totals.inactive },
    { label: 'Quotas above 70%', value: totals.quotasAbove70, warn: totals.quotasAbove70 > 0 },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <div
          key={t.label}
          className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900"
        >
          <p className="text-sm text-neutral-500">{t.label}</p>
          <p className="mt-1 text-3xl font-semibold">
            {t.value}
            {t.warn && (
              <span className="ml-2 align-middle text-sm font-medium text-[var(--status-critical)]">▲ review</span>
            )}
          </p>
        </div>
      ))}
    </div>
  );
}
