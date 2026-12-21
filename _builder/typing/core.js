    /* =====================================================================
       ТРЕНАЖЕР ДРУКУ — ЛОГІКА (без інтерфейсу; перевіряється тестами)
       ---------------------------------------------------------------------
       Розкладка ЙЦУКЕН за фізичними клавішами (e.code), пальці, рівні груп,
       складання вправ, підрахунок швидкості й точності, розминка, зірочки,
       значки, пари для перегонів, «привид», сховище TypingStore.
       ===================================================================== */
    var TT = (() => {
      /* ---------- Розкладка: e.code → [звичайний, із Shift] ---------- */
      const UK = {
        Backquote: ["'", "'"], Digit1: ['1', '!'], Digit2: ['2', '"'], Digit3: ['3', '№'], Digit4: ['4', ';'],
        Digit5: ['5', '%'], Digit6: ['6', ':'], Digit7: ['7', '?'], Digit8: ['8', '*'], Digit9: ['9', '('], Digit0: ['0', ')'],
        Minus: ['-', '_'], Equal: ['=', '+'],
        KeyQ: 'й', KeyW: 'ц', KeyE: 'у', KeyR: 'к', KeyT: 'е', KeyY: 'н', KeyU: 'г', KeyI: 'ш', KeyO: 'щ', KeyP: 'з',
        BracketLeft: 'х', BracketRight: 'ї', Backslash: 'ґ',
        KeyA: 'ф', KeyS: 'і', KeyD: 'в', KeyF: 'а', KeyG: 'п', KeyH: 'р', KeyJ: 'о', KeyK: 'л', KeyL: 'д',
        Semicolon: 'ж', Quote: 'є',
        KeyZ: 'я', KeyX: 'ч', KeyC: 'с', KeyV: 'м', KeyB: 'и', KeyN: 'т', KeyM: 'ь', Comma: 'б', Period: 'ю',
        Slash: ['.', ','], IntlBackslash: ['/', '|'], Space: [' ', ' ']
      };
      // Рядки екранної клавіатури: [code, ширина]
      const ROWS = [
        [['Backquote', 1], ['Digit1', 1], ['Digit2', 1], ['Digit3', 1], ['Digit4', 1], ['Digit5', 1], ['Digit6', 1], ['Digit7', 1], ['Digit8', 1], ['Digit9', 1], ['Digit0', 1], ['Minus', 1], ['Equal', 1], ['Backspace', 2]],
        [['Tab', 1.5], ['KeyQ', 1], ['KeyW', 1], ['KeyE', 1], ['KeyR', 1], ['KeyT', 1], ['KeyY', 1], ['KeyU', 1], ['KeyI', 1], ['KeyO', 1], ['KeyP', 1], ['BracketLeft', 1], ['BracketRight', 1], ['Backslash', 1.5]],
        [['CapsLock', 1.75], ['KeyA', 1], ['KeyS', 1], ['KeyD', 1], ['KeyF', 1], ['KeyG', 1], ['KeyH', 1], ['KeyJ', 1], ['KeyK', 1], ['KeyL', 1], ['Semicolon', 1], ['Quote', 1], ['Enter', 2.25]],
        [['ShiftLeft', 2.25], ['KeyZ', 1], ['KeyX', 1], ['KeyC', 1], ['KeyV', 1], ['KeyB', 1], ['KeyN', 1], ['KeyM', 1], ['Comma', 1], ['Period', 1], ['Slash', 1], ['ShiftRight', 2.75]],
        [['Space', 15]]
      ];
      const LABELS = { Backspace: '⌫', Tab: 'Tab', CapsLock: 'Caps', Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift', Space: '' };

      /* ---------- Пальці ---------- */
      const FINGER_KEYS = {
        L5: 'Backquote Digit1 KeyQ KeyA KeyZ ShiftLeft Tab CapsLock IntlBackslash',
        L4: 'Digit2 KeyW KeyS KeyX',
        L3: 'Digit3 KeyE KeyD KeyC',
        L2: 'Digit4 Digit5 KeyR KeyT KeyF KeyG KeyV KeyB',
        R2: 'Digit6 Digit7 KeyY KeyU KeyH KeyJ KeyN KeyM',
        R3: 'Digit8 KeyI KeyK Comma',
        R4: 'Digit9 KeyO KeyL Period',
        R5: 'Digit0 Minus Equal KeyP BracketLeft BracketRight Backslash Semicolon Quote Slash ShiftRight Enter Backspace',
        T: 'Space'
      };
      const FINGER = {};
      Object.keys(FINGER_KEYS).forEach(f => FINGER_KEYS[f].split(' ').forEach(c => { FINGER[c] = f; }));
      const HOME = { L5: 'KeyA', L4: 'KeyS', L3: 'KeyD', L2: 'KeyF', R2: 'KeyJ', R3: 'KeyK', R4: 'KeyL', R5: 'Semicolon', T: 'Space' };
      const FINGER_NAMES = {
        L5: 'лівий мізинець', L4: 'лівий підмізинний', L3: 'лівий середній', L2: 'лівий вказівний',
        R2: 'правий вказівний', R3: 'правий середній', R4: 'правий підмізинний', R5: 'правий мізинець', T: 'великий палець'
      };

      /* ---------- Символи ---------- */
      // Апострофи ’ ʼ ` рахуються як '
      const normCh = (c) => (c === '’' || c === 'ʼ' || c === '`' || c === '‘') ? "'" : c;
      const normText = (s) => [...String(s)].map(normCh).join('');
      // Символ за натисканням (e.code + Shift + CapsLock)
      function charFor(code, shift, caps) {
        const m = UK[code];
        if (!m) return '';
        if (typeof m === 'string') return (shift !== !!caps) ? m.toUpperCase() : m;
        return shift ? m[1] : m[0];
      }
      // Як надрукувати символ: { code, shift }
      const CHAR_KEY = {};
      Object.keys(UK).forEach(code => {
        const m = UK[code];
        if (typeof m === 'string') { CHAR_KEY[m] = { code, shift: false }; CHAR_KEY[m.toUpperCase()] = { code, shift: true }; }
        else {
          if (!CHAR_KEY[m[0]]) CHAR_KEY[m[0]] = { code, shift: false };
          if (!CHAR_KEY[m[1]]) CHAR_KEY[m[1]] = { code, shift: true };
        }
      });
      function keyFor(ch) {
        const k = CHAR_KEY[normCh(ch)];
        if (!k) return null;
        const f = FINGER[k.code];
        return { code: k.code, shift: k.shift, finger: f, shiftCode: k.shift ? (f && f[0] === 'L' ? 'ShiftRight' : 'ShiftLeft') : null };
      }
      const LOWER = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';

      /* ---------- Групи й рівні ---------- */
      // add — нові літери; caps — великі літери; punct — нові розділові знаки; digits; kind — вид змісту
      const GROUPS = {
        2: { name: '2 клас', min: 15, line: [10, 15], lines: 3, levels: [
          { add: 'ао', t: 'а о і пропуск' }, { add: 'вл', t: 'в і л' }, { add: 'ід', t: 'і та д' }, { add: 'фжпрє', t: 'ф ж п р є' },
          { add: 'кенг', t: 'к е н г' }, { add: 'уш', t: 'у та ш' }, { add: 'мить', t: 'м и т ь' }, { add: 'ся', t: 'с і я' },
          { add: 'зйхїцщ', t: 'з й х ї ц щ' }, { add: "бчюґ'", t: 'б ч ю ґ та апостроф' }] },
        3: { name: '3 клас', min: 25, line: [15, 25], lines: 3, levels: [
          { add: 'аовл', t: 'а о в л' }, { add: 'ідфж', t: 'і д ф ж' }, { add: 'прє', t: 'п р є' }, { add: 'кенг', t: 'к е н г' },
          { add: 'ушмить', t: 'у ш м и т ь' }, { add: 'сязй', t: 'с я з й' }, { add: 'хїцщ', t: 'х ї ц щ' }, { add: "бчюґ'", t: 'б ч ю ґ та апостроф' },
          { caps: true, punct: '.,', t: 'Великі літери, крапка й кома' }, { kind: 'sent', t: 'Короткі речення' }] },
        4: { name: '4 клас', min: 35, line: [25, 40], lines: 3, levels: [
          { add: 'фівапролджє', t: 'Основний ряд' }, { add: 'кенгуш', t: 'к е н г у ш' }, { add: 'миться', t: 'м и т ь с я' },
          { add: 'зйхїцщ', t: 'з й х ї ц щ' }, { add: "бчюґ'", t: 'б ч ю ґ та апостроф' }, { caps: true, t: 'Великі літери' },
          { punct: '.,!?', t: 'Розділові знаки' }, { kind: 'sent', t: 'Речення' }, { digits: true, t: 'Цифри' },
          { kind: 'text', max: 150, t: 'Текст до 150 знаків' }] },
        5: { name: '5 клас', min: 50, line: [35, 60], lines: 3, levels: [
          { add: 'фівапролджєйцукенгшщзхї', t: 'Основний і верхній ряди' }, { add: 'ячсмитьбю', t: 'Нижній ряд' },
          { add: "ґ'", t: 'ґ та апостроф' }, { caps: true, t: 'Великі літери' }, { punct: '.,!?-:', t: 'Розділові знаки' },
          { digits: true, t: 'Цифри' }, { kind: 'sent', t: 'Речення' }, { kind: 'dialog', punct: '"', t: 'Діалоги й лапки' },
          { kind: 'text', max: 200, t: 'Текст до 200 знаків' }, { kind: 'text', max: 300, t: 'Текст до 300 знаків' }] }
      };

      // Накопичені властивості рівня (1..10)
      function levelInfo(g, n) {
        const G = GROUPS[g];
        let letters = '', caps = false, punct = '', digits = false, kind = 'letters', max = 0, fresh = '';
        for (let i = 0; i < n; i++) {
          const L = G.levels[i];
          if (L.add) { letters += L.add; if (i === n - 1) fresh = L.add; }
          if (L.caps) caps = true;
          if (L.punct) punct += L.punct;
          if (L.digits) digits = true;
        }
        const L = G.levels[n - 1];
        if (L.add) kind = 'letters';
        else if (L.caps) kind = L.punct ? 'capsPunct' : 'caps';
        else if (L.punct && !L.kind) kind = 'punct';
        else if (L.digits) kind = 'digits';
        else kind = L.kind || 'letters';
        if (L.max) max = L.max;
        // текстові рівні та речення: усі знаки, вивчені на попередніх рівнях
        return { g, n, title: L.t, letters, fresh, caps, punct, digits, kind, max, charset: charset(letters, caps, punct, digits) };
      }
      function charset(letters, caps, punct, digits) {
        const s = new Set([' ']);
        [...letters].forEach(c => { s.add(c); if (caps && c !== "'") s.add(c.toUpperCase()); });
        [...punct].forEach(c => s.add(c));
        if (digits) '0123456789'.split('').forEach(c => s.add(c));
        return s;
      }
      const fits = (text, cs) => [...normText(text)].every(c => cs.has(c));

      /* ---------- Випадковість з насінням (щоб тести й пари були відтворювані) ---------- */
      function rng(seed) {
        let s = (seed >>> 0) || 1;
        return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
      }
      const pick = (r, a) => a[Math.floor(r() * a.length)];
      function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

      /* ---------- Складання рядків ---------- */
      function fillLine(r, len, nextToken) {
        let s = '', last = '';
        for (let guard = 0; guard < 60; guard++) {
          const t = nextToken();
          if (!t) break;
          if (t === last && guard < 50) continue;   // те саме слово двічі поспіль — нецікаво
          last = t;
          const add = (s ? ' ' : '') + t;
          if (s && (s + add).length > len[1]) { if (s.length >= len[0]) break; continue; }
          s += add;
          if (s.length >= len[0] && r() < 0.5) break;
        }
        return s;
      }
      // Послідовності літер: ааа ооо аоа
      function drillToken(r, fresh, known) {
        const pool = r() < 0.65 || !known.length ? fresh : known.concat(fresh);
        const n = 2 + Math.floor(r() * 3);
        if (r() < 0.35) { const c = pick(r, pool); return c.repeat(n); }
        let t = '';
        for (let i = 0; i < n; i++) t += pick(r, pool);
        return t;
      }
      const VOWELS = 'аоіеуиїєюя';
      function syllable(r, letters) {
        const v = letters.filter(c => VOWELS.includes(c)), k = letters.filter(c => !VOWELS.includes(c) && c !== "'" && c !== 'ь');
        if (!v.length) return pick(r, letters).repeat(2);
        if (!k.length) return pick(r, v) + pick(r, v);
        return r() < 0.5 ? pick(r, k) + pick(r, v) : pick(r, k) + pick(r, v) + pick(r, k);
      }
      function wordsFor(info, needFresh) {
        const cs = charset(info.letters, false, '', false);
        let w = TT_CONTENT.words.map(normText).filter(x => fits(x, cs));
        if (needFresh && info.fresh) {
          const f = w.filter(x => [...info.fresh].some(c => x.includes(c)));
          if (f.length >= 4) w = f;
        }
        return [...new Set(w)];
      }
      function capsFor(info) {
        const cs = charset(info.letters, true, '', false);
        return TT_CONTENT.caps.map(normText).filter(x => fits(x, cs));
      }
      function sentencesFor(info, kind) {
        const all = TT_CONTENT.sentences.map(normText).filter(x => fits(x, info.charset));
        if (kind === 'dialog') { const d = all.filter(x => /"|^- /.test(x)); if (d.length >= 3) return d; }
        return all;
      }
      function textsFor(info) {
        return TT_CONTENT.texts.map(normText).filter(x => fits(x, info.charset) && x.length <= info.max);
      }
      // Розбити довгий текст на рядки потрібної довжини
      function wrap(text, width) {
        const out = []; let cur = '';
        text.split(' ').forEach(w => {
          if (cur && (cur + ' ' + w).length > width) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
        });
        if (cur) out.push(cur);
        return out;
      }

      // Перелік вправ рівня: [{kind, title}]
      function exercisesOf(g, n) {
        const info = levelInfo(g, n);
        const k = info.kind;
        if (k === 'letters') return [{ kind: 'new', title: 'Нові клавіші' }, { kind: 'mix', title: 'Разом із вивченими' }, { kind: 'words', title: 'Склади та слова' }, { kind: 'words2', title: 'Слова' }];
        if (k === 'caps') return [{ kind: 'caps', title: 'Великі літери' }, { kind: 'caps', title: 'Імена та міста' }, { kind: 'capsWords', title: 'Слова з великої' }];
        if (k === 'capsPunct') return [{ kind: 'caps', title: 'Великі літери' }, { kind: 'capsWords', title: 'Слова з великої' }, { kind: 'sent', title: 'Речення' }];
        if (k === 'punct') return [{ kind: 'punctWords', title: 'Розділові знаки' }, { kind: 'sent', title: 'Речення' }, { kind: 'sent', title: 'Ще речення' }];
        if (k === 'digits') return [{ kind: 'digits', title: 'Цифри' }, { kind: 'digits', title: 'Числа й слова' }, { kind: 'sent', title: 'Речення з числами' }];
        if (k === 'sent') return [{ kind: 'sent', title: 'Речення' }, { kind: 'sent', title: 'Загадки й прислів’я' }, { kind: 'sent', title: 'Ще речення' }];
        if (k === 'dialog') return [{ kind: 'dialog', title: 'Діалог' }, { kind: 'dialog', title: 'Лапки' }, { kind: 'dialog', title: 'Ще діалог' }];
        if (k === 'text') return [{ kind: 'text', title: 'Текст' }, { kind: 'text', title: 'Ще текст' }];
        return [{ kind: 'mix', title: 'Вправа' }];
      }

      // Скласти рядки вправи. seed — щоб кожна спроба була трохи іншою.
      function makeLines(g, n, kind, seed, extra) {
        const G = GROUPS[g], info = levelInfo(g, n), r = rng(seed), len = G.line;
        const letters = [...new Set([...info.letters])];
        const fresh = [...new Set([...(info.fresh || '')])];
        const known = letters.filter(c => !fresh.includes(c));
        const lines = [];
        const N = G.lines;
        const wordsLine = (words) => fillLine(r, len, () => pick(r, words));
        if (kind === 'new' || kind === 'mix') {
          const fr = kind === 'new' ? (fresh.length ? fresh : letters) : (fresh.length ? fresh : letters);
          const kn = kind === 'new' ? known.slice(-4) : known;
          for (let i = 0; i < N; i++) lines.push(fillLine(r, len, () => drillToken(r, fr, kind === 'new' && i === 0 ? [] : kn)));
        } else if (kind === 'words' || kind === 'words2') {
          const w = wordsFor(info, true);
          for (let i = 0; i < N; i++) {
            if (w.length >= 6 && (kind === 'words2' || i > 0)) lines.push(wordsLine(w));
            else lines.push(fillLine(r, len, () => (w.length && r() < 0.4) ? pick(r, w) : syllable(r, letters)));
          }
        } else if (kind === 'hard') {
          const keys = (extra || []).filter(c => info.charset.has(c) || info.charset.has(c.toLowerCase()));
          const hk = keys.length ? keys : fresh.length ? fresh : letters;
          const w = wordsFor(info, false).filter(x => hk.some(c => x.includes(c)));
          for (let i = 0; i < N; i++) lines.push(i === 0 || w.length < 4 ? fillLine(r, len, () => drillToken(r, hk, letters)) : wordsLine(w));
        } else if (kind === 'caps' || kind === 'capsWords') {
          const c = capsFor(info), w = wordsFor(info, false);
          const cap = (x) => x[0].toUpperCase() + x.slice(1);
          for (let i = 0; i < N; i++) {
            if (kind === 'caps' && c.length >= 4) lines.push(fillLine(r, len, () => r() < 0.75 ? pick(r, c) : pick(r, w)));
            else lines.push(fillLine(r, len, () => r() < 0.5 ? cap(pick(r, w)) : pick(r, c.length ? c : w)));
          }
        } else if (kind === 'punctWords') {
          const w = wordsFor(info, false), marks = [...info.punct].filter(m => m !== '"' && m !== '-');
          for (let i = 0; i < N; i++) lines.push(fillLine(r, len, () => pick(r, w) + (r() < 0.6 ? pick(r, marks) : '')));
        } else if (kind === 'digits') {
          const w = wordsFor(info, false);
          for (let i = 0; i < N; i++) lines.push(fillLine(r, len, () => r() < 0.5 ? String(1 + Math.floor(r() * (i ? 99 : 9))) : (1 + Math.floor(r() * 20)) + ' ' + pick(r, w)));
        } else if (kind === 'sent' || kind === 'dialog') {
          const s = shuffle(r, sentencesFor(info, kind));
          // для молодших — короткі речення
          const short = s.filter(x => x.length <= len[1] + 10);
          const src = short.length >= N ? short : s;
          for (let i = 0; i < N && i < src.length; i++) wrap(src[i], len[1] + 8).forEach(l => lines.push(l));
          if (!lines.length) return makeLines(g, n, 'words2', seed);
        } else if (kind === 'text') {
          const t = textsFor(info);
          if (!t.length) return makeLines(g, n, 'sent', seed);
          return wrap(pick(r, t), Math.min(len[1] + 4, 48));
        } else if (kind === 'warm') {
          // розминка: по одному рядку з кожного рівня, від легкого до складного
          for (let lv = 1; lv <= G.levels.length; lv++) {
            const ex = exercisesOf(g, lv);
            const k2 = ex[Math.min(ex.length - 1, 2)].kind;
            const L = makeLines(g, lv, k2 === 'text' ? 'sent' : k2, seed + lv);
            lines.push(L[0].length > len[1] + 8 ? wrap(L[0], len[1] + 8)[0] : L[0]);
          }
          return lines;
        }
        return lines.filter(Boolean).map(l => l.trim()).filter(Boolean).slice(0, 8);
      }

      /* ---------- Статистика спроби ---------- */
      // Підрахунок: швидкість = правильні знаки / хвилини; точність = з першого разу / усі × 100
      function newStats(text) {
        return { text, pos: 0, chars: [...text].length, firstOk: 0, errors: 0, start: 0, end: 0, lastT: 0, wrongHere: false,
          keys: {}, rec: [], errs: [], paused: 0, pauseStart: 0 };
      }
      // Натиснуто символ ch у момент t (мс). Повертає {ok, done}
      function press(st, ch, t) {
        if (st.pos >= st.chars) return { ok: false, done: true };
        const need = normCh([...st.text][st.pos]);
        ch = normCh(ch);
        if (!st.start) st.start = t;
        const k = need.toLowerCase();
        st.keys[k] = st.keys[k] || { hits: 0, errors: 0 };
        if (ch === need) {
          if (!st.wrongHere) st.firstOk++;
          st.keys[k].hits++;
          st.wrongHere = false;
          st.pos++;
          st.rec.push(Math.round(t - st.start - st.paused));
          st.lastT = t;
          if (st.pos >= st.chars) { st.end = t; return { ok: true, done: true }; }
          return { ok: true, done: false };
        }
        if (!st.wrongHere) { st.errors++; st.keys[k].errors++; st.errs.push(st.pos); }
        st.wrongHere = true;
        return { ok: false, done: false };
      }
      function elapsed(st, now) {
        if (!st.start) return 0;
        const end = st.end || now || st.lastT || st.start;
        return Math.max(1, end - st.start - st.paused);
      }
      function cpm(st, now) {
        const ms = elapsed(st, now);
        return ms ? Math.round(st.pos / (ms / 60000)) : 0;
      }
      function accuracy(st) {
        const n = st.end ? st.chars : st.pos + (st.wrongHere ? 1 : 0);
        return n ? Math.round(st.firstOk / n * 100) : 100;
      }
      function summary(st) {
        const top = Object.keys(st.keys).filter(k => st.keys[k].errors > 0 && k !== ' ')
          .sort((a, b) => st.keys[b].errors - st.keys[a].errors).slice(0, 3);
        return { cpm: cpm(st), acc: accuracy(st), ms: elapsed(st), errors: st.errors, chars: st.chars, top, keys: st.keys };
      }

      /* ---------- Розминка: добір рівня ---------- */
      // results: [{level, cpm, acc}] — по рядку на рівень. Повертає стартовий рівень (1..10).
      function placement(g, results) {
        const min = GROUPS[g].min;
        let lv = 1;
        for (const x of results) {
          if (x.acc >= 85 && x.cpm >= min) lv = Math.max(lv, Math.min(x.level + 1, GROUPS[g].levels.length));
          else break;
        }
        return lv;
      }

      /* ---------- Зірочки ---------- */
      // base — попередня спроба того самого виду або розминка ({cpm, acc}) чи null
      function stars(sum, base) {
        let s = 1;
        const accOk = sum.acc >= 95 || (base && sum.acc >= base.acc);
        if (accOk) { s = 2; if (base ? sum.cpm >= base.cpm : sum.acc >= 98) s = 3; }
        return s;
      }

      /* ---------- Пари для перегонів ---------- */
      // ids → [[a,b], [c,d,e]]: випадково; непарна кількість — одна трійка
      function makePairs(ids, seed) {
        const a = shuffle(rng(seed || Date.now()), ids);
        if (a.length < 2) return a.length ? [a] : [];
        const out = [];
        for (let i = 0; i + 1 < a.length; i += 2) out.push([a[i], a[i + 1]]);
        if (a.length % 2) out[out.length - 1].push(a[a.length - 1]);
        return out;
      }
      function raceWinner(fins) {
        // fins: [{id, ms, errors}] — хто раніше дійшов до кінця; до 0,5 с різниці — менше помилок; інакше нічия
        const s = fins.slice().sort((a, b) => a.ms - b.ms);
        if (!s.length) return null;
        if (s.length > 1 && s[1].ms - s[0].ms <= 500) {
          if (s[0].errors === s[1].errors) return { draw: true, ids: [s[0].id, s[1].id] };
          return { id: s[0].errors < s[1].errors ? s[0].id : s[1].id };
        }
        return { id: s[0].id };
      }

      /* ---------- «Привид» (комп’ютер) ---------- */
      // Темп привида: мс на знак за кращим результатом дитини (cpm) × коефіцієнт
      function ghostPace(bestCpm, factor) {
        const c = Math.max(8, bestCpm || 20);
        return 60000 / c / (factor || 1);
      }
      // Позиція за записом rec (час кожного знака) у момент t
      function posAt(rec, t) {
        let lo = 0, hi = rec.length;
        while (lo < hi) { const m = (lo + hi) >> 1; if (rec[m] <= t) lo = m + 1; else hi = m; }
        return lo;
      }
      function adjustFactor(f, history) {
        // history: останні результати ['win'|'lose'] дитини проти комп’ютера
        const last2 = history.slice(-2);
        if (last2.length === 2 && last2.every(x => x === 'lose')) return Math.max(0.6, f * 0.95);
        if (last2.length === 2 && last2.every(x => x === 'win')) return Math.min(1.6, f * 1.05);
        return f;
      }

      /* ---------- Сховище (TypingStore) ---------- */
      // Зараз — localStorage у межах проведення; пізніше можна замінити на базу даних.
      const TypingStore = (() => {
        const key = (ch) => 'typ_' + ch;
        const read = (ch) => { try { return JSON.parse(localStorage.getItem(key(ch)) || 'null'); } catch (e) { return null; } };
        const write = (ch, v) => { try { localStorage.setItem(key(ch), JSON.stringify(v)); } catch (e) {} };
        return {
          async getSession(ch, runId, studentId, name) {
            const s = read(ch);
            if (s && s.runId === runId && s.studentId === studentId && s.name === name) return s;
            return { schema: 1, runId, studentId, name, attempts: [], badges: [], warm: null, level: 0, unlocked: 0, done: {}, best: {}, cpu: { f: 1, h: [] }, team: 0, hardKeys: {} };
          },
          async saveSession(ch, s) { write(ch, s); },
          async saveAttempt(ch, s, attempt) { s.attempts.push(attempt); if (s.attempts.length > 200) s.attempts.shift(); write(ch, s); },
          async getAttempts(ch) { const s = read(ch); return s ? s.attempts : []; },
          async clearRun(ch) { try { localStorage.removeItem(key(ch)); } catch (e) {} }
        };
      })();

      /* ---------- Значки ---------- */
      const BADGES = {
        clean: { e: '🎯', t: 'Без помилок' },
        ten: { e: '🔟', t: '10 слів поспіль без помилок' },
        level: { e: '🗝️', t: 'Усі літери рівня' },
        faster: { e: '⚡', t: 'Швидше, ніж на початку' },
        tamed: { e: '🦁', t: 'Приборкав важку клавішу' },
        team: { e: '🤝', t: 'Командний гравець' },
        racer: { e: '🏁', t: 'Учасник перегонів' }
      };

      // Найпроблемніші клавіші за всіма спробами уроку
      function hardKeys(attempts, min) {
        const tot = {};
        attempts.forEach(a => Object.keys(a.keys || {}).forEach(k => {
          if (k === ' ') return;
          tot[k] = tot[k] || { hits: 0, errors: 0 };
          tot[k].hits += a.keys[k].hits; tot[k].errors += a.keys[k].errors;
        }));
        const all = Object.keys(tot).reduce((s, k) => s + tot[k].errors, 0);
        if (all < (min || 5)) return [];
        return Object.keys(tot).filter(k => tot[k].errors > 0).sort((a, b) => tot[b].errors - tot[a].errors).slice(0, 5);
      }

      return {
        UK, ROWS, LABELS, FINGER, HOME, FINGER_NAMES, GROUPS, BADGES, LOWER,
        normCh, normText, charFor, keyFor, levelInfo, charset, fits, exercisesOf, makeLines, wrap, rng, shuffle,
        newStats, press, cpm, accuracy, elapsed, summary, placement, stars, makePairs, raceWinner,
        ghostPace, posAt, adjustFactor, hardKeys, TypingStore
      };
    })();
