"""Renders the app icon (3D compass rose with the L) and writes public/icon-*.png."""
import base64, io, math, os, random, subprocess, time
from PIL import Image, ImageDraw, ImageFilter
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = subprocess.Popen(['npx', 'vite', '--port', '5180', '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(4)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        p = b.new_page(); p.goto('http://127.0.0.1:5180/tools/icons.html?app=1')
        p.wait_for_function('window.__app', timeout=300000)
        url = p.evaluate('window.__app'); b.close()
finally:
    srv.terminate()
emb = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGBA')
S = 1024
bg = Image.new('RGBA', (S, S))
d = ImageDraw.Draw(bg)
for y in range(S):  # deep space gradient
    for x in range(0, S, 4):
        r = math.hypot(x - S * 0.5, y - S * 0.42) / (S * 0.75)
        c = (int(70 * (1 - r) + 8), int(60 * (1 - r) + 10), int(200 * (1 - r) + 40), 255)
        d.rectangle([x, y, x + 3, y], fill=c)
neb = Image.new('RGBA', (S, S), (0, 0, 0, 0)); nd = ImageDraw.Draw(neb)
nd.ellipse([-200, 560, 620, 1200], fill=(255, 90, 200, 70)); nd.ellipse([520, -160, 1240, 460], fill=(90, 210, 255, 60))
bg = Image.alpha_composite(bg, neb.filter(ImageFilter.GaussianBlur(120)))
st = ImageDraw.Draw(bg); random.seed(7)
for _ in range(160):
    x, y, r = random.random() * S, random.random() * S, random.random() * 2.2 + 0.4
    st.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, int(120 + random.random() * 135)))
glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse([200, 200, 824, 824], fill=(255, 210, 120, 90))
bg = Image.alpha_composite(bg, glow.filter(ImageFilter.GaussianBlur(90)))
bg = Image.alpha_composite(bg, emb)
out = os.path.join(ROOT, 'public'); bg = bg.convert('RGB')
for n, size in [('icon-1024.png', 1024), ('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180), ('favicon-64.png', 64)]:
    bg.resize((size, size), Image.LANCZOS).save(os.path.join(out, n), optimize=True)
# maskable: same art, content kept in the safe zone
m = Image.new('RGB', (S, S)); m.paste(bg.resize((int(S * 0.8), int(S * 0.8)), Image.LANCZOS), (int(S * 0.1), int(S * 0.1)))
m2 = bg.resize((S, S)).filter(ImageFilter.GaussianBlur(40)); m2.paste(m.crop((int(S*.1), int(S*.1), int(S*.9), int(S*.9))), (int(S*.1), int(S*.1)))
m2.resize((512, 512), Image.LANCZOS).save(os.path.join(out, 'icon-maskable-512.png'), optimize=True)
print('ok')
