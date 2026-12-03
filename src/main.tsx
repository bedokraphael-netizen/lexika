import { render } from 'preact';
import './styles/tokens.css';
import './styles/card.css';
import './styles/app.css';
import { App } from './ui/App';
import { BUILD } from './build';

// adapt the heaviest effects to the device: fewer particles, lighter blur, lower 3D resolution
const nav = navigator as Navigator & { deviceMemory?: number };
const low = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3 || matchMedia('(max-width: 520px) and (pointer: coarse)').matches && (nav.hardwareConcurrency ?? 8) <= 6;
document.documentElement.dataset.quality = low ? 'low' : 'high';

render(<App />, document.getElementById('app')!);

// installable app: offline shell + picture cache (production builds only). A new version takes
// over by itself: the service worker updates, and the app reloads once it is in control.
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true; location.reload();
  });
  addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').then((reg) => {
      void reg.update();
      // a phone app is resumed rather than restarted: look for a new version every time it comes back
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { void reg.update(); void checkVersion(); } });
    }).catch(() => {});
  });
}

// held upright: Android lets an installed app lock it (iPhone shows the "turn me" card instead)
try { void (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('portrait')?.catch(() => {}); } catch { /* not supported */ }

/** A resumed app checks whether a newer build is online, and reloads into it when nothing is in progress. */
async function checkVersion() {
  try {
    const html = await (await fetch('./index.html', { cache: 'no-store' })).text();
    const live = html.match(/assets\/index-([\w-]+)\.js/)?.[1];
    if (live && BUILD !== 'dev' && live !== BUILD && !document.querySelector('.reveal, .sheet')) location.reload();
  } catch { /* offline */ }
}
