import { useEffect, useRef, useState } from 'preact/hooks';
import type { PulledCard } from '../../domain/types';
import { RARITY_COLORS, RARITY_NAMES } from '../../domain/rarity';
import { cardOf } from '../../state/cards';
import { Card } from '../components/Card';

interface Props { pulled: PulledCard[]; onDone: (again: boolean) => void; accent?: string }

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
export function Reveal({ pulled, onDone, accent = '#8fd3ff' }: Props) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [charging, setCharging] = useState(false);
  const [summary, setSummary] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [dir, setDir] = useState(-1);
  const [entering, setEntering] = useState(true);
  useEffect(() => { const t = setTimeout(() => setEntering(false), 1300); return () => clearTimeout(t); }, []);
  const cur = pulled[i];
  const card = cur ? cardOf(cur.id) : undefined;
  const r = card?.rarity ?? 0;
  const flippedAt = useRef(0);
  const timer = useRef(0);
  const drag = useRef<{ x: number; y: number; t: number; dx: number; el: HTMLElement; id: number } | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const turn = () => { setCharging(false); setFlipped(true); flippedAt.current = performance.now(); if (r >= 3) navigator.vibrate?.(r >= 4 ? [20, 60, 40] : [12, 40, 24]); };

  /** Tap: turn the card over (after a charge for rare ones); tap again or swipe: next card. */
  const advance = (d = -1) => {
    if (summary || charging) return;
    if (!flipped) {
      const wait = CHARGE[r];
      if (!wait) { turn(); return; }
      setCharging(true);
      timer.current = window.setTimeout(turn, wait);
      return;
    }
    if (performance.now() - flippedAt.current < (r >= 4 ? 900 : 280)) return; // let the moment land
    setDir(d);
    if (i + 1 >= pulled.length) { setTimeout(() => setSummary(true), 260); setI(i + 1); return; }
    setI(i + 1); setFlipped(false);
  };

  // swipe: the card follows the finger (styles written directly, no re-render per move)
  const onDown = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, el, id: e.pointerId };
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current; if (!d || !flipped) return;
    d.dx = e.clientX - d.x;
    if (Math.abs(d.dx) < 6) return;
    if (!d.el.classList.contains('dragging')) { d.el.classList.add('dragging'); d.el.setPointerCapture(d.id); }
    d.el.style.transform = `translate(${d.dx}px, ${Math.abs(d.dx) * -0.05}px) rotate(${d.dx * 0.045}deg)`;
  };
  const onUp = () => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const fast = Math.abs(d.dx) / Math.max(1, performance.now() - d.t) > 0.5;
    d.el.classList.remove('dragging');
    d.el.style.transform = '';
    if (Math.abs(d.dx) < 6) advance();
    else if (flipped && (Math.abs(d.dx) > 90 || fast)) advance(d.dx > 0 ? 1 : -1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (zoom != null) { if (e.key === 'Escape') setZoom(null); return; }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); advance(e.key === 'ArrowRight' ? 1 : -1); }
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
                <Card card={c} shiny={p.shiny} px={150} eager tilt />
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

  const event = r >= 4 && (charging || flipped);
  return (
    <div class={`reveal ${entering ? 'entering' : ''} ${event ? `event e${r}` : ''} ${charging ? 'charging' : ''} ${flipped ? `shown t${r}` : ''}`}
      role="dialog" aria-modal="true" aria-label="Révélation des cartes" style={{ '--rc': RARITY_COLORS[r], '--accent': accent }}>
      <div class="portal" aria-hidden="true" />
      <div class="dimmer" aria-hidden="true" />
      <div class="flash" aria-hidden="true" />
      <div class="sparks" aria-hidden="true">{SPARKS.map((p) => <i style={{ '--a': p.a, '--d': p.d, '--s': p.s, '--dl': p.dl }} />)}</div>
      {event && <div class="beams" aria-hidden="true" />}
      {charging && r >= 3 && <div class="converge" aria-hidden="true">{CONVERGE.slice(0, r >= 4 ? 26 : 12).map((p) => <i style={{ '--a': p.a, '--d': p.d, '--dl': p.dl, '--s': p.s }} />)}</div>}
      {flipped && r >= 5 && <div class="shockwave" aria-hidden="true"><i /><i /><i /></div>}
      <div class="reveal-meta" aria-live="polite">
        {flipped && card ? (
          <>
            <span class="rname">{RARITY_NAMES[r]}{cur.shiny ? ' · Brillante' : ''}</span>
            {cur.isNew && <span class="new">NOUVELLE</span>}
            <h3>{card.title}</h3>
          </>
        ) : <span class="dim">{charging ? (r >= 4 ? 'Quelque chose arrive…' : '…') : `${Math.min(i + 1, pulled.length)} / ${pulled.length} — touche la carte`}</span>}
      </div>
      <div class="reveal-stack">
        {flipped && r >= 4 && card && <div class={`announce a${r}`} aria-hidden="true">{RARITY_NAMES[r]}</div>}
        {pulled.map((p, k) => {
          if (k < i - 1 || k > i + 3) return null;
          const top = k === i;
          const c = cardOf(p.id);
          return (
            <div key={k} class={`reveal-slot ${k < i ? 'gone' : ''} ${k > i ? 'under' : ''} ${top && !flipped && (c?.rarity ?? 0) >= 3 ? 'anticip' : ''} ${top && charging ? 'charge' : ''} ${top && flipped ? 'just' : ''}`}
              style={{ '--i': k - i, '--dir': dir, zIndex: 20 - (k - i) }}
              onPointerDown={top ? onDown : undefined} onPointerMove={top ? onMove : undefined} onPointerUp={top ? onUp : undefined} onPointerCancel={top ? onUp : undefined}>
              {top && <div class={`rays ${flipped && r >= 3 ? 'on' : ''}`} />}
              {top && <div class={`burst ${flipped && r >= 2 ? 'on' : ''}`} />}
              <button style="display:block;width:100%" onClick={(e) => { if (e.detail === 0 && top) advance(); }} tabIndex={top ? 0 : -1}
                aria-label={top ? (flipped ? 'Carte suivante' : 'Retourner la carte') : undefined}>
                <Card card={c} shiny={p.shiny} variant="full" flipped={!(top && flipped) && k >= i} tilt={top && flipped} glow={top && flipped && r >= 2} px={380} eager />
              </button>
            </div>
          );
        })}
      </div>
      <div class="reveal-actions">
        <span class="dim" style="font-size:13px;align-self:center">{flipped ? 'Glisse ou touche pour la suivante' : ''}</span>
        <button class="btn small" onClick={() => { clearTimeout(timer.current); setCharging(false); setSummary(true); }}>Tout voir</button>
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
