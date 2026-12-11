import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ServiceSummary } from '../derive';
import { SERVICE_SHORT } from '../services';
import { Card } from './Card';

const SERIES = [
  { key: 'active', label: 'Active', color: 'var(--series-1)' },
  { key: 'inactive', label: 'Inactive', color: 'var(--series-2)' },
  { key: 'other', label: 'Other state', color: 'var(--series-other)' },
] as const;

/** Stacked bar per service so stopped or unused resources stand out. */
export function ActiveBar({ services }: { services: ServiceSummary[] }) {
  const data = services
    .filter((s) => s.total > 0)
    .map((s) => ({ name: SERVICE_SHORT[s.service], active: s.active, inactive: s.inactive, other: s.other }));

  return (
    <Card title="Active vs inactive by service">
      <ul className="mb-2 flex gap-4 text-xs text-neutral-600 dark:text-neutral-400">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ background: s.color }} aria-hidden />
            {s.label}
          </li>
        ))}
      </ul>
      {data.length === 0 ? (
        <p className="py-16 text-center text-sm text-neutral-500">No resources found in this view.</p>
      ) : (
        <div className="h-48">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barCategoryGap="25%">
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: 'var(--grid)', opacity: 0.4 }}
                contentStyle={{ background: 'var(--surface)', border: '1px solid var(--grid)', borderRadius: 8 }}
                labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
              />
              {SERIES.map((s, i) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  stackId="status"
                  fill={s.color}
                  stroke="var(--surface)"
                  strokeWidth={1}
                  radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
