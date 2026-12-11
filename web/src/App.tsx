import { useMemo, useState } from 'react';
import { ActiveBar } from './components/ActiveBar';
import { ConnectionBanner } from './components/ConnectionBanner';
import { Header } from './components/Header';
import { QuotaBars } from './components/QuotaBars';
import { ResourceTable } from './components/ResourceTable';
import { ServiceCards } from './components/ServiceCards';
import { ServiceDonut } from './components/ServiceDonut';
import { SummaryTiles } from './components/SummaryTiles';
import { ALL_REGIONS, buildView } from './derive';
import { useDashboard, useNow } from './hooks/useDashboard';
import { useTheme } from './hooks/useTheme';

export default function App() {
  const { config, snapshot, loading, error, refresh } = useDashboard();
  const [region, setRegion] = useState(ALL_REGIONS);
  const theme = useTheme();
  const now = useNow();

  const view = useMemo(() => (snapshot ? buildView(snapshot, region) : undefined), [snapshot, region]);

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <Header
          regions={config?.regions ?? snapshot?.regions ?? []}
          region={region}
          onRegion={setRegion}
          generatedAt={snapshot?.generatedAt}
          now={now}
          loading={loading}
          onRefresh={refresh}
          theme={theme.choice}
          onTheme={theme.next}
        />

        {error && (
          <div role="alert" className="rounded-xl border border-[var(--status-critical)] p-4 text-sm">
            Could not reach the local API ({error}). Is <code className="font-mono">npm run dev</code> running?
          </div>
        )}

        {snapshot && <ConnectionBanner account={snapshot.account} />}

        {!snapshot && loading && <p className="py-24 text-center text-neutral-500">Reading your AWS account…</p>}

        {view && snapshot?.account.connected && (
          <>
            <SummaryTiles totals={view.totals} />
            <div className="grid gap-6 lg:grid-cols-2">
              <ServiceDonut services={view.services} total={view.totals.total} />
              <ActiveBar services={view.services} />
            </div>
            <ServiceCards services={view.services} />
            <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
              <QuotaBars quotas={view.quotas} showRegion={region === ALL_REGIONS} />
              <ResourceTable items={view.items} />
            </div>
          </>
        )}

        <footer className="pt-4 text-xs text-neutral-500">
          Read-only. Data comes from the local API on this computer; the page never holds AWS credentials.
        </footer>
      </main>
    </div>
  );
}
