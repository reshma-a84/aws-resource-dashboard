import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { ServiceSummary } from '../derive';
import { SERVICE_LABELS } from '../services';
import { Card } from './Card';

const SLOT_COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];

/** Donut of resources by service: the four largest services plus "Other". */
export function ServiceDonut({ services, total }: { services: ServiceSummary[]; total: number }) {
  const sorted = services.filter((s) => s.total > 0).sort((a, b) => b.total - a.total);
  const top = sorted.slice(0, 4).map((s, i) => ({ name: SERVICE_LABELS[s.service], value: s.total, color: SLOT_COLORS[i]! }));
  const rest = sorted.slice(4).reduce((n, s) => n + s.total, 0);
  const data = rest > 0 ? [...top, { name: 'Other', value: rest, color: 'var(--series-other)' }] : top;

  return (
    <Card title="Resources by service">
      {total === 0 ? (
        <p className="py-16 text-center text-sm text-neutral-500">No resources found in this view.</p>
      ) : (
        <div className="flex items-center gap-6">
          <div className="relative h-48 w-48 shrink-0">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="100%"
                  stroke="var(--surface)"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--grid)', borderRadius: 8 }}
                  itemStyle={{ color: 'var(--text-primary)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold">{total}</span>
              <span className="text-xs text-neutral-500">total</span>
            </div>
          </div>
          <ul className="space-y-1.5 text-sm">
            {data.map((d) => (
              <li key={d.name} className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm" style={{ background: d.color }} aria-hidden />
                <span className="w-28">{d.name}</span>
                <span className="font-medium">{d.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
