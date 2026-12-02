import { PACKS, RESERVE_MAX, addReserve, claimDaily, dailyAvailable, save, toast, update } from '../../state/store';
import { Icon } from '../components/Icon';
import { go } from '../router';

const LOTS = [
  { id: 'c3', name: '3 boosters Classique', n: 3, price: 240 },
  { id: 'c8', name: 'Recharge complète', n: RESERVE_MAX, price: 560 },
];

export function Shop() {
  const s = save.value;
  const streak = s.daily.streak;
  const claim = () => {
    const k = claimDaily();
    if (!k) return;
    toast(k === 'classique' ? 'Booster Classique ajouté à ta réserve' : `Booster ${k === 'rare' ? 'Rare' : 'Doré'} offert : les WikiPièces sont sur ton compte`);
  };
  const buyLot = (n: number, price: number) => {
    if (s.coins < price) { toast('Pas assez de WikiPièces'); return; }
    update((x) => { x.coins -= price; addReserve(x, n); });
    toast(`${n} boosters ajoutés à ta réserve`);
  };
  return (
    <section class="screen" aria-label="Boutique">
      <h1 class="h1" style="margin-bottom:16px">Boutique</h1>

      <div class="panel glass">
        <div class="row"><Icon name="spark" /><h2 class="h2 grow">Booster du jour</h2>
          <button class="btn small gold" disabled={!dailyAvailable.value} onClick={claim}>{dailyAvailable.value ? 'Récupérer' : 'Revenir demain'}</button>
        </div>
        <p class="muted" style="margin:8px 0 0">Reviens chaque jour : le 4<sup>e</sup> jour un Rare, le 7<sup>e</sup> un Doré.</p>
        <div class="streak" aria-label={`Série de ${streak} jour${streak > 1 ? 's' : ''}`}>
          {Array.from({ length: 7 }, (_, i) => <i class={i < streak ? 'on' : ''}>{i === 6 ? 'Doré' : i >= 3 ? 'Rare' : `J${i + 1}`}</i>)}
        </div>
      </div>

      <div class="section">
        <h2 class="h2" style="margin-bottom:10px">Boosters</h2>
        <div class="list">
          {PACKS.filter((p) => p.price > 0).map((p) => (
            <div class="offer glass" key={p.kind}>
              <div class="pack-ico" style={{ '--a': p.palette.a, '--b': p.palette.b }} />
              <div><b>Booster {p.name}</b><div class="dim" style="font-size:13px">{p.tagline}</div></div>
              <button class="btn small" onClick={() => go('boosters')}><span class="coin" />{p.price.toLocaleString('fr-FR')}</button>
            </div>
          ))}
          {LOTS.map((l) => (
            <div class="offer glass" key={l.id}>
              <div class="pack-ico" style={{ '--a': PACKS[0].palette.a, '--b': PACKS[0].palette.b }} />
              <div><b>{l.name}</b><div class="dim" style="font-size:13px">Ajoutés à ta réserve, même au-delà de {RESERVE_MAX}</div></div>
              <button class="btn small" onClick={() => buyLot(l.n, l.price)}><span class="coin" />{l.price.toLocaleString('fr-FR')}</button>
            </div>
          ))}
        </div>
      </div>

      <div class="section panel glass">
        <h2 class="h2">Gagner des WikiPièces</h2>
        <div class="kv"><span>Missions de la semaine</span><b>+100 chacune</b></div>
        <div class="kv"><span>Succès</span><b>+50 à +1 000</b></div>
        <div class="kv"><span>Recycler un doublon</span><b>+5 à +3 000</b></div>
        <div class="kv"><span>Vendre au marché</span><b>prix − 5 %</b></div>
      </div>
    </section>
  );
}
