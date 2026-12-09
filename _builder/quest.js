
    /* =====================================================================
       МІНІ-КВЕСТ «Злови смайлик» (Quest) — лише в учня
       ---------------------------------------------------------------------
       Коли учень виконав УСІ завдання на слайді, через 5–8 с з’являється
       нескінченна гра: ловити один конкретний смайлик уроку. На початку 10 життів:
       спіймав потрібний +❤️, клацнув інший або пропустив потрібний (упав) −💔.
       0 життів — кінець гри. Що більше життів — то швидше падають смайлики, що менше — то повільніше.
       Оцінки гра не змінює. Раз на слайд за проведення уроку.

       Квест буває ЛИШЕ на слайді із завданням (вимога вчительки):
         • віджети (вікторина, сортування, порядок, сцена, слово-загадка) —
           widgets.js ставить data-qtask, а після виконання data-qdone;
         • власні симулятори / списки дій уроку — салют при виконанні
           (data-quest="N" на section — потрібно N салютів).
       Якщо завдання є, то й решта активних елементів слайда (.mission-item, flipCard,
       openTile, data-answer, рефлексія) теж мають бути виконані.
       Без квесту: інформаційні слайди лише з активними кнопками (картки, плитки,
       «Відповідь», чекліст), рефлексія, слайди з таймером і малюванням.
       ===================================================================== */
    var Quest = (() => {
      const cfg = { delayMin: 5000, delayMax: 8000, lives: 10 };
      const fired = new Map(); // слайд -> скільки салютів від власних завдань
      let box = null, pending = null, game = null, lastTarget = '', place = '';

      const active = () => slides[currentSlide - 1];

      // Салют на слайді = власне завдання уроку виконано. Салют учителя класу не рахується.
      let remote = false;
      const burst = launchFireworksBurst;
      launchFireworksBurst = function (broadcast) {
        const s = active();
        if (!remote && !broadcast && s) fired.set(s, (fired.get(s) || 0) + 1);
        return burst.apply(this, arguments);
      };
      const incoming = handleIncomingFirework;
      handleIncomingFirework = function () {
        remote = true;
        try { return incoming.apply(this, arguments); } finally { remote = false; }
      };

      // Салют рефлексії («Як тобі урок?») — не завдання.
      if (typeof pickReflection === 'function') {
        const refl0 = pickReflection;
        pickReflection = function () {
          remote = true;
          try { return refl0.apply(this, arguments); } finally { remote = false; }
        };
      }

      document.addEventListener('click', (e) => {
        const card = e.target.closest && e.target.closest('[onclick*="flipCard"]');
        if (card) card.dataset.qseen = '1';
      }, true);

      function complete(s) {
        if (!s || s.querySelector('#timerCircle, canvas')) return false;
        // Квест — лише на слайді із завданням: віджет (вікторина, сортування, порядок…),
        // власний симулятор із data-quest або такий, що вже дав салют. Слайд, де лише
        // інформація й активні кнопки (картки, плитки, «Відповідь», чекліст), — без квесту.
        const own = fired.get(s) || 0;
        if (!s.querySelector('[data-qtask]') && !s.dataset.quest && !own) return false;
        const items = [];
        const add = (sel, ok) => s.querySelectorAll(sel).forEach(el => items.push(ok(el)));
        add('[data-qtask]', el => !!el.dataset.qdone);
        add('.mission-item', el => el.classList.contains('done'));
        add('[onclick*="flipCard"]', el => !!el.dataset.qseen);
        add('[onclick*="openTile"]', el => el.classList.contains('open'));
        add('[data-answer]', el => el.classList.contains('revealed'));
        const refl = s.querySelectorAll('[onclick*="pickReflection"]');
        if (refl.length) items.push(Array.from(refl).some(b => b.classList.contains('btn-success')));
        const need = +s.dataset.quest || 0;
        return items.every(Boolean) && own >= need;
      }

      const key = (n) => 'lr_quest_' + LESSON_TOPIC + '_' + LessonRun.run + '_' + n;
      function allowed() {
        return !isTeacher && LessonRun.phase === 'live' && !!LessonRun.run && LessonRun.run !== 'preview' &&
          !document.querySelector('.lr-overlay.open, #lrGuard.open');
      }

      function stop() {
        if (pending) { clearTimeout(pending); pending = null; }
        if (game) { clearTimeout(game.spawn); game = null; }
        if (box) { box.remove(); box = null; }
      }

      function style() {
        if (document.getElementById('qstCss')) return;
        const css = document.createElement('style');
        css.id = 'qstCss';
        css.textContent = `
          #quest { position: fixed; inset: 0; z-index: 1200; display: flex; flex-direction: column; overflow: hidden; user-select: none;
            touch-action: manipulation; background: linear-gradient(180deg, #eef2ff, #fdf4ff); }
          .q-head { position: relative; z-index: 2; display: flex; align-items: center; justify-content: center; gap: 18px; flex-wrap: wrap;
            padding: 10px 14px; background: #fff; border-bottom: 4px solid #6366f1; font-weight: 900; color: #1e1b4b; font-size: 1.6rem; }
          .q-target { font-size: 3.2rem; line-height: 1; background: #fef9c3; border: 4px solid #facc15; border-radius: 18px; padding: 2px 12px; }
          .q-pill { background: #eef2ff; border-radius: 999px; padding: 4px 18px; }
          .q-field { position: relative; flex: 1; min-height: 0; overflow: hidden; }
          .q-field.bad { background: #fee2e2; }
          .q-emo { position: absolute; top: -90px; border: 0; background: none; padding: 4px; line-height: 1; cursor: pointer;
            font-family: "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif; animation: qFall linear forwards; }
          @keyframes qFall { to { top: 100%; } }
          .q-plus { position: absolute; transform: translate(-50%, -50%); font-weight: 900; font-size: 2.2rem; color: #059669; pointer-events: none;
            animation: qUp .8s ease-out forwards; white-space: nowrap; }
          .q-plus.minus { color: #dc2626; }
          .q-lives { font-size: 1.9rem; }
          .q-lives.up { animation: qUpL .4s; } .q-lives.down { animation: qDownL .4s; }
          @keyframes qUpL { 50% { transform: scale(1.3); background: #bbf7d0; } }
          @keyframes qDownL { 50% { transform: scale(1.3); background: #fecaca; } }
          @keyframes qUp { to { margin-top: -60px; opacity: 0; } }
          .q-end { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; background: #fff;
            border: 4px solid #6366f1; border-radius: 28px; padding: 26px 44px; font-weight: 900; color: #1e1b4b; font-size: 1.6rem; }
          .q-score-big { font-size: 5rem; line-height: 1; color: #4f46e5; }
          .q-ok { min-height: 64px; font-family: inherit; font-weight: 900; font-size: 1.4rem; padding: 14px 40px; border: 0; border-radius: 20px;
            color: #fff; background: #16a34a; box-shadow: 0 7px 0 #15803d; cursor: pointer; }`;
        document.head.appendChild(css);
      }
      const sound = (name) => { try { SoundFX[name](); } catch (e) {} };

      function start() {
        style();
        const pool = LESSON_EMOJIS.filter(e => e !== lastTarget);
        const target = pool[Math.floor(Math.random() * pool.length)];
        lastTarget = target;
        const others = LESSON_EMOJIS.filter(e => e !== target);
        let lives = cfg.lives, caught = 0, count = 0;
        box = document.createElement('div');
        box.id = 'quest';
        box.innerHTML = `<div class="q-head"><span>🎯 Міні-квест! Лови тільки</span><span class="q-target">${target}</span>
            <span class="q-pill q-lives">❤️ <b class="q-score">${lives}</b></span><span class="q-pill">Спіймано: <b class="q-caught">0</b></span></div>
          <div class="q-field"></div>`;
        // Клацання по грі не доходять ні до слайда, ні до фонових смайликів
        box.addEventListener('pointerdown', (e) => e.stopPropagation());
        document.body.appendChild(box);
        const field = box.querySelector('.q-field');
        const livesEl = box.querySelector('.q-lives');

        // +1 / −1 життя з малюнком: «+❤️» або «−💔»
        const change = (d, x, y) => {
          if (!game) return;
          lives += d;
          box.querySelector('.q-score').textContent = lives;
          livesEl.classList.remove('up', 'down');
          void livesEl.offsetWidth;
          livesEl.classList.add(d > 0 ? 'up' : 'down');
          sound(d > 0 ? 'pop' : 'error');
          const p = document.createElement('div');
          p.className = 'q-plus' + (d > 0 ? '' : ' minus');
          p.textContent = d > 0 ? '+❤️' : '−💔';
          p.style.left = x + 'px';
          p.style.top = y + 'px';
          field.appendChild(p);
          setTimeout(() => p.remove(), 800);
          if (d < 0) { field.classList.add('bad'); setTimeout(() => field.classList.remove('bad'), 200); }
          if (lives <= 0) over();
        };

        function over() {
          clearTimeout(game.spawn);
          game = null;
          field.innerHTML = '';
          const end = document.createElement('div');
          end.className = 'q-end';
          end.innerHTML = `<div style="font-size:3.5rem;">💔</div><div>Життя закінчились!<br>Ти спіймав(-ла) ${target}:</div>
            <div class="q-score-big">${caught}</div><button type="button" class="q-ok">👍 Готово</button>`;
          end.querySelector('.q-ok').onclick = () => { sound('click'); stop(); };
          field.style.display = 'flex';
          field.appendChild(end);
          sound('success');
        }

        const spawn = () => {
          if (!game) return;
          // вкладка схована — нові смайлики не накопичуються
          if (document.hidden) { game.spawn = setTimeout(spawn, 600); return; }
          // швидкість залежить від життів: 10 — звичайна, більше — швидше, менше — повільніше (від 0,6 до 2,2 раза)
          const k = Math.max(0.6, Math.min(2.2, lives / cfg.lives));
          const good = ++count % 3 === 1 || !others.length; // кожен третій — потрібний
          const b = document.createElement('button');
          b.type = 'button';
          b.tabIndex = -1;
          b.className = 'q-emo';
          b.textContent = good ? target : others[Math.floor(Math.random() * others.length)];
          b.style.left = (2 + Math.random() * 90) + '%';
          b.style.fontSize = (54 + Math.random() * 18) + 'px';
          b.style.animationDuration = ((4 + Math.random() * 2) / k) + 's';
          b.addEventListener('animationend', () => {
            // потрібний смайлик упав, а його не спіймали — теж мінус
            if (good && game) {
              const r = b.getBoundingClientRect(), f = field.getBoundingClientRect();
              change(-1, r.left - f.left + r.width / 2, f.height - 40);
            }
            b.remove();
          });
          b.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!game) return;
            const f = field.getBoundingClientRect();
            b.remove();
            if (good) { caught++; box.querySelector('.q-caught').textContent = caught; }
            change(good ? 1 : -1, e.clientX - f.left, e.clientY - f.top);
          });
          field.appendChild(b);
          if (game) game.spawn = setTimeout(spawn, 600 / k);
        };
        game = { spawn: 0 };
        spawn();
      }

      if (!isTeacher) {
        setInterval(() => {
          // Учитель перейшов далі (слайд чи крок) або урок змінив стан — гра прибирається
          const now = currentSlide + ':' + currentStep + ':' + LessonRun.run;
          if (now !== place) { place = now; stop(); }
          if (!allowed()) { stop(); return; }
          if (game || pending) return;
          const n = currentSlide;
          if (safeStorageGet(key(n), '') || !complete(active())) return;
          pending = setTimeout(() => {
            pending = null;
            if (!allowed() || currentSlide !== n || !complete(active())) return;
            safeStorageSet(key(n), '1');
            start();
          }, cfg.delayMin + Math.random() * (cfg.delayMax - cfg.delayMin));
        }, 300);
      }

      return { cfg, complete };
    })();
