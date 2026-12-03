import { memo } from 'preact/compat';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { CardData } from '../../domain/types';
import { RARITY_NAMES, formatViews } from '../../domain/rarity';
import { cardBlurb } from '../../wiki/text';
import { TYPES, cardType, type CardType } from '../../domain/cardType';
import { attachTilt } from '../tilt';
import { Img } from './Img';
import { CardFx, Fx3D } from './CardFx';

export interface CardProps {
  card?: CardData;
  shiny?: boolean;
  variant?: 'thumb' | 'full';
  flipped?: boolean;
  tilt?: boolean;
  idle?: boolean;
  glow?: boolean;
  eager?: boolean;
  /** CSS pixel width the card is displayed at, to pick the right thumbnail bucket. */
  px?: number;
  class?: string;
}

const star = (cx: number, cy: number, long: number, short: number, inner: number) => {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16 - Math.PI / 2;
    const r = i % 4 === 0 ? long : i % 2 === 0 ? short : inner;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(' ');
};
const STAR_BIG = star(315, 400, 170, 92, 34);
const STAR_SMALL = star(315, 400, 118, 64, 24);

/** The card back: deep blue foil, guilloché rings and a compass-rose emblem (static SVG, drawn once). */
export const CardBack = memo(function CardBack() {
  return (
    <>
      <div class="bk" />
      <svg viewBox="0 0 630 880" aria-hidden="true">
        <defs>
          <linearGradient id="bk-metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#f4f7ff" /><stop offset=".35" stop-color="#9fb0e6" />
            <stop offset=".55" stop-color="#ffffff" /><stop offset=".8" stop-color="#8195d6" /><stop offset="1" stop-color="#e6ecff" />
          </linearGradient>
          <radialGradient id="bk-core" cx=".5" cy=".42" r=".6">
            <stop offset="0" stop-color="#ffe9a8" /><stop offset=".55" stop-color="#f2b53c" /><stop offset="1" stop-color="#a86a10" />
          </radialGradient>
          <linearGradient id="bk-word" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#ffffff" /><stop offset=".6" stop-color="#dfe6ff" /><stop offset="1" stop-color="#9fb0e6" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="#9fb4ff" stroke-opacity=".16">
          {Array.from({ length: 22 }, (_, i) => <circle cx="315" cy="400" r={40 + i * 19} stroke-width={i % 3 === 0 ? 2 : 1} />)}
        </g>
        <g stroke="#c9d4ff" stroke-opacity=".1" stroke-width="1.2">
          {Array.from({ length: 48 }, (_, i) => {
            const a = (Math.PI * 2 * i) / 48;
            return <line x1={315 + Math.cos(a) * 200} y1={400 + Math.sin(a) * 200} x2={315 + Math.cos(a) * 520} y2={400 + Math.sin(a) * 520} />;
          })}
        </g>
        <circle cx="315" cy="400" r="196" fill="#0a1150" fill-opacity=".55" stroke="url(#bk-metal)" stroke-width="12" />
        <circle cx="315" cy="400" r="178" fill="none" stroke="#c9d4ff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="3 9" />
        <polygon points={STAR_BIG} fill="url(#bk-metal)" opacity=".95" />
        <polygon points={STAR_SMALL} fill="#1b2a8f" stroke="#e6ecff" stroke-width="3" />
        <circle cx="315" cy="400" r="54" fill="url(#bk-core)" stroke="#fff6d8" stroke-width="5" />
        <text x="315" y="424" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="74" fill="#2a1a04">L</text>
        <text x="315" y="690" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="92"
          letter-spacing="8" fill="url(#bk-word)" stroke="#0b1240" stroke-width="5" paint-order="stroke">LEXIKA</text>
        <text x="315" y="735" text-anchor="middle" font-family="Nunito Variable, sans-serif" font-weight="900" font-size="19" letter-spacing="6" fill="#c9d4ff" fill-opacity=".85">CARTES ENCYCLOPÉDIQUES</text>
        {[[70, 80], [560, 80], [70, 800], [560, 800]].map(([x, y]) => <polygon points={star(x, y, 22, 11, 5)} fill="url(#bk-metal)" opacity=".85" />)}
      </svg>
      <div class="bk-frame" />
      <div class="bk-sheen" />
    </>
  );
});

const GLYPH: Record<CardType, preact.JSX.Element> = {
  personne: <path d="M12 12.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm-8 9a8 8 0 0 1 16 0Z" />,
  lieu: <path fill-rule="evenodd" d="M12 22.5s-7.5-6.6-7.5-12.8a7.5 7.5 0 0 1 15 0c0 6.2-7.5 12.8-7.5 12.8Zm0-9.6a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" />,
  nature: <path d="M20.5 3.5C10.5 3.5 4 8.6 4 16c0 1.6.3 2.9.9 4.2 1.1-4.3 4.3-7.8 9.4-10-4.2 3.2-6.9 6.5-8 10a8.4 8.4 0 0 0 4.2 1.2c6.4 0 10-5.6 10-12.5V3.5Z" />,
  science: <g fill="none" stroke="#fff" stroke-width="1.9"><ellipse cx="12" cy="12" rx="10" ry="4" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" /><circle cx="12" cy="12" r="1.8" fill="#fff" /></g>,
  culture: <path d="m12 1.8 3 6.4 7 .8-5.2 4.8 1.4 6.9L12 17.2l-6.2 3.5 1.4-6.9L2 9l7-.8z" />,
  histoire: <path d="M2.5 8.5 12 2.5l9.5 6h-19Zm2 2h2.6v7.5H4.5Zm4.5 0h2.6v7.5H9Zm4.4 0H16v7.5h-2.6Zm4.4 0h2.6v7.5h-2.6ZM2.5 19.5h19V22h-19Z" />,
  sport: <g><circle cx="12" cy="12" r="10" /><path fill="#00000055" d="m12 7.2 4.1 3-1.6 4.8h-5L7.9 10.2z" /></g>,
  savoir: <path d="M3 4.5h6.5A3.5 3.5 0 0 1 12 5.6 3.5 3.5 0 0 1 14.5 4.5H21v14.5h-6.5c-1 0-1.9.4-2.5 1.1-.6-.7-1.5-1.1-2.5-1.1H3Z" />,
};
const CROWN = <path d="M3 18 2 7l5.5 4L12 4l4.5 7L22 7l-1 11Zm0 2h18v2H3Z" />;

function titleClass(t: string) { return t.length > 26 ? 'xlong' : t.length > 18 ? 'long' : ''; }

function Front({ card, shiny, px, eager, type }: { card: CardData; shiny: boolean; px: number; eager: boolean; type: CardType }) {
  const blurb = useMemo(() => cardBlurb(card.extract), [card.extract]);
  const artWidth = card.rarity >= 4 ? px : px * 0.9;
  return (
    <div class="frame">
      <div class="inner">
        <div class="burstbg" />
        <div class="foil" />
        <div class="sunpillar" />
        <header class="c-head">
          <span class="c-type" title={TYPES[type].name}><svg viewBox="0 0 24 24" aria-hidden="true">{card.rarity === 5 ? CROWN : GLYPH[type]}</svg></span>
          <span class={`c-title ${titleClass(card.title)}`}>{card.title}</span>
          {card.rarity >= 3 && <span class={`c-logo l${card.rarity}`} aria-hidden="true">{card.rarity === 3 ? 'ex' : card.rarity === 4 ? 'MAX' : 'MÉGA'}</span>}
          <span class="c-views">
            {shiny && <span class="shiny-star" aria-label="Brillante">✦</span>}
            <small>vues</small><b>{formatViews(card.views)}</b>
          </span>
        </header>
        <div class="c-art">
          <Img src={card.image} w={card.imageW} h={card.imageH} alt={card.title} width={artWidth} eager={eager}
            frameAspect={card.rarity >= 4 ? 63 / 88 : card.rarity === 3 ? 1.22 : 1.46} />
          {card.rarity === 5 && <div class="rainbow" />}
          <div class="holo" />
          <div class="cosmos" />
          {card.rarity === 5 && <div class="aurora" />}
        </div>
        <div class="c-strip">{card.label}</div>
        <p class="c-text">{blurb}</p>
        <div class="c-stats">
          <div><small>ATQ</small><b>{card.attack}</b></div>
          <div><small>DÉF</small><b>{card.defense}</b></div>
          <div><small>PV</small><b>{card.hp}</b></div>
        </div>
        <footer class="c-foot">
          <span>№ {card.id}</span>
          <span class="c-sym" title={RARITY_NAMES[card.rarity]}>{Array.from({ length: card.rarity + 1 }, () => <i />)}</span>
          <span>{TYPES[type].name} · Wikipédia</span>
        </footer>
        <div class="sweep" />
      </div>
    </div>
  );
}

/** A trading card. `thumb` is the light variant used in grids; `full` adds tilt, glare and flip. */
export const Card = memo(function Card({ card, shiny = false, variant = 'thumb', flipped = false, tilt = false, idle = false, glow = false, eager = false, px = 200, class: cls = '' }: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (tilt && ref.current ? attachTilt(ref.current, { idle, max: variant === 'full' ? 16 : 10 }) : undefined), [tilt, idle, variant]);
  const r = card?.rarity ?? 0;
  const type = useMemo(() => (card ? cardType(card.label, card.extract) : 'savoir'), [card?.label, card?.extract]);
  const t = TYPES[type];
  const label = card ? `${card.title}, ${RARITY_NAMES[r]}, ${t.name}${shiny ? ', brillante' : ''}` : 'Carte';
  return (
    <div ref={ref} class={`card ${variant} r${r} ${shiny ? 'is-shiny' : ''} ${flipped ? 'flipped' : ''} ${glow ? 'glow' : ''} ${card ? '' : 'skeleton'} ${cls}`}
      style={{ '--tc': t.color, '--tcd': t.dark, '--tcl': t.light }} role="img" aria-label={flipped ? 'Dos de carte Lexika' : label}>
      <div class="card-flip">
        <div class="card-tilt">
          {variant === 'full' && <div class="card-edge" />}
          <div class="face front">
            {card ? <Front card={card} shiny={shiny} px={px} eager={eager} type={type} /> : <div class="frame"><div class="inner" /></div>}
            {card && <CardFx type={type} rarity={r} color={t.color} dark={t.dark} />}
            <div class="glare" />
          </div>
          {variant === 'full' && card && <Fx3D type={type} rarity={r} />}
          {(variant === 'full' || flipped) && <div class="face back"><CardBack /><div class="glare" /></div>}
        </div>
      </div>
    </div>
  );
});
