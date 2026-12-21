"""Тренажер друку: учитель і кілька учнів в окремих профілях (зв’язок через MQTT-брокери, потрібен Інтернет).

Потрібен локальний сервер на 8765. Запуск із _builder:  py -I tools/typing_multi_test.py [--n 3] [--shots папка]
"""
import os, sys, time
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:8765/'
sys.stdout.reconfigure(encoding='utf8')
args = sys.argv[1:]
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else ''
N = int(args[args.index('--n') + 1]) if '--n' in args else 3
G = 3
CH = 'test' + str(int(time.time()))
fails = []
NAMES = ['Оля Коваль', 'Марко Бондар', 'Софія Мельник', 'Тарас Шевчук', 'Ірина Ткач']


def ok(c, m):
    print(('  ✓ ' if c else '  ✗ ') + m, flush=True)
    if not c:
        fails.append(m)


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.screenshot(path=os.path.join(SHOTS, name + '.png'))


def wait_for(pg, js, sec=20):
    for _ in range(int(sec * 4)):
        if pg.evaluate(js):
            return True
        pg.wait_for_timeout(250)
    return False


def type_all(pg, delay_ms=0, errors=0):
    made = 0
    for _ in range(3000):
        need = pg.evaluate("""() => { const n = document.querySelector('.tt-line span.now'); if (!n) return null; const t = n.textContent; return t === '␣' ? ' ' : t; }""")
        if need is None:
            return
        if made < errors:
            pg.keyboard.press('KeyQ' if need != 'й' else 'KeyW'); made += 1
        k = pg.evaluate('(c) => TT.keyFor(c)', need)
        pg.keyboard.press(('Shift+' if k['shift'] else '') + k['code'])
        if delay_ms:
            pg.wait_for_timeout(delay_ms)


with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []

    def page(url, tag):
        c = b.new_context(viewport={'width': 1366, 'height': 768})
        pg = c.new_page()
        pg.on('pageerror', lambda e: errs.append(tag + ': ' + str(e)))
        pg.goto(url)
        return pg

    t = page(BASE + f'typing/g{G}/?role=teacher&ch={CH}', 'T')
    t.wait_for_timeout(1500)
    t.click('#bStart', force=True)
    st = []
    for i in range(N):
        s = page(BASE + f'typing/g{G}/?ch={CH}', f'S{i}')
        s.evaluate(f"localStorage.setItem('student_name', '{NAMES[i]}')")
        s.reload()
        st.append(s)
    for i, s in enumerate(st):
        ok(wait_for(s, "!!document.querySelector('#go')", 30), f'учень {i + 1}: отримав старт від учителя (розминка)')
    ok(wait_for(t, f"document.querySelectorAll('.tt-tab tr').length > {N}", 20), f'учитель бачить {N} учнів')
    # розминка
    for i, s in enumerate(st):
        s.keyboard.press('Space'); s.wait_for_timeout(200)
        type_all(s, delay_ms=[25, 0, 10, 5, 0][i])
        s.wait_for_timeout(300)
        s.keyboard.press('Enter'); s.wait_for_timeout(300)
        ok(s.locator('.node').count() == 10, f'учень {i + 1}: карта після розминки')
    shot(t, 'multi-1-teacher')
    # завдання окремій дитині: рівень 2
    dev0 = st[0].evaluate("localStorage.getItem('student_dev_id')")
    t.select_option(f'select[data-dev="{dev0}"]', 'ex2')
    ok(wait_for(st[0], "document.querySelector('.tt-title') && document.querySelector('.tt-title').textContent.includes('Рівень 2')", 20), 'завдання вчителя «рівень 2» дійшло до учня 1')
    t.select_option(f'select[data-dev="{dev0}"]', '')
    st[0].evaluate("document.querySelector('#toMap') && document.querySelector('#toMap').click()")
    # командна гра
    t.fill('#tGoal', '40')
    t.click('#bTeam', force=True)
    for i, s in enumerate(st):
        ok(wait_for(s, "!!document.querySelector('.castle')", 20), f'учень {i + 1}: командна гра')
    for s in st:
        for _ in range(15):
            need = s.evaluate("""() => { const n = document.querySelector('.tt-line span.now'); return n ? (n.textContent === '␣' ? ' ' : n.textContent) : null; }""")
            if need is None:
                break
            k = s.evaluate('(c) => TT.keyFor(c)', need)
            s.keyboard.press(('Shift+' if k['shift'] else '') + k['code'])
    ok(wait_for(t, "/зібрано <b>([4-9]\\d|\\d{3,})<\\/b>/.test(document.getElementById('tTeam').innerHTML)", 25), 'учитель бачить загальну суму команди ≥ 40')
    shot(st[0], 'multi-2-team')
    ok(wait_for(st[1], "/Клас разом зібрав <b>([4-9]\\d|\\d{3,})/.test(document.getElementById('tot').innerHTML)", 20), 'учні бачать загальну суму класу')
    t.click('#bTeamStop', force=True)
    for i, s in enumerate(st):
        ok(wait_for(s, "document.body.textContent.includes('Ми разом зібрали')", 20), f'учень {i + 1}: командну гру завершено')
        s.click('#map', force=True)
    # змагання
    for s in st:
        s.wait_for_timeout(300)
        s.click('#race', force=True)
        s.click('#cls', force=True)
    ok(wait_for(t, f"(document.getElementById('rWant').textContent.match(/Готові змагатися: (\\d+)/) || [])[1] == '{N}'", 20), f'учитель бачить {N} охочих')
    t.click('#bPairs', force=True)
    for i, s in enumerate(st):
        ok(wait_for(s, "document.querySelectorAll('.lane').length >= 2", 25), f'учень {i + 1}: почався заїзд')
    st[0].wait_for_timeout(3200)
    shot(st[0], 'multi-3-race')
    texts = [s.evaluate("[...document.querySelectorAll('.tt-line')].map(x => x.textContent.replace(/␣/g, ' ')).join('|')") for s in st]
    ok(len(set(texts)) == 1, 'у групі однаковий текст')
    for i, s in enumerate(st):
        type_all(s, delay_ms=[0, 30, 60, 10, 20][i], errors=i)
    for i, s in enumerate(st):
        ok(wait_for(s, "document.body.textContent.includes('Переможець') || document.body.textContent.includes('Нічия')", 40), f'учень {i + 1}: повтор і переможець')
    shot(st[1], 'multi-4-replay')
    for s in st:
        html = s.content()
        ok('програв' not in html and 'Програв' not in html, 'немає слова «програв»')
    ok(wait_for(t, "document.body.textContent.includes('🏆')", 15), 'учитель бачить переможця в таблиці')
    shot(t, 'multi-5-teacher')
    # учень зникає посеред заїзду — решта бачить підсумок (ПГ-12)
    if N >= 2:
        for s in st[:2]:
            s.click('#again', force=True)
        ok(wait_for(t, "(document.getElementById('rWant').textContent.match(/Готові змагатися: (\\d+)/) || [])[1] >= '2'", 20), 'двоє знову хочуть змагатися')
        t.click('#bPairs', force=True)
        ok(wait_for(st[0], "document.querySelectorAll('.lane').length >= 2", 25), 'другий заїзд почався')
        st[1].context.close()
        st[0].wait_for_timeout(3200)
        type_all(st[0])
        ok(wait_for(st[0], "document.body.textContent.includes('Переможець') || document.body.textContent.includes('Нічия') || document.body.textContent.includes('Заїзд завершено')", 60), 'суперник зник — заїзд завершився, учень бачить підсумок')
        st = [st[0]] + st[2:]
    # зупинка
    t.on('dialog', lambda d: d.accept())
    t.click('#bStop', force=True)
    for i, s in enumerate(st):
        ok(wait_for(s, "document.body.textContent.includes('ось що ти зробив')", 20), f'учень {i + 1}: підсумок після «Зупинити»')
    shot(st[0], 'multi-6-end')
    ok(not errs, 'помилки JS: ' + '; '.join(errs[:3]))
    b.close()
print('Помилок:', len(fails))
sys.exit(1 if fails else 0)
