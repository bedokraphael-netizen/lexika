import { useEffect, useRef, useState } from 'preact/hooks';
import type { PulledCard } from '../../domain/types';
import { RARITY_COLORS, RARITY_NAMES } from '../../domain/rarity';
import { cardOf } from '../../state/cards';
import { Card } from '../components/Card';

interface Props { pulled: PulledCard[]; onDone: (again: boolean) => void; accent?: string }

const SPARKS = Array.from({ length: 22 }, (_, i) => ({ a: `${(i * 360) / 22 + (i % 3) * 7}deg`, d: `${34 + (i % 5) * 9}vmin`, s: `${4 + (i % 4) * 2}px`, dl: `${(i % 6) * 25}ms` }));

/**
 * Card-by-card reveal. The stack arrives face down; a tap turns the top card over (real 3D flip),
 * the rarity light blooms behind it, the next tap sends it away. Rare cards glow before turning.
 */
export function Reveal({ pulled, onDone, accent = '#8fd3ff' }: Props) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [summary, setSummary] = useState(false);
  const [dir, setDir] = useState(-1);
  const [entering, setEntering] = useState(true);
  useEffect(() => { const t = setTimeout(() => setEntering(false), 1300); return () => clearTimeout(t); }, []);
  const cur = pulled[i];
  const card = cur ? cardOf(cur.id) : undefined;
  const flippedAt = useRef(0);
  const drag = useRef<{ x: number; y: number; t: number; dx: number; el: HTMLElement; id: number } | null>(null);

  /** Tap: turn the card over; tap again (or swipe it away): next card. */
  const advance = (d = -1) => {
    if (summary) return;
    if (!flipped) {
      setFlipped(true); flippedAt.current = performance.now();
      if ((card?.rarity ?? 0) >= 3) navigator.vibrate?.([12, 40, 24]);
      return;
    }
    if (performance.now() - flippedAt.current < 280) return; // let the turn land first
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
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); advance(e.key === 'ArrowRight' ? 1 : -1); }
      if (e.key === 'Escape') setSummary(true);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (summary) {
    const fresh = pulled.filter((p) => p.isNew).length;
    return (
      <div class="reveal" role="dialog" aria-modal="true" aria-label="Contenu du booster" style={{ '--accent': accent }}>
        <div class="portal" aria-hidden="true" />
        <div style="text-align:center">
          <h2 class="h1">Ton booster</h2>
          <p class="muted">{fresh ? `${fresh} nouvelle${fresh > 1 ? 's' : ''} carte${fresh > 1 ? 's' : ''} dans ta collection` : 'Que des doublons cette fois — recycle-les en WikiPièces'}</p>
        </div>
        <div class="summary">
          {pulled.map((p, k) => (
            <div class="tile" style={{ '--i': k }} key={k}>
              <Card card={cardOf(p.id)} shiny={p.shiny} px={150} eager />
              {p.isNew && <span class="flag">NOUVELLE</span>}
            </div>
          ))}
        </div>
        <div class="reveal-actions">
          <button class="btn" onClick={() => onDone(false)}>Terminer</button>
          <button class="btn primary" onClick={() => onDone(true)}>Ouvrir un autre</button>
        </div>
      </div>
    );
  }

  const r = card?.rarity ?? 0;
  return (
    <div class={`reveal ${entering ? 'entering' : ''}`} role="dialog" aria-modal="true" aria-label="Révélation des cartes" style={{ '--rc': RARITY_COLORS[r], '--accent': accent }}>
      <div class="portal" aria-hidden="true" />
      <div class="flash" aria-hidden="true" />
      <div class="sparks" aria-hidden="true">{SPARKS.map((p) => <i style={{ '--a': p.a, '--d': p.d, '--s': p.s, '--dl': p.dl }} />)}</div>
      <div class="reveal-meta" aria-live="polite">
        {flipped && card ? (
          <>
            <span class="rname">{RARITY_NAMES[r]}{cur.shiny ? ' · Brillante' : ''}</span>
            {cur.isNew && <span class="new">NOUVELLE</span>}
            <h3>{card.title}</h3>
          </>
        ) : <span class="dim">{Math.min(i + 1, pulled.length)} / {pulled.length} — touche la carte</span>}
      </div>
      <div class="reveal-stack">
        {pulled.map((p, k) => {
          if (k < i - 1 || k > i + 3) return null;
          const top = k === i;
          const c = cardOf(p.id);
          return (
            <div key={k} class={`reveal-slot ${k < i ? 'gone' : ''} ${k > i ? 'under' : ''} ${top && !flipped && (c?.rarity ?? 0) >= 3 ? 'anticip' : ''}`}
              style={{ '--i': k - i, '--dir': dir, zIndex: 20 - (k - i) }}
              onPointerDown={top ? onDown : undefined} onPointerMove={top ? onMove : undefined} onPointerUp={top ? onUp : undefined} onPointerCancel={top ? onUp : undefined}>
              {top && <div class={`rays ${flipped && r >= 3 ? 'on' : ''}`} />}
              {top && <div class={`burst ${flipped && r >= 1 ? 'on' : ''}`} />}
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
        <button class="btn small" onClick={() => setSummary(true)}>Tout voir</button>
      </div>
    </div>
  );
}
