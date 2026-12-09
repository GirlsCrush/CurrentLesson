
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
