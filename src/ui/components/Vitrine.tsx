import { useEffect, useRef } from 'preact/hooks';
import { cardOf } from '../../state/cards';
import { attachTilt } from '../tilt';
import { Card } from './Card';

/** How a player dresses their showcase. Saved on the phone and shared with friends. */
export interface VitrineStyle { wall: Wall; frame: Frame; color: string; light: Light }
export type Wall = 'velours' | 'bois' | 'marbre' | 'carbone' | 'cosmos' | 'neon' | 'holo';
export type Frame = 'or' | 'argent' | 'bronze' | 'laque' | 'bois' | 'prisme';
export type Light = 'chaude' | 'froide' | 'couleur' | 'arcenciel';

export const DEFAULT_VITRINE: VitrineStyle = { wall: 'velours', frame: 'or', color: '#7a1f3d', light: 'chaude' };
export const WALLS: [Wall, string][] = [['velours', 'Velours'], ['bois', 'Bois'], ['marbre', 'Marbre'], ['carbone', 'Carbone'], ['cosmos', 'Cosmos'], ['neon', 'Néon'], ['holo', 'Holo']];
export const FRAMES: [Frame, string][] = [['or', 'Or'], ['argent', 'Argent'], ['bronze', 'Bronze'], ['laque', 'Laque noire'], ['bois', 'Bois'], ['prisme', 'Prisme']];
export const LIGHTS: [Light, string][] = [['chaude', 'Chaude'], ['froide', 'Froide'], ['couleur', 'Teintée'], ['arcenciel', 'Arc-en-ciel']];
export const SWATCHES = ['#7a1f3d', '#1d2f9e', '#0f6b5c', '#5b2a86', '#b0571a', '#1b1d26', '#c9a227', '#2d6a2f', '#e0457b', '#3aa6c9'];

export function readStyle(v: unknown): VitrineStyle {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Partial<VitrineStyle>;
  return {
    wall: WALLS.some(([k]) => k === o.wall) ? o.wall! : DEFAULT_VITRINE.wall,
    frame: FRAMES.some(([k]) => k === o.frame) ? o.frame! : DEFAULT_VITRINE.frame,
    color: /^#[0-9a-f]{6}$/i.test(o.color ?? '') ? o.color! : DEFAULT_VITRINE.color,
    light: LIGHTS.some(([k]) => k === o.light) ? o.light! : DEFAULT_VITRINE.light,
  };
}

/**
 * A 3D display case: the cards stand on two lit glass shelves inside a framed case, behind a
 * pane of glass whose reflections follow the tilt. Wall, frame, colour and light are the player's.
 */
export function Vitrine({ ids, style, shiny, onTap, slots = 6 }: { ids: number[]; style: VitrineStyle; shiny?: (id: number) => boolean; onTap?: (id: number) => void; slots?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? attachTilt(ref.current, { max: 9, idle: true }) : undefined), []);
  const cells = Array.from({ length: slots }, (_, i) => ids[i]);
  return (
    <div ref={ref} class={`vitrine w-${style.wall} f-${style.frame} l-${style.light}`} style={{ '--vc': style.color }}>
      <div class="vit-case">
        <div class="vit-wall" />
        <div class="vit-spots" />
        {[0, 1].map((row) => (
          <div class="vit-row" key={row}>
            {cells.slice(row * 3, row * 3 + 3).map((id, i) => (
              <div class="vit-slot" key={`${row}-${i}`} style={{ '--i': row * 3 + i }}>
                {id ? (
                  <button onClick={() => onTap?.(id)} aria-label={cardOf(id)?.title ?? 'Carte'} disabled={!onTap}>
                    <Card card={cardOf(id)} shiny={shiny?.(id)} px={120} />
                  </button>
                ) : <div class="vit-empty" />}
                <div class="vit-stand" />
              </div>
            ))}
            <div class="vit-shelf" />
          </div>
        ))}
        <div class="vit-glass" />
      </div>
      <div class="vit-frame" />
    </div>
  );
}
