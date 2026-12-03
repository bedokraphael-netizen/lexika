/** A player's picture, or their initial on a colour derived from their name. */
export function Avatar({ name, src, size = 36, me = false }: { name: string; src?: string | null; size?: number; me?: boolean }) {
  const hue = [...(name || 'L')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span class="avatar" style={{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.42)}px`, ...(me || src ? {} : { background: `hsl(${hue} 62% 46%)` }) }} aria-hidden="true">
      {src && src.startsWith('data:image/') ? <img src={src} alt="" draggable={false} /> : (name || 'L')[0].toUpperCase()}
    </span>
  );
}

/** Reads a picked photo, crops the centre square and returns a small JPEG (about 20 KB). */
export async function photoToAvatar(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
  bmp.close?.();
  return c.toDataURL('image/jpeg', 0.82);
}
