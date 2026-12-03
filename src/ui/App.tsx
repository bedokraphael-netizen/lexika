import { useEffect, useRef } from 'preact/hooks';
import { save, toastMsg, unread, toast } from '../state/store';
import { tickMarket } from '../state/market';
import { fillPools, fillTheme } from '../wiki/pools';
import { THEMES } from '../domain/themes';
import { ensureCards, getCard } from '../wiki/cache';
import { Icon } from './components/Icon';
import { Galaxy } from './components/Galaxy';
import { Avatar } from './components/Avatar';
import { Friend } from './screens/Friend';
import { InstallHint } from './components/InstallHint';
import { connect } from '../social/net';
import { Logo } from './components/Logo';
import { scrollRoot } from './components/VirtualGrid';
import { go, openSheet, sheets, tab, type Tab } from './router';
import { Boosters } from './screens/Boosters';
import { Collection } from './screens/Collection';
import { Market } from './screens/Market';
import { Social } from './screens/Social';
import { Shop } from './screens/Shop';
import { CardDetail } from './screens/CardDetail';
import { Forge, Missions, Notes, Profile, Search } from './screens/Sheets';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'collection', label: 'Collection', icon: 'cards' },
  { id: 'market', label: 'Marché', icon: 'market' },
  { id: 'boosters', label: 'Boosters', icon: 'pack' },
  { id: 'social', label: 'Social', icon: 'social' },
  { id: 'shop', label: 'Boutique', icon: 'shop' },
];

export function App() {
  const main = useRef<HTMLElement>(null);
  const prevTab = useRef(tab.value);
  const s = save.value;
  const t = tab.value;
  // slide screens in from the side of the tab you came from
  const order = TABS.map((x) => x.id);
  const dir = Math.sign(order.indexOf(t) - order.indexOf(prevTab.current));
  useEffect(() => { prevTab.current = t; }, [t]);

  useEffect(() => { scrollRoot.el = main.current; }, []);
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [t]);
  useEffect(() => { document.documentElement.dataset.motion = s.settings.reduceMotion ? 'reduce' : ''; }, [s.settings.reduceMotion]);
  // online play (friends, gifts, trades): connects quietly in the background
  useEffect(() => { const t = setTimeout(() => void connect(), 1200); return () => clearTimeout(t); }, []);
  // owned cards: IndexedDB first, then Wikipedia for anything missing or stale
  const ownedCount = Object.keys(s.col).length;
  useEffect(() => {
    const ids = Object.keys(save.value.col).map(Number).filter((id) => !getCard(id));
    if (ids.length) void ensureCards(ids);
  }, [ownedCount]);
  useEffect(() => {
    void fillPools().then(() => tickMarket()).catch(() => {})
      // then, quietly, a first batch for every themed booster so none of them makes you wait
      .then(async () => { for (const t of THEMES) await fillTheme(t.id, 1).catch(() => {}); });
    const iv = setInterval(() => tickMarket(), 15000);
    const off = () => toast('Hors ligne : ta collection reste disponible');
    const on = () => { toast('De retour en ligne'); void fillPools(); };
    addEventListener('offline', off); addEventListener('online', on);
    return () => { clearInterval(iv); removeEventListener('offline', off); removeEventListener('online', on); };
  }, []);

  const stack = sheets.value;
  return (
    <div class="app">
      <Galaxy />
      <header class="header glass">
        <Logo />
        <span class="spacer" />
        <span class="pill" aria-label={`${s.coins} WikiPièces`}><span class="coin" />{s.coins.toLocaleString('fr-FR')}</span>
        <button class="icon-btn" onClick={() => openSheet({ kind: 'notes' })} aria-label={`Notifications${unread.value ? `, ${unread.value} non lues` : ''}`}>
          <Icon name="bell" />{unread.value > 0 && <span class="badge">{unread.value > 9 ? '9+' : unread.value}</span>}
        </button>
        <button class="icon-btn" onClick={() => openSheet({ kind: 'profile' })} aria-label="Profil"><Avatar name={s.name || 'L'} src={s.avatar} me /></button>
      </header>

      <main class="main" ref={main} id="main" data-dir={dir}>
        {t === 'boosters' && <Boosters />}
        {t === 'collection' && <Collection />}
        {t === 'market' && <Market />}
        {t === 'social' && <Social />}
        {t === 'shop' && <Shop />}
      </main>

      <InstallHint />
      <nav class="tabbar glass" role="tablist" aria-label="Navigation">
        {TABS.map((x) => (
          <button class={`tab ${x.id === 'boosters' ? 'center' : ''}`} role="tab" aria-selected={t === x.id} onClick={() => go(x.id)} key={x.id}>
            <Icon name={x.icon} /><span>{x.label}</span>
          </button>
        ))}
      </nav>

      {stack.map((sh, i) => {
        const top = i === stack.length - 1;
        switch (sh.kind) {
          case 'card': return <CardDetail key={`c${sh.id}-${i}`} id={sh.id} top={top} rect={sh.rect} />;
          case 'missions': return <Missions key={i} top={top} />;
          case 'profile': return <Profile key={i} top={top} />;
          case 'notes': return <Notes key={i} top={top} />;
          case 'search': return <Search key={i} top={top} q={sh.q} />;
          case 'forge': return <Forge key={i} top={top} />;
          case 'friend': return <Friend key={`f${sh.id}`} id={sh.id} top={top} />;
        }
      })}

      {toastMsg.value && <div class="toast glass" key={toastMsg.value.id} role="status">{toastMsg.value.text}</div>}
    </div>
  );
}
