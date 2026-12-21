    /* =====================================================================
       ТРЕНАЖЕР ДРУКУ — ЕКРАН УЧИТЕЛЯ
       ---------------------------------------------------------------------
       Почати / Пауза / Зупинити для всіх, завдання класу чи окремій дитині,
       таблиця наживо, звук, пари для змагань, командна гра.
       Стан (ctl) — retained і БЕЗ імен: діти позначені лише ідентифікатором комп’ютера.
       Тренажер не потрапляє в оцінювання уроку.
       ===================================================================== */
    var Teacher = (() => {
      const app = document.getElementById('app');
      const KEY = 'typ_t_' + CH;
      const LESSON_RUN = TP.get('run') || '';
      let ctl = null, hideTable = false, lastPub = 0, lastTotal = -1;
      const st = new Map();            // dev → останній статус
      const races = [];                // {id, members, lines, at, fins:{}, closed}
      const raceWins = {};             // dev → кількість перемог (лише для вчителя)
      const DOING = {
        name: '✍️ вводить ім’я', wait: '⏳ чекає', warm: '🔥 розминка', map: '🗺 на карті', ex: '⌨️ вправа', sum: '🎉 підсумок', fall: '🎈 падаючі літери',
        cpu: '🤖 перегони з комп’ютером', 'wait-race': '👫 чекає пару', race: '🏁 змагається', 'race-wait': '🏁 чекає друзів', replay: '🎬 повтор заїзду', team: '🤝 командна гра', end: '🏁 завершив(-ла)'
      };

      function load() {
        try { ctl = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { ctl = null; }
        if (!ctl) ctl = { ts: Date.now(), run: '', status: 'wait', g: G, task: { k: 'free', ts: 0 }, per: {}, sound: false, team: null };
        if (LESSON_RUN && ctl.run !== LESSON_RUN) {
          // нове проведення уроку — новий стан тренажера
          ctl = { ts: Date.now(), run: LESSON_RUN, status: 'run', g: G, task: { k: 'free', ts: 0 }, per: {}, sound: false, team: null };
        }
        // «Зробити поточним» у каталозі (setup=1) — нове проведення: учні починають з розминки
        if (!EMBED && TP.get('setup') === '1') ctl = { ts: Date.now(), run: 'r' + Date.now().toString(36), status: 'wait', g: G, task: { k: 'free', ts: 0 }, per: {}, sound: ctl.sound, team: null };
        if (EMBED && ctl.status === 'wait' && ctl.run) ctl.status = 'run';
      }
      function save() { try { localStorage.setItem(KEY, JSON.stringify(ctl)); } catch (e) {} }
      function publish() {
        ctl.ts = Math.max(Date.now(), (ctl.ts || 0) + 1);
        save();
        lastPub = Date.now();
        TTNet.pub('ctl', ctl, true);
      }
      const online = (s) => s && Date.now() - s.seen < 15000;
      const rows = () => [...st.values()].filter(s => s.run === ctl.run).sort((a, b) => String(a.name).localeCompare(String(b.name), 'uk'));

      /* ---------- Каркас ---------- */
      function render() {
        app.innerHTML = `<div class="tch">
          <header class="tt-top"><div class="tt-title">⌨️ Тренажер друку • ${GI.name} <small>екран учителя</small></div>
            <span class="t-status" id="tStatus"></span>
            <button class="btn btn-sm btn-ok" id="bStart">▶ Почати</button>
            <button class="btn btn-sm btn-warn" id="bPause">⏸ Пауза</button>
            <button class="btn btn-sm btn-red" id="bStop">⏹ Зупинити</button>
            <button class="btn btn-sm btn-soft" id="bSound"></button>
            ${EMBED ? '<button class="btn btn-sm" id="bBack">↩ Повернутися до уроку</button>' : ''}
          </header>
          <div class="tch-body">
            <div class="tch-side">
              <div class="panel"><h3>📌 Завдання класу</h3>
                <label>Що роблять діти:</label>
                <select id="tKind"><option value="free">Вільна робота (діти обирають самі)</option><option value="ex">Вправи рівня</option>
                  <option value="fall">Гра «Падаючі літери»</option><option value="cpu">Перегони з комп’ютером</option><option value="hard">Мої важкі клавіші</option></select>
                <label>Рівень:</label>
                <select id="tLv"><option value="0">За розминкою (сам підбирається)</option>${GI.levels.map((L, i) => `<option value="${i + 1}">${i + 1}. ${ttEsc(L.t)}</option>`).join('')}</select>
                <button class="btn btn-sm" id="bTask">📌 Дати завдання класу</button>
                <p id="tTaskNow"></p></div>
              <div class="panel"><h3>👫 Змагання з однокласниками</h3>
                <p id="rWant"></p>
                <button class="btn btn-sm btn-warn" id="bPairs">🏁 Скласти пари й почати</button>
                <div id="rList"></div></div>
              <div class="panel"><h3>🤝 Командна гра класу</h3>
                <label>Мета — літер для всього класу:</label>
                <input type="number" id="tGoal" min="20" step="10" data-lang="any">
                <div class="row" style="justify-content:flex-start"><button class="btn btn-sm btn-ok" id="bTeam">🤝 Почати</button><button class="btn btn-sm btn-red" id="bTeamStop">⏹ Завершити</button></div>
                <p id="tTeam"></p></div>
              ${EMBED ? '' : '<div class="panel"><h3>🔁 Проведення</h3><p>Нове проведення починає все з нуля (розминка, рівні).</p><button class="btn btn-sm btn-soft" id="bNew">🔁 Нове проведення</button></div>'}
            </div>
            <div class="panel" style="min-width:0">
              <div class="row" style="justify-content:space-between"><h3 id="tCount">Учні</h3><button class="btn btn-sm btn-soft" id="bHide">🙈 Сховати таблицю</button></div>
              <div id="tTable"></div>
              <p>Тренажер не ставить оцінок і не потрапляє в таблицю оцінок уроку. Імена бачите лише ви.</p></div>
          </div></div>`;
        const on = (id, f) => { const b = document.getElementById(id); if (b) b.onclick = (e) => { f(e); b.blur(); }; };
        on('bStart', () => { if (!ctl.run) ctl.run = 'r' + Date.now().toString(36); ctl.status = 'run'; publish(); paint(); });
        on('bPause', () => { if (ctl.status !== 'run' && ctl.status !== 'pause') return; ctl.status = ctl.status === 'pause' ? 'run' : 'pause'; publish(); paint(); });
        on('bStop', () => { if (!confirm('Зупинити тренажер для всіх? Діти побачать свої досягнення.')) return; ctl.status = 'stop'; if (ctl.team) ctl.team.on = false; publish(); paint(); });
        on('bSound', () => { ctl.sound = !ctl.sound; publish(); paint(); });
        on('bBack', () => { try { parent.postMessage({ typ: 'close' }, '*'); } catch (e) {} });
        on('bNew', () => { if (!confirm('Почати нове проведення? Розминка й рівні в учнів почнуться з нуля.')) return; ctl.run = 'r' + Date.now().toString(36); ctl.status = 'run'; ctl.per = {}; ctl.team = null; ctl.task = { k: 'free', ts: Date.now() }; st.clear(); publish(); paint(); });
        on('bTask', () => { ctl.task = { k: document.getElementById('tKind').value, lv: +document.getElementById('tLv').value || 0, ts: Date.now() }; publish(); paint(); });
        on('bPairs', makeRaces);
        on('bTeam', () => {
          const goal = Math.max(20, +document.getElementById('tGoal').value || suggestGoal());
          ctl.team = { id: 'm' + Date.now().toString(36), on: true, goal, total: 0 }; lastTotal = 0; publish(); paint();
        });
        on('bTeamStop', () => { if (ctl.team) { ctl.team.on = false; publish(); paint(); } });
        on('bHide', () => { hideTable = !hideTable; paint(); });
        document.getElementById('tGoal').value = suggestGoal();
        document.getElementById('tKind').value = ctl.task.k || 'free';
        document.getElementById('tLv').value = ctl.task.lv || 0;
        paint();
      }
      function suggestGoal() {
        const r = rows().filter(online);
        const n = Math.max(1, r.length);
        const avg = r.length ? r.reduce((s, x) => s + (x.pace || GI.min), 0) / r.length : GI.min;
        return Math.max(50, Math.round(n * Math.max(GI.min, avg) * 3 / 10) * 10);
      }
      const TASKS = (t) => {
        if (!t || !t.k || t.k === 'free') return t && t.lv ? `Вільна робота з рівня ${t.lv}` : 'Вільна робота';
        return { ex: 'Вправи рівня ' + (t.lv || 'за розминкою'), fall: 'Падаючі літери', cpu: 'Перегони з комп’ютером', hard: 'Мої важкі клавіші' }[t.k] || t.k;
      };

      function paint() {
        const S = { wait: ['⏳ Не запущено', ''], run: ['🟢 Працює', 'run'], pause: ['⏸ Пауза', 'pause'], stop: ['⏹ Зупинено', ''] }[ctl.status] || ['', ''];
        const ts = document.getElementById('tStatus');
        if (!ts) return;
        ts.textContent = S[0]; ts.className = 't-status ' + S[1];
        document.getElementById('bSound').textContent = ctl.sound ? '🔊 Звук: увімк.' : '🔇 Звук: вимк.';
        document.getElementById('bPause').textContent = ctl.status === 'pause' ? '▶ Продовжити' : '⏸ Пауза';
        document.getElementById('bStart').textContent = ctl.status === 'stop' ? '▶ Продовжити' : '▶ Почати';
        document.getElementById('tTaskNow').innerHTML = `Зараз: <b>${TASKS(ctl.task)}</b>`;
        const R = rows();
        const want = R.filter(s => online(s) && s.race === 'want' && !s.raceId);
        document.getElementById('rWant').innerHTML = want.length ? `Готові змагатися: <b>${want.length}</b> — ${want.map(s => ttEsc(s.name)).join(', ')}` : 'Поки ніхто не обрав «Позмагатися з однокласниками».';
        document.getElementById('bPairs').disabled = !want.length;
        document.getElementById('rList').innerHTML = races.filter(r => !r.closed).map(r => `<div class="row" style="justify-content:space-between;gap:6px">
            <span>🏁 ${r.members.map(m => `${r.fins[m.dev] ? '✅' : '⌨️'} ${ttEsc(m.name)}`).join(' • ')}</span>
            <button class="btn btn-sm btn-soft" data-end="${r.id}">Завершити заїзд</button></div>`).join('');
        document.querySelectorAll('[data-end]').forEach(b => b.onclick = () => endRace(b.dataset.end));
        const T = ctl.team;
        document.getElementById('tTeam').innerHTML = T ? `${T.on ? '🟢 Іде' : '⏹ Завершено'}: зібрано <b>${T.total}</b> з <b>${T.goal}</b>${T.total >= T.goal ? ' — мету досягнуто! 🏰' : ''}` : 'Учні разом набирають літери до спільної мети.';
        const n = R.filter(online).length;
        document.getElementById('tCount').textContent = `Учні онлайн: ${n}`;
        const box = document.getElementById('tTable');
        if (box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
        document.getElementById('bHide').textContent = hideTable ? '👁 Показати таблицю' : '🙈 Сховати таблицю';
        if (hideTable) { box.innerHTML = '<p>Таблицю сховано (наприклад, коли екран на проєкторі).</p>'; return; }
        if (!R.length) { box.innerHTML = `<p>${ctl.run ? 'Учні з’являться тут, щойно відкриють тренажер.' : 'Натисніть «▶ Почати», щоб учні могли працювати.'}</p>`; return; }
        const opt = (v, t, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`;
        box.innerHTML = `<table class="tt-tab"><tr><th>№</th><th>Учень</th><th>Зараз</th><th>Рівень</th><th>зн/хв</th><th>Точність</th><th>Покращення</th><th>⭐</th><th>🏁</th><th>Завдання</th></tr>
          ${R.map((s, i) => {
            const on = online(s), idle = on && s.idle > 60 && !['wait', 'end', 'race-wait', 'replay', 'sum', 'map', 'wait-race'].includes(s.doing);
            const p = ctl.per[s.dev] || {};
            const cur = p.k ? (p.k === 'ex' ? 'ex' + p.lv : p.k) : '';
            const imp = s.base && s.best ? s.best - s.base : null;
            return `<tr class="${on ? (idle ? 'idle' : '') : 'off'}"><td>${i + 1}</td>
              <td><span class="dot ${on ? (idle ? 'idle' : 'on') : ''}"></span>${ttEsc(s.name)}</td>
              <td>${on ? (DOING[s.doing] || ttEsc(s.doing)) + (s.ex && s.doing === 'ex' ? `: ${ttEsc(s.ex)}` : '') + (idle ? '<br>⚠️ Можливо, потрібна допомога' : '') : 'немає зв’язку'}</td>
              <td>${s.lv || '—'}</td><td>${s.cpm || '—'}</td><td>${s.cpm ? s.acc + '%' : '—'}</td>
              <td>${imp != null ? `<span class="${imp > 0 ? 'up' : ''}">${imp > 0 ? '+' : ''}${imp}</span>` : '—'}</td><td>${s.stars || 0}</td><td>${raceWins[s.dev] ? '🏆'.repeat(Math.min(3, raceWins[s.dev])) : ''}</td>
              <td><select data-dev="${ttEsc(s.dev)}">${opt('', 'як у класу', cur)}${opt('free', 'вільна робота', cur)}${GI.levels.map((L, j) => opt('ex' + (j + 1), 'рівень ' + (j + 1), cur)).join('')}
                ${opt('fall', 'падаючі літери', cur)}${opt('cpu', 'з комп’ютером', cur)}${opt('hard', 'важкі клавіші', cur)}</select></td></tr>`;
          }).join('')}</table>`;
        box.querySelectorAll('select[data-dev]').forEach(sel => sel.onchange = () => {
          const v = sel.value, d = sel.dataset.dev;
          if (!v) delete ctl.per[d];
          else ctl.per[d] = v.startsWith('ex') ? { k: 'ex', lv: +v.slice(2), ts: Date.now() } : { k: v, ts: Date.now() };
          publish();
        });
      }

      /* ---------- Змагання ---------- */
      function makeRaces() {
        const want = rows().filter(s => online(s) && s.race === 'want' && !s.raceId);
        if (!want.length) return;
        const groups = TT.makePairs(want.map(s => s.dev), Date.now());
        groups.forEach(g => {
          const members = g.map(d => { const s = st.get(d); return { dev: d, name: s.name, pace: s.pace || GI.min }; });
          const lv = Math.max(1, Math.min(...g.map(d => st.get(d).lv || 1)));
          const ex = TT.exercisesOf(G, lv);
          const k = ex[ex.length - 1].kind;
          const lines = TT.makeLines(G, lv, k === 'text' ? 'sent' : k, Date.now() % 100000 + g.length).slice(0, 2);
          const r = { id: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), members, lines, at: Date.now(), fins: {}, closed: false, solo: g.length < 2 };
          races.push(r);
          sendRace(r);
          g.forEach(d => { st.get(d).race = ''; });
        });
        paint();
      }
      function sendRace(r) { TTNet.pub('race', { id: r.id, members: r.members, lines: r.lines, solo: r.solo || undefined }); }
      function endRace(id) {
        const r = races.find(x => x.id === id);
        if (!r) return;
        r.closed = true;
        TTNet.pub('endrace', { id });
        paint();
      }
      function onFin(m) {
        if (!m) return;
        const r = races.find(x => x.id === m.id);
        if (!r || r.fins[m.dev]) return;
        r.fins[m.dev] = m;
        if (r.members.every(x => r.fins[x.dev])) {
          r.closed = true;
          const w = TT.raceWinner(Object.values(r.fins).map(f => ({ id: f.dev, ms: f.ms, errors: f.errors })));
          if (w) (w.draw ? w.ids : [w.id]).forEach(d => { raceWins[d] = (raceWins[d] || 0) + 1; });
        }
        paint();
      }
      // Пари ще не підтвердили (статус без raceId) — надіслати ще раз; заїзд, що триває 4 хв — закрити
      function raceTick() {
        races.forEach(r => {
          if (r.closed || r.solo) return;
          const acked = r.members.every(m => { const s = st.get(m.dev); return s && s.raceId === r.id; });
          if (!acked && Date.now() - r.at < 30000) sendRace(r);
          const gone = r.members.some(m => { const s = st.get(m.dev); return !r.fins[m.dev] && (!s || Date.now() - s.seen > 20000); });
          if (Date.now() - r.at > 240000 || (gone && Date.now() - r.at > 20000)) endRace(r.id);
        });
      }

      /* ---------- Командна гра: підсумок класу ---------- */
      function teamTick() {
        const T = ctl.team;
        if (!T || !T.on) return;
        const total = [...st.values()].filter(s => s.teamId === T.id).reduce((a, s) => a + (s.team || 0), 0);
        if (total !== lastTotal && Date.now() - lastPub > 2500) { T.total = total; lastTotal = total; publish(); paint(); }
      }

      function start() {
        load();
        TTNet.start(CH, ['st/+', 'fin/+'], (sub, m) => {
          if (sub.startsWith('st/')) {
            if (!m || !m.dev) return;
            m.seen = Date.now();
            m.name = String(m.name || '').slice(0, 40);
            // дані з публічного брокера: числа — лише числа, рядки — лише відомі значення
            ['lv', 'cpm', 'acc', 'base', 'best', 'stars', 'idle', 'team', 'pace'].forEach(k => { m[k] = Math.max(0, Math.round(+m[k] || 0)); });
            if (!DOING[m.doing]) m.doing = 'wait';
            m.race = m.race === 'want' ? 'want' : '';
            m.ex = String(m.ex || '').slice(0, 60); m.raceId = String(m.raceId || ''); m.teamId = String(m.teamId || ''); m.run = String(m.run || '');
            const prev = st.get(m.dev);
            // учень щойно отримав пару — не повертаємо його в чергу
            if (prev && prev.race === '' && m.race === 'want' && races.some(r => !r.closed && r.members.some(x => x.dev === m.dev) && Date.now() - r.at < 8000)) m.race = '';
            st.set(m.dev, m);
          } else if (sub.startsWith('fin/')) onFin(m);
        });
        TTNet.onConnect(() => publish());
        render();
        if (ctl.run) publish();
        setInterval(() => { if (Date.now() - lastPub > 10000 && ctl.run) publish(); }, 2000);
        setInterval(() => { raceTick(); teamTick(); }, 2000);
        setInterval(paint, 2000);
      }
      return { start };
    })();
