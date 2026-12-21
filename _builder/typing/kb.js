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
        const FINGERS = ['L5', 'L4', 'L3', 'L2', 'R2', 'R3', 'R4', 'R5'];
        const HOMEK = { L5: 'KeyA', L4: 'KeyS', L3: 'KeyD', L2: 'KeyF', R2: 'KeyJ', R3: 'KeyK', R4: 'KeyL', R5: 'Semicolon' };

        function center(code) {
          const el = keyEl(code), b = wrap.getBoundingClientRect(), r = el.getBoundingClientRect();
          return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height, top: r.top - b.top };
        }
        const n = (v) => v.toFixed(1);
        // Руки як у RapidTyping: напівпрозорі, лежать на клавіатурі, кінчики пальців — на ФІВА / ОЛДЖ, великі — на пробілі.
        // Потрібний палець підсвічується, а вся його рука плавно зсувається, щоб цей палець став над потрібною клавішею.
        // Одна ліва рука в «клавішах» (1 = відстань між клавішами; x=0 — мізинець, y=0 — верх середнього пальця),
        // права — її дзеркальне відображення.
        const TIP = 0.34;   // де «подушечка» пальця (центр клавіші) від верху середнього пальця
        const HAND = (() => {
          // довгі тонкі пальці, трохи розставлені віялом (поворот навколо кінчика — кінчик лишається над клавішею)
          const F = [['5', 0, 0.2, 0.56, -13], ['4', 1, 0.04, 0.62, -5], ['3', 2, 0, 0.64, 1], ['2', 3, 0.1, 0.64, 8]];   // палець, x, верх, ширина, нахил
          const fingers = F.map(([k, x, y, w, a]) => ({ k,
            rect: `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${2.05 - y}" rx="${w / 2}" transform="rotate(${a} ${x} ${y + w / 2})"/>` }));
          const tw = 0.6, tl = 1.15;
          const thumb = `<rect x="${3.3 - tw / 2}" y="1.6" width="${tw}" height="${tl}" rx="${tw / 2}" transform="rotate(-32 3.3 1.6)"/>`;
          // долоня йде вниз за край клавіатури (обрізається, як зап’ястя на картинці RapidTyping)
          const palm = '<path d="M 0.05 1.55 L 3.45 1.55 C 3.6 2.1 3.45 2.7 3.2 3.6 L 0.7 3.6 C 0.5 2.8 0.0 2.2 0.05 1.55 Z"/>';
          return { fingers, thumb, palm };
        })();
        const hands = {};
        function layout() {
          if (!wrap.getClientRects().length) return;
          const b = wrap.getBoundingClientRect();
          svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
          svg.setAttribute('width', b.width); svg.setAttribute('height', b.height);
          const pitch = center('KeyS').x - center('KeyA').x;
          const homeY = center('KeyF').y;
          const hand = (side) => {
            const fg = (k) => side + k;
            const shapes = (cls) => HAND.fingers.map(f => `<g class="${cls}" data-f="${fg(f.k)}">${f.rect}</g>`).join('') +
              `<g class="${cls}" data-f="T">${HAND.thumb}</g>`;
            // обвідка всього → заливка пальців → заливка долоні (ховає шви); прозорість — на всю руку разом
            return `<g class="hand" data-side="${side}"><g class="h-out">${shapes('o')}<g class="o">${HAND.palm}</g></g>` +
              `<g class="h-fill">${shapes('s')}<g class="s palm">${HAND.palm}</g></g></g>`;
          };
          svg.innerHTML = hand('L') + hand('R');
          svg.querySelectorAll('.o rect, .o path').forEach(e => e.setAttribute('vector-effect', 'non-scaling-stroke'));
          ['L', 'R'].forEach(side => {
            hands[side] = { el: svg.querySelector(`.hand[data-side="${side}"]`), s: side === 'L' ? 1 : -1,
              x: center(side === 'L' ? 'KeyA' : 'Semicolon').x, y: homeY - TIP * pitch };
          });
          geo = { pitch };
          draw(true);
        }
        function draw(instant) {
          if (!geo) return;
          const need = curTarget;
          const act = new Set(), move = { L: [0, 0], R: [0, 0] };
          const shiftTo = (f, code) => {
            if (!f || f === 'T' || !HOMEK[f]) return;
            const a = center(HOMEK[f]), c = center(code);
            move[f[0]] = [c.x - a.x, c.y - a.y];
          };
          if (need) {
            act.add(need.finger); shiftTo(need.finger, need.code);
            if (need.shiftCode) { const sf = TT.FINGER[need.shiftCode]; act.add(sf); shiftTo(sf, need.shiftCode); }
          }
          ['L', 'R'].forEach(side => {
            const h = hands[side]; if (!h || !h.el) return;
            const [dx, dy] = move[side];
            h.el.style.transition = instant ? 'none' : '';
            h.el.style.transform = `translate(${n(h.x + dx)}px, ${n(h.y + dy)}px) scale(${n(h.s * geo.pitch)}, ${n(geo.pitch)})`;
          });
          svg.querySelectorAll('[data-f]').forEach(g => g.classList.toggle('on', act.has(g.dataset.f)));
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
