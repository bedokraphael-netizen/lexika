import { useMemo, useState } from 'preact/hooks';
import type { Rarity } from '../../domain/types';
import { RARITY_COLORS, RARITY_NAMES, RARITY_SHORT } from '../../domain/rarity';
import { recycleDuplicates, save, toast, update } from '../../state/store';
import { cacheTick } from '../../state/cards';
import { getCard } from '../../wiki/cache';
import { normalize } from '../../wiki/text';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { VirtualGrid } from '../components/VirtualGrid';
import { openSheet } from '../router';

const finePointer = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
type Sort = 'recent' | 'rarity' | 'alpha' | 'views' | 'dupes';
type Filter = 'all' | 'dupes' | 'shiny' | 'fav' | 'locked';

export function Collection() {
  const [view, setView] = useState<'cards' | 'folders'>('cards');
  const [rar, setRar] = useState<Rarity | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const [filter, setFilter] = useState<Filter>('all');
  const [folder, setFolder] = useState<string | null>(null);
  const col = save.value.col;
  const tick = cacheTick.value;


  const counts = useMemo(() => {
    const c = [0, 0, 0, 0, 0, 0];
    for (const id of Object.keys(col)) { const k = getCard(+id); if (k) c[k.rarity]++; }
    return c;
  }, [col, tick]);

  const items = useMemo(() => {
    const nq = normalize(q.trim());
    const out: number[] = [];
    for (const [k, o] of Object.entries(col)) {
      const id = +k; const c = getCard(id);
      if (!c) continue;
      if (rar != null && c.rarity !== rar) continue;
      if (folder != null && o.folder !== folder) continue;
      if (filter === 'dupes' && o.n < 2) continue;
      if (filter === 'shiny' && !o.shiny) continue;
      if (filter === 'fav' && !o.fav) continue;
      if (filter === 'locked' && !o.locked) continue;
      if (nq && !normalize(c.title).includes(nq) && !normalize(c.label).includes(nq)) continue;
      out.push(id);
    }
    const by: Record<Sort, (a: number, b: number) => number> = {
      recent: (a, b) => col[b].firstAt - col[a].firstAt,
      rarity: (a, b) => getCard(b)!.rarity - getCard(a)!.rarity || getCard(b)!.views - getCard(a)!.views,
      alpha: (a, b) => getCard(a)!.title.localeCompare(getCard(b)!.title, 'fr'),
      views: (a, b) => getCard(b)!.views - getCard(a)!.views,
      dupes: (a, b) => col[b].n - col[a].n,
    };
    return out.sort(by[sort]);
  }, [col, tick, rar, q, sort, filter, folder]);

  const dupes = useMemo(() => Object.values(col).reduce((a, o) => a + (o.locked ? 0 : o.n - 1), 0), [col]);
  const total = Object.keys(col).length;
  const loading = counts.reduce((a, b) => a + b, 0) < total;

  const recycleAll = () => {
    if (!dupes) return;
    if (!confirm(`Recycler ${dupes} doublon${dupes > 1 ? 's' : ''} non verrouillé${dupes > 1 ? 's' : ''} ? Tu gardes un exemplaire de chaque carte.`)) return;
    const { gain, k } = recycleDuplicates();
    toast(`${k} doublons recyclés : +${gain.toLocaleString('fr-FR')} WikiPièces`);
  };

  return (
    <section class="screen" aria-label="Collection">
      <div class="section-head">
        <h1 class="h1">Collection</h1>
        <div class="seg" role="group" aria-label="Affichage">
          <button aria-pressed={view === 'cards'} onClick={() => setView('cards')}>Cartes</button>
          <button aria-pressed={view === 'folders'} onClick={() => setView('folders')}>Dossiers</button>
        </div>
      </div>

      {view === 'folders' ? <Folders onOpen={(f) => { setFolder(f); setView('cards'); }} /> : (
        <>
          <div class="chips" role="group" aria-label="Rareté">
            <button class="chip" aria-pressed={rar === null} onClick={() => setRar(null)}>Toutes <small>{total}</small></button>
            {[5, 4, 3, 2, 1, 0].map((r) => (
              <button class="chip" style={{ '--c': RARITY_COLORS[r] }} aria-pressed={rar === r} onClick={() => setRar(rar === r ? null : (r as Rarity))} title={RARITY_NAMES[r]}>
                <i class="dot" />{RARITY_SHORT[r]} <small>{counts[r]}</small>
              </button>
            ))}
          </div>
          <div class="row wrap" style="margin:6px 0 16px">
            <label class="field grow" style="min-width:200px">
              <Icon name="search" />
              <input type="search" placeholder="Chercher dans ma collection" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Chercher dans ma collection" />
            </label>
            <select class="select" value={sort} onChange={(e) => setSort((e.target as HTMLSelectElement).value as Sort)} aria-label="Trier">
              <option value="recent">Récentes</option><option value="rarity">Rareté</option><option value="alpha">A → Z</option>
              <option value="views">Les plus lues</option><option value="dupes">Doublons</option>
            </select>
            <select class="select" value={filter} onChange={(e) => setFilter((e.target as HTMLSelectElement).value as Filter)} aria-label="Filtrer">
              <option value="all">Toutes</option><option value="dupes">Doublons</option><option value="shiny">Brillantes</option>
              <option value="fav">Favorites</option><option value="locked">Verrouillées</option>
            </select>
          </div>
          <div class="row wrap" style="margin-bottom:16px">
            <button class="btn small" onClick={() => openSheet({ kind: 'search' })}><Icon name="wiki" /> Catalogue Wikipédia</button>
            <button class="btn small" onClick={() => openSheet({ kind: 'forge' })}><Icon name="hammer" /> La Forge</button>
            <button class="btn small" disabled={!dupes} onClick={recycleAll}><Icon name="recycle" /> Recycler {dupes || ''} doublons</button>
            {folder != null && <button class="chip" aria-pressed="true" onClick={() => setFolder(null)}><Icon name="folder" /> {folder} ✕</button>}
            {loading && <span class="row dim"><span class="spinner" /> Synchronisation…</span>}
          </div>

          {total === 0 ? (
            <div class="empty"><h3>Ta collection est vide</h3><p>Ouvre ton premier booster : chaque carte est un vrai article de Wikipédia.</p></div>
          ) : items.length === 0 ? (
            <div class="empty"><h3>Aucune carte</h3><p>Aucune carte ne correspond à ces filtres.</p></div>
          ) : (
            <VirtualGrid items={items} minWidth={148} gap={16} extra={0} keyOf={(id) => id}
              render={(id, _i, w) => {
                const o = col[id]; const c = getCard(id);
                return (
                  <button class="tile" onClick={(e) => { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(); openSheet({ kind: 'card', id, rect: { x: b.x, y: b.y, w: b.width, h: b.height } }); }} aria-label={`${c?.title ?? ''}, ${o.n} exemplaire${o.n > 1 ? 's' : ''}`}>
                    <Card card={c} shiny={o.shiny > 0} px={w} tilt={finePointer} />
                    {o.n > 1 && <span class="count">×{o.n}</span>}
                    {o.locked && <span class="lock"><Icon name="lock" /></span>}
                  </button>
                );
              }} />
          )}
        </>
      )}
    </section>
  );
}

function Folders({ onOpen }: { onOpen: (f: string) => void }) {
  const s = save.value;
  const [name, setName] = useState('');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of Object.values(s.col)) if (o.folder) m.set(o.folder, (m.get(o.folder) ?? 0) + 1);
    return m;
  }, [s.col]);
  const add = (e: Event) => {
    e.preventDefault();
    const n = name.trim().slice(0, 40);
    if (!n || s.folders.includes(n)) return;
    update((x) => { x.folders.push(n); });
    setName('');
  };
  return (
    <div class="list">
      <form class="row" onSubmit={add}>
        <label class="field grow"><Icon name="folder" /><input placeholder="Nouveau dossier" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} aria-label="Nom du dossier" /></label>
        <button class="btn" type="submit" disabled={!name.trim()}>Créer</button>
      </form>
      {s.folders.length === 0 && <div class="empty"><h3>Aucun dossier</h3><p>Crée des dossiers pour ranger tes cartes par thème : sciences, histoire, voyages…</p></div>}
      {s.folders.map((f) => (
        <div class="mission" key={f}>
          <Icon name="folder" />
          <button class="grow" style="text-align:left;font-weight:700" onClick={() => onOpen(f)}>{f}</button>
          <span class="dim">{counts.get(f) ?? 0} cartes</span>
          <button class="icon-btn" aria-label={`Supprimer le dossier ${f}`} onClick={() => {
            if (!confirm(`Supprimer le dossier « ${f} » ? Les cartes restent dans ta collection.`)) return;
            update((x) => { x.folders = x.folders.filter((y) => y !== f); for (const o of Object.values(x.col)) if (o.folder === f) o.folder = ''; });
          }}><Icon name="close" /></button>
        </div>
      ))}
    </div>
  );
}
