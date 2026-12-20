    // ===== Планшет: «права кнопка миші» = натиснути пальцем і тримати =====
    // Зона, де потрібна права кнопка, позначається атрибутом data-rclick. Довге натискання пальцем (або пером) у ній
    // перетворюється на події mousedown (button 2) і contextmenu — обробники уроку працюють без змін.
    // На планшеті слайд із такою зоною показує картку-пояснення зі спробою і значок «✋ Права кнопка».
    const TouchRight = (() => {
      const HOLD = 550, MOVE = 12, en = /\/5c-klas\//.test(location.pathname);
      const L = en
        ? { chip: '✋ Right-click = press and hold', t: 'You are using a tablet!', p: 'A tablet has no mouse. To <b>right-click</b>, press with your finger and <b>hold</b> until the ring is full.', go: 'Try it: press and hold!', short: '🙂 Too short. Hold a bit longer!', ok: '🎉 You did it! This is a right-click.', skip: 'Got it' }
        : { chip: '✋ Права кнопка = натисни й тримай', t: 'Ти працюєш на планшеті!', p: 'Тут немає миші. Щоб клацнути <b>правою кнопкою</b>, натисни пальцем і <b>тримай</b>, доки заповниться кільце.', go: 'Спробуй: натисни й тримай!', short: '🙂 Закоротко. Потримай довше!', ok: '🎉 Вийшло! Це і є права кнопка.', skip: 'Зрозуміло' };
      const ua = navigator.userAgent;
      let tablet = matchMedia('(pointer: coarse)').matches || /Android|iPad|iPhone/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      let press = null, lastTouch = false, quietUntil = 0, seen = false;

      const ring = document.createElement('div');
      ring.className = 'rc-ring'; ring.hidden = true;
      ring.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="go" cx="50" cy="50" r="44" pathLength="100"/></svg>';
      document.body.appendChild(ring);

      const stop = () => { if (!press) return; clearTimeout(press.timer); press.dead = true; ring.hidden = true; };
      const fire = () => {
        const p = press; if (!p || p.dead || p.fired) return;
        clearTimeout(p.timer); p.fired = true; ring.hidden = true;
        if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
        const el = p.el.isConnected ? p.el : document.elementFromPoint(p.x, p.y);
        if (!el) return;
        const o = { bubbles: true, cancelable: true, view: window, clientX: p.x, clientY: p.y, button: 2 };
        el.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 2 }));
        el.dispatchEvent(new MouseEvent('mouseup', o));
        el.dispatchEvent(new MouseEvent('contextmenu', o));
      };
      addEventListener('pointerdown', (e) => {
        lastTouch = e.pointerType !== 'mouse';
        if (press) { stop(); press = null; }
        if (!lastTouch) return;
        if (!tablet) { tablet = true; ask(); }                       // сенсорний екран: підказка після першого дотику
        if (!e.isPrimary || e.target.closest('input, textarea, select') || !e.target.closest('[data-rclick]')) return;
        quietUntil = 0;
        press = { id: e.pointerId, el: e.target, x: e.clientX, y: e.clientY, timer: setTimeout(fire, HOLD) };
        ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.hidden = false;
      }, true);
      addEventListener('pointermove', (e) => { if (press && !press.fired && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVE) stop(); }, true);
      ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, (e) => {
        if (!press || e.pointerId !== press.id) return;
        if (press.fired) quietUntil = Date.now() + 450; else stop();
        press = null;
      }, true));
      // Після довгого натискання браузер може додати ще й звичайне клацання — воно зайве
      ['mousedown', 'mouseup', 'click'].forEach(n => addEventListener(n, (e) => {
        if (e.isTrusted && lastTouch && ((press && press.fired) || Date.now() < quietUntil)) { e.preventDefault(); e.stopImmediatePropagation(); }
      }, true));
      // Власне меню планшета не показуємо; якщо воно прийшло раніше за наш відлік — це теж «права кнопка»
      addEventListener('contextmenu', (e) => {
        if (!e.isTrusted || !lastTouch || !e.target.closest('[data-rclick]') || e.target.closest('input, textarea')) return;
        e.preventDefault(); e.stopImmediatePropagation(); fire();
      }, true);

      // --- Підказка ---
      const card = (s) => {
        if (s.querySelector('.rc-card')) return;
        const c = document.createElement('div');
        c.className = 'rc-card';
        c.innerHTML = `<div class="rc-box"><div class="rc-t">📱 ${L.t}</div><p>${L.p}</p>
          <div class="rc-try" data-rclick><span>👆</span></div><div class="rc-fb">${L.go}</div>
          <button type="button" class="btn btn-secondary rc-skip">${L.skip}</button></div>`;
        const t = c.querySelector('.rc-try'), fb = c.querySelector('.rc-fb');
        let done = false;
        t.addEventListener('click', () => { if (!done) fb.textContent = L.short; });
        t.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (done) return; done = true; t.classList.add('ok'); t.firstChild.textContent = '✅'; fb.textContent = L.ok; SoundFX.success(); setTimeout(() => c.remove(), 1500); });
        c.querySelector('.rc-skip').onclick = () => { SoundFX.click(); c.remove(); };
        s.appendChild(c);
      };
      let busy = false;
      const look = () => {
        busy = false;
        if (!tablet) return;
        const s = document.querySelector('.slide.active');
        if (!s || ![...s.querySelectorAll('[data-rclick]')].some(z => !z.closest('.rc-card') && z.offsetParent)) return;
        if (!s.querySelector('.rc-chip')) {
          const b = document.createElement('button'), tag = s.querySelector('.slide-tag');
          b.type = 'button'; b.className = 'rc-chip'; b.textContent = L.chip; b.onclick = () => { SoundFX.click(); card(s); };
          if (tag) tag.after(b); else s.prepend(b);
        }
        if (!seen) { seen = true; card(s); }
      };
      function ask() { if (!busy) { busy = true; requestAnimationFrame(look); } }
      new MutationObserver(ask).observe(document.querySelector('.slide').parentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-rclick'] });
      ask();
      return { isTablet: () => tablet };
    })();
