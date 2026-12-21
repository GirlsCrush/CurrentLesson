    /* =====================================================================
       ТРЕНАЖЕР ДРУКУ — ЕКРАННА КЛАВІАТУРА З РУКАМИ, ЗВУК, САЛЮТ, ЗВ’ЯЗОК
       ===================================================================== */
    var TTKb = (() => {
      // Клавіатура: кольорові зони пальців, підсвічена наступна клавіша, контури рук
      function create(host, opts) {
        opts = opts || {};
        const wrap = document.createElement('div');
        wrap.className = 'kbw';
        const kb = document.createElement('div');
        kb.className = 'kb';
        TT.ROWS.forEach((row, ri) => {
          const r = document.createElement('div');
          r.className = 'kb-row';
          const items = ri === 4 ? [['_s', 4.5], ['Space', 6], ['_s', 4.5]] : row;
          items.forEach(([code, w]) => {
            const k = document.createElement('div');
            if (code === '_s') { k.className = 'kb-spacer'; k.style.flexGrow = w; r.appendChild(k); return; }
            k.className = 'key';
            k.dataset.code = code;
            k.style.flexGrow = w;
            const m = TT.UK[code];
            const f = TT.FINGER[code];
            if (code in TT.LABELS) { k.classList.add('fn'); k.textContent = TT.LABELS[code]; }
            else if (typeof m === 'string') k.textContent = m.toUpperCase();
            else if (m) { k.innerHTML = `${m[1] !== m[0] && m[1] !== "'" ? `<small>${m[1]}</small>` : ''}${m[0]}`; }
            if (f && code !== 'Space' && !(code in TT.LABELS)) k.style.background = `var(--f-${f})`;
            if (code === 'Space') k.style.background = 'var(--f-T)';
            if (code === 'KeyF' || code === 'KeyJ') k.classList.add('bump');
            k.addEventListener('mousedown', (e) => { e.preventDefault(); if (opts.onTap) opts.onTap(code); });
            r.appendChild(k);
          });
          kb.appendChild(r);
        });
        wrap.appendChild(kb);
        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'hands');
        wrap.appendChild(svg);
        host.appendChild(wrap);

        const keyEl = (code) => kb.querySelector(`[data-code="${code}"]`);
        let geo = null, curTarget = null, shown = { kb: true, hands: true };
        const FINGERS = ['L5', 'L4', 'L3', 'L2', 'T', 'R2', 'R3', 'R4', 'R5'];
        const paths = {}, edges = {}, tips = {};
        let palmL, palmR;

        function center(code) {
          const el = keyEl(code), b = wrap.getBoundingClientRect(), r = el.getBoundingClientRect();
          return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height };
        }
        function layout() {
          if (!wrap.getClientRects().length) return;
          const b = wrap.getBoundingClientRect();
          svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
          svg.setAttribute('width', b.width); svg.setAttribute('height', b.height);
          const u = center('KeyF').w;
          const bottom = b.height + u * 0.9;
          geo = {
            u,
            // основа кожного пальця (на долоні)
            base: {
              L5: { x: center('KeyA').x + u * 0.55, y: bottom - u * 0.55 }, L4: { x: center('KeyS').x + u * 0.55, y: bottom - u * 0.75 },
              L3: { x: center('KeyD').x + u * 0.5, y: bottom - u * 0.8 }, L2: { x: center('KeyF').x + u * 0.35, y: bottom - u * 0.7 },
              T: { x: center('KeyG').x + u * 0.2, y: bottom - u * 0.05 },
              R2: { x: center('KeyJ').x - u * 0.35, y: bottom - u * 0.7 }, R3: { x: center('KeyK').x - u * 0.5, y: bottom - u * 0.8 },
              R4: { x: center('KeyL').x - u * 0.55, y: bottom - u * 0.75 }, R5: { x: center('Semicolon').x - u * 0.55, y: bottom - u * 0.55 }
            }
          };
          if (!svg.firstChild) {
            palmL = document.createElementNS(svgNS, 'ellipse'); palmL.setAttribute('class', 'palm');
            palmR = document.createElementNS(svgNS, 'ellipse'); palmR.setAttribute('class', 'palm');
            svg.appendChild(palmL); svg.appendChild(palmR);
            FINGERS.forEach(f => {
              edges[f] = document.createElementNS(svgNS, 'path'); edges[f].setAttribute('class', 'fg-edge');
              paths[f] = document.createElementNS(svgNS, 'path'); paths[f].setAttribute('class', 'fg');
              tips[f] = document.createElementNS(svgNS, 'circle'); tips[f].setAttribute('class', 'tip');
              svg.appendChild(edges[f]); svg.appendChild(paths[f]); svg.appendChild(tips[f]);
            });
          }
          const pl = { x: (center('KeyS').x + center('KeyF').x) / 2 + u * 0.4, y: bottom + u * 0.25 };
          const pr = { x: (center('KeyJ').x + center('KeyL').x) / 2 - u * 0.4, y: bottom + u * 0.25 };
          [[palmL, pl], [palmR, pr]].forEach(([e, p]) => { e.setAttribute('cx', p.x); e.setAttribute('cy', p.y); e.setAttribute('rx', u * 2.3); e.setAttribute('ry', u * 1.1); });
          FINGERS.forEach(f => {
            const wdt = f === 'T' ? u * 0.5 : f.endsWith('5') ? u * 0.4 : u * 0.46;
            paths[f].style.strokeWidth = wdt; edges[f].style.strokeWidth = wdt + 3;
          });
          draw();
        }
        // Кінчик пальця: на клавіші, але трохи нижче центру, щоб не закривати літеру
        function tipFor(f, code) {
          const c = center(code);
          return { x: c.x, y: c.y + c.h * 0.42 };
        }
        function draw() {
          if (!geo) return;
          const need = curTarget;
          FINGERS.forEach(f => {
            let code = TT.HOME[f];
            if (need && need.finger === f) code = need.code;
            if (need && need.shiftCode && TT.FINGER[need.shiftCode] === f) code = need.shiftCode;
            const b = geo.base[f], t = tipFor(f, code);
            const d = `path("M ${b.x.toFixed(1)} ${b.y.toFixed(1)} L ${t.x.toFixed(1)} ${t.y.toFixed(1)}")`;
            paths[f].style.d = d; edges[f].style.d = d;
            const on = need && (need.finger === f || (need.shiftCode && TT.FINGER[need.shiftCode] === f));
            paths[f].classList.toggle('on', !!on); edges[f].classList.toggle('on', !!on);
            const c = center(code);
            tips[f].setAttribute('cx', c.x); tips[f].setAttribute('cy', c.y); tips[f].setAttribute('r', c.h * 0.62);
            tips[f].classList.toggle('on', !!on);
          });
        }
        // Показати, яку клавішу натискати далі (ch — символ або null)
        function target(ch) {
          kb.querySelectorAll('.need, .need-shift').forEach(k => k.classList.remove('need', 'need-shift'));
          curTarget = ch == null ? null : TT.keyFor(ch);
          if (curTarget) {
            const k = keyEl(curTarget.code); if (k) k.classList.add('need');
            if (curTarget.shiftCode) { const s = keyEl(curTarget.shiftCode); if (s) s.classList.add('need-shift'); }
          }
          draw();
          return curTarget;
        }
        function flash(code, bad) {
          const k = keyEl(code);
          if (!k) return;
          k.classList.add(bad ? 'miss' : 'hit');
          setTimeout(() => k.classList.remove('hit', 'miss'), bad ? 260 : 120);
        }
        function show(what, on) {
          shown[what] = on;
          if (what === 'kb') { kb.style.visibility = on ? '' : 'hidden'; svg.style.display = on && shown.hands ? '' : 'none'; }
          if (what === 'hands') svg.style.display = on && shown.kb ? '' : 'none';
        }
        const ro = new ResizeObserver(() => layout());
        ro.observe(wrap);
        requestAnimationFrame(layout);
        return { el: wrap, target, flash, show, layout, get shown() { return shown; } };
      }
      return { create };
    })();

    /* ---------- Звук: короткі звуки без музики (типово вимкнені, вмикає вчитель) ---------- */
    var TTSound = (() => {
      let ctx = null, teacherOn = false, localOff = false;
      function tone(f, d, type, vol) {
        if (!teacherOn || localOff) return;
        try {
          ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
          if (ctx.state === 'suspended') ctx.resume();
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = type || 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(vol || 0.06, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d);
          o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d);
        } catch (e) {}
      }
      return {
        key: () => tone(660, 0.05, 'triangle', 0.04),
        err: () => tone(180, 0.12, 'square', 0.03),
        ok: () => { tone(523, 0.12); setTimeout(() => tone(784, 0.18), 110); },
        set teacher(v) { teacherOn = !!v; }, get teacher() { return teacherOn; },
        set local(v) { localOff = !v; }, get local() { return !localOff; }
      };
    })();

    /* ---------- Салют ---------- */
    var TTFx = (() => {
      let cv = null, parts = [], raf = 0;
      function burst(n) {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; document.body.appendChild(cv); }
        cv.width = innerWidth; cv.height = innerHeight;
        const cols = ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#facc15'];
        for (let b = 0; b < (n || 3); b++) {
          const x = innerWidth * (0.2 + Math.random() * 0.6), y = innerHeight * (0.2 + Math.random() * 0.3);
          for (let i = 0; i < 40; i++) {
            const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5;
            parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 60 + Math.random() * 30, c: cols[(Math.random() * cols.length) | 0] });
          }
        }
        if (!raf) loop();
      }
      function loop() {
        const g = cv.getContext('2d');
        g.clearRect(0, 0, cv.width, cv.height);
        parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life--; g.fillStyle = p.c; g.globalAlpha = Math.max(0, p.life / 90); g.fillRect(p.x, p.y, 5, 5); });
        parts = parts.filter(p => p.life > 0);
        raf = parts.length ? requestAnimationFrame(loop) : 0;
        if (!raf) g.clearRect(0, 0, cv.width, cv.height);
      }
      return { burst };
    })();

    /* ---------- Зв’язок: усі MQTT-брокери одразу + BroadcastChannel, без дублікатів ---------- */
    var TTNet = (() => {
      const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
      function fnv(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
      let base = '', subs = [], handler = null, bc = null;
      const clients = [], seen = new Set(), seenQ = [];
      const listeners = [];
      function dedupe(m) {
        if (!m || !m._m) return true;
        if (seen.has(m._m)) return false;
        seen.add(m._m); seenQ.push(m._m);
        if (seenQ.length > 3000) seen.delete(seenQ.shift());
        return true;
      }
      function deliver(sub, m) { if (handler && dedupe(m)) try { handler(sub, m); } catch (e) { console.error(e); } }
      function start(channel, subscriptions, onMsg) {
        base = 'informatyka_typ_' + fnv(channel);
        subs = subscriptions; handler = onMsg;
        try { bc = new BroadcastChannel(base); bc.onmessage = (e) => { const d = e.data || {}; if (d.sub) deliver(d.sub, d.m); }; } catch (e) {}
        (function load(urls, i) {
          if (i >= urls.length) return;
          if (window.mqtt) return connect();
          const s = document.createElement('script');
          s.src = urls[i]; s.async = true;
          s.onload = connect; s.onerror = () => load(urls, i + 1);
          document.head.appendChild(s);
        })(['https://unpkg.com/mqtt@5/dist/mqtt.min.js', 'https://cdn.jsdelivr.net/npm/mqtt@5/dist/mqtt.min.js'], 0);
      }
      function connect() {
        if (!window.mqtt) return;
        BROKERS.forEach(url => {
          try {
            const c = window.mqtt.connect(url, { clientId: 'typ_' + Math.random().toString(36).slice(2, 10), clean: true, connectTimeout: 8000, reconnectPeriod: 5000 });
            c.on('connect', () => { subs.forEach(s => c.subscribe(base + '/' + s, { qos: 0 })); listeners.forEach(f => f()); });
            c.on('message', (t, msg) => {
              try { const s = msg.toString(); if (!s) return; deliver(t.slice(base.length + 1), JSON.parse(s)); } catch (e) {}
            });
            c.on('error', () => {});
            clients.push(c);
          } catch (e) {}
        });
      }
      // sub — підтема (ctl, st/<id>, race, fin/<id>), m — об’єкт; retain — лише без імен!
      function pub(sub, m, retain) {
        m = Object.assign({ _m: Math.random().toString(36).slice(2, 12) }, m);
        seen.add(m._m); seenQ.push(m._m);
        const s = JSON.stringify(m);
        try { if (bc) bc.postMessage({ sub, m }); } catch (e) {}
        clients.forEach(c => { try { if (c.connected) c.publish(base + '/' + sub, s, { qos: 0, retain: !!retain }); } catch (e) {} });
        return m;
      }
      const online = () => clients.some(c => c.connected);
      return { start, pub, online, onConnect: (f) => listeners.push(f), fnv };
    })();

    // Безпечний текст для HTML (дані з мережі — лише як текст)
    function ttEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
