import sys
from playwright.sync_api import sync_playwright
S = sys.argv[1] if len(sys.argv) > 1 else None   # папка для знімків (необов'язково)
sys.stdout.reconfigure(encoding='utf8')
fails = []
def ok(c, m):
    print(('  ✓ ' if c else '  ✗ ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []
    # 1) Caps Lock
    pg = b.new_page(viewport={'width': 1366, 'height': 768})
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8765/typing/g3/?solo=1&v=c1')
    pg.evaluate("localStorage.setItem('student_name', 'Тест Учень')")
    pg.reload(); pg.wait_for_timeout(400)
    pg.keyboard.press('Space'); pg.wait_for_timeout(300)
    pg.evaluate("window.dispatchEvent(new KeyboardEvent('keyup', {code: 'CapsLock', key: 'CapsLock', modifierCapsLock: true}))"); pg.wait_for_timeout(200)
    caps = pg.evaluate("document.body.classList.contains('caps-on')")
    ok(caps, 'підказка «Caps Lock увімкнено» з’являється')
    if S: pg.screenshot(path=f'{S}/caps.png')
    before = pg.evaluate("document.querySelectorAll('.tt-line span.ok').length")
    for _ in range(5):
        need = pg.evaluate("(() => { const n = document.querySelector('.tt-line span.now'); return n.textContent === '␣' ? ' ' : n.textContent; })()")
        k = pg.evaluate('(c) => TT.keyFor(c)', need)
        pg.evaluate("(k) => window.dispatchEvent(new KeyboardEvent('keydown', {code: k.code, key: 'x', shiftKey: !!k.shift, modifierCapsLock: true, bubbles: true}))", k)
    after = pg.evaluate("document.querySelectorAll('.tt-line span.ok').length")
    ok(after - before == 5 and pg.locator('.tt-line span.bad').count() == 0, f'з Caps Lock літери зараховуються правильно ({after - before} з 5)')
    pg.evaluate("window.dispatchEvent(new KeyboardEvent('keyup', {code: 'CapsLock', key: 'CapsLock', modifierCapsLock: false}))"); pg.wait_for_timeout(200)
    ok(not pg.evaluate("document.body.classList.contains('caps-on')"), 'після вимкнення підказка зникає')
    ok(pg.evaluate("getComputedStyle(document.querySelector('.key')).pointerEvents") == 'none', 'клавіатура-підказка не реагує на мишу')
    # 2) Планшет: друк через клавіатуру системи
    ctx = b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True, is_mobile=True)
    t = ctx.new_page()
    t.on('pageerror', lambda e: errs.append('touch: ' + str(e)))
    t.goto('http://127.0.0.1:8765/typing/g3/?solo=1&v=c1')
    t.evaluate("localStorage.setItem('student_name', 'Тест Учень')")
    t.reload(); t.wait_for_timeout(400)
    ok(t.evaluate("document.body.classList.contains('touch-dev')"), 'планшет розпізнано')
    ok(t.locator('#ttTouchBtn').is_visible(), 'є кнопка «Показати клавіатуру»')
    t.tap('#ttTouchBtn'); t.wait_for_timeout(200)
    ok(t.evaluate("document.activeElement && document.activeElement.id") == 'ttTouch', 'поле для клавіатури системи у фокусі')
    t.keyboard.insert_text(' '); t.wait_for_timeout(300)
    ok(t.locator('.tt-line').count() > 0, 'пропуск з клавіатури системи починає розминку')
    line = t.evaluate("[...document.querySelectorAll('.tt-line.cur span')].map(s => s.textContent === '␣' ? ' ' : s.textContent).join('')")
    t.keyboard.insert_text(line[:6]); t.wait_for_timeout(300)
    n_ok = t.evaluate("document.querySelectorAll('.tt-line span.ok').length")
    ok(n_ok == 6, f'літери з клавіатури системи (українська) зараховуються: {n_ok} з 6')
    lat = {'а': 'f', 'в': 'd', 'і': 's', 'ф': 'a', 'о': 'j', 'л': 'k', 'д': 'l', 'ж': ';', 'п': 'g', 'р': 'h', ' ': ' '}
    rest = line[6:9]
    if all(c.lower() in lat for c in rest):
        t.keyboard.insert_text(''.join(lat[c.lower()] for c in rest)); t.wait_for_timeout(300)
        ok(t.evaluate("document.querySelectorAll('.tt-line span.ok').length") == 9, 'англійська розкладка планшета теж працює (за місцем клавіші)')
    if S: t.screenshot(path=f'{S}/touch.png')
    ok(not errs, 'помилки JS: ' + '; '.join(errs[:3]))
    b.close()
print('Помилок:', len(fails))
