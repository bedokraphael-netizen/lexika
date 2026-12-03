import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { closeSheet } from '../router';
import { Icon } from './Icon';

/** Modal sheet: slides up on phones, centred dialog on large screens. Esc / scrim / Back close it. */
export function Sheet({ title, children, top, fade = false }: { title: string; children: ComponentChildren; top: boolean; fade?: boolean }) {
  const [closing, setClosing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => { if (closing) return; setClosing(true); setTimeout(closeSheet, 230); };

  useEffect(() => {
    if (!top) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('.sheet-body button, .sheet-body input, .sheet-head button')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab' && ref.current) { // keep focus inside the dialog
        const f = [...ref.current.querySelectorAll<HTMLElement>('button, input, select, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); };
  }, [top]);

  return (
    <>
      <div class={`scrim ${closing ? 'closing' : ''}`} onClick={close} />
      <div ref={ref} class={`sheet ${fade ? 'fade' : ''} ${closing ? 'closing' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div class="sheet-grip" aria-hidden="true" />
        <div class="sheet-head">
          <h2>{title}</h2>
          <button class="icon-btn" onClick={close} aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <div class="sheet-body">{children}</div>
      </div>
    </>
  );
}
