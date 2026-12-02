import { useEffect, useState } from 'preact/hooks';
import type { PulledCard } from '../../domain/types';
import { RARITY_COLORS, RARITY_NAMES } from '../../domain/rarity';
import { cardOf } from '../../state/cards';
import { Card } from '../components/Card';

interface Props { pulled: PulledCard[]; onDone: (again: boolean) => void }

/**
 * Card-by-card reveal. The stack arrives face down; a tap turns the top card over (real 3D flip),
 * the rarity light blooms behind it, the next tap sends it away. Rare cards glow before turning.
 */
export function Reveal({ pulled, onDone }: Props) {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [summary, setSummary] = useState(false);
  const cur = pulled[i];
  const card = cur ? cardOf(cur.id) : undefined;

  const advance = () => {
    if (summary) return;
    if (!flipped) {
      setFlipped(true);
      if ((card?.rarity ?? 0) >= 3) navigator.vibrate?.([12, 40, 24]);
      return;
    }
    if (i + 1 >= pulled.length) { setSummary(true); return; }
    setI(i + 1); setFlipped(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); advance(); }
      if (e.key === 'Escape') setSummary(true);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (summary) {
    const fresh = pulled.filter((p) => p.isNew).length;
    return (
      <div class="reveal" role="dialog" aria-modal="true" aria-label="Contenu du booster">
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
    <div class="reveal" role="dialog" aria-modal="true" aria-label="Révélation des cartes" style={{ '--rc': RARITY_COLORS[r] }}>
      <div class="reveal-meta" aria-live="polite">
        {flipped && card ? (
          <>
            <span class="rname">{RARITY_NAMES[r]}{cur.shiny ? ' · Brillante' : ''}</span>
            {cur.isNew && <span class="new">NOUVELLE</span>}
            <h3>{card.title}</h3>
          </>
        ) : <span class="dim">{i + 1} / {pulled.length} — touche la carte</span>}
      </div>
      <div class="reveal-stack">
        {pulled.map((p, k) => {
          if (k < i - 1 || k > i + 3) return null;
          const top = k === i;
          const c = cardOf(p.id);
          return (
            <div key={k} class={`reveal-slot ${k < i ? 'gone' : ''} ${k > i ? 'under' : ''} ${top && !flipped && (c?.rarity ?? 0) >= 3 ? 'anticip' : ''}`}
              style={{ '--i': k - i, zIndex: 20 - (k - i) }}>
              {top && <div class={`rays ${flipped && r >= 3 ? 'on' : ''}`} />}
              {top && <div class={`burst ${flipped && r >= 1 ? 'on' : ''}`} />}
              <button style="display:block;width:100%" onClick={top ? advance : undefined} tabIndex={top ? 0 : -1}
                aria-label={top ? (flipped ? 'Carte suivante' : 'Retourner la carte') : undefined}>
                <Card card={c} shiny={p.shiny} variant="full" flipped={!(top && flipped) && k >= i} tilt={top && flipped} glow={top && flipped && r >= 2} px={380} eager />
              </button>
            </div>
          );
        })}
      </div>
      <div class="reveal-actions">
        <button class="btn small" onClick={() => setSummary(true)}>Tout voir</button>
      </div>
    </div>
  );
}
