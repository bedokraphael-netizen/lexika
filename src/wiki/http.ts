/** Network layer: timeouts, retries with backoff, a concurrency cap and typed errors. */

export class NetworkError extends Error {
  constructor(message: string, readonly retryable: boolean, readonly status?: number) {
    super(message);
    this.name = 'NetworkError';
  }
}

const MAX_PARALLEL = 4;
let active = 0;
const queue: Array<() => void> = [];

async function slot<T>(job: () => Promise<T>): Promise<T> {
  if (active >= MAX_PARALLEL) await new Promise<void>((r) => queue.push(r));
  active++;
  try {
    return await job();
  } finally {
    active--;
    queue.shift()?.();
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface FetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  retries?: number;
}

export async function fetchJSON<T>(url: string, opts: FetchOptions = {}): Promise<T> {
  const { signal, timeoutMs = 12000, retries = 3 } = opts;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      return await slot(async () => {
        const ctrl = new AbortController();
        const onAbort = () => ctrl.abort();
        signal?.addEventListener('abort', onAbort, { once: true });
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
          if (!res.ok) throw new NetworkError(`HTTP ${res.status}`, res.status === 429 || res.status >= 500, res.status);
          return (await res.json()) as T;
        } finally {
          clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
        }
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      lastErr = e;
      const retryable = !(e instanceof NetworkError) || e.retryable;
      if (!retryable || attempt === retries) break;
      await sleep(400 * 2 ** attempt + Math.random() * 250);
    }
  }
  if (lastErr instanceof NetworkError) throw lastErr;
  throw new NetworkError(navigator.onLine === false ? 'Hors ligne' : 'Réseau indisponible', true);
}
