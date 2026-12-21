    /* =====================================================================
       ТРЕНАЖЕР ДРУКУ — ЕКРАНИ УЧНЯ
       ---------------------------------------------------------------------
       Адреса: typing/g<N>/  (N — група 2..5)
         ?embed=1      — відкрито з уроку (стиль уроку); інакше «Пригоди на карті»
         ?ch=<канал>   — канал зв’язку (з уроку — тема уроку); ?run=<проведення>
         ?role=teacher — екран учителя (teacher.js); ?solo=1 — без учителя (перевірка)
       ===================================================================== */
    const TP = new URLSearchParams(location.search);
    const G = window.TT_GROUP || 3;
    const IS_T = TP.get('role') === 'teacher';
    const EMBED = TP.get('embed') === '1';
    const SOLO = TP.get('solo') === '1' || TP.get('preview') === '1';   // перегляд із каталогу — без учителя
    const CH = (TP.get('ch') || ('page:' + location.pathname.replace(/index\.html$/i, ''))) + ':g' + G;
    const GI = TT.GROUPS[G];
    document.body.classList.add(EMBED ? 'theme-lesson' : 'theme-map');
    const $ = (s, r) => (r || document).querySelector(s);
    const now = () => performance.now();
    const fmtTime = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? s + ' с' : Math.floor(s / 60) + ' хв ' + (s % 60) + ' с'; };
    const starStr = (n, max) => '★'.repeat(n) + `<span class="off">${'★'.repeat(Math.max(0, (max || 3) - n))}</span>`;
    function toast(t, ms) {
      const d = document.createElement('div');
      d.className = 'toast'; d.innerHTML = t;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), ms || 2600);
    }
    const devId = (() => {
      let v = ''; try { v = localStorage.getItem('student_dev_id') || ''; } catch (e) {}
      if (!v) { v = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); try { localStorage.setItem('student_dev_id', v); } catch (e) {} }
      return v;
    })();

    var Student = (() => {
      const app = $('#app');
      let ctl = SOLO ? { status: 'run', run: 'solo', sound: false, task: { k: 'free', ts: 0 }, per: {}, ts: 1 } : null;
      let sess = null, screen = '', keyHandler = null, cleanup = [], pendingTask = null, lastTaskTs = 0;
      let doing = 'wait', exTitle = '', lastKey = Date.now(), live = { cpm: 0, acc: 0 }, race = null, raceWant = false;
      const store = TT.TypingStore;

      /* ---------- Загальне ---------- */
      function clearScreen() {
        cleanup.forEach(f => { try { f(); } catch (e) {} });
        cleanup = []; keyHandler = null;
        app.innerHTML = '';
      }
      function top(title, extra) {
        const name = StudentID.get();
        return `<header class="tt-top"><div class="tt-title">${title}</div>${extra || ''}
          ${sess ? `<span class="tt-chip" title="Зірочки за урок">⭐ ${totalStars()}</span>` : ''}
          ${TTSound.teacher ? `<button class="btn btn-mid btn-soft" id="sndBtn">${TTSound.local ? '🔊' : '🔇'}</button>` : ''}
          ${name ? `<span class="tt-chip">👤 ${ttEsc(name)}</span>` : ''}</header>`;
      }
      function bindTop() {
        const b = $('#sndBtn');
        if (b) b.onclick = () => { TTSound.local = !TTSound.local; b.textContent = TTSound.local ? '🔊' : '🔇'; b.blur(); };
      }
      function totalStars() {
        if (!sess) return 0;
        return Object.keys(sess.best).reduce((s, k) => s + (sess.best[k].stars || 0), 0);
      }
      const save = () => sess && store.saveSession(CH, sess);

      // Клавіші: одна точка входу (capture), щоб пропуск і стрілки не гортали сторінку
      window.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
        if (!keyHandler) return;
        if (/^(Arrow|Page|Home|End|Tab)/.test(e.code) || e.code === 'Space' || e.code === 'Backspace' || e.code === 'Quote' || e.code === 'Slash' || e.code === 'Backquote' || TT.UK[e.code]) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (e.repeat) return;
        keyHandler(e);
      }, true);
      document.addEventListener('mousedown', () => { try { window.focus(); } catch (e) {} });

      // Caps Lock: друку не заважає, але дитині показуємо, що він увімкнений і як його вимкнути
      const capsWarn = document.createElement('div');
      capsWarn.id = 'capsWarn';
      capsWarn.innerHTML = '🔠 Увімкнено <b>Caps Lock</b> — натисни його один раз, щоб вимкнути.<small>Великі літери пишемо з Shift.</small>';
      document.body.appendChild(capsWarn);
      const capsCheck = (e) => {
        if (!e.getModifierState) return;
        let on = e.getModifierState('CapsLock');
        document.body.classList.toggle('caps-on', !!on);
      };
      window.addEventListener('keydown', capsCheck, true);
      window.addEventListener('keyup', capsCheck, true);
      document.addEventListener('mousemove', capsCheck, { passive: true });

      // Планшет / телефон: друкуємо на клавіатурі самого пристрою. Невидиме поле викликає її, а кожен введений
      // символ перетворюється на «натискання» тієї клавіші, де він стоїть у ЙЦУКЕН (латиниця — за QWERTY).
      const TOUCH = TP.get('touch') === '1' || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
      const touchIn = (() => {
        if (!TOUCH) return null;
        document.body.classList.add('touch-dev');
        const inp = document.createElement('input');
        inp.id = 'ttTouch'; inp.type = 'text'; inp.lang = 'uk'; inp.setAttribute('data-lang', 'any');
        ['autocomplete', 'autocorrect', 'autocapitalize'].forEach(a => inp.setAttribute(a, 'off'));
        inp.spellcheck = false;
        inp.setAttribute('aria-label', 'Поле для друку');
        const btn = document.createElement('button');
        btn.className = 'btn btn-big btn-ok'; btn.id = 'ttTouchBtn'; btn.type = 'button';
        btn.textContent = '⌨️ Показати клавіатуру';
        document.body.appendChild(inp); document.body.appendChild(btn);
        let prev = '', composing = false;
        const LAT = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,./`';
        const LATC = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'Backquote'];
        const fake = (code, shift) => ({ code, shiftKey: !!shift, repeat: false, key: '', getModifierState: () => false, preventDefault() {}, stopPropagation() {} });
        const feed = (ch) => {
          if (!keyHandler) return;
          if (ch === '\n') return keyHandler(fake('Enter'));
          let k = TT.keyFor(TT.normCh ? TT.normCh(ch) : ch);
          if (!k && /[a-z]/i.test(ch)) { const i = LAT.indexOf(ch.toLowerCase()); if (i >= 0) k = { code: LATC[i], shift: ch !== ch.toLowerCase() }; }
          if (k) keyHandler(fake(k.code, k.shift));
        };
        const sync = () => {
          const v = inp.value;
          if (v.startsWith(prev)) [...v.slice(prev.length)].forEach(feed);
          prev = v;
          if (!composing && v.length > 40) { inp.value = ''; prev = ''; }
        };
        inp.addEventListener('compositionstart', () => { composing = true; });
        inp.addEventListener('compositionend', () => { composing = false; sync(); });
        inp.addEventListener('input', sync);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); feed('\n'); } });
        const show = () => { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } };
        const paint = () => { btn.style.display = keyHandler && document.activeElement !== inp ? '' : 'none'; };
        btn.addEventListener('click', show);
        document.addEventListener('touchend', (e) => { if (keyHandler && !e.target.closest('button, a, select, input:not(#ttTouch), .node')) show(); }, true);
        inp.addEventListener('focus', paint); inp.addEventListener('blur', paint);
        setInterval(paint, 500);
        return { show, inp };
      })();

      /* ---------- Поле друку (спільне для вправ, розминки, ігор) ---------- */
      // lines — рядки; o: {kb, onDone(sum, st), onLine(i, res), timeLimit, onTick(st), endless}
      function TypingBox(host, lines, o) {
        o = o || {};
        const text = lines.join(' ');
        const st = TT.newStats(text);
        const starts = []; let acc = 0;
        lines.forEach(l => { starts.push(acc); acc += [...l].length + 1; });
        const box = document.createElement('div');
        box.className = 'tt-text';
        const hint = document.createElement('div');
        hint.className = 'tt-hint';
        host.appendChild(box); host.appendChild(hint);
        // Розмір шрифту: найдовший рядок має вміститися (моноширинний шрифт ≈ 0,62 em на знак)
        const maxLen = Math.max(8, ...lines.map(l => [...l].length + 1));
        const fit = () => {
          const w = box.clientWidth - 44;
          if (w <= 0) return;
          const cap = { 2: 44, 3: 40, 4: 36, 5: 32 }[G] || 36;
          box.style.setProperty('--txt-size', Math.max(18, Math.min(cap, Math.floor(w / (maxLen * 0.64)))) + 'px');
        };
        const ro = new ResizeObserver(fit); ro.observe(box); cleanup.push(() => ro.disconnect());
        fit();
        let kb = null;
        if (o.kb !== false) {
          // Екранна клавіатура (планшет): Shift робить наступну літеру великою
          kb = TTKb.create(host); window.__ttkb = kb;
          const pref = G >= 4 ? JSON.parse(localStorage.getItem('typ_kbpref') || '{"kb":true,"hands":true}') : { kb: true, hands: true };
          kb.show('kb', pref.kb); kb.show('hands', pref.hands);
        }
        let shiftTap = false, done = false, paused = false, line = 0, lineErr = 0, lineT = 0, wrong = false;
        const chars = [...text];
        function lineOf(pos) { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= pos) i++; return i; }
        function render() {
          const cur = lineOf(Math.min(st.pos, chars.length - 1));
          const from = Math.max(0, Math.min(cur - 1, lines.length - 3));
          let html = '';
          for (let i = from; i < Math.min(lines.length, from + 3); i++) {
            const L = [...lines[i]], s0 = starts[i];
            if (i !== cur) { html += `<div class="tt-line ${i < cur ? 'past' : ''}">${ttEsc(lines[i])}</div>`; continue; }
            let h = '';
            L.forEach((c, j) => {
              const p = s0 + j;
              const cls = p < st.pos ? (st.errs.includes(p) ? 'fix' : 'ok') : p === st.pos ? 'now' + (wrong ? ' err' : '') : '';
              h += `<span class="${cls}${c === ' ' ? ' sp' : ''}">${c === ' ' ? '␣' : ttEsc(c)}</span>`;
            });
            if (i < lines.length - 1) h += `<span class="${st.pos === s0 + L.length ? 'now' + (wrong ? ' err' : '') : 'sp'}">␣</span>`;
            html += `<div class="tt-line cur">${h}</div>`;
          }
          box.innerHTML = html;
          const need = chars[st.pos];
          const k = kb ? kb.target(done ? null : need) : TT.keyFor(need || ' ');
          if (done) hint.innerHTML = '';
          else if (need === ' ') hint.innerHTML = 'Натисни <b>пропуск</b> великим пальцем';
          else if (k) hint.innerHTML = `Клавіша <b>«${ttEsc(need)}»</b> — ${TT.FINGER_NAMES[k.finger]}${k.shiftCode ? ` + <b>Shift</b> ${k.shiftCode === 'ShiftLeft' ? 'ліворуч' : 'праворуч'}` : ''}`;
        }
        function typed(ch, code) {
          if (done || paused || !ch) return;
          shiftTap = false;
          lastKey = Date.now();
          const t = now();
          if (!st.start) lineT = t;
          const r = TT.press(st, ch, t);
          if (kb && code) kb.flash(code, !r.ok);
          if (!r.ok) { wrong = true; lineErr++; TTSound.err(); render(); if (o.onError) o.onError(ch); return; }
          wrong = false;
          TTSound.key();
          if (o.onChar) o.onChar(st);
          const nl = lineOf(Math.min(st.pos, chars.length - 1));
          if ((nl !== line || r.done) && o.onLine) {
            const len = (starts[line + 1] || chars.length) - starts[line];
            const ms = Math.max(1, t - lineT);
            o.onLine(line, { cpm: Math.round(len / (ms / 60000)), acc: Math.round(Math.max(0, len - lineErr) / len * 100) });
            line = nl; lineErr = 0; lineT = t;
          }
          if (r.done) { done = true; render(); if (o.onDone) o.onDone(TT.summary(st), st); return; }
          render();
        }
        const api = {
          st, kb,
          key(e) {
            if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'CapsLock') return;
            const ch = TT.charFor(e.code, e.shiftKey, false);   // Caps Lock не впливає (вимога вчительки)
            if (ch) typed(ch, e.code);
          },
          pause(p) {
            if (p === paused) return;
            paused = p;
            if (p) st.pauseStart = now(); else if (st.pauseStart) { if (st.start) st.paused += now() - st.pauseStart; st.pauseStart = 0; }
          },
          finish() { if (!done) { done = true; st.end = st.lastT || now(); } return TT.summary(st); },
          get done() { return done; }
        };
        render();
        return api;
      }
      // Клавіатура на екрані: Shift на дотик (для планшета)
      // (натискання Shift на екранній клавіатурі робить наступну літеру великою)

      function kbToggles(box) {
        if (G < 4 || !box || !box.kb) return '';
        return `<div class="tt-toggles"><button class="btn btn-mid btn-soft" id="tgKb">⌨️ Клавіатура</button><button class="btn btn-mid btn-soft" id="tgHands">✋ Руки</button></div>`;
      }
      function bindToggles(box) {
        const sv = () => localStorage.setItem('typ_kbpref', JSON.stringify(box.kb.shown));
        const a = $('#tgKb'), b = $('#tgHands');
        if (a) a.onclick = () => { box.kb.show('kb', !box.kb.shown.kb); sv(); a.blur(); };
        if (b) b.onclick = () => { box.kb.show('hands', !box.kb.shown.hands); sv(); b.blur(); };
      }

      /* ---------- Екрани ---------- */
      function showName() {
        clearScreen(); doing = 'name';
        app.innerHTML = `${top('⌨️ Тренажер друку')}<main class="tt-main"><div class="card" id="nameBox"></div></main>`;
        StudentID.mount($('#nameBox'), { force: true, onDone: () => route(true) });
      }
      function showWait(text) {
        clearScreen(); doing = 'wait';
        app.innerHTML = `${top('⌨️ Тренажер друку • ' + GI.name)}<main class="tt-main">
          <div class="card"><div class="big-emoji">⌨️</div><h2>${text || 'Чекаємо, коли вчитель запустить тренажер'}</h2>
          <p>Поки що постав пальці на основний ряд: <b>Ф І В А</b> — ліва рука, <b>О Л Д Ж</b> — права. На клавішах <b>А</b> і <b>О</b> є виступи — знайди їх наосліп.</p></div>
          <div id="kbHost" style="width:100%;display:flex;justify-content:center"></div></main>`;
        bindTop();
        const kb = TTKb.create($('#kbHost'));
        kb.target(null);
      }
      function showPause() {
        let o = $('#pauseOv');
        if (o) return;
        o = document.createElement('div');
        o.id = 'pauseOv'; o.className = 'ov';
        o.innerHTML = `<div class="card"><div class="big-emoji">👀</div><h2>Подивись на вчителя</h2><p>Тренажер на паузі. Час вправи не рахується.</p></div>`;
        document.body.appendChild(o);
      }
      function hidePause() { const o = $('#pauseOv'); if (o) o.remove(); }

      /* ---------- Розминка ---------- */
      function showWarm() {
        clearScreen(); doing = 'warm'; exTitle = 'Розминка';
        app.innerHTML = `${top('🔥 Розминка для пальців', '<span class="tt-chip" id="tLeft">60 с</span>')}<main class="tt-main" id="m">
          <div class="card" id="intro"><div class="big-emoji">🔥</div><h2>Розімнемо пальці!</h2>
          <p>Друкуй рядки один за одним. Не поспішай — головне влучати в потрібні клавіші. Розминка триває до однієї хвилини.</p>
          <button class="btn btn-big btn-ok pulse" id="go">▶ Почати розминку</button><p style="font-size:1rem">або натисни пропуск</p></div></main>`;
        bindTop();
        const begin = () => {
          $('#intro').remove();
          const lines = TT.makeLines(G, 1, 'warm', Date.now() % 100000);
          const res = [];
          let finished = false;
          const end = () => {
            if (finished) return; finished = true;
            clearInterval(tm);
            const sum = box.finish();
            const lv = TT.placement(G, res);
            sess.warm = { cpm: sum.cpm, acc: sum.acc, ms: sum.ms, at: Date.now(), lines: res.length };
            const forced = forcedLevel();
            sess.level = forced || Math.max(sess.level || 0, lv);
            sess.unlocked = Math.max(sess.unlocked || 0, sess.level);
            store.saveAttempt(CH, sess, attemptOf('warm', 0, sum, box.st, 0));
            warmDone(sum, lv);
          };
          const box = TypingBox($('#m'), lines, {
            onLine: (i, r) => res.push({ level: i + 1, cpm: r.cpm, acc: r.acc }),
            onDone: () => end()
          });
          keyHandler = (e) => box.key(e);
          pauseTarget = box;
          let t0 = 0;
          const tm = setInterval(() => {
            if (!box.st.start) return;
            if (!t0) t0 = now();
            const left = 60 - Math.floor((now() - box.st.start - box.st.paused) / 1000);
            $('#tLeft').textContent = Math.max(0, left) + ' с';
            if (left <= 0) end();
          }, 250);
          cleanup.push(() => clearInterval(tm));
        };
        $('#go').onclick = begin;
        keyHandler = (e) => { if (e.code === 'Space' || e.code === 'Enter') begin(); };
      }
      function warmDone(sum, lv) {
        clearScreen(); doing = 'map';
        const forced = forcedLevel();
        app.innerHTML = `${top('🔥 Розминку завершено')}<main class="tt-main"><div class="card">
          <div class="big-emoji">💪</div><h2>Пальці готові!</h2>
          <div class="sum-grid" style="grid-template-columns:repeat(2,1fr)">
            <div class="sum-box"><b>${sum.cpm}</b><span>знаків за хвилину</span></div>
            <div class="sum-box"><b>${sum.acc}%</b><span>точність</span></div></div>
          <p>${forced ? `Учитель обрав для тебе <b>рівень ${forced}</b>.` : `Починаємо з <b>рівня ${sess.level}</b>: ${ttEsc(TT.levelInfo(G, sess.level).title)}.`}
          Цей результат — твоя точка відліку: далі порівнюємо тебе лише з тобою!</p>
          <button class="btn btn-big btn-ok pulse" id="go">🗺 До карти рівнів</button></div></main>`;
        bindTop();
        $('#go').onclick = () => route(true);
        keyHandler = (e) => { if (e.code === 'Space' || e.code === 'Enter') route(true); };
      }

      /* ---------- Рівні й вправи ---------- */
      function myTask() {
        if (!ctl) return { k: 'free' };
        const p = ctl.per && ctl.per[devId];
        return p && p.k ? p : (ctl.task || { k: 'free' });
      }
      function forcedLevel() {
        const t = myTask();
        return t && t.lv ? Math.min(10, Math.max(1, +t.lv)) : 0;
      }
      const exKey = (lv, i) => lv + ':' + i;
      function levelDone(lv) { return TT.exercisesOf(G, lv).every((e, i) => sess.done[exKey(lv, i)]); }
      function nextEx(lv) {
        const ex = TT.exercisesOf(G, lv);
        const i = ex.findIndex((e, j) => !sess.done[exKey(lv, j)]);
        return i < 0 ? 0 : i;
      }
      function attemptOf(kind, lv, sum, st, stars) {
        return { id: 'a' + Date.now().toString(36), schema: 1, runId: sess.runId, studentId: devId, group: G, level: lv, kind, lang: 'uk',
          startedAt: Date.now() - sum.ms, durationMs: sum.ms, chars: sum.chars, errors: sum.errors, cpm: sum.cpm, accuracy: sum.acc, keys: sum.keys, stars };
      }

      function showMap(sel) {
        clearScreen(); doing = 'map'; exTitle = '';
        const t = myTask();
        if (t.k === 'ex' && t.lv) sel = forcedLevel();
        const cur = sess.level || 1;
        sel = sel || cur;
        const levels = GI.levels;
        const nodeHtml = (i) => {
          const n = i + 1, open = n <= sess.unlocked, done = levelDone(n);
          const st = TT.exercisesOf(G, n).reduce((s, e, j) => s + ((sess.best[exKey(n, j)] || {}).stars || 0), 0);
          return `<div class="node ${open ? 'open' : ''} ${done ? 'done' : ''} ${n === sel ? 'cur' : ''}" data-lv="${n}" title="${ttEsc(levels[i].t)}">
            ${n === cur ? `<span class="hero">${EMBED ? '🦊' : '🧙'}</span>` : ''}${open ? n : '🔒'}<small>${st ? '★' + st : ''}</small></div>`;
        };
        let mapHtml;
        if (EMBED) {
          mapHtml = `<div class="strip">${levels.map((L, i) => nodeHtml(i) + (i < levels.length - 1 ? `<div class="link ${levelDone(i + 1) ? 'done' : ''}"></div>` : '')).join('')}</div>`;
        } else {
          // «Пригоди на карті»: стежка від лісу через гори до замку
          const P = [[7, 78], [17, 58], [27, 76], [37, 52], [47, 70], [56, 42], [65, 62], [74, 36], [84, 54], [93, 28]];
          const d = P.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
          const deco = [['🌲', 3, 40], ['🌳', 12, 85], ['🌲', 22, 40], ['🍄', 31, 88], ['🌲', 40, 82], ['⛰️', 52, 18], ['🏔️', 62, 20], ['⛰️', 70, 74], ['🌊', 80, 80],
            ['🏰', 93, 10], ['☁️', 30, 8], ['☁️', 75, 6], ['🦌', 9, 60], ['🐻', 45, 30]];
          mapHtml = `<div class="advmap"><svg class="path" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="${d}" fill="none" stroke="#92400e" stroke-width="1.2" stroke-dasharray="2 1.6" vector-effect="non-scaling-stroke" style="stroke-width:5px"/></svg>
            ${deco.map(([e, x, y]) => `<span class="deco" style="left:${x}%;top:${y}%">${e}</span>`).join('')}
            ${levels.map((L, i) => nodeHtml(i).replace('class="node', `style="left:${P[i][0]}%;top:${P[i][1]}%" class="node`)).join('')}</div>`;
        }
        const ex = TT.exercisesOf(G, sel), nx = nextEx(sel);
        const hk = TT.hardKeys(sess.attempts.filter(a => a.kind !== 'warm'));
        const locked = t.k === 'ex';
        app.innerHTML = `${top((EMBED ? '⌨️ Тренажер друку' : '🗺 Пригоди на карті') + ` <small>${GI.name}</small>`)}
          <main class="tt-main"><div class="map-wrap">${mapHtml}
          <div class="lv-panel"><div class="card" style="max-width:none">
            <h2 style="font-size:1.4rem">Рівень ${sel}: ${ttEsc(levels[sel - 1].t)}</h2>
            <div class="ex-list">${ex.map((e, i) => { const b = sess.best[exKey(sel, i)]; return `<div class="ex-item ${sess.done[exKey(sel, i)] ? 'done' : ''} ${i === nx ? 'next' : ''}">${ttEsc(e.title)}<br><span class="stars">${starStr(b ? b.stars : 0)}</span></div>`; }).join('')}</div>
            <div class="row">
              <button class="btn btn-big btn-ok pulse" id="train">🎯 Потренуватися</button>
              ${locked ? '' : `<button class="btn btn-big btn-warn" id="race">🏁 Позмагатися</button>`}
            </div>
            ${locked ? '<p>Учитель дав завдання: виконай вправи цього рівня.</p>' : `<div class="row">
              <button class="btn btn-mid btn-soft" id="fall">🎈 Гра «Падаючі літери»</button>
              <button class="btn btn-mid btn-soft" id="hard" ${hk.length ? '' : 'disabled title="З’явиться, коли будуть помилки"'}>🧩 Мої важкі клавіші${hk.length ? ': ' + hk.slice(0, 3).join(' ').toUpperCase() : ''}</button>
              <button class="btn btn-mid btn-soft" id="ach">🏅 Мої досягнення</button></div>`}
          </div></div></div></main>`;
        bindTop();
        app.querySelectorAll('.node.open').forEach(n => n.onclick = () => { if (!locked) showMap(+n.dataset.lv); });
        $('#train').onclick = () => startEx(sel, nx);
        if (!locked) {
          $('#race').onclick = chooseRace;
          $('#fall').onclick = () => showFall();
          $('#hard').onclick = () => startEx(sel, -1);
          $('#ach').onclick = () => showEnd(true);
        }
        keyHandler = (e) => { if (e.code === 'Space' || e.code === 'Enter') startEx(sel, nx); };
        applyPending();
      }

      // i = -1 — «Мої важкі клавіші»
      function startEx(lv, i) {
        clearScreen(); doing = 'ex';
        const hard = i < 0;
        const ex = TT.exercisesOf(G, lv);
        const e = hard ? { kind: 'hard', title: 'Мої важкі клавіші' } : ex[i];
        exTitle = e.title;
        const hk = TT.hardKeys(sess.attempts.filter(a => a.kind !== 'warm'));
        const lines = TT.makeLines(G, lv, e.kind, (Date.now() % 1000000) + i, hk);
        app.innerHTML = `${top(`Рівень ${lv} • ${ttEsc(e.title)}`, `<span class="tt-chip" id="lv1">⚡ 0 зн/хв</span><span class="tt-chip" id="lv2">🎯 100%</span>
          <button class="btn btn-mid btn-soft" id="toMap">🗺 Карта</button>`)}<main class="tt-main" id="m"></main>`;
        bindTop();
        const box = TypingBox($('#m'), lines, {
          onDone: (sum, st) => setTimeout(() => finishEx(lv, i, e, sum, st), 350)
        });
        const tg = kbToggles(box);
        if (tg) { $('.tt-top').insertAdjacentHTML('beforeend', tg); bindToggles(box); }
        keyHandler = (ev) => box.key(ev);
        pauseTarget = box;
        $('#toMap').onclick = () => showMap(lv);
        const tm = setInterval(() => {
          live = { cpm: TT.cpm(box.st, box.st.end ? 0 : now()), acc: TT.accuracy(box.st) };
          $('#lv1').textContent = `⚡ ${live.cpm} зн/хв`; $('#lv2').textContent = `🎯 ${live.acc}%`;
        }, 1000);
        cleanup.push(() => clearInterval(tm));
      }

      function praiseFor(sum, base) {
        const first = sess.warm;
        if (first && sum.cpm >= first.cpm + 1) return `Ти друкуєш на <b>${sum.cpm - first.cpm}</b> зн/хв швидше, ніж на початку уроку! 🚀`;
        if (first && sum.acc >= first.acc) return `Точність не нижча, ніж на розминці — молодець! 🎯`;
        if (sum.errors === 0) return 'Жодної помилки! 🎯';
        return 'Вправу виконано! Кожна спроба тренує пальці. 💪';
      }
      function award(id) {
        if (sess.badges.includes(id)) return null;
        sess.badges.push(id);
        return TT.BADGES[id];
      }
      // Слова поспіль без помилок (для значка «10 слів»)
      function wordStreak(st) {
        let s = sess.streak || 0, bad = false;
        const ch = [...st.text];
        ch.forEach((c, p) => {
          if (st.errs.includes(p)) bad = true;
          if (c === ' ' || p === ch.length - 1) { s = bad ? 0 : s + 1; bad = false; }
        });
        return s;
      }

      function finishEx(lv, i, e, sum, st) {
        const hard = i < 0;
        const prev = sess.attempts.filter(a => a.kind === e.kind && a.kind !== 'warm').slice(-1)[0];
        const base = prev ? { cpm: prev.cpm, acc: prev.accuracy } : sess.warm;
        const stars = TT.stars(sum, base);
        store.saveAttempt(CH, sess, attemptOf(e.kind, lv, sum, st, stars));
        const news = [];
        if (sum.errors === 0 && sum.chars >= 10) news.push(award('clean'));
        sess.streak = wordStreak(st);
        if (sess.streak >= 10) news.push(award('ten'));
        if (sess.warm && sum.cpm >= sess.warm.cpm + 5) news.push(award('faster'));
        if (hard && sum.acc >= 90) news.push(award('tamed'));
        let levelUp = false;
        if (!hard) {
          const k = exKey(lv, i);
          sess.done[k] = true;
          if (!sess.best[k] || stars > sess.best[k].stars || (stars === sess.best[k].stars && sum.cpm > sess.best[k].cpm)) sess.best[k] = { stars, cpm: sum.cpm, acc: sum.acc };
          if (levelDone(lv)) {
            news.push(award('level'));
            if (lv < GI.levels.length && sess.unlocked <= lv) { sess.unlocked = lv + 1; levelUp = true; }
            if (lv === sess.level && lv < GI.levels.length && !forcedLevel()) sess.level = lv + 1;
          }
        }
        sess.bestCpm = Math.max(sess.bestCpm || 0, sum.cpm);
        save();
        TTSound.ok();
        if (stars === 3 || levelUp) TTFx.burst(levelUp ? 5 : 2);
        clearScreen(); doing = 'sum';
        const ex = TT.exercisesOf(G, lv);
        const nextI = hard ? -2 : (i + 1 < ex.length ? i + 1 : -2);
        const nb = news.filter(Boolean);
        const extra = sum.acc < 80 && !hard && TT.hardKeys(sess.attempts.filter(a => a.kind !== 'warm')).length;
        app.innerHTML = `${top('🎉 Вправу виконано')}<main class="tt-main"><div class="card">
          <div class="big-stars stars">${starStr(stars)}</div>
          <p class="praise">${praiseFor(sum, base)}</p>
          ${G === 2 ? `<div class="sum-grid" style="grid-template-columns:repeat(2,1fr)">
            <div class="sum-box"><b>${sum.errors === 0 ? '🎯' : sum.acc >= 90 ? '👍' : '💪'}</b><span>${sum.errors === 0 ? 'жодної помилки' : 'помилок: ' + sum.errors}</span></div>
            <div class="sum-box"><b>⏱ ${fmtTime(sum.ms)}</b><span>час</span></div></div>` : `<div class="sum-grid">
            <div class="sum-box"><b>${sum.cpm}</b><span>зн/хв</span></div>
            <div class="sum-box"><b>${sum.acc}%</b><span>точність</span></div>
            <div class="sum-box"><b>${fmtTime(sum.ms)}</b><span>час</span></div>
            <div class="sum-box"><b>${sum.top.length ? sum.top.map(c => c === "'" ? 'ʼ' : c.toUpperCase()).join(' ') : '—'}</b><span>${sum.top.length ? 'потренуй ці клавіші' : 'важких клавіш немає'}</span></div></div>`}
          ${levelUp ? `<div class="badge-new">🗝️ Відкрито рівень ${lv + 1}!</div>` : ''}
          ${nb.length ? `<div class="badges">${nb.map(b => `<span class="badge-new">${b.e} Новий значок: ${b.t}</span>`).join('')}</div>` : ''}
          ${extra ? '<p>Порада: спробуй вправу «🧩 Мої важкі клавіші» — вона допоможе з помилками.</p>' : ''}
          <div class="row">
            <button class="btn btn-big btn-ok pulse" id="next">➡ Далі</button>
            <button class="btn btn-soft" id="again">🔁 Ще раз</button>
            <button class="btn btn-soft" id="map">🗺 Карта</button></div></div></main>`;
        bindTop();
        const goNext = () => {
          if (applyPending(true)) return;
          if (nextI >= 0) startEx(lv, nextI);
          else if (levelUp && !forcedLevel()) showMap(lv + 1);
          else showMap(lv);
        };
        $('#next').onclick = goNext;
        $('#again').onclick = () => startEx(lv, i);
        $('#map').onclick = () => showMap(lv);
        setTimeout(() => { keyHandler = (ev) => { if (ev.code === 'Enter' || ev.code === 'Space') goNext(); }; }, 600);
      }

      /* ---------- Гра «Падаючі літери» ---------- */
      function showFall() {
        clearScreen(); doing = 'fall'; exTitle = 'Падаючі літери';
        const info = TT.levelInfo(G, Math.max(1, sess.level));
        const letters = [...new Set([...info.letters])].filter(c => c !== "'");
        const words = TT_CONTENT.words.map(TT.normText).filter(w => TT.fits(w, TT.charset(info.letters, false, '', false)));
        const useWords = (G >= 4 && words.length >= 6) ? 1 : (G === 3 && words.length >= 6) ? 0.4 : 0;
        const shortW = words.filter(w => w.length <= (G === 3 ? 4 : 7));
        const prevBest = Math.max(0, ...sess.attempts.filter(a => a.kind === 'fall').map(a => a.chars));
        app.innerHTML = `${top('🎈 Падаючі літери', `<span class="tt-chip" id="fc">Спіймано: 0</span><span class="tt-chip" id="ft">75 с</span>
          <button class="btn btn-mid btn-soft" id="toMap">🗺 Карта</button>`)}
          <main class="tt-main"><div class="fall" id="fa"><div class="card" id="intro" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:620px">
          <div class="big-emoji">🎈</div><h2>Злови літери!</h2><p>Друкуй ${useWords ? 'слова й літери' : 'літери'}, поки вони не впали. Те, що впаде, повернеться згори — повільніше.</p>
          <button class="btn btn-big btn-ok pulse" id="go">▶ Почати</button></div></div></main>`;
        bindTop();
        $('#toMap').onclick = () => showMap();
        const fa = $('#fa');
        let items = [], caught = 0, mul = 1, raf = 0, lastT = 0, spawnT = 0, left = 75000, running = false, target = null, typedN = 0;
        const base = { 2: 0.07, 3: 0.085, 4: 0.095, 5: 0.11 }[G];
        function spawn() {
          const isW = useWords && Math.random() < useWords && shortW.length;
          const txt = isW ? shortW[(Math.random() * shortW.length) | 0] : letters[(Math.random() * letters.length) | 0];
          const el = document.createElement('div');
          el.className = 'it';
          items.push({ txt, x: 8 + Math.random() * 84, y: -8, el, slow: 1 });
          el.textContent = txt.toUpperCase();
          fa.appendChild(el);
        }
        function paint(it) {
          it.el.style.left = it.x + '%'; it.el.style.top = it.y + '%';
          if (it === target) it.el.innerHTML = `<u>${ttEsc(it.txt.slice(0, typedN).toUpperCase())}</u>${ttEsc(it.txt.slice(typedN).toUpperCase())}`;
        }
        function frame(t) {
          if (!running) return;
          const dt = Math.min(60, t - (lastT || t)); lastT = t;
          if (!paused) {
            left -= dt;
            spawnT -= dt;
            if (spawnT <= 0 && items.length < 6) { spawn(); spawnT = (useWords ? 2600 : 1700) / mul; }
            items.forEach(it => {
              it.y += base * mul * it.slow * dt / 16;
              if (it.y > 92) { it.y = -8; it.slow = Math.max(0.5, it.slow * 0.8); mul = Math.max(0.5, mul * 0.92); if (it === target) { target = null; typedN = 0; it.el.textContent = it.txt.toUpperCase(); } }
              paint(it);
            });
            $('#ft').textContent = Math.max(0, Math.ceil(left / 1000)) + ' с';
            if (left <= 0) return end();
          }
          raf = requestAnimationFrame(frame);
        }
        let paused = false;
        pauseTarget = { pause: (p) => { paused = p; } };
        function hit(it) {
          caught++; TTSound.ok();
          mul = Math.min(2.2, mul * 1.04);
          it.el.classList.add('pop');
          setTimeout(() => it.el.remove(), 300);
          items = items.filter(x => x !== it);
          $('#fc').textContent = 'Спіймано: ' + caught;
          lastKey = Date.now();
        }
        function key(e) {
          if (!running || paused) return;
          const ch = TT.charFor(e.code, e.shiftKey, false).toLowerCase();
          if (!ch || ch === ' ') return;
          if (!target) {
            const cands = items.filter(it => it.txt[0] === ch).sort((a, b) => b.y - a.y);
            if (!cands.length) { TTSound.err(); return; }
            target = cands[0]; typedN = 0;
          }
          if (target.txt[typedN] === ch) {
            typedN++; TTSound.key();
            if (typedN >= target.txt.length) { hit(target); target = null; typedN = 0; } else paint(target);
          } else TTSound.err();
        }
        function end() {
          running = false; cancelAnimationFrame(raf);
          const sum = { cpm: 0, acc: 100, ms: 75000, errors: 0, chars: caught, keys: {}, top: [] };
          store.saveAttempt(CH, sess, attemptOf('fall', sess.level, sum, null, 0));
          TTFx.burst(2);
          clearScreen(); doing = 'sum';
          app.innerHTML = `${top('🎈 Гру завершено')}<main class="tt-main"><div class="card"><div class="big-emoji">🎈</div>
            <h2>Спіймано: ${caught}</h2>
            <p class="praise">${prevBest ? (caught > prevBest ? `Новий рекорд! Минулого разу — ${prevBest}. 🏆` : `Твій рекорд на цьому уроці — ${prevBest}. Спробуєш ще?`) : 'Чудовий початок! 🎉'}</p>
            <div class="row"><button class="btn btn-big btn-ok" id="again">🔁 Ще раз</button><button class="btn btn-big btn-soft" id="map">🗺 Карта</button></div></div></main>`;
          bindTop();
          $('#again').onclick = showFall; $('#map').onclick = () => showMap();
          applyPending();
        }
        const go = () => { if (running) return; $('#intro').remove(); running = true; raf = requestAnimationFrame(frame); keyHandler = key; };
        $('#go').onclick = go;
        keyHandler = (e) => { if (e.code === 'Space' || e.code === 'Enter') go(); };
        cleanup.push(() => { running = false; cancelAnimationFrame(raf); });
      }

      /* ---------- Перегони ---------- */
      function chooseRace() {
        const o = document.createElement('div');
        o.className = 'ov';
        o.innerHTML = `<div class="card"><div class="big-emoji">🏁</div><h2>З ким змагатися?</h2>
          <div class="row"><button class="btn btn-big btn-ok" id="cpu">🤖 З комп’ютером</button>
          <button class="btn btn-big btn-warn" id="cls">👫 З однокласниками</button></div>
          <button class="btn btn-soft" id="no">↩ Назад</button></div>`;
        document.body.appendChild(o);
        const close = () => o.remove();
        o.querySelector('#cpu').onclick = () => { close(); startCpuRace(); };
        o.querySelector('#cls').onclick = () => { close(); waitRace(); };
        o.querySelector('#no').onclick = close;
        cleanup.push(close);
      }
      function raceLines(lv) {
        const ex = TT.exercisesOf(G, lv);
        const k = ex[ex.length - 1].kind;
        const L = TT.makeLines(G, lv, k === 'text' ? 'sent' : k, Date.now() % 100000);
        return L.slice(0, 2);
      }
      function lane(name, car, me) {
        return `<div class="lane ${me ? 'me' : ''}"><span class="nm">${ttEsc(name)}</span><span class="car" style="left:0%">${car}</span></div>`;
      }
      const CARS = ['🚗', '🚙', '🏎️', '🚕'];
      function countdown(host, then) {
        let n = 3;
        const tick = () => {
          if (n === 0) { host.innerHTML = ''; then(); return; }
          host.innerHTML = `<div class="count">${n}</div>`; n--;
          const t = setTimeout(tick, 900); cleanup.push(() => clearTimeout(t));
        };
        tick();
      }
      // Змагання з комп’ютером: насправді «привид» самої дитини
      function startCpuRace() {
        clearScreen(); doing = 'cpu'; exTitle = 'Перегони з комп’ютером';
        const lv = Math.max(1, sess.level);
        const lines = raceLines(lv);
        const text = lines.join(' ');
        const n = [...text].length;
        const best = Math.max(sess.bestCpm || 0, sess.warm ? sess.warm.cpm : 0) || GI.min;
        const pace = TT.ghostPace(best, sess.cpu.f);
        let tt = 0; const ghost = [];
        for (let i = 0; i < n; i++) { tt += pace * (0.8 + Math.random() * 0.4); ghost.push(tt); }
        app.innerHTML = `${top('🏁 Перегони з комп’ютером', '<button class="btn btn-mid btn-soft" id="toMap">🗺 Карта</button>')}<main class="tt-main" id="m">
          <div class="track">${lane(StudentID.get() || 'Я', '🚗', true)}${lane('Комп’ютер', '🤖', false)}</div><div id="cd"></div></main>`;
        bindTop();
        $('#toMap').onclick = () => showMap();
        const cars = app.querySelectorAll('.car');
        countdown($('#cd'), () => {
          const t0 = now();
          let ghostDone = 0, raf = 0, paused0 = 0, pauseAt = 0;
          const box = TypingBox($('#m'), lines, {
            onChar: (st) => { cars[0].style.left = (st.pos / n * 88) + '%'; },
            onDone: (sum, st) => {
              cancelAnimationFrame(raf);
              const myMs = now() - t0 - paused0;
              const win = myMs <= ghost[n - 1];
              sess.cpu.h.push(win ? 'win' : 'lose');
              sess.cpu.f = TT.adjustFactor(sess.cpu.f, sess.cpu.h);
              store.saveAttempt(CH, sess, attemptOf('race', lv, sum, st, 0));
              sess.bestCpm = Math.max(sess.bestCpm || 0, sum.cpm);
              save();
              if (win) TTFx.burst(3);
              setTimeout(() => raceResult(win, sum), 500);
            }
          });
          pauseTarget = { pause: (p) => { box.pause(p); if (p) pauseAt = now(); else if (pauseAt) { paused0 += now() - pauseAt; pauseAt = 0; } } };
          keyHandler = (e) => box.key(e);
          const step = () => {
            if (!pauseAt) {
              const p = TT.posAt(ghost, now() - t0 - paused0);
              cars[1].style.left = (Math.min(p, n) / n * 88) + '%';
            }
            raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
          cleanup.push(() => cancelAnimationFrame(raf));
        });
      }
      function raceResult(win, sum) {
        clearScreen(); doing = 'sum';
        app.innerHTML = `${top('🏁 Фініш!')}<main class="tt-main"><div class="card"><div class="big-emoji">${win ? '🏆' : '🚗'}</div>
          <h2>${win ? 'Ти фінішував(-ла) першим(-ою)!' : 'Комп’ютер фінішував трішки раніше'}</h2>
          <p class="praise">${win ? 'Чудова їзда! 🎉' : praiseFor(sum)}</p>
          <div class="sum-grid" style="grid-template-columns:repeat(3,1fr)"><div class="sum-box"><b>${sum.cpm}</b><span>зн/хв</span></div>
          <div class="sum-box"><b>${sum.acc}%</b><span>точність</span></div><div class="sum-box"><b>${sum.errors}</b><span>помилок</span></div></div>
          <div class="row"><button class="btn btn-big btn-ok" id="again">🔁 Ще заїзд</button><button class="btn btn-big btn-soft" id="map">🗺 Карта</button></div></div></main>`;
        bindTop();
        $('#again').onclick = startCpuRace; $('#map').onclick = () => showMap();
        applyPending();
      }

      // Змагання з однокласниками: очікування пари
      function waitRace() {
        clearScreen(); doing = 'wait-race'; raceWant = true; exTitle = '';
        app.innerHTML = `${top('👫 Змагання з однокласниками', '<button class="btn btn-mid btn-soft" id="cancel">↩ Передумав(-ла)</button>')}
          <main class="tt-main" id="m"><div class="card" style="padding:14px"><h2 style="font-size:1.5rem">⏳ Чекаємо, поки вчитель складе пари</h2>
          <p>Поки чекаєш — розімни пальці на цих рядках (вони не рахуються).</p></div></main>`;
        bindTop();
        sendStatus();
        $('#cancel').onclick = () => { raceWant = false; sendStatus(); showMap(); };
        const practice = () => {
          const box = TypingBox($('#m'), TT.makeLines(G, Math.max(1, sess.level), 'mix', Date.now() % 9999), {
            onDone: () => setTimeout(() => { if (doing === 'wait-race') { $('#m').querySelectorAll('.tt-text,.tt-hint,.kbw').forEach(x => x.remove()); practice(); } }, 300)
          });
          keyHandler = (e) => box.key(e);
        };
        practice();
      }
      // Учитель склав пари: m = {id, members:[{dev,name,pace}], lines}
      function onRace(m) {
        if (!m || !Array.isArray(m.members) || !m.members.some(x => x && x.dev === devId)) return;
        if (!m.solo && !(Array.isArray(m.lines) && m.lines.length && m.lines.every(l => typeof l === 'string' && l.length < 200))) return;
        m.members = m.members.slice(0, 3).map(x => ({ dev: String(x.dev), name: String(x.name || '').slice(0, 40), pace: +x.pace || 0 }));
        if (race && race.id === m.id) return;
        if (m.solo) { raceWant = false; toast('Пари не знайшлося — змагаймося з комп’ютером! 🤖'); startCpuRace(); return; }
        raceWant = false;
        race = { id: m.id, members: m.members, lines: m.lines, fins: {}, firstFin: 0, closed: false, startAt: Date.now() };
        sendStatus();
        clearScreen(); doing = 'race'; exTitle = 'Змагання';
        const others = m.members.filter(x => x.dev !== devId);
        const text = m.lines.join(' '), n = [...text].length;
        app.innerHTML = `${top('🏁 Змагання: ' + m.members.map(x => ttEsc(x.name)).join(' • '))}<main class="tt-main" id="m">
          <div class="track">${m.members.map((x, i) => lane(x.dev === devId ? x.name + ' (я)' : x.name, CARS[i % CARS.length], x.dev === devId)).join('')}</div><div id="cd"></div></main>`;
        bindTop();
        const cars = {};
        app.querySelectorAll('.lane').forEach((l, i) => { cars[m.members[i].dev] = l.querySelector('.car'); });
        countdown($('#cd'), () => {
          const t0 = now();
          // Умовний рух суперників: темп їхньої розминки з коливаннями, не далі 95 % до справжнього фінішу
          const sim = others.map(x => ({ dev: x.dev, pace: 60000 / Math.max(8, x.pace || GI.min), pos: 0 }));
          let raf = 0, paused0 = 0, pauseAt = 0;
          const step = () => {
            if (!pauseAt) {
              const t = now() - t0 - paused0;
              sim.forEach(s => {
                if (race.fins[s.dev]) { cars[s.dev].style.left = '88%'; return; }
                const wob = 1 + 0.12 * Math.sin(t / 1700 + s.pace);
                s.pos = Math.min(n * 0.95, t / s.pace * wob);
                cars[s.dev].style.left = (s.pos / n * 88) + '%';
              });
            }
            raf = requestAnimationFrame(step);
          };
          raf = requestAnimationFrame(step);
          cleanup.push(() => cancelAnimationFrame(raf));
          const box = TypingBox($('#m'), m.lines, {
            onChar: (st) => { cars[devId].style.left = (st.pos / n * 88) + '%'; },
            onDone: (sum, st) => {
              const ms = Math.round(now() - t0 - paused0);
              const mine = { id: race.id, dev: devId, name: StudentID.get(), ms, errors: sum.errors, cpm: sum.cpm, acc: sum.acc, rec: st.rec, errs: st.errs };
              race.fins[devId] = mine;
              race.mySum = sum;
              if (!race.firstFin) race.firstFin = Date.now();
              store.saveAttempt(CH, sess, attemptOf('race', sess.level, sum, st, 0));
              const b = award('racer');
              save();
              TTNet.pub('fin/' + devId, mine);
              raceWaitScreen(b);
            }
          });
          pauseTarget = { pause: (p) => { box.pause(p); if (p) pauseAt = now(); else if (pauseAt) { paused0 += now() - pauseAt; pauseAt = 0; } } };
          keyHandler = (e) => box.key(e);
        });
        // поки заїзд не закрито — повторюємо свій фініш (повідомлення можуть губитися)
        const rep = setInterval(() => {
          if (!race || race.closed) return clearInterval(rep);
          if (race.fins[devId]) TTNet.pub('fin/' + devId, race.fins[devId]);
          checkRaceClose();
        }, 3000);
      }
      function onFin(m) {
        if (!race || !m || m.id !== race.id || race.closed) return;
        if (!race.members.some(x => x.dev === m.dev)) return;
        ['ms', 'errors', 'cpm', 'acc'].forEach(k => { m[k] = Math.max(0, Math.round(+m[k] || 0)); });
        if (!Array.isArray(m.rec)) m.rec = [];
        m.rec = m.rec.map(Number).filter(x => isFinite(x));
        if (!race.fins[m.dev]) {
          race.fins[m.dev] = m;
          if (!race.firstFin) race.firstFin = Date.now();
        }
        checkRaceClose();
      }
      function checkRaceClose(force) {
        if (!race || race.closed) return;
        const all = race.members.every(x => race.fins[x.dev]);
        const late = race.firstFin && Date.now() - race.firstFin > 90000;
        const tooLong = Date.now() - race.startAt > 240000;
        if (!all && !late && !tooLong && !force) {
          if (doing === 'race-wait') {
            const w = $('#waitList');
            if (w) w.innerHTML = race.members.map(x => `${race.fins[x.dev] ? '✅' : '⌨️'} ${ttEsc(x.name)}`).join(' &nbsp; ');
          }
          return;
        }
        if (!race.fins[devId]) { // учитель завершив заїзд, а я ще друкую
          race.closed = true;
          showReplay(race);
          return;
        }
        race.closed = true;
        showReplay(race);
      }
      function raceWaitScreen(newBadge) {
        clearScreen(); doing = 'race-wait';
        app.innerHTML = `${top('🏁 Фініш!')}<main class="tt-main"><div class="card"><div class="big-emoji">⏳</div><h2>Чекаємо на друзів</h2>
          <p id="waitList"></p>${newBadge ? `<span class="badge-new">${newBadge.e} Новий значок: ${newBadge.t}</span>` : ''}
          <p>Коли всі доїдуть, ти побачиш повтор заїзду.</p></div></main>`;
        bindTop();
        checkRaceClose();
      }
      // Повтор за справжніми записами + переможець (лише для учасників)
      function showReplay(r) {
        clearScreen(); doing = 'replay';
        const fins = r.members.map(x => r.fins[x.dev]).filter(Boolean);
        const n = [...r.lines.join(' ')].length;
        const maxMs = Math.max(1000, ...fins.map(f => f.ms));
        const speed = Math.max(1, maxMs / 12000);
        app.innerHTML = `${top('🎬 Повтор заїзду')}<main class="tt-main"><div class="track">${r.members.map((x, i) => lane(x.name + (x.dev === devId ? ' (я)' : '') + (r.fins[x.dev] ? '' : ' — не доїхав(-ла)'), CARS[i % CARS.length], x.dev === devId)).join('')}</div>
          <div class="card" id="res" style="padding:14px"><h2 style="font-size:1.4rem">Дивимося, як їхали насправді…</h2></div></main>`;
        bindTop();
        const cars = app.querySelectorAll('.car');
        const t0 = now();
        let raf = 0;
        const step = () => {
          const t = (now() - t0) * speed;
          r.members.forEach((x, i) => {
            const f = r.fins[x.dev];
            if (!f) return;
            const rec = Array.isArray(f.rec) ? f.rec : [];
            const p = rec.length ? TT.posAt(rec, t * (rec[rec.length - 1] / Math.max(1, f.ms))) : (t >= f.ms ? n : 0);
            cars[i].style.left = (Math.min(p, n) / n * 88) + '%';
          });
          if (t < maxMs + 600) raf = requestAnimationFrame(step); else done();
        };
        raf = requestAnimationFrame(step);
        cleanup.push(() => cancelAnimationFrame(raf));
        function done() {
          const w = TT.raceWinner(fins.map(f => ({ id: f.dev, ms: f.ms, errors: f.errors })));
          const name = (d) => (r.members.find(x => x.dev === d) || {}).name || '';
          const meWin = w && (w.id === devId || (w.draw && w.ids.includes(devId)));
          const mine = r.fins[devId];
          let praise = '';
          if (mine && !meWin) {
            const fewest = Math.min(...fins.map(f => f.errors));
            if (mine.errors === fewest) praise = 'У тебе найменше помилок! 🎯';
            else if (sess.warm && mine.cpm > sess.warm.cpm) praise = `Ти друкуєш швидше, ніж на розминці: ${mine.cpm} зн/хв! 🚀`;
            else praise = 'Гарна їзда! Ще трохи практики — і буде ще швидше. 💪';
          }
          if (meWin) TTFx.burst(4);
          $('#res').innerHTML = `${w ? (w.draw ? `<h2>🤝 Нічия: ${w.ids.map(d => ttEsc(name(d))).join(' і ')}!</h2>` : `<h2>🏆 Переможець: ${ttEsc(name(w.id))}!</h2>`) : '<h2>Заїзд завершено</h2>'}
            ${praise ? `<p class="praise">${praise}</p>` : ''}
            <table class="tt-tab" style="max-width:640px"><tr><th>Учасник</th><th>Час</th><th>зн/хв</th><th>Помилки</th></tr>
            ${r.members.map(x => { const f = r.fins[x.dev]; return `<tr><td>${ttEsc(x.name)}</td><td>${f ? fmtTime(f.ms) : '—'}</td><td>${f ? f.cpm : '—'}</td><td>${f ? f.errors : '—'}</td></tr>`; }).join('')}</table>
            <div class="row"><button class="btn btn-big btn-ok" id="again">🔁 Ще змагатися</button><button class="btn btn-big btn-soft" id="map">🗺 Карта</button></div>`;
          $('#again').onclick = waitRace; $('#map').onclick = () => showMap();
          race = null;
          sendStatus();
          applyPending();
        }
      }

      /* ---------- Командна гра класу ---------- */
      let teamCount = 0, teamId = '', teamSent = 0;
      function showTeam() {
        clearScreen(); doing = 'team'; exTitle = 'Командна гра';
        const T = ctl.team;
        if (teamId !== T.id) { teamId = T.id; teamCount = (sess.teamCounts && sess.teamCounts[T.id]) || 0; }
        app.innerHTML = `${top('🤝 Командна гра: будуємо замок разом!')}<main class="tt-main" id="m">
          <div class="castle" id="cs">🏗️</div><div class="bar"><i id="bar" style="width:0%"></i></div>
          <div class="tt-hint" id="tot"></div></main>`;
        bindTop();
        const paint = () => {
          const total = Math.max(ctl.team.total || 0, 0) + Math.max(0, teamCount - teamSent);
          const p = Math.min(1, total / Math.max(1, ctl.team.goal));
          $('#bar').style.width = (p * 100) + '%';
          const stages = ['🏗️', '🧱', '🧱🧱', '🏠', '🏯', '🏰', '🏰🎉'];
          $('#cs').textContent = stages[Math.min(stages.length - 1, Math.floor(p * (stages.length - 1)))];
          $('#tot').innerHTML = `Клас разом зібрав <b>${total}</b> з <b>${ctl.team.goal}</b> літер. Ти додав(-ла) <b>${teamCount}</b>!`;
          if (p >= 1 && !sess['teamWin_' + teamId]) { sess['teamWin_' + teamId] = 1; TTFx.burst(6); toast('🏰 Ми побудували замок! Ура!', 4000); }
        };
        const more = () => {
          const box = TypingBox($('#m'), TT.makeLines(G, Math.max(1, sess.level), 'words2', Date.now() % 99999), {
            onChar: () => { teamCount++; sess.teamCounts = sess.teamCounts || {}; sess.teamCounts[teamId] = teamCount; paint(); },
            onDone: () => setTimeout(() => { if (doing === 'team') { $('#m').querySelectorAll('.tt-text,.tt-hint:not(#tot),.kbw').forEach(x => x.remove()); more(); } }, 250)
          });
          keyHandler = (e) => box.key(e);
          pauseTarget = box;
        };
        more();
        const tm = setInterval(paint, 1000);
        cleanup.push(() => clearInterval(tm));
        cleanup.push(() => { if (teamCount >= 30) { award('team'); save(); } });
        paint();
      }
      function teamEnded() {
        const total = (ctl.team && ctl.team.total) || 0;
        clearScreen(); doing = 'sum';
        app.innerHTML = `${top('🤝 Командну гру завершено')}<main class="tt-main"><div class="card"><div class="big-emoji">🏰</div>
          <h2>Ми разом зібрали ${total} літер!</h2><p class="praise">Твій внесок — ${teamCount} літер. Дякуємо, командо! 🤝</p>
          <button class="btn btn-big btn-ok" id="map">🗺 До карти</button></div></main>`;
        bindTop();
        $('#map').onclick = () => showMap();
      }

      /* ---------- Досягнення / кінець ---------- */
      function showEnd(fromMap) {
        clearScreen(); doing = fromMap ? 'map' : 'end';
        const at = sess.attempts.filter(a => a.kind !== 'warm' && a.kind !== 'fall' && a.cpm);
        const best = Math.max(0, ...at.map(a => a.cpm));
        const levels = [...Array(GI.levels.length).keys()].filter(i => levelDone(i + 1)).length;
        app.innerHTML = `${top(fromMap ? '🏅 Мої досягнення' : '🏁 Тренажер завершено')}<main class="tt-main"><div class="card">
          <div class="big-emoji">🏅</div><h2>${ttEsc(StudentID.get())}, ось що ти зробив(-ла) на уроці</h2>
          <div class="sum-grid">
            <div class="sum-box"><b>⭐ ${totalStars()}</b><span>зірочок</span></div>
            <div class="sum-box"><b>${best || '—'}</b><span>найкраща швидкість, зн/хв</span></div>
            <div class="sum-box"><b>${sess.warm && best ? (best >= sess.warm.cpm ? '+' : '') + (best - sess.warm.cpm) : '—'}</b><span>від розминки, зн/хв</span></div>
            <div class="sum-box"><b>${levels}</b><span>рівнів пройдено</span></div></div>
          <div class="badges">${sess.badges.length ? sess.badges.map(b => `<span class="badge">${TT.BADGES[b].e} ${TT.BADGES[b].t}</span>`).join('') : '<p>Значки ще попереду!</p>'}</div>
          ${fromMap ? '<button class="btn btn-big btn-ok" id="map">🗺 До карти</button>' : '<p>Молодець! Дякуємо за роботу.</p>'}</div></main>`;
        bindTop();
        if (fromMap) $('#map').onclick = () => showMap();
      }

      /* ---------- Завдання від учителя ---------- */
      function applyPending(fromNext) {
        if (!pendingTask) return false;
        const t = pendingTask; pendingTask = null;
        doTask(t);
        return true;
      }
      function doTask(t) {
        if (!sess || !sess.warm) return route();
        if (t.k === 'ex' && t.lv) { sess.level = +t.lv; sess.unlocked = Math.max(sess.unlocked, +t.lv); save(); return startEx(+t.lv, nextEx(+t.lv)); }
        if (t.k === 'fall') return showFall();
        if (t.k === 'cpu') return startCpuRace();
        if (t.k === 'hard') return TT.hardKeys(sess.attempts.filter(a => a.kind !== 'warm')).length ? startEx(sess.level, -1) : startEx(sess.level, nextEx(sess.level));
        if (t.k === 'free' && t.lv) { sess.level = +t.lv; sess.unlocked = Math.max(sess.unlocked, +t.lv); save(); }
        return showMap();
      }
      // Учитель змінив завдання: на карті чи підсумку — одразу, у вправі — після неї
      function taskChanged() {
        const t = myTask();
        const ts = (t && t.ts) || 0;
        if (ts === lastTaskTs) return;
        lastTaskTs = ts;
        if (!sess || !sess.warm) return;
        if (['map', 'sum', 'wait'].includes(doing)) { if (doing !== 'map' || t.k !== 'free' || t.lv) { toast('📌 Учитель дав нове завдання'); doTask(t); } }
        else if (['ex', 'fall', 'cpu'].includes(doing)) { pendingTask = t; toast('📌 Учитель дав нове завдання — воно почнеться після цієї вправи'); }
      }

      /* ---------- Маршрут ---------- */
      let pauseTarget = null;
      async function route(force) {
        if (!StudentID.get()) return showName();
        if (!ctl || !ctl.run) return showWait();
        if (!sess || sess.runId !== ctl.run || sess.name !== StudentID.get()) {
          sess = await store.getSession(CH, ctl.run, devId, StudentID.get());
          sess.runId = ctl.run; sess.name = StudentID.get();
          save();
        }
        if (ctl.status === 'stop') return showEnd(false);
        if (ctl.status === 'wait') return showWait();
        if (ctl.team && ctl.team.on && sess.warm && doing !== 'team') return showTeam();
        if (!force && ['ex', 'warm', 'fall', 'cpu', 'race', 'race-wait', 'replay', 'team', 'wait-race'].includes(doing)) return;
        if (!sess.warm) return showWarm();
        const t = myTask();
        lastTaskTs = (t && t.ts) || 0;
        if (t.k !== 'free' && force !== 'map') return doTask(t);
        showMap();
      }

      /* ---------- Повідомлення від учителя ---------- */
      function onCtl(m) {
        if (!m || typeof m.ts !== 'number') return;
        if (m.team) { m.team.goal = Math.max(1, Math.round(+m.team.goal || 1)); m.team.total = Math.max(0, Math.round(+m.team.total || 0)); m.team.id = String(m.team.id || ''); }
        if (!['wait', 'run', 'pause', 'stop'].includes(m.status)) return;
        if (ctl && m.ts < ctl.ts) return;
        const prev = ctl;
        ctl = m;
        TTSound.teacher = !!m.sound;
        const sb = $('#sndBtn');
        if (!!sb !== TTSound.teacher && doing !== 'ex' && doing !== 'warm') { /* перемальовується на наступному екрані */ }
        if (!prev || prev.run !== m.run || prev.status !== m.status) {
          if (m.status === 'pause') { showPause(); if (pauseTarget) pauseTarget.pause(true); return; }
          hidePause(); if (pauseTarget) pauseTarget.pause(false);
          if (prev && prev.status === 'pause' && m.status === 'run' && prev.run === m.run) return;
          route(true);
          return;
        }
        if (m.status === 'pause') { showPause(); if (pauseTarget) pauseTarget.pause(true); }
        const wasTeam = prev && prev.team && prev.team.on, isTeam = m.team && m.team.on;
        if (isTeam && (!wasTeam || prev.team.id !== m.team.id) && sess && sess.warm) { pendingTask = null; showTeam(); return; }
        if (wasTeam && !isTeam && doing === 'team') { teamEnded(); return; }
        taskChanged();
      }
      function sendStatus() {
        if (IS_T || !StudentID.get()) return;
        const last = sess ? sess.attempts.filter(a => a.kind !== 'warm' && a.kind !== 'fall' && a.cpm).slice(-1)[0] : null;
        TTNet.pub('st/' + devId, {
          dev: devId, name: StudentID.get(), run: ctl ? ctl.run : '', g: G, lv: sess ? sess.level : 0, doing, ex: exTitle,
          cpm: last ? last.cpm : 0, acc: last ? last.accuracy : 0, base: sess && sess.warm ? sess.warm.cpm : 0, best: sess ? sess.bestCpm || 0 : 0,
          stars: sess ? totalStars() : 0, idle: Math.round((Date.now() - lastKey) / 1000), race: raceWant ? 'want' : '', raceId: race ? race.id : '',
          pace: sess ? Math.max(sess.bestCpm || 0, sess.warm ? sess.warm.cpm : 0) : 0,
          team: teamCount, teamId, ts: Date.now()
        });
        teamSent = teamCount;
      }

      function start() {
        window.addEventListener('student-name', () => { sess = null; route(true); });
        if (!SOLO) {
          TTNet.start(CH, ['ctl', 'race', 'fin/+', 'endrace'], (sub, m) => {
            if (sub === 'ctl') onCtl(m);
            else if (sub === 'race') onRace(m);
            else if (sub.startsWith('fin/')) onFin(m);
            else if (sub === 'endrace' && race && m.id === race.id) checkRaceClose(true);
          });
          TTNet.onConnect(() => sendStatus());
          setInterval(sendStatus, 4000);
          // Немає вчителя в BroadcastChannel / брокерах — чекаємо
        }
        route();
        setTimeout(() => { try { window.focus(); } catch (e) {} }, 300);
      }
      return { start, get sess() { return sess; }, get doing() { return doing; }, onCtl, onRace, onFin };
    })();
