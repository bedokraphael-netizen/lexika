import { Avatar, photoToAvatar } from '../components/Avatar';
import { BUILD } from '../../build';
import { FRAMES, LIGHTS, SWATCHES, Vitrine, WALLS, readStyle, type VitrineStyle } from '../components/Vitrine';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PulledCard, Rarity } from '../../domain/types';
import { RARITY_COLORS, RARITY_NAMES } from '../../domain/rarity';
import {
  ACHIEVEMENTS, FORGE_COST, MILESTONES, MISSIONS, claimMilestone, claimMission, forge, forgeCandidates, missionDay, missionsDone,
  resetGame, save, setAdmin, setName, toast, update, OpenError,
} from '../../state/store';
import { MARKET_VALUE } from '../../state/market';
import { cardOf } from '../../state/cards';
import { getCardsByIds, searchArticles, randomCards, type SearchHit } from '../../wiki/api';
import { putCards } from '../../wiki/cache';
import { fillPools } from '../../wiki/pools';
import { NetworkError } from '../../wiki/http';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { Img } from '../components/Img';
import { openSheet } from '../router';
import { Reveal } from '../opening/Reveal';
import { scoreOf } from '../../state/score';

/* ---------------- Missions: welcome week ---------------- */
export function Missions({ top }: { top: boolean }) {
  const s = save.value;
  const [day, setDay] = useState(missionDay.value);
  const done = missionsDone.value;
  return (
    <Sheet title="Semaine de bienvenue" top={top}>
      <p class="muted" style="margin-top:0">21 missions, une nouvelle journée chaque jour. Chaque mission rapporte 100 WikiPièces.</p>
      <div class="progress" aria-label={`${done} missions sur 21`}><i style={{ width: `${(done / 21) * 100}%` }} /></div>
      <div class="row" style="justify-content:space-between;margin-top:10px">
        {MILESTONES.map(([at, label]) => (
          <button class="btn small" disabled={done < at || !!s.milestones[at]} onClick={() => { if (claimMilestone(at)) toast(`Palier ${at} : ${label}`); }}>
            {s.milestones[at] ? <Icon name="check" /> : <b>{at}</b>} {label}
          </button>
        ))}
      </div>
      <div class="days" role="group" aria-label="Jours">
        {MISSIONS.map((m, d) => (
          <button aria-pressed={day === d} disabled={d > missionDay.value} onClick={() => setDay(d)}>J{d + 1}<small>{m.list.filter((_, i) => s.missions[`${d}-${i}`]).length}/3</small></button>
        ))}
      </div>
      <h3 class="h2" style="margin:6px 0 10px">{MISSIONS[day].day}</h3>
      <div class="list">
        {MISSIONS[day].list.map(([label, probe, goal], i) => {
          const key = `${day}-${i}`; const v = Math.min(goal, probe(s)); const claimed = !!s.missions[key];
          return (
            <div class={`mission ${claimed ? 'done' : ''}`} key={key}>
              <div class="grow">
                <b>{label}</b>
                <div class="progress" style="margin-top:6px"><i style={{ width: `${(v / goal) * 100}%` }} /></div>
              </div>
              <span class="dim" style="font-variant-numeric:tabular-nums">{v}/{goal}</span>
              <button class="btn small primary" disabled={claimed || v < goal} onClick={() => { if (claimMission(day, i)) toast('+100 WikiPièces'); }}>
                {claimed ? <Icon name="check" /> : '+100'}
              </button>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/* ---------------- Notifications ---------------- */
export function Notes({ top }: { top: boolean }) {
  const notes = save.value.notes;
  useEffect(() => { if (notes.some((n) => !n.read)) update((s) => { s.notes.forEach((n) => { n.read = true; }); }); }, []);
  return (
    <Sheet title="Notifications" top={top}>
      {notes.length === 0 ? <div class="empty"><p>Rien de neuf pour l’instant.</p></div> : (
        <div class="list">{notes.map((n, i) => (
          <div class="mission" key={i}>
            <span class="grow">{n.text}</span>
            <span class="dim" style="font-size:12px;white-space:nowrap">{new Date(n.at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        ))}</div>
      )}
    </Sheet>
  );
}

/* ---------------- Profile ---------------- */
export function Profile({ top }: { top: boolean }) {
  const s = save.value;
  const [editV, setEditV] = useState(false);
  const [name, setN] = useState(s.name);
  const ids = Object.keys(s.col).map(Number);
  const total = Object.values(s.col).reduce((a, o) => a + o.n, 0);
  const dist = useMemo(() => { const d = [0, 0, 0, 0, 0, 0]; ids.forEach((id) => { const c = cardOf(id); if (c) d[c.rarity]++; }); return d; }, [s.col]);
  const value = ids.reduce((a, id) => { const c = cardOf(id); return a + (c ? MARKET_VALUE[c.rarity] * s.col[id].n : 0); }, 0);
  const achieved = ACHIEVEMENTS.filter(([k]) => s.ach[k]).length;
  return (
    <Sheet title="Profil" top={top}>
      <form class="row" onSubmit={(e) => { e.preventDefault(); setName(name.trim().slice(0, 24)); toast('Pseudo enregistré'); }}>
        <label class="avatar-pick" aria-label="Changer ma photo de profil">
          <Avatar name={s.name || 'L'} src={s.avatar} size={60} me />
          <span class="avatar-edit"><Icon name="camera" /></span>
          <input type="file" accept="image/*" onChange={async (e) => {
            const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
            try { const url = await photoToAvatar(f); update((x) => { x.avatar = url; }); toast('Photo de profil mise à jour'); }
            catch { toast('Impossible de lire cette photo'); }
          }} />
        </label>
        <label class="field grow"><input value={name} placeholder="Ton pseudo" maxLength={24} onInput={(e) => setN((e.target as HTMLInputElement).value)} aria-label="Pseudo" /></label>
        <button class="btn" type="submit" disabled={name.trim() === s.name}>OK</button>
      </form>

      <div class="section">
        <div class="section-head"><h3 class="h2">Vitrine</h3><span class="dim" style="font-size:13px">Épingle jusqu’à 6 cartes depuis leur fiche</span></div>
        <Vitrine ids={s.vitrine} style={readStyle(s.vstyle)} shiny={(id) => (s.col[id]?.shiny ?? 0) > 0} onTap={(id) => openSheet({ kind: 'card', id })} />
        <button class="btn small" style="margin-top:12px" aria-expanded={editV} onClick={() => setEditV(!editV)}><Icon name="spark" />{editV ? 'Terminer' : 'Personnaliser ma vitrine'}</button>
        {editV && <VitrineEditor />}
      </div>

      <div class="section panel glass">
        <h3 class="h2" style="margin-bottom:8px">Ma collection</h3>
        <div class="kv"><span>Cartes uniques</span><b>{ids.length.toLocaleString('fr-FR')}</b></div>
        <div class="kv"><span>Cartes au total</span><b>{total.toLocaleString('fr-FR')}</b></div>
        <div class="distribution" style="margin:10px 0" aria-label="Répartition par rareté">
          {dist.map((n, r) => n ? <i style={{ width: `${(n / Math.max(1, ids.length)) * 100}%`, background: RARITY_COLORS[r] }} title={`${RARITY_NAMES[r]} : ${n}`} /> : null)}
        </div>
        <div class="row wrap" style="gap:12px;font-size:13px">{dist.map((n, r) => <span><span style={{ color: RARITY_COLORS[r] }}>◆</span> {RARITY_NAMES[r]} {n}</span>)}</div>
      </div>

      <div class="section panel glass">
        <h3 class="h2" style="margin-bottom:8px">Mes stats</h3>
        <div class="kv"><span>Valeur estimée</span><b>{value.toLocaleString('fr-FR')} WikiPièces</b></div>
        <div class="kv"><span>Score du classement</span><b>{scoreOf(s).toLocaleString('fr-FR')}</b></div>
        <div class="kv"><span>Boosters ouverts</span><b>{s.st.packs.toLocaleString('fr-FR')}</b></div>
        <div class="kv"><span>Brillantes obtenues</span><b>{s.st.shiny}</b></div>
        <div class="kv"><span>Succès</span><b>{achieved}/{ACHIEVEMENTS.length}</b></div>
      </div>

      <div class="section">
        <h3 class="h2" style="margin-bottom:6px">Succès</h3>
        {ACHIEVEMENTS.map(([k, label, , reward]) => (
          <div class={`ach ${s.ach[k] ? 'on' : ''}`} key={k}>
            <span class="medal"><Icon name="trophy" /></span>
            <span>{label}</span>
            <span class="dim" style="font-size:13px">+{reward}</span>
          </div>
        ))}
      </div>

      <div class="section panel glass">
        <h3 class="h2" style="margin-bottom:8px">Réglages</h3>
        <label class="kv" style="cursor:pointer"><span>Réduire les animations</span>
          <input type="checkbox" checked={s.settings.reduceMotion} onChange={(e) => update((x) => { x.settings.reduceMotion = (e.target as HTMLInputElement).checked; })} />
        </label>
        <label class="kv" style="cursor:pointer"><span>Mode administrateur<br /><small class="dim">Boosters illimités et gratuits sur cet appareil</small></span>
          <input type="checkbox" checked={s.settings.admin} onChange={(e) => { const on = (e.target as HTMLInputElement).checked; setAdmin(on); toast(on ? 'Mode admin : boosters illimités' : 'Mode admin désactivé'); }} />
        </label>
        <button class="btn small danger" style="margin-top:12px" onClick={() => { if (confirm('Effacer toute ta progression sur cet appareil ? Cette action est définitive.')) { resetGame(); toast('Nouvelle partie'); } }}>Recommencer à zéro</button>
        <p class="dim" style="font-size:12px;margin:12px 0 0">Textes et images issus de Wikipédia (licence CC BY-SA 4.0) et de Wikimedia Commons. Lexika n’est pas affilié à la Wikimedia Foundation.</p>
      </div>
      <p class="dim" style="text-align:center;font-size:12px;margin-top:18px">Version {BUILD}</p>
    </Sheet>
  );
}

/* ---------------- Encyclopedia search (any French Wikipedia article) ---------------- */
export function Search({ top, q: q0 = '' }: { top: boolean; q?: string }) {
  const [q, setQ] = useState(q0);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [opening, setOpening] = useState<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const counted = useRef(false);

  useEffect(() => {
    const term = q.trim();
    ctrl.current?.abort();
    if (term.length < 2) { setHits([]); setState('idle'); return; }
    const c = (ctrl.current = new AbortController());
    const t = setTimeout(async () => {
      setState('loading');
      try {
        const r = await searchArticles(term, { signal: c.signal });
        if (c.signal.aborted) return;
        setHits(r); setState('idle');
        if (!counted.current) { counted.current = true; update((s) => { s.st.searches++; }); }
      } catch (e) { if (!c.signal.aborted) setState(e instanceof NetworkError || e instanceof Error ? 'error' : 'idle'); }
    }, 220);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);

  const open = async (id: number) => {
    setOpening(id);
    try {
      const cards = await getCardsByIds([id]);
      if (!cards.length) { toast('Cet article ne peut pas devenir une carte (page d’homonymie ?)'); return; }
      putCards(cards);
      openSheet({ kind: 'card', id, from: 'search' });
    } catch { toast('Wikipédia ne répond pas, réessaie'); }
    finally { setOpening(null); }
  };
  const lucky = async () => {
    setOpening(-1);
    try { const r = (await randomCards()).filter((c) => c.image); if (r[0]) { putCards(r); openSheet({ kind: 'card', id: r[0].id, from: 'search' }); } }
    catch { toast('Wikipédia ne répond pas, réessaie'); }
    finally { setOpening(null); }
  };

  return (
    <Sheet title="Catalogue Wikipédia" top={top}>
      <p class="muted" style="margin-top:0">Plus de 2,6 millions d’articles en français : cherche n’importe quel sujet pour voir sa carte et sa rareté.</p>
      <div class="row">
        <label class="field grow"><Icon name="search" />
          <input type="search" autoFocus placeholder="Ex. Marie Curie, Tour Eiffel, Python…" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Chercher un article" />
          {state === 'loading' && <span class="spinner" />}
        </label>
        <button class="btn" onClick={() => void lucky()} disabled={opening !== null} aria-label="Article au hasard"><Icon name="dice" /></button>
      </div>
      {state === 'error' && <div class="err" style="margin-top:12px">Impossible de joindre Wikipédia. Vérifie ta connexion.</div>}
      <div class="results" aria-live="polite">
        {hits.map((h) => (
          <button class="result" key={h.id} onClick={() => void open(h.id)} disabled={opening !== null}>
            <span class="th">{h.image && !h.sensitive ? <Img src={h.image} w={0} h={0} alt="" width={56} eager frameAspect={1} /> : null}{opening === h.id && <span class="spinner" style="position:absolute;inset:16px" />}</span>
            <span style="min-width:0"><b>{h.title}</b><span>{h.label || 'Article de Wikipédia'}</span></span>
          </button>
        ))}
      </div>
      {q.trim().length >= 2 && state === 'idle' && hits.length === 0 && <div class="empty"><p>Aucun article trouvé.</p></div>}
    </Sheet>
  );
}

/* ---------------- La Forge: 10 duplicates → 1 card of the next rarity ---------------- */
export function Forge({ top }: { top: boolean }) {
  const [result, setResult] = useState<PulledCard | null>(null);
  void save.value;
  useEffect(() => { void fillPools(); }, []);
  if (result) return <Reveal pulled={[result]} onDone={() => setResult(null)} />;
  return (
    <Sheet title="La Forge" top={top}>
      <p class="muted" style="margin-top:0">Fond {FORGE_COST} doublons d’une rareté pour forger une carte garantie de la rareté supérieure. Les cartes verrouillées, favorites ou en vitrine ne sont jamais utilisées, et tu gardes toujours un exemplaire.</p>
      <div class="list">
        {([0, 1, 2, 3, 4] as Rarity[]).map((r) => {
          const n = forgeCandidates(r).length;
          return (
            <div class="mission" key={r}>
              <span style={{ color: RARITY_COLORS[r], fontSize: '20px' }}>◆</span>
              <div class="grow">
                <b>{RARITY_NAMES[r]} → {RARITY_NAMES[r + 1]}</b>
                <div class="progress" style="margin-top:6px"><i style={{ width: `${Math.min(100, (n / FORGE_COST) * 100)}%` }} /></div>
              </div>
              <span class="dim">{Math.min(n, FORGE_COST)}/{FORGE_COST}</span>
              <button class="btn small primary" disabled={n < FORGE_COST} onClick={() => {
                try { const p = forge(r); if (p) setResult(p); } catch (e) { toast(e instanceof OpenError ? e.message : 'Forge impossible'); }
              }}>Forger</button>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

/** Wall, frame, colour and light of the player's showcase. */
function VitrineEditor() {
  const st = readStyle(save.value.vstyle);
  const set = (p: Partial<VitrineStyle>) => update((x) => { x.vstyle = { ...readStyle(x.vstyle), ...p }; });
  return (
    <div class="vit-editor">
      <div><h4>Fond</h4><div class="vit-opts">{WALLS.map(([k, n]) => <button class="vit-opt" aria-pressed={st.wall === k} onClick={() => set({ wall: k })}>{n}</button>)}</div></div>
      <div><h4>Cadre</h4><div class="vit-opts">{FRAMES.map(([k, n]) => <button class="vit-opt" aria-pressed={st.frame === k} onClick={() => set({ frame: k })}>{n}</button>)}</div></div>
      <div><h4>Couleur</h4><div class="vit-opts">
        {SWATCHES.map((c) => <button class="vit-swatch" style={{ background: c }} aria-label={`Couleur ${c}`} aria-pressed={st.color === c} onClick={() => set({ color: c })} />)}
        <label class="vit-swatch custom" aria-label="Couleur personnalisée"><input type="color" value={st.color} onInput={(e) => set({ color: (e.target as HTMLInputElement).value })} /></label>
      </div></div>
      <div><h4>Lumière</h4><div class="vit-opts">{LIGHTS.map(([k, n]) => <button class="vit-opt" aria-pressed={st.light === k} onClick={() => set({ light: k })}>{n}</button>)}</div></div>
    </div>
  );
}
