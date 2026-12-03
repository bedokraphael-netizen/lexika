import { useEffect, useState } from 'preact/hooks';
import { save, toast } from '../../state/store';
import { scoreOf } from '../../state/score';
import { cardOf } from '../../state/cards';
import { addFriend, closeTrade, acceptTrade, connect, friends, me, online, shareInvite, socialEnabled, trades, sellers, type Trade } from '../../social/net';
import { Avatar } from '../components/Avatar';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { openSheet } from '../router';

/** Kept for older imports: the player's collection score. */
export const score = () => scoreOf(save.value);

export function Social() {
  const [tab, setTab] = useState<'friends' | 'trades' | 'rank'>('friends');
  useEffect(() => { void connect(); }, []);
  const pending = trades.value.filter((t) => t.status === 'pending' && t.to_id === me.value?.id).length;

  return (
    <section class="screen" aria-label="Social">
      <div class="section-head">
        <h1 class="h1">Social</h1>
        <div class="seg" role="group" aria-label="Vue">
          <button aria-pressed={tab === 'friends'} onClick={() => setTab('friends')}>Amis</button>
          <button aria-pressed={tab === 'trades'} onClick={() => setTab('trades')}>Échanges{pending ? <span class="seg-badge">{pending}</span> : null}</button>
          <button aria-pressed={tab === 'rank'} onClick={() => setTab('rank')}>Classement</button>
        </div>
      </div>
      {!socialEnabled ? (
        <div class="empty panel glass"><h3>Le jeu en ligne arrive</h3><p>Cette version n’est pas encore reliée au serveur des amis.</p></div>
      ) : online.value === 'connecting' || (online.value === 'off') ? (
        <div class="empty"><span class="spinner" style="display:inline-block" /><p>Connexion au serveur…</p></div>
      ) : online.value === 'error' ? (
        <div class="empty panel glass"><h3>Hors ligne</h3><p>Impossible de joindre le serveur des amis. Vérifie ta connexion.</p><button class="btn primary" onClick={() => void connect()}>Réessayer</button></div>
      ) : tab === 'friends' ? <Friends /> : tab === 'trades' ? <Trades /> : <Rank />}
    </section>
  );
}

function Friends() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const mine = me.value!;
  const add = async (e: Event) => {
    e.preventDefault(); if (!code.trim()) return;
    setBusy(true); const err = await addFriend(code); setBusy(false);
    if (err) toast(err); else setCode('');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(mine.code); toast('Code copié'); } catch { toast(mine.code); } };
  return (
    <>
      <div class="panel glass friend-code">
        <div class="grow">
          <div class="dim" style="font-size:13px">Ton code ami</div>
          <button class="code" onClick={copy} aria-label={`Copier le code ${mine.code}`}>{mine.code}<Icon name="copy" /></button>
        </div>
        <button class="btn primary" onClick={() => void shareInvite()}><Icon name="share" />Inviter</button>
      </div>
      <form class="row" style="margin:14px 0" onSubmit={add}>
        <label class="field grow"><Icon name="plus" /><input value={code} placeholder="Code d’un ami" autoCapitalize="characters" maxLength={8}
          onInput={(e) => setCode((e.target as HTMLInputElement).value.toUpperCase())} aria-label="Code ami" /></label>
        <button class="btn" type="submit" disabled={busy || code.trim().length < 6}>Ajouter</button>
      </form>
      {friends.value.length === 0 ? (
        <div class="empty panel glass"><h3>Pas encore d’amis</h3><p>Touche « Inviter » et envoie le lien : tes amis installent Lexika et sont ajoutés automatiquement.</p></div>
      ) : (
        <div class="list" role="list">
          {friends.value.map((f) => (
            <button class="friend glass" role="listitem" key={f.id} onClick={() => openSheet({ kind: 'friend', id: f.id })}>
              <Avatar name={f.name} src={f.avatar} size={46} />
              <div class="grow" style="text-align:left"><b>{f.name}</b><div class="dim" style="font-size:13px">{f.uniques.toLocaleString('fr-FR')} cartes · {f.score.toLocaleString('fr-FR')} pts · {seen(f.seen_at)}</div></div>
              <Icon name="right" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

const seen = (iso: string) => {
  const m = (Date.now() - Date.parse(iso)) / 60000;
  return m < 3 ? 'en ligne' : m < 60 ? `il y a ${Math.round(m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
};
const nameOf = (id: string) => sellers.value[id]?.name ?? 'Un joueur';

function Trades() {
  const uid = me.value!.id;
  const inc = trades.value.filter((t) => t.status === 'pending' && t.to_id === uid);
  const out = trades.value.filter((t) => t.status === 'pending' && t.from_id === uid);
  const past = trades.value.filter((t) => t.status !== 'pending').slice(0, 12);
  if (!trades.value.length) return <div class="empty panel glass"><h3>Aucun échange</h3><p>Ouvre la fiche d’un ami, touche une de ses cartes, puis choisis celle que tu lui proposes en échange.</p></div>;
  return (
    <>
      {inc.length > 0 && <div class="section"><h2 class="h2" style="margin-bottom:10px">On te propose</h2><div class="list">{inc.map((t) => <TradeRow t={t} key={t.id} />)}</div></div>}
      {out.length > 0 && <div class="section"><h2 class="h2" style="margin-bottom:10px">Tes propositions</h2><div class="list">{out.map((t) => <TradeRow t={t} key={t.id} />)}</div></div>}
      {past.length > 0 && <div class="section"><h2 class="h2" style="margin-bottom:10px">Historique</h2><div class="list">{past.map((t) => <TradeRow t={t} key={t.id} />)}</div></div>}
    </>
  );
}

function TradeRow({ t }: { t: Trade }) {
  const uid = me.value!.id;
  const incoming = t.to_id === uid;
  const [busy, setBusy] = useState(false);
  const own = save.value.col[t.want_card];
  const run = async (fn: () => Promise<string | null>, ok: string) => { setBusy(true); const err = await fn(); setBusy(false); toast(err ?? ok); };
  const other = nameOf(incoming ? t.from_id : t.to_id);
  const give = cardOf(t.give_card), want = cardOf(t.want_card);
  const status = { accepted: 'Conclu', declined: 'Refusé', cancelled: 'Annulé', pending: '' }[t.status];
  return (
    <div class="trade glass">
      <div class="trade-cards">
        <button onClick={() => openSheet({ kind: 'card', id: t.give_card })} aria-label={give?.title}><Card card={give} shiny={t.give_shiny} px={84} /></button>
        <Icon name="swap" />
        <button onClick={() => openSheet({ kind: 'card', id: t.want_card })} aria-label={want?.title}><Card card={want} px={84} /></button>
      </div>
      <div class="trade-meta">
        <p>{incoming ? <><b>{other}</b> te donne <b>{give?.title ?? '…'}</b> contre ta <b>{want?.title ?? '…'}</b></> : <>Tu donnes <b>{give?.title ?? '…'}</b> à <b>{other}</b> contre <b>{want?.title ?? '…'}</b></>}</p>
        {t.status === 'pending' ? (
          incoming ? (
            <div class="row">
              <button class="btn small primary" disabled={busy || !own || own.locked} onClick={() => run(() => acceptTrade(t), 'Échange conclu !')}>{!own ? 'Tu ne l’as plus' : own.locked ? 'Verrouillée' : 'Accepter'}</button>
              <button class="btn small" disabled={busy} onClick={() => run(() => closeTrade(t), 'Échange refusé')}>Refuser</button>
            </div>
          ) : <button class="btn small" disabled={busy} onClick={() => run(() => closeTrade(t), 'Proposition annulée, ta carte revient')}>Annuler</button>
        ) : <span class="dim" style="font-size:13px">{status}</span>}
      </div>
    </div>
  );
}

function Rank() {
  const mine = me.value!;
  const myScore = scoreOf(save.value);
  const board = [...friends.value.map((f) => ({ id: f.id, name: f.name, avatar: f.avatar, pts: f.score, me: false })), { id: mine.id, name: save.value.name || mine.name, avatar: save.value.avatar || null, pts: myScore, me: true }]
    .sort((a, b) => b.pts - a.pts);
  const rank = board.findIndex((x) => x.me) + 1;
  return (
    <>
      <div class="panel glass row" style="margin-bottom:14px">
        <Icon name="trophy" />
        <div class="grow"><b>Tu es {rank}<sup>{rank === 1 ? 'er' : 'e'}</sup> sur {board.length}</b><div class="dim" style="font-size:13px">{myScore.toLocaleString('fr-FR')} points · les cartes rares rapportent plus</div></div>
        <button class="btn small" onClick={() => openSheet({ kind: 'profile' })}>Mon profil</button>
      </div>
      <div class="list" role="list">
        {board.map((p, i) => (
          <button class={`leader glass ${p.me ? 'me' : ''}`} role="listitem" key={p.id} onClick={() => openSheet(p.me ? { kind: 'profile' } : { kind: 'friend', id: p.id })}>
            <b style="text-align:center">{i + 1}</b>
            <Avatar name={p.name} src={p.avatar} me={p.me} />
            <span style="text-align:left">{p.name}</span>
            <b style="font-variant-numeric:tabular-nums">{p.pts.toLocaleString('fr-FR')}</b>
          </button>
        ))}
      </div>
    </>
  );
}
