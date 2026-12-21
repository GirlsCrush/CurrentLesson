    /* =====================================================================
       ТРЕНАЖЕР ДРУКУ В УРОЦІ (TypingLink)
       ---------------------------------------------------------------------
       Учитель: кнопка «⌨️ Тренажер» у нижній панелі (будь-коли) і на екрані
       підготовки — «після слайда N» / «у кінці уроку». Тоді тренажер сам
       відкривається, коли вчитель гортає далі з цього слайда.
       Тренажер — окрема сторінка typing/g<N>/ у рамці поверх уроку (номери
       слайдів не зсуваються). Стан у стані уроку: typ = {open, ts}.
       Учні 5-С (Cambridge) — без тренажера в уроках (поки що).
       ===================================================================== */
    var TypingLink = (() => {
      const m = location.pathname.match(/\/(\d+)([a-z]?)-klas\//i);
      const G = m && !m[2] && +m[1] >= 2 && +m[1] <= 5 ? +m[1] : 0;
      const KEY_AT = 'lr_typ_at_' + LESSON_TOPIC;
      let open = false, ts = 0, at = 0, frame = null, fired = {};
      try { at = +localStorage.getItem(KEY_AT) || 0; } catch (e) {}
      const firedKey = () => 'lr_typ_fired_' + LESSON_TOPIC + '_' + (LessonRun.run || '');
      const loadFired = () => { try { return JSON.parse(localStorage.getItem(firedKey()) || '{}'); } catch (e) { return {}; } };

      function url(run) {
        const v = new URLSearchParams(location.search).get('v');
        const q = new URLSearchParams({ embed: '1', ch: LESSON_TOPIC, run: run || 'x' });
        if (isTeacher) q.set('role', 'teacher');
        if (v) q.set('v', v);
        return `../../typing/g${G}/?${q}`;
      }
      function show(run) {
        if (!G) return;
        if (frame) { frame.style.display = 'block'; focus(); return; }
        frame = document.createElement('div');
        frame.id = 'typFrame';
        frame.style.cssText = 'position:fixed;inset:0;z-index:10040;background:#fff;';
        frame.innerHTML = `<iframe title="Тренажер друку" style="border:0;width:100%;height:100%;display:block" src="${url(run)}"></iframe>`;
        document.body.appendChild(frame);
        frame.querySelector('iframe').addEventListener('load', focus);
      }
      function focus() {
        const f = frame && frame.querySelector('iframe');
        if (!f) return;
        try { f.focus(); f.contentWindow.focus(); } catch (e) {}
      }
      function hide() {
        if (!frame) return;
        frame.remove();
        frame = null;
        try { window.focus(); } catch (e) {}
      }
      // Учитель: відкрити / закрити для всіх
      function set(v) {
        if (!G || !isTeacher) return;
        open = v; ts = Date.now();
        if (v) show(LessonRun.run); else hide();
        paintBtn();
        publishState();
        if (typeof updateNavLockUI === 'function') updateNavLockUI();
      }
      function paintBtn() {
        const b = document.getElementById('btnTyping');
        if (b) b.textContent = open ? '↩ До уроку' : '⌨️ Тренажер';
      }
      function init() {
        if (!G || !isTeacher) return;
        const bs = document.getElementById('btnSlidesSetup');
        if (bs) {
          const b = document.createElement('button');
          b.type = 'button'; b.id = 'btnTyping'; b.className = 'btn btn-sm btn-secondary t-nav';
          b.title = 'Відкрити тренажер друку в усіх учнів';
          b.onclick = () => { SoundFX.click(); set(!open); };
          bs.parentNode.insertBefore(b, bs.nextSibling);
          paintBtn();
        }
        window.addEventListener('message', (e) => { if (e.data && e.data.typ === 'close' && open) set(false); });
      }
      // Учитель гортає «Далі»: з вибраного слайда (або з останнього) спершу відкривається тренажер
      // Чи має «Далі» з цього слайда спершу відкрити тренажер
      function pending(cur) {
        if (!G || !isTeacher || open || LessonRun.phase !== 'live' || !at || LessonRun.noPublish) return false;
        const last = !LessonRun.nextVisible(cur, 1);
        if (!(at === cur || (at === -1 && last))) return false;
        return !loadFired()[at];
      }
      function gate(cur) {
        if (!pending(cur)) return false;
        fired = loadFired();
        fired[at] = 1;
        try { localStorage.setItem(firedKey(), JSON.stringify(fired)); } catch (e) {}
        set(true);
        return true;
      }
      function statePart() { return G ? { typ: { open, ts } } : {}; }
      function onState(d) {
        if (!G || isTeacher || !d || !d.typ) return;
        if (d.typ.ts < ts) return;
        ts = d.typ.ts;
        const want = !!d.typ.open && d.phase !== 'done' && d.phase !== 'setup';
        if (want && !open) { open = true; show(d.run); }
        else if (!want && open) { open = false; hide(); }
      }
      function onPhase(p) { if (isTeacher && open && p !== 'live') set(false); }
      function setupHtml(total, titleOf) {
        if (!G) return '';
        let opts = `<option value="0" ${!at ? 'selected' : ''}>лише кнопкою «⌨️ Тренажер» (будь-коли)</option>`;
        for (let n = 1; n <= total; n++) opts += `<option value="${n}" ${at === n ? 'selected' : ''}>після слайда ${n}: ${String(titleOf(n) || '').replace(/[<>&"]/g, '').slice(0, 40)}</option>`;
        opts += `<option value="-1" ${at === -1 ? 'selected' : ''}>у кінці уроку</option>`;
        return `<div class="lr-typ" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px;font-weight:800;color:#334155">
          ⌨️ Тренажер друку: <select id="lrTypAt" style="font:inherit;font-weight:800;padding:6px 10px;border-radius:12px;border:2px solid #c7d2fe;max-width:420px">${opts}</select>
          <span style="font-weight:600;color:#64748b">Тренажер без оцінок, не впливає на таблицю оцінок.</span></div>`;
      }
      function bindSetup(o) {
        const s = o.querySelector('#lrTypAt');
        if (s) s.onchange = () => { at = +s.value; try { localStorage.setItem(KEY_AT, String(at)); } catch (e) {} };
      }
      return { init, gate, pending, statePart, onState, onPhase, setupHtml, bindSetup, get group() { return G; }, get open() { return open; } };
    })();
