import { render } from 'preact';
import './styles/tokens.css';
import './styles/card.css';
import './styles/app.css';
import { App } from './ui/App';

// adapt the heaviest effects to the device: fewer particles, lighter blur, lower 3D resolution
const nav = navigator as Navigator & { deviceMemory?: number };
const low = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3 || matchMedia('(max-width: 520px) and (pointer: coarse)').matches && (nav.hardwareConcurrency ?? 8) <= 6;
document.documentElement.dataset.quality = low ? 'low' : 'high';

render(<App />, document.getElementById('app')!);

// installable app: offline shell + picture cache (production builds only)
if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:') {
  addEventListener('load', () => { void navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
