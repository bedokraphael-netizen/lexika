import { useEffect, useRef, useState } from 'preact/hooks';
import type { PackDef, PulledCard } from '../../domain/types';
import { PackThumb } from '../components/PackThumb';
import { RARITY_COLORS, RARITY_NAMES } from '../../domain/rarity';
import { cardOf } from '../../state/cards';
import { Card } from '../components/Card';

interface Props { pulled: PulledCard[]; onDone: (again: boolean) => void; accent?: string; pack?: PackDef }

const SPARKS = Array.from({ length: 22 }, (_, i) => ({ a: `${(i * 360) / 22 + (i % 3) * 7}deg`, d: `${34 + (i % 5) * 9}vmin`, s: `${4 + (i % 4) * 2}px`, dl: `${(i % 6) * 25}ms` }));
const CONVERGE = Array.from({ length: 26 }, (_, i) => ({ a: `${(i * 360) / 26}deg`, d: `${38 + (i % 4) * 8}vmin`, dl: `${(i % 7) * 70}ms`, s: `${3 + (i % 3) * 2}px` }));

/** How long a card "charges" before it turns over, by rarity (ms). Higher tiers take a breath. */
const CHARGE = [0, 0, 0, 420, 1150, 1500];

/**
 * Card-by-card reveal. The stack arrives face down; a tap turns the top card over (real 3D flip)
 * and its picture develops. The reveal scales with rarity: Commune is simple and elegant, Rare
 * blooms with light, Épique charges and bursts, Légendaire and Mythique become an event — the
 * screen dims, light beams turn, particles converge, the sequence slows and the name is announced.
 */
export function Reveal({ pulled, onDone, accent = '#8fd3ff', pack }: Props) {
  const [up, setUp] = useState<boolean[]>(() => pulled.map(() => false));
  const [cur, setCur] = useState(0);
  const [just, setJust] = useState(-1);          // the card that was just turned (its effects play)
  const [charging, setCharging] = useState(false);
  const [summary, setSummary] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [entering, setEntering] = useState(true);
  const deck = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const flippedAt = useRef(0);
  useEffect(() => { const t = setTimeout(() => setEntering(false), 1500); return () => { clearTimeout(t); clearTimeout(timer.current); }; }, []);

  const card = cardOf(pulled[cur]?.id);
  const r = card?.rarity ?? 0;
  const allUp = up.every(Boolean);

  // which card is centred: read from the native scroll (the browser does the movement itself,
  // on the compositor — the smoothest possible swipe on a phone)
  useEffect(() => {
    const el = deck.current; if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const first = el.children[0] as HTMLElement | undefined; if (!first) return;
      const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0');
      const k = Math.max(0, Math.min(pulled.length - 1, Math.round(el.scrollLeft / step)));
      setCur((c) => (c === k ? c : k));
    };
    // the centred card changes once the swipe has settled, never during it: that change mounts the
    // focus card's effects, and doing it mid-swipe would steal frames from the movement
    let t = 0;
    const settle = () => { clearTimeout(t); if (!raf) raf = requestAnimationFrame(read); };
    const onScroll = () => { clearTimeout(t); t = window.setTimeout(settle, 110); };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('scrollend', settle);
    return () => { el.removeEventListener('scroll', onScroll); el.removeEventListener('scrollend', settle); cancelAnimationFrame(raf); clearTimeout(t); };
  }, [summary]);
  useEffect(() => { if (just !== cur) setJust(-1); }, [cur]);

  const goTo = (k: number) => {
    const el = deck.current; const slot = el?.children[k] as HTMLElement | undefined;
    if (!el || !slot) return;
    el.scrollTo({ left: slot.offsetLeft - (el.clientWidth - slot.offsetWidth) / 2, behavior: 'smooth' });
  };
  const turn = (k: number) => {
    setCharging(false);
    setUp((u) => u.map((x, j) => x || j === k));
    setJust(k); flippedAt.current = performance.now();
    const rr = cardOf(pulled[k]?.id)?.rarity ?? 0;
    if (rr >= 3) navigator.vibrate?.(rr >= 4 ? [20, 60, 40] : [12, 40, 24]);
  };
  /** Tap: turn the centred card over (rare ones charge first); tap a turned card: next one. */
  const tap = (k: number) => {
    if (charging) return;
    if (k !== cur) { goTo(k); return; }
    if (!up[k]) {
      const wait = CHARGE[cardOf(pulled[k]?.id)?.rarity ?? 0];
      if (!wait) { turn(k); return; }
      setCharging(true);
      timer.current = window.setTimeout(() => turn(k), wait);
      return;
    }
    if (performance.now() - flippedAt.current < 350) return;
    if (k + 1 < pulled.length) goTo(k + 1);
    else if (allUp) setSummary(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (zoom != null) { if (e.key === 'Escape') setZoom(null); return; }
      if (summary) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tap(cur); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.min(pulled.length - 1, cur + 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(Math.max(0, cur - 1)); }
      if (e.key === 'Escape') { clearTimeout(timer.current); setCharging(false); setSummary(true); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (summary) {
    const fresh = pulled.filter((p) => p.isNew).length;
    const z = zoom != null ? pulled[zoom] : null;
    const zc = z ? cardOf(z.id) : undefined;
    return (
      <div class="reveal" role="dialog" aria-modal="true" aria-label="Contenu du booster" style={{ '--accent': accent }}>
        <div class="portal" aria-hidden="true" />
        <div style="text-align:center">
          <h2 class="h1">Ton booster</h2>
          <p class="muted">{fresh ? `${fresh} nouvelle${fresh > 1 ? 's' : ''} carte${fresh > 1 ? 's' : ''} ajoutée${fresh > 1 ? 's' : ''} à ta collection` : 'Que des doublons cette fois — recycle-les en WikiPièces'}</p>
        </div>
        <div class="summary">
          {pulled.map((p, k) => {
            const c = cardOf(p.id);
            return (
              <button class="tile" style={{ '--i': k }} key={k} onClick={() => setZoom(k)} aria-label={`Agrandir ${c?.title ?? 'la carte'}`}>
                <Card card={c} shiny={p.shiny} px={150} eager />
                {p.isNew && <span class="flag">NOUVELLE</span>}
                <span class="tier" style={{ color: RARITY_COLORS[c?.rarity ?? 0] }}>{RARITY_NAMES[c?.rarity ?? 0]}</span>
              </button>
            );
          })}
        </div>
        <div class="reveal-actions">
          <button class="btn" onClick={() => onDone(false)}>Terminer</button>
          <button class="btn primary" onClick={() => onDone(true)}>Ouvrir un autre</button>
        </div>
        {z && <Zoom card={zc} shiny={z.shiny} isNew={z.isNew} onClose={() => setZoom(null)} />}
      </div>
    );
  }

  const shown = just === cur && up[cur];
  const event = r >= 4 && ((charging && !up[cur]) || shown);
  return (
    <div class={`reveal deckmode ${entering ? 'entering' : ''} ${event ? `event e${r}` : ''} ${charging ? 'charging' : ''} ${shown ? `shown t${r}` : ''}`}
      role="dialog" aria-modal="true" aria-label="Révélation des cartes" style={{ '--rc': RARITY_COLORS[r], '--accent': accent, '--n': pulled.length }}>
      <div class="portal" aria-hidden="true" />
      <div class="dimmer" aria-hidden="true" />
      <div class="flash" aria-hidden="true" />
      <div class="sparks" aria-hidden="true">{SPARKS.map((p) => <i style={{ '--a': p.a, '--d': p.d, '--s': p.s, '--dl': p.dl }} />)}</div>
      {event && <div class="beams" aria-hidden="true" />}
      {charging && r >= 3 && <div class="converge" aria-hidden="true">{CONVERGE.slice(0, r >= 4 ? 26 : 12).map((p) => <i style={{ '--a': p.a, '--d': p.d, '--dl': p.dl, '--s': p.s }} />)}</div>}
      {shown && r >= 5 && <div class="shockwave" aria-hidden="true"><i /><i /><i /></div>}
      <div class="reveal-meta" aria-live="polite">
        {up[cur] && card ? (
          <>
            <span class="rname">{RARITY_NAMES[r]}{pulled[cur].shiny ? ' · Brillante' : ''}</span>
            {pulled[cur].isNew && <span class="new">NOUVELLE</span>}
            <h3>{card.title}</h3>
          </>
        ) : <span class="dim">{charging ? (r >= 4 ? 'Quelque chose arrive…' : '…') : `${cur + 1} / ${pulled.length} — touche la carte pour la retourner`}</span>}
      </div>
      {shown && r >= 4 && card && <div class={`announce a${r}`} aria-hidden="true">{RARITY_NAMES[r]}</div>}
      <div class="deck-wrap">
      <div class="deck-glow" aria-hidden="true"><div class={`rays ${shown && r >= 3 ? 'on' : ''}`} /><div class={`burst ${shown && r >= 2 ? 'on' : ''}`} key={`b${cur}-${shown}`} /></div>
      <div class="deck" ref={deck} role="list">
        {pulled.map((p, k) => {
          const c = cardOf(p.id); const rr = c?.rarity ?? 0;
          const center = k === cur;
          return (
            <div key={k} role="listitem" style={{ '--k': k }}
              class={`deck-slot ${center ? 'center' : ''} ${up[k] ? 'up' : ''} ${center && !up[k] && rr >= 3 ? 'anticip' : ''} ${center && charging ? 'charge' : ''} ${center && shown ? 'just' : ''}`}>
              <div class="deck-focus"><div class="deck-in">
                <button class="deck-card" onClick={() => tap(k)} aria-label={up[k] ? (c?.title ?? 'Carte') : `Retourner la carte ${k + 1}`}>
                  <Card card={c} shiny={p.shiny} variant="full" flipped={!up[k]} calm={!center} tilt={center && up[k]} glow={center && up[k] && rr >= 2} px={360} eager />
                </button>
              </div></div>
            </div>
          );
        })}
      </div>
      </div>
      {pack && entering && <div class="deck-pack" aria-hidden="true"><PackThumb def={pack} /></div>}
      <div class="deck-dots" aria-hidden="true">
        {pulled.map((p, k) => <i class={k === cur ? 'on' : ''} style={up[k] ? { background: RARITY_COLORS[cardOf(p.id)?.rarity ?? 0] } : undefined} />)}
      </div>
      <div class="reveal-actions">
        {allUp
          ? <button class="btn primary" onClick={() => setSummary(true)}>Voir mon booster</button>
          : <>
              <span class="dim" style="font-size:13px;align-self:center">{up[cur] ? 'Glisse pour la suivante' : 'Touche pour retourner · glisse pour défiler'}</span>
              <button class="btn small" onClick={() => { clearTimeout(timer.current); setCharging(false); setSummary(true); }}>Tout voir</button>
            </>}
      </div>
    </div>
  );
}

/** Enlarged card from the summary: tilt it, tap to turn it over. */
function Zoom({ card, shiny, isNew, onClose }: { card: ReturnType<typeof cardOf>; shiny: boolean; isNew: boolean; onClose: () => void }) {
  const [back, setBack] = useState(false);
  const r = card?.rarity ?? 0;
  return (
    <div class="zoom" onClick={onClose} role="dialog" aria-label={card?.title}>
      <div class="zoom-card" onClick={(e) => { e.stopPropagation(); setBack(!back); }}>
        <Card card={card} shiny={shiny} variant="full" tilt flipped={back} glow={r >= 2} px={400} eager />
      </div>
      <div class="zoom-meta" style={{ color: RARITY_COLORS[r] }}>
        <b>{RARITY_NAMES[r]}</b>{isNew && <span class="new">NOUVELLE</span>}
        <div class="dim" style="font-size:13px;margin-top:4px">Touche la carte pour la retourner · ailleurs pour fermer</div>
      </div>
    </div>
  );
}
