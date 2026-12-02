"""Headless walkthrough: boosters → open → reveal → collection → detail, at phone and desktop sizes."""
import sys, time, json, os
sys.path.insert(0, os.path.dirname(__file__))
from fixtures import install
from playwright.sync_api import sync_playwright

OUT = '/home/claude/lexika-web/look/out'
os.makedirs(OUT, exist_ok=True)
URL = 'http://127.0.0.1:4173/'
size = sys.argv[1] if len(sys.argv) > 1 else 'phone'
steps = sys.argv[2].split(',') if len(sys.argv) > 2 else ['boosters', 'open', 'reveal', 'collection', 'detail']
vp = {'phone': (390, 844), 'desktop': (1280, 860), 'tablet': (820, 1180)}[size]

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=2 if size == 'phone' else 1, has_touch=size == 'phone')
    install(ctx)
    p = ctx.new_page()
    errs = []
    p.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    p.on('pageerror', lambda e: errs.append('PAGE: ' + str(e)[:300]))
    p.on('dialog', lambda d: d.accept())
    seed = os.environ.get('SEED')
    if seed:
        p.add_init_script(f"localStorage.setItem('lexika:v3', {json.dumps(open(seed).read())})")
    p.goto(URL); p.wait_for_timeout(2500)
    shot = lambda n: p.screenshot(path=f'{OUT}/{size}-{n}.png')
    if 'boosters' in steps: shot('1-boosters')
    for st in steps:
        if st.startswith('pick:'):
            p.click(f'.pack-chips button:has-text("{st[5:]}")'); p.wait_for_timeout(2600); shot('1-pick-' + st[5:5+5])
    if 'open' in steps:
        p.click('.open-cta'); p.wait_for_timeout(900); shot('2-open')
        # drag across the top of the pack
        box = p.locator('.stage canvas').bounding_box()
        y = box['y'] + box['height'] * 0.27
        p.mouse.move(box['x'] + box['width'] * 0.25, y); p.mouse.down()
        for i in range(1, 20):
            p.mouse.move(box['x'] + box['width'] * (0.25 + i * 0.03), y); p.wait_for_timeout(60)
            if i in (5, 10, 15): p.wait_for_timeout(120); shot(f'3-tearing-{i}')
        p.mouse.up(); p.wait_for_timeout(350); shot('4-torn')
        p.wait_for_timeout(700); shot('5-emerge')
    if 'reveal' in steps:
        p.wait_for_selector('.reveal', timeout=8000); p.wait_for_timeout(120); shot('6-enter-a'); p.wait_for_timeout(250); shot('6-enter-b'); p.wait_for_timeout(1100); shot('6-reveal-back')
        for k in range(5):
            p.click('.reveal-slot:not(.gone):not(.under) button'); p.wait_for_timeout(1300); shot(f'7-reveal-{k}')
            p.click('.reveal-slot:not(.gone):not(.under) button'); p.wait_for_timeout(700)
        p.wait_for_timeout(600); shot('8-summary')
        p.click('text=Terminer'); p.wait_for_timeout(500)
    if 'collection' in steps:
        p.click('[role=tab]:has-text("Collection")'); p.wait_for_timeout(1500); shot('9-collection')
    if 'detail' in steps:
        p.click('.tile >> nth=0'); p.wait_for_timeout(1400); shot('10-detail')
        p.mouse.move(vp[0] * 0.62, vp[1] * 0.3); p.wait_for_timeout(500); shot('11-detail-tilt')
        p.click('.detail-card button'); p.wait_for_timeout(1000); shot('12-detail-back')
    if 'rarity' in steps:
        p.click('[role=tab]:has-text("Collection")'); p.wait_for_timeout(1200)
        p.select_option('select[aria-label=Trier]', 'rarity'); p.wait_for_timeout(1200); shot('13-rarity')
        for k in (0, 3, 8):
            p.click(f'.tile >> nth={k}'); p.wait_for_timeout(1500); shot(f'14-detail-{k}')
            p.keyboard.press('Escape'); p.wait_for_timeout(600)
    for extra in steps:
        if extra.startswith('tab:'):
            p.click(f'[role=tab]:has-text("{extra[4:]}")'); p.wait_for_timeout(1800); shot(f'tab-{extra[4:]}')
        if extra.startswith('sheet:'):
            sel = {'missions': 'button:has-text("Missions")', 'profile': '[aria-label=Profil]', 'search': 'text=Catalogue Wikipédia', 'forge': 'text=La Forge', 'notes': '[aria-label^=Notifications]'}[extra[6:]]
            if extra[6:] in ('missions',): p.click('[role=tab]:has-text("Boosters")'); p.wait_for_timeout(600)
            if extra[6:] in ('search', 'forge'): p.click('[role=tab]:has-text("Collection")'); p.wait_for_timeout(800)
            p.click(sel); p.wait_for_timeout(1000); shot(f'sheet-{extra[6:]}')
            if extra == 'sheet:search':
                p.fill('.sheet input[type=search]', 'paris'); p.wait_for_timeout(1500); shot('sheet-search-results')
            p.keyboard.press('Escape'); p.wait_for_timeout(500)
    print(json.dumps({'errors': errs[:20]}, ensure_ascii=False, indent=1))
    b.close()
