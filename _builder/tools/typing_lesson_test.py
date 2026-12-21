"""Тренажер друку в уроці: учитель і учень в одному браузері (BroadcastChannel).

Потрібен локальний сервер на 8765. Запуск із _builder:  py -I tools/typing_lesson_test.py [--shots папка]
"""
import os, sys
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8765/'
sys.stdout.reconfigure(encoding='utf8')
args = sys.argv[1:]
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else ''
fails = []


def ok(c, m):
    print(('  ✓ ' if c else '  ✗ ') + m)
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
    t.goto(BASE + '3-klas/urok-07/?role=teacher&setup=1')
    t.wait_for_timeout(800)
    ok(t.locator('#lrTypAt').count() == 1, 'на екрані підготовки є вибір місця тренажера')
    t.select_option('#lrTypAt', '2')
    t.click('#lrGo', force=True)
    t.wait_for_timeout(300)
    ok(t.locator('#btnTyping').count() == 1, 'у вчителя кнопка «⌨️ Тренажер»')
    s = ctx.new_page()
    s.on('pageerror', lambda e: errs.append('S: ' + str(e)))
    s.goto(BASE + '3-klas/urok-07/')
    s.evaluate("localStorage.setItem('student_name', 'Тест Учень')")
    s.reload()
    s.wait_for_timeout(1200)
    # учитель гортає до слайда 2, далі «Далі» відкриває тренажер
    for _ in range(12):
        if t.evaluate('currentSlide') >= 2 and t.evaluate('LessonSteps.max(slides[currentSlide-1]) <= currentStep'):
            break
        t.click('#btnNext', force=True)
        t.wait_for_timeout(150)
    slide_before = t.evaluate('currentSlide')
    t.click('#btnNext', force=True)
    t.wait_for_timeout(1500)
    ok(t.locator('#typFrame').count() == 1, 'тренажер відкрився в учителя після слайда 2')
    ok(t.evaluate('currentSlide') == slide_before, 'слайд не змінився (номери не зсуваються)')
    s.wait_for_timeout(1500)
    ok(s.locator('#typFrame').count() == 1, 'тренажер відкрився в учня')
    sf = s.frame_locator('#typFrame iframe')
    tf = t.frame_locator('#typFrame iframe')
    s.wait_for_timeout(1500)
    ok(sf.locator('text=Розімнемо пальці').count() == 1, 'учень бачить розминку')
    shot(s, 'lesson-student-typing')
    # учень друкує в тренажері — це не вихід з уроку (контроль виходу, ПР-8)
    s.locator('#typFrame iframe').click(position={'x': 600, 'y': 500})
    s.keyboard.press('Space')
    s.wait_for_timeout(300)
    for _ in range(12):
        need = s.frame_locator('#typFrame iframe').locator('.tt-line span.now').first.text_content(timeout=2000)
        need = ' ' if need == '␣' else need
        k = s.evaluate('(c) => document.querySelector("#typFrame iframe").contentWindow.TT.keyFor(c)', need)
        s.keyboard.press(('Shift+' if k['shift'] else '') + k['code'])
    s.wait_for_timeout(1200)
    away = s.evaluate("Object.keys(localStorage).filter(k => k.startsWith('lr_away_')).map(k => localStorage.getItem(k)).join(',')")
    ok(s.locator('#lrGuard.open').count() == 0 and not any(x not in ('', '0', '{}', '[]') and '\"n\":0' not in x and x != '{"n":0,"t":0}' for x in away.split(',') if x), 'друк у тренажері не рахується виходом з уроку: ' + away)
    ok(sf.locator('.tt-line span.ok').count() >= 5, 'учень друкує в тренажері всередині уроку')
    t.wait_for_timeout(4500)
    ok(tf.locator('text=Тест Учень').count() >= 1, 'учитель бачить учня в таблиці')
    shot(t, 'lesson-teacher-typing')
    # пауза
    tf.locator('#bPause').click(force=True)
    s.wait_for_timeout(800)
    ok(sf.locator('text=Подивись на вчителя').count() == 1, 'пауза в учня')
    tf.locator('#bPause').click(force=True)
    s.wait_for_timeout(800)
    ok(sf.locator('#pauseOv').count() == 0, 'пауза знята')
    # назад до уроку
    tf.locator('#bBack').click(force=True)
    t.wait_for_timeout(800)
    ok(t.locator('#typFrame').count() == 0, 'учитель повернувся до уроку')
    s.wait_for_timeout(1200)
    ok(s.locator('#typFrame').count() == 0, 'в учня тренажер закрився')
    t.click('#btnNext', force=True)
    t.wait_for_timeout(300)
    ok(t.evaluate('currentSlide') == slide_before + 1, 'далі — наступний слайд, тренажер удруге сам не відкривається')
    # кнопка будь-коли
    t.click('#btnTyping', force=True)
    s.wait_for_timeout(1500)
    ok(s.locator('#typFrame').count() == 1, 'кнопка «Тренажер» відкриває його в учня')
    s.wait_for_timeout(800)
    ok(sf.locator('text=Розімнемо пальці').count() == 1 or sf.locator('.tt-text').count() == 1, 'учень продовжує з того самого місця')
    tf.locator('#bBack').click(force=True)   # кнопку уроку закриває тренажер — повертаємося з панелі
    s.wait_for_timeout(1200)
    ok(s.locator('#typFrame').count() == 0, 'закрито кнопкою вчителя')
    # у таблиці оцінок тренажера немає
    ok('typ' not in str(t.evaluate('LessonRun.summary ? JSON.stringify(LessonRun.summary()) : ""')), 'тренажера немає в оцінках')
    # «у кінці уроку»: на останньому слайді «Далі» активна й відкриває тренажер
    ctx2 = b.new_context(viewport={'width': 1366, 'height': 768})
    t2 = ctx2.new_page()
    t2.on('pageerror', lambda e: errs.append('T2: ' + str(e)))
    t2.goto(BASE + '4-klas/urok-05/?role=teacher&setup=1')
    t2.wait_for_timeout(800)
    t2.select_option('#lrTypAt', '-1')
    t2.click('#lrGo', force=True)
    t2.wait_for_timeout(300)
    for _ in range(80):
        if not t2.evaluate('LessonRun.nextVisible(currentSlide, 1)') and t2.evaluate('LessonSteps.max(slides[currentSlide-1]) <= currentStep'):
            break
        t2.evaluate('changeSlide(1)')
        t2.wait_for_timeout(60)
    ok(not t2.evaluate("document.getElementById('btnNext').disabled"), 'на останньому слайді «Далі» активна (тренажер у кінці)')
    t2.click('#btnNext', force=True)
    t2.wait_for_timeout(800)
    ok(t2.locator('#typFrame').count() == 1, '«Далі» на останньому слайді відкриває тренажер')
    t2.frame_locator('#typFrame iframe').locator('#bBack').click(force=True)
    t2.wait_for_timeout(500)
    ok(t2.evaluate("document.getElementById('btnNext').disabled"), 'після тренажера «Далі» на останньому слайді знову неактивна')
    ok(not errs, 'помилки JS: ' + '; '.join(errs[:3]))
    b.close()
print('Помилок:', len(fails))
sys.exit(1 if fails else 0)
