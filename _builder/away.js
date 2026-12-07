
    /* =====================================================================
       ВИХІД З ВІКНА УРОКУ (AwayGuard) — спільне для всіх уроків учня
       ---------------------------------------------------------------------
       Клавіші Win, Alt+Tab тощо забирає сама Windows, тому ловимо наслідок:
       вікно уроку втратило фокус або сторінку сховано. Один вихід = один
       виклик. Тут же червоне попередження й екран блокування.
       Лічильник і зв’язок з учителем — у lessonrun.js (нові уроки) та
       legacyguard.js (старі).
       ===================================================================== */
    var AwayGuard = (() => {
      const LIMIT = 3; // стільки виходів дозволено; наступний — блокування
      let box = null, frozen = [];

      function watch(onLeave) {
        // Урок зазвичай відкрито в рамці головної сторінки: фокус на ній — теж «в уроці»
        let topWin = window;
        try { if (window.top.document) topWin = window.top; } catch (e) {}
        let away = true;      // рахуємо лише вихід ПІСЛЯ того, як вікно вже було активним
        let graceUntil = 0;   // посилання чи кнопка самого уроку відкриває інше вікно — це не порушення
        const look = () => {
          let focused = document.hasFocus();
          try { focused = focused || topWin.document.hasFocus(); } catch (e) {}
          const gone = !focused || topWin.document.visibilityState === 'hidden';
          if (!gone) { away = false; return; }
          if (away) return;
          away = true;
          if (Date.now() >= graceUntil) onLeave();
        };
        const check = () => setTimeout(look, 150);
        const wins = topWin === window ? [window] : [window, topWin];
        wins.forEach(w => {
          w.addEventListener('blur', check);
          w.addEventListener('focus', check);
          w.document.addEventListener('visibilitychange', check);
        });
        const timer = setInterval(look, 500);
        window.addEventListener('pagehide', () => {
          clearInterval(timer);
          wins.forEach(w => {
            w.removeEventListener('blur', check);
            w.removeEventListener('focus', check);
            w.document.removeEventListener('visibilitychange', check);
          });
        });
        document.addEventListener('click', (e) => {
          if (e.target.closest && e.target.closest('a[target="_blank"], a[download], [onclick^="download"]')) graceUntil = Date.now() + 4000;
        }, true);
      }

      function style() {
        if (document.getElementById('awCss')) return;
        const css = document.createElement('style');
        css.id = 'awCss';
        css.textContent = `
          #lrGuard { position: fixed; inset: 0; z-index: 10050; display: none; align-items: center; justify-content: center; padding: 16px;
            background: rgba(153, 27, 27, .95); }
          #lrGuard.open { display: flex; }
          body.aw-side .app-shell { padding-right: 110px !important; }
          body.aw-side section.slide.aw-fit { zoom: .96; }
          #awSide { position: fixed; right: 5px; top: 50%; transform: translateY(-50%); z-index: 800; width: 102px; pointer-events: none;
            background: #fef2f2; border: 4px solid #dc2626; border-radius: 18px; padding: 8px 3px; text-align: center; color: #991b1b;
            font-weight: 800; font-size: .76rem; line-height: 1.25; box-shadow: 0 8px 22px rgba(220, 38, 38, .3); }
          .aw-side-ico { font-size: 1.8rem; }
          .aw-side-num { font-size: 3rem; font-weight: 900; line-height: 1; color: #dc2626; }
          .aw-card { background: #fff; border: 5px solid #dc2626; border-radius: 28px; padding: 22px 26px; max-width: 720px; width: 100%;
            max-height: calc(100vh - 32px); overflow-y: auto; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }
          .aw-card h2 { margin: 0; font-weight: 900; color: #b91c1c; font-size: clamp(1.4rem, 2.6vw, 2rem); }
          .aw-card p { margin: 0; font-weight: 700; color: #475569; font-size: 1.2rem; }
          .aw-big { font-size: 4rem; line-height: 1; }
          .aw-card .aw-count { color: #b91c1c; font-weight: 900; font-size: 1.4rem; }
          .aw-card .aw-note { color: #64748b; font-size: .95rem; }
          .aw-ok { min-height: 64px; font-family: inherit; font-weight: 900; font-size: 1.3rem; padding: 14px 30px; border: 0; border-radius: 18px;
            background: #dc2626; color: #fff; box-shadow: 0 6px 0 #991b1b; cursor: pointer; }`;
        document.head.appendChild(css);
      }
      // Заблокований: усе під екраном блокування недоступне й з клавіатури
      function freeze(on) {
        if (!on) { frozen.forEach(el => { el.inert = false; }); frozen = []; return; }
        Array.from(document.body.children).forEach(el => {
          if (el !== box && !el.inert) { el.inert = true; frozen.push(el); }
        });
      }
      // Постійне попередження збоку: скільки виходів лишилося до блокування (n = 0 або вже заблоковано — немає)
      let side = null, fitTimer = 0;
      // Трохи зменшуємо ЛИШЕ той слайд, який поруч із попередженням не вміщається: масштаб усіх
      // слайдів заважав би вправам із перетягуванням мишею
      function fit() {
        const s = document.querySelector('section.slide.active');
        if (!s || s.classList.contains('aw-fit') || s.querySelector('canvas')) return;
        const b = s.querySelector('.slide-body') || s;
        if (Math.max(s.scrollHeight - s.clientHeight, b.scrollHeight - b.clientHeight) > 2) s.classList.add('aw-fit');
      }
      function badge(n) {
        const on = n > 0 && n <= LIMIT;
        document.body.classList.toggle('aw-side', on);
        clearInterval(fitTimer);
        if (on) fitTimer = setInterval(fit, 400);
        if (!on) { if (side) side.remove(); side = null; return; }
        style();
        if (!side) { side = document.createElement('div'); side.id = 'awSide'; document.body.appendChild(side); }
        const left = LIMIT + 1 - n;
        side.innerHTML = `<div class="aw-side-ico">⚠️</div><div>Ще</div><div class="aw-side-num">${left}</div>
          <div>${left === 1 ? 'вихід' : left < 5 ? 'виходи' : 'виходів'} з уроку —</div><div><b>і комп’ютер заблоковано!</b></div>`;
      }
      function hide() {
        freeze(false);
        if (box) box.classList.remove('open');
      }
      // n — скільки разів учень уже вийшов; onOk — натиснуто «Зрозуміло»
      function show(n, onOk) {
        style();
        if (!box) { box = document.createElement('div'); box.id = 'lrGuard'; document.body.appendChild(box); }
        freeze(false);
        if (n > LIMIT) {
          box.innerHTML = `<div class="aw-card">
            <div class="aw-big">🚫</div>
            <h2>Тебе заблоковано на цьому уроці</h2>
            <p>Ти виходив(-ла) з вікна уроку більше ${LIMIT} разів.</p>
            <p>Брати участь в уроці більше не можна. Твоя оцінка — <b>найнижча (1 бал)</b>.</p>
            <p class="aw-note">Зняти блокування може тільки вчитель.</p></div>`;
          freeze(true);
        } else {
          box.innerHTML = `<div class="aw-card">
            <div class="aw-big">⚠️</div>
            <h2>Не виходь з уроку!</h2>
            <p>Не натискай клавішу <b>Win</b>, <b>Alt + Tab</b> і не відкривай інші вікна.</p>
            <p class="aw-count">Попередження ${n} з ${LIMIT}</p>
            <p>${n >= LIMIT ? '<b>Це останнє попередження!</b> Ще один вихід —' : `Якщо вийдеш більше ${LIMIT} разів —`}
              ти не зможеш брати участь в уроці й отримаєш <b>найнижчу оцінку</b>.</p>
            <button class="aw-ok" type="button">Зрозуміло, більше не буду</button></div>`;
          box.querySelector('.aw-ok').onclick = () => { hide(); if (onOk) onOk(); };
        }
        box.classList.add('open');
      }

      return { LIMIT, watch, show, hide, badge };
    })();
