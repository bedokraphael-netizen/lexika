import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

export const scrollRoot: { el: HTMLElement | null } = { el: null };

interface Props<T> {
  items: T[];
  minWidth: number;
  gap?: number;
  /** height / width of a tile (card is 88/63) plus a fixed extra in px for captions. */
  aspect?: number;
  extra?: number;
  overscan?: number;
  render: (item: T, index: number, width: number) => ComponentChildren;
  keyOf: (item: T) => string | number;
}

/**
 * Windowed grid: only the rows inside (or near) the viewport are in the DOM, so a collection of
 * 50 000 cards costs the same as one of 50. Rows are absolutely positioned with transforms.
 */
export function VirtualGrid<T>({ items, minWidth, gap = 14, aspect = 88 / 63, extra = 0, overscan = 3, render, keyOf }: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState<[number, number]>([0, 4]); // the first screenful; the rest follows on the next frame

  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el); setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const cols = Math.max(2, Math.floor((width + gap) / (minWidth + gap)));
  const tileW = width ? (width - gap * (cols - 1)) / cols : minWidth;
  const rowH = tileW * aspect + extra + gap;
  const rows = Math.ceil(items.length / cols);

  useEffect(() => {
    const root = scrollRoot.el; const el = ref.current;
    if (!root || !el) return;
    let frame = 0;
    // where the grid starts inside the scroller, measured once (reading layout on every scroll
    // frame forced the browser to recompute the page while it was scrolling)
    let base = el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
    const update = () => {
      frame = 0;
      const top = base - root.scrollTop;
      const first = Math.max(0, Math.floor(-top / rowH) - overscan);
      const last = Math.min(rows, Math.ceil((root.clientHeight - top) / rowH) + overscan);
      setRange((r) => (r[0] === first && r[1] === last ? r : [first, last]));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onResize = () => { base = el.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop; onScroll(); };
    const ro = new ResizeObserver(onResize); if (el.parentElement) ro.observe(el.parentElement);
    update();
    root.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize);
    return () => { root.removeEventListener('scroll', onScroll); removeEventListener('resize', onResize); ro.disconnect(); cancelAnimationFrame(frame); };
  }, [rowH, rows, overscan]);

  const out: ComponentChildren[] = [];
  for (let r = range[0]; r < Math.min(range[1], rows); r++) {
    const slice = items.slice(r * cols, r * cols + cols);
    out.push(
      <div class="vgrid-row" key={r} style={{ transform: `translateY(${r * rowH}px)`, gridTemplateColumns: `repeat(${cols}, 1fr)`, columnGap: `${gap}px` }} role="row">
        {slice.map((it, i) => <div key={keyOf(it)} role="gridcell">{render(it, r * cols + i, tileW)}</div>)}
      </div>,
    );
  }
  return <div ref={ref} class="vgrid" role="grid" aria-rowcount={rows} style={{ height: `${Math.max(0, rows * rowH - gap)}px` }}>{out}</div>;
}
