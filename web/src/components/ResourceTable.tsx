import { useMemo, useState } from 'react';
import type { ResourceItem, ResourceStatus, ServiceId } from '../../../shared/types';
import { SERVICE_IDS } from '../../../shared/types';
import { SERVICE_LABELS } from '../services';
import { Card } from './Card';

const MAX_ROWS = 250;

const STATUS_STYLE: Record<ResourceStatus, string> = {
  active: 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  inactive: 'bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200',
  other: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
};

/** Searchable list of every resource in the current view. */
export function ResourceTable({ items }: { items: ResourceItem[] }) {
  const [query, setQuery] = useState('');
  const [service, setService] = useState<ServiceId | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => service === 'all' || i.service === service)
      .filter((i) => !q || [i.name, i.id, i.type, i.region, i.state].some((v) => v?.toLowerCase().includes(q)))
      .sort((a, b) => a.service.localeCompare(b.service) || (a.name ?? a.id).localeCompare(b.name ?? b.id));
  }, [items, query, service]);

  const control = 'rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';

  return (
    <Card title="Resource details">
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          type="search"
          placeholder="Search name, ID, region or state"
          aria-label="Search resources"
          className={`${control} min-w-0 flex-1`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label="Filter by service" className={control} value={service} onChange={(e) => setService(e.target.value as ServiceId | 'all')}>
          <option value="all">All services</option>
          {SERVICE_IDS.map((s) => (
            <option key={s} value={s}>
              {SERVICE_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="max-h-[28rem] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-white text-xs text-neutral-500 dark:bg-neutral-900">
            <tr>
              <th className="py-2 pr-3 font-medium">Name</th>
              <th className="py-2 pr-3 font-medium">Service</th>
              <th className="py-2 pr-3 font-medium">ID</th>
              <th className="py-2 pr-3 font-medium">Region</th>
              <th className="py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {filtered.slice(0, MAX_ROWS).map((i) => (
              <tr key={`${i.service}:${i.region}:${i.type}:${i.id}`}>
                <td className="py-1.5 pr-3">{i.name ?? '—'}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">
                  {SERVICE_LABELS[i.service]} <span className="text-xs text-neutral-500">{i.type}</span>
                </td>
                <td className="max-w-48 truncate py-1.5 pr-3 font-mono text-xs" title={i.id}>
                  {i.id}
                </td>
                <td className="py-1.5 pr-3 whitespace-nowrap">{i.region}</td>
                <td className="py-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${STATUS_STYLE[i.status]}`}>{i.state}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="py-8 text-center text-sm text-neutral-500">No matching resources.</p>}
      </div>
      <p className="mt-2 text-xs text-neutral-500">
        Showing {Math.min(filtered.length, MAX_ROWS)} of {filtered.length}
        {filtered.length > MAX_ROWS ? ' (refine the search to see more)' : ''}
      </p>
    </Card>
  );
}
