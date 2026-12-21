"""Тренажер друку як окремий урок у каталозі: «Зробити поточним» → учень бачить тренажер.

Потрібен локальний сервер на 8765. Запуск із _builder:  py -I tools/typing_shell_test.py [--shots папка]
"""
import os, sys
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8765/'
sys.stdout.reconfigure(encoding='utf8')
args = sys.argv[1:]
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else ''
fails = []


def ok(c, m):
    print(('  ✓ ' if c else '  ✗ ') + m, flush=True)
    if not c:
        fails.append(m)


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.screenshot(path=os.path.join(SHOTS, name + '.png'))


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    errs = []
    t = ctx.new_page()
    t.on('pageerror', lambda e: errs.append('T: ' + str(e)))
    t.on('dialog', lambda d: d.accept())
    t.goto(BASE + '?role=teacher')
    t.wait_for_timeout(1200)
    t.locator('.tab', has_text='3 клас').click()
    t.wait_for_timeout(300)
    card = t.locator('.card', has_text='ТРЕНАЖЕР ДРУКУ')
    ok(card.count() == 1, 'у каталозі 3 класу є картка «Тренажер друку»')
    ok(t.locator('.card').first.inner_text().upper().find('ТРЕНАЖЕР') >= 0, 'картка — перша в списку')
    shot(t, 'shell-1-catalog')
    card.locator('button', has_text='Зробити поточним').click()
    t.wait_for_timeout(2500)
    tf = t.frame_locator('#teacherFrame')
    ok(tf.locator('#bStart').count() == 1, 'відкрився екран учителя тренажера')
    s = ctx.new_page()
    s.on('pageerror', lambda e: errs.append('S: ' + str(e)))
    s.goto(BASE)
    s.evaluate("localStorage.setItem('student_name', 'Тест Учень')")
    s.reload()
    s.wait_for_timeout(2500)
    sf = s.frame_locator('#studentFrame')
    ok(sf.locator('text=Чекаємо, коли вчитель').count() == 1, 'учень чекає, доки вчитель натисне «Почати»')
    tf.locator('#bStart').click(force=True)
    s.wait_for_timeout(1500)
    ok(sf.locator('text=Розімнемо пальці').count() == 1, 'після «Почати» учень бачить розминку')
    shot(s, 'shell-2-student')
    ok(not errs, 'помилки JS: ' + '; '.join(errs[:3]))
    b.close()
print('Помилок:', len(fails))
sys.exit(1 if fails else 0)
