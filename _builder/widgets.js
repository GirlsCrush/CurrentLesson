
    /* =====================================================================
       6. СПІЛЬНІ ІНТЕРАКТИВНІ ВІДЖЕТИ (для всіх уроків)
       ===================================================================== */
    const $id = (id) => document.getElementById(id);
    // Порівняння введеної відповіді БЕЗ строгості: регістр (А/а), зайві пробіли й різні апострофи
    // (' ’ ʼ `) не важать. Використовувати в КОЖНІЙ перевірці введеного тексту.
    const normText = (s) => String(s == null ? '' : s).replace(/[’ʼ`‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
    const sameText = (a, b) => normText(a) === normText(b);
    function shuffleArr(arr) {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    }

    // --- Чек-лист готовності ---
    function toggleMission(el) {
      el.classList.toggle('done');
      SoundFX.click();
      const box = el.closest('.mission-box');
      const total = box.querySelectorAll('.mission-item').length;
      const done = box.querySelectorAll('.mission-item.done').length;
      const st = box.querySelector('.mission-status');
      if (done === total) {
        SoundFX.success();
        st.innerHTML = '🎉 Усі готові! Тисни «Далі ➡»!';
        st.style.color = '#059669';
      } else {
        st.textContent = `Виконано: ${done} з ${total}`;
        st.style.color = '#4f46e5';
      }
    }

    // --- Картки, що перевертаються ---
    function flipCard(card) {
      card.classList.toggle('flipped');
      SoundFX.click();
    }

    // --- Плитка з поясненням "Чому?" ---
    function openTile(tile) {
      if (tile.classList.contains('open')) return;
      tile.classList.add('open');
      SoundFX.success();
    }

    // --- Кнопка-відповідь (data-answer) ---
    function reveal(btn) {
      if (btn.classList.contains('revealed')) return;
      btn.classList.add('revealed');
      btn.innerHTML = btn.dataset.answer;
      SoundFX.success();
    }

    // --- Покрокове розкриття (.step всередині контейнера) ---
    function revealStep(btn, containerId) {
      const next = document.querySelector(`#${containerId} .step:not(.shown)`);
      if (next) { next.classList.add('shown'); SoundFX.pop(); }
      if (!document.querySelector(`#${containerId} .step:not(.shown)`)) {
        btn.disabled = true;
        btn.textContent = '✅ Усе розкрито!';
      }
    }

    // --- Завдання на оцінку: під завданням — перелік того, що було обрано невірно ---
    // Елемент, поставлений правильно лише з другої спроби, стає зеленим (бал за нього не дається),
    // а помилка записується сюди: «“Мишка” → “Програми” — невірно».
    function errList(root) {
      const box = document.createElement('div');
      box.className = 'lr-errs';
      box.hidden = true;
      box.innerHTML = '<b>❌ Обрано невірно:</b> <span></span>';
      root.appendChild(box);
      const seen = new Set();
      return (text) => {
        if (seen.has(text)) return;
        seen.add(text);
        const it = document.createElement('span');
        it.className = 'lr-err';
        it.textContent = text;
        box.querySelector('span').appendChild(it);
        box.hidden = false;
      };
    }
    const plain = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim();

    // --- Вікторина з одним правильним варіантом ---
    function makeQuiz(id, questions, opts = {}) {
      const root = $id(id);
      root.classList.add('quiz-box');
      root.dataset.qtask = '1'; delete root.dataset.qdone; // для міні-квесту (quest.js)
      // Завдання на оцінку: одна спроба на кожне питання, «пройти ще раз» — лише в учителя
      const T = LessonRun.begin(id, questions.length, opts, () => makeQuiz(id, questions, opts));
      if (T === 'locked') { root.dataset.qdone = '1'; return; }
      const exam = !!T;
      let i = 0, score = 0;
      const wrongs = [];
      function render() {
        if (i >= questions.length) {
          if (T) T.done();
          root.dataset.qdone = '1';
          const again = !exam || T.teacher;
          root.innerHTML = `<div class="quiz-done"><div style="font-size:3.5rem;">🏆</div>
            <div>${exam ? 'Завдання виконано! Правильних відповідей' : 'Молодці! З першої спроби'}: <b>${score} з ${questions.length}</b></div>
            ${again ? '<button class="btn btn-secondary">🔄 Пройти ще раз</button>' : ''}</div>`;
          if (exam && wrongs.length) {
            const add = errList(root.querySelector('.quiz-done'));
            wrongs.forEach(add);
          }
          if (again) root.querySelector('button').onclick = () => { SoundFX.click(); makeQuiz(id, questions, opts); };
          launchFireworksBurst(false);
          return;
        }
        const q = questions[i];
        let firstTry = true, locked = false;
        root.innerHTML = `
          <span class="feedback-pill" style="background:#e0e7ff;color:#3730a3;">${opts.label || 'Питання'} ${i + 1} з ${questions.length}</span>
          ${q.emoji ? `<div class="quiz-emoji">${q.emoji}</div>` : ''}
          <div class="quiz-q">${q.q}</div>
          <div class="quiz-opts"></div>
          <div class="quiz-fb"></div>`;
        const box = root.querySelector('.quiz-opts');
        const fb = root.querySelector('.quiz-fb');
        const options = opts.options || q.options;
        options.forEach((o, k) => {
          const b = document.createElement('button');
          b.className = 'opt-btn' + (opts.big ? ' big' : '');
          b.innerHTML = o;
          b.onclick = () => {
            if (locked) return;
            if (exam) {
              locked = true;
              const ok = k === q.correct;
              box.querySelectorAll('.opt-btn').forEach((x, kk) => { x.disabled = true; if (kk === q.correct) x.classList.add('correct'); });
              if (ok) { score++; SoundFX.success(); } else {
                b.classList.add('wrong'); SoundFX.error();
                wrongs.push(`${opts.label || 'Питання'} ${i + 1}: «${plain(b)}»`);
              }
              T.point(ok);
              fb.className = 'quiz-fb ' + (ok ? 'ok' : 'bad');
              fb.innerHTML = (ok ? '✅ ' + (q.explain || 'Правильно!') : '❌ Неправильно. Правильну відповідь позначено зеленим.') + '<br>';
              const nx = document.createElement('button');
              nx.className = 'btn btn-primary';
              nx.textContent = i + 1 < questions.length ? 'Наступне ➡' : 'Результат 🏆';
              nx.onclick = () => { i++; SoundFX.click(); render(); };
              fb.appendChild(nx);
              return;
            }
            if (k === q.correct) {
              locked = true;
              b.classList.add('correct');
              if (firstTry) score++;
              SoundFX.success();
              fb.className = 'quiz-fb ok';
              fb.innerHTML = '✅ ' + (q.explain || 'Правильно!') + '<br>';
              const nx = document.createElement('button');
              nx.className = 'btn btn-primary';
              nx.textContent = i + 1 < questions.length ? 'Наступне ➡' : 'Результат 🏆';
              nx.onclick = () => { i++; SoundFX.click(); render(); };
              fb.appendChild(nx);
            } else {
              firstTry = false;
              b.classList.add('wrong');
              b.disabled = true;
              SoundFX.error();
              fb.className = 'quiz-fb bad';
              fb.innerHTML = '🤔 ' + (q.hint || 'Подумай ще раз!');
            }
          };
          box.appendChild(b);
        });
      }
      render();
    }

    // --- Сортування по кошиках: натисни картку, потім кошик ---
    function makeSorter(id, items, buckets, opts = {}) {
      const root = $id(id);
      root.dataset.qtask = '1'; delete root.dataset.qdone;
      const T = LessonRun.begin(id, items.length, opts, () => makeSorter(id, items, buckets, opts));
      if (T === 'locked') { root.dataset.qdone = '1'; return; }
      const exam = !!T, canRestart = !exam || T.teacher;
      let active = null, placed = 0, firstOk = 0;
      root.innerHTML = `<div class="sort-pool"></div>
        <div class="sort-buckets" style="grid-template-columns:repeat(${buckets.length},1fr);margin-top:12px;"></div>
        <div class="sort-status" style="margin-top:10px;"><span class="st"></span>${canRestart ? '<button class="btn btn-sm btn-secondary">🔄 Спочатку</button>' : ''}</div>`;
      const pool = root.querySelector('.sort-pool');
      const bw = root.querySelector('.sort-buckets');
      const st = root.querySelector('.st');
      if (canRestart) root.querySelector('.sort-status button').onclick = () => { SoundFX.click(); makeSorter(id, items, buckets, opts); };
      const upd = () => { st.textContent = `Розкладено: ${placed} з ${items.length}`; };
      const addErr = exam ? errList(root) : null;
      shuffleArr(items).forEach(it => {
        const b = document.createElement('button');
        b.className = 'word-chip';
        b.innerHTML = it.t;
        b.dataset.b = it.b;
        b.onclick = (e) => {
          e.stopPropagation();
          if (b.classList.contains('placed')) return;
          SoundFX.click();
          pool.querySelectorAll('.word-chip').forEach(c => c.classList.remove('picked'));
          b.classList.add('picked');
          active = b;
        };
        pool.appendChild(b);
      });
      buckets.forEach(bk => {
        const d = document.createElement('div');
        d.className = 'sort-bucket2';
        d.style.background = bk.bg;
        d.style.borderColor = bk.border;
        d.innerHTML = `<div class="bucket-title" style="color:${bk.color}">${bk.label}</div><div class="bucket-items"></div>`;
        d.onclick = () => {
          if (!active) { st.textContent = '👆 Спочатку натисни на картку зверху!'; return; }
          if (active.dataset.b === bk.id) {
            SoundFX.success();
            active.classList.remove('picked');
            active.classList.add('placed');
            d.querySelector('.bucket-items').appendChild(active);
            if (T && !active.dataset.miss) { firstOk++; T.point(true); }
            active = null;
            placed++;
            upd();
            if (placed === items.length) {
              root.dataset.qdone = '1';
              st.textContent = exam ? `🎉 Готово! З першого разу правильно: ${firstOk} з ${items.length}` : '🎉 Усе розкладено правильно!';
              if (T) T.done();
              launchFireworksBurst(false);
            }
          } else {
            SoundFX.error();
            const a = active;
            if (T && !a.dataset.miss) { a.dataset.miss = '1'; a.classList.add('missed'); T.point(false); }
            if (addErr) addErr(`«${plain(a)}» → «${plain(d.querySelector('.bucket-title'))}»`);
            a.classList.add('shake');
            setTimeout(() => a.classList.remove('shake'), 420);
          }
        };
        bw.appendChild(d);
      });
      upd();
    }

    // --- Сцена: знайди об'єкти / порушення ---
    function makeScene(id, spots, opts = {}) {
      const root = $id(id);
      const fb = $id(opts.fb);
      const counter = $id(opts.counter);
      const need = spots.filter(s => s.target !== false).length;
      let found = 0;
      root.querySelectorAll('.hotspot').forEach(h => h.remove());
      root.dataset.qtask = '1'; delete root.dataset.qdone;
      const upd = () => { if (counter) counter.textContent = `${opts.counterText || 'Знайдено'}: ${found} / ${need}`; };
      spots.forEach(s => {
        const b = document.createElement('button');
        b.className = 'hotspot';
        b.style.left = s.x + '%';
        b.style.top = s.y + '%';
        if (s.size) b.style.fontSize = s.size;
        b.innerHTML = s.e;
        b.onclick = () => {
          if (fb) fb.innerHTML = s.msg || '';
          if (s.target === false) { SoundFX.click(); b.classList.add('good'); return; }
          if (b.dataset.done) return;
          b.dataset.done = 1;
          b.classList.add(opts.mode === 'good' ? 'good' : opts.mode === 'remove' ? 'removed' : 'found');
          if (s.label) b.insertAdjacentHTML('beforeend', `<span class="lbl">${s.label}</span>`);
          found++;
          SoundFX.success();
          upd();
          if (found === need) {
            root.dataset.qdone = '1';
            launchFireworksBurst(false);
            if (opts.onDone) opts.onDone();
          }
        };
        root.appendChild(b);
      });
      upd();
    }

    // --- Загадка-слово з полями для літер ---
    function buildRiddle(containerId, word, onSolved) {
      const box = $id(containerId);
      box.innerHTML = '';
      box.dataset.qtask = '1'; delete box.dataset.qdone;
      const letters = word.split('');
      const inputs = [];
      let solved = false;
      letters.forEach((ch, idx) => {
        const inp = document.createElement('input');
        inp.className = 'letter-input';
        inp.maxLength = 1;
        inp.addEventListener('input', () => {
          const val = (inp.value || '').trim().toUpperCase();
          if (val === ch) {
            inp.classList.remove('bad');
            inp.classList.add('ok');
            SoundFX.click();
            if (inputs[idx + 1]) inputs[idx + 1].focus();
            if (!solved && inputs.every((el, i) => (el.value || '').trim().toUpperCase() === letters[i])) {
              solved = true;
              box.dataset.qdone = '1';
              SoundFX.success();
              if (onSolved) onSolved();
            }
          } else if (val) {
            inp.classList.add('bad');
            SoundFX.error();
          } else {
            inp.classList.remove('bad', 'ok');
          }
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace' && !inp.value && inputs[idx - 1]) inputs[idx - 1].focus();
        });
        inputs.push(inp);
        box.appendChild(inp);
      });
      return {
        showAnswer() {
          inputs.forEach((el, i) => { el.value = letters[i]; el.classList.remove('bad'); el.classList.add('ok'); });
          box.dataset.qdone = '1';
          if (!solved) { solved = true; SoundFX.success(); if (onSolved) onSolved(); }
        }
      };
    }

    // --- Фізкультхвилинка: таймер ---
    let timerTotal = 60, timerSec = 60, timerInterval = null, timerOnTick = null;
    function updateTimerUI() {
      $id('timerText').textContent = timerSec;
      $id('timerCircle').style.setProperty('--deg', Math.round((timerSec / timerTotal) * 360) + 'deg');
    }
    function startBreakTimer() {
      if (timerInterval) return;
      SoundFX.click();
      timerInterval = setInterval(() => {
        if (timerSec > 0) {
          timerSec--;
          updateTimerUI();
          if (timerOnTick) timerOnTick(timerSec);
          if (timerSec <= 3 && timerSec > 0) SoundFX.tick();
        } else {
          pauseBreakTimer();
          SoundFX.success();
          launchFireworksBurst(false);
        }
      }, 1000);
    }
    function pauseBreakTimer() {
      if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    }
    function resetBreakTimer() {
      pauseBreakTimer();
      timerSec = timerTotal;
      updateTimerUI();
      SoundFX.click();
    }

    // --- Вкладки на слайді (кнопки з data-tab) ---
    function showTab(btn, groupId, tabId) {
      SoundFX.click();
      btn.parentElement.querySelectorAll('[data-tabbtn]').forEach(b => b.className = 'btn btn-sm btn-secondary');
      btn.className = 'btn btn-sm btn-primary';
      document.querySelectorAll(`#${groupId} [data-tab]`).forEach(t => t.style.display = t.dataset.tab === tabId ? '' : 'none');
    }

    // --- Малювалка ---
    let dCtx = null, drawing = false, brushColor = '#4f46e5', drawCanvas = null;
    function initDraw(canvasId, templateFn) {
      drawCanvas = $id(canvasId);
      if (!drawCanvas) return;
      dCtx = drawCanvas.getContext('2d');
      clearDrawCanvas(true);
      if (templateFn) templateFn(dCtx, drawCanvas);
      const pos = (e) => {
        const r = drawCanvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) * drawCanvas.width / r.width, y: (e.clientY - r.top) * drawCanvas.height / r.height };
      };
      drawCanvas.addEventListener('pointerdown', (e) => { drawing = true; const p = pos(e); dCtx.beginPath(); dCtx.moveTo(p.x, p.y); });
      drawCanvas.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        const p = pos(e);
        dCtx.lineTo(p.x, p.y);
        dCtx.strokeStyle = brushColor;
        dCtx.lineWidth = 6;
        dCtx.lineCap = 'round';
        dCtx.lineJoin = 'round';
        dCtx.stroke();
      });
      window.addEventListener('pointerup', () => { drawing = false; });
    }
    function setBrushColor(col, dot) {
      brushColor = col;
      SoundFX.click();
      document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
      if (dot) dot.classList.add('active');
    }
    function stampSticker(text) {
      if (!dCtx) return;
      SoundFX.pop();
      dCtx.save();
      dCtx.font = '900 40px Nunito, "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      dCtx.fillStyle = brushColor;
      dCtx.fillText(text, 30 + Math.random() * (drawCanvas.width - 110), 50 + Math.random() * (drawCanvas.height - 70));
      dCtx.restore();
    }
    function clearDrawCanvas(silent) {
      if (!dCtx) return;
      if (!silent) SoundFX.click();
      dCtx.fillStyle = '#ffffff';
      dCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
    }
    function downloadDrawing(name) {
      SoundFX.success();
      try {
        const a = document.createElement('a');
        a.download = (name || 'malyunok') + '.png';
        a.href = drawCanvas.toDataURL('image/png');
        a.click();
      } catch (e) {}
    }

    // --- Рефлексія ---
    function pickReflection(btn, label) {
      SoundFX.success();
      btn.parentElement.querySelectorAll('.btn').forEach(b => b.classList.remove('btn-success'));
      btn.classList.add('btn-success');
      $id('reflectionReply').textContent = `Дякуємо! «${label}» 🌟 Ти чудово попрацював(-ла) на уроці!`;
      launchFireworksBurst(false);
    }

    // --- Розстав кроки по порядку: натискай кроки в правильній послідовності ---
    function makeOrder(id, steps, opts = {}) {
      const root = $id(id);
      root.dataset.qtask = '1'; delete root.dataset.qdone;
      const T = LessonRun.begin(id, steps.length, opts, () => makeOrder(id, steps, opts));
      if (T === 'locked') { root.dataset.qdone = '1'; return; }
      const canRestart = !T || T.teacher;
      let next = 0, miss = false;
      root.innerHTML = `<div class="order-list"></div><div class="sort-pool order-pool" style="margin-top:12px;"></div>
        <div class="sort-status" style="margin-top:10px;"><span class="st"></span>${canRestart ? '<button class="btn btn-sm btn-secondary">🔄 Спочатку</button>' : ''}</div>`;
      const list = root.querySelector('.order-list');
      const pool = root.querySelector('.order-pool');
      const st = root.querySelector('.st');
      if (canRestart) root.querySelector('.sort-status button').onclick = () => { SoundFX.click(); makeOrder(id, steps, opts); };
      const upd = () => { st.textContent = next < steps.length ? `Який крок №${next + 1}? Натисни на нього!` : '🎉 Усе по порядку!'; };
      const addErr = T ? errList(root) : null;
      steps.forEach((t, i) => {
        const slot = document.createElement('div');
        slot.className = 'order-slot';
        slot.innerHTML = `<span class="order-num">${i + 1}</span><span class="order-text">…</span>`;
        list.appendChild(slot);
      });
      shuffleArr(steps.map((t, i) => ({ t, i }))).forEach(it => {
        const b = document.createElement('button');
        b.className = 'word-chip';
        b.innerHTML = it.t;
        b.onclick = () => {
          if (it.i === next) {
            SoundFX.success();
            const slot = list.children[next];
            slot.classList.add('filled');
            slot.querySelector('.order-text').innerHTML = it.t;
            if (T) { T.point(!miss); if (miss) slot.classList.add('missed'); }
            miss = false;
            b.remove();
            next++;
            upd();
            if (next === steps.length) { root.dataset.qdone = '1'; if (T) T.done(); launchFireworksBurst(false); if (opts.onDone) opts.onDone(); }
          } else {
            SoundFX.error();
            miss = true;
            if (addErr) addErr(`крок №${next + 1}: «${plain(b)}»`);
            b.classList.add('shake');
            setTimeout(() => b.classList.remove('shake'), 420);
          }
        };
        pool.appendChild(b);
      });
      upd();
    }

    // --- Питання з вибором (замість кнопки «Відповідь»): учень сам обирає варіант ---
    // <div class="tile choice-q" data-opts="A|B|C|D" data-correct="2" data-explain="..."><span class="ttl">Питання</span></div>
    // Неправильний варіант — червоний, можна пробувати ще; правильний — зелений + пояснення. Не на оцінку.
    function makeChoices(root = document) {
      root.querySelectorAll('.choice-q[data-opts]').forEach(q => {
        if (q.dataset.built) return;
        q.dataset.built = '1';
        q.dataset.qtask = '1'; delete q.dataset.qdone;
        const opts = q.dataset.opts.split('|'), ok = +q.dataset.correct;
        const en = /5c-klas/.test(location.pathname);
        const box = document.createElement('div');
        box.className = 'choice-opts' + (opts.some(o => o.length > 26) ? ' long' : '');
        const fb = document.createElement('div'); fb.className = 'choice-fb';
        opts.forEach((o, k) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'choice-btn'; b.innerHTML = o;
          b.onclick = () => {
            if (q.dataset.qdone || b.classList.contains('wrong')) return;
            if (k === ok) {
              b.classList.add('right'); q.dataset.qdone = '1'; q.classList.add('solved');
              box.querySelectorAll('.choice-btn').forEach(x => { x.disabled = true; });
              SoundFX.success();
              const ex = q.dataset.explain || '', same = normText(ex.replace(/[^\p{L}\p{N} ]/gu, '')) === normText(b.textContent.replace(/[^\p{L}\p{N} ]/gu, ''));
              fb.className = 'choice-fb ok'; fb.innerHTML = '✅ ' + (ex && !same ? ex : (en ? 'Correct!' : 'Правильно!'));
            } else {
              b.classList.add('wrong'); SoundFX.error();
              b.innerHTML = '❌ ' + b.innerHTML; b.title = en ? 'Try again!' : 'Подумай ще раз!';
            }
          };
          box.appendChild(b);
        });
        q.append(box, fb);
      });
    }
    makeChoices();

    // --- Редактор MakeCode усередині уроку (5-С). Вантажиться лише після натискання кнопки ---
    // <div class="mc-task" id="T"><div class="mc-side">умова…</div><div class="mc-embed"><div class="mc-ph">
    //   <button class="btn btn-primary" onclick="mcOpen('T')">▶ Open MakeCode here</button></div></div></div>
    function mcOpen(id) {
      const t = $id(id), box = t.querySelector('.mc-embed');
      if (!box.querySelector('iframe')) {
        SoundFX.click();
        box.innerHTML = `<div class="mc-bar"><b>🌐 makecode.microbit.org</b>
          <button class="btn btn-sm btn-secondary" onclick="mcFull('${id}')">⛶ Full screen</button></div>
          <iframe src="https://makecode.microbit.org/?nosandbox=1#editor" allow="usb; clipboard-read; clipboard-write" title="MakeCode"></iframe>`;
      }
    }
    function mcFull(id) {
      const t = $id(id), on = t.classList.toggle('full');
      SoundFX.click();
      const b = t.querySelector('.mc-bar .btn'); if (b) b.textContent = on ? '✕ Exit full screen' : '⛶ Full screen';
    }

    // --- Міні-Paint (2 клас): makePaint(id, {tools, sizes, shapeMode, undo, save, w, h, onAct}) ---
    // tools: pen brush eraser fill line rect oval tri — інструменти; sizes — кнопки товщини; shapeMode — «Контур / Заливка»;
    // undo — кнопка «↶ Скасувати»; save — поле «Ім’я файлу» + «💾 Зберегти»; onAct(подія, дані) — для автоперевірки завдань.
    // Shift під час малювання: пряма горизонтальна/вертикальна лінія, квадрат, коло. Слайд із canvas — без міні-квесту.
    function makePaint(id, opts = {}) {
      const root = $id(id);
      const TOOLS = { pen: ['✏️', 'Олівець'], brush: ['🖌️', 'Пензель'], eraser: ['🧽', 'Гумка'], fill: ['🪣', 'Заливка'],
        line: ['╱', 'Лінія'], rect: ['▭', 'Прямокутник'], oval: ['◯', 'Овал'], tri: ['△', 'Трикутник'],
        spray: ['💨', 'Розпилювач'], pick: ['💧', 'Вибір кольорів'] };
      const COLS = ['#111827', '#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#92400e', '#ffffff'];
      const tools = opts.tools || ['pen', 'brush', 'fill', 'eraser'];
      const W = opts.w || 900, H = opts.h || 300;
      let tool = tools[0], color = COLS[0], size = 4, mode = 'stroke', down = false, start = null, snap = null, shift = false;
      const hist = [];
      root.classList.add('pw', 'mp');
      root.innerHTML = `<div class="pw-title"><span class="qa">💾 ↶</span><span class="ttl mp-name">Без назви — Paint</span><span>➖ ▢ ✖</span></div>
        <div class="pw-ribbon">
          <div class="pw-group"><div class="row mp-tools"></div><div class="cap">Інструменти</div></div>
          ${opts.sizes ? '<div class="pw-group"><div class="row mp-sizes"></div><div class="cap">Товщина</div></div>' : ''}
          ${opts.shapeMode ? '<div class="pw-group"><div class="row mp-mode"></div><div class="cap">Фігура</div></div>' : ''}
          <div class="pw-group"><div class="row mp-cols"></div><div class="cap">Колір</div></div>
          <div class="pw-group" style="border:0;justify-content:center;"><div class="row mp-acts"></div></div>
        </div>
        <div class="pw-work"><canvas width="${W}" height="${H}"></canvas></div>
        ${opts.save ? `<div class="mp-save"><b>💾 Ім’я файлу:</b><input type="text" maxlength="30" placeholder="Мій малюнок" data-lang="uk">
          <span class="mp-ext">.png</span><button class="btn btn-sm btn-primary">💾 Зберегти</button><span class="mp-fb"></span></div>` : ''}`;
      const cv = root.querySelector('canvas'), x = cv.getContext('2d');
      const act = (ev, d) => { if (opts.onAct) opts.onAct(ev, d || {}); };
      const group = (sel, items, mk) => { const box = root.querySelector(sel); items.forEach((it, i) => {
        const b = document.createElement('button'); b.type = 'button'; mk(b, it, i);
        b.addEventListener('click', () => { SoundFX.click(); box.querySelectorAll('button').forEach(o => o.classList.remove('on')); b.classList.add('on'); });
        box.appendChild(b); }); };
      group('.mp-tools', tools, (b, k, i) => { b.className = 'pw-tool' + (i ? '' : ' on'); b.textContent = TOOLS[k][0]; b.title = TOOLS[k][1];
        b.onclick = () => { tool = k; act('tool', { tool: k }); }; });
      if (opts.sizes) group('.mp-sizes', [2, 4, 8, 14], (b, s, i) => { b.className = 'pw-tool mp-size' + (i === 1 ? ' on' : '');
        b.innerHTML = `<i style="height:${Math.max(2, s / 1.5)}px"></i>`; b.title = 'Товщина ' + (i + 1); b.onclick = () => { size = s; act('size', { size: s, n: i + 1 }); }; });
      if (opts.shapeMode) group('.mp-mode', [['stroke', '▢', 'Лише контур'], ['fill', '■', 'Контур і заливка']], (b, m, i) => {
        b.className = 'pw-tool' + (i ? '' : ' on'); b.textContent = m[1]; b.title = m[2]; b.onclick = () => { mode = m[0]; act('mode', { mode: m[0] }); }; });
      group('.mp-cols', COLS, (b, c, i) => { b.className = 'pw-col' + (i ? '' : ' on'); b.style.background = c; b.title = 'Колір';
        b.onclick = () => { color = c; act('color', { color: c }); }; });
      const acts = root.querySelector('.mp-acts');
      const abtn = (t, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-sm ' + cls; b.textContent = t; b.onclick = fn; acts.appendChild(b); };
      if (opts.undo) abtn('↶ Скасувати', 'btn-accent', () => { if (!hist.length) return; x.putImageData(hist.pop(), 0, 0); SoundFX.click(); act('undo'); });
      abtn('🗑 Очистити', 'btn-secondary', () => { push(); clear(); SoundFX.click(); act('clear'); });
      function clear() { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); }
      function push() { hist.push(x.getImageData(0, 0, W, H)); if (hist.length > 30) hist.shift(); }
      clear();
      if (opts.init) opts.init(x, W, H);
      if (opts.save) {
        const inp = root.querySelector('.mp-save input'), fb = root.querySelector('.mp-fb');
        root.querySelector('.mp-save .btn').onclick = () => {
          const n = inp.value.trim();
          if (!n) { SoundFX.error(); fb.className = 'mp-fb bad'; fb.textContent = '✍️ Спершу введи ім’я файлу!'; inp.focus(); return; }
          if (/[\\/:*?"<>|]/.test(n)) { SoundFX.error(); fb.className = 'mp-fb bad'; fb.textContent = 'У імені не можна писати \\ / : * ? " < > |'; return; }
          const a = document.createElement('a'); a.download = n + '.png'; a.href = cv.toDataURL('image/png'); a.click();
          root.querySelector('.mp-name').textContent = n + '.png — Paint';
          SoundFX.success(); fb.className = 'mp-fb ok'; fb.textContent = `✅ Збережено: ${n}.png`; act('save', { name: n });
        };
      }
      function fillAt(px, py) {
        const img = x.getImageData(0, 0, W, H), d = img.data, i0 = (py * W + px) * 4, t = [d[i0], d[i0 + 1], d[i0 + 2]];
        const f = [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
        if (Math.abs(t[0] - f[0]) + Math.abs(t[1] - f[1]) + Math.abs(t[2] - f[2]) < 10) return false;
        const same = (i) => Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) < 60;
        const st = [[px, py]];
        while (st.length) {
          let [cx, cy] = st.pop();
          while (cx >= 0 && same((cy * W + cx) * 4)) cx--;
          cx++; let up = false, dn = false;
          while (cx < W && same((cy * W + cx) * 4)) {
            const i = (cy * W + cx) * 4; d[i] = f[0]; d[i + 1] = f[1]; d[i + 2] = f[2]; d[i + 3] = 255;
            if (cy > 0) { const s = same(((cy - 1) * W + cx) * 4); if (s && !up) { st.push([cx, cy - 1]); up = true; } else if (!s) up = false; }
            if (cy < H - 1) { const s = same(((cy + 1) * W + cx) * 4); if (s && !dn) { st.push([cx, cy + 1]); dn = true; } else if (!s) dn = false; }
            cx++;
          }
        }
        x.putImageData(img, 0, 0); return true;
      }
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) * W / r.width), Math.round((e.clientY - r.top) * H / r.height)]; };
      const SHAPES = ['line', 'rect', 'oval', 'tri'];
      function shape(ex, ey) {
        let [sx, sy] = start, dx = ex - sx, dy = ey - sy;
        if (shift) {
          if (tool === 'line') { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
          else { const m = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * m; dy = Math.sign(dy || 1) * m; }
        }
        x.beginPath(); x.lineWidth = size; x.strokeStyle = color; x.fillStyle = color; x.lineCap = x.lineJoin = 'round';
        if (tool === 'line') { x.moveTo(sx, sy); x.lineTo(sx + dx, sy + dy); x.stroke(); return { dx, dy }; }
        if (tool === 'rect') x.rect(sx, sy, dx, dy);
        else if (tool === 'oval') x.ellipse(sx + dx / 2, sy + dy / 2, Math.abs(dx) / 2, Math.abs(dy) / 2, 0, 0, Math.PI * 2);
        else { x.moveTo(sx + dx / 2, sy); x.lineTo(sx + dx, sy + dy); x.lineTo(sx, sy + dy); x.closePath(); }
        if (mode === 'fill') { x.globalAlpha = .35; x.fill(); x.globalAlpha = 1; }
        x.stroke(); return { dx, dy };
      }
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault(); shift = e.shiftKey; const [px, py] = pos(e);
        if (tool === 'fill') { push(); if (fillAt(px, py)) { SoundFX.pop(); act('fill', { color, px, py }); } else hist.pop(); return; }
        if (tool === 'pick') {
          const d = x.getImageData(px, py, 1, 1).data; color = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
          root.querySelectorAll('.mp-cols button').forEach(o => o.classList.remove('on')); root.querySelector('.mp-cols').style.boxShadow = `0 0 0 4px ${color}`;
          SoundFX.pop(); act('pick', { color }); return;
        }
        push(); down = true; start = [px, py];
        try { cv.setPointerCapture(e.pointerId); } catch (er) {}
        if (SHAPES.includes(tool)) { snap = x.getImageData(0, 0, W, H); return; }
        x.beginPath(); x.moveTo(px, py);
      });
      cv.addEventListener('pointermove', (e) => {
        if (!down) return; shift = e.shiftKey; const [px, py] = pos(e);
        if (SHAPES.includes(tool)) { x.putImageData(snap, 0, 0); shape(px, py); return; }
        if (tool === 'spray') { x.fillStyle = color; const R = size * 3 + 8; for (let i = 0; i < 26; i++) { const a = Math.random() * 7, r = R * Math.sqrt(Math.random()); x.fillRect(px + r * Math.cos(a), py + r * Math.sin(a), 2, 2); } return; }
        x.lineCap = x.lineJoin = 'round';
        x.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
        x.lineWidth = tool === 'pen' ? Math.max(2, size) : tool === 'brush' ? size * 3 + 6 : size * 4 + 12;
        x.lineTo(px, py); x.stroke();
      });
      const up = (e) => {
        if (!down) return; down = false;
        const [px, py] = pos(e);
        if (SHAPES.includes(tool)) { x.putImageData(snap, 0, 0); const r = shape(px, py); snap = null;
          if (Math.abs(r.dx) + Math.abs(r.dy) > 6) act('shape', { tool, color, size, mode, shift, straight: !r.dx || !r.dy, square: Math.abs(r.dx) === Math.abs(r.dy) });
          else hist.pop();
          return; }
        act('draw', { tool, color, size, len: Math.abs(px - start[0]) + Math.abs(py - start[1]) });
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', () => { down = false; snap = null; });
      return { canvas: cv, clear };
    }

    // Список завдань із автоперевіркою (для міні-Paint та інших тренажерів): taskList(id, [{k, t}]) → done(k)
    function taskList(id, tasks, onAll) {
      const root = $id(id); root.classList.add('task-list');
      root.innerHTML = tasks.map(t => `<div class="tl-item" data-k="${t.k}"><span class="ck">⬜</span><span>${t.t}</span></div>`).join('');
      const done = new Set();
      return { done(k) {
        if (done.has(k)) return; const el = root.querySelector(`[data-k="${k}"]`); if (!el) return;
        done.add(k); el.classList.add('ok'); el.querySelector('.ck').textContent = '✅'; SoundFX.success();
        if (done.size === tasks.length) { launchFireworksBurst(false); if (onAll) onAll(); }
      }, has: (k) => done.has(k) };
    }

    // --- Симулятор «Файл → Відкрити / Зберегти як / Вставлення → Зображення» ---
    // makeFileSim(id, {app, tabs, tab, items:[[k,'📂 Відкрити']], ok:['open'], wrongItem, dlgTitle, btn, mode:'pick'|'name',
    //   folders:{'Папка':[['Назва','🎄'],…]}, want:{folder, name}, sheet, docName, done(sheetEl, file)})
    // mode 'pick' — обрати файл у папці (відкрити, вставити); 'name' — обрати папку й ввести ім’я (зберегти).
    function makeFileSim(id, o) {
      const root = $id(id); root.classList.add('fsim');
      const tabs = (o.tabs || ['Файл', 'Основне', 'Вигляд']).map(t => t === o.tab
        ? `<button type="button" class="fs-tab">${t} ▾</button>` : `<span>${t}</span>`).join('');
      root.innerHTML = `<div class="pw-title"><span class="ttl fs-name">${o.docName || 'Без назви'} — ${o.app || 'Paint'}</span><span>➖ ▢ ✖</span></div>
        <div class="fs-tabs">${tabs}</div>
        <div class="fs-drop" hidden>${o.items.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join('')}</div>
        <div class="fs-sheet">${o.sheet || ''}</div>
        <div class="fs-dlg" hidden>
          <div class="fs-dt">${o.dlgTitle}<button type="button" class="fs-x" title="Скасувати">✖</button></div>
          <div class="fs-db"><div class="fs-folders"></div><div class="fs-files"><div class="fs-empty">👈 Обери папку</div></div></div>
          <div class="fs-bot"><b>Ім’я файлу:</b><input type="text" maxlength="30" ${o.mode === 'pick' ? 'readonly placeholder="клацни на файл"' : 'placeholder="введи ім’я"'}>
            <button type="button" class="btn btn-sm btn-primary fs-go">${o.btn}</button><button type="button" class="btn btn-sm btn-secondary fs-cancel">Скасувати</button></div>
        </div>
        <div class="fs-fb">👆 Почни з вкладки <b>${o.tab}</b></div>`;
      const q = (s) => root.querySelector(s), fb = q('.fs-fb'), drop = q('.fs-drop'), dlg = q('.fs-dlg'), inp = q('.fs-bot input');
      let folder = null, file = null, done = false;
      const say = (t, cls) => { fb.innerHTML = t; fb.className = 'fs-fb ' + (cls || ''); };
      q('.fs-tab').onclick = () => { if (done) return; SoundFX.click(); drop.hidden = !drop.hidden; if (!drop.hidden) say('👆 Тепер обери потрібну команду'); };
      drop.querySelectorAll('button').forEach(b => b.onclick = () => {
        drop.hidden = true;
        if (!o.ok.includes(b.dataset.k)) { SoundFX.error(); say('❌ ' + (o.wrongItem || 'Це інша команда. Спробуй ще!'), 'bad'); return; }
        SoundFX.click(); dlg.hidden = false; renderFolders(); say(o.mode === 'pick' ? '📂 Відкрий потрібну папку і клацни на файл' : '📂 Обери папку і введи ім’я файлу');
      });
      const close = () => { SoundFX.click(); dlg.hidden = true; say('👆 Почни знову з вкладки <b>' + o.tab + '</b>'); };
      q('.fs-x').onclick = close; q('.fs-cancel').onclick = close;
      function renderFolders() {
        const box = q('.fs-folders'); box.innerHTML = '';
        Object.keys(o.folders).forEach(f => { const b = document.createElement('button'); b.type = 'button';
          b.className = 'fs-fold' + (f === folder ? ' on' : ''); b.innerHTML = '📁 ' + f;
          b.onclick = () => { SoundFX.click(); folder = f; file = null; if (o.mode === 'pick') inp.value = ''; renderFolders(); renderFiles(); };
          box.appendChild(b); });
      }
      function renderFiles() {
        const box = q('.fs-files'); box.innerHTML = '';
        const list = o.folders[folder] || [];
        if (!list.length) box.innerHTML = '<div class="fs-empty">Папка порожня</div>';
        list.forEach(([n, e]) => { const b = document.createElement('button'); b.type = 'button';
          b.className = 'fs-file' + (file && file[0] === n ? ' on' : ''); b.innerHTML = `<span>${e}</span>${n}`;
          if (o.mode === 'pick') b.onclick = () => { SoundFX.click(); file = [n, e]; inp.value = n; renderFiles(); };
          else b.disabled = true;
          box.appendChild(b); });
      }
      q('.fs-go').onclick = () => {
        if (done) return;
        if (!folder) { SoundFX.error(); say('❌ Спершу обери папку зліва', 'bad'); return; }
        if (o.mode === 'pick') {
          if (!file) { SoundFX.error(); say('❌ Клацни на файл, щоб його виділити', 'bad'); return; }
          if (folder !== o.want.folder || !sameText(file[0], o.want.name)) { SoundFX.error(); say(`❌ Це «${file[0]}» з папки «${folder}». Потрібен інший файл!`, 'bad'); return; }
        } else {
          const n = inp.value.trim();
          if (!n) { SoundFX.error(); say('❌ Введи ім’я файлу', 'bad'); inp.focus(); return; }
          if (folder !== o.want.folder) { SoundFX.error(); say(`❌ Обрано папку «${folder}», а треба «${o.want.folder}»`, 'bad'); return; }
          if (!sameText(n, o.want.name)) { SoundFX.error(); say(`❌ Ім’я має бути «${o.want.name}»`, 'bad'); return; }
          file = [o.want.name, '🖼️']; o.folders[folder].push(file); renderFiles();
        }
        done = true; dlg.hidden = true; SoundFX.success();
        if (o.done) o.done(q('.fs-sheet'), file, q('.fs-name'));
        say('✅ ' + (o.okText || 'Готово!'), 'ok');
        launchFireworksBurst(false);
      };
      return { reset: () => makeFileSim(id, o) };
    }

    // --- Слайд не вміщається в екран → трохи зменшуємо його вміст (не менше 66 %); новий слайд починає зі 100 % ---
    (() => {
      const ZS = [.96, .92, .88, .84, .81, .78, .74, .7, .66];
      let last = null, busy = false;
      const over = (s) => s.scrollHeight - s.clientHeight > 2 || [...s.querySelectorAll('.slide-body')].some(b => b.scrollHeight - b.clientHeight > 2);
      const fit = () => {
        busy = false;
        const s = document.querySelector('.slide.active'), b = s && s.querySelector('.slide-body');
        if (!b || !s.clientHeight) return;
        if (s.querySelector('.task-intro')) { b.style.zoom = ''; last = null; return; } // картка «Прочитай завдання» підлаштовується сама
        if (s !== last) { b.style.zoom = ''; last = s; }
        let z = parseFloat(b.style.zoom) || 1;
        for (const k of ZS) { if (!over(s)) break; if (k < z) { z = k; b.style.zoom = k; } }
      };
      const ask = () => { if (!busy) { busy = true; requestAnimationFrame(fit); } };
      window.fitSlide = fit;
      new MutationObserver(ask).observe(document.querySelector('.slide').parentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
      addEventListener('resize', () => { last = null; ask(); });
      ask();
    })();
