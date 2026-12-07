
    /* =====================================================================
       НОТАТКИ ВЧИТЕЛЯ (TeacherNotes)
       ---------------------------------------------------------------------
       Кнопка «📝 Нотатка» в нижній панелі уроку (лише в учителя): запис
       «що виправити / ідея» до поточного слайда. Нотатки зберігаються тільки
       в localStorage цього браузера (ключ teacher_notes) і НІКУДИ не
       надсилаються. Список дивляться на головній: «📒 Переглянути нотатки».
       Файл вбудовується в усі уроки (і старі), а також у головну сторінку.
       Запис: {id, ts, path, lesson, slide, slideTitle, text}
       ===================================================================== */
    var TeacherNotes = (() => {
      const KEY = 'teacher_notes';

      function all() {
        try {
          const v = JSON.parse(localStorage.getItem(KEY) || '[]');
          return Array.isArray(v) ? v : [];
        } catch (e) { return []; }
      }
      function write(list) {
        try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
      }
      function remove(id) { return write(all().filter(n => n.id !== id)); }

      /* ---------- Кнопка й вікно в уроці ---------- */
      let modal = null, ctx = null;
      const drafts = {}; // слайд -> незбережений текст (якщо вікно закрили випадково)

      const isOpen = () => !!modal && modal.classList.contains('open');

      // Поточний слайд беремо зі сторінки — однаково працює в усіх рушіях
      function slideInfo() {
        const slides = Array.from(document.querySelectorAll('section.slide'));
        const i = Math.max(0, slides.findIndex(s => s.classList.contains('active')));
        const s = slides[i];
        const h = s && (s.querySelector('.slide-title, h1, h2, h3') || s.querySelector('.slide-tag'));
        const m = location.pathname.match(/(\d+[a-z]?-klas\/[\w-]+)\//i);
        return {
          path: m ? m[1] + '/' : location.pathname,
          lesson: document.title,
          slide: i + 1,
          slideTitle: h ? h.textContent.replace(/\s+/g, ' ').trim() : ''
        };
      }

      function close() {
        if (!isOpen()) return;
        drafts[ctx.slide] = modal.querySelector('textarea').value;
        modal.classList.remove('open');
        document.activeElement && document.activeElement.blur();
      }
      function save() {
        const area = modal.querySelector('textarea');
        const msg = modal.querySelector('.tn-msg');
        const text = area.value.trim();
        if (!text) { msg.textContent = 'Спершу напишіть нотатку.'; area.focus(); return; }
        const list = all();
        list.push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ts: Date.now(), text }, ctx));
        if (!write(list)) { msg.textContent = '⚠️ Браузер не дав зберегти. Скопіюйте текст, щоб не загубити.'; return; }
        area.value = '';
        close();
        toast('✅ Нотатку збережено');
      }
      function toast(text) {
        const t = document.createElement('div');
        t.className = 'tn-toast';
        t.textContent = text;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 2200);
      }

      function open() {
        if (!modal) {
          modal = document.createElement('div');
          modal.className = 'tn-modal';
          // data-lang="any": учитель пише тією мовою, яка ввімкнена в Windows (InputLang не втручається)
          modal.innerHTML = `<div class="tn-card" role="dialog" aria-label="Нотатка до слайда">
              <h3>📝 Нотатка до слайда</h3>
              <div class="tn-where"></div>
              <textarea data-lang="any" rows="6" placeholder="Що виправити або яку ідею записати…"></textarea>
              <div class="tn-msg"></div>
              <div class="tn-actions">
                <span class="tn-hint">На екранах учнів не з’являється</span>
                <button type="button" class="tn-cancel">Скасувати</button>
                <button type="button" class="tn-save">💾 Зберегти</button>
              </div></div>`;
          modal.querySelector('.tn-cancel').onclick = close;
          modal.querySelector('.tn-save').onclick = save;
          document.body.appendChild(modal);
        }
        ctx = slideInfo();
        modal.querySelector('.tn-where').textContent = `Слайд ${ctx.slide}${ctx.slideTitle ? ' — ' + ctx.slideTitle : ''}`;
        modal.querySelector('.tn-msg').textContent = '';
        const area = modal.querySelector('textarea');
        area.value = drafts[ctx.slide] || '';
        modal.classList.add('open');
        area.focus();
      }

      // Поки вікно відкрите, клавіші (стрілки, пробіл, Esc) не мають гортати слайди під ним
      window.addEventListener('keydown', (e) => {
        if (!isOpen()) return;
        e.stopImmediatePropagation();
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
      }, true);

      function isTeacherPage() {
        try {
          return new URLSearchParams(location.search).get('role') === 'teacher' || location.hash.toLowerCase().includes('teacher');
        } catch (e) { return false; }
      }

      function mount() {
        const nav = document.querySelector('footer.bottom-nav, footer.bottombar');
        if (!nav || !isTeacherPage()) return;
        const css = document.createElement('style');
        css.textContent = `
          .tn-btn { flex-shrink: 0; border: 2px solid #f59e0b; background: #fffbeb; color: #92400e; border-radius: 12px; padding: 6px 12px;
            font-family: inherit; font-weight: 900; font-size: .88rem; cursor: pointer; white-space: nowrap; }
          .tn-btn:hover { background: #fde68a; }
          .tn-modal { position: fixed; inset: 0; z-index: 10000; display: none; align-items: center; justify-content: center; padding: 16px;
            background: rgba(15, 23, 42, .55); }
          .tn-modal.open { display: flex; }
          .tn-card { background: #fff; border: 3px solid #fbbf24; border-radius: 22px; padding: 18px 22px; width: 100%; max-width: 620px;
            display: flex; flex-direction: column; gap: 10px; text-align: left; box-shadow: 0 20px 50px rgba(15, 23, 42, .3); }
          .tn-card h3 { margin: 0; font-weight: 900; font-size: 1.3rem; color: #1e1b4b; }
          .tn-where { font-weight: 800; color: #6366f1; }
          .tn-card textarea { width: 100%; box-sizing: border-box; resize: vertical; max-height: 50vh; border: 2.5px solid #cbd5e1; border-radius: 14px;
            padding: 10px 12px; font-family: inherit; font-size: 1.05rem; font-weight: 600; color: #1e293b; background: #fff;
            user-select: text; }
          .tn-card textarea:focus { outline: none; border-color: #6366f1; }
          .tn-msg { font-weight: 800; color: #be123c; font-size: .9rem; min-height: 1.1em; }
          .tn-actions { display: flex; gap: 10px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }
          .tn-hint { margin-right: auto; font-size: .8rem; font-weight: 700; color: #64748b; }
          .tn-actions button { border-radius: 14px; padding: 10px 18px; font-family: inherit; font-weight: 900; font-size: 1rem; cursor: pointer; }
          .tn-cancel { border: 2px solid #c7d2fe; background: #fff; color: #3730a3; }
          .tn-save { border: 2px solid #059669; background: #10b981; color: #fff; }
          .tn-toast { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); z-index: 10001; background: #065f46; color: #fff;
            font-weight: 900; padding: 10px 20px; border-radius: 999px; pointer-events: none; }`;
        document.head.appendChild(css);
        const b = document.createElement('button');
        b.type = 'button';
        b.id = 'btnNote';
        b.className = 'tn-btn';
        b.title = 'Записати зауваження або ідею до цього слайда';
        b.textContent = '📝 Нотатка';
        b.onclick = () => { b.blur(); open(); };
        const setup = nav.querySelector('#btnSlidesSetup');
        nav.insertBefore(b, setup ? setup.nextSibling : nav.lastElementChild);
      }
      mount();

      return { all, remove, open };
    })();
