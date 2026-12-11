import { ALL_REGIONS, timeAgo } from '../derive';
import type { ThemeChoice } from '../hooks/useTheme';

interface Props {
  regions: string[];
  region: string;
  onRegion: (region: string) => void;
  generatedAt?: string;
  now: number;
  loading: boolean;
  onRefresh: () => void;
  theme: ThemeChoice;
  onTheme: () => void;
}

const THEME_LABEL: Record<ThemeChoice, string> = { system: 'Theme: auto', light: 'Theme: light', dark: 'Theme: dark' };

export function Header({ regions, region, onRegion, generatedAt, now, loading, onRefresh, theme, onTheme }: Props) {
  const control =
    'rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold tracking-widest text-[var(--series-2)]">AWS</p>
        <h1 className="text-2xl font-semibold">Resource Dashboard</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-neutral-500" aria-live="polite">
          {loading ? 'Loading…' : generatedAt ? `Updated ${timeAgo(generatedAt, now)}` : ''}
        </span>
        <label className="sr-only" htmlFor="region">
          Region
        </label>
        <select id="region" className={control} value={region} onChange={(e) => onRegion(e.target.value)}>
          <option value={ALL_REGIONS}>All regions</option>
          {regions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <button type="button" className={control} onClick={onTheme}>
          {THEME_LABEL[theme]}
        </button>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="rounded-lg bg-[var(--series-1)] px-4 py-1.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
    </header>
  );
}
