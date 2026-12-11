/**
 * Small in-memory TTL cache with in-flight de-duplication: if two requests
 * ask for the same key while it is loading, both wait on one AWS call.
 */
export class TtlCache<T> {
  private readonly entries = new Map<string, { value: T; expiresAt: number }>();
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(private readonly now: () => number = Date.now) {}

  peek(key: string): T | undefined {
    const entry = this.entries.get(key);
    return entry && entry.expiresAt > this.now() ? entry.value : undefined;
  }

  async get(key: string, ttlMs: number, load: () => Promise<T>, force = false): Promise<{ value: T; cached: boolean }> {
    if (!force) {
      const hit = this.peek(key);
      if (hit !== undefined) return { value: hit, cached: true };
    }
    const pending = this.inFlight.get(key);
    if (pending) return { value: await pending, cached: false };

    const promise = load();
    this.inFlight.set(key, promise);
    try {
      const value = await promise;
      this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
      return { value, cached: false };
    } finally {
      this.inFlight.delete(key);
    }
  }
}
