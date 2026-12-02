import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageToCard, searchArticles, thumb } from '../src/wiki/api';
import { fetchJSON, NetworkError } from '../src/wiki/http';

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('pageToCard', () => {
  const base = { pageid: 42, ns: 0, title: 'Tour Eiffel', description: 'tour métallique', extract: 'La tour Eiffel est une tour.', thumbnail: { source: 'https://upload.wikimedia.org/a/500px-T.jpg', width: 500, height: 700 } };
  it('sums page views and derives rarity', () => {
    const c = pageToCard({ ...base, pageviews: { a: 100000, b: 50000, c: null } })!;
    expect(c.views).toBe(150000);
    expect(c.rarity).toBe(4);
    expect(c.image).toContain('500px');
    expect(c.imageH).toBe(700);
  });
  it('rejects disambiguation, missing and non-article pages', () => {
    expect(pageToCard({ ...base, pageprops: { disambiguation: '' } })).toBeNull();
    expect(pageToCard({ ...base, missing: true })).toBeNull();
    expect(pageToCard({ ...base, ns: 2 })).toBeNull();
  });
});

describe('searchArticles', () => {
  it('queries the official Action API and keeps the ranking order', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok({ query: { pages: [
      { pageid: 2, ns: 0, title: 'B', index: 2 },
      { pageid: 1, ns: 0, title: 'A', index: 1, thumbnail: { source: 'x', width: 1, height: 1 } },
      { pageid: 3, ns: 0, title: 'C (homonymie)', index: 3, pageprops: { disambiguation: '' } },
    ] } }));
    const r = await searchArticles('a');
    expect(r.map((h) => h.title)).toEqual(['A', 'B']);
    const url = new URL(String(spy.mock.calls[0][0]));
    expect(url.host).toBe('fr.wikipedia.org');
    expect(url.searchParams.get('origin')).toBe('*');
    expect(url.searchParams.get('gsrsearch')).toBe('a');
  });
});

describe('fetchJSON', () => {
  it('retries server errors then succeeds', async () => {
    const spy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(ok({ fine: true }));
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const r = await fetchJSON<{ fine: boolean }>('https://x.test', { retries: 2 });
    expect(r.fine).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it('does not retry client errors', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 404 }));
    await expect(fetchJSON('https://x.test')).rejects.toBeInstanceOf(NetworkError);
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('honours an abort signal', async () => {
    const ctrl = new AbortController(); ctrl.abort();
    await expect(fetchJSON('https://x.test', { signal: ctrl.signal })).rejects.toThrow();
  });
});

describe('thumb', () => {
  it('only ever requests a smaller standard bucket', () => {
    const src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/500px-X.jpg';
    expect(thumb(src, 200)).toContain('/250px-');
    expect(thumb(src, 900)).toContain('/500px-');
    expect(thumb('https://upload.wikimedia.org/wikipedia/commons/a/ab/X.svg', 100)).toContain('X.svg');
  });
});

describe('randomCards continuation', () => {
  it('completes page views for the same batch but never pulls a second random batch', async () => {
    const { randomCards } = await import('../src/wiki/api');
    const page = (id: number, pv?: Record<string, number>) => ({ pageid: id, ns: 0, title: `P${id}`, extract: 'x', thumbnail: { source: 's', width: 1, height: 1 }, ...(pv ? { pageviews: pv } : {}) });
    const spy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(ok({ continue: { pvipcontinue: 'P2', grncontinue: '0.5|0.5|0|0', continue: 'grncontinue||pageimages' }, query: { pages: [page(1, { a: 7000 }), page(2)] } }))
      .mockResolvedValueOnce(ok({ continue: { grncontinue: '0.6|0.6|0|0', continue: '-||' }, query: { pages: [page(1), page(2, { a: 50 })] } }))
      .mockResolvedValue(ok({ query: { pages: [page(3, { a: 1 })] } }));
    const cards = await randomCards();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(cards.map((c) => [c.id, c.views])).toEqual([[1, 7000], [2, 50]]);
  });
});
