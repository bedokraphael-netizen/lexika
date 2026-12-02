import { useMemo, useState } from 'preact/hooks';
import { save } from '../../state/store';
import { cardOf } from '../../state/cards';
import { Icon } from '../components/Icon';
import { openSheet } from '../router';

const PLAYERS = ['Hypatie42', 'Diderot75', 'Encyclo_Pat', 'Clio_Muse', 'Ada_Lovelace', 'Margaux.lit', 'Le_Savant', 'Alexandrie', 'Zoé_Archive', 'Atlas_Jr', 'Ptolémée', 'Curie_us', 'Voltaire_fan', 'Mona_Liza', 'Marco_Polo'];
const POINTS = [1, 3, 10, 40, 160, 600];

/** Collection score: rarer unique cards weigh more. */
export function score(): number {
  let p = 0;
  for (const id of Object.keys(save.value.col)) { const c = cardOf(+id); if (c) p += POINTS[c.rarity]; }
  return p;
}

export function Social() {
  const [tab, setTab] = useState<'rank' | 'friends'>('rank');
  const s = save.value;
  const me = score();
  const board = useMemo(() => {
    const days = (Date.now() - s.created) / 864e5;
    const npc = PLAYERS.map((n, i) => ({ name: n, pts: Math.round((9000 / (i + 1.4)) * (1 + days * 0.03) + i * 37), me: false }));
    return [...npc, { name: s.name || 'Toi', pts: me, me: true }].sort((a, b) => b.pts - a.pts);
  }, [me, s.name]);
  const rank = board.findIndex((x) => x.me) + 1;

  return (
    <section class="screen" aria-label="Social">
      <div class="section-head">
        <h1 class="h1">Social</h1>
        <div class="seg" role="group" aria-label="Vue">
          <button aria-pressed={tab === 'rank'} onClick={() => setTab('rank')}>Classement</button>
          <button aria-pressed={tab === 'friends'} onClick={() => setTab('friends')}>Amis</button>
        </div>
      </div>
      {tab === 'rank' ? (
        <>
          <div class="panel glass row" style="margin-bottom:14px">
            <Icon name="trophy" />
            <div class="grow"><b>Tu es {rank}<sup>{rank === 1 ? 'er' : 'e'}</sup></b><div class="dim" style="font-size:13px">{me.toLocaleString('fr-FR')} points · les cartes rares rapportent plus</div></div>
            <button class="btn small" onClick={() => openSheet({ kind: 'profile' })}>Mon profil</button>
          </div>
          <div class="list" role="list">
            {board.map((p, i) => (
              <div class={`leader glass ${p.me ? 'me' : ''}`} role="listitem" key={p.name}>
                <b style="text-align:center">{i + 1}</b>
                <span class="avatar" style={p.me ? undefined : { background: `hsl(${(p.name.length * 47) % 360} 60% 45%)` }}>{p.name[0]?.toUpperCase()}</span>
                <span>{p.name}</span>
                <b style="font-variant-numeric:tabular-nums">{p.pts.toLocaleString('fr-FR')}</b>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div class="empty panel glass">
          <h3>Amis, messages et échanges</h3>
          <p>Le jeu à plusieurs demande un compte en ligne. Ta progression est enregistrée sur cet appareil ; dès que les comptes arrivent, tu pourras ajouter des amis par pseudo, discuter et échanger des cartes.</p>
        </div>
      )}
    </section>
  );
}
