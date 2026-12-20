    /* ===== Великі тренажери (вбудовуються лише в уроки, де вони потрібні): makeScr, makeCells, makePP ===== */

    // --- Міні-Скретч: палітра → програма → сцена. Опис параметрів — у CLAUDE.md («makeScr») ---
    const SCR = {
      flag: ['ev', 'коли 🏳️ натиснуто'], key: ['ev', 'коли натиснуто клавішу пропуск'],
      move: ['motion', 'перемістити на # кроків', 50], turn: ['motion', 'повернути ↻ на # °', 90], turnl: ['motion', 'повернути ↺ на # °', 90],
      dir: ['motion', 'повернути в напрямку #', 90], home: ['motion', 'перемістити в x: 0 y: 0'], cx: ['motion', 'змінити x на #', 50], cy: ['motion', 'змінити y на #', 50],
      goxy: ['motion', 'перемістити в x: & y: &', [0, 0]], glide: ['motion', 'ковзати 1 с до x: & y: &', [0, 0]],
      bounce: ['motion', 'якщо на межі, відбити'],
      pen: ['penc', '✏️ опустити олівець'], up: ['penc', '✏️ підняти олівець'], clear: ['penc', '🧹 очистити все'],
      color: ['penc', '✏️ задати колір олівця ~', '#e11d48'], width: ['penc', '✏️ задати розмір олівця #', 4],
      say: ['look', 'говорити "', 'Привіт!'], next: ['look', 'наступний образ'], size: ['look', 'змінити розмір на #', 20], hide: ['look', 'сховати'], show: ['look', 'показати'],
      snd: ['sound', '🔊 відтворити звук'],
      wait: ['ctl', 'чекати # с', 1], rep: ['ctl', 'повторити # разів', 4, 1], ever: ['ctl', 'завжди', null, 1], iff: ['ctl', 'якщо ? то', 'edge', 1], ifelse: ['ctl', 'якщо ? то', 'edge', 2],
      until: ['ctl', 'повторити до ?', 'goal', 1], stop: ['ctl', 'зупинити все']
    };
    const SCR_COND = { edge: 'торкається межі', goal: 'торкається 🎯', mouse: 'мишку натиснуто' };
    const SCR_COL = ['#e11d48', '#f97316', '#eab308', '#16a34a', '#0ea5e9', '#4338ca', '#a21caf', '#1e293b'];
    const scrFlat = (l) => l.flatMap(b => [b[0], ...scrFlat(b[2] || []), ...scrFlat(b[3] || [])]);
    const scrClone = (l) => JSON.parse(JSON.stringify(l || []));
    const scrLab = (t, v, full, k = 0) => t.replace(/[#"~?&]/g, (c) => c === '&' ? `<span class="in">${v[k++]}</span>` : c === '#' || c === '"' ? `<span class="in">${v}</span>`
      : c === '~' ? (full ? `<span class="in" style="background:${v}">&nbsp;&nbsp;</span>` : '🎨') : `<span class="cond">${full ? SCR_COND[v] || v : '…'}</span>`);
    // Блоки для показу прикладу програми: scrHtml([['move',50],…])
    function scrHtml(list) {
      return '<div class="scb-col">' + list.map(b => {
        const d = SCR[b[0]], v = b[1] == null ? d[2] : b[1];
        const lab = scrLab(d[1], v, true);
        const h = `<span class="scb ${d[0]}">${lab}</span>`;
        return d[3] ? `<div class="scb-c">${h}<div class="inner">${scrHtml(b[2] || [])}</div>${d[3] === 2
          ? `<span class="scb ctl">інакше</span><div class="inner">${scrHtml(b[3] || [])}</div>` : ''}<span class="scb ctl">&nbsp;</span></div>` : h;
      }).join('') + '</div>';
    }
    document.querySelectorAll('[data-scr]').forEach(e => { e.innerHTML = scrHtml(JSON.parse(e.dataset.scr)); });

    function scrState(o) {
      const a = o.at || [0, 0, 90];
      return { x: a[0], y: a[1], dir: a[2] == null ? 90 : a[2], pen: false, color: '#e11d48', width: 4, size: 100, hidden: false, cos: 0, say: '', lines: [], ops: 0, says: [], clears: 0, loops: 0 };
    }
    function* scrExec(list, s, env) {
      for (const b of list) {
        const [t, v] = b, n = parseFloat(String(v == null ? SCR[t][2] : v).replace(',', '.')) || 0;
        if (++s.ops > 20000) return;
        const go = (dx, dy) => {
          const x = Math.max(-240, Math.min(240, s.x + dx)), y = Math.max(-180, Math.min(180, s.y + dy));
          if (s.pen) s.lines.push([s.x, s.y, x, y, s.color, s.width]);
          s.x = x; s.y = y;
        };
        const test = (c) => c === 'edge' ? (Math.abs(s.x) >= 218 || Math.abs(s.y) >= 158)
          : c === 'goal' ? !!env.goal && Math.hypot(s.x - env.goal.x, s.y - env.goal.y) < 34 : c === 'mouse' ? !!env.mouse : false;
        if (t === 'move') { go(n * Math.sin(s.dir * Math.PI / 180), n * Math.cos(s.dir * Math.PI / 180)); yield 1; }
        else if (t === 'cx') { go(n, 0); yield 1; }
        else if (t === 'cy') { go(0, n); yield 1; }
        else if (t === 'turn') { s.dir += n; yield 1; }
        else if (t === 'turnl') { s.dir -= n; yield 1; }
        else if (t === 'dir') { s.dir = n; yield 1; }
        else if (t === 'goxy' || t === 'glide') {
          const g = (v || [0, 0]).map(z => parseFloat(String(z).replace(',', '.').replace('−', '-')) || 0), k = t === 'glide' ? 8 : 1, X = s.x, Y = s.y;
          for (let i = 1; i <= k; i++) { go(X + (g[0] - X) * i / k - s.x, Y + (g[1] - Y) * i / k - s.y); yield .6; }
        }
        else if (t === 'home') { go(-s.x, -s.y); yield 1; }
        else if (t === 'bounce') {
          if (Math.abs(s.x) >= 218) { s.dir = -s.dir; s.x = Math.sign(s.x) * 216; }
          if (Math.abs(s.y) >= 158) { s.dir = 180 - s.dir; s.y = Math.sign(s.y) * 156; }
        }
        else if (t === 'pen') { s.pen = true; yield .5; }
        else if (t === 'up') { s.pen = false; yield .5; }
        else if (t === 'clear') { s.lines = []; s.clears++; yield .5; }
        else if (t === 'color') { s.color = v || SCR[t][2]; yield .5; }
        else if (t === 'width') { s.width = Math.max(1, Math.min(30, n)); yield .5; }
        else if (t === 'say') { s.say = String(v == null ? SCR.say[2] : v); s.says.push(s.say); yield 7; s.say = ''; }
        else if (t === 'next') { s.cos++; yield 1; }
        else if (t === 'size') { s.size = Math.max(20, Math.min(300, s.size + n)); yield 1; }
        else if (t === 'hide') { s.hidden = true; yield 1; }
        else if (t === 'show') { s.hidden = false; yield 1; }
        else if (t === 'snd') { if (env.live) SoundFX.success(); yield 2; }
        else if (t === 'wait') yield Math.max(.2, n * 4.5);
        else if (t === 'rep') { for (let i = 0; i < Math.min(n, 400) && !s.halt; i++) yield* scrExec(b[2] || [], s, env); }
        else if (t === 'ever') { for (let i = 0; (env.live || i < 60) && !s.halt; i++) { yield* scrExec(b[2] || [], s, env); s.loops = i + 1; yield .4; } }
        else if (t === 'iff' || t === 'ifelse') {
          if (test(v || 'edge')) { s.hit = true; yield* scrExec(b[2] || [], s, env); } else if (t === 'ifelse') yield* scrExec(b[3] || [], s, env);
        }
        else if (t === 'until') { for (let i = 0; i < 400 && !test(v || 'goal') && !s.halt; i++) { yield* scrExec(b[2] || [], s, env); s.loops = i + 1; yield .2; } }
        else if (t === 'stop') s.halt = true;
        if (s.halt) return;
      }
    }
    const scrPts = (ls) => {
      const p = [];
      ls.forEach(([a, b, c, d]) => {
        const n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 6));
        for (let i = 0; i <= n; i++) p.push([a + (c - a) * i / n, b + (d - b) * i / n]);
      });
      return p;
    };
    const scrCover = (A, B) => !A.length ? 1 : A.filter(p => B.some(q => Math.abs(p[0] - q[0]) < 8 && Math.abs(p[1] - q[1]) < 8)).length / A.length;
    const SCR_BACK = { '': '⬜ біле тло', '#bae6fd': '🌤️ небо', '#bbf7d0': '🌿 галявина', '#0f172a': '🌌 космос', '#67e8f9': '🌊 море', '#fde68a': '🏖️ пляж' };

    function makeScr(id, o) {
      const root = $id(id); root.classList.add('scr');
      let prog = scrClone(o.start || [['flag']]), slot = null, run = 0, won = false;
      let sprite = (o.sprites || [o.sprite || '🐱'])[0], back = (o.backs || [''])[0];
      const env = { goal: o.goal, mouse: false, live: true }, conds = o.conds || ['edge'];
      const dry = (p) => { const s = scrState(o); for (const _ of scrExec(p, s, { goal: o.goal })) { /* без пауз */ } return s; };
      const tgt = o.target ? dry(o.target).lines : [];
      root.innerHTML = `<div class="scr-pal"><div class="scr-h">🧱 Команди</div>${o.pal.map((t, i) => {
          const a = Array.isArray(t) ? t : [t], d = SCR[a[0]], v = a[1] == null ? d[2] : a[1];
          return `<button type="button" class="scb ${d[0]}" data-i="${i}">${scrLab(d[1], v, false)}</button>`; }).join('')}</div>
        <div class="scr-mid"><div class="scr-h">📜 Програма <button type="button" class="scr-x" title="Прибрати всі блоки">🗑 Очистити</button></div><div class="scr-prog"></div>${o.tasks ? `<div id="${id}_tl"></div>` : ''}</div>
        <div class="scr-right"><div class="scr-bar"><button type="button" class="btn btn-sm btn-success scr-go">🏳️ Запуск</button><button type="button" class="btn btn-sm btn-secondary scr-stop">🛑 Стоп</button>
          ${o.sol ? '<button type="button" class="btn btn-sm btn-secondary t-only scr-sol">👁 Розв’язок</button>' : ''}
          ${o.sprites ? `<select class="scr-spr" title="Обрати спрайт">${o.sprites.map(s => `<option>${s}</option>`).join('')}</select>` : ''}
          ${o.backs ? `<select class="scr-back" title="Обрати тло">${o.backs.map(b => `<option value="${b}">${SCR_BACK[b] || b}</option>`).join('')}</select>` : ''}</div>
          <svg class="scr-stage" viewBox="-240 -180 480 360"></svg><div class="scr-fb"></div></div>`;
      const q = (s) => root.querySelector(s), fb = q('.scr-fb'), stage = q('.scr-stage'), pbox = q('.scr-prog');
      const tl = o.tasks ? taskList(id + '_tl', o.tasks) : null;
      const ev = (e) => { if (tl) o.tasks.forEach(t => { if ((t.on || t.k) === e) tl.done(t.k); }); };
      const say = (t, c) => { fb.innerHTML = t; fb.className = 'scr-fb ' + (c || ''); };
      const esc2 = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      let st = scrState(o);
      const draw = () => {
        const dark = back === '#0f172a';
        let h = `<rect x="-240" y="-180" width="480" height="360" fill="${back || '#fff'}"/>`;
        if (o.grid) {
          for (let x = -200; x <= 200; x += 50) h += `<line x1="${x}" y1="-180" x2="${x}" y2="180" stroke="#e8edf3"/>`;
          for (let y = -150; y <= 150; y += 50) h += `<line x1="-240" y1="${y}" x2="240" y2="${y}" stroke="#e8edf3"/>`;
        }
        tgt.forEach(l => { h += `<line x1="${l[0]}" y1="${-l[1]}" x2="${l[2]}" y2="${-l[3]}" stroke="#94a3b8" stroke-width="3" stroke-dasharray="7 6"/>`; });
        if (o.goal) h += `<text x="${o.goal.x}" y="${-o.goal.y}" font-size="38" text-anchor="middle" dominant-baseline="central">${o.goal.e || '🎯'}</text>`;
        st.lines.forEach(l => { h += `<line x1="${l[0]}" y1="${-l[1]}" x2="${l[2]}" y2="${-l[3]}" stroke="${l[4]}" stroke-width="${l[5]}" stroke-linecap="round"/>`; });
        if (!st.hidden) {
          const k = st.size / 100;
          h += `<g transform="translate(${st.x} ${-st.y})"><g transform="rotate(${st.dir - 90})"><path d="M ${24 * k + 2} -7 l 13 7 l -13 7 z" fill="${dark ? '#fde047' : '#4338ca'}"/></g>
            <text font-size="${40 * k}" text-anchor="middle" dominant-baseline="central" ${st.cos % 2 ? 'transform="rotate(-14) scale(1.08)"' : ''}>${sprite}</text></g>`;
          if (st.say) {
            const w = Math.min(230, 24 + st.say.length * 10), bx = Math.max(-236, Math.min(236 - w, st.x + 10)), by = Math.max(-176, -st.y - 66);
            h += `<rect x="${bx}" y="${by}" width="${w}" height="34" rx="14" fill="#fff" stroke="#9966ff" stroke-width="2.5"/>
              <text x="${bx + w / 2}" y="${by + 18}" font-size="17" font-weight="800" text-anchor="middle" dominant-baseline="central" fill="#1e293b">${esc2(st.say)}</text>`;
          }
        }
        stage.innerHTML = h;
      };
      const blockEl = (b, i, l) => {
        const d = SCR[b[0]], w = document.createElement('div'); w.className = d[3] ? 'scb-c' : 'scr-b';
        const h = document.createElement('span'); h.className = 'scb ' + d[0] + (slot && slot.l === l && slot.i === i + 1 ? ' cur' : '');
        let pi = 0;
        d[1].split(/([#"~?&])/).forEach(p => {
          if (p === '&') {
            const n = document.createElement('input'), j = pi++; n.type = 'text'; n.className = 'scr-in'; n.maxLength = 4; n.dataset.lang = 'any';
            b[1] = Array.isArray(b[1]) ? b[1].slice() : d[2].slice(); n.value = b[1][j]; n.oninput = () => { b[1][j] = n.value; }; n.onclick = e => e.stopPropagation(); h.appendChild(n); return;
          }
          if (p === '#' || p === '"') {
            const n = document.createElement('input'); n.type = 'text'; n.className = 'scr-in' + (p === '"' ? ' w' : ''); n.maxLength = p === '"' ? 20 : 4;
            if (p === '#') n.dataset.lang = 'any';
            n.value = b[1] == null ? d[2] : b[1]; n.oninput = () => { b[1] = n.value; }; n.onclick = e => e.stopPropagation(); h.appendChild(n);
          } else if (p === '~') {
            const n = document.createElement('button'); n.type = 'button'; n.className = 'scr-col'; n.style.background = b[1] || d[2]; n.title = 'Натисни, щоб змінити колір';
            n.onclick = e => { e.stopPropagation(); b[1] = SCR_COL[(SCR_COL.indexOf(b[1] || d[2]) + 1) % SCR_COL.length]; n.style.background = b[1]; SoundFX.click(); }; h.appendChild(n);
          } else if (p === '?') {
            const n = document.createElement('select');
            n.innerHTML = conds.map(k => `<option value="${k}">${k === 'goal' && o.goal ? 'торкається ' + (o.goal.e || '🎯') : SCR_COND[k]}</option>`).join('');
            if (!conds.includes(b[1])) b[1] = conds[0];
            n.value = b[1]; n.onchange = () => { b[1] = n.value; }; n.onclick = e => e.stopPropagation(); h.appendChild(n);
          } else if (p.trim()) h.append(p.trim());
        });
        h.onclick = () => { slot = { l, i: i + 1 }; render(); };
        const x = document.createElement('button'); x.type = 'button'; x.className = 'scr-del'; x.textContent = '✖'; x.title = 'Прибрати блок';
        x.onclick = (e) => { e.stopPropagation(); l.splice(i, 1); slot = null; SoundFX.click(); render(); };
        h.appendChild(x); w.appendChild(h);
        if (d[3]) {
          for (let k = 2; k <= 1 + d[3]; k++) {
            b[k] = b[k] || [];
            if (k === 3) { const e = document.createElement('span'); e.className = 'scb ctl'; e.textContent = 'інакше'; w.appendChild(e); }
            const n = document.createElement('div'); n.className = 'inner'; n.appendChild(list(b[k])); w.appendChild(n);
          }
          const e = document.createElement('span'); e.className = 'scb ctl'; e.innerHTML = '&nbsp;'; w.appendChild(e);
        }
        return w;
      };
      const list = (l) => {
        const c = document.createElement('div'); c.className = 'scb-col';
        l.forEach((b, i) => c.appendChild(blockEl(b, i, l)));
        const s = document.createElement('button'), on = slot ? (slot.l === l && slot.i === l.length) : l === prog;
        s.type = 'button'; s.className = 'scr-slot' + (on ? ' on' : ''); s.textContent = on ? '⬅ сюди стане команда' : '＋';
        s.onclick = () => { slot = { l, i: l.length }; SoundFX.click(); render(); };
        c.appendChild(s); return c;
      };
      const render = () => {
        const sc = pbox.scrollTop; pbox.innerHTML = ''; pbox.appendChild(list(prog)); pbox.scrollTop = sc;
        const cur = pbox.querySelector('.scr-slot.on');
        if (cur) { const d = cur.getBoundingClientRect().bottom - pbox.getBoundingClientRect().bottom; if (d > 0) pbox.scrollTop += d + 6; }
      };
      root.querySelectorAll('.scr-pal .scb').forEach(b => b.onclick = () => {
        const t = o.pal[+b.dataset.i], a = Array.isArray(t) ? t : [t], d = SCR[a[0]], nb = [a[0], a[1] == null ? d[2] : a[1]];
        if (d[3]) { nb[2] = []; if (d[3] === 2) nb[3] = []; }
        const s = slot || { l: prog, i: prog.length };
        if (d[0] === 'ev') { if (prog[0] && SCR[prog[0][0]][0] === 'ev') prog.splice(0, 1); prog.unshift(nb); slot = null; }
        else { s.l.splice(s.i, 0, nb); slot = d[3] ? { l: nb[2], i: 0 } : { l: s.l, i: s.i + 1 }; }
        SoundFX.click(); render(); ev('add');
      });
      const hint0 = o.hint || '👆 Натискай команди — вони стануть у програму';
      q('.scr-x').onclick = () => { prog = scrClone(o.start || [['flag']]); slot = null; run++; st = scrState(o); SoundFX.click(); render(); draw(); say(hint0); };
      const judge = (stopped) => {
        const used = scrFlat(prog);
        if (st.lines.length) ev('lines');
        used.forEach(u => ev('use:' + u)); ev('run'); if (st.says.length) ev('say'); if (st.loops > 2) ev('loop');
        if (tl && !o.target && !o.goal && !o.check && !o.need) { say('👍 Програма працює! Виконуй завдання далі.', 'ok'); return; }
        let r = true;
        const miss = (o.need || []).find(n => !used.includes(n));
        if (miss) r = `Скористайся блоком «${SCR[miss][1].replace(/\s*[#"~?&]\s*/g, ' … ').trim()}»`;
        else if (o.target) {
          const A = scrPts(tgt), B = scrPts(st.lines), c1 = scrCover(A, B), c2 = scrCover(B, A);
          if (!st.lines.length) r = 'Ліній немає. Чи опущено олівець?';
          else if (c1 < .97) r = 'Намальовано ще не все. Порівняй з пунктиром!';
          else if (c2 < .97) r = 'Є зайва лінія поза пунктиром. Виправ!';
        } else if (o.goal && !o.check && Math.hypot(st.x - o.goal.x, st.y - o.goal.y) >= 34) r = `Ще не дісталися до ${o.goal.e || '🎯'}. Зміни числа або команди!`;
        if (r === true && o.check) r = o.check(st, used, stopped);
        if (r === true) { say('✅ ' + (o.ok || 'Чудово! Програма працює правильно!'), 'ok'); SoundFX.success(); ev('win'); if (!won) { won = true; if (!tl) launchFireworksBurst(false); } }
        else { say('🤔 ' + (r || 'Спробуй ще!'), 'bad'); SoundFX.error(); }
      };
      async function play() {
        const me = ++run; st = scrState(o); draw();
        const all = scrFlat(prog);
        if (!all.some(t => SCR[t][0] !== 'ev')) { say('🤔 Програма порожня. Додай команди!', 'bad'); return; }
        if (SCR[prog[0][0]][0] !== 'ev') { say('🤔 Спершу має стояти жовтий блок «коли 🏳️ натиснуто»', 'bad'); SoundFX.error(); return; }
        say(all.includes('ever') ? '▶ Виконую… «Завжди» зупиняє лише кнопка 🛑 Стоп' : '▶ Виконую програму…');
        const sp = (o.speed || 170) * (all.includes('rep') || all.includes('ever') ? .6 : 1);
        for (const d of scrExec(prog, st, env)) { if (me !== run) return; draw(); await new Promise(r => setTimeout(r, sp * d)); if (me !== run) return; }
        run++; draw(); judge(false);
      }
      q('.scr-go').onclick = () => { SoundFX.click(); play(); };
      q('.scr-stop').onclick = () => {
        SoundFX.click(); run++;
        if (scrFlat(prog).some(t => t === 'ever' || t === 'until') && st.ops) judge(true); else say('🛑 Зупинено');
        ev('stop');
      };
      stage.addEventListener('pointerdown', () => { env.mouse = true; });
      addEventListener('pointerup', () => { env.mouse = false; });
      if (o.sol) q('.scr-sol').onclick = () => { prog = scrClone(o.sol); slot = null; SoundFX.click(); render(); };
      if (o.sprites) q('.scr-spr').onchange = (e) => { sprite = e.target.value; draw(); ev('sprite'); };
      if (o.backs) q('.scr-back').onchange = (e) => { back = e.target.value; draw(); ev('back'); };
      say(hint0); render(); draw();
      return { play, set: (p) => { prog = scrClone(p); slot = null; render(); } };
    }

    // --- Виконавець на клітинках: алгоритм зі стрілок. makeCells(id, {w,h,start,goal,goalE,me,walls,paint,items,cmds,sol,labels,tip,ok,max}) ---
    const CELL_CMD = { l: ['⬅', 'вліво', -1, 0], r: ['➡', 'вправо', 1, 0], u: ['⬆', 'вгору', 0, -1], d: ['⬇', 'вниз', 0, 1], F: ['⏫', 'вперед'], L: ['↺', 'ліворуч'], R: ['↻', 'праворуч'] };
    function makeCells(id, o) {
      const root = $id(id); root.classList.add('cells');
      const walls = new Set(o.walls || []), paint = new Set(o.paint || []), items = o.items || {}, cmds = o.cmds || ['l', 'r', 'u', 'd'];
      let prog = [], busy = false, won = false, pos, dir, seen, got;
      const cs = o.size || Math.floor(Math.min(330 / o.h, 420 / o.w));
      root.innerHTML = `<div class="cl-grid" style="grid-template-columns:${o.labels ? '22px ' : ''}repeat(${o.w},${cs}px)"></div><div class="cl-side"><div class="cl-tip">${o.tip || 'Склади алгоритм зі стрілок'}</div>
        <div class="cl-cmds">${cmds.map(c => `<button type="button" class="btn btn-primary" data-c="${c}">${CELL_CMD[c][0]}<small>${CELL_CMD[c][1]}</small></button>`).join('')}</div>
        <div class="scr-h">📜 Алгоритм</div><div class="cl-prog"></div><div class="cl-act"><button type="button" class="btn btn-success btn-sm go">▶ Виконати</button>
        <button type="button" class="btn btn-secondary btn-sm bk">⌫ Прибрати останню</button><button type="button" class="btn btn-secondary btn-sm cl">🗑 Очистити</button>
        ${o.sol ? '<button type="button" class="btn btn-sm btn-secondary t-only so">👁 Розв’язок</button>' : ''}</div><div class="scr-fb"></div></div>`;
      const q = (s) => root.querySelector(s), grid = q('.cl-grid'), fb = q('.scr-fb');
      const say = (t, c) => { fb.innerHTML = t; fb.className = 'scr-fb ' + (c || ''); };
      const reset = () => { pos = o.start.slice(); dir = o.dir == null ? 1 : o.dir; seen = new Set([pos.join()]); got = new Set(); };
      const draw = () => {
        let h = o.labels ? '<span></span>' + [...Array(o.w)].map((_, c) => `<b class="cl-l">${'ABCDEFGH'[c]}</b>`).join('') : '';
        for (let r = 0; r < o.h; r++) {
          if (o.labels) h += `<b class="cl-l">${o.h - r}</b>`;
          for (let c = 0; c < o.w; c++) {
            const k = c + ',' + r, me = pos[0] === c && pos[1] === r;
            h += `<span class="cl-c${walls.has(k) ? ' wall' : ''}${paint.has(k) ? ' need' : ''}${seen.has(k) ? ' seen' : ''}" style="height:${cs}px;font-size:${cs * .6}px">${me
              ? `<i style="${cmds.includes('F') ? `transform:rotate(${(dir - 1) * 90}deg)` : ''}">${o.me || '🐞'}</i>` : walls.has(k) ? (o.wallE || '🧱')
              : o.goal && o.goal.join() === k ? (o.goalE || '🏁') : items[k] && !got.has(k) ? items[k] : ''}</span>`;
          }
        }
        grid.innerHTML = h;
      };
      const list = (a) => { q('.cl-prog').innerHTML = prog.map((c, i) => `<span class="${a === i ? 'on' : ''}">${CELL_CMD[c][0]}</span>`).join('') || '<em>поки порожньо</em>'; };
      root.querySelectorAll('.cl-cmds button').forEach(b => b.onclick = () => { if (busy || prog.length >= 40) return; SoundFX.click(); prog.push(b.dataset.c); list(); });
      q('.bk').onclick = () => { if (!busy) { prog.pop(); SoundFX.click(); list(); } };
      q('.cl').onclick = () => { if (!busy) { prog = []; SoundFX.click(); reset(); draw(); list(); say(''); } };
      if (o.sol) q('.so').onclick = () => { if (!busy) { prog = o.sol.split(''); list(); } };
      q('.go').onclick = async () => {
        if (busy) return;
        if (!prog.length) { say('🤔 Спершу додай команди', 'bad'); return; }
        busy = true; reset(); draw(); say('▶ Виконую…');
        let bad = '';
        for (let i = 0; i < prog.length && !bad; i++) {
          list(i); const c = prog[i]; let dx = 0, dy = 0;
          if (c === 'L') dir = (dir + 3) % 4; else if (c === 'R') dir = (dir + 1) % 4;
          else if (c === 'F') [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir]; else [dx, dy] = CELL_CMD[c].slice(2);
          const x = pos[0] + dx, y = pos[1] + dy;
          if (x < 0 || y < 0 || x >= o.w || y >= o.h) bad = `Команда №${i + 1}: «Не можу!» — там край поля`;
          else if (walls.has(x + ',' + y)) bad = `Команда №${i + 1}: «Не можу!» — там перешкода`;
          else { pos = [x, y]; seen.add(pos.join()); if (items[pos.join()]) got.add(pos.join()); }
          draw(); await new Promise(r => setTimeout(r, 330));
        }
        busy = false; list();
        if (!bad && paint.size) { if ([...seen].some(k => !paint.has(k))) bad = 'Зафарбовано зайву клітинку'; else if ([...paint].some(k => !seen.has(k))) bad = 'Зафарбовано ще не всі клітинки'; }
        if (!bad && Object.keys(items).some(k => !got.has(k))) bad = 'Зібрано ще не все';
        if (!bad && o.goal && pos.join() !== o.goal.join()) bad = `Виконавець ще не дійшов до ${o.goalE || '🏁'}`;
        if (!bad && o.max && prog.length > o.max) bad = `Працює! А чи можна коротше — до ${o.max} команд?`;
        if (bad) { SoundFX.error(); say('🤔 ' + bad, 'bad'); return; }
        SoundFX.success(); say('✅ ' + (o.ok || 'Алгоритм правильний!'), 'ok');
        if (!won) { won = true; launchFireworksBurst(false); }
        if (o.onDone) o.onDone();
      };
      reset(); draw(); list(); say('👆 Натискай стрілки, потім «Виконати»');
    }

    // --- Міні-PowerPoint. makePP(id, {tabs:['home','insert','design','trans','anim','show'], slides:[…], pics, tasks:[{k,t,ok:(S)=>bool}], save}) ---
    const PP_TH = [['Біла', '#ffffff', '#1e293b'], ['Небо', 'linear-gradient(135deg,#dbeafe,#93c5fd)', '#1e3a8a'], ['Весна', 'linear-gradient(135deg,#dcfce7,#86efac)', '#14532d'],
      ['Сонце', 'linear-gradient(135deg,#fef9c3,#fdba74)', '#7c2d12'], ['Ніч', 'linear-gradient(135deg,#1e1b4b,#4338ca)', '#ffffff'], ['Малина', 'linear-gradient(135deg,#fce7f3,#f9a8d4)', '#831843']];
    const PP_LAY = { title: 'Титульний слайд', obj: 'Заголовок та об’єкт', only: 'Лише заголовок', blank: 'Порожній слайд' };
    const PP_TAB = { home: 'Основне', insert: 'Вставлення', design: 'Конструктор', trans: 'Переходи', anim: 'Анімація', show: 'Показ слайдів' };
    const PP_FX = [['', 'Немає'], ['in', '✨ Поява'], ['fly', '🛫 Виліт'], ['spin', '🌀 Обертання'], ['grow', '🔍 Збільшення']];
    const PP_TR = [['', 'Немає'], ['fade', '🌫️ Вицвітання'], ['push', '➡️ Зсув'], ['zoom', '🔍 Масштаб']];
    function makePP(id, o) {
      const root = $id(id); root.classList.add('pp'); root.tabIndex = -1;
      const mk = (s) => Object.assign({ lay: 'obj', title: '', text: '', th: 0, trans: '', objs: [], ft: {}, fx: {} }, JSON.parse(JSON.stringify(s || {})));
      const S = { slides: (o.slides || [{ lay: 'title' }]).map(mk), cur: 0, sel: null, shown: 0, shownCur: 0, saved: '', moved: 0, resized: 0, deleted: 0, reordered: 0 };
      const tabs = o.tabs || Object.keys(PP_TAB); let tab = tabs[0], pop = '', showing = null;
      const pics = o.pics || ['🐱', '🌳', '🌻', '🏠', '🚗', '🌍', '🦋', '🍎', '⚽', '🎨', '🎵', '🚀'];
      root.innerHTML = `<div class="pp-app"><div class="pp-top"><span class="pp-nm">Презентація1 — PowerPoint</span>${o.save
          ? '<span class="pp-sv"><input type="text" maxlength="24" placeholder="Ім’я файлу"><button type="button">💾 Зберегти</button></span>' : '<span>➖ ▢ ✖</span>'}</div>
        <div class="pp-tabs"></div><div class="pp-rib"></div><div class="pp-main"><div class="pp-th"></div><div class="pp-ed"><div class="pp-sl"></div></div></div></div>
        <div class="pp-show" hidden></div>${o.tasks ? `<div class="pp-tl"><div id="${id}_tl"></div></div>` : ''}`;
      if (!o.tasks) root.classList.add('solo');
      const q = (s) => root.querySelector(s), tl = o.tasks ? taskList(id + '_tl', o.tasks) : null;
      const check = () => { if (tl) o.tasks.forEach(t => { let ok = false; try { ok = t.ok(S); } catch (e) { /* ще не готово */ } if (ok) tl.done(t.k); }); };
      const cur = () => S.slides[S.cur];
      const part = () => S.sel === 'title' || S.sel === 'text' ? (cur().ft[S.sel] = cur().ft[S.sel] || {}) : typeof S.sel === 'number' ? cur().objs[S.sel] : null;
      const css = (f, base) => `font-size:${base * (f.k || 1)}cqw;font-weight:${f.b ? 900 : 700};${f.i ? 'font-style:italic;' : ''}${f.c ? `color:${f.c};` : ''}`;
      const e2 = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const toast2 = (t) => { const d = document.createElement('div'); d.className = 'pp-toast'; d.textContent = t; root.appendChild(d); setTimeout(() => d.remove(), 1800); };
      // Вигляд слайда (мініатюра / показ)
      const view = (s, hide) => {
        const th = PP_TH[s.th], fa = (a) => a ? ` data-fx="${a}"${hide ? ' hidden' : ''}` : '';
        const lines = e2(s.text).split('\n').filter(x => x.trim()).map(x => s.lay === 'obj' ? '• ' + x : x).join('<br>');
        return `<div class="pp-v ${s.lay}" style="background:${th[1]};color:${th[2]}">
          ${s.lay !== 'blank' ? `<div class="pv-t"${fa(s.fx.title)} style="${css(s.ft.title || {}, s.lay === 'title' ? 7 : 6)}">${e2(s.title)}</div>` : ''}
          ${s.lay === 'title' || s.lay === 'obj' ? `<div class="pv-x"${fa(s.fx.text)} style="${css(s.ft.text || {}, 4.2)}">${lines}</div>` : ''}
          ${s.objs.map(b => `<div class="pv-o"${fa(b.fx)} style="left:${b.x}%;top:${b.y}%;${css(b, b.e ? b.w : 4.6)}">${e2(b.e || b.t)}</div>`).join('')}</div>`;
      };
      const thumbs = () => {
        q('.pp-th').innerHTML = S.slides.map((s, i) => `<div class="pp-tn${i === S.cur ? ' on' : ''}" data-i="${i}"><b>${i + 1}</b>${view(s)}${Object.keys(s.fx).length || s.objs.some(b => b.fx) || s.trans ? '<i title="Є ефект">★</i>' : ''}</div>`).join('');
        root.querySelectorAll('.pp-tn').forEach(t => t.onclick = () => { S.cur = +t.dataset.i; S.sel = null; SoundFX.click(); render(); });
      };
      const drag = (e0, i, rs, box, d) => {
        const b = cur().objs[i], r = box.getBoundingClientRect(), x0 = e0.clientX, y0 = e0.clientY, o0 = { x: b.x, y: b.y, w: b.w || 12 };
        let mvd = false;
        S.sel = i;
        const m = (e) => {
          const dx = (e.clientX - x0) / r.width * 100, dy = (e.clientY - y0) / r.height * 100;
          if (!mvd && Math.abs(dx) + Math.abs(dy) < 1) return;
          mvd = true;
          if (rs) { b.w = Math.max(5, Math.min(45, o0.w + dx)); d.style.fontSize = b.w + 'cqw'; }
          else { b.x = Math.max(0, Math.min(92, o0.x + dx)); b.y = Math.max(0, Math.min(88, o0.y + dy)); d.style.left = b.x + '%'; d.style.top = b.y + '%'; }
        };
        const u = () => {
          removeEventListener('pointermove', m); removeEventListener('pointerup', u);
          if (mvd) { if (rs) S.resized++; else S.moved++; }
          render();
          if (!b.e && !mvd) { const n = root.querySelectorAll('.pe-o')[i].querySelector('input'); if (n) n.focus(); } else root.focus({ preventScroll: true });
        };
        addEventListener('pointermove', m); addEventListener('pointerup', u);
      };
      const editor = () => {
        const s = cur(), th = PP_TH[s.th], box = q('.pp-sl');
        box.style.background = th[1]; box.style.color = th[2]; box.className = 'pp-sl ' + s.lay; box.innerHTML = '';
        const ph = (k, el, hint) => {
          el.placeholder = hint; el.value = s[k]; el.className = 'pe-' + k + (S.sel === k ? ' sel' : ''); el.style.cssText = css(s.ft[k] || {}, k === 'title' ? (s.lay === 'title' ? 7 : 6) : 4.2);
          el.oninput = () => { s[k] = el.value; thumbs(); check(); };
          el.onfocus = () => { if (S.sel === k) return; S.sel = k; root.querySelectorAll('.pp-sl .sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); ribbon(); };
          box.appendChild(el);
        };
        if (s.lay !== 'blank') ph('title', document.createElement('input'), 'Заголовок слайда');
        if (s.lay === 'title') ph('text', document.createElement('input'), 'Підзаголовок');
        if (s.lay === 'obj') ph('text', document.createElement('textarea'), 'Текст слайда');
        s.objs.forEach((b, i) => {
          const d = document.createElement('div'); d.className = 'pe-o' + (S.sel === i ? ' sel' : ''); d.style.cssText = `left:${b.x}%;top:${b.y}%;` + css(b, b.e ? b.w : 4.6);
          if (b.e) d.textContent = b.e;
          else {
            const n = document.createElement('input'); n.type = 'text'; n.value = b.t; n.style.cssText = 'font:inherit;color:inherit;width:' + Math.max(6, b.t.length + 2) + 'ch';
            n.oninput = () => { b.t = n.value; n.style.width = Math.max(6, b.t.length + 2) + 'ch'; thumbs(); check(); }; d.appendChild(n);
          }
          d.onpointerdown = (e) => { if (e.target.tagName === 'INPUT' && S.sel === i) return; e.preventDefault(); drag(e, i, false, box, d); };
          if (S.sel === i) {
            if (b.e) { const h = document.createElement('span'); h.className = 'pe-h'; h.title = 'Змінити розмір'; h.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); drag(e, i, true, box, d); }; d.appendChild(h); }
            const x = document.createElement('span'); x.className = 'pe-x'; x.textContent = '✖'; x.title = 'Видалити';
            x.onpointerdown = (e) => { e.stopPropagation(); e.preventDefault(); removeObj(i); }; d.appendChild(x);
          }
          box.appendChild(d);
        });
        box.onpointerdown = (e) => { if (e.target === box && S.sel !== null) { S.sel = null; render(); } };
      };
      const removeObj = (i) => { cur().objs.splice(i, 1); S.sel = null; S.deleted++; SoundFX.click(); render(); };
      const ribbon = () => {
        q('.pp-tabs').innerHTML = tabs.map(t => `<button type="button" class="${t === tab ? 'on' : ''}" data-t="${t}">${PP_TAB[t]}</button>`).join('');
        root.querySelectorAll('.pp-tabs button').forEach(b => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { tab = b.dataset.t; pop = ''; SoundFX.click(); ribbon(); }; });
        const f = part(), s = cur(), B = (a, t, on) => `<button type="button" data-a="${a}" class="${on ? 'on' : ''}">${t}</button>`;
        const fxOf = S.sel === null ? '' : typeof S.sel === 'number' ? (s.objs[S.sel] || {}).fx || '' : s.fx[S.sel] || '';
        const H = {
          home: () => B('new', '➕ Створити слайд') + `<label>Макет: <select data-a="lay">${Object.entries(PP_LAY).map(([k, t]) => `<option value="${k}"${s.lay === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
            + B('del', '🗑 Видалити') + B('up', '⬆') + B('dn', '⬇') + B('big', 'A▲') + B('sm', 'A▼') + B('b', '<b>Ж</b>', f && f.b) + B('i', '<i>К</i>', f && f.i)
            + ['#1e293b', '#dc2626', '#2563eb', '#16a34a', '#ffffff'].map(c => `<button type="button" class="cc" data-a="c" data-c="${c}" style="background:${c}" title="Колір тексту"></button>`).join(''),
          insert: () => B('new', '➕ Створити слайд') + B('pics', '🖼️ Зображення', pop === 'pics') + B('shapes', '🔷 Фігури', pop === 'shapes') + B('tb', '🔤 Напис')
            + (pop ? `<div class="pp-pop">${(pop === 'pics' ? pics : ['⬛', '🔵', '🔺', '⭐', '❤️', '➡️']).map(p => `<button type="button" data-p="${p}">${p}</button>`).join('')}</div>` : ''),
          design: () => '<b>Теми:</b>' + PP_TH.map((t, i) => `<button type="button" data-a="th" data-c="${i}" class="${s.th === i ? 'on' : ''}" style="background:${t[1]};color:${t[2]}">${t[0]}</button>`).join(''),
          trans: () => '<b>Перехід до слайда:</b>' + PP_TR.map(([k, t]) => `<button type="button" data-a="tr" data-c="${k}" class="${s.trans === k ? 'on' : ''}">${t}</button>`).join('') + B('trall', 'Застосувати до всіх'),
          anim: () => S.sel === null ? '<span class="pp-tip">👆 Спершу виділи об’єкт на слайді</span>'
            : '<b>Ефект:</b>' + PP_FX.map(([k, t]) => `<button type="button" data-a="fx" data-c="${k}" class="${fxOf === k ? 'on' : ''}">${t}</button>`).join(''),
          show: () => B('play', '▶ З початку (F5)') + B('playcur', '▶ З поточного слайда (Shift+F5)')
        };
        q('.pp-rib').innerHTML = H[tab]();
        root.querySelectorAll('.pp-rib [data-a]').forEach(b => {
          const go = () => act(b.dataset.a, b.dataset.c, b);
          if (b.tagName === 'SELECT') b.onchange = go; else { b.onmousedown = (e) => e.preventDefault(); b.onclick = go; }
        });
        root.querySelectorAll('.pp-pop button').forEach(b => b.onclick = () => {
          const n = s.objs.length; s.objs.push({ e: b.dataset.p, x: 62 - (n % 3) * 24, y: 46 + (n % 2) * 8, w: 16, shape: pop === 'shapes' });
          S.sel = n; pop = ''; SoundFX.click(); render();
        });
      };
      const act = (a, c, el) => {
        const s = cur(), f = part(); SoundFX.click();
        const need = () => { if (!f) toast2('👆 Спершу клацни на текст або малюнок'); return f; };
        if (a === 'new') { if (S.slides.length >= 8) return toast2('Досить слайдів 🙂'); S.slides.splice(S.cur + 1, 0, mk({ th: s.th })); S.cur++; S.sel = null; }
        else if (a === 'del') { if (S.slides.length < 2) return toast2('Останній слайд не видаляємо'); S.slides.splice(S.cur, 1); S.cur = Math.max(0, S.cur - 1); S.sel = null; S.deleted++; }
        else if (a === 'up' || a === 'dn') { const j = S.cur + (a === 'up' ? -1 : 1); if (j < 0 || j >= S.slides.length) return; [S.slides[S.cur], S.slides[j]] = [S.slides[j], S.slides[S.cur]]; S.cur = j; S.reordered++; }
        else if (a === 'lay') { s.lay = el.value; S.sel = null; }
        else if (a === 'th') S.slides.forEach(x => { x.th = +c; });
        else if (a === 'tr') s.trans = c;
        else if (a === 'trall') S.slides.forEach(x => { x.trans = s.trans; });
        else if (a === 'fx') { if (typeof S.sel === 'number') s.objs[S.sel].fx = c; else if (c) s.fx[S.sel] = c; else delete s.fx[S.sel]; }
        else if (a === 'tb') { s.objs.push({ t: 'Напис', x: 8, y: 74 }); S.sel = s.objs.length - 1; }
        else if (a === 'pics' || a === 'shapes') { pop = pop === a ? '' : a; return ribbon(); }
        else if (a === 'big' || a === 'sm') {
          if (!need()) return;
          const k = a === 'big' ? 1.2 : .83;
          if (f.e) f.w = Math.max(5, Math.min(45, f.w * k)); else f.k = Math.max(.5, Math.min(2.2, (f.k || 1) * k));
        }
        else if (a === 'b' || a === 'i') { if (!need()) return; f[a] = !f[a]; }
        else if (a === 'c') { if (!need()) return; f.c = c; }
        else if (a === 'play' || a === 'playcur') return show(a === 'playcur');
        render();
      };
      // Показ слайдів
      const show = (fromCur) => { showing = { i: fromCur ? S.cur : 0, fromCur }; q('.pp-show').hidden = false; paint(); document.addEventListener('keydown', keys, true); };
      const paint = () => {
        const b = q('.pp-show');
        if (showing.i >= S.slides.length) { b.innerHTML = '<div class="pp-end">Кінець показу слайдів. Клацни, щоб вийти.</div>'; showing.end = true; }
        else { const s = S.slides[showing.i]; b.innerHTML = `<div class="pp-fit tr-${s.trans || 'no'}">${view(s, true)}</div><div class="pp-hint">Клацай мишею — далі • Esc — вийти</div>`; }
        b.onclick = nextS;
      };
      const nextS = () => {
        if (showing.end) return endS(true);
        const h = q('.pp-show [data-fx][hidden]');
        if (h) { h.hidden = false; h.classList.add('fx-' + h.dataset.fx); } else { showing.i++; paint(); }
      };
      const endS = (full) => { if (full) { S.shown++; if (showing.fromCur) S.shownCur++; } showing = null; q('.pp-show').hidden = true; document.removeEventListener('keydown', keys, true); check(); };
      const keys = (e) => {
        if (!showing || !['Escape', 'ArrowRight', 'ArrowDown', ' ', 'Enter', 'PageDown'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') endS(false); else nextS();
      };
      root.addEventListener('keydown', (e) => {
        if (e.key === 'F5') { e.preventDefault(); if (!showing) show(e.shiftKey); }
        if (e.key === 'Delete' && typeof S.sel === 'number' && e.target.tagName !== 'INPUT') removeObj(S.sel);
      });
      if (o.save) q('.pp-sv button').onclick = () => {
        const n = q('.pp-sv input').value.trim();
        if (!n) { SoundFX.error(); return toast2('Введи ім’я файлу'); }
        S.saved = n; q('.pp-nm').textContent = n + '.pptx — PowerPoint'; SoundFX.success(); toast2('💾 Збережено: ' + n); check();
      };
      const render = () => {
        thumbs(); editor(); ribbon(); check();
        const t = q('.pp-tn.on'), p = q('.pp-th'); if (t) p.scrollTop = Math.max(0, t.offsetTop - p.clientHeight / 2);
      };
      render();
      return S;
    }

    // --- Візерунок на клітинках: makePix(id, {rows:['rr..',…], cols:{r:'#dc2626'}, given:K, ok}) — перші K стовпчиків дано, решту продовжити ---
    function makePix(id, o) {
      const root = $id(id), H = o.rows.length, W = o.rows[0].length, keys = Object.keys(o.cols);
      let cur = keys[0], down = false, won = false;
      const cell = [...Array(H)].map((_, r) => [...Array(W)].map((_, c) => c < o.given ? o.rows[r][c] : '.'));
      const cs = Math.floor(Math.min(1000 / W, 250 / H));
      root.innerHTML = `<div style="display:flex;gap:10px;justify-content:center;align-items:center;margin-bottom:8px;flex-wrap:wrap;"><b>✏️ Колір:</b>${keys.map(k => `<button type="button" class="px-c" data-k="${k}" style="background:${o.cols[k]}"></button>`).join('')}
        <button type="button" class="px-c" data-k="." title="Гумка">🧽</button><span class="scr-fb" style="min-width:280px"></span></div><div class="px-g" style="grid-template-columns:repeat(${W},${cs}px)"></div>`;
      const g = root.querySelector('.px-g'), fb = root.querySelector('.scr-fb');
      const pal = () => root.querySelectorAll('.px-c').forEach(b => b.classList.toggle('on', b.dataset.k === cur));
      root.querySelectorAll('.px-c').forEach(b => b.onclick = () => { cur = b.dataset.k; SoundFX.click(); pal(); });
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        const d = document.createElement('span'); d.style.height = cs + 'px'; d.style.background = o.cols[cell[r][c]] || '#fff'; if (c < o.given) d.className = 'gv'; if (c === o.given) d.className = 'st';
        const put = () => { if (c < o.given || won) return; cell[r][c] = cur; d.style.background = o.cols[cur] || '#fff'; test(); };
        d.onpointerdown = (e) => { e.preventDefault(); down = true; if (d.hasPointerCapture && d.hasPointerCapture(e.pointerId)) d.releasePointerCapture(e.pointerId); put(); };
        d.onpointerenter = () => { if (down) put(); };
        g.appendChild(d);
      }
      addEventListener('pointerup', () => { down = false; });
      const test = () => {
        let bad = 0, left = 0;
        for (let r = 0; r < H; r++) for (let c = o.given; c < W; c++) { const w = o.rows[r][c], h = cell[r][c]; if (h !== w) { if (h === '.') left++; else bad++; } }
        if (!bad && !left) { won = true; fb.className = 'scr-fb ok'; fb.textContent = '✅ ' + (o.ok || 'Орнамент готовий!'); SoundFX.success(); launchFireworksBurst(false); }
        else { fb.className = 'scr-fb' + (bad ? ' bad' : ''); fb.textContent = bad ? `❌ Не так зафарбовано: ${bad}` : `Залишилося клітинок: ${left}`; }
      };
      root.solve = () => { for (let r = 0; r < H; r++) for (let c = o.given; c < W; c++) { cell[r][c] = o.rows[r][c]; g.children[r * W + c].style.background = o.cols[cell[r][c]] || '#fff'; } test(); };
      pal(); test();
    }

    // --- Гра, якою керують стрілками. Учень сам добирає «змінити x/y на …» для кожної стрілки, потім грає.
    // makeKeyGame(id, {me, at:[x,y], goal:{x,y,e}, walls:[[x,y,ширина,висота]] (лівий нижній кут), items:[{x,y,e}], mobs:[{e,x,y,v}], levels, back, step, ok}) ---
    function makeKeyGame(id, o) {
      const root = $id(id); root.classList.add('kg');
      const K = [['r', '➡', 'ArrowRight', 'x', 1], ['l', '⬅', 'ArrowLeft', 'x', -1], ['u', '⬆', 'ArrowUp', 'y', 1], ['d', '⬇', 'ArrowDown', 'y', -1]], st = o.step || 10;
      const sel = (k, j, l) => `<select data-k="${k}${j}"><option value="">?</option>${l.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
      root.innerHTML = `<div class="kg-side"><div class="scr-h">🧩 Добери команди для стрілок</div>${K.map(k => `<div class="scb-col"><span class="scb ev">коли натиснуто ${k[1]}</span><span class="scb motion">змінити ${sel(k[0], 0, [['x', 'x'], ['y', 'y']])} на ${sel(k[0], 1, [[st, st], [-st, '−' + st]])}</span></div>`).join('')}
        <div style="display:flex;gap:8px;"><button type="button" class="btn btn-sm btn-success kg-go">🏳️ Грати</button><button type="button" class="btn btn-sm btn-secondary t-only kg-sol">👁 Розв’язок</button></div></div>
        <div class="kg-mid"><svg class="scr-stage" viewBox="-240 -180 480 360"></svg></div>
        <div class="kg-ctl"><div class="scr-fb"></div><div class="kg-pad">${['u', 'l', 'd', 'r'].map(k => `<button type="button" class="btn btn-primary" data-p="${k}" style="grid-area:${k}">${K.find(x => x[0] === k)[1]}</button>`).join('')}</div></div>`;
      const q = (s) => root.querySelector(s), svg = q('.scr-stage'), fb = q('.scr-fb');
      const say = (t, c) => { fb.innerHTML = t; fb.className = 'scr-fb ' + (c || ''); };
      let p, got, lvl = 1, on = false, won = false, mobs = [], trail = [], timer = 0;
      const L = o.levels || 1, start = () => { p = o.at.slice(); got = new Set(); trail = [p.slice()]; };
      const spawn = () => { mobs = (o.mobs || []).slice(0, o.levels ? lvl : 99).map(m => ({ ...m })); };
      const hitWall = (x, y) => (o.walls || []).some(w => x > w[0] - 12 && x < w[0] + w[2] + 12 && y > w[1] - 12 && y < w[1] + w[3] + 12);
      const T = (e, x, y, s) => `<text x="${x}" y="${-y}" font-size="${s}" text-anchor="middle" dominant-baseline="central">${e}</text>`;
      const draw = () => {
        svg.innerHTML = `<rect x="-240" y="-180" width="480" height="360" fill="${o.back || '#fff'}"/>` + (o.walls || []).map(w => `<rect x="${w[0]}" y="${-w[1] - w[3]}" width="${w[2]}" height="${w[3]}" rx="6" fill="${o.wallC || '#92400e'}"/>`).join('')
          + (o.trail ? `<polyline points="${trail.map(t => t[0] + ',' + -t[1]).join(' ')}" fill="none" stroke="#e11d48" stroke-width="4" stroke-linejoin="round"/>` : '')
          + (o.items || []).map((b, i) => got.has(i) ? '' : T(b.e, b.x, b.y, 30)).join('') + (o.goal ? T(o.goal.e, o.goal.x, o.goal.y, 38) : '') + mobs.map(m => T(m.e, m.x, m.y, 38)).join('') + T(o.me, p[0], p[1], 32);
      };
      const bump = (t) => { SoundFX.error(); start(); draw(); say('💥 ' + t + ' — повертаємося на початок', 'bad'); };
      let quiet = 0; const stop = () => { if (on) quiet = Date.now() + 1500; on = false; clearInterval(timer); };  // після фінішу стрілки ще мить не гортають слайди
      const test = () => {
        if (hitWall(p[0], p[1])) return bump('Торкнулися стіни');
        if (mobs.some(m => Math.hypot(m.x - p[0], m.y - p[1]) < 30)) return bump('Торкнулися ' + mobs[0].e);
        (o.items || []).forEach((b, i) => { if (!got.has(i) && Math.hypot(b.x - p[0], b.y - p[1]) < 26) { got.add(i); SoundFX.pop(); } });
        const left = (o.items || []).length - got.size;
        if (o.goal ? Math.hypot(o.goal.x - p[0], o.goal.y - p[1]) < 26 : !left) {
          if (left) return say(`Спершу збери все! Залишилося: ${left}`, 'bad');
          if (lvl < L) { lvl++; start(); spawn(); SoundFX.success(); return say(`🎉 Рівень ${lvl} з ${L}! Стало складніше`, 'ok'); }
          stop(); SoundFX.success(); say('✅ ' + (o.ok || 'Гру пройдено!'), 'ok'); if (!won) { won = true; launchFireworksBurst(false); }
        }
      };
      const step = (k) => {
        if (!on) return say('👆 Спершу натисни «🏳️ Грати»');
        const ax = q(`[data-k="${k}0"]`).value, n = +q(`[data-k="${k}1"]`).value, i = ax === 'x' ? 0 : 1, m = i ? 165 : 225;
        p[i] = Math.max(-m, Math.min(m, p[i] + n)); trail.push(p.slice()); test(); draw();
      };
      q('.kg-go').onclick = () => {
        if ([...root.querySelectorAll('select')].some(s => !s.value)) { SoundFX.error(); return say('🤔 Добери x або y і число для кожної стрілки', 'bad'); }
        stop(); SoundFX.click(); document.activeElement.blur(); lvl = 1; start(); spawn(); on = true; draw(); say('🎮 Керуй стрілками на клавіатурі або кнопками' + (L > 1 ? `. Рівень 1 з ${L}` : ''));
        if (mobs.length) timer = setInterval(() => { if (!svg.getClientRects().length) return; mobs.forEach(m => { m.y += m.v; if (Math.abs(m.y) > 150) { m.v = -m.v; m.y += 2 * m.v; } }); test(); draw(); }, 60);
      };
      root.querySelectorAll('select').forEach(s => s.onchange = () => { SoundFX.click(); });
      q('.kg-sol').onclick = () => { K.forEach(k => { q(`[data-k="${k[0]}0"]`).value = k[3]; q(`[data-k="${k[0]}1"]`).value = k[4] * st; }); SoundFX.click(); };
      root.querySelectorAll('.kg-pad button').forEach(b => b.onclick = () => step(b.dataset.p));
      document.addEventListener('keydown', (e) => {
        const k = K.find(x => x[2] === e.key); if (!k || !(on || Date.now() < quiet) || !svg.getClientRects().length || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        e.preventDefault(); e.stopPropagation(); if (on) step(k[0]);
      }, true);
      if (o.free) { K.forEach(k => { q(`[data-k="${k[0]}0"]`).value = k[3]; q(`[data-k="${k[0]}1"]`).value = k[4] * st; }); q('.kg-sol').remove(); root.querySelectorAll('.kg-side .scb-col,.kg-side .scr-h').forEach(e => e.style.display = 'none'); root.style.gridTemplateColumns = '150px 1fr 230px'; q('.kg-side').style.justifyContent = 'center'; }  // free — без складання програми, просто гра стрілками
      start(); spawn(); draw(); say(o.hint || (o.free ? '👈 Натисни «🏳️ Грати»' : '👈 x — вправо і вліво, y — вгору і вниз'));
    }

    // --- Клавіатурний тренажер. makeType(id, {lines:['фіва олдж', …]}) — друкуємо рядки;
    //     {fall:'фівапролджє', need:15} — літери падають, треба встигнути натиснути. Мова Windows не важить (фізичні клавіші). ---
    function makeType(id, o) {
      const R = [['KeyQй', 'KeyWц', 'KeyEу', 'KeyRк', 'KeyTе', 'KeyYн', 'KeyUг', 'KeyIш', 'KeyOщ', 'KeyPз', 'BracketLeftх', 'BracketRightї'], ['KeyAф', 'KeySі', 'KeyDв', 'KeyFа', 'KeyGп', 'KeyHр', 'KeyJо', 'KeyKл', 'KeyLд', 'Semicolonж', 'Quoteє', 'Backslashґ'], ['KeyZя', 'KeyXч', 'KeyCс', 'KeyVм', 'KeyBи', 'KeyNт', 'KeyMь', 'Commaб', 'Periodю']];
      const C = ['#fecaca', '#fed7aa', '#fef08a', '#bbf7d0', '#bbf7d0', '#bae6fd', '#bae6fd', '#ddd6fe', '#fbcfe8', '#fecaca', '#fecaca', '#fecaca'], M = { Space: ' ' }; R.flat().forEach(k => { M[k.slice(0, -1)] = k.slice(-1); });
      const root = $id(id); root.classList.add('ty');
      root.innerHTML = `<div class="ty-top"><button type="button" class="btn btn-success ty-go">▶ Почати</button><div class="scr-fb">Постав пальці на основний ряд: ф і в а — о л д ж</div></div><div class="ty-win"></div><div class="ty-kb">${R.map((r, i) => `<div style="padding-left:${i * 22}px">${r.map((k, c) => `<span data-c="${k.slice(0, -1)}" class="${/[ао]$/.test(k) ? 'home' : ''}" style="background:${C[c]}">${k.slice(-1).toUpperCase()}</span>`).join('')}</div>`).join('')}<div><span data-c="Space" class="sp">пропуск</span></div></div>`;
      const q = (s) => root.querySelector(s), win = q('.ty-win'), fb = q('.scr-fb'); let on = false, won = false, li = 0, pos = 0, miss = 0, hit = 0, drops = [], tm = 0, left = 0;
      const say = (t, c) => { fb.innerHTML = t; fb.className = 'scr-fb ' + (c || ''); };
      const mark = (ch) => root.querySelectorAll('.ty-kb span').forEach(k => k.classList.toggle('need', ch != null && M[k.dataset.c] === ch));
      const fin = (t) => { on = false; clearInterval(tm); mark(null); SoundFX.success(); say('✅ ' + t, 'ok'); q('.ty-go').textContent = '🔄 Ще раз'; if (!won) { won = true; launchFireworksBurst(false); } };
      const line = () => { const L = o.lines[li]; win.innerHTML = `<div class="ty-line">${[...L].map((c, i) => `<span class="${i < pos ? 'ok' : i === pos ? 'cur' : ''}">${c === ' ' ? '␣' : c}</span>`).join('')}</div>`; mark(L[pos]); };
      const fall = () => { win.innerHTML = drops.map(d => `<b style="left:${d.x}%;top:${d.y}%">${d.c.toUpperCase()}</b>`).join(''); };
      const tick = () => { if (!win.getClientRects().length) return; if (++left % 26 === 1) drops.push({ c: o.fall[Math.floor(Math.random() * o.fall.length)], x: 4 + Math.random() * 88, y: 0 }); drops.forEach(d => { d.y += .9; }); const n = drops.length; drops = drops.filter(d => d.y < 84); miss += n - drops.length; mark(drops[0] ? drops[0].c : null); fall(); };
      q('.ty-go').onclick = () => { clearInterval(tm); document.activeElement.blur(); SoundFX.click(); on = true; li = pos = miss = hit = left = 0; drops = []; if (o.fall) { say(`⌨️ Злови ${o.need} літер`); tm = setInterval(tick, 50); } else { say(`⌨️ Рядок 1 з ${o.lines.length}`); line(); } };
      document.addEventListener('keydown', (e) => {
        if (!on || e.ctrlKey || e.altKey || e.metaKey || !root.getClientRects().length || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        const ch = M[e.code]; if (!ch) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return;
        const k = q(`[data-c="${e.code}"]`); k.classList.add('hit'); setTimeout(() => k.classList.remove('hit'), 140);
        if (o.fall) { if (ch === ' ') return; const i = drops.findIndex(d => d.c === ch); if (i < 0) { SoundFX.error(); return; } drops.splice(i, 1); hit++; SoundFX.pop(); say(`⌨️ Спіймано: ${hit} з ${o.need}`); fall(); if (hit >= o.need) { win.innerHTML = ''; fin('Усі літери спіймано!'); } return; }
        if (ch !== o.lines[li][pos]) { miss++; SoundFX.error(); return say(`🤔 Потрібна клавіша «${o.lines[li][pos] === ' ' ? 'пропуск' : o.lines[li][pos].toUpperCase()}» — вона світиться`, 'bad'); }
        if (++pos === o.lines[li].length) { pos = 0; if (++li === o.lines.length) { li--; win.innerHTML = '<div class="ty-line">🏆</div>'; return fin(`Готово! Помилок: ${miss}`); } SoundFX.success(); say(`👏 Рядок ${li + 1} з ${o.lines.length}`, 'ok'); }
        line();
      }, true);
      if (!o.fall) line();
    }

    // --- Пошук слів у прямокутнику. makeFind(id, {w, h, words:['СЛОВО', …]}) — клацнути першу й останню літеру слова. ---
    function makeFind(id, o) {
      const root = $id(id), A = 'АБВГДЕИКЛМНОПРСТУ', g = [...Array(o.h)].map(() => Array(o.w).fill('')), sp = {}, rnd = (n) => Math.floor(Math.random() * n); root.classList.add('fw');
      o.words.slice().sort((a, b) => b.length - a.length).forEach(w => { for (let t = 0; t < 3000; t++) { const v = w.length <= o.h && rnd(2), x = rnd(o.w - (v ? 0 : w.length - 1)), y = rnd(o.h - (v ? w.length - 1 : 0)), at = [...w].map((c, i) => [x + (v ? 0 : i), y + (v ? i : 0), c]); if (at.every(([a, b, c]) => !g[b][a] || (g[b][a] === c && !Object.values(sp).some(z => z.v === !!v)))) { at.forEach(([a, b, c]) => { g[b][a] = c; }); sp[w] = { at, v: !!v }; break; } } });
      root.innerHTML = `<div class="fw-g" style="grid-template-columns:repeat(${o.w},1fr)">${g.map((r, y) => r.map((c, x) => `<button type="button" data-x="${x}" data-y="${y}">${c || A[rnd(A.length)]}</button>`).join('')).join('')}</div><div class="fw-s"><div class="scr-h">🔎 Знайди слова</div>${o.words.map(w => `<div class="tl-item" data-w="${w}"><span class="ck">⬜</span><span>${w}</span></div>`).join('')}<div class="scr-fb">👆 Клацни першу і останню літеру слова</div></div>`;
      const fb = root.querySelector('.scr-fb'), cell = (x, y) => root.querySelector(`[data-x="${x}"][data-y="${y}"]`); let a = null; const got = new Set();
      root.querySelectorAll('.fw-g button').forEach(b => b.onclick = () => {
        SoundFX.click(); const p = [+b.dataset.x, +b.dataset.y]; if (!a) { a = p; b.classList.add('sel'); return; }
        cell(...a).classList.remove('sel'); const k = [a, p].map(String).sort().join('|'); a = null;
        const w = Object.keys(sp).find(z => !got.has(z) && [sp[z].at[0], sp[z].at[z.length - 1]].map(t => t.slice(0, 2)).map(String).sort().join('|') === k);
        if (!w) { SoundFX.error(); fb.className = 'scr-fb bad'; fb.textContent = '🤔 Тут слова немає. Шукай далі!'; return; }
        got.add(w); sp[w].at.forEach(t => cell(t[0], t[1]).classList.add('ok')); const el = root.querySelector(`[data-w="${w}"]`); el.classList.add('ok'); el.querySelector('.ck').textContent = '✅'; SoundFX.success(); fb.className = 'scr-fb ok'; fb.textContent = `✅ «${w}» — знайдено!`; if (got.size === o.words.length) launchFireworksBurst(false);
      });
    }

    // --- Навчальний браузер (справжній Інтернет не відкриває). makeBrowser(id, {sites:{'адреса':{t,e,html}}, finds:[{k:['слово'],need,a}], bm:true, tasks:[{k,t,on|ok}]})
    // у html сторінки: <a data-go="адреса">…</a>, <span data-img="Назва">🐬</span> (права кнопка → «Зберегти зображення як…»). Події: go:адреса, type, link, find, find:адреса, back, tab, bm, bmgo, img, img:Назва ---
    function makeBrowser(id, o) {
      const root = $id(id); root.classList.add('br'); let tabs = [{ h: [''], i: 0 }], cur = 0; const bms = [];
      root.innerHTML = `<div class="br-win"><div class="br-tabs"></div><div class="br-bar"><button type="button" data-a="back" title="Назад">⬅</button><button type="button" data-a="fwd" title="Уперед">➡</button><button type="button" data-a="re" title="Перезавантажити">🔄</button><input type="text" class="br-ad" data-lang="en" placeholder="Адреса сайту" autocomplete="off" spellcheck="false"><button type="button" data-a="go">Перейти</button>${o.bm ? '<button type="button" data-a="bm" title="Зробити закладку">⭐</button>' : ''}</div>${o.bm ? '<div class="br-bm"></div>' : ''}<div class="br-pg"></div></div><div><div id="${id}_tl"></div><div class="scr-fb" style="margin-top:8px"></div></div>`;
      const q = (s) => root.querySelector(s), pg = q('.br-pg'), fb = q('.scr-fb'), tl = taskList(id + '_tl', o.tasks), T = () => tabs[cur], adr = () => T().h[T().i], clean = (s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
      const say = (t, c) => { fb.innerHTML = t; fb.className = 'scr-fb ' + (c || ''); }, ev = (e) => o.tasks.forEach(t => { if ([].concat(t.on).includes(e)) tl.done(t.k); });
      const name = (a) => a.startsWith('?') ? '🔎 ' + a.slice(1) : o.sites[a] ? o.sites[a].e + ' ' + o.sites[a].t : a ? '⚠️ Не знайдено' : '🏠 Нова вкладка';
      const open = (a, how) => { const t = T(); t.h = t.h.slice(0, t.i + 1); t.h.push(a); t.i++; draw(); if (how) ev(how); ev('go:' + a); };
      const find = (s) => { if (!s.trim()) return say('⌨️ Спершу введи ключові слова', 'bad'); open('?' + s.trim()); };
      function draw() {
        const a = adr(); q('.br-tabs').innerHTML = tabs.map((t, i) => `<span class="${i === cur ? 'on' : ''}" data-tab="${i}">${name(t.h[t.i])}${tabs.length > 1 ? ` <i data-x="${i}">✕</i>` : ''}</span>`).join('') + '<span data-tab="new" title="Нова вкладка">＋</span>';
        q('.br-ad').value = a.startsWith('?') ? 'poshuk.test' : a; if (o.bm) { q('.br-bm').innerHTML = bms.length ? bms.map((b, i) => `<span data-bm="${b}">${name(b)} <i data-bx="${i}">✕</i></span>`).join('') : '<small>Панель закладок: тут з’являться закладки ⭐</small>'; q('[data-a=bm]').classList.toggle('on', bms.includes(a)); }
        if (!a || a.startsWith('?')) { const s = a.slice(1), w = s.toLowerCase().split(/[^a-zа-яіїєґ’'0-9]+/i), r = (o.finds || []).filter(f => s && f.k.filter(k => w.some(z => z.startsWith(k))).length >= (f.need || 1));
          pg.innerHTML = `<div class="br-s"><b>🔎 Пошук</b><div><input type="text" class="br-q" placeholder="Ключові слова" autocomplete="off"><button type="button" class="btn btn-sm btn-primary br-f">Знайти</button></div></div>` + (s ? r.length ? r.map(f => `<div class="br-r"><a data-go="${f.a}">${o.sites[f.a].e} ${o.sites[f.a].t}</a><small>${f.a}</small></div>`).join('') : '<p>😕 Нічого не знайдено. Перевір слова або добери інші.</p>' : ''); pg.querySelector('.br-q').value = s; if (r.length) { ev('find'); r.forEach(f => ev('find:' + f.a)); } }
        else pg.innerHTML = o.sites[a] ? o.sites[a].html : '<p style="font-size:1.1rem">⚠️ Такої сторінки немає. Перевір, чи правильно введено адресу.</p>';
        pg.scrollTop = 0;
      }
      root.addEventListener('click', (e) => {
        const c = (s) => e.target.closest(s); let x; const m = pg.querySelector('.br-ctx');
        if ((x = c('[data-sv]'))) { const im = x.dataset.sv; SoundFX.click(); m.innerHTML = `<b>Ім’я файлу:</b> <input type="text" class="br-n" style="width:150px"> <button type="button" class="btn btn-sm btn-success" data-ok="${im}">Зберегти</button>`; m.querySelector('input').focus(); return; }
        if ((x = c('[data-ok]'))) { const n = m.querySelector('input').value.trim(); if (!n) { SoundFX.error(); return say('⌨️ Введи ім’я файлу', 'bad'); } m.remove(); say(`💾 Збережено: ${n.replace(/[<>&]/g, '')}.png`, 'ok'); ev('img'); ev('img:' + x.dataset.ok); return; }
        if (m && !c('.br-ctx')) m.remove();
        if ((x = c('[data-x]'))) { const i = +x.dataset.x; tabs.splice(i, 1); cur = Math.min(cur > i ? cur - 1 : cur, tabs.length - 1); SoundFX.click(); return draw(); }
        if ((x = c('[data-bx]'))) { bms.splice(+x.dataset.bx, 1); SoundFX.click(); draw(); return ev('bmx'); }
        if ((x = c('[data-tab]'))) { SoundFX.click(); if (x.dataset.tab === 'new') { if (tabs.length > 3) return; tabs.push({ h: [''], i: 0 }); cur = tabs.length - 1; draw(); return ev('tab'); } cur = +x.dataset.tab; return draw(); }
        if ((x = c('[data-bm]'))) { SoundFX.click(); return open(x.dataset.bm, 'bmgo'); }
        if ((x = c('[data-go]'))) { SoundFX.click(); return open(x.dataset.go, 'link'); }
        if (c('.br-f')) { SoundFX.click(); return find(pg.querySelector('.br-q').value); }
        if (c('[data-img]')) return say('👉 Для малюнка потрібна права кнопка миші');
        if (!(x = c('[data-a]'))) return; const t = T(), k = x.dataset.a; SoundFX.click();
        if (k === 'go') { const a = clean(q('.br-ad').value); if (!a) return say('⌨️ Введи адресу сайту', 'bad'); return open(a, o.sites[a] ? 'type' : ''); }
        if (k === 'back') { if (!t.i) return say('⬅ Попередньої сторінки ще немає'); t.i--; draw(); return ev('back'); }
        if (k === 'fwd') { if (t.i < t.h.length - 1) { t.i++; draw(); } return; }
        if (k === 'bm') { const a = adr(); if (!o.sites[a]) return say('⭐ Спершу відкрий сайт', 'bad'); if (!bms.includes(a)) { bms.push(a); draw(); ev('bm'); ev('bm:' + a); } return; } draw();
      });
      if (JSON.stringify(o.sites).includes('data-img')) root.dataset.rclick = '';
      root.addEventListener('contextmenu', (e) => { const i = e.target.closest('[data-img]'); if (!i) return; e.preventDefault(); const old = pg.querySelector('.br-ctx'); if (old) old.remove(); SoundFX.click(); const d = document.createElement('div'); d.className = 'br-ctx'; d.innerHTML = `<button type="button" data-sv="${i.dataset.img}">💾 Зберегти зображення як…</button>`; i.after(d); });
      root.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; if (e.target.matches('.br-ad')) q('[data-a=go]').click(); else if (e.target.matches('.br-q')) q('.br-f').click(); else if (e.target.matches('.br-n')) pg.querySelector('[data-ok]').click(); });
      draw(); say(o.hint || '');
    }
