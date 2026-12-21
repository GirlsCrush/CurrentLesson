"""Перевірка екранів тренажера друку в Chrome (1366×768).

Потрібен локальний сервер:  py -I -m http.server 8765 --bind 127.0.0.1  (з кореня репозиторію)
Запуск із _builder:  py -I tools/typing_ui_test.py [--shots папка] [--group 3]
"""
import os, sys, time
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8765/'
sys.stdout.reconfigure(encoding='utf8')
args = sys.argv[1:]
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else ''
GROUPS = [int(args[args.index('--group') + 1])] if '--group' in args else [2, 3, 4, 5]
fails = []


def ok(c, m):
    if not c:
        fails.append(m)
        print('  ✗', m)


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.screenshot(path=os.path.join(SHOTS, name + '.png'))


def overflow(pg):
    return pg.evaluate("""() => { const d = document.documentElement; return d.scrollHeight > innerHeight + 2 || d.scrollWidth > innerWidth + 2 ||
      [...document.querySelectorAll('.tt-main')].some(m => m.scrollHeight > m.clientHeight + 4); }""")


def type_text(pg, errors=0, delay=0.0):
    """Друкує поточний текст вправи фізичними клавішами (e.code), з помилками на початку."""
    made = 0
    for _ in range(2000):
        need = pg.evaluate("""() => { const n = document.querySelector('.tt-line span.now'); if (!n) return null;
          const t = n.textContent; return t === '␣' ? ' ' : t; }""")
        if need is None:
            break
        if made < errors:
            pg.keyboard.press('KeyQ' if need != 'й' else 'KeyW')
            made += 1
        k = pg.evaluate('(c) => TT.keyFor(c)', need)
        if not k:
            fails.append('немає клавіші для ' + need)
            break
        pg.keyboard.press(('Shift+' if k['shift'] else '') + k['code'])
        if delay:
            time.sleep(delay)


def run_group(p, g):
    print(f'— Група {g}')
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'mqtt' not in m.text.lower() and 'fonts' not in m.text.lower() else None)
    pg.goto(BASE + f'typing/g{g}/?solo=1')
    pg.wait_for_timeout(300)
    # ім’я
    ok(pg.locator('.sid-input').count() == 1, 'форма імені')
    pg.fill('.sid-input', 'Тест Учень')
    pg.click('.sid-go', force=True)
    pg.wait_for_timeout(200)
    ok(pg.locator('text=Розімнемо пальці').count() == 1, 'екран розминки')
    shot(pg, f'g{g}-1-warm-intro')
    pg.keyboard.press('Space')
    pg.wait_for_timeout(200)
    ok(pg.locator('.kbw').count() == 1, 'клавіатура є')
    ok(pg.locator('.hands .fz[data-f]').count() == 10, 'руки (10 пальців)')
    shot(pg, f'g{g}-2-warm')
    ok(not overflow(pg), 'розминка без прокручування')
    type_text(pg, errors=1, delay=0.05)
    pg.wait_for_timeout(400)
    ok(pg.locator('text=Пальці готові').count() == 1, 'підсумок розминки')
    shot(pg, f'g{g}-3-warm-done')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(300)
    ok(pg.locator('.node').count() == 10, 'карта: 10 рівнів')
    shot(pg, f'g{g}-4-map')
    ok(not overflow(pg), 'карта без прокручування')
    lv = pg.evaluate('Student.sess.level')
    pg.click('#train', force=True)
    pg.wait_for_timeout(200)
    shot(pg, f'g{g}-5-ex')
    ok(not overflow(pg), 'вправа без прокручування')
    # усі вправи рівня → відкривається наступний
    n_ex = pg.evaluate(f'TT.exercisesOf({g}, {lv}).length')
    for i in range(n_ex):
        type_text(pg, errors=1 if i == 0 else 0)
        pg.wait_for_timeout(500)
        ok(pg.locator('.big-stars').count() == 1, f'підсумок вправи {i + 1}')
        if i == 0:
            shot(pg, f'g{g}-6-sum')
            ok(not overflow(pg), 'підсумок без прокручування')
        pg.wait_for_timeout(650)
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(300)
    s = pg.evaluate('({u: Student.sess.unlocked, l: Student.sess.level, b: Student.sess.badges})')
    ok(lv == 10 or s['u'] >= lv + 1, f'наступний рівень відкрито: {s}')
    # гра падаючі літери
    pg.evaluate("document.querySelector('#fall') ? 0 : 0")
    if pg.locator('#fall').count():
        pg.click('#fall', force=True)
        pg.wait_for_timeout(200)
        pg.keyboard.press('Space')
        pg.wait_for_timeout(2500)
        shot(pg, f'g{g}-7-fall')
        ok(pg.locator('.fall .it').count() >= 1, 'падаючі літери з’являються')
        pg.click('#toMap', force=True)
        pg.wait_for_timeout(200)
    # перегони з комп’ютером
    pg.click('#race', force=True)
    pg.click('#cpu', force=True)
    pg.wait_for_timeout(3000)
    shot(pg, f'g{g}-8-cpu')
    type_text(pg)
    pg.wait_for_timeout(900)
    ok(pg.locator('text=Ще заїзд').count() == 1, 'результат перегонів')
    shot(pg, f'g{g}-9-cpu-res')
    html = pg.content()
    for bad in ['програв', 'Програв', 'життя', 'Життя', 'останнє місце']:
        ok(bad not in html, 'заборонене слово: ' + bad)
    ok(not errs, 'помилки в консолі: ' + '; '.join(errs[:3]))
    b.close()


def run_embed(p, g):
    print(f'— Група {g}, стиль уроку (embed)')
    b = p.chromium.launch()
    pg = b.new_context(viewport={'width': 1366, 'height': 768}).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + f'typing/g{g}/?solo=1&embed=1')
    pg.evaluate("localStorage.setItem('student_name', 'Тест Учень')")
    pg.reload(); pg.wait_for_timeout(300)
    ok(pg.evaluate("document.body.classList.contains('theme-lesson')"), 'тема уроку')
    pg.keyboard.press('Space'); pg.wait_for_timeout(200)
    type_text(pg, delay=0.12)
    pg.wait_for_timeout(400)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    ok(pg.locator('.strip .node').count() == 10, 'смуга рівнів (стиль уроку)')
    ok(not overflow(pg), 'смуга рівнів без прокручування')
    shot(pg, f'g{g}-e1-strip')
    pg.click('#train', force=True); pg.wait_for_timeout(200)
    ok(not overflow(pg), 'вправа (стиль уроку) без прокручування')
    shot(pg, f'g{g}-e2-ex')
    type_text(pg, errors=2)
    pg.wait_for_timeout(500)
    ok(pg.locator('.big-stars').count() == 1 and not overflow(pg), 'підсумок (стиль уроку)')
    shot(pg, f'g{g}-e3-sum')
    small = pg.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 50).map(b => b.textContent.trim())")
    ok(not small, 'кнопки учня не менші за 52 px: ' + ', '.join(small))
    ok(not errs, 'помилки: ' + '; '.join(errs[:3]))
    b.close()


with sync_playwright() as p:
    for g in GROUPS:
        run_group(p, g)
        run_embed(p, g)
print('Помилок:', len(fails))
sys.exit(1 if fails else 0)
