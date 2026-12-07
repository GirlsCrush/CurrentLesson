
    /* =====================================================================
       МОВА ВВЕДЕННЯ ЗАВДАНЬ (InputLang)
       ---------------------------------------------------------------------
       Незалежно від мови, увімкненої в Windows, у полях введення уроку
       з’являються літери тієї мови, якої потребує завдання: за фізичною
       клавішею (e.code) береться символ із потрібної розкладки.
         • за замовчуванням — українська (ЙЦУКЕН); клас 5-С Cambridge
           (шлях /5c-klas/) — англійська (QWERTY);
         • окреме поле / блок може вказати свою мову атрибутом
           data-lang="uk" | "en" | "any" (any — не чіпати, як у Windows).
       Працює для <input> (text/search/без type), <textarea> і contenteditable.
       Подія 'input-lang-remap' (bubbles) — коли літеру було підмінено.
       ===================================================================== */
    var InputLang = (() => {
      // code: [звичайний, із Shift]
      const UK = {
        Backquote: ["'", "ʼ"], Digit1: ['1', '!'], Digit2: ['2', '"'], Digit3: ['3', '№'], Digit4: ['4', ';'],
        Digit5: ['5', '%'], Digit6: ['6', ':'], Digit7: ['7', '?'], Digit8: ['8', '*'], Digit9: ['9', '('], Digit0: ['0', ')'],
        Minus: ['-', '_'], Equal: ['=', '+'],
        KeyQ: 'й', KeyW: 'ц', KeyE: 'у', KeyR: 'к', KeyT: 'е', KeyY: 'н', KeyU: 'г', KeyI: 'ш', KeyO: 'щ', KeyP: 'з',
        BracketLeft: 'х', BracketRight: 'ї', Backslash: 'ґ',
        KeyA: 'ф', KeyS: 'і', KeyD: 'в', KeyF: 'а', KeyG: 'п', KeyH: 'р', KeyJ: 'о', KeyK: 'л', KeyL: 'д',
        Semicolon: 'ж', Quote: 'є',
        KeyZ: 'я', KeyX: 'ч', KeyC: 'с', KeyV: 'м', KeyB: 'и', KeyN: 'т', KeyM: 'ь', Comma: 'б', Period: 'ю',
        Slash: ['.', ','], IntlBackslash: ['/', '|']
      };
      const EN = {
        Backquote: ['`', '~'], Digit1: ['1', '!'], Digit2: ['2', '@'], Digit3: ['3', '#'], Digit4: ['4', '$'],
        Digit5: ['5', '%'], Digit6: ['6', '^'], Digit7: ['7', '&'], Digit8: ['8', '*'], Digit9: ['9', '('], Digit0: ['0', ')'],
        Minus: ['-', '_'], Equal: ['=', '+'],
        BracketLeft: ['[', '{'], BracketRight: [']', '}'], Backslash: ['\\', '|'],
        Semicolon: [';', ':'], Quote: ["'", '"'], Comma: [',', '<'], Period: ['.', '>'], Slash: ['/', '?'],
        IntlBackslash: ['\\', '|']
      };
      'qwertyuiopasdfghjklzxcvbnm'.split('').forEach(c => { EN['Key' + c.toUpperCase()] = c; });
      const MAPS = { uk: UK, en: EN };

      const DEFAULT = /\/5c-klas\//i.test(location.pathname) ? 'en' : 'uk';
      const TEXT_TYPES = { text: 1, search: 1, '': 1 };

      function langFor(el) {
        const own = el.closest && el.closest('[data-lang]');
        const l = own ? own.getAttribute('data-lang') : '';
        return (MAPS[l] || l === 'any') ? l : DEFAULT;
      }
      function editable(el) {
        if (!el || el.disabled || el.readOnly) return false;
        if (el.tagName === 'TEXTAREA') return true;
        if (el.tagName === 'INPUT') return !!TEXT_TYPES[(el.getAttribute('type') || '').toLowerCase()];
        return !!el.isContentEditable;
      }
      function charFor(lang, e) {
        const m = MAPS[lang] && MAPS[lang][e.code];
        if (!m) return '';
        if (typeof m === 'string') {               // літера: Shift і Caps Lock
          const caps = e.getModifierState && e.getModifierState('CapsLock');
          return (e.shiftKey !== !!caps) ? m.toUpperCase() : m;
        }
        return e.shiftKey ? m[1] : m[0];
      }
      function insert(el, ch) {
        if (el.isContentEditable && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
          document.execCommand('insertText', false, ch);
          return;
        }
        const s = el.selectionStart, en = el.selectionEnd;
        if (s == null) return;
        const max = el.maxLength;
        if (max > 0 && el.value.length - (en - s) + ch.length > max) return;
        el.setRangeText(ch, s, en, 'end');
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ch }));
      }
      window.addEventListener('keydown', (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
        if (!e.key || e.key.length !== 1) return;
        const el = e.target;
        if (!editable(el)) return;
        const lang = langFor(el);
        if (lang === 'any') return;
        const ch = charFor(lang, e);
        if (!ch || ch === e.key) return;          // і так потрібна мова — браузер надрукує сам
        e.preventDefault();
        insert(el, ch);
        try { el.dispatchEvent(new CustomEvent('input-lang-remap', { bubbles: true, detail: { lang, typed: e.key, ch } })); } catch (err) {}
      }, true);

      return { get default() { return DEFAULT; }, langFor, editable };
    })();
