import { useEffect, useRef, useState } from 'preact/hooks';
import type { PulledCard } from '../../domain/types';
import { PACKS, RESERVE_MAX, canOpen, isAdmin, openPack, reserveState, save, toast, OpenError, missionsDone } from '../../state/store';
import { getCard } from '../../wiki/cache';
import { fillPools, fillTheme, poolTotal, themeTotal } from '../../wiki/pools';
import { pictureUrls, thumb } from '../../wiki/api';
import { PACK_REFERENCES } from '../../domain/references';
import type { BoosterStage } from '../opening/Booster3D';
import { Reveal } from '../opening/Reveal';
import { Icon } from '../components/Icon';
import { warmPackThumb } from '../components/PackThumb';
import { openSheet } from '../router';

type Phase = 'idle' | 'loading' | 'open' | 'emerge' | 'reveal';
/** Pack pictures seen before are remembered, so the boosters are illustrated instantly next time. */
const ART_KEY = 'lexika:art:v2';
const fetchedArt = new Set<string>();
const artCache: Record<string, string[]> = (() => { try { return JSON.parse(localStorage.getItem(ART_KEY) ?? '{}'); } catch { return {}; } })();
function rememberArt(kind: string, urls: string[]) {
  artCache[kind] = [...urls, ...(artCache[kind] ?? []).filter((u) => !urls.includes(u))].slice(0, 12);
  try { localStorage.setItem(ART_KEY, JSON.stringify(artCache)); } catch { /* ignore */ }
}
function fontsReady() {
  const f = document.fonts;
  if (!f?.load) return Promise.resolve();
  return Promise.race([Promise.all([f.load('100px "Lilita One"'), f.load('900 40px "Nunito Variable"')]).then(() => {}), new Promise<void>((r) => setTimeout(r, 1500))]);
}
let sharedStage: BoosterStage | null = null;
/** Asked once per session: creating a WebGL context is expensive (~50 ms on a phone), and browsers
 *  only allow a handful at a time — re-checking on every render used to cost a frame per tear step. */
let hasGL: boolean | undefined;
function webglAvailable() {
  if (hasGL !== undefined) return hasGL;
  try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); hasGL = !!g; (g as WebGLRenderingContext | null)?.getExtension('WEBGL_lose_context')?.loseContext(); }
  catch { hasGL = false; }
  return hasGL;
}

/**
 * Centres a pack chip in its own row. (scrollIntoView would also scroll every scrollable parent,
 * which pushed the whole screen sideways and left it stuck off-centre.)
 */
function centerChip(n: number, smooth: boolean) {
  const el = document.getElementById(`pk-${PACKS[n].kind}`); const row = el?.parentElement;
  if (!el || !row) return;
  const a = el.getBoundingClientRect(), b = row.getBoundingClientRect();
  row.scrollTo({ left: row.scrollLeft + (a.left - b.left) - (row.clientWidth - a.width) / 2, behavior: smooth ? 'smooth' : 'auto' });
}

const fmtClock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function Boosters() {
  const host = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [tear, setTear] = useState(0);
  const [pulled, setPulled] = useState<PulledCard[]>([]);
  const [, setNow] = useState(Date.now());
  const gl = useRef(webglAvailable());
  const stageRef = useRef<BoosterStage | null>(null);
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const idxRef = useRef(idx); idxRef.current = idx;
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const cardsReady = useRef<Promise<void>>(Promise.resolve());
  const def = PACKS[idx];
  const res = reserveState();
  const s = save.value;

  // one WebGL context for the whole session, re-mounted when the tab comes back
  useEffect(() => {
    if (!gl.current || !host.current) return;
    let alive = true;
    // three.js is its own chunk: the rest of the app is usable while it downloads
    void Promise.all([import('../opening/Booster3D'), fontsReady()]).then(([{ BoosterStage }]) => {
      if (!alive || !host.current) return;
      try { sharedStage ??= new BoosterStage(); } catch { gl.current = false; setNow(Date.now()); return; }
      const st = (stageRef.current = sharedStage);
      st.mount(host.current);
      st.setMode('idle');
      st.setPack(PACKS[idxRef.current]);
      for (const p of PACKS) { const urls = artCache[p.kind]; if (urls?.length) st.setPhotos(p, [...urls].sort(() => Math.random() - 0.5)); }
      setReady(true);
    }).catch(() => { gl.current = false; setNow(Date.now()); });
    return () => { alive = false; stageRef.current?.unmount(); stageRef.current = null; };
  }, []);

  useEffect(() => {
    const st = stageRef.current; if (!st) return;
    st.setHandlers({
      tap: () => { if (phaseRef.current === 'idle') void start(); },
      swipe: (d?: number) => { if (phaseRef.current === 'idle') move(d ?? 1); },
      tearing: (p?: number) => setTear((p ?? 0) > 0 ? 1 : 0), // only the hint text depends on it: one render, not one per frame
      torn: () => { void onTorn(); },
    }); // replaced on each render so the handlers always see fresh state
  });

  // each pack shows the pictures of its ~10 reference articles in turn (one request per pack,
  // remembered for next time); the visible pack and its neighbours are served first
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const order = [0, 1, -1, ...PACKS.map((_, k) => k)].map((d, i) => (i < 3 ? (idx + d + PACKS.length) % PACKS.length : d));
    const done = new Set<number>();
    void (async () => {
      for (const k of order) {
        if (!alive || done.has(k)) continue;
        done.add(k);
        const p = PACKS[k];
        if (fetchedArt.has(p.kind)) continue;
        try {
          const urls = await pictureUrls(PACK_REFERENCES[p.kind] ?? PACK_REFERENCES.classique);
          fetchedArt.add(p.kind);
          if (!alive) return;
          stageRef.current?.setPhotos(p, urls);
          rememberArt(p.kind, urls);
        } catch { /* offline: the remembered pictures (if any) keep showing */ }
      }
    })();
    // card pools for the visible theme and its neighbours, so opening never waits
    for (const d of [0, 1, -1]) {
      const p = PACKS[(idx + d + PACKS.length) % PACKS.length];
      if (p.theme) void fillTheme(p.theme);
    }
    return () => { alive = false; };
  }, [ready, idx]);

  // the chip row is rebuilt each time the screen comes back to idle (after an opening): re-centre it
  useEffect(() => { if (phase === 'idle') centerChip(idxRef.current, false); }, [phase]);
  // the packs on each side are ready before the finger pulls them in
  useEffect(() => {
    if (!ready) return;
    const n = PACKS.length;
    stageRef.current?.setNeighbors(PACKS[(idx - 1 + n) % n], PACKS[(idx + 1) % n]);
  }, [ready, idx]);

  useEffect(() => {
    if (res.nextIn <= 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [res.nextIn > 0]);

  const select = (n: number, d: number) => {
    if (n === idx) return;
    setIdx(n);
    stageRef.current?.setPack(PACKS[n], d);
    centerChip(n, true);
  };
  const move = (d: number) => select((idx + d + PACKS.length) % PACKS.length, d);

  async function start() {
    const err = canOpen(def.kind);
    if (err) { toast(err); return; }
    // open mode starts at once; if the cards are still on their way, they are fetched while
    // the player tears the strip (onTorn waits for them only if really needed)
    if (have() < def.size + 2) cardsReady.current = (def.theme ? fillTheme(def.theme, 4) : fillPools(4)).catch(() => {});
    else cardsReady.current = Promise.resolve();
    setTear(0);
    warmPackThumb(def); // the reveal shows the pack the cards come out of
    if (!stageRef.current) { await onTorn(); return; }
    stageRef.current.setMode('open');
    setPhase('open');
  }
  const have = () => (def.theme ? themeTotal(def.theme) : poolTotal());

  async function onTorn() {
    if (have() < def.size) {
      setWaiting(true);
      await Promise.race([cardsReady.current, new Promise((r) => setTimeout(r, 12000))]);
      setWaiting(false);
      if (have() < def.size) { toast('Wikipédia ne répond pas. Vérifie ta connexion et réessaie.'); stageRef.current?.setMode('idle'); setPhase('idle'); return; }
    }
    let got: PulledCard[];
    try { got = openPack(def.kind); }
    catch (e) { toast(e instanceof OpenError ? e.message : 'Ouverture impossible'); stageRef.current?.setMode('idle'); setPhase('idle'); return; }
    // download and decode every picture while the cards rise out of the pack, so each one is
    // ready (no pop-in, no decode hitch) when it is turned over
    const decoded = Promise.all(got.map((p) => {
      const c = getCard(p.id); if (!c?.image) return null;
      const im = new Image(); im.src = thumb(c.image, 380 * 0.9 * Math.min(2, devicePixelRatio || 1));
      return im.decode().catch(() => {});
    }));
    setPulled(got);
    // the strip flies off, then the cards come out of the pack in the reveal itself (one smooth
    // CSS animation, on the compositor) — the 3D scene stops drawing while the reveal covers it
    if (stageRef.current) { setPhase('emerge'); await new Promise((r) => setTimeout(r, 380)); stageRef.current.pause(true); }
    // the cards arrive face down: their pictures keep decoding while the first one is turned over,
    // so the reveal never waits for the network
    void decoded;
    setPhase('reveal');
  }

  const done = (again: boolean) => {
    stageRef.current?.pause(false);
    setPhase('idle'); setPulled([]);
    stageRef.current?.setMode('idle');
    if (again) setTimeout(() => void start(), 250);
  };

  const owned = Object.keys(s.col).length;
  return (
    <section class="screen boosters" aria-label="Boosters">
      <div class="row booster-top">
        <button class="btn small glass" onClick={() => openSheet({ kind: 'missions' })}><Icon name="target" /> Missions {missionsDone.value}/21</button>
        <span class="grow" />
        <span class="dim" style="font-size:13px">{owned.toLocaleString('fr-FR')} cartes uniques</span>
      </div>

      <div class="stage" ref={host}>
        {!gl.current && (
          <button class="fallback-pack" onClick={() => void start()} aria-label={`Ouvrir le booster ${def.name}`}
            style={{ '--a': def.palette.a, '--b': def.palette.b }}>
            <span>LEXIKA</span><b>{def.name}</b><small>{def.size} cartes</small>
          </button>
        )}
        {gl.current && !ready && <div class="hint glass row"><span class="spinner" /> Préparation du booster…</div>}
        {phase === 'idle' && gl.current && ready && (
          <>
            <button class="icon-btn glass nav prev" onClick={() => move(-1)} aria-label="Booster précédent"><Icon name="left" /></button>
            <button class="icon-btn glass nav next" onClick={() => move(1)} aria-label="Booster suivant"><Icon name="right" /></button>
          </>
        )}
        {phase === 'open' && (
          <>
            <div class="hint glass" aria-live="polite">{tear > 0 ? 'Continue jusqu’au bout…' : 'Glisse le long du haut pour ouvrir  →'}</div>
          </>
        )}
        {(phase === 'loading' || waiting) && <div class="hint glass row"><span class="spinner" /> Les cartes arrivent de Wikipédia…</div>}
      </div>

      <div class="booster-side">
      {phase === 'emerge' ? <div style="height:56px" /> : phase === 'open' ? (
        <div class="row" style="margin-top:8px">
          <button class="btn" onClick={() => stageRef.current?.autoTear()}>Ouvrir d’un geste</button>
        </div>
      ) : (
        <>
          <div class="pack-info">
            <h2>{def.name}</h2>
            <p class="muted">{def.tagline}</p>
          </div>
          <div class="chips pack-chips" role="tablist" aria-label="Choisir un booster">
            {PACKS.map((p, k) => (
              <button id={`pk-${p.kind}`} role="tab" class="chip" aria-selected={k === idx} aria-pressed={k === idx} style={{ '--c': p.palette.ink }}
                onClick={() => select(k, k > idx ? 1 : -1)}>{p.name}</button>
            ))}
          </div>
          {isAdmin() ? (
            <div class="reserve glass" aria-label="Boosters illimités"><b style="font-size:20px">∞</b> <span class="dim">Mode admin · boosters illimités</span></div>
          ) : def.price === 0 ? (
            <div class="reserve glass" aria-label={`Réserve : ${res.n} boosters sur ${RESERVE_MAX}`}>
              <div class="slots">{Array.from({ length: RESERVE_MAX }, (_, k) => <i class={k < res.n ? 'on' : ''} />)}</div>
              <b>{res.n}/{RESERVE_MAX}</b>
              {res.nextIn > 0 && <span class="dim row" style="gap:4px"><Icon name="clock" /> +1 dans {fmtClock(res.nextIn)}</span>}
            </div>
          ) : (
            <div class="reserve glass"><span class="coin" /> <b>{def.price.toLocaleString('fr-FR')}</b> <span class="dim">WikiPièces</span></div>
          )}
          <button class={`btn open-cta ${def.kind === 'dore' ? 'gold' : 'primary'}`} disabled={phase !== 'idle'} onClick={() => void start()}>
            {def.price === 0 || isAdmin() ? 'Ouvrir' : 'Acheter et ouvrir'}
          </button>
        </>
      )}
      </div>

      {phase === 'reveal' && <Reveal pulled={pulled} onDone={done} accent={def.palette.ink} pack={def} />}
    </section>
  );
}
