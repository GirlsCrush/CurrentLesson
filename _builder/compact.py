"""Короткий запис уроків: <!--COMPACT--> замість <!--SLIDES--> (опис — у CLAUDE.md, «Короткий формат»).
expand(text) -> (slides_html, script_js). Також video_slide() — слайд з питаннями по відео."""
import html as _h
import json, re, zlib

PAL = [('#eff6ff', '#93c5fd'), ('#fef3c7', '#fcd34d'), ('#ecfdf5', '#6ee7b7'), ('#fdf2f8', '#f9a8d4'), ('#f5f3ff', '#c4b5fd'), ('#fff7ed', '#fdba74')]
BUCK = [('#eff6ff', '#60a5fa', '#1d4ed8'), ('#fef2f2', '#f87171', '#b91c1c'), ('#ecfdf5', '#34d399', '#047857'), ('#fffbeb', '#fbbf24', '#b45309')]


def js(x):
    return json.dumps(x, ensure_ascii=False).replace('</', '<\\/')


def mix(q):
    """Порядок варіантів: сталий для питання, але правильний не завжди на тому самому місці."""
    opts = q['opts']
    if all(re.match(r'^[\d\s.,–-]+\D{0,8}$', o) for o, _ in opts):
        opts = sorted(opts, key=lambda o: float(re.sub(r'[^\d.]', '', o[0].replace(',', '.')) or 0))
    else:
        opts = sorted(opts, key=lambda o: zlib.crc32((q['q'] + '|' + o[0]).encode('utf8')))
    q['options'] = [o for o, _ in opts]
    q['correct'] = [ok for _, ok in opts].index(True)
    del q['opts']
    return q


def questions(lines):
    qs = []
    for l in lines:
        c, t = l[0], l[1:].strip()
        if c == '?':
            m = re.match(r'(\S+)\s+(.*)', t)
            e, q = (m.group(1), m.group(2)) if m and not re.search(r'[\w«]', m.group(1)) else ('❓', t)
            qs.append({'emoji': e, 'q': q, 'opts': [], 'explain': ''})
        elif c in '+-' and qs:
            qs[-1]['opts'].append((t, c == '+'))
        elif c == '!' and qs:
            qs[-1]['explain'] = t
    for q in qs:
        assert sum(ok for _, ok in q['opts']) == 1 and len(q['opts']) >= 2, 'Питання без одного правильного варіанта: ' + q['q']
        assert len({o for o, _ in q['opts']}) == len(q['opts']), 'Однакові варіанти: ' + q['q']
    return [mix(q) for q in qs]


def head(tag, title, sub='', extra=''):
    s = f'<p class="slide-subtitle">{sub}</p>' if sub else ''
    return (f'<div class="slide-header"><div><span class="slide-tag">{tag}</span><h2 class="slide-title">{title}</h2>{s}</div>{extra}</div>')


def sect(n, inner, attrs=''):
    return f'      <!-- SLIDE {n} -->\n      <section class="slide{" active" if n == 1 else ""}" data-slide="{n}"{attrs}>\n{inner}\n      </section>\n'


def body(x, center=True):
    return f'<div class="slide-body"{" style=" + chr(34) + "justify-content:center;" + chr(34) if center else ""}>{x}</div>'


def qtiles(qs, cols=None):
    out = []
    for i, q in enumerate(qs):
        st = f' data-step="{i}"' if i else ''
        a = _h.escape('|'.join(q['options']), quote=True)
        ex = _h.escape(q['explain'], quote=True)
        out.append(f'<div class="tile"{st}><div class="em">{q["emoji"]}</div><div class="ttl">{q["q"]}</div>'
                   f'<div class="choice-q choice-inline" data-opts="{a}" data-correct="{q["correct"]}" data-explain="{ex}"></div></div>')
    return f'<div class="grid g{cols or (len(qs) if len(qs) in (2, 3) else 2 if len(qs) == 4 else 3)}">' + ''.join(out) + '</div>'


def quiz_js(i, qs, graded, big=False, label='Питання'):
    o = {'label': label}
    if not graded:
        o['graded'] = False
    if big:
        o['big'] = True
    return f"    makeQuiz('{i}', {js(qs)}, {js(o)});\n"


def split_slides(t):
    parts = re.split(r'(?m)^@(\w+)(!?)([ \t]*[^\n]*)\n', t)
    pre = parts[0]
    return pre, [(parts[i], parts[i + 1], parts[i + 2].strip(), parts[i + 3]) for i in range(1, len(parts), 4)]


def opt(b, key):
    """Рядки «key: …» із тіла слайда -> (значення, решта)."""
    v = None
    out = []
    for l in b.split('\n'):
        if l.startswith(key + ':'):
            v = (v + '<br>' if v else '') + l[len(key) + 1:].strip()
        else:
            out.append(l)
    return v, '\n'.join(out)


def expand(t, meta):
    pre, items = split_slides(t.replace('\r\n', '\n').strip() + '\n')
    S, J, styles = [], [], []
    for n, (kind, bang, args, b) in enumerate(items, 1):
        a = [x.strip() for x in args.split('|')] + ['', '', '']
        note, b = opt(b, 'note')
        post, b = opt(b, 'post')
        lead, b = opt(b, 'pre')
        lines = [l.strip() for l in b.split('\n') if l.strip()]
        tail = (f'<div class="t-only teacher-note">{note}</div>' if note else '')
        lead = lead or ''
        post = (post or '')
        wid = f'w{n}'
        if kind == 'title':
            pills, b = opt(b, 'pills')
            rec, b = opt(b, 'recall')
            rt, b = opt(b, 'rtitle')
            cols = [('#e0e7ff', '#3730a3'), ('#d1fae5', '#065f46'), ('#fef3c7', '#92400e'), ('#fce7f3', '#9d174d')]
            pl = ''.join(f'<span class="feedback-pill" style="background:{cols[i % 4][0]};color:{cols[i % 4][1]};">{p.strip()}</span>'
                         for i, p in enumerate((pills or '').split('|')) if p.strip())
            rs = [r.strip() for r in (rec or '').split('|') if r.strip()]
            mi = ''.join('<div class="mission-item" onclick="toggleMission(this)"><span>{}</span><span>{}</span></div>'.format(*(r.split(' ', 1))) for r in rs)
            S.append(sect(n, f'''<div class="slide-header"><span class="slide-tag">{a[0].split()[0]} {meta["brand"].replace(":", " •")}</span>
<span class="slide-tag" style="background:#fef3c7;color:#92400e;">💡 Натискай на падаючі смайлики!</span></div>
<div class="slide-body" style="justify-content:center;"><div class="hero-grid"><div><div style="font-size:3.2rem;line-height:1;">{a[0]}</div>
<h1 class="hero-title">{a[1]}</h1><p class="slide-subtitle" style="font-size:1.25rem;margin-bottom:14px;">{a[2]}</p>
<div style="display:flex;gap:10px;flex-wrap:wrap;">{pl}</div></div>
<div class="mission-box"><div style="font-weight:900;font-size:1.2rem;color:#312e81;">🎯 {rt or 'Пригадаймо:'}</div>
<p style="font-size:0.95rem;color:#475569;margin-top:2px;">Натисни, якщо знаєш відповідь:</p>{mi}
<div class="mission-status" style="margin-top:10px;font-weight:800;font-size:0.95rem;color:#4f46e5;">Виконано: 0 з {len(rs)}</div></div></div></div>'''))
        elif kind == 'slide':
            q = ''
            m = re.match(r'q(\d*)\s+', args)
            if m:
                q = f' data-quest="{m.group(1) or 1}"'
                a = [x.strip() for x in args[m.end():].split('|')] + ['', '']
            S.append(sect(n, head(a[0], a[1], a[2]) + body(b + tail), q))
        elif kind == 'quiz':
            S.append(sect(n, head(a[0], a[1], a[2]) + body(f'{lead}<div id="{wid}"></div>{post}{tail}')))
            J.append(quiz_js(wid, questions(lines), not bang))
        elif kind == 'sort':
            its, bks = [], []
            for l in lines:
                if l.startswith('#'):
                    c = BUCK[len(bks) % 4]
                    bks.append({'id': f'b{len(bks)}', 'label': l[1:].strip(), 'bg': c[0], 'border': c[1], 'color': c[2]})
                else:
                    its += [{'t': x.strip(), 'b': bks[-1]['id']} for x in l.split(';') if x.strip()]
            S.append(sect(n, head(a[0], a[1], a[2]) + body(f'{lead}<div id="{wid}"></div>{post}{tail}')))
            J.append(f"    makeSorter('{wid}', {js(its)}, {js(bks)}{', {graded:false}' if bang else ''});\n")
        elif kind == 'order':
            S.append(sect(n, head(a[0], a[1], a[2]) + body(f'{lead}<div id="{wid}" class="ord2"></div>{post}{tail}')))
            J.append(f"    makeOrder('{wid}', {js(lines)}{', {graded:false}' if bang else ''});\n")
        elif kind == 'tiles':
            S.append(sect(n, head(a[0], a[1], a[2]) + body(lead + qtiles(questions(lines)) + post + tail)))
        elif kind == 'info':
            t2 = []
            for i, l in enumerate(lines):
                e, h, x = ([y.strip() for y in l.split('|', 2)] + ['', ''])[:3]
                bg, bd = PAL[i % 6]
                st = f' data-step="{i}"' if i and bang != '!' else ''
                t2.append(f'<div class="tile info-t"{st} style="background:{bg};border-color:{bd};"><div class="em">{e}</div><div><div class="ttl">{h}</div>'
                          + (f'<div class="inf">{x}</div>' if x else '') + '</div></div>')
            k = len(lines)
            S.append(sect(n, head(a[0], a[1], a[2]) + body(f'{lead}<div class="grid g{3 if k in (3, 5, 6) else 2 if k in (2, 4) else 1 if k == 1 else 4}">{"".join(t2)}</div>{post}{tail}')))
        elif kind == 'flip':
            t2 = []
            for l in lines:
                e, f, r = [y.strip() for y in l.split('|', 2)]
                t2.append(f'<div class="flip-card" onclick="flipCard(this)"><div class="flip-inner"><div class="flip-front"><div style="font-size:3.2rem;">{e}</div>'
                          f'<div style="font-weight:900;font-size:1.25rem;">{f}</div><div style="font-size:0.85rem;color:#6366f1;font-weight:800;">Натисни ↻</div></div>'
                          f'<div class="flip-back" style="font-size:1.1rem;">{r}</div></div></div>')
            k = len(lines)
            S.append(sect(n, head(a[0], a[1], a[2]) + body(f'{lead}<div class="grid g{3 if k in (3, 5, 6) else 2 if k == 2 else 4}">{"".join(t2)}</div>{post}{tail}')))
        elif kind == 'words':
            t2, v = [], []
            for i, l in enumerate(lines):
                w, r = [y.strip() for y in l.split('|', 1)]
                st = f' data-step="{i}"' if i else ''
                t2.append(f'<div class="rebus-card"{st}><div style="font-weight:900;font-size:1.2rem;">{r}</div><div class="letter-boxes" id="{wid}_{i}"></div></div>')
                v.append(f"buildRiddle('{wid}_{i}', {js(w)}, () => $id('{wid}_{i}').closest('.rebus-card').classList.add('solved'))")
            t2.append(f'<button class="btn btn-sm btn-secondary t-only" style="align-self:center;" onclick="{wid}cw.forEach(c => c.showAnswer())">👁 Показати відповіді</button>')
            S.append(sect(n, head(a[0], a[1], a[2]) + body('<div style="display:flex;flex-direction:column;gap:12px;">' + ''.join(t2) + '</div>' + tail)))
            J.append(f"    const {wid}cw = [{', '.join(v)}];\n")
        elif kind == 'break':
            eyes, b = opt(b, 'eyes')
            poem = '<br>\n'.join(l.strip() for l in b.split('\n') if l.strip())
            S.append(sect(n, head('🤸 Фізкультхвилинка', a[0] or 'Відпочиваємо!') + body(f'''<div class="break-grid">
<div style="text-align:center;background:#f8fafc;border:2.5px solid #c7d2fe;border-radius:24px;padding:18px;">
<div class="timer-circle" id="timerCircle" style="--deg: 360deg;"><div class="timer-inner"><span id="timerText">60</span><span style="font-size:0.75rem;color:#64748b;font-weight:800;">СЕКУНД</span></div></div>
<div style="display:flex;gap:8px;justify-content:center;margin-top:14px;"><button class="btn btn-success btn-sm" onclick="startBreakTimer()">▶ Старт</button>
<button class="btn btn-accent btn-sm" onclick="pauseBreakTimer()">⏸ Пауза</button><button class="btn btn-secondary btn-sm" onclick="resetBreakTimer()">🔄 Скинути</button></div></div>
<div style="background:linear-gradient(135deg,#eef2ff,#fff7ed);border:2.5px solid #818cf8;border-radius:24px;padding:14px;text-align:center;">
<div class="poem" style="border:none;font-size:1.1rem;line-height:1.45;">{poem}<br><span style="font-size:.95rem;color:#475569;">👀 Для очей: {eyes or 'подивись удалину, потім на кінчик носа — 5 разів.'}</span></div></div></div>{tail}''', False)))
        elif kind == 'sum':
            qs = questions(lines)
            S.append(sect(n, head('🏁 Підсумки уроку', a[0] or 'Міркуємо, даємо відповідь', '', '<button class="btn btn-accent" onclick="launchFireworksBurst(true)">🎆 Салют!</button>')
                          + body(qtiles(qs) + f'''<div data-step="{len(qs)}" style="background:#f1f5f9;border-radius:16px;padding:11px 14px;">
<div style="font-weight:900;font-size:1rem;margin-bottom:6px;">🌟 Як тобі урок?</div><div style="display:flex;gap:8px;flex-wrap:wrap;">
<button class="btn btn-sm btn-secondary" onclick="pickReflection(this, '🚀 Супер!')">🚀 Супер!</button><button class="btn btn-sm btn-secondary" onclick="pickReflection(this, '😊 Цікаво!')">😊 Цікаво!</button>
<button class="btn btn-sm btn-secondary" onclick="pickReflection(this, '🤔 Треба повторити')">🤔 Повторю</button></div>
<div id="reflectionReply" style="margin-top:6px;font-weight:800;font-size:0.9rem;color:#059669;"></div></div>{tail}''', False)))
        else:
            raise ValueError('Невідомий тип слайда @' + kind)
    return pre + ''.join(S), ''.join(J)


def watch_slide(v, i):
    """«Дивимося відео»: учні бачать лише назву й «дивись на великий екран»; посилання / файл — тільки в учителя."""
    t = re.sub(r'\s*\([^)]*\)$', '', v['title'])
    link = (f'<a class="btn btn-accent" href="{v["url"]}" target="_blank" rel="noopener">▶ Відкрити відео</a>' if v.get('url') else '')
    file = f'<span>📁 {v["file"]}</span>' if v.get('file') else ''
    wait = '🤸 Повторюй рухи разом з усіма!' if 'ізкультхвилинка' in t else '👀 Дивись уважно!' if v.get('noq') else '👀 Дивись уважно: потім будуть питання!'
    return sect(0, head('🎬 Відео', 'Дивимося відео разом') + body(
        f'<div class="watch"><div class="w-scr"><div class="w-ic">🎬</div><div class="w-t">«{t}»</div>{f"<div class=w-d>⏱ {v['dur']}</div>" if v.get('dur') else ''}</div>'
        f'<div class="w-look">📺 Дивись на великий екран</div><div class="w-wait">{wait}</div>'
        f'<div class="t-only teacher-note"><div class="w-tn"><b>Увімкніть відео на великому екрані.</b> {link}{file}</div></div></div>'), ' data-video')


def add_video_slide(slides, script, meta):
    """Відео уроку (META videos) → слайди «Дивимося відео» і «Питання по відео».
    Місце відео: "after": N — після слайда N джерела; інакше noq (руханка) — перед фізкультхвилинкою, решта — перед питаннями.
    Питання (META videoQuiz: [[«🎬 Питання», «+прав.», «-непр.», «!пояснення»], …]) — перед останнім слайдом."""
    vs, vq = meta.get('videos', []), meta.get('videoQuiz')
    if not vs and not vq:
        return slides, script
    pre, *secs = re.split(r'(?=<section class="slide)', slides)
    brk = next((i for i, x in enumerate(secs) if 'startBreakTimer()' in x), len(secs) - 1)
    put = {}
    for i, v in enumerate(vs):
        at = v['after'] if v.get('after') else brk if v.get('noq') else len(secs) - 1
        put.setdefault(at, []).append(watch_slide(v, i))
    if vq:
        names = ' і '.join(f'«{v["title"]}»' for v in vs if not v.get('noq'))
        put.setdefault(len(secs) - 1, []).append(sect(0, head('🎬 Питання по відео', 'Що ти запам’ятав(-ла) з відео?', names) + body('<div id="videoQuiz"></div>')))
        script = quiz_js('videoQuiz', questions([l for q in vq for l in (['?' + q[0]] + q[1:])]), True) + script
    out = ''.join(''.join(put.get(i, [])) + x for i, x in enumerate(secs)) + ''.join(put.get(len(secs), []))
    n = iter(range(1, 99))
    return pre + re.sub(r'(<section class="slide[^>]*? data-slide=")\d+"', lambda m: f'{m[1]}{next(n)}"', out), script
