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
        // Руки — контур руки з картинки, яку дала вчителька (обведено один в один): ліва рука — як на картинці (великий палець
        // праворуч), права — її дзеркало. Лише білий контур поверх клавіш, підсвічується тільки потрібний палець; рука зсувається
        // так, щоб «подушечка» цього пальця стала над потрібною клавішею. Одиниці — «клавіші» (1 = відстань між клавішами).
        const HAND = {
          outline: 'M 2.209 6.032 C 2.081 6.039 1.843 6.032 1.736 6.027 C 1.629 6.021 1.620 6.010 1.568 5.998 C 1.515 5.987 1.472 5.976 1.421 5.957 C 1.371 5.938 1.311 5.912 1.264 5.886 C 1.217 5.860 1.182 5.835 1.140 5.801 C 1.098 5.767 1.051 5.726 1.012 5.682 C 0.972 5.638 0.945 5.608 0.901 5.537 C 0.858 5.466 0.797 5.355 0.752 5.256 C 0.706 5.156 0.699 5.179 0.629 4.941 C 0.559 4.702 0.402 4.070 0.334 3.826 C 0.266 3.583 0.285 3.659 0.222 3.477 C 0.158 3.296 0.006 2.890 -0.046 2.735 C -0.099 2.579 -0.084 2.618 -0.092 2.543 C -0.101 2.468 -0.097 2.337 -0.095 2.285 C -0.093 2.232 -0.089 2.246 -0.081 2.228 C -0.073 2.210 -0.060 2.190 -0.047 2.177 C -0.035 2.163 -0.028 2.153 -0.008 2.145 C 0.012 2.137 0.039 2.129 0.071 2.127 C 0.103 2.125 0.153 2.125 0.183 2.130 C 0.213 2.135 0.224 2.135 0.251 2.157 C 0.278 2.179 0.310 2.209 0.344 2.262 C 0.379 2.315 0.394 2.333 0.457 2.476 C 0.519 2.618 0.662 2.986 0.718 3.117 C 0.774 3.249 0.770 3.226 0.791 3.264 C 0.812 3.301 0.826 3.321 0.843 3.342 C 0.860 3.364 0.877 3.382 0.892 3.392 C 0.908 3.402 0.923 3.403 0.936 3.400 C 0.949 3.397 0.961 3.390 0.970 3.375 C 0.979 3.360 0.990 3.344 0.991 3.309 C 0.992 3.273 1.028 3.419 0.977 3.162 C 0.925 2.905 0.738 2.041 0.684 1.767 C 0.630 1.493 0.657 1.598 0.650 1.519 C 0.644 1.441 0.644 1.345 0.645 1.294 C 0.645 1.244 0.649 1.238 0.654 1.215 C 0.659 1.193 0.660 1.179 0.674 1.159 C 0.687 1.140 0.704 1.113 0.735 1.098 C 0.765 1.083 0.817 1.071 0.859 1.069 C 0.900 1.067 0.953 1.079 0.982 1.087 C 1.012 1.096 1.018 1.104 1.035 1.120 C 1.053 1.136 1.065 1.143 1.087 1.182 C 1.109 1.220 1.141 1.281 1.166 1.350 C 1.191 1.420 1.192 1.407 1.236 1.598 C 1.279 1.789 1.378 2.277 1.427 2.498 C 1.476 2.720 1.500 2.819 1.530 2.926 C 1.561 3.033 1.589 3.094 1.610 3.140 C 1.632 3.185 1.643 3.189 1.659 3.198 C 1.674 3.208 1.690 3.206 1.701 3.198 C 1.713 3.191 1.721 3.176 1.730 3.151 C 1.738 3.126 1.747 3.099 1.752 3.050 C 1.757 3.001 1.774 3.142 1.759 2.859 C 1.743 2.575 1.677 1.636 1.660 1.350 C 1.643 1.065 1.655 1.219 1.658 1.148 C 1.660 1.077 1.669 0.977 1.676 0.923 C 1.682 0.868 1.686 0.853 1.697 0.822 C 1.708 0.790 1.728 0.755 1.744 0.734 C 1.760 0.712 1.775 0.703 1.793 0.692 C 1.810 0.682 1.811 0.675 1.849 0.671 C 1.886 0.667 1.977 0.663 2.018 0.667 C 2.059 0.672 2.071 0.678 2.094 0.697 C 2.117 0.715 2.137 0.737 2.156 0.777 C 2.175 0.816 2.189 0.850 2.207 0.934 C 2.224 1.018 2.244 1.125 2.260 1.283 C 2.275 1.441 2.289 1.681 2.299 1.879 C 2.309 2.078 2.313 2.313 2.322 2.476 C 2.330 2.639 2.340 2.759 2.352 2.859 C 2.364 2.958 2.383 3.028 2.396 3.072 C 2.409 3.117 2.417 3.114 2.428 3.125 C 2.440 3.137 2.455 3.141 2.467 3.142 C 2.478 3.143 2.486 3.141 2.496 3.133 C 2.506 3.125 2.512 3.131 2.527 3.095 C 2.543 3.058 2.565 3.031 2.589 2.915 C 2.614 2.798 2.645 2.605 2.675 2.397 C 2.704 2.189 2.739 1.842 2.766 1.666 C 2.793 1.489 2.814 1.411 2.838 1.339 C 2.862 1.267 2.883 1.256 2.909 1.232 C 2.935 1.208 2.954 1.200 2.997 1.195 C 3.040 1.190 3.130 1.196 3.166 1.201 C 3.201 1.205 3.193 1.210 3.208 1.223 C 3.224 1.237 3.244 1.262 3.257 1.283 C 3.269 1.304 3.275 1.320 3.283 1.350 C 3.290 1.380 3.298 1.388 3.303 1.463 C 3.308 1.538 3.327 1.544 3.312 1.801 C 3.297 2.058 3.233 2.693 3.211 3.005 C 3.188 3.316 3.179 3.515 3.177 3.669 C 3.175 3.823 3.191 3.875 3.198 3.928 C 3.205 3.980 3.210 3.968 3.218 3.984 C 3.227 4.000 3.237 4.015 3.249 4.023 C 3.261 4.032 3.275 4.037 3.289 4.036 C 3.304 4.034 3.263 4.092 3.334 4.015 C 3.406 3.939 3.625 3.675 3.717 3.579 C 3.809 3.483 3.839 3.473 3.886 3.439 C 3.933 3.405 3.959 3.392 3.998 3.375 C 4.038 3.358 4.068 3.344 4.122 3.338 C 4.177 3.332 4.276 3.332 4.325 3.339 C 4.373 3.346 4.390 3.364 4.413 3.382 C 4.435 3.399 4.450 3.426 4.461 3.444 C 4.472 3.462 4.474 3.455 4.477 3.489 C 4.479 3.523 4.487 3.596 4.477 3.646 C 4.467 3.697 4.507 3.665 4.417 3.793 C 4.327 3.920 4.044 4.267 3.939 4.412 C 3.833 4.556 3.862 4.524 3.785 4.659 C 3.707 4.794 3.562 5.076 3.473 5.222 C 3.384 5.368 3.301 5.469 3.250 5.537 C 3.199 5.605 3.204 5.591 3.166 5.627 C 3.127 5.663 3.079 5.709 3.019 5.751 C 2.959 5.793 2.867 5.846 2.805 5.878 C 2.744 5.910 2.699 5.926 2.648 5.944 C 2.597 5.963 2.575 5.974 2.502 5.988 C 2.428 6.003 2.337 6.026 2.209 6.032 Z',
          fingers: [
            { k: '5', d: 'M 0.288 3.680 C 0.238 3.539 0.051 3.025 -0.013 2.836 C -0.076 2.647 -0.079 2.639 -0.092 2.543 C -0.106 2.448 -0.095 2.318 -0.091 2.262 C -0.088 2.206 -0.084 2.225 -0.070 2.206 C -0.056 2.186 -0.031 2.158 -0.008 2.145 C 0.015 2.132 0.035 2.129 0.071 2.127 C 0.106 2.125 0.174 2.128 0.206 2.135 C 0.238 2.141 0.243 2.151 0.262 2.166 C 0.281 2.182 0.299 2.199 0.321 2.228 C 0.342 2.257 0.361 2.286 0.389 2.341 C 0.418 2.395 0.432 2.412 0.493 2.555 C 0.554 2.697 0.696 3.065 0.754 3.196 C 0.812 3.327 0.820 3.310 0.843 3.342 C 0.866 3.375 0.878 3.382 0.892 3.392 C 0.906 3.402 0.920 3.399 0.926 3.401' },
            { k: '4', d: 'M 0.926 3.401 C 0.932 3.398 0.953 3.394 0.963 3.384 C 0.973 3.374 0.982 3.368 0.986 3.342 C 0.990 3.317 1.035 3.481 0.987 3.230 C 0.939 2.979 0.753 2.131 0.696 1.834 C 0.639 1.538 0.653 1.542 0.645 1.452 C 0.636 1.362 0.642 1.339 0.645 1.294 C 0.648 1.249 0.652 1.212 0.664 1.182 C 0.675 1.151 0.693 1.129 0.714 1.112 C 0.736 1.094 0.761 1.084 0.791 1.077 C 0.821 1.070 0.857 1.067 0.892 1.070 C 0.928 1.074 0.975 1.084 1.005 1.098 C 1.035 1.113 1.049 1.128 1.071 1.159 C 1.094 1.190 1.112 1.210 1.140 1.283 C 1.167 1.356 1.188 1.395 1.236 1.598 C 1.283 1.801 1.378 2.277 1.427 2.498 C 1.476 2.720 1.500 2.819 1.530 2.926 C 1.561 3.033 1.592 3.097 1.610 3.140 C 1.629 3.183 1.630 3.173 1.641 3.184 C 1.652 3.194 1.670 3.201 1.676 3.204' },
            { k: '3', d: 'M 1.676 3.204 C 1.682 3.201 1.704 3.198 1.715 3.184 C 1.726 3.169 1.732 3.153 1.740 3.117 C 1.747 3.082 1.756 3.014 1.759 2.971 C 1.762 2.928 1.774 3.087 1.759 2.859 C 1.744 2.630 1.686 1.883 1.669 1.598 C 1.652 1.313 1.657 1.259 1.658 1.148 C 1.658 1.037 1.668 0.988 1.674 0.934 C 1.681 0.880 1.685 0.855 1.697 0.822 C 1.709 0.788 1.725 0.757 1.744 0.734 C 1.764 0.710 1.788 0.692 1.815 0.681 C 1.842 0.669 1.868 0.666 1.905 0.664 C 1.943 0.662 2.009 0.665 2.040 0.671 C 2.072 0.676 2.075 0.679 2.094 0.697 C 2.114 0.714 2.139 0.744 2.156 0.777 C 2.173 0.809 2.183 0.837 2.197 0.889 C 2.210 0.942 2.226 1.015 2.237 1.092 C 2.249 1.169 2.251 1.120 2.265 1.350 C 2.279 1.581 2.307 2.225 2.322 2.476 C 2.336 2.727 2.340 2.759 2.352 2.859 C 2.364 2.958 2.383 3.028 2.396 3.072 C 2.409 3.117 2.417 3.114 2.428 3.125 C 2.440 3.137 2.460 3.139 2.467 3.142' },
            { k: '2', d: 'M 2.467 3.142 C 2.472 3.141 2.486 3.141 2.496 3.133 C 2.506 3.125 2.512 3.131 2.527 3.095 C 2.543 3.058 2.565 3.031 2.589 2.915 C 2.614 2.798 2.645 2.605 2.675 2.397 C 2.704 2.189 2.740 1.840 2.766 1.666 C 2.793 1.491 2.816 1.416 2.834 1.350 C 2.852 1.285 2.856 1.295 2.874 1.272 C 2.892 1.248 2.916 1.224 2.941 1.211 C 2.965 1.198 2.982 1.195 3.019 1.193 C 3.057 1.191 3.131 1.193 3.166 1.201 C 3.200 1.209 3.211 1.224 3.227 1.241 C 3.244 1.259 3.256 1.278 3.267 1.305 C 3.278 1.333 3.288 1.364 3.295 1.407 C 3.303 1.450 3.309 1.499 3.312 1.564 C 3.315 1.630 3.327 1.585 3.312 1.801 C 3.297 2.016 3.241 2.607 3.222 2.859 C 3.202 3.110 3.199 3.234 3.195 3.309' },
            { k: 'T', d: 'M 3.278 4.036 C 3.286 4.034 3.306 4.034 3.323 4.023 C 3.340 4.013 3.314 4.047 3.379 3.973 C 3.445 3.899 3.638 3.664 3.717 3.579 C 3.796 3.494 3.813 3.494 3.852 3.464 C 3.891 3.434 3.912 3.418 3.953 3.398 C 3.995 3.377 4.049 3.354 4.100 3.342 C 4.150 3.331 4.210 3.328 4.257 3.331 C 4.304 3.334 4.352 3.349 4.381 3.360 C 4.410 3.372 4.418 3.387 4.432 3.401 C 4.445 3.415 4.452 3.420 4.461 3.444 C 4.469 3.468 4.480 3.511 4.482 3.545 C 4.485 3.579 4.488 3.605 4.477 3.646 C 4.466 3.688 4.507 3.665 4.417 3.793 C 4.327 3.920 4.044 4.267 3.939 4.412 C 3.833 4.556 3.828 4.584 3.785 4.659 C 3.741 4.734 3.694 4.828 3.675 4.862' }
          ],
          pads: { '5': [0.116, 2.431], '4': [0.87, 1.373], '3': [1.95, 0.968], '2': [3.064, 1.497] }
        };
        const hands = {};
        function layout() {
          if (!wrap.getClientRects().length) return;
          const b = wrap.getBoundingClientRect();
          // руки виходять трохи нижче клавіатури (долоня, великі пальці), але не далі за край вікна
          const below = Math.max(0, Math.min(130, innerHeight - b.bottom - 4)), hh = b.height + below;
          svg.setAttribute('viewBox', `0 0 ${b.width} ${hh}`);
          svg.setAttribute('width', b.width); svg.setAttribute('height', hh);
          const pitch = center('KeyS').x - center('KeyA').x;
          const hand = (side) => {
            const fills = HAND.fingers.map(f => `<path class="fz" data-f="${f.k === 'T' ? 'T' : side + f.k}" d="${f.d}"/>`).join('');
            // підсвітка — зелений контур потрібного пальця поверх білого контуру руки
            return `<g class="hand" data-side="${side}"><path class="h-edge" d="${HAND.outline}"/><path class="h-line" d="${HAND.outline}"/>${fills}</g>`;
          };
          svg.innerHTML = hand('L') + hand('R');
          svg.querySelectorAll('.h-edge, .h-line, .fz').forEach(e => e.setAttribute('vector-effect', 'non-scaling-stroke'));
          ['L', 'R'].forEach(side => {
            hands[side] = { el: svg.querySelector(`.hand[data-side="${side}"]`), s: side === 'L' ? 1 : -1 };
          });
          geo = { pitch };
          draw(true);
        }
        function draw(instant) {
          if (!geo) return;
          const need = curTarget;
          // типово вказівний палець лежить на «А» / «О» (клавіші з рисочкою)
          const act = new Set(), place = { L: ['2', 'KeyF'], R: ['2', 'KeyJ'] };
          const shiftTo = (f, code) => { if (f && f !== 'T' && HOMEK[f]) place[f[0]] = [f[1], code]; };
          if (need) {
            act.add(need.finger); shiftTo(need.finger, need.code);
            if (need.shiftCode) { const sf = TT.FINGER[need.shiftCode]; act.add(sf); shiftTo(sf, need.shiftCode); }
          }
          ['L', 'R'].forEach(side => {
            const h = hands[side]; if (!h || !h.el) return;
            const [fk, code] = place[side], pad = HAND.pads[fk], c = center(code);
            h.el.style.transition = instant ? 'none' : '';
            h.el.style.transform = `translate(${n(c.x - h.s * pad[0] * geo.pitch)}px, ${n(c.y - pad[1] * geo.pitch)}px) scale(${n(h.s * geo.pitch)}, ${n(geo.pitch)})`;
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
        addEventListener('resize', () => layout());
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
