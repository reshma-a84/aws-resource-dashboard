import type { ServiceSummary } from '../derive';
import { SERVICE_LABELS } from '../services';

function extraLine(s: ServiceSummary): string | undefined {
  if (s.service === 'ecs' && s.metrics.desiredTasks !== undefined) {
    return `${s.metrics.runningTasks ?? 0} of ${s.metrics.desiredTasks} desired tasks running`;
  }
  if (s.service === 'ec2' && s.metrics.standardOnDemandVcpus !== undefined) {
    return `${s.metrics.standardOnDemandVcpus} On-Demand vCPUs running`;
  }
  return undefined;
}

function ServiceCard({ s }: { s: ServiceSummary }) {
  const denied = s.errors.length > 0 && s.errors.every((e) => e.accessDenied);
  const types = Object.entries(s.byType);
  const extra = extraLine(s);
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold">{SERVICE_LABELS[s.service]}</h3>
        <span className="text-2xl font-semibold">{s.total}</span>
      </div>
      <p className="mt-1 text-xs text-neutral-500">
        {s.active} active · {s.inactive} inactive{s.other > 0 ? ` · ${s.other} other` : ''}
      </p>
      {types.length > 1 && (
        <p className="mt-1 text-xs text-neutral-500">{types.map(([t, n]) => `${n} ${t}`).join(', ')}</p>
      )}
      {extra && <p className="mt-1 text-xs text-neutral-500">{extra}</p>}
      {s.errors.length > 0 && (
        <p className="mt-2 text-xs font-medium text-[var(--status-critical)]" title={s.errors.map((e) => `${e.region}: ${e.message}`).join('\n')}>
          {denied ? 'No permission' : 'Error'} in {s.errors.map((e) => e.region).join(', ')}
        </p>
      )}
    </div>
  );
}

export function ServiceCards({ services }: { services: ServiceSummary[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      {services.map((s) => (
        <ServiceCard key={s.service} s={s} />
      ))}
    </div>
  );
}
