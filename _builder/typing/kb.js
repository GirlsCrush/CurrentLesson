    /* =====================================================================
       ТРЕНАЖЕР ДРУКУ — ЕКРАННА КЛАВІАТУРА З РУКАМИ, ЗВУК, САЛЮТ, ЗВ’ЯЗОК
       ===================================================================== */
    var TTKb = (() => {
      // Клавіатура: кольорові зони пальців, підсвічена наступна клавіша, контури рук
      // Підпис клавіші, як на двомовній клавіатурі в класі: англійський символ — вгорі ліворуч, український — внизу праворуч
      const EN = { Backquote: '~', Digit1: '!', Digit2: '@', Digit3: '#', Digit4: '$', Digit5: '%', Digit6: '^', Digit7: '&', Digit8: '*',
        Digit9: '(', Digit0: ')', Minus: '_', Equal: '+', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'",
        Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\' };
      const esc = (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] || c;
      function label(code, m) {
        const en = EN[code] || (/^Key[A-Z]$/.test(code) ? code.slice(3) : '');
        if (typeof m === 'string') return `<span class="en">${esc(en)}</span><span class="ua">${m.toUpperCase()}</span>`;
        if (/^Digit/.test(code) || code === 'Minus' || code === 'Equal') {
          const ua2 = m[1] !== en ? `<span class="ua2">${esc(m[1])}</span>` : '';
          return `<span class="en">${esc(en)}</span>${ua2}<span class="dg">${m[0]}</span>`;
        }
        return `<span class="en">${esc(en)}</span>${m[1] !== m[0] ? `<span class="ua2">${esc(m[1])}</span>` : ''}<span class="ua">${esc(m[0])}</span>`;
      }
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
            else if (code === 'Space') k.textContent = '';
            else if (m) k.innerHTML = label(code, m);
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
        // Руки як у RapidTyping: лише білий контур (прозорі), лежать на клавіатурі поверх клавіш, кінчики пальців — на ФІВА / ОЛДЖ,
        // великі — на пробілі. Підсвічується лише потрібний палець, а вся його рука плавно зсувається, щоб палець став над клавішею.
        // Ліва рука задана в «клавішах» (1 = відстань між клавішами; (0,0) — центр клавіші мізинця «Ф»), права — її дзеркало.
        const HAND = (() => {
          const p = (x, y) => `${x.toFixed(3)} ${y.toFixed(3)}`;
          // палець: x кінчика, верх кінчика, ширина кінчика, нахил (°), де закінчується (проміжок між пальцями)
          const F = [['5', 0.02, -0.3, 0.54, -11, 0.98], ['4', 1, -0.44, 0.58, -5, 0.98], ['3', 2, -0.5, 0.6, 1, 0.98], ['2', 3, -0.4, 0.6, 8, 1.0]];
          const geo = F.map(([k, x, top, w, a, base]) => {
            const r = a * Math.PI / 180, d = [-Math.sin(r), Math.cos(r)], nn = [Math.cos(r), Math.sin(r)];
            const C = [x, top + w / 2], L = (base - C[1]) / d[1], wb = w * 1.22;
            const at = (o, ww, len) => [C[0] + nn[0] * o * ww / 2 + d[0] * len, C[1] + nn[1] * o * ww / 2 + d[1] * len];
            return { k, w, TL: at(-1, w, 0), TR: at(1, w, 0), BL: at(-1, wb, L), BR: at(1, wb, L) };
          });
          // великий палець: від основи вказівного вниз-праворуч, кінчик — на пробілі
          const ix = geo[3].BR, TC = [4.02, 1.5], tw = 0.46, dl = [0.79, 0.61], nU = [0.61, -0.79];
          const tU1 = [TC[0] + nU[0] * tw / 2, TC[1] + nU[1] * tw / 2], tD1 = [TC[0] - nU[0] * tw / 2, TC[1] - nU[1] * tw / 2];
          const tD0 = [tD1[0] - dl[0] * 0.45, tD1[1] - dl[1] * 0.45];
          // один суцільний контур: зап’ястя зліва → пальці → великий палець → зап’ястя справа (знизу не замкнений)
          let d = `M ${p(0.3, 2.6)} C ${p(0.2, 1.9)} ${p(geo[0].BL[0] - 0.02, 1.5)} ${p(...geo[0].BL)}`;
          geo.forEach((g, i) => {
            if (i) { const q = geo[i - 1].BR; d += ` Q ${p((q[0] + g.BL[0]) / 2, Math.max(q[1], g.BL[1]) + 0.16)} ${p(...g.BL)}`; }
            d += ` L ${p(...g.TL)} A ${g.w / 2} ${g.w / 2} 0 0 1 ${p(...g.TR)} L ${p(...g.BR)}`;
          });
          d += ` Q ${p(ix[0] + 0.12, ix[1] + 0.02)} ${p(ix[0] + 0.25, ix[1] + 0.1)} L ${p(...tU1)} A ${tw / 2} ${tw / 2} 0 0 1 ${p(...tD1)}` +
            ` L ${p(...tD0)} C ${p(tD0[0] - 0.2, tD0[1] + 0.12)} ${p(3.3, 1.9)} ${p(3.25, 2.6)}`;
          const fingers = geo.map(g => ({ k: g.k, d: `M ${p(...g.BL)} L ${p(...g.TL)} A ${g.w / 2} ${g.w / 2} 0 0 1 ${p(...g.TR)} L ${p(...g.BR)} Z` }));
          const thumb = `M ${p(ix[0] + 0.25, ix[1] + 0.1)} L ${p(...tU1)} A ${tw / 2} ${tw / 2} 0 0 1 ${p(...tD1)} L ${p(...tD0)} L ${p(ix[0] - 0.05, ix[1] + 0.35)} Z`;
          return { outline: d, fingers, thumb };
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
            const fills = HAND.fingers.map(f => `<path class="fz" data-f="${side + f.k}" d="${f.d}"/>`).join('') +
              `<path class="fz" data-f="T" d="${HAND.thumb}"/>`;
            return `<g class="hand" data-side="${side}">${fills}<path class="h-edge" d="${HAND.outline}"/><path class="h-line" d="${HAND.outline}"/></g>`;
          };
          svg.innerHTML = hand('L') + hand('R');
          svg.querySelectorAll('.h-edge, .h-line').forEach(e => e.setAttribute('vector-effect', 'non-scaling-stroke'));
          ['L', 'R'].forEach(side => {
            hands[side] = { el: svg.querySelector(`.hand[data-side="${side}"]`), s: side === 'L' ? 1 : -1,
              x: center(side === 'L' ? 'KeyA' : 'Semicolon').x, y: homeY };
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
