
    /* =====================================================================
       7. ПРОВЕДЕННЯ УРОКУ: підготовка (вибір слайдів), завдання на оцінку,
          завершення уроку з оцінкою за 12-бальною шкалою
       ---------------------------------------------------------------------
       Стан, який учитель розсилає учням разом зі слайдом (publishState):
         run      — ідентифікатор проведення уроку (новий після «Почати урок»)
         phase    — 'setup' | 'live' | 'done'
         hidden   — номери слайдів, які вчитель прибрав
         ungraded — id завдань, які вчитель не зараховує в оцінку
         resets   — {id завдання: n} — учитель дозволив «почати знову» всім учням
         guard    — чи рахувати виходи учня з вікна уроку
         unblock  — n: учитель n разів зняв блокування з усіх заблокованих
       Відповіді учня зберігаються лише в його браузері (localStorage) і
       переживають перезавантаження сторінки — тест не можна перепройти.
       ===================================================================== */
    var LessonRun = (() => {
      const P = new URLSearchParams(location.search || '');
      const PREVIEW = isTeacher && P.get('preview') === '1';
      const WANT_SETUP = P.get('setup') === '1';
      const KEY_T = 'lr_t_' + LESSON_TOPIC;
      const KEY_PREF = 'lr_pref_' + LESSON_TOPIC;
      const MAX_AGE = 8 * 3600 * 1000;

      let run = null, phase = 'live', hidden = [], ungraded = [], resets = {};
      let previewing = 0, prevBack = null, prevStart = false; // попередній перегляд слайда в підготовці
      const tests = new Map(); // id -> { id, max, rebuild, slide }
      let shownResultFor = '';
      const AWAY_LIMIT = 3;             // стільки виходів з уроку дозволено; наступний — блокування
      let guard = false, unblock = 0;   // учень отримує зі стану вчителя

      const jget = (k, fb) => { try { const v = JSON.parse(safeStorageGet(k, 'null')); return v == null ? fb : v; } catch (e) { return fb; } };
      const jset = (k, v) => safeStorageSet(k, JSON.stringify(v));
      const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

      /* ---------- Слайди ---------- */
      function slideTitle(n) {
        const s = slides[n - 1];
        if (!s) return '';
        const h = s.querySelector('.slide-title, h1, h2, h3') || s.querySelector('.slide-tag');
        return h ? h.textContent.replace(/\s+/g, ' ').trim() : 'Слайд ' + n;
      }
      const isHidden = (n) => hidden.indexOf(n) !== -1;
      function visibleList() {
        const v = [];
        for (let i = 1; i <= totalSlides; i++) if (!isHidden(i)) v.push(i);
        return v.length ? v : [1];
      }
      function nextVisible(cur, delta) {
        for (let i = cur + delta; i >= 1 && i <= totalSlides; i += delta) if (!isHidden(i)) return i;
        return null;
      }
      function fixSlide(n) {
        if (previewing || !isHidden(n)) return n;
        return nextVisible(n, 1) || nextVisible(n, -1) || n;
      }
      // Картка «Прочитай завдання» не має виходити за слайд: якщо не вміщається — компактніший вигляд
      function fitIntros() {
        const s = slides[currentSlide - 1];
        const b = s && s.querySelector('.slide-body');
        if (!b || !s.querySelector('.task-intro')) return;
        s.querySelectorAll('.task-intro').forEach(c => c.classList.remove('ti-tight'));
        if (b.scrollHeight > b.clientHeight + 1) s.querySelectorAll('.task-intro').forEach(c => c.classList.add('ti-tight'));
      }
      function label(n) {
        requestAnimationFrame(fitIntros);
        const v = visibleList();
        const idx = v.indexOf(n) + 1 || n;
        return `Слайд ${idx} / ${v.length}`;
      }
      function progress(n) {
        const v = visibleList();
        return (v.indexOf(n) + 1 || n) / v.length;
      }

      /* ---------- Завдання на оцінку ---------- */
      const resKey = () => 'lr_res_' + LESSON_TOPIC + '_' + (run || 'solo');
      const loadRes = () => jget(resKey(), {});
      function saveRec(id, rec) { const all = loadRes(); all[id] = rec; jset(resKey(), all); sendResult(); }
      const resetN = (id) => resets[id] || 0;
      function validRec(id) {
        const r = loadRes()[id];
        return r && r.r === resetN(id) && r.answered > 0 ? r : null;
      }
      const counts = (id) => {
        const t = tests.get(id);
        return t && !isHidden(t.slide) && ungraded.indexOf(id) === -1;
      };

      function banner(id, root) {
        let b = document.querySelector(`.test-warn[data-for="${id}"]`);
        if (!b) {
          b = document.createElement('div');
          b.className = 'test-warn';
          b.dataset.for = id;
          // У заголовку слайда праворуч є вільне місце — так слайд не стає вищим
          const sl = root.closest('section.slide');
          const hdr = sl && sl.querySelector('.slide-header');
          if (hdr) { b.classList.add('in-header'); hdr.appendChild(b); }
          else root.parentNode.insertBefore(b, root);
        }
        const t = tests.get(id);
        if (isTeacher) {
          b.innerHTML = `<div><b>📝 Завдання на оцінку</b> • макс. ${t.max} б.</div>
            <button class="btn btn-sm btn-secondary" type="button">🔄 Почати знову для всіх учнів</button>`;
          b.querySelector('button').onclick = () => resetTest(id);
        } else {
          b.innerHTML = '<div><b>⚠️ Завдання на оцінку!</b></div><div>Уважно прочитай завдання і виконай з першого разу.</div>';
        }
        return b;
      }
      function removeBanner(id) {
        const b = document.querySelector(`.test-warn[data-for="${id}"]`);
        if (b) b.remove();
      }

      /* ---------- Картка «Прочитай завдання» перед завданням на оцінку ----------
         Велика картка по центру з назвою та умовою (із заголовка слайда) і кнопкою
         «Я прочитав(-ла) завдання і готовий(-а)!». Доки її не натиснуто, завдання сховане. */
      const readyMem = new Set();
      const readyKey = (id) => 'lr_ready_' + LESSON_TOPIC + '_' + (run || 'solo') + '_' + id + '_' + resetN(id);
      const isReady = (id) => readyMem.has(readyKey(id)) || (!isTeacher && safeStorageGet(readyKey(id), '') === '1');
      function removeIntro(id, root) {
        const c = document.querySelector(`.task-intro[data-for="${id}"]`);
        if (c) c.remove();
        if (root) root.classList.remove('lr-gated');
      }
      function intro(id, root, max) {
        removeIntro(id, root);
        if (isReady(id)) return;
        const sl = root.closest('section.slide');
        const ttl = sl && sl.querySelector('.slide-title');
        const sub = sl && sl.querySelector('.slide-subtitle');
        const c = document.createElement('div');
        c.className = 'task-intro';
        c.dataset.for = id;
        // Кроки (data-step): картка з’являється разом із завданням
        if (root.dataset.step) {
          c.dataset.step = root.dataset.step;
          if (root.classList.contains('step-hidden')) c.classList.add('step-hidden');
        }
        c.innerHTML = `<div class="ti-badge">📝 Завдання на оцінку</div>
          ${ttl ? `<div class="ti-title">${ttl.innerHTML}</div>` : ''}
          ${sub ? `<div class="ti-text">${sub.innerHTML}</div>` : ''}
          <div class="ti-warn">⚠️ Виконати можна лише <b>один раз</b>. Прочитай завдання уважно!</div>
          <button class="btn ti-go" type="button">✅ Я прочитав(-ла) завдання і готовий(-а)!</button>`;
        root.parentNode.insertBefore(c, root);
        root.classList.add('lr-gated');
        c.querySelector('.ti-go').onclick = () => {
          readyMem.add(readyKey(id));
          if (!isTeacher) safeStorageSet(readyKey(id), '1');
          SoundFX.click();
          removeIntro(id, root);
          root.classList.add('step-in');
        };
      }

      // Викликається віджетом. Повертає:
      //   null      — звичайна вправа (не на оцінку): поводиться як раніше
      //   'locked'  — учень уже виконував це завдання: показано результат, віджет не будується
      //   {point(ok), done(), teacher} — завдання на оцінку
      function begin(id, max, opts, rebuild) {
        if (opts && opts.graded === false) return null;
        const root = document.getElementById(id);
        if (!root) return null;
        const slideEl = root.closest('section.slide');
        tests.set(id, { id, max, rebuild, slide: slides.indexOf(slideEl) + 1 });
        if (ungraded.indexOf(id) !== -1) { removeBanner(id); removeIntro(id, root); return null; }
        banner(id, root);
        if (isTeacher) { intro(id, root, max); return { point() {}, done() {}, teacher: true }; }
        const rec = validRec(id);
        if (rec) { removeIntro(id, root); renderLocked(root, rec); return 'locked'; }
        intro(id, root, max);
        const cur = { got: 0, answered: 0, max, done: false, r: resetN(id) };
        return {
          teacher: false,
          point(ok) { cur.answered++; if (ok) cur.got++; saveRec(id, cur); },
          done() { cur.done = true; saveRec(id, cur); }
        };
      }

      function renderLocked(root, rec) {
        root.innerHTML = `<div class="test-locked">
          <div style="font-size:3rem;">${rec.done ? '✅' : '📝'}</div>
          <div>${rec.done ? 'Завдання виконано!' : 'Завдання вже зараховано.'} Твій результат: <b>${rec.got} з ${rec.max}</b></div>
          <div class="test-locked-note">Пройти ще раз можна лише тоді, коли дозволить учитель.</div></div>`;
      }

      function rebuild(id) {
        const t = tests.get(id);
        if (!t) return;
        try { t.rebuild(); } catch (e) {}
      }

      function resetTest(id) {
        if (!isTeacher) return;
        if (!confirm('Дозволити ВСІМ учням пройти це завдання знову? Їхні попередні відповіді на нього не зарахуються.')) return;
        resets[id] = resetN(id) + 1;
        saveT();
        publishState();
        SoundFX.click();
        rebuild(id);
      }

      /* ---------- Оцінка ---------- */
      function grade(got, max) {
        if (!max) return null;
        // Будь-яка кількість балів (5, 12, 37…) зводиться до 12-бальної шкали: оцінка = округлення(бали × 12 / максимум).
        // Множимо ДО ділення: так 5 з 24 дає рівно 2,5 → 3 (а не 2,4999… → 2 через похибку дробів).
        const g = Math.max(1, Math.min(12, Math.round(got * 12 / max)));
        const lv = g <= 3 ? ['П', 'Початковий'] : g <= 6 ? ['С', 'Середній'] : g <= 9 ? ['Д', 'Достатній'] : ['В', 'Високий'];
        return { g, code: lv[0], name: lv[1] };
      }
      // Скільки балів потрібно на кожну оцінку при цьому максимумі: [{g, from, to}]
      function gradeTable(max) {
        const t = [];
        for (let p = 0; p <= max; p++) {
          const g = grade(p, max).g;
          const last = t[t.length - 1];
          if (last && last.g === g) last.to = p; else t.push({ g, from: p, to: p });
        }
        return t;
      }
      // Те саме, але за рівнями НУШ: [{code, name, from, to}] (рівень, якого не можна досягти, пропускається)
      function levelTable(max) {
        const t = [];
        for (let p = 0; p <= max; p++) {
          const g = grade(p, max);
          const last = t[t.length - 1];
          if (last && last.code === g.code) last.to = p; else t.push({ code: g.code, name: g.name, from: p, to: p });
        }
        return t;
      }
      function summary() {
        const rows = [];
        let got = 0, max = 0;
        const all = loadRes();
        tests.forEach(t => {
          if (!counts(t.id)) return;
          const r = all[t.id];
          const g = r && r.r === resetN(t.id) ? Math.max(0, Math.min(t.max, r.got || 0)) : 0;
          rows.push({ title: slideTitle(t.slide), got: g, max: t.max, done: !!(r && r.r === resetN(t.id) && r.answered) });
          got += g;
          max += t.max;
        });
        if (isBlocked()) return { rows, got, max, grade: grade(0, 1), blocked: true }; // бали справжні — знадобляться після розблокування
        return { rows, got, max, grade: grade(got, max) };
      }

      /* ---------- Стан для синхронізації ---------- */
      function statePart() {
        return { run, phase, hidden: hidden.slice(), ungraded: ungraded.slice(), resets: Object.assign({}, resets), guard, unblock };
      }
      function saveT() {
        if (!isTeacher || PREVIEW) return;
        jset(KEY_T, { run, phase, hidden, ungraded, resets, guard, unblock, ts: Date.now() });
        jset(KEY_PREF, { hidden, ungraded, guard });
      }

      function onState(d) {
        if (isTeacher || !d) return;
        let all = false;
        const changed = new Set();
        if ('run' in d && d.run !== run) { run = d.run || null; all = true; }
        if (Array.isArray(d.hidden) && !same(d.hidden, hidden)) {
          hidden = d.hidden.slice();
          tests.forEach(t => changed.add(t.id));
        }
        if (Array.isArray(d.ungraded) && !same(d.ungraded, ungraded)) {
          new Set(ungraded.concat(d.ungraded)).forEach(id => {
            if ((ungraded.indexOf(id) === -1) !== (d.ungraded.indexOf(id) === -1)) changed.add(id);
          });
          ungraded = d.ungraded.slice();
        }
        if (d.resets && typeof d.resets === 'object') {
          const nr = d.resets;
          new Set(Object.keys(resets).concat(Object.keys(nr))).forEach(id => {
            if ((nr[id] || 0) !== (resets[id] || 0)) changed.add(id);
          });
          resets = Object.assign({}, nr);
        }
        if (all) tests.forEach(t => rebuild(t.id));
        else changed.forEach(id => { if (!isHidden((tests.get(id) || {}).slide)) rebuild(id); });
        guard = !!d.guard;
        unblock = +d.unblock || 0;
        const lifted = applyUnblock();
        if (typeof d.phase === 'string') setPhase(d.phase);
        if (all || changed.size || lifted) sendResult(true);
      }

      /* ---------- Виходи з вікна уроку (учень) ----------
         Клавіші Win, Alt+Tab тощо забирає сама Windows, тому рахуємо наслідок: вікно уроку втратило
         фокус або сторінку сховано. Один вихід = одне порушення; повернувся — можна рахувати наступний.
         Лічильник — у localStorage (на проведення), перезавантаження сторінки його не стирає. */
      const awayKey = () => 'lr_away_' + LESSON_TOPIC + '_' + run;
      const awayRec = () => (run ? jget(awayKey(), { n: 0, u: 0 }) : { n: 0, u: 0 });
      const isBlocked = () => !isTeacher && awayRec().n > AWAY_LIMIT;
      let seenWarn = 0;
      // Учитель зняв блокування: заблокованим лічильник обнуляється, попередження інших лишаються
      function applyUnblock() {
        if (!run) return false;
        const r = awayRec();
        if (r.u === unblock) return false;
        const was = r.n > AWAY_LIMIT;
        if (was) { r.n = 0; seenWarn = 0; }
        r.u = unblock;
        jset(awayKey(), r);
        return true;
      }
      function drawGuard() {
        if (isTeacher) return;
        const n = awayRec().n;
        const blocked = n > AWAY_LIMIT;
        const live = phase === 'live' && !!run;
        const shell = document.querySelector('.app-shell');
        if (shell) shell.inert = live && blocked;
        if (live && blocked) {
          const o = overlay('lrGuard');
          o.innerHTML = `<div class="lr-card lr-center lr-alarm">
            <div class="lr-big">🚫</div>
            <h2>Тебе заблоковано на цьому уроці</h2>
            <p>Ти виходив(-ла) з вікна уроку більше ${AWAY_LIMIT} разів.</p>
            <p>Брати участь в уроці більше не можна. Твоя оцінка — <b>найнижча (1 бал)</b>.</p>
            <p class="lr-muted">Зняти блокування може тільки вчитель.</p></div>`;
          o.classList.add('open');
        } else if (live && guard && n > seenWarn) {
          const o = overlay('lrGuard');
          o.innerHTML = `<div class="lr-card lr-center lr-alarm">
            <div class="lr-big">⚠️</div>
            <h2>Не виходь з уроку!</h2>
            <p>Не натискай клавішу <b>Win</b>, <b>Alt + Tab</b> і не відкривай інші вікна.</p>
            <p class="lr-count">Попередження ${n} з ${AWAY_LIMIT}</p>
            <p>${n >= AWAY_LIMIT ? '<b>Це останнє попередження!</b> Ще один вихід —' : `Якщо вийдеш більше ${AWAY_LIMIT} разів —`}
              ти не зможеш брати участь в уроці й отримаєш <b>найнижчу оцінку</b>.</p>
            <button class="btn lr-ok" type="button">Зрозуміло, більше не буду</button></div>`;
          o.querySelector('.lr-ok').onclick = () => { seenWarn = n; closeOverlay('lrGuard'); };
          o.classList.add('open');
        } else closeOverlay('lrGuard');
      }
      if (!isTeacher) {
        // Урок зазвичай відкрито в рамці головної сторінки: фокус на ній — теж «в уроці»
        let topWin = window;
        try { if (window.top.document) topWin = window.top; } catch (e) {}
        let away = true;        // рахуємо лише вихід ПІСЛЯ того, як вікно вже було активним
        let graceUntil = 0;     // посилання чи кнопка самого уроку відкриває інше вікно — це не порушення
        const look = () => {
          let focused = document.hasFocus();
          try { focused = focused || topWin.document.hasFocus(); } catch (e) {}
          const gone = !focused || topWin.document.visibilityState === 'hidden';
          if (!gone) { away = false; return; }
          if (away) return;
          away = true;
          if (!guard || phase !== 'live' || !run || run === 'preview' || Date.now() < graceUntil || isBlocked() || onPractice()) return;
          const r = awayRec();
          r.n++;
          r.u = unblock;
          jset(awayKey(), r);
          drawGuard();
          sendResult(true);
        };
        // Слайд із практичною роботою (підказка .teacher-note): учні мають право перейти в іншу програму
        const onPractice = () => !!(slides[currentSlide - 1] && slides[currentSlide - 1].querySelector('.teacher-note'));
        const check = () => setTimeout(look, 150);
        const wins = topWin === window ? [window] : [window, topWin];
        wins.forEach(w => {
          w.addEventListener('blur', check);
          w.addEventListener('focus', check);
          w.document.addEventListener('visibilitychange', check);
        });
        const timer = setInterval(look, 500);
        window.addEventListener('pagehide', () => {
          clearInterval(timer);
          wins.forEach(w => {
            w.removeEventListener('blur', check);
            w.removeEventListener('focus', check);
            w.document.removeEventListener('visibilitychange', check);
          });
        });
        document.addEventListener('click', (e) => {
          if (e.target.closest && e.target.closest('a[target="_blank"], [onclick^="downloadDrawing"]')) graceUntil = Date.now() + 4000;
        }, true);
      }

      /* ---------- Блокування: бік учителя ---------- */
      // Заблоковані зараз (повідомлення, надіслані до останнього розблокування, не рахуються)
      const blockedList = () => Array.from(results.values()).filter(p => p.blocked && (p.u || 0) === unblock);
      function updateUnblockBtn() {
        const b = document.getElementById('btnUnblock');
        if (!b) return;
        const list = blockedList();
        b.style.display = list.length ? '' : 'none';
        b.textContent = `🔓 Розблокувати всіх (${list.length})`;
        b.title = 'Заблоковані: ' + list.map(p => p.name || '(без імені)').join(', ');
      }
      function unblockAll() {
        if (!isTeacher) return;
        if (!confirm('Зняти блокування з усіх заблокованих учнів?')) return;
        unblock++;
        saveT();
        publishState();
        SoundFX.click();
        updateUnblockBtn();
        if (document.querySelector('#lrDone.open')) drawResultsTable();
      }

      /* ---------- Результати учнів → учителю ----------
         Учень надсилає своє ім’я й бали (retained-повідомлення в топіку <урок>/result/<id пристрою>)
         після кожної відповіді, зміни імені й завершення уроку. Учитель збирає їх для проведення `run`
         і показує таблицю на екрані «Урок завершено». Оцінку вчитель рахує сам тією ж функцією grade(). */
      const RESULT_PREFIX = LESSON_TOPIC + '/result/';
      const devId = (() => {
        let v = safeStorageGet('student_dev_id', '');
        if (!v) { v = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); safeStorageSet('student_dev_id', v); }
        return v;
      })();
      let lastSent = '';
      function sendResult(force) {
        if (isTeacher || !run || run === 'preview') return;
        const s = summary();
        const payload = { run, id: devId, name: StudentID.get(), got: s.got, max: s.max, done: phase === 'done',
          rows: s.rows.map(r => [r.got, r.max, r.done ? 1 : 0]), away: awayRec().n, blocked: !!s.blocked, u: unblock };
        const key = JSON.stringify(payload);
        if (!force && key === lastSent) return;
        lastSent = key;
        payload.ts = Date.now();
        try { if (bcChannel) bcChannel.postMessage({ type: 'result', payload }); } catch (e) {}
        try {
          // retain:false — імена й оцінки не лишаються на публічному сервері; учитель зберігає їх у себе (resultsKey)
          if (mqttClient && mqttClient.connected) mqttClient.publish(RESULT_PREFIX + devId, JSON.stringify(payload), { qos: 1, retain: false });
        } catch (e) {}
      }
      if (!isTeacher) {
        window.addEventListener('student-name', () => sendResult(true));
        window.addEventListener('storage', (e) => { if (e.key === 'student_name') sendResult(true); });
        setInterval(() => sendResult(true), 20000);
      }

      const results = new Map(); // id пристрою -> останній результат учня для поточного run
      // Учитель зберігає результати проведення в себе (localStorage) — перезавантаження сторінки нічого не губить
      const resultsKey = () => 'lr_results_' + LESSON_TOPIC + '_' + run;
      function loadResults() {
        results.clear();
        if (!isTeacher || !run || PREVIEW) return;
        const saved = jget(resultsKey(), {});
        Object.keys(saved).forEach(id => results.set(id, saved[id]));
      }
      function onResult(p) {
        if (!isTeacher || !p || !p.id || !run || p.run !== run) return;
        const old = results.get(p.id);
        if (old && (old.ts || 0) > (p.ts || 0)) return;
        results.set(p.id, p);
        if (!PREVIEW) { const all = {}; results.forEach((v, k) => { all[k] = v; }); jset(resultsKey(), all); }
        updateUnblockBtn();
        if (phase === 'done' && document.querySelector('#lrDone.open')) drawResultsTable();
      }
      function resultRows() {
        const list = Array.from(results.values()).map(p => {
          const max = +p.max || 0, got = Math.max(0, Math.min(max, +p.got || 0));
          const blocked = !!p.blocked && (p.u || 0) === unblock;
          return { name: String(p.name || '').trim(), got, max, done: !!p.done, away: +p.away || 0, blocked,
            grade: blocked ? grade(0, 1) : grade(got, max) };
        });
        list.sort((a, b) => (a.name || '\uffff').localeCompare(b.name || '\uffff', 'uk'));
        return list;
      }
      function drawResultsTable() {
        const box = document.getElementById('lrResults');
        if (!box) return;
        const list = resultRows();
        const head = PRIMARY
          ? '<th>№</th><th>Ім’я учня</th><th>Бали</th><th>Оцінка НУШ</th><th>З 12</th>'
          : '<th>№</th><th>Ім’я учня</th><th>Бали</th><th>Оцінка (з 12)</th><th>Рівень</th>';
        const body = list.map((r, i) => {
          const G = r.grade;
          const nm = r.name ? esc(r.name) : '<i class="lr-noname">(без імені)</i>';
          const st = r.done ? '' : ' <span title="Учень ще не отримав підсумок — можливо, сторінка закрита">⏳</span>';
          const main = G ? (PRIMARY ? `<span class="lr-chip lv-${G.code}">${LV_EMOJI[G.code]} ${G.name}</span>` : `<b class="lr-big12">${G.g}</b>`) : '—';
          const extra = G ? (PRIMARY ? `${G.g}` : `<span class="lr-chip lv-${G.code}">${G.name}</span>`) : '—';
          const bad = r.blocked ? ' <span class="lr-chip lr-blocked">🚫 заблоковано</span>'
            : r.away ? ` <span title="Скільки разів виходив(-ла) з уроку">⚠️ ${r.away}</span>` : '';
          return `<tr><td>${i + 1}</td><td class="lr-tname">${nm}${st}${bad}</td><td>${r.got} з ${r.max}</td><td>${main}</td><td>${extra}</td></tr>`;
        }).join('');
        box.innerHTML = `<div class="lr-res-head"><h3>📋 Оцінки учнів: ${list.length}</h3>
            <div class="lr-actions">
              ${blockedList().length ? `<button class="btn btn-sm btn-accent" type="button" id="lrUnblock">🔓 Розблокувати всіх (${blockedList().length})</button>` : ''}
              <button class="btn btn-sm btn-secondary" type="button" id="lrCopy">📋 Копіювати для Excel</button>
              <button class="btn btn-sm btn-secondary" type="button" id="lrCsv">⬇ Завантажити таблицю</button></div></div>
          ${list.length ? `<div class="lr-table-wrap"><table class="lr-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`
            : '<p class="lr-muted">Поки що немає результатів. Учні надсилають їх автоматично — таблиця оновиться сама.</p>'}`;
        const ub = box.querySelector('#lrUnblock');
        if (ub) ub.onclick = unblockAll;
        box.querySelector('#lrCopy').onclick = () => copyResults();
        box.querySelector('#lrCsv').onclick = () => downloadResults();
      }
      function resultsMatrix() {
        const hdr = ['№', 'Ім’я учня', 'Бали', 'З', PRIMARY ? 'Оцінка НУШ (рівень)' : 'Оцінка (з 12)', PRIMARY ? 'За 12-бальною шкалою' : 'Рівень', 'Виходів з уроку'];
        const rows = resultRows().map((r, i) => [i + 1, r.name || '(без імені)', r.got, r.max,
          r.grade ? (PRIMARY ? r.grade.name : r.grade.g) : '', r.grade ? (PRIMARY ? r.grade.g : r.grade.name) : '',
          r.away + (r.blocked ? ' (заблоковано)' : '')]);
        return [hdr].concat(rows);
      }
      function copyResults() {
        const tsv = resultsMatrix().map(r => r.join('\t')).join('\n');
        const b = document.getElementById('lrCopy');
        const ok = () => { if (b) b.textContent = '✅ Скопійовано — вставте в Excel (Ctrl+V)'; };
        try { navigator.clipboard.writeText(tsv).then(ok, () => fallbackCopy(tsv, ok)); } catch (e) { fallbackCopy(tsv, ok); }
      }
      function fallbackCopy(text, ok) {
        const t = document.createElement('textarea');
        t.value = text; document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); ok(); } catch (e) {}
        t.remove();
      }
      function downloadResults() {
        const q = (v) => { const s = String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        const csv = '\ufeff' + resultsMatrix().map(r => r.map(q).join(';')).join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const d = new Date();
        a.download = `Оцінки — ${document.title.split('(')[0].trim()} — ${d.toLocaleDateString('uk-UA')}.csv`;
        document.body.appendChild(a); a.click(); a.remove();
      }

      /* ---------- Екрани поверх слайдів ---------- */
      function overlay(id) {
        let o = document.getElementById(id);
        if (!o) {
          o = document.createElement('div');
          o.id = id;
          o.className = 'lr-overlay';
          document.body.appendChild(o);
        }
        return o;
      }
      function closeOverlay(id) {
        const o = document.getElementById(id);
        if (o) o.classList.remove('open');
      }

      function setPhase(p) {
        phase = p;
        if (isTeacher) return;
        if (p === 'setup') {
          const o = overlay('lrWait');
          if (!o.classList.contains('open')) {
            o.innerHTML = '<div class="lr-card lr-center"></div>';
            StudentID.mount(o.firstChild, { wait: '🧑‍🏫 Учитель готує урок. Зачекай трошки — урок почнеться сам!' });
            o.classList.add('open');
          }
        } else closeOverlay('lrWait');
        if (p === 'live' && !StudentID.get()) askName();
        drawGuard();
        sendResult(true);
        if (p === 'done') showStudentResult();
        else { closeOverlay('lrDone'); shownResultFor = ''; }
      }

      // Учень зайшов, коли урок уже йде, і ще не назвався
      function askName() {
        const o = overlay('lrName');
        if (o.classList.contains('open')) return;
        o.innerHTML = '<div class="lr-card lr-center"></div>';
        StudentID.mount(o.firstChild, { force: true, onDone: () => closeOverlay('lrName') });
        o.classList.add('open');
      }

      const balyWord = (g) => (g === 1 ? 'бал' : g >= 2 && g <= 4 ? 'бали' : 'балів');
      // 1–4 клас (НУШ, початкова школа): головна й найбільша оцінка — рівень НУШ (П/С/Д/В), бали з 12 — дрібніше.
      // 5 клас і старші: головна оцінка — за 12-бальною шкалою. Клас — з адреси уроку (2-klas, 5c-klas…).
      const CLASS_NUM = +((location.pathname.match(/\/(\d+)[a-z]?-klas\//i) || [])[1] || 0);
      const PRIMARY = !CLASS_NUM || CLASS_NUM <= 4;
      const LV_EMOJI = { 'П': '🌱', 'С': '🌿', 'Д': '🌳', 'В': '🏆' };

      function gradeHtml(s) {
        if (!s.grade) return `<p class="lr-muted">На цьому уроці не було завдань на оцінку.</p>`;
        const G = s.grade;
        const pts = `<div class="lr-points">Бали за завдання: <b>${s.got} з ${s.max}</b></div>`;
        if (PRIMARY) {
          return `${pts}
          <div class="lr-grade lr-grade-nush lv-${G.code}">
            <div class="lr-grade-cap">Оцінка НУШ</div>
            <div class="lr-nush-emoji">${LV_EMOJI[G.code]}</div>
            <div class="lr-nush-lv">${G.name} рівень</div>
            <div class="lr-grade-12">За 12-бальною шкалою: <b>${G.g} ${balyWord(G.g)}</b></div>
          </div>
          ${scaleHtml(G.code)}`;
        }
        return `${pts}
          <div class="lr-grade lv-${G.code}">
            <div class="lr-grade-cap">Оцінка (12-бальна шкала)</div>
            <div class="lr-grade-num">${G.g}<span> ${balyWord(G.g)}</span></div>
            <div class="lr-grade-lv">${G.name} рівень (${G.code})</div>
          </div>
          ${scaleHtml(G.code)}`;
      }

      function showStudentResult() {
        const s = summary();
        const nm = StudentID.get();
        const o = overlay('lrDone');
        o.innerHTML = `<div class="lr-card lr-center">
          <div class="lr-big">🏁</div>
          <h2>Урок завершено!</h2>
          <p>${nm ? `<b>${esc(nm)}</b>, твоя` : 'Твоя'} оцінка за урок:</p>
          ${s.blocked ? '<p class="lr-count">🚫 Заблоковано за виходи з уроку — найнижча оцінка.</p>' : ''}
          ${gradeHtml(s)}
          ${s.rows.length ? `<div class="lr-rows">${s.rows.map(r => `<div class="lr-row"><span>${esc(r.title)}</span><b>${r.got} з ${r.max}</b></div>`).join('')}</div>` : ''}
          <p class="lr-muted">Дякуємо за урок! 🌟</p></div>`;
        o.classList.add('open');
        const key = run + '|' + s.got;
        if (shownResultFor !== key) { shownResultFor = key; if (s.grade && s.grade.g >= 7) launchFireworksBurst(false); }
      }

      function scaleHtml(cur) {
        const L = [['П', 'Початковий', '1–3'], ['С', 'Середній', '4–6'], ['Д', 'Достатній', '7–9'], ['В', 'Високий', '10–12']];
        return `<div class="lr-scale">${L.map(l => `<span class="lv-${l[0]}${cur && cur !== l[0] ? ' dim' : ''}">${l[0]} — ${l[1]}: ${l[2]}</span>`).join('')}</div>`;
      }

      function showTeacherDone() {
        const s = summary();
        const o = overlay('lrDone');
        o.innerHTML = `<div class="lr-card lr-center lr-done-t">
          <div class="lr-big">🏁</div>
          <h2>Урок завершено</h2>
          <p>Кожен учень зараз бачить на своєму екрані свої бали й оцінку. Нижче — оцінки всіх учнів.</p>
          <div id="lrResults" class="lr-results"></div>
          <details class="lr-how"><summary>Як рахується оцінка</summary>
          ${s.rows.length ? `<div class="lr-rows">${s.rows.map(r => `<div class="lr-row"><span>${esc(r.title)}</span><b>макс. ${r.max} б.</b></div>`).join('')}
            <div class="lr-row lr-total"><span>Разом</span><b>${s.max} б. = 12 балів</b></div></div>
            <p class="lr-muted">${PRIMARY ? 'Учні бачать головною <b>оцінку НУШ (рівень)</b>, бали з 12 — дрібніше.' : 'Учні бачать головною <b>оцінку за 12-бальною шкалою</b>.'}
              Бали учня зводяться до 12-бальної шкали: оцінка = бали × 12 : ${s.max}, округлено (не менше 1).</p>
            ${PRIMARY ? `<div class="lr-gtable lr-ltable">${levelTable(s.max).map(r => `<span class="lv-${r.code}">${LV_EMOJI[r.code]} <b>${r.name}</b> ← ${r.from === r.to ? r.from : r.from + '–' + r.to} б.</span>`).join('')}</div>` : ''}
            <div class="lr-gtable">${gradeTable(s.max).map(r => `<span class="lv-${grade(r.to, s.max).code}"><b>${r.g}</b> ← ${r.from === r.to ? r.from : r.from + '–' + r.to} б.</span>`).join('')}</div>` : '<p class="lr-muted">У цьому уроці немає завдань на оцінку.</p>'}
          ${scaleHtml()}</details>
          <div class="lr-actions">
            <button class="btn btn-secondary" type="button" id="lrResume">↩ Повернутися до слайдів</button>
            <button class="btn btn-primary" type="button" id="lrRestart">🔁 Провести урок заново</button>
          </div></div>`;
        o.classList.add('open');
        drawResultsTable();
        o.querySelector('#lrResume').onclick = () => { phase = 'live'; saveT(); closeOverlay('lrDone'); publishState(); };
        o.querySelector('#lrRestart').onclick = () => {
          if (!confirm('Почати урок заново? Усі відповіді учнів на цьому уроці обнуляться.')) return;
          closeOverlay('lrDone');
          openSetup(true);
        };
      }

      /* ---------- Підготовка уроку (вчитель) ---------- */
      function openSetup(isStart) {
        if (!isTeacher) return;
        if (isStart) { phase = 'setup'; saveT(); publishState(); }
        const o = overlay('lrSetup');
        o.classList.add('lr-setup');
        const draw = () => {
          const v = visibleList().length;
          let nt = 0, pts = 0;
          tests.forEach(t => { if (counts(t.id)) { nt++; pts += t.max; } });
          let cards = '';
          for (let n = 1; n <= totalSlides; n++) {
            const off = isHidden(n);
            const ts = [];
            tests.forEach(t => { if (t.slide === n) ts.push(t); });
            cards += `<div class="lr-slide${off ? ' off' : ''}" data-n="${n}">
              <button class="lr-check" type="button" data-n="${n}" title="Показувати цей слайд">${off ? '' : '✓'}</button>
              <div class="lr-slide-txt"><div class="lr-slide-num">Слайд ${n}
                <button class="lr-eye" type="button" data-p="${n}" title="Подивитися слайд повністю">👁 Перегляд</button></div>
                <div class="lr-slide-ttl">${esc(slideTitle(n))}</div>
              ${ts.map(t => `<button class="lr-test${ungraded.indexOf(t.id) === -1 ? ' on' : ''}" type="button" data-t="${t.id}" ${off ? 'disabled' : ''}>
                 ${ungraded.indexOf(t.id) === -1 ? '📝 На оцінку' : '🎲 Без оцінки'} • ${t.max} б.</button>`).join('')}
              </div></div>`;
          }
          o.innerHTML = `<div class="lr-card lr-wide">
            <div class="lr-head"><div><h2>🧭 Підготовка уроку</h2>
              <p>Приберіть позначку ✓ зі слайдів, які на цьому уроці не потрібні — учні їх не побачать.
              Натискайте «📝 На оцінку», щоб вирішити, які завдання рахуються в оцінку.</p></div>
              ${isStart ? '' : '<button class="btn btn-sm btn-secondary" type="button" id="lrClose">✕</button>'}</div>
            <div class="lr-grid">${cards}</div>
            <div class="lr-foot">
              <div class="lr-sum">Слайдів: <b>${v} з ${totalSlides}</b> • Завдань на оцінку: <b>${nt}</b> • Усього балів: <b>${pts}</b></div>
              <div class="lr-actions">
                <button class="btn ${guard ? 'btn-accent' : 'btn-secondary'}" type="button" id="lrGuardToggle"
                  title="Попереджати учня, який виходить з вікна уроку, і блокувати після ${AWAY_LIMIT} попереджень. На слайдах із практичною роботою не діє.">
                  🚨 Контроль виходу: ${guard ? 'увімкнено' : 'вимкнено'}</button>
                <button class="btn btn-secondary" type="button" id="lrAll">✅ Усі слайди</button>
                <button class="btn btn-success lr-go" type="button" id="lrGo">${isStart ? '▶ Почати урок' : '💾 Зберегти'}</button>
              </div></div></div>`;
          o.querySelectorAll('.lr-check').forEach(b => b.onclick = () => {
            const n = +b.dataset.n;
            if (isHidden(n)) hidden = hidden.filter(x => x !== n);
            else if (visibleList().length > 1) hidden = hidden.concat([n]).sort((a, c) => a - c);
            SoundFX.click();
            draw();
          });
          o.querySelectorAll('.lr-test').forEach(b => b.onclick = () => {
            const id = b.dataset.t;
            ungraded = ungraded.indexOf(id) === -1 ? ungraded.concat([id]) : ungraded.filter(x => x !== id);
            SoundFX.click();
            draw();
          });
          o.querySelectorAll('.lr-eye').forEach(b => b.onclick = () => { SoundFX.click(); openPreview(+b.dataset.p, isStart); });
          o.querySelector('#lrGuardToggle').onclick = () => { guard = !guard; SoundFX.click(); draw(); };
          o.querySelector('#lrAll').onclick = () => { hidden = []; SoundFX.click(); draw(); };
          o.querySelector('#lrGo').onclick = () => (isStart ? start() : apply());
          const c = o.querySelector('#lrClose');
          if (c) c.onclick = () => apply();
        };
        draw();
        o.classList.add('open');
      }

      /* ---------- Попередній перегляд слайда (вчитель, під час підготовки) ----------
         Слайд показується одразу повністю (усі кроки), учням нічого не надсилається.
         ⬅ ➡ — гортати всі слайди (і прибрані), кнопка — увімкнути/прибрати слайд. */
      function openPreview(n, isStart) {
        if (!previewing) { prevBack = { slide: currentSlide, step: currentStep }; prevStart = !!isStart; }
        previewing = n;
        closeOverlay('lrSetup');
        document.body.classList.add('lr-previewing');
        renderSlide(n, true, 999);
        const bar = overlay('lrPrevBar');
        bar.className = 'lr-pbar open';
        const ts = [];
        tests.forEach(t => { if (t.slide === n) ts.push(t); });
        const off = isHidden(n);
        document.body.classList.toggle('lr-prev-off', off);
        bar.innerHTML = `<div class="lr-pbar-in">
          <span class="lr-pbar-ttl">👁 Перегляд: <b>слайд ${n} з ${totalSlides}</b></span>
          <button class="btn btn-secondary" type="button" id="lrPPrev" ${n <= 1 ? 'disabled' : ''}>⬅ Назад</button>
          <button class="btn btn-secondary" type="button" id="lrPNext" ${n >= totalSlides ? 'disabled' : ''}>Далі ➡</button>
          <button class="btn ${off ? 'btn-secondary' : 'btn-success'} lr-ptoggle" type="button" id="lrPToggle">${off ? '✕ Прибрано — увімкнути' : '✓ У уроці — прибрати'}</button>
          ${ts.map(t => `<button class="lr-test${ungraded.indexOf(t.id) === -1 ? ' on' : ''}" type="button" data-t="${t.id}" ${off ? 'disabled' : ''}>
             ${ungraded.indexOf(t.id) === -1 ? '📝 На оцінку' : '🎲 Без оцінки'} • ${t.max} б.</button>`).join('')}
          <button class="btn btn-accent" type="button" id="lrPNote">📝 Нотатка</button>
          <button class="btn btn-primary" type="button" id="lrPBack">↩ До списку слайдів</button></div>`;
        bar.querySelector('#lrPPrev').onclick = () => { SoundFX.click(); openPreview(n - 1); };
        bar.querySelector('#lrPNext').onclick = () => { SoundFX.click(); openPreview(n + 1); };
        bar.querySelector('#lrPToggle').onclick = () => {
          if (isHidden(n)) hidden = hidden.filter(x => x !== n);
          else if (visibleList().length > 1) hidden = hidden.concat([n]).sort((a, c) => a - c);
          SoundFX.click();
          openPreview(n);
        };
        bar.querySelectorAll('.lr-test').forEach(b => b.onclick = () => {
          const id = b.dataset.t;
          ungraded = ungraded.indexOf(id) === -1 ? ungraded.concat([id]) : ungraded.filter(x => x !== id);
          SoundFX.click();
          rebuild(id);
          openPreview(n);
        });
        bar.querySelector('#lrPNote').onclick = (e) => { e.currentTarget.blur(); TeacherNotes.open(); };
        bar.querySelector('#lrPBack').onclick = closePreview;
      }
      function closePreview() {
        if (!previewing) return;
        previewing = 0;
        closeOverlay('lrPrevBar');
        document.body.classList.remove('lr-previewing', 'lr-prev-off');
        const b = prevBack || { slide: 1, step: 0 };
        renderSlide(fixSlide(b.slide), true, b.step);
        SoundFX.click();
        openSetup(prevStart);
      }
      // Стрілки на клавіатурі під час перегляду гортають усі слайди, Esc — назад до списку
      document.addEventListener('keydown', (e) => {
        if (!previewing) return;
        if (e.key === 'Escape') { e.stopImmediatePropagation(); closePreview(); return; }
        const d = (e.key === 'ArrowRight' || e.key === 'PageDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'PageUp') ? -1 : 0;
        if (!d || (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        const n = previewing + d;
        if (n >= 1 && n <= totalSlides) { SoundFX.click(); openPreview(n); }
      }, true);

      function apply() {
        closeOverlay('lrSetup');
        saveT();
        tests.forEach(t => rebuild(t.id));
        renderSlide(fixSlide(currentSlide), false, currentStep);
      }

      function start() {
        run = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        results.clear();
        phase = 'live';
        resets = {};
        unblock = 0;
        saveT();
        updateUnblockBtn();
        closeOverlay('lrSetup');
        closeOverlay('lrDone');
        tests.forEach(t => rebuild(t.id));
        SoundFX.success();
        renderSlide(fixSlide(1), false, 0);
      }

      function finish(ask) {
        if (!isTeacher) return;
        if (ask !== false && !confirm('Завершити урок? Показ слайдів зупиниться, і кожен учень побачить свою оцінку.')) return;
        closeOverlay('lrSetup');
        phase = 'done';
        saveT();
        publishState();
        showTeacherDone();
        SoundFX.success();
      }

      /* ---------- Старт ---------- */
      function init() {
        if (!isTeacher) return;
        const bs = document.getElementById('btnSlidesSetup');
        const bf = document.getElementById('btnFinishLesson');
        if (bs) bs.onclick = () => { SoundFX.click(); openSetup(phase === 'setup'); };
        if (bf) {
          bf.onclick = () => finish(true);
          const ub = document.createElement('button');
          ub.type = 'button';
          ub.id = 'btnUnblock';
          ub.className = 'btn btn-sm btn-accent t-nav';
          ub.style.display = 'none';
          ub.onclick = unblockAll;
          bf.parentNode.insertBefore(ub, bf);
        }
        if (PREVIEW) { run = 'preview'; phase = 'live'; return; }
        const st = jget(KEY_T, null);
        if (!WANT_SETUP && st && st.run && Date.now() - (st.ts || 0) < MAX_AGE) {
          run = st.run;
          phase = st.phase || 'live';
          hidden = st.hidden || [];
          ungraded = st.ungraded || [];
          resets = st.resets || {};
          guard = st.guard !== false;
          unblock = st.unblock || 0;
        } else {
          const pref = jget(KEY_PREF, {});
          hidden = (pref.hidden || []).filter(n => n >= 1 && n <= totalSlides);
          ungraded = pref.ungraded || [];
          guard = pref.guard !== false;
          run = null;
          resets = {};
          phase = 'setup';
        }
        ungraded.forEach(id => rebuild(id));
        loadResults();
        updateUnblockBtn();
        if (phase === 'setup') openSetup(true);
        if (phase === 'done') showTeacherDone();
      }

      return {
        init, begin, onState, statePart, finish, openSetup, onResult, sendResult,
        nextVisible, fixSlide, label, progress, summary, grade,
        get noPublish() { return PREVIEW || !!previewing; },
        get phase() { return phase; }
      };
    })();
