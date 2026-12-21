// Тести логіки тренажера друку. Запуск: py -I tools/typing_test.py
(() => {
  const fails = [], notes = [];
  const ok = (c, m) => { if (!c) fails.push(m); };
  // 1. Розкладка: фізичні клавіші → українські літери
  ok(TT.charFor('KeyW', false, false) === 'ц', 'W → ц');
  ok(TT.charFor('Backslash', false, false) === 'ґ', '\\ → ґ');
  ok(TT.charFor('BracketRight', false, false) === 'ї', '] → ї');
  ok(TT.charFor('Quote', false, false) === 'є', "' → є");
  ok(TT.charFor('Backquote', false, false) === "'", '` → апостроф');
  ok(TT.charFor('KeyF', true, false) === 'А', 'Shift+F → А');
  ok(TT.charFor('KeyF', true, true) === 'а', 'Shift+Caps+F → а');
  ok(TT.charFor('Slash', true, false) === ',', 'Shift+/ → кома');
  ok(TT.normCh('’') === "'" && TT.normCh('ʼ') === "'", 'апострофи рівні');
  // 2. Пальці й Shift
  ok(TT.keyFor('а').finger === 'L2' && TT.keyFor('о').finger === 'R2', 'а — лівий вказівний, о — правий');
  ok(TT.keyFor('А').shiftCode === 'ShiftRight', 'велика А — правий Shift');
  ok(TT.keyFor(',').shiftCode === 'ShiftLeft', 'кома — лівий Shift');
  ok(TT.keyFor('!').shiftCode === 'ShiftRight', '! — правий Shift');
  [...TT.LOWER, "'", ' ', '.', ',', '!', '?', ':', '-', '"', '0', '9'].forEach(c => ok(TT.keyFor(c) && TT.keyFor(c).finger, 'палець для ' + c));
  // 3. Усі групи проходять усю абетку
  [2, 3, 4, 5].forEach(g => {
    const all = TT.levelInfo(g, 10).letters;
    ok([...TT.LOWER].every(c => all.includes(c)) && all.includes("'"), 'група ' + g + ': уся абетка');
  });
  // 4. Жодна вправа не містить невивченого знака (багато випадкових спроб)
  let count = 0;
  [2, 3, 4, 5].forEach(g => {
    for (let n = 1; n <= 10; n++) {
      const info = TT.levelInfo(g, n);
      const kinds = TT.exercisesOf(g, n).map(e => e.kind).concat(['hard']);
      kinds.forEach(k => {
        for (let seed = 1; seed <= 25; seed++) {
          const lines = TT.makeLines(g, n, k, seed * 7919 + n, ['ф', 'ж']);
          count++;
          ok(lines.length > 0, `г${g} р${n} ${k}: є рядки`);
          lines.forEach(l => {
            ok(l.length > 0, `г${g} р${n} ${k}: порожній рядок`);
            const bad = [...TT.normText(l)].filter(c => !info.charset.has(c));
            if (bad.length) ok(false, `г${g} р${n} ${k}: невивчені знаки «${bad.join('')}» у «${l}»`);
            ok(!/  /.test(l) && l === l.trim(), `г${g} р${n} ${k}: зайві пропуски «${l}»`);
          });
        }
      });
      // запас змісту
      const w = TT.makeLines(g, n, TT.exercisesOf(g, n)[TT.exercisesOf(g, n).length - 1].kind, 3);
      notes.push(`г${g} р${n} ${info.kind}: ${w[0]}`);
    }
    const warm = TT.makeLines(g, 1, 'warm', 5);
    ok(warm.length === 10, 'розминка: 10 рядків для групи ' + g);
  });
  // 5. Статистика
  const st = TT.newStats('аоа');
  TT.press(st, 'а', 1000); TT.press(st, 'л', 1100); TT.press(st, 'л', 1150); TT.press(st, 'о', 1200); const r = TT.press(st, 'а', 4000);
  ok(r.done && st.errors === 1 && TT.accuracy(st) === 67, 'точність 2 з 3 = 67 %, помилка рахується раз на знак: ' + TT.accuracy(st));
  ok(TT.cpm(st) === 60, 'швидкість 3 знаки за 3 с = 60 зн/хв: ' + TT.cpm(st));
  // 6. Розминка й рівень
  ok(TT.placement(3, [{ level: 1, cpm: 10, acc: 100 }]) === 1, 'повільно → рівень 1');
  ok(TT.placement(3, [{ level: 1, cpm: 60, acc: 95 }, { level: 2, cpm: 50, acc: 90 }, { level: 3, cpm: 10, acc: 90 }]) === 2, 'швидко → рівень 2 (найвищий пройдений рядок)');
  ok(TT.placement(3, [{ level: 1, cpm: 60, acc: 50 }, { level: 2, cpm: 60, acc: 99 }]) === 1, 'неточно → рівень 1');
  // 7. Зірочки
  ok(TT.stars({ cpm: 30, acc: 80 }, { cpm: 30, acc: 90 }) === 1, '1 зірка');
  ok(TT.stars({ cpm: 20, acc: 95 }, { cpm: 30, acc: 90 }) === 2, '2 зірки');
  ok(TT.stars({ cpm: 35, acc: 92 }, { cpm: 30, acc: 90 }) === 3, '3 зірки');
  // 8. Пари
  [[2, [2]], [3, [3]], [4, [2, 2]], [5, [2, 3]], [7, [2, 2, 3]]].forEach(([n, want]) => {
    const p = TT.makePairs([...Array(n).keys()].map(String), 42);
    ok(JSON.stringify(p.map(x => x.length)) === JSON.stringify(want), `${n} охочих → ${want}`);
    ok(new Set(p.flat()).size === n, `${n}: усі в групах по разу`);
  });
  ok(TT.raceWinner([{ id: 'a', ms: 9000, errors: 3 }, { id: 'b', ms: 9300, errors: 1 }]).id === 'b', 'різниця до 0,5 с — менше помилок');
  ok(TT.raceWinner([{ id: 'a', ms: 9000, errors: 3 }, { id: 'b', ms: 12000, errors: 0 }]).id === 'a', 'хто раніше');
  ok(TT.raceWinner([{ id: 'a', ms: 9000, errors: 1 }, { id: 'b', ms: 9100, errors: 1 }]).draw, 'нічия');
  ok(TT.posAt([100, 200, 300], 250) === 2, 'позиція привида');
  ok(TT.adjustFactor(1, ['lose', 'lose']) < 1 && TT.adjustFactor(1, ['win', 'win']) > 1, 'привид підлаштовується');
  ok(JSON.stringify(TT.hardKeys([{ keys: { 'ж': { hits: 3, errors: 4 }, 'а': { hits: 9, errors: 1 } } }])) === '["ж","а"]', 'важкі клавіші');
  ok(TT.hardKeys([{ keys: { 'ж': { hits: 3, errors: 2 } } }]).length === 0, 'мало помилок — без вправи');
  return { fails, count, notes };
})();
