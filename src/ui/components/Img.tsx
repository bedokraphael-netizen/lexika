import { useEffect, useRef, useState } from 'preact/hooks';
import { thumb } from '../../wiki/api';

interface Props { src: string; w: number; h: number; alt: string; width: number; eager?: boolean; frameAspect?: number }

let io: IntersectionObserver | null = null;
const pending = new WeakMap<Element, () => void>();
function observe(el: Element, cb: () => void) {
  if (typeof IntersectionObserver === 'undefined') { cb(); return () => {}; }
  io ??= new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { pending.get(e.target)?.(); pending.delete(e.target); io!.unobserve(e.target); }
  }, { rootMargin: '300px 0px' });
  pending.set(el, cb);
  io.observe(el);
  return () => { pending.delete(el); io?.unobserve(el); };
}

/**
 * A picture that is never cropped in a way that hides its subject: when the photo's shape is
 * close to the frame it fills it; otherwise it is shown whole ("contain"), centred, over a
 * blurred, darkened copy of itself that fills the rest of the frame.
 */
export function Img({ src, w, h, alt, width, eager, frameAspect = 1.46 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!!eager);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0); // 1: Wikipedia's own size; 2: a later retry (busy server); 3: a plain (non-CORS) request
  const imgRef = useRef<HTMLImageElement>(null);
  const shown = useRef(src);

  useEffect(() => {
    if (visible || !ref.current) return;
    return observe(ref.current, () => setVisible(true));
  }, [visible]);
  // a new picture for the same slot: hide until it has loaded. (Never reset on mount: a picture
  // already in the browser cache fires `load` before effects run, and would stay invisible.)
  if (shown.current !== src) { shown.current = src; if (loaded) setLoaded(false); if (failed) setFailed(false); if (retry) setRetry(0); }
  useEffect(() => {
    const im = imgRef.current;
    if (im && im.complete && im.naturalWidth > 0 && !loaded) setLoaded(true);
  });

  const dpr = typeof devicePixelRatio === 'number' ? Math.min(2, devicePixelRatio) : 1;
  const ratio = w && h ? w / h : frameAspect;
  const fill = Math.abs(Math.log(ratio / frameAspect)) < 0.14;
  const main = !src ? '' : retry === 0 ? thumb(src, width * dpr) : retry === 1 ? src : `${src}${src.includes('?') ? '&' : '?'}r=${retry}`;
  const back = src ? thumb(src, 120) : '';

  return (
    <div ref={ref} class={`img ${loaded ? 'is-loaded' : ''} ${fill ? 'fill' : 'contain'}`}>
      {visible && src && !failed && !fill && <img class="img-back" src={back} alt="" aria-hidden="true" decoding="async" crossOrigin={retry < 3 ? 'anonymous' : undefined} />}
      {visible && src && !failed && (
        <img ref={imgRef} class="img-main" src={main} alt={alt} decoding="async" crossOrigin={retry < 3 ? 'anonymous' : undefined} loading={eager ? 'eager' : 'lazy'}
          onLoad={() => setLoaded(true)} onError={() => { if (retry < 3) setTimeout(() => setRetry(retry + 1), [0, 1800, 4000][retry]); else setFailed(true); }} draggable={false} />
      )}
      {(!src || failed) && <div class="img-empty" aria-hidden="true"><span>W</span></div>}
    </div>
  );
}
