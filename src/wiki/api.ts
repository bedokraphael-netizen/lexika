/** Official Wikipedia (fr) APIs: Action API for pages, REST metrics API for most-read lists. */
import { fetchJSON, type FetchOptions } from './http';
import { cardBlurb, isSensitive } from './text';
import { deriveStats, rarityFromViews } from '../domain/rarity';
import type { CardData } from '../domain/types';

const ACTION = 'https://fr.wikipedia.org/w/api.php';
const METRICS = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/top/fr.wikipedia/all-access';

const CARD_PROPS: Record<string, string> = {
  action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1',
  prop: 'pageimages|description|extracts|pageviews|pageprops',
  piprop: 'thumbnail', pithumbsize: '500', exintro: '1', explaintext: '1', exlimit: '20',
  pvipdays: '60', ppprop: 'disambiguation',
};

interface ApiPage {
  pageid?: number; ns?: number; title: string; missing?: boolean; invalid?: boolean;
  description?: string; extract?: string;
  thumbnail?: { source: string; width: number; height: number };
  pageviews?: Record<string, number | null>;
  pageprops?: Record<string, string>;
  index?: number;
}
interface ApiResponse { query?: { pages?: ApiPage[] }; continue?: Record<string, string> }

export interface SearchHit { id: number; title: string; label: string; image: string; sensitive: boolean }

const url = (params: Record<string, string>) => ACTION + '?' + new URLSearchParams(params).toString();

/** Runs a query and follows `continue` until every prop has delivered (pageviews and extracts paginate). */
async function queryPages(params: Record<string, string>, opts?: FetchOptions): Promise<ApiPage[]> {
  const byKey = new Map<string, ApiPage>();
  let cont: Record<string, string> = {};
  for (let i = 0; i < 6; i++) {
    const res = await fetchJSON<ApiResponse>(url({ ...params, ...cont }), opts);
    for (const p of res.query?.pages ?? []) {
      const key = String(p.pageid ?? p.title);
      const prev = byKey.get(key);
      byKey.set(key, prev ? { ...prev, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) } : p);
    }
    if (!res.continue) break;
    // follow prop continuations (page views, extracts…) for this batch only; a generator
    // continuation alone would fetch a *new* batch of pages, which we never want here
    const propKeys = Object.keys(res.continue).filter((k) => k !== 'continue' && !/^g[a-z]*continue$|^gsroffset$/.test(k));
    if (!propKeys.length) break;
    cont = res.continue;
  }
  return [...byKey.values()];
}

export function pageToCard(p: ApiPage, now = Date.now()): CardData | null {
  if (!p.pageid || p.missing || p.invalid || p.ns !== 0 || (p.pageprops && 'disambiguation' in p.pageprops)) return null;
  const views = Object.values(p.pageviews ?? {}).reduce<number>((a, v) => a + (v ?? 0), 0);
  const extract = (p.extract ?? '').trim();
  const stats = deriveStats(views, extract.length, p.pageid);
  return {
    id: p.pageid,
    title: p.title,
    label: p.description ?? '',
    extract: extract.slice(0, 1400),
    image: p.thumbnail?.source ?? '',
    imageW: p.thumbnail?.width ?? 0,
    imageH: p.thumbnail?.height ?? 0,
    views,
    rarity: rarityFromViews(views),
    ...stats,
    fetchedAt: now,
  };
}

const chunk = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function getCardsByIds(ids: number[], opts?: FetchOptions): Promise<CardData[]> {
  const out: CardData[] = [];
  for (const part of chunk(ids, 20)) {
    const pages = await queryPages({ ...CARD_PROPS, pageids: part.join('|') }, opts);
    for (const p of pages) { const c = pageToCard(p); if (c) out.push(c); }
  }
  return out;
}

export async function getCardsByTitles(titles: string[], opts?: FetchOptions): Promise<CardData[]> {
  const out: CardData[] = [];
  for (const part of chunk(titles, 20)) {
    const pages = await queryPages({ ...CARD_PROPS, titles: part.join('|') }, opts);
    for (const p of pages) { const c = pageToCard(p); if (c) out.push(c); }
  }
  return out;
}

/** Twenty random articles with all card data in a single round trip. */
export async function randomCards(opts?: FetchOptions): Promise<CardData[]> {
  const pages = await queryPages({ ...CARD_PROPS, generator: 'random', grnnamespace: '0', grnlimit: '20' }, opts);
  return pages.map((p) => pageToCard(p)).filter((c): c is CardData => !!c);
}

/**
 * Articles of one portal, with full card data. 'random' gives a fresh random sample;
 * 'popular' walks the most linked-to articles from `offset` (mostly higher rarities).
 */
export async function portalCards(template: string, sort: 'random' | 'popular', offset = 0, opts?: FetchOptions): Promise<CardData[]> {
  const pages = await queryPages({
    ...CARD_PROPS, generator: 'search', gsrsearch: `hastemplate:"${template}"`, gsrnamespace: '0', gsrlimit: '20',
    gsrsort: sort === 'random' ? 'random' : 'incoming_links_desc', ...(sort === 'popular' ? { gsroffset: String(offset) } : {}),
  }, opts);
  return pages.map((p) => pageToCard(p)).filter((c): c is CardData => !!c);
}

/** Thumbnail URLs for a list of article titles (one request), in the given order. */
export async function pictureUrls(titles: string[], width = 500, opts?: FetchOptions): Promise<string[]> {
  const res = await fetchJSON<ApiResponse & { query?: { redirects?: { from: string; to: string }[] } }>(url({
    action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1',
    prop: 'pageimages', piprop: 'thumbnail', pithumbsize: String(width), titles: titles.slice(0, 50).join('|'),
  }), opts);
  const alias = new Map((res.query?.redirects ?? []).map((r) => [r.from, r.to]));
  const byTitle = new Map((res.query?.pages ?? []).map((p) => [p.title, p.thumbnail?.source ?? '']));
  return titles.map((t) => byTitle.get(alias.get(t) ?? t) ?? '').filter(Boolean);
}

/** Full-text search across all French Wikipedia articles, light payload for instant results. */
export async function searchArticles(q: string, opts?: FetchOptions): Promise<SearchHit[]> {
  const res = await fetchJSON<ApiResponse>(url({
    action: 'query', format: 'json', formatversion: '2', origin: '*',
    generator: 'search', gsrsearch: q, gsrlimit: '24', gsrnamespace: '0',
    prop: 'pageimages|description|pageprops', piprop: 'thumbnail', pithumbsize: '250', ppprop: 'disambiguation',
  }), { ...opts, retries: 1 });
  return (res.query?.pages ?? [])
    .filter((p) => p.pageid && !(p.pageprops && 'disambiguation' in p.pageprops))
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({ id: p.pageid!, title: p.title, label: p.description ?? '', image: p.thumbnail?.source ?? '', sensitive: isSensitive(p.title, p.description ?? '', '') }));
}

/** Titles of the 1000 most-read articles of a month (popular pool for high rarities). */
export async function topTitles(year: number, month: number, opts?: FetchOptions): Promise<string[]> {
  const mm = String(month).padStart(2, '0');
  const res = await fetchJSON<{ items?: { articles: { article: string }[] }[] }>(`${METRICS}/${year}/${mm}/all-days`, opts);
  return (res.items?.[0]?.articles ?? [])
    .map((a) => a.article.replace(/_/g, ' '))
    .filter((t) => !/^[^ :]+:/.test(t) && t !== '-' && t !== 'Wikipédia:Accueil principal');
}

/** Titles of one day's most-read list, ranks `from`..`to` (mid-popularity articles). */
export async function topTitlesOfDay(d: Date, from: number, to: number, opts?: FetchOptions): Promise<string[]> {
  const p = (n: number) => String(n).padStart(2, '0');
  const res = await fetchJSON<{ items?: { articles: { article: string }[] }[] }>(`${METRICS}/${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`, opts);
  return (res.items?.[0]?.articles ?? []).slice(from, to)
    .map((a) => a.article.replace(/_/g, ' '))
    .filter((t) => !/^[^ :]+:/.test(t));
}

/** Wikimedia thumbnails come in fixed buckets; only ever ask for a smaller one than we have. */
const BUCKETS = [120, 250, 330, 500, 960];
export function thumb(src: string, width: number): string {
  const m = src.match(/\/(\d+)px-[^/]+$/);
  if (!m) return src;
  const have = Number(m[1]);
  const want = BUCKETS.find((b) => b >= width) ?? have;
  return want < have ? src.replace(`/${have}px-`, `/${want}px-`) : src;
}

export const articleUrl = (title: string) => 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));
export { cardBlurb };
