
    /* =====================================================================
       УЧЕНЬ: ім’я та мова введення (спільне для уроків і головної сторінки)
       ---------------------------------------------------------------------
       StudentID — ім’я учня в localStorage ('student_name'); форма введення.
       KbLang    — значок «⌨️ УКР / ENG» з мовою, якою пише ЗАВДАННЯ (InputLang),
                   а не мовою Windows: поле у фокусі → його мова, інакше мова уроку.
       ===================================================================== */
    var KbLang = (() => {
      const badges = [];          // [{ b, ctx }]
      const NAMES = { uk: 'УКР', en: 'ENG' };
      const FULL = { uk: 'українською', en: 'англійською' };
      const CLS = { uk: 'UA', en: 'EN' };

      function langOf(ctx) {
        const el = document.activeElement;
        let l = (el && InputLang.editable(el)) ? InputLang.langFor(el) : (ctx ? InputLang.langFor(ctx) : InputLang.default);
        return NAMES[l] ? l : InputLang.default;
      }
      function paint(item) {
        const l = langOf(item.ctx);
        item.b.className = 'kb-badge kb-' + CLS[l];
        item.b.innerHTML = `⌨️ <span>${NAMES[l]}</span>`;
        item.b.title = `Тут пишемо ${FULL[l]}. Перемикати мову не потрібно.`;
      }
      const repaint = () => badges.forEach(paint);
      document.addEventListener('focusin', repaint);
      document.addEventListener('focusout', () => setTimeout(repaint, 0));

      // Значок мови (ctx — елемент, мову якого показувати, коли жодне поле не у фокусі)
      function badge(ctx) {
        const b = document.createElement('button');
        b.type = 'button';
        b.addEventListener('mousedown', (e) => e.preventDefault());   // не забирати фокус з поля
        const item = { b, ctx };
        b.onclick = (e) => { e.stopPropagation(); help(langOf(ctx)); };
        badges.push(item);
        paint(item);
        return b;
      }
      function help(l) {
        l = l || langOf();
        let m = document.getElementById('kbHelp');
        if (!m) {
          m = document.createElement('div');
          m.id = 'kbHelp';
          m.className = 'kbh-overlay';
          document.body.appendChild(m);
          m.onclick = (e) => { if (e.target === m || e.target.closest('.kbh-x, .kbh-ok')) m.classList.remove('open'); };
        }
        m.innerHTML = `<div class="kbh-card" role="dialog" aria-label="Мова введення">
            <div class="kbh-head"><h3>⌨️ Мова: ${NAMES[l]}</h3>
              <button type="button" class="btn btn-sm btn-secondary kbh-x">✕</button></div>
            <p class="kbh-now">У цьому завданні пишемо ${FULL[l]}.</p>
            <p class="kbh-note">Перемикати мову на клавіатурі не потрібно — літери самі будуть ${l === 'uk' ? 'українські' : 'англійські'}.</p>
            <button type="button" class="btn btn-primary kbh-ok">Зрозуміло 👍</button></div>`;
        m.classList.add('open');
      }
      return { badge, help, get lang() { return langOf(); } };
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
          <input class="sid-input" type="text" data-lang="uk" maxlength="40" placeholder="Наприклад: Оксана Петренко" value="${esc(name)}" />
          <div class="sid-msg"></div>
          <button type="submit" class="btn btn-primary sid-go">✅ Готово</button></form>`;
        const f = box.querySelector('form');
        const inp = f.querySelector('.sid-input');
        const msg = f.querySelector('.sid-msg');
        const lb = f.querySelector('.sid-lang');
        lb.append('Мова: ', KbLang.badge(inp));
        const check = () => {
          const v = inp.value;
          if (/[a-z]/i.test(v)) {
            msg.textContent = '❗ Напиши ім’я українськими літерами.';
            return false;
          }
          msg.textContent = '';
          return true;
        };
        inp.addEventListener('input', check);
        // Поле імені завжди пише українською (InputLang, data-lang="uk")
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
