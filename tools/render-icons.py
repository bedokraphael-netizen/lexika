"""Renders the 3D type badges with tools/icons.ts in headless Chromium and writes public/icons/*.webp."""
import base64, io, json, os, subprocess, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'icons'); os.makedirs(OUT, exist_ok=True)
FRAME = int(sys.argv[1]) if len(sys.argv) > 1 else 128
srv = subprocess.Popen(['npx', 'vite', '--port', '5180', '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(4)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        p = b.new_page(); errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.goto('http://127.0.0.1:5180/tools/icons.html')
        p.wait_for_function('window.__sprites', timeout=600000)
        data = p.evaluate('window.__sprites'); b.close()
        if errs: print(errs)
    for name, frames in data.items():
        imgs = [Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA').resize((FRAME, FRAME), Image.LANCZOS) for u in frames]
        sheet = Image.new('RGBA', (FRAME * len(imgs), FRAME))
        for i, im in enumerate(imgs): sheet.paste(im, (i * FRAME, 0))
        sheet.save(os.path.join(OUT, f'{name}.webp'), 'WEBP', quality=88, method=6)
        imgs[len(imgs) // 2].save(os.path.join('/tmp', f'icon-{name}.png'))
    print('wrote', len(data), 'sprites')
finally:
    srv.terminate()
