
    /* =====================================================================
       ДЛЯ ЯКОГО КЛАСУ ПРОВОДИТЬСЯ УРОК (ClassMark) — лише вчитель
       ---------------------------------------------------------------------
       На першому екрані уроку (підготовка; у старих уроках — віконце після
       «Зробити поточним») учитель вписує клас, напр. «2-А». Порожньо —
       тестовий запуск, нічого не запам’ятовується. Вписаний клас додається в
       localStorage `lesson_classes` = { "2-klas/urok-12/": [{cls, ts}] },
       а головна вчителя показує на картці уроку шильдики «✅ 2-А».
       ===================================================================== */
    var ClassMark = (() => {
      const KEY = 'lesson_classes';
      const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
      const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 20);
      const here = () => { const m = location.pathname.match(/([\w-]+-klas\/urok-[\w-]+\/)/); return m ? m[1] : ''; };
      const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

      function list(path) { return read()[path || here()] || []; }

      // Записати проведення. Той самий клас того самого дня — один запис.
      function add(cls, path) {
        cls = norm(cls);
        path = path || here();
        if (!cls || !path) return;
        const all = read();
        const day = new Date().toDateString();
        const l = all[path] || [];
        if (l.some(r => r.cls === cls && new Date(r.ts).toDateString() === day)) return;
        l.push({ cls, ts: Date.now() });
        all[path] = l;
        try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
      }

      function remove(path, ts) {
        const all = read();
        all[path] = (all[path] || []).filter(r => r.ts !== ts);
        if (!all[path].length) delete all[path];
        try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
      }

      // Класи, для яких уже проводилися уроки цієї паралелі (для швидкого вибору)
      function known(path) {
        const pre = (path || here()).split('/')[0];
        const s = new Set();
        Object.entries(read()).forEach(([p, l]) => { if (p.split('/')[0] === pre) l.forEach(r => s.add(r.cls)); });
        return Array.from(s).sort((a, b) => a.localeCompare(b, 'uk'));
      }

      // Шильдики «✅ 2-А» для картки уроку на головній
      function badges(path) {
        const by = new Map();
        list(path).forEach(r => { if (!by.has(r.cls) || by.get(r.cls) < r.ts) by.set(r.cls, r.ts); });
        return Array.from(by.entries()).sort((a, b) => a[0].localeCompare(b[0], 'uk')).map(([c, ts]) => {
          const d = new Date(ts);
          const when = d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
          return `<span class="cm-badge" title="Проведено для ${esc(c)}: ${when}">✅ ${esc(c)}</span>`;
        }).join('');
      }

      function style() {
        if (document.getElementById('cmCss')) return;
        const css = document.createElement('style');
        css.id = 'cmCss';
        css.textContent = `
          .cm-box { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: #f0fdf4; border: 2.5px solid #86efac;
            border-radius: 16px; padding: 8px 14px; font-weight: 800; color: #14532d; }
          .cm-box.test { background: #fff7ed; border-color: #fdba74; color: #9a3412; }
          .cm-box label { font-size: 1.05rem; }
          .cm-input { font-family: inherit; font-weight: 900; font-size: 1.2rem; width: 120px; padding: 6px 10px; border: 2.5px solid #94a3b8;
            border-radius: 12px; text-align: center; color: #1e1b4b; background: #fff; }
          .cm-input:focus { outline: none; border-color: #6366f1; box-shadow: 0 0 0 3px #c7d2fe; }
          .cm-chip { font-family: inherit; font-weight: 800; font-size: .9rem; padding: 4px 10px; border-radius: 999px; border: 2px solid #a5b4fc;
            background: #fff; color: #3730a3; cursor: pointer; }
          .cm-note { font-size: .88rem; font-weight: 700; opacity: .85; }
          .cm-row { margin-top: 6px; font-size: .8rem; font-weight: 800; color: #166534; }
          .cm-badge { display: inline-block; margin: 2px 4px 0 0; padding: 2px 9px; border-radius: 999px; background: #dcfce7; border: 1.5px solid #4ade80;
            color: #166534; font-weight: 800; font-size: .78rem; white-space: nowrap; }
          .cm-modal { position: fixed; inset: 0; z-index: 10020; display: flex; align-items: center; justify-content: center;
            background: rgba(15, 23, 42, .45); font-family: Nunito, sans-serif; }
          .cm-card { background: #fff; border-radius: 24px; padding: 22px 26px; max-width: 560px; width: calc(100% - 32px);
            display: flex; flex-direction: column; gap: 14px; box-shadow: 0 20px 50px rgba(0, 0, 0, .25); }
          .cm-card h3 { margin: 0; font-weight: 900; color: #1e1b4b; font-size: 1.5rem; }
          .cm-card .cm-acts { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
          .cm-card .cm-acts button { font-family: inherit; font-weight: 900; font-size: 1.05rem; padding: 10px 18px; border-radius: 14px; border: 0; cursor: pointer; }
          .cm-ok { background: #16a34a; color: #fff; } .cm-skip { background: #e2e8f0; color: #334155; }`;
        document.head.appendChild(css);
      }

      // Поле «Для якого класу» (HTML) і його підключення. onChange(значення) — після кожної зміни.
      function fieldHtml(value) {
        style();
        const v = norm(value);
        return `<div class="cm-box${v ? '' : ' test'}">
          <label for="cmInput">🏫 Для якого класу цей урок?</label>
          <input id="cmInput" class="cm-input" data-lang="uk" maxlength="20" placeholder="2-А" value="${esc(v)}" autocomplete="off">
          ${known().filter(c => c !== v).map(c => `<button type="button" class="cm-chip" data-c="${esc(c)}">${esc(c)}</button>`).join('')}
          <span class="cm-note">${v ? 'Урок буде позначено на головній: ✅ ' + esc(v) : 'Порожньо — тестовий запуск (ніде не позначається)'}</span>
        </div>`;
      }
      function bind(root, onChange) {
        const inp = root.querySelector('#cmInput');
        if (!inp) return;
        const box = inp.closest('.cm-box');
        const note = box.querySelector('.cm-note');
        const upd = () => {
          const v = norm(inp.value);
          box.classList.toggle('test', !v);
          note.textContent = v ? 'Урок буде позначено на головній: ✅ ' + v : 'Порожньо — тестовий запуск (ніде не позначається)';
          onChange(v);
        };
        inp.addEventListener('input', upd);
        // Enter у полі не гортає слайди
        inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
        box.querySelectorAll('.cm-chip').forEach(b => b.onclick = () => { inp.value = b.dataset.c; upd(); });
      }

      // Старі уроки: окреме віконце, коли урок щойно зроблено поточним
      function ask() {
        style();
        const m = document.createElement('div');
        m.className = 'cm-modal';
        m.innerHTML = `<div class="cm-card"><h3>🧭 Початок уроку</h3>${fieldHtml('')}
          <div class="cm-acts"><button type="button" class="cm-skip">🧪 Тестовий запуск</button>
          <button type="button" class="cm-ok">✅ Почати урок</button></div></div>`;
        document.body.appendChild(m);
        let val = '';
        bind(m, (v) => { val = v; });
        const close = (save) => { if (save) add(val); m.remove(); };
        m.querySelector('.cm-ok').onclick = () => close(true);
        m.querySelector('.cm-skip').onclick = () => close(false);
        m.addEventListener('keydown', (e) => e.stopPropagation());
        setTimeout(() => { try { m.querySelector('#cmInput').focus(); } catch (e) {} }, 100);
      }

      return { norm, here, list, add, remove, known, badges, fieldHtml, bind, ask, style };
    })();
