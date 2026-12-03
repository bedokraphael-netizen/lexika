import { useEffect, useMemo, useState } from 'preact/hooks';
import { save, toast } from '../../state/store';
import { cardOf } from '../../state/cards';
import { RARITY_NAMES } from '../../domain/rarity';
import { normalize } from '../../wiki/text';
import { ensureCards, getCard } from '../../wiki/cache';
import { friends, giftCard, proposeTrade, removeFriend, showcaseIds, showcaseStyle } from '../../social/net';
import { Vitrine, readStyle } from '../components/Vitrine';
import { Avatar } from '../components/Avatar';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { closeSheet } from '../router';

type Mode = { k: 'view' } | { k: 'gift' } | { k: 'want' } | { k: 'give'; want: number } | { k: 'confirm-gift'; give: number } | { k: 'confirm-trade'; give: number; want: number };

/** A friend's profile: showcase, collection, and the gift / trade flows. */
export function Friend({ id, top }: { id: string; top: boolean }) {
  const f = friends.value.find((x) => x.id === id);
  const [mode, setMode] = useState<Mode>({ k: 'view' });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const theirIds = useMemo(() => Object.keys(f?.col ?? {}).map(Number), [f?.col]);
  useEffect(() => {
    const missing = theirIds.filter((x) => !getCard(x)).slice(0, 200);
    if (missing.length) void ensureCards(missing);
  }, [theirIds]);
  if (!f) return <Sheet title="Ami" top={top}><div class="empty"><p>Cet ami n’est plus dans ta liste.</p></div></Sheet>;

  const theirs = [...theirIds].sort((a, b) => (cardOf(b)?.rarity ?? -1) - (cardOf(a)?.rarity ?? -1));
  const run = async (fn: () => Promise<string | null>, ok: string) => {
    setBusy(true); const err = await fn(); setBusy(false);
    toast(err ?? ok); if (!err) { setMode({ k: 'view' }); setNote(''); }
  };

  return (
    <Sheet title={f.name} top={top}>
      <div class="friend-head">
        <Avatar name={f.name} src={f.avatar} size={76} />
        <div class="grow">
          <h2 class="h2" style="margin:0">{f.name}</h2>
          <div class="dim" style="font-size:13px">{f.uniques.toLocaleString('fr-FR')} cartes uniques · {f.score.toLocaleString('fr-FR')} points</div>
        </div>
      </div>

      {mode.k === 'view' && (
        <>
          <div class="detail-actions" style="grid-template-columns:1fr 1fr">
            <button class="btn primary" onClick={() => setMode({ k: 'gift' })}><Icon name="gift" />Offrir une carte</button>
            <button class="btn" onClick={() => setMode({ k: 'want' })}><Icon name="swap" />Proposer un échange</button>
          </div>
          {showcaseIds(f).length > 0 && (
            <div class="section"><h3 class="h2" style="margin-bottom:10px">Sa vitrine</h3>
              <Vitrine ids={showcaseIds(f)} style={readStyle(showcaseStyle(f))} onTap={(c) => setMode({ k: 'give', want: c })} />
            </div>
          )}
          <div class="section"><h3 class="h2" style="margin-bottom:10px">Sa collection</h3>
            <div class="pick-grid">{theirs.slice(0, 120).map((c) => <button key={c} onClick={() => setMode({ k: 'give', want: c })} aria-label={`Échanger contre ${cardOf(c)?.title ?? 'cette carte'}`}><Card card={cardOf(c)} px={110} /></button>)}</div>
            {theirs.length > 120 && <p class="dim" style="text-align:center">+ {theirs.length - 120} autres cartes</p>}
          </div>
          <button class="btn small danger" style="margin-top:22px" onClick={async () => { if (confirm(`Retirer ${f.name} de tes amis ?`)) { const e = await removeFriend(f.id); toast(e ?? 'Ami retiré'); if (!e) closeSheet(); } }}>Retirer de mes amis</button>
        </>
      )}

      {mode.k === 'want' && (
        <Step title="Quelle carte de son classeur veux-tu ?" back={() => setMode({ k: 'view' })}>
          <Picker ids={theirs} onPick={(c) => setMode({ k: 'give', want: c })} />
        </Step>
      )}
      {mode.k === 'give' && (
        <Step title={`Que lui donnes-tu contre « ${cardOf(mode.want)?.title ?? '…'} » ?`} back={() => setMode({ k: 'view' })}>
          <Picker mine onPick={(c) => setMode({ k: 'confirm-trade', give: c, want: mode.want })} />
        </Step>
      )}
      {mode.k === 'gift' && (
        <Step title={`Quelle carte offrir à ${f.name} ?`} back={() => setMode({ k: 'view' })}>
          <Picker mine onPick={(c) => setMode({ k: 'confirm-gift', give: c })} />
        </Step>
      )}
      {mode.k === 'confirm-trade' && (
        <Step title="Ta proposition" back={() => setMode({ k: 'give', want: mode.want })}>
          <div class="trade-cards big">
            <div><Card card={cardOf(mode.give)} px={150} /><span class="dim">Tu donnes</span></div>
            <Icon name="swap" />
            <div><Card card={cardOf(mode.want)} px={150} /><span class="dim">Tu reçois</span></div>
          </div>
          <p class="dim" style="text-align:center;font-size:13px">Ta carte est mise de côté. Si {f.name} refuse ou si tu annules, elle te revient.</p>
          <button class="btn primary block" disabled={busy} onClick={() => run(() => proposeTrade(f.id, mode.give, mode.want), `Proposition envoyée à ${f.name}`)}>Envoyer la proposition</button>
        </Step>
      )}
      {mode.k === 'confirm-gift' && (
        <Step title="Ton cadeau" back={() => setMode({ k: 'gift' })}>
          <div class="trade-cards big"><div><Card card={cardOf(mode.give)} px={170} /></div></div>
          <label class="field" style="margin:12px 0"><input value={note} maxLength={140} placeholder="Un petit mot (facultatif)" onInput={(e) => setNote((e.target as HTMLInputElement).value)} aria-label="Message" /></label>
          <button class="btn primary block" disabled={busy} onClick={() => run(() => giftCard(f.id, mode.give, note.trim() || undefined), `Carte offerte à ${f.name} !`)}><Icon name="gift" />Offrir</button>
        </Step>
      )}
    </Sheet>
  );
}

function Step({ title, back, children }: { title: string; back: () => void; children: preact.ComponentChildren }) {
  return (
    <div class="section">
      <div class="row" style="margin-bottom:12px"><button class="icon-btn" onClick={back} aria-label="Retour"><Icon name="left" /></button><h3 class="h2 grow" style="margin:0">{title}</h3></div>
      {children}
    </div>
  );
}

/** Card grid with search: either the player's own tradable cards, or a given list. */
function Picker({ ids, mine, onPick }: { ids?: number[]; mine?: boolean; onPick: (id: number) => void }) {
  const [q, setQ] = useState('');
  const s = save.value;
  const list = useMemo(() => {
    const base = mine ? Object.keys(s.col).map(Number).filter((id) => !s.col[id].locked) : ids ?? [];
    const nq = normalize(q.trim());
    return base.filter((id) => !nq || normalize(cardOf(id)?.title ?? '').includes(nq))
      .sort((a, b) => (cardOf(b)?.rarity ?? -1) - (cardOf(a)?.rarity ?? -1));
  }, [mine, ids, q, s.col]);
  return (
    <>
      <label class="field" style="margin-bottom:12px"><Icon name="search" /><input type="search" value={q} placeholder="Chercher une carte" onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Chercher" /></label>
      {list.length === 0 ? <div class="empty"><p>{mine ? 'Aucune carte disponible (les cartes verrouillées ne peuvent pas partir).' : 'Rien ici.'}</p></div> : (
        <div class="pick-grid">
          {list.slice(0, 150).map((id) => {
            const c = cardOf(id);
            return (
              <button key={id} onClick={() => onPick(id)} aria-label={c ? `${c.title}, ${RARITY_NAMES[c.rarity]}` : 'Carte'}>
                <Card card={c} shiny={mine ? (s.col[id]?.shiny ?? 0) > 0 : false} px={110} />
                {mine && (s.col[id]?.n ?? 0) > 1 && <span class="pick-n">×{s.col[id].n}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
