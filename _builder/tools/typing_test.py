"""Тести логіки тренажера друку (у Chrome через playwright).

Запуск із _builder:  py -I tools/typing_test.py [--notes]
"""
import os, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = os.path.join(HERE, 'typing')


def main():
    src = ''.join(open(os.path.join(T, f), encoding='utf8').read() + '\n' for f in ('content.js', 'core.js'))
    test = open(os.path.join(T, 'test_core.js'), encoding='utf8').read()
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.set_content('<html><body></body></html>')
        pg.add_script_tag(content=src + '\nwindow.__ok = 1;')
        res = pg.evaluate(test)
        b.close()
    sys.stdout.reconfigure(encoding='utf8')
    if '--notes' in sys.argv:
        print('\n'.join(res['notes']))
    fails = list(dict.fromkeys(res['fails']))
    print(f"Перевірено вправ: {res['count']}; помилок: {len(fails)}")
    for f in fails[:60]:
        print('  ✗', f)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
