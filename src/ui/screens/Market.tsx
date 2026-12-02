import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Auction } from '../../domain/types';
import { RARITY_COLORS, RARITY_NAMES } from '../../domain/rarity';
import { save, toast } from '../../state/store';
import { minBid, placeBid, tickMarket } from '../../state/market';
import { cardOf } from '../../state/cards';
import { fillPools } from '../../wiki/pools';
import { normalize } from '../../wiki/text';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { openSheet } from '../router';

const left = (ms: number) => {
  if (ms <= 0) return 'Terminée';
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : m ? `${m} min ${String(s).padStart(2, '0')}` : `${s} s`;
};

export function Market() {
  const [view, setView] = useState<'all' | 'mine'>('all');
  const [sort, setSort] = useState<'end' | 'price' | 'rarity'>('end');
  const [q, setQ] = useState('');
  const [now, setNow] = useState(Date.now());
  const m = save.value.market;

  useEffect(() => {
    void fillPools().then(() => tickMarket());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const list = useMemo(() => {
    const nq = normalize(q.trim());
    let a = m.auctions.filter((x) => (view === 'mine' ? x.leader === 'me' || x.myBid > 0 : true));
    if (nq) a = a.filter((x) => normalize(cardOf(x.cardId)?.title ?? '').includes(nq));
    const by = { end: (x: Auction, y: Auction) => x.endsAt - y.endsAt, price: (x: Auction, y: Auction) => y.price - x.price, rarity: (x: Auction, y: Auction) => (cardOf(y.cardId)?.rarity ?? 0) - (cardOf(x.cardId)?.rarity ?? 0) };
    return [...a].sort(by[sort]);
  }, [m.auctions, view, sort, q]);

  return (
    <section class="screen" aria-label="Marché">
      <div class="section-head">
        <h1 class="h1">Marché</h1>
        <div class="seg" role="group" aria-label="Vue">
          <button aria-pressed={view === 'all'} onClick={() => setView('all')}>Toutes</button>
          <button aria-pressed={view === 'mine'} onClick={() => setView('mine')}>Mon activité</button>
        </div>
      </div>
      <div class="row wrap" style="margin-bottom:16px">
        <label class="field grow" style="min-width:200px"><Icon name="search" /><input type="search" placeholder="Chercher une carte" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Chercher une enchère" /></label>
        <select class="select" value={sort} onChange={(e) => setSort((e.target as HTMLSelectElement).value as typeof sort)} aria-label="Trier">
          <option value="end">Fin proche</option><option value="price">Prix</option><option value="rarity">Rareté</option>
        </select>
      </div>

      {view === 'mine' && m.listings.length > 0 && (
        <div class="section">
          <h2 class="h2" style="margin-bottom:10px">Mes ventes</h2>
          <div class="list">{m.listings.map((l) => {
            const c = cardOf(l.cardId);
            return (
              <div class="auction glass" key={l.key}>
                <Card card={c} shiny={l.shiny} px={76} />
                <div class="meta"><b>{c?.title ?? '…'}</b><span class="dim">En vente · {left(l.endsAt - now)}</span></div>
                <div class="price"><b>{l.price.toLocaleString('fr-FR')}</b></div>
              </div>
            );
          })}</div>
        </div>
      )}

      <div class="section">
        <h2 class="h2" style="margin-bottom:10px">Enchères en cours</h2>
        {list.length === 0 ? (
          <div class="empty">{m.auctions.length === 0 ? <><span class="spinner" style="display:inline-block" /><p>Les vendeurs installent leurs stands…</p></> : <p>Aucune enchère ici pour l’instant.</p>}</div>
        ) : (
          <div class="list">{list.map((a) => <AuctionRow a={a} now={now} key={a.key} />)}</div>
        )}
      </div>
    </section>
  );
}

function AuctionRow({ a, now }: { a: Auction; now: number }) {
  const c = cardOf(a.cardId);
  const min = minBid(a.price, a.bids);
  const mine = a.leader === 'me';
  const bid = () => {
    const err = placeBid(a.key, min);
    toast(err ?? `Offre de ${min.toLocaleString('fr-FR')} placée`);
  };
  return (
    <div class="auction glass">
      <button onClick={() => openSheet({ kind: 'card', id: a.cardId })} aria-label={`Voir ${c?.title ?? 'la carte'}`}><Card card={c} px={76} /></button>
      <div class="meta">
        <b>{c?.title ?? '…'}</b>
        <span style={{ color: c ? RARITY_COLORS[c.rarity] : undefined, fontWeight: 700, fontSize: '13px' }}>{c ? RARITY_NAMES[c.rarity] : ''}</span>
        <div class="dim" style="font-size:13px">{a.bids} offre{a.bids > 1 ? 's' : ''} · {mine ? 'Tu mènes' : a.leader ? `Meilleure : ${a.leader}` : `Vendeur : ${a.seller}`}</div>
        <div class="dim row" style="font-size:13px;gap:4px"><Icon name="clock" />{left(a.endsAt - now)}</div>
      </div>
      <div class="price">
        <div class="row" style="justify-content:flex-end;gap:6px"><span class="coin" /><b>{a.price.toLocaleString('fr-FR')}</b></div>
        <button class={`btn small ${mine ? '' : 'primary'}`} style="margin-top:8px" disabled={mine} onClick={bid}>{mine ? 'En tête' : `Miser ${min.toLocaleString('fr-FR')}`}</button>
      </div>
    </div>
  );
}
