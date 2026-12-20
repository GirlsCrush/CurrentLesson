"""Перевірка зібраних уроків у браузері 1366×768 (учитель і учень): переповнення слайдів, помилки консолі,
розв’язки тренажерів (кнопка «👁 Розв’язок»).
  py tools/check.py 2-klas/urok-20 3-klas/urok-20 [--shots папка]
Потрібні playwright і Chrome. Сам запускає локальний сервер."""
import functools, http.server, os, re, sys, threading
from concurrent.futures import ProcessPoolExecutor
from playwright.sync_api import sync_playwright

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


PREP = """() => { document.querySelectorAll('.lr-overlay').forEach(o => o.classList.remove('open'));
  const st = document.createElement('style'); st.textContent = '.lr-overlay,#sidBox{display:none!important} *{animation-duration:.01s!important;transition:none!important}'; document.head.appendChild(st); launchFireworksBurst = () => {}; return totalSlides; }"""
STEP = """async (n) => {
  renderSlide(n, true, 999); renderSlide(n, true, 999);
  const s = document.querySelector('.slide.active'); if (s !== document.querySelectorAll('section.slide')[n - 1]) return {n, err: 'не показано'};
  const m = () => { fitSlide(); r_z = document.querySelector('.slide.active .slide-body').style.zoom; return m0(); }; let r_z; const m0 = () => Math.max(s.scrollHeight - s.clientHeight, ...[...s.querySelectorAll('.slide-body')].map(b => b.scrollHeight - b.clientHeight));
  const r = {n, o: [], w: 0};
  const gate = [...s.querySelectorAll('button')].filter(b => /прочитав/.test(b.textContent)); const g0 = m(); r.o.push(gate.length && g0 < 25 ? 0 : g0); gate.forEach(b => b.click());
  await new Promise(z => setTimeout(z, 60)); r.o.push(m());
  // Відкрити все: плитки, картки; відповісти на питання (спершу неправильно)
  s.querySelectorAll('.choice-q').forEach(q => { const ok = +q.dataset.correct; const b = [...q.querySelectorAll('.choice-btn')]; b.forEach((x, k) => { if (k !== ok) x.click(); }); });
  r.o.push(m());
  s.querySelectorAll('.choice-q').forEach(q => { const b = q.querySelectorAll('.choice-btn')[+q.dataset.correct]; if (b) b.click(); });
  for (let i = 0; i < 12; i++) { const b = s.querySelector('.quiz-opts .opt-btn:not([disabled])'); if (!b) break; b.click(); r.o.push(m());
    const nx = s.querySelector('.quiz-fb .btn') ; if (nx) nx.click(); else { [...s.querySelectorAll('.quiz-opts .opt-btn:not([disabled])')].some(x => { x.click(); const y = s.querySelector('.quiz-fb .btn'); if (y) { y.click(); return true; } }); } r.o.push(m()); }
  r.w = Math.max(0, ...[...s.querySelectorAll('.slide-body *')].filter(e => e.offsetParent && !e.closest('.scr-prog,.pp-app,svg,.scr-pal')).map(e => Math.round(e.getBoundingClientRect().right - s.getBoundingClientRect().right)));
  r.sol = [];
  for (const b of s.querySelectorAll('.scr-sol,.so')) { const w = b.closest('.scr,.cells'); b.click(); const go = w.querySelector('.scr-go,.go'); go.click();
    for (let i = 0; i < 150; i++) { await new Promise(z => setTimeout(z, 100)); const f = w.querySelector('.scr-fb'); if (/Завжди/.test(f.textContent) && i > 25) { w.querySelector('.scr-stop').click(); } if (/ok|bad/.test(f.className)) break; }
    const f = w.querySelector('.scr-fb'); r.sol.push((/ok/.test(f.className) ? 'OK ' : 'ПОМИЛКА ') + f.textContent); r.o.push(m()); }
  r.z = r_z; return r; }"""


def one(job):
    a, shots = job
    lines, bad = [], 0
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=REPO))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}/'
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True)
        for teacher in (True, False):
            ctx = b.new_context(viewport={'width': 1366, 'height': 768})
            pg = ctx.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append('JS: ' + str(e)[:200]))
            pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and not re.search('WebSocket|ERR_|404', m.text) else None)
            pg.goto(base + a.strip('/') + '/index.html?preview=1' + ('&role=teacher' if teacher else ''))
            n, sol = '?', []
            try:
                pg.wait_for_function("typeof totalSlides !== 'undefined'", timeout=8000)
                n = pg.evaluate(PREP)
                pg.evaluate("document.fonts.ready.then(() => 1)")
                res = []
                for k in range(1, n + 1):
                    if shots and teacher:
                        pg.evaluate("n => { renderSlide(n, true, 999); renderSlide(n, true, 999); document.querySelectorAll('.slide.active button').forEach(b => { if (/прочитав/.test(b.textContent)) b.click(); }); }", k)
                        pg.wait_for_timeout(80)
                        pg.screenshot(path=os.path.join(shots, a.replace('/', '_') + f'_{k:02}.jpg'), type='jpeg', quality=60)
                    res.append(pg.evaluate(STEP, k))
                out = [f"слайд {r['n']}: " + (r.get('err') or f"+{max(r['o'])}px {r['o']}") for r in res if r.get('err') or max(r['o']) > 2]
                out += [f"слайд {r['n']}: праворуч +{r['w']}px" for r in res if r.get('w', 0) > 2]
                lines.append('   зменшено: ' + ', '.join(f"{r['n']}→{r['z']}" for r in res if r.get('z')))
                sol = [f"слайд {r['n']}: {x}" for r in res for x in r.get('sol', [])]
                out += [x for x in sol if 'ПОМИЛКА' in x]
            except Exception as e:
                out = [str(e)[:300]]
            out += sorted(set(errs))
            bad += len(out)
            lines.append(' '.join([('!! ' if out else 'ok ') + a, 'учитель' if teacher else 'учень', f'{n} сл.', f'розв’язків {len(sol)}', *['\n     ' + x for x in out]]))
            ctx.close()
        b.close()
    srv.shutdown()
    return bad, lines


def main():
    args = sys.argv[1:]
    shots = None
    if '--shots' in args:
        i = args.index('--shots')
        shots = args[i + 1]
        del args[i:i + 2]
        os.makedirs(shots, exist_ok=True)
    total = 0
    with ProcessPoolExecutor(min(10, len(args))) as ex:
        for bad, lines in ex.map(one, [(a, shots) for a in args]):
            total += bad
            print(*lines, sep='\n', flush=True)
    print('ЗАУВАЖЕНЬ:', total)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main()
