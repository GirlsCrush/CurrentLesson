
    /* =====================================================================
       УЧЕНЬ: ім’я та мова клавіатури (спільне для уроків і головної сторінки)
       ---------------------------------------------------------------------
       StudentID — ім’я учня в localStorage ('student_name'); форма введення.
       KbLang    — значок «⌨️ УКР / ENG / РУС» з поточною мовою клавіатури
                   (navigator.keyboard.getLayoutMap + натиснуті клавіші) і
                   підказка, як змінити мову (Shift + Alt).
       ===================================================================== */
    var KbLang = (() => {
      let lang = '';          // 'UA' | 'EN' | 'RU' | ''
      let lastMap = '';       // що востаннє показав navigator.keyboard.getLayoutMap()
      const badges = [];
      const NAMES = { UA: 'УКР', EN: 'ENG', RU: 'РУС', '': '?' };
      const FULL = { UA: 'українська', EN: 'англійська', RU: 'російська', '': 'невідома' };

      // Українська і російська розкладки відрізняються кількома клавішами
      function fromChar(code, ch) {
        if (!ch || ch.length !== 1) return '';
        const c = ch.toLowerCase();
        if (/[a-z]/.test(c)) return 'EN';
        if (/[іїєґ]/.test(c)) return 'UA';
        if (/[ыэъё]/.test(c)) return 'RU';
        if (/[а-яʼ']/.test(c)) return lang === 'RU' ? 'RU' : (/[а-я]/.test(c) ? 'UA' : '');
        return '';
      }
      function set(l) {
        if (!l || l === lang) return;
        lang = l;
        badges.forEach(paint);
        const m = document.getElementById('kbHelp');
        if (m && m.classList.contains('open')) paintHelp(m);
      }
      async function query() {
        try {
          if (!navigator.keyboard || !navigator.keyboard.getLayoutMap) return;
          const map = await navigator.keyboard.getLayoutMap();
          const l = fromChar('KeyS', map.get('KeyS')) || fromChar('KeyQ', map.get('KeyQ'));
          // Беремо мову з розкладки лише коли вона змінилась: якщо браузер не помітив перемикання,
          // мова, визначена за натиснутими літерами, не перезаписується старою
          if (l && l !== lastMap) { lastMap = l; set(l); }
        } catch (e) {}
      }
      // Windows не повідомляє сторінці про перемикання мови, а Chrome/Edge часто віддають стару
      // розкладку. Тому, побачивши комбінацію перемикання (Shift+Alt, Ctrl+Shift, Win+Пробіл),
      // чесно показуємо «?» — доки учень не надрукує літеру і мова не стане відомою.
      const MODS = { Shift: 1, Alt: 1, Control: 1, Meta: 1, AltGraph: 1 };
      let held = {}, chord = {}, dirty = false;
      function unknown() {
        if (!lang) return;
        lang = '';
        badges.forEach(paint);
        const m = document.getElementById('kbHelp');
        if (m && m.classList.contains('open')) paintHelp(m);
      }
      document.addEventListener('keydown', (e) => {
        if (MODS[e.key]) {
          if (!Object.keys(held).length) { chord = {}; dirty = false; }   // нова комбінація
          held[e.key] = 1; chord[e.key] = 1;
        }
        else if (e.code === 'Space' && held.Meta) chord.Space = 1;
        else dirty = true;
        if (/^Key[A-Z]$|^Quote$|^Bracket|^Backquote$|^Semicolon$/.test(e.code || '') && !e.ctrlKey && !e.altKey && !e.metaKey) {
          const l = fromChar(e.code, e.key);
          if (l) set(l);
        }
      }, true);
      document.addEventListener('keyup', (e) => {
        if (!MODS[e.key]) return;
        delete held[e.key];
        if (Object.keys(held).length) return;
        const sw = !dirty && ((chord.Shift && chord.Alt) || (chord.Shift && chord.Control) || (chord.Meta && chord.Space));
        chord = {}; dirty = false;
        if (sw) unknown();
        setTimeout(query, 120);
      }, true);
      window.addEventListener('blur', () => { held = {}; chord = {}; dirty = false; });
      window.addEventListener('focus', query);
      setInterval(() => { if (!document.hidden) query(); }, 1500);
      query();

      function paint(b) {
        b.className = 'kb-badge kb-' + (lang || 'X');
        b.innerHTML = `⌨️ <span>${NAMES[lang]}</span>`;
        b.title = lang ? `Зараз мова клавіатури: ${FULL[lang]}. Натисни, щоб дізнатися, як змінити мову.`
          : 'Мова невідома (або її щойно змінили) — надрукуй будь-яку літеру, і значок її покаже. Натисни, щоб дізнатися, як змінити мову.';
      }
      // Значок мови; натискання відкриває підказку
      function badge() {
        const b = document.createElement('button');
        b.type = 'button';
        b.onclick = (e) => { e.stopPropagation(); help(); };
        badges.push(b);
        paint(b);
        return b;
      }

      function keysHtml() {
        const row = (keys) => `<div class="kbv-row">${keys.map(k => {
          const [t, cls] = Array.isArray(k) ? k : [k, ''];
          return `<span class="kbv-key ${cls}">${t}</span>`;
        }).join('')}</div>`;
        return `<div class="kbv">
          ${row(['Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З', 'Х', 'Ї'])}
          ${row(['Ф', 'І', 'В', 'А', 'П', 'Р', 'О', 'Л', 'Д', 'Ж', 'Є'])}
          ${row([['<b>1</b> Shift', 'kbv-wide kbv-hot'], 'Я', 'Ч', 'С', 'М', 'И', 'Т', 'Ь', 'Б', 'Ю', ['Shift', 'kbv-wide']])}
          ${row([['Ctrl', 'kbv-mid'], ['⊞', ''], ['<b>2</b> Alt', 'kbv-mid kbv-hot'], ['', 'kbv-space'], ['Alt', 'kbv-mid'], ['Ctrl', 'kbv-mid']])}
        </div>`;
      }
      function paintHelp(m) {
        const st = m.querySelector('.kbh-now');
        if (st) st.innerHTML = `Зараз: <span class="kb-badge kb-${lang || 'X'}">⌨️ <span>${NAMES[lang]}</span></span>
          ${lang === 'UA' ? '✅ Українська — усе добре!' : lang ? '❗ Потрібно змінити на українську (УКР)' : 'Натисни будь-яку літеру — і побачиш мову'}`;
      }
      function help() {
        let m = document.getElementById('kbHelp');
        if (!m) {
          m = document.createElement('div');
          m.id = 'kbHelp';
          m.className = 'kbh-overlay';
          m.innerHTML = `<div class="kbh-card" role="dialog" aria-label="Як змінити мову">
            <div class="kbh-head"><h3>⌨️ Як змінити мову клавіатури</h3>
              <button type="button" class="btn btn-sm btn-secondary kbh-x">✕</button></div>
            <div class="kbh-now"></div>
            ${keysHtml()}
            <ol class="kbh-steps">
              <li><b>Натисни й тримай</b> клавішу <span class="kbh-k">Shift</span> (ліворуч унизу).</li>
              <li><b>Не відпускаючи</b> Shift, натисни <span class="kbh-k">Alt</span>.</li>
              <li>Відпусти обидві клавіші. Подивись на значок мови: має бути <b>УКР</b>. Якщо ні — повтори ще раз.</li>
            </ol>
            <p class="kbh-note">💡 Мову видно і в правому нижньому куточку екрана комп’ютера (біля годинника): <b>УКР</b> або <b>ENG</b>.</p>
            <button type="button" class="btn btn-primary kbh-ok">Зрозуміло 👍</button></div>`;
          document.body.appendChild(m);
          const close = () => m.classList.remove('open');
          m.onclick = (e) => { if (e.target === m) close(); };
          m.querySelector('.kbh-x').onclick = close;
          m.querySelector('.kbh-ok').onclick = close;
        }
        paintHelp(m);
        m.classList.add('open');
        query();
      }
      return { badge, help, get lang() { return lang; } };
    })();

    var StudentID = (() => {
      const KEY = 'student_name';
      const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
      function get() { try { return (localStorage.getItem(KEY) || '').trim(); } catch (e) { return ''; } }
      function set(v) {
        try { localStorage.setItem(KEY, v); } catch (e) {}
        try { window.dispatchEvent(new Event('student-name')); } catch (e) {}
      }
      function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
      // Фізична клавіша → літера української розкладки (ЙЦУКЕН)
      const UA_KEYS = {
        KeyQ: 'й', KeyW: 'ц', KeyE: 'у', KeyR: 'к', KeyT: 'е', KeyY: 'н', KeyU: 'г', KeyI: 'ш', KeyO: 'щ', KeyP: 'з',
        BracketLeft: 'х', BracketRight: 'ї', KeyA: 'ф', KeyS: 'і', KeyD: 'в', KeyF: 'а', KeyG: 'п', KeyH: 'р',
        KeyJ: 'о', KeyK: 'л', KeyL: 'д', Semicolon: 'ж', Quote: 'є', KeyZ: 'я', KeyX: 'ч', KeyC: 'с', KeyV: 'м',
        KeyB: 'и', KeyN: 'т', KeyM: 'ь', Comma: 'б', Period: 'ю', Backquote: 'ʼ'
      };
      const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 40);

      // Малює в контейнері форму імені (або привітання, якщо ім’я вже є).
      // opts: { wait: 'текст під привітанням', onDone(name), force: показати форму навіть коли ім’я є }
      function mount(box, opts) {
        opts = opts || {};
        const name = get();
        if (name && !opts.force) {
          box.innerHTML = `<div class="sid-hello">
            <div class="sid-big">👋</div>
            <h2>Привіт, ${esc(name)}!</h2>
            ${opts.wait ? `<p>${opts.wait}</p>` : ''}
            <button type="button" class="sid-change">✏️ Це не я — змінити ім’я</button></div>`;
          box.querySelector('.sid-change').onclick = () => mount(box, Object.assign({}, opts, { force: true }));
          return;
        }
        box.innerHTML = `<form class="sid-form" autocomplete="off">
          <div class="sid-big">🙋</div>
          <h2>Як тебе звати?</h2>
          <p>Напиши своє <b>ім’я та прізвище</b> українською.</p>
          <div class="sid-lang"></div>
          <input class="sid-input" type="text" maxlength="40" placeholder="Наприклад: Оксана Петренко" value="${esc(name)}" />
          <div class="sid-msg"></div>
          <div class="sid-hint" hidden>💡 Клавіатура зараз не українська, але в цьому полі літери все одно будуть українські.</div>
          <button type="submit" class="btn btn-primary sid-go">✅ Готово</button></form>`;
        const f = box.querySelector('form');
        const inp = f.querySelector('.sid-input');
        const msg = f.querySelector('.sid-msg');
        const lb = f.querySelector('.sid-lang');
        const hint = f.querySelector('.sid-hint');
        lb.append('Мова клавіатури: ', KbLang.badge());
        const check = () => {
          const v = inp.value;
          if (/[a-z]/i.test(v)) {
            msg.innerHTML = '❗ Здається, пишеш англійськими літерами. Зміни мову: <b>Shift + Alt</b>. <button type="button" class="sid-how">Як? 👆</button>';
            msg.querySelector('.sid-how').onclick = () => KbLang.help();
            return false;
          }
          msg.textContent = '';
          return true;
        };
        inp.addEventListener('input', check);
        // Поле імені завжди пише українською: за фізичною клавішею (e.code) ставимо літеру
        // з української розкладки, навіть якщо в системі увімкнено ENG чи РУС.
        inp.addEventListener('keydown', (e) => {
          if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
          const ua = UA_KEYS[e.code];
          if (!ua || !e.key || e.key.length !== 1) return;
          const caps = e.getModifierState && e.getModifierState('CapsLock');
          const ch = (e.shiftKey !== !!caps) ? ua.toUpperCase() : ua;
          if (e.key === ch) return;           // і так українська — нічого не робимо
          e.preventDefault();
          if (inp.value.length >= 40 && inp.selectionStart === inp.selectionEnd) return;
          inp.setRangeText(ch, inp.selectionStart, inp.selectionEnd, 'end');
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          if (!/^[а-яіїєґʼ]$/i.test(e.key)) hint.hidden = false;
        });
        f.onsubmit = (e) => {
          e.preventDefault();
          const v = clean(inp.value);
          if (!check()) return;
          if (v.replace(/[^А-Яа-яІіЇїЄєҐґ]/g, '').length < 2) { msg.textContent = '✍️ Напиши ім’я, будь ласка.'; inp.focus(); return; }
          set(v);
          if (typeof SoundFX !== 'undefined') try { SoundFX.success(); } catch (err) {}
          if (opts.onDone) opts.onDone(v);
          else mount(box, Object.assign({}, opts, { force: false }));
        };
        setTimeout(() => { try { inp.focus(); } catch (e) {} }, 50);
      }
      return { get, set, clear, mount };
    })();
