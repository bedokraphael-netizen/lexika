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
  /** Full card that is not the focus (e.g. a neighbour in the reveal deck): no animated effects. */
  calm?: boolean;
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
      <div class="bk-holo" />
      <i class="bk-emblem" />
      <i class="bk-emblem-spec" />
      <div class="bk-frame" />
      <div class="bk-sheen" />
    </>
  );
});

/** The type badge: a pre-rendered 3D object (9 angles) whose frame follows the card's tilt. */
function Badge({ type, rarity }: { type: CardType; rarity: number }) {
  const finish = rarity >= 5 ? 'prism' : rarity === 4 ? 'gold' : 'std';
  return (
    <span class="c-type" title={TYPES[type].name}>
      <i class="b3d" style={{ backgroundImage: `url(icons/${type}-${finish}.webp)` }} />
      <i class="b3d-spec" style={{ '--m': `url(icons/${type}-${finish}.webp)` }} />
    </span>
  );
}

function titleClass(t: string) { return t.length > 26 ? 'xlong' : t.length > 18 ? 'long' : ''; }

/** Touch screens: thumbnails in lists skip the light layers (blend modes cost a lot on phones). */
const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

function Front({ card, shiny, px, eager, type, lite }: { card: CardData; shiny: boolean; px: number; eager: boolean; type: CardType; lite: boolean }) {
  const blurb = useMemo(() => cardBlurb(card.extract), [card.extract]);
  const artWidth = card.rarity >= 4 ? px : px * 0.9;
  return (
    <div class="frame">
      <div class="inner">
        {card.rarity === 3 && <div class="burstbg" />}
        {!lite && <><div class="stock" /><div class="foil" /><div class="sunpillar" /></>}
        <header class="c-head">
          <Badge type={type} rarity={card.rarity} />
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
          {!lite && card.rarity >= 2 && <div class="holo" />}
          {!lite && (card.rarity >= 2 || shiny) && <div class="cosmos" />}
          {!lite && card.rarity === 5 && <div class="aurora" />}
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
        {!lite && <div class="sweep" />}
      </div>
    </div>
  );
}

/** A trading card. `thumb` is the light variant used in grids; `full` adds tilt, glare and flip. */
export const Card = memo(function Card({ card, shiny = false, variant = 'thumb', flipped = false, tilt = false, idle = false, glow = false, calm = false, eager = false, px = 200, class: cls = '' }: CardProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (tilt && ref.current ? attachTilt(ref.current, { idle, max: variant === 'full' ? 16 : 10 }) : undefined), [tilt, idle, variant]);
  const r = card?.rarity ?? 0;
  const type = useMemo(() => (card ? cardType(card.label, card.extract) : 'savoir'), [card?.label, card?.extract]);
  const t = TYPES[type];
  const lite = variant === 'thumb' && COARSE;
  const label = card ? `${card.title}, ${RARITY_NAMES[r]}, ${t.name}${shiny ? ', brillante' : ''}` : 'Carte';
  return (
    <div ref={ref} class={`card ${variant} r${r} ${shiny ? 'is-shiny' : ''} ${flipped ? 'flipped' : ''} ${glow ? 'glow' : ''} ${card ? '' : 'skeleton'} ${cls}`}
      style={{ '--tc': t.color, '--tcd': t.dark, '--tcl': t.light }} role="img" aria-label={flipped ? 'Dos de carte Lexika' : label}>
      <div class="card-flip">
        <div class="card-tilt">
          {variant === 'full' && <div class="card-edge" />}
          <div class="face front">
            {card ? <Front card={card} shiny={shiny} px={px} eager={eager} type={type} lite={lite} /> : <div class="frame"><div class="inner" /></div>}
            {card && !lite && !calm && <CardFx type={type} rarity={r} color={t.color} dark={t.dark} />}
            {variant === 'full' && <div class="glare" />}
          </div>
          {variant === 'full' && card && !calm && <Fx3D type={type} rarity={r} />}
          {(variant === 'full' || flipped) && <div class="face back"><CardBack /><div class="glare" /></div>}
        </div>
      </div>
    </div>
  );
});
