"""Збирає уроки з lessons/*.html у самодостатні index.html (формат CurrentLesson).

Запуск:  py build.py            -> зібрати всі уроки
         py build.py L01 L02    -> лише вказані
Кожен файл уроку має блоки <!--META {...json...} -->, <!--SLIDES--> і <!--SCRIPT-->.
"""
import hashlib, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from patches import patch_nush3, patch_nush4, patch_run  # noqa: E402
from compact import add_video_slide, expand  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))  # CurrentLesson/_builder
REPO = os.path.dirname(HERE)  # корінь репозиторію CurrentLesson


def read(name):
    with open(os.path.join(HERE, name), encoding='utf8') as f:
        return f.read()


def build(path):
    src = open(path, encoding='utf8').read()
    meta = json.loads(re.search(r'<!--META(.*?)-->', src, re.S).group(1))
    mark = '<!--COMPACT-->' if '<!--COMPACT-->' in src else '<!--SLIDES-->'
    slides, script = (src.split(mark, 1)[1].split('<!--SCRIPT-->', 1) + [''])[:2]
    if mark == '<!--COMPACT-->':
        slides, auto = expand(slides, meta)
        script = auto + script
    slides, script = add_video_slide(slides, script, meta)
    n_slides = len(re.findall(r'<section class="slide', slides))
    engine_js = patch_run(patch_nush4(read('engine.js')))
    engine_js = engine_js.replace('__EMOJIS__', json.dumps(meta['emojis'], ensure_ascii=False))
    engine_js = engine_js.replace("'__TOPIC__'", json.dumps(meta['topic']))
    engine_js = engine_js.replace("'__TOPIC___'", json.dumps(meta['topic'].replace('-', '_') + '_'))
    sims = re.search(r'\b(makeScr|scrHtml|makeCells|makePP|makePix|makeKeyGame|makeType|makeFind|makeBrowser)\(|data-scr=|className = .kg', slides + script)  # великі тренажери — лише де потрібні
    rclick = re.search(r'data-rclick|dataset\.rclick', slides + script) or ('makeBrowser(' in script and 'data-img' in script)  # права кнопка → довге натискання на планшеті
    html = read('template.html')
    for key, val in {
        '__TITLE__': meta['title'],
        '__PILL__': meta['pill'],
        '__BRAND__': meta['brand'],
        '__NSLIDES__': str(n_slides),
        '/*__CSS__*/': read('engine.css') + '\n' + read('widgets.css') + '\n' + (read('touch.css') if rclick else '') + '\n' + (read('sims.css') if sims else '') + '\n' + read('steps.css') + '\n' + read('lessonrun.css')
                       + '\n' + read('student.css'),
        '<!--__SLIDES__-->': slides,
        '/*__JS__*/': 'window.LESSON_VIDEOS = ' + json.dumps(meta.get('videos', []), ensure_ascii=False).replace('</', '<\\/') + ';\n' + read('steps.js') + '\n' + engine_js + '\n' + read('inputlang.js') + '\n' + read('student.js') + '\n' + read('notes.js') + '\n' + read('classmark.js') + '\n' + read('away.js') + '\n' + read('lessonrun.js') + '\n' + read('typinglink.js') + '\n'
                      + read('quest.js') + '\n' + read('widgets.js') + '\n' + (read('sims.js') if sims else '') + '\n' + (read('touch.js') if rclick else '') + '\n' + script
                      + '\n    LessonRun.init();\n    renderSlide(1, true);\n'
                      + "    if (!isTeacher) document.getElementById('kbSlot').appendChild(KbLang.badge());\n",
    }.items():
        html = html.replace(key, val)
    out = os.path.join(REPO, meta['out'])
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf8', newline='\n') as f:
        f.write(html)
    print(f'OK  {os.path.basename(path)} -> {meta["out"]}  ({n_slides} слайдів, {len(html)//1024} КБ)')


def build_legacy():
    """Старі уроки (зроблені не збирачем): накладаємо латки на оригінали з legacy/."""
    cfg = json.loads(read('legacy/legacy.json'))
    for item in cfg:
        src = read('legacy/' + item['src']).replace('\r\n', '\n')
        patch = patch_nush4 if item['engine'] == 'nush4' else patch_nush3
        head, sep, rest = src.rpartition('<script>')
        body, sep2, tail = rest.partition('</script>')
        rules = '    window.STEP_RULES = ' + json.dumps(item.get('rules', {}), ensure_ascii=False) + ';\n'
        html = head + sep + '\n' + rules + read('steps.js') + '\n' + read('inputlang.js') + '\n' + read('notes.js') + '\n' + read('classmark.js') + '\n' + read('away.js') + '\n' + read('legacyguard.js') + '\n' + patch(body) + sep2 + tail
        html = html.replace('</style>', read('legacy-big.css') + '\n  </style>', 1)
        out = os.path.join(REPO, item['out'])
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w', encoding='utf8', newline='\n') as f:
            f.write(html)
        print(f'OK  legacy {item["src"]} -> {item["out"]}')


# Тренажер друку: окрема сторінка для кожної групи (typing/g2 … typing/g5), джерела в _builder/typing/
TYPING_GROUPS = {2: '2-klas', 3: '3-klas', 4: '4-klas', 5: '5c-klas'}
TYPING_JS = ['content.js', 'core.js', 'kb.js', 'app.js', 'teacher.js']


def build_typing():
    tpl = read('typing/typing.html')
    css = read('typing/typing.css') + '\n' + read('student.css')
    js = read('inputlang.js') + '\n' + read('student.js') + '\n' + '\n'.join(read('typing/' + f) for f in TYPING_JS)
    for g in TYPING_GROUPS:
        html = (tpl.replace('__TITLE__', f'⌨️ Тренажер друку • {g} клас')
                   .replace('__GROUP__', str(g))
                   .replace('/*__CSS__*/', css)
                   .replace('/*__JS__*/', js))
        out = os.path.join(REPO, 'typing', f'g{g}', 'index.html')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w', encoding='utf8', newline='\n') as f:
            f.write(html)
    print(f'OK  тренажер друку -> typing/g2…g5 ({len(html)//1024} КБ)')


def build_shell():
    """Головна сторінка репозиторію: каталог для вчителя + екран учня."""
    engine = read('engine.js')
    start = engine.index('const QRCanvas = (() => {')
    end = engine.index('// Teacher Share Modal handlers')
    html = read('shell.html').replace('/*__QR__*/', engine[start:end])
    html = html.replace('/*__STUDENT_CSS__*/', read('student.css')).replace('/*__STUDENT_JS__*/', read('inputlang.js') + '\n' + read('student.js') + '\n' + read('notes.js') + '\n' + read('classmark.js'))
    with open(os.path.join(REPO, 'index.html'), 'w', encoding='utf8', newline='\n') as f:
        f.write(html)
    print('OK  головна сторінка -> index.html')


# Класи з особливою назвою (папка → назва в каталозі вчителя)
CLASS_NAMES = {'5c-klas': '5-С (Cambridge)', '5m-klas': '5-С • Maths (Cambridge)', '6-klas': '6 клас • Математика'}


def lesson_label(t):
    """Cambridge-уроки: «Unit 1.6 • Part 1 • …» → підпис «Unit 1.6 • Part 1» замість «Урок N»."""
    m = re.match(r'\s*(Unit\s*[\d.]+(?:\s*•\s*Part\s*\d+)?|Картка\s*\d+)\s*•', t)
    return m.group(1) if m else None


def clean_title(t):
    t = re.sub(r'^\s*Unit\s*[\d.]+\s*•\s*(Part\s*\d+\s*•\s*)?', '', t)
    t = re.sub(r'^\s*Урок\s*\d+\s*[.•:]\s*', '', t)
    t = re.sub(r'^\s*Картка\s*\d+\s*•\s*', '', t)  # математика 6 кл.: «Картка 12 • …»
    t = re.split(r'\s+—\s+|\s+\(', t)[0]
    return t.strip()


def build_manifest():
    """Сканує CurrentLesson/<N>-klas/urok-<NN>/index.html і пише lessons.json."""
    classes = []
    digest = hashlib.sha1()
    for cdir in sorted(os.listdir(REPO), key=lambda d: (int(re.match(r'(\d+)', d).group(1)), d) if re.match(r'\d+[a-z]?-klas$', d) else (99, d)):
        m = re.match(r'(\d+)[a-z]?-klas$', cdir)
        if not m:
            continue
        lessons = []
        for ldir in sorted(os.listdir(os.path.join(REPO, cdir))):
            lm = re.match(r'urok-(\d+)', ldir)
            f = os.path.join(REPO, cdir, ldir, 'index.html')
            if not lm or not os.path.isfile(f):
                continue
            src = open(f, encoding='utf8').read()
            digest.update(src.encode('utf8'))
            title = re.search(r'<title>(.*?)</title>', src, re.S)
            item = {
                'num': int(lm.group(1)),
                'title': clean_title(title.group(1)) if title else ldir,
                'path': f'{cdir}/{ldir}/',
                'slides': len(re.findall(r'<section class="slide', src)),
            }
            label = lesson_label(title.group(1)) if title else None
            if label:
                item['label'] = label
            lessons.append(item)
        lessons.sort(key=lambda l: (l['num'], l['path']))
        # Тренажер друку — окремий урок на початку каталогу класу
        tg = next((g for g, c in TYPING_GROUPS.items() if c == cdir), None)
        tf = os.path.join(REPO, 'typing', f'g{tg}', 'index.html') if tg else ''
        if tg and os.path.isfile(tf):
            digest.update(open(tf, encoding='utf8').read().encode('utf8'))
            lessons.insert(0, {'num': 0, 'title': 'Вправи, ігри, змагання', 'path': f'typing/g{tg}/',
                               'slides': 0, 'label': '⌨️ Тренажер друку', 'typing': True})
        classes.append({'id': cdir, 'name': CLASS_NAMES.get(cdir, f'{m.group(1)} клас'), 'lessons': lessons})
    with open(os.path.join(REPO, 'lessons.json'), 'w', encoding='utf8', newline='\n') as f:
        # version — відбиток усіх уроків: головна сторінка додає ?v=… до адреси уроку,
        # щоб після оновлення браузер не показував стару копію з кешу (GitHub Pages кешує на 10 хв)
        json.dump({'version': digest.hexdigest()[:10], 'classes': classes}, f, ensure_ascii=False, indent=2)
    print('OK  lessons.json: ' + ', '.join(f"{c['name']} — {len(c['lessons'])}" for c in classes))


if __name__ == '__main__':
    want = set(sys.argv[1:])
    d = os.path.join(HERE, 'lessons')
    for fn in sorted(os.listdir(d)):
        if fn.endswith('.html') and (not want or fn[:-5] in want):
            build(os.path.join(d, fn))
    if not want:
        build_legacy()
    build_typing()
    build_shell()
    build_manifest()
