import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { RARITY_COLORS, RARITY_NAMES, RECYCLE_VALUE, formatViews } from '../../domain/rarity';
import { recycle, save, setOwned, toast, toggleVitrine } from '../../state/store';
import { MARKET_VALUE, listCard } from '../../state/market';
import { connect, sellToPlayers, socialEnabled } from '../../social/net';
import { useCard } from '../../state/cards';
import { articleUrl } from '../../wiki/api';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { closeSheet } from '../router';

const date = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export function CardDetail({ id, top, rect }: { id: number; top: boolean; rect?: { x: number; y: number; w: number; h: number } }) {
  const card = useCard(id);
  const s = save.value;
  const o = s.col[id];
  // from the collection the card flies out of its tile (face up); from elsewhere it turns over
  const [flipped, setFlipped] = useState(!rect);
  const [price, setPrice] = useState('');
  const hero = useRef<HTMLDivElement>(null);
  useEffect(() => { if (rect) return; const t = setTimeout(() => setFlipped(false), 180); return () => clearTimeout(t); }, [id]);
  useLayoutEffect(() => {
    const el = hero.current; if (!rect || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const b = el.getBoundingClientRect();
    const dx = rect.x + rect.w / 2 - (b.x + b.width / 2), dy = rect.y + rect.h / 2 - (b.y + b.height / 2), s = rect.w / b.width;
    el.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
      { transform: `translate(${dx * 0.3}px, ${dy * 0.3}px) scale(${0.6 + s * 0.4}) rotateY(-14deg)`, offset: 0.55 },
      { transform: 'none' },
    ], { duration: 560, easing: 'cubic-bezier(.2,.85,.25,1)' });
  }, []);

  const share = async () => {
    if (!card) return;
    const text = `${card.title} — ${RARITY_NAMES[card.rarity]} sur Lexika`;
    try {
      if (navigator.share) await navigator.share({ title: 'Lexika', text, url: articleUrl(card.title) });
      else { await navigator.clipboard.writeText(`${text}\n${articleUrl(card.title)}`); toast('Lien copié'); }
    } catch { /* user cancelled */ }
  };

  const onRecycle = () => {
    if (!card || !o) return;
    if (o.locked) { toast('Déverrouille la carte pour la recycler'); return; }
    const last = o.n === 1;
    if (last && !confirm(`Recycler ton unique exemplaire de « ${card.title} » contre ${RECYCLE_VALUE[card.rarity]} WikiPièces ?`)) return;
    const g = recycle(id);
    toast(`+${g} WikiPièces`);
    if (last) closeSheet();
  };

  const onSell = (e: Event) => {
    e.preventDefault();
    const p = Math.floor(Number(price));
    const err = listCard(id, p);
    if (err) { toast(err); return; }
    toast('Mise en vente pour 20 minutes');
    setPrice('');
    if (!save.value.col[id]) closeSheet();
  };

  const avg = card ? MARKET_VALUE[card.rarity] : 0;
  const sales = s.market.sales[id] ?? [];

  return (
    <Sheet title={card?.title ?? 'Carte'} top={top} fade={!!rect}>
      <div class="detail-card" ref={hero} style="perspective:1000px">
        <button style="display:block;width:100%" onClick={() => setFlipped(!flipped)} aria-label={flipped ? 'Voir le recto' : 'Voir le verso'}>
          <Card card={card} shiny={(o?.shiny ?? 0) > 0} variant="full" tilt idle flipped={flipped} glow={(card?.rarity ?? 0) >= 3} px={340} eager />
        </button>
      </div>

      {card && (
        <p class="row" style="justify-content:center;gap:8px;margin:0 0 14px">
          <span class="chip" aria-pressed="true" style={{ '--c': RARITY_COLORS[card.rarity] }}><i class="dot" />{RARITY_NAMES[card.rarity]}</span>
          <span class="chip">{formatViews(card.views)} vues / 60 j</span>
        </p>
      )}

      {o ? (
        <>
          <div class="detail-actions">
            <button class="btn" aria-pressed={o.fav} onClick={() => setOwned(id, { fav: !o.fav })}><Icon name="heart" />Favori</button>
            <button class="btn" aria-pressed={o.locked} onClick={() => setOwned(id, { locked: !o.locked })}><Icon name="lock" />{o.locked ? 'Verrouillée' : 'Verrouiller'}</button>
            <button class="btn" aria-pressed={s.vitrine.includes(id)} onClick={() => toggleVitrine(id)}><Icon name="pin" />Vitrine</button>
            <button class="btn" onClick={share}><Icon name="share" />Partager</button>
          </div>
          <div class="section panel glass">
            <h3 class="h2" style="margin-bottom:4px">Ma carte</h3>
            <div class="kv"><span>Possédées</span><b>{o.n}{o.shiny ? ` (dont ${o.shiny} brillante${o.shiny > 1 ? 's' : ''})` : ''}</b></div>
            <div class="kv"><span>Dossier</span>
              <select class="select" style="height:34px" value={o.folder} onChange={(e) => setOwned(id, { folder: (e.target as HTMLSelectElement).value })} aria-label="Dossier">
                <option value="">Aucun</option>{s.folders.map((f) => <option value={f}>{f}</option>)}
              </select>
            </div>
            <div class="kv"><span>Obtenue le</span><b>{date(o.firstAt)}</b></div>
            <div class="row" style="margin-top:12px">
              <button class="btn small danger grow" onClick={onRecycle} disabled={o.locked}><Icon name="recycle" />Recycler (+{card ? RECYCLE_VALUE[card.rarity] : 0})</button>
            </div>
          </div>
          <div class="section panel glass">
            <h3 class="h2" style="margin-bottom:4px">Marché</h3>
            <div class="kv"><span>Prix moyen ({card ? RARITY_NAMES[card.rarity] : ''})</span><b>{avg.toLocaleString('fr-FR')}</b></div>
            <div class="kv"><span>Dernières ventes</span><b>{sales.length ? sales.map((p) => p.toLocaleString('fr-FR')).join(' · ') : '—'}</b></div>
            <form class="row" style="margin-top:12px" onSubmit={onSell}>
              <label class="field grow"><span class="coin" /><input inputMode="numeric" placeholder={`Prix (ex. ${avg})`} value={price} onInput={(e) => setPrice((e.target as HTMLInputElement).value.replace(/\D/g, ''))} aria-label="Prix de vente" /></label>
              <button class="btn" type="submit" disabled={!price || o.locked}>Vendre</button>
            </form>
            {socialEnabled && <button class="btn small block" style="margin-top:10px" disabled={!price || o.locked} onClick={async () => {
              const p = Math.floor(Number(price));
              if (!confirm(`Mettre « ${card?.title} » en vente aux joueurs pour ${p.toLocaleString('fr-FR')} WikiPièces ? Elle reste en vente jusqu’à ce qu’un joueur l’achète ou que tu la retires.`)) return;
              await connect();
              const err = await sellToPlayers(id, p);
              toast(err ?? 'En vente sur le marché des joueurs');
              if (!err) { setPrice(''); if (!save.value.col[id]) closeSheet(); }
            }}><Icon name="social" />Vendre aux joueurs</button>}
            <p class="dim" style="font-size:13px;margin:8px 0 0">Commission de 5 %. Une carte trop chère risque de ne pas trouver preneur.</p>
          </div>
        </>
      ) : card && (
        <div class="panel glass" style="text-align:center">
          <b>Pas encore dans ta collection</b>
          <p class="muted" style="margin:6px 0 0">Cette carte peut sortir d’un booster {card.rarity >= 3 ? 'Rare ou Doré' : ''} ou apparaître aux enchères.</p>
        </div>
      )}

      {card && (
        <div class="section panel glass">
          <h3 class="h2" style="margin-bottom:8px">Wikipédia</h3>
          {card.label && <p class="dim" style="margin:0 0 8px;font-style:italic">{card.label}</p>}
          <p class="extract">{card.extract}</p>
          <a class="btn small" href={articleUrl(card.title)} target="_blank" rel="noopener noreferrer" style="margin-top:6px;text-decoration:none"><Icon name="external" />Lire l’article</a>
        </div>
      )}
    </Sheet>
  );
}
