import { useEffect, useState } from 'preact/hooks';
import { Icon } from './Icon';

/** On an iPhone opened in Safari: explains how to put Lexika on the home screen (once, dismissible). */
export function InstallHint() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    let seen = false; try { seen = !!localStorage.getItem('lexika:install-hint'); } catch { /* ignore */ }
    if (ios && !standalone && !seen) { const t = setTimeout(() => setShow(true), 8000); return () => clearTimeout(t); }
  }, []);
  if (!show) return null;
  const close = () => { setShow(false); try { localStorage.setItem('lexika:install-hint', '1'); } catch { /* ignore */ } };
  return (
    <div class="install-hint glass" role="dialog" aria-label="Installer Lexika">
      <img src="./icon-192.png" alt="" width="44" height="44" />
      <p><b>Installe Lexika</b><br />Touche <Icon name="share" /> en bas de Safari, puis « Sur l’écran d’accueil ».</p>
      <button class="icon-btn" onClick={close} aria-label="Fermer"><Icon name="close" /></button>
    </div>
  );
}
