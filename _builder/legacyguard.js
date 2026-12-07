
    /* =====================================================================
       КОНТРОЛЬ ВИХОДУ ДЛЯ СТАРИХ УРОКІВ (у них немає lessonrun.js)
       ---------------------------------------------------------------------
       Свій канал (BroadcastChannel + MQTT), рушій старого уроку не чіпає.
       Учитель раз на 10 с розсилає {run, on, unblock}; учень рахує виходи,
       лише поки ці повідомлення свіжі (урок справді ведуть). Оцінок у старих
       уроках немає: учитель бачить імена заблокованих і ставить 1 бал сам.
       ===================================================================== */
    (() => {
      let q;
      try { q = new URLSearchParams(location.search); } catch (e) { return; }
      const teacher = q.get('role') === 'teacher' || location.hash.toLowerCase().includes('teacher');
      if (q.get('preview') === '1') return; // «Переглянути» на учнів не впливає
      const base = location.origin + location.pathname.replace(/index\.html$/i, '');
      let h = 2166136261;
      for (let i = 0; i < base.length; i++) { h ^= base.charCodeAt(i); h = Math.imul(h, 16777619); }
      const TOPIC = 'informatyka_guard_' + (h >>> 0).toString(36);
      const get = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? fb : v; } catch (e) { return fb; } };
      const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

      const clients = [];
      let bc = null;
      function send(sub, data, retain) {
        try { if (bc) bc.postMessage({ sub, data }); } catch (e) {}
        const s = JSON.stringify(data);
        clients.forEach(c => { try { if (c.connected) c.publish(TOPIC + '/' + sub, s, { qos: 1, retain: !!retain }); } catch (e) {} });
      }
      // handle(під-топік, дані, свіже — не збережене на сервері)
      function connect(handle, subs, onConnect) {
        try { bc = new BroadcastChannel(TOPIC); bc.onmessage = (e) => handle(e.data.sub, e.data.data, true); } catch (e) {}
        const wait = setInterval(() => { // бібліотеку mqtt завантажує сам старий урок
          if (!window.mqtt || !window.mqtt.connect) return;
          clearInterval(wait);
          ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'].forEach(url => {
            try {
              const c = window.mqtt.connect(url, { clientId: 'g_' + Math.random().toString(36).slice(2, 10), clean: true, reconnectPeriod: 5000 });
              c.on('connect', () => { subs.forEach(s => c.subscribe(TOPIC + '/' + s, { qos: 1 })); if (onConnect) onConnect(); });
              c.on('message', (t, m, packet) => {
                try { handle(t.slice(TOPIC.length + 1).split('/')[0], JSON.parse(m.toString()), !(packet && packet.retain)); } catch (e) {}
              });
              c.on('error', () => {});
              clients.push(c);
            } catch (e) {}
          });
        }, 500);
      }

      if (teacher) {
        const KEY = TOPIC + '_t';
        let st = get(KEY, null);
        // «Зробити поточним»: спитати, для якого класу урок (порожньо — тестовий запуск)
        if (q.get('setup') === '1' && window.ClassMark) ClassMark.ask();
        if (q.get('setup') === '1' || !st || Date.now() - st.ts > 8 * 3600 * 1000) { // «Зробити поточним» — нове проведення
          st = { run: Date.now().toString(36), on: st ? st.on : true, unblock: 0, blocked: {}, exits: {}, ts: Date.now() };
        }
        st.exits = st.exits || {};
        const save = () => { st.ts = Date.now(); set(KEY, st); };
        const publish = () => send('state', { run: st.run, on: st.on, unblock: st.unblock }, true);
        save();

        const nav = document.querySelector('footer.bottom-nav, footer.bottombar');
        if (!nav) return;
        const css = document.createElement('style');
        css.textContent = `.aw-btn { flex-shrink: 0; border: 2px solid #fda4af; background: #fff; color: #be123c; border-radius: 12px; padding: 6px 12px;
          font-family: inherit; font-weight: 900; font-size: .88rem; cursor: pointer; white-space: nowrap; }
          .aw-btn.on { background: #fff1f2; border-color: #f43f5e; }`;
        document.head.appendChild(css);
        const mk = (id) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'aw-btn'; return b; };
        const toggle = mk('btnAway'), unblock = mk('btnUnblock');
        const names = () => Object.values(st.blocked);
        const exits = mk('btnExits');
        // Скільки разів виходив кожен учень (хто не виходив — у списку немає)
        const report = () => {
          const list = Object.values(st.exits).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
          return list.length ? 'Виходи з уроку:\n' + list.map(e => `${e.name} — ${e.t}`).join('\n') : 'Ніхто не виходив з уроку.';
        };
        window.legacyExits = report; // головна показує це на «Завершити урок»
        exits.onclick = () => { alert(report()); exits.blur(); };
        const draw = () => {
          exits.textContent = `📋 Виходи (${Object.keys(st.exits).length})`;
          toggle.textContent = `🚨 Контроль: ${st.on ? 'увімк.' : 'вимк.'}`;
          toggle.title = 'Попереджати учня, який виходить з вікна уроку, і блокувати. Вимкніть на практичну роботу в інших програмах.';
          toggle.classList.toggle('on', st.on);
          const list = names();
          unblock.style.display = list.length ? '' : 'none';
          unblock.textContent = `🔓 Розблокувати всіх (${list.length})`;
          unblock.title = 'Заблоковані: ' + list.join(', ');
        };
        toggle.onclick = () => { st.on = !st.on; save(); publish(); draw(); toggle.blur(); };
        unblock.onclick = () => {
          if (!confirm(`Заблоковані (оцінка 1 бал): ${names().join(', ')}.\n\nЗняти блокування з усіх?`)) return;
          st.unblock++;
          st.blocked = {};
          save(); publish(); draw();
        };
        const note = nav.querySelector('#btnNote');
        const ref = note ? note.nextSibling : nav.lastElementChild;
        nav.insertBefore(toggle, ref);
        nav.insertBefore(unblock, ref);
        nav.insertBefore(exits, ref);
        draw();

        connect((sub, d) => {
          if (sub === 'hello') { publish(); return; }
          if (sub !== 'exits' || !d || d.run !== st.run || !d.id) return;
          const name = String(d.name || '').trim() || '(без імені)';
          st.exits[d.id] = { name, t: Math.max(+d.t || 0, (st.exits[d.id] || {}).t || 0) };
          if (d.blocked && d.u === st.unblock) st.blocked[d.id] = name;
          save(); draw();
        }, ['hello', 'exits/+'], publish);
        setInterval(publish, 10000);
        publish();
        return;
      }

      /* ---------- Учень ---------- */
      const KEY = TOPIC + '_s';
      let st = null, fresh = 0, seen = 0;
      let dev = get('student_guard_id', '');
      if (!dev) { dev = 'd' + Math.random().toString(36).slice(2, 10); set('student_guard_id', dev); }
      const rec = () => {
        const r = get(KEY, null);
        return r && st && r.run === st.run ? r : { run: st && st.run, n: 0, u: st ? st.unblock : 0, t: 0 };
      };
      function report() {
        const r = rec();
        if (!st || !r.t) return;
        let name = '';
        try { name = localStorage.getItem('student_name') || ''; } catch (e) {}
        send('exits/' + dev, { run: st.run, id: dev, name, u: r.u, t: r.t, blocked: r.n > AwayGuard.LIMIT });
      }
      function draw() {
        const n = st ? rec().n : 0;
        AwayGuard.badge(st && st.on ? n : 0);
        if (n > AwayGuard.LIMIT) AwayGuard.show(n);
        else if (st && st.on && n > seen) AwayGuard.show(n, () => { seen = n; });
        else AwayGuard.hide();
      }
      let shown = '';
      connect((sub, d, live) => {
        if (sub !== 'state' || !d || !d.run) return;
        st = d;
        if (live) fresh = Date.now();
        const r = rec();
        if (r.u !== st.unblock) { // учитель зняв блокування: наступний вихід блокує знову
          if (r.n > AwayGuard.LIMIT) { r.n = AwayGuard.LIMIT; seen = 0; }
          r.u = st.unblock;
          set(KEY, r);
        }
        const key = [st.run, st.on, st.unblock, r.n].join();
        if (key !== shown) { shown = key; draw(); } // повторні повідомлення вікно не перемальовують
        report();
      }, ['state'], () => send('hello', {}));
      send('hello', {});
      AwayGuard.watch(() => {
        if (!st || !st.on || Date.now() - fresh > 35000) return;
        const r = rec();
        r.t = (r.t || 0) + 1;
        if (r.n <= AwayGuard.LIMIT) r.n++;
        r.u = st.unblock;
        set(KEY, r);
        shown = [st.run, st.on, st.unblock, r.n].join();
        draw();
        report();
      });
    })();
