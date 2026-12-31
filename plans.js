// Plans use [kg, amount, optional upper bound]. A workout keeps its own snapshot.
const plans = (() => {
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const byId = (xs, id) => xs.find((e) => e.id === id);
  const match = (xs, e) => xs?.find((x) => x.id === e.id && x.mode === e.mode);
  const string = (x) => typeof x === "string";
  function valid(p) {
    if (
      !p ||
      !string(p.id) ||
      !p.id ||
      !string(p.name) ||
      !p.name.trim() ||
      !string(p.note) ||
      !Array.isArray(p.items) ||
      !p.items.length
    )
      return false;
    const ids = new Set(),
      groups = new Set();
    return p.items.every((e, i) => {
      if (
        !e ||
        !string(e.id) ||
        !e.id ||
        ids.has(e.id) ||
        !string(e.name) ||
        !string(e.note) ||
        !string(e.pair) ||
        !validMode(e.mode)
      )
        return false;
      ids.add(e.id);
      if (e.pair && p.items[i - 1]?.pair !== e.pair) {
        if (groups.has(e.pair) || p.items[i + 1]?.pair !== e.pair) return false;
        groups.add(e.pair);
      }
      return (
        Array.isArray(e.sets) &&
        e.sets.length &&
        e.sets.every(
          (s) =>
            Array.isArray(s) &&
            s.length === 3 &&
            Number.isFinite(s[0]) &&
            s[0] >= 0 &&
            (weighted(e.mode) || s[0] === 0) &&
            Number.isSafeInteger(s[1]) &&
            s[1] > 0 &&
            (!timed(e.mode) || s[1] <= maxDuration) &&
            (s[2] === null ||
              (!timed(e.mode) && Number.isSafeInteger(s[2]) && s[2] > s[1])),
        )
      );
    });
  }
  function validList(xs) {
    return (
      Array.isArray(xs) &&
      xs.every(valid) &&
      new Set(xs.map((p) => p.id)).size === xs.length
    );
  }
  const el = (parent, tag, text = "", cls = "") => {
    let node = textNode(tag, text);
    node.className = cls;
    parent.append(node);
    return node;
  };
  const btn = (parent, label, fn, cls = "plus") =>
    action(parent, label, fn, cls);
  const row = (p) => el(p, "div", "", "between");
  const showGoal = (e, [w, r, max]) =>
    (weighted(e.mode) ? format(w) + " кг × " : "") +
    (timed(e.mode) ? duration(r) : r + (max ? "–" + max : "") + " повт.");
  const name = (e) => byId(data.library, e.id)?.name || e.name;
  const newId = () => crypto.randomUUID();
  const blank = () => ({ id: newId(), name: "", note: "", items: [] });
  function normalize(p) {
    // Only contiguous entries can alternate. Split orphaned groups after removals.
    for (let i = 0; i < p.items.length; ) {
      const first = i++,
        group = p.items[first].pair;
      if (!group) continue;
      while (p.items[i]?.pair === group) i++;
      const id = i - first > 1 ? newId() : "";
      for (let k = first; k < i; k++) p.items[k].pair = id;
    }
    return p;
  }
  function fromWorkout(w) {
    let p = blank();
    p.name = w.plan
      ? w.plan.name + " · копия"
      : "Тренировка от " + new Date(w.start).toLocaleDateString("ru-RU");
    p.note = w.plan?.note || "";
    p.items = w.items
      .filter((x) => x.sets.length)
      .map((x) => {
        const old = match(w.plan?.items, x);
        return {
          id: x.id,
          name: x.name,
          mode: x.mode,
          note: old?.note || "",
          pair: old?.pair || "",
          sets: x.sets.map(([kg, r], i) =>
            old?.sets[i]?.[2] ? [kg, ...old.sets[i].slice(1)] : [kg, r, null],
          ),
        };
      });
    return normalize(p);
  }
  const view = document.createElement("dialog");
  view.id = "plans";
  view.setAttribute("aria-label", "Планы тренировок");
  document.body.append(view);
  let back;
  view.oncancel = (ev) => {
    ev.preventDefault();
    back();
  };
  function screen(title, exit, label) {
    view.replaceChildren();
    back = exit;
    const head = el(view, "div", "", "planHead");
    btn(head, "‹  " + label, exit, "link");
    el(head, "h2", title);
    if (!view.open) view.showModal();
    return el(view, "div", "", "scroller");
  }
  function entry(parent, title, sub, fn, meta = "") {
    const b = btn(parent, "", fn, "planEntry");
    const heading = row(b);
    el(heading, "strong", title);
    el(heading, "span", "›");
    el(b, "div", sub);
    if (meta) el(b, "small", meta);
  }
  const logs = (p) => data.history.filter((w) => w.plan?.id === p.id);
  function home() {
    const body = screen("Планы тренировок", () => view.close(), "Главная");
    el(
      body,
      "p",
      data.plans.length
        ? "Выбери план или создай новый."
        : "Сохрани упражнения и подходы, чтобы в следующий раз начать с готовой тренировки.",
    );
    for (const p of data.plans) {
      const last = logs(p)[0];
      entry(
        body,
        p.name,
        p.items.map(name).join(" · "),
        () => detail(p),
        p.items.length +
          " упр. · " +
          (last ? "Последний раз — " + date(last.start) : "Ещё не выполнялся"),
      );
    }
    btn(body, "＋ Создать план", () => editor(blank(), home), "primary");
    btn(body, "Создать из истории тренировок", fromLog);
  }
  function fromLog() {
    const body = screen("Выбери тренировку", home, "Планы тренировок");
    const ws = data.history.filter((w) => w.items.some((x) => x.sets.length));
    if (!ws.length)
      el(body, "p", "Здесь появятся завершённые силовые тренировки.");
    for (const w of ws)
      entry(body, date(w.start), w.items.map((x) => x.name).join(" · "), () =>
        editor(fromWorkout(w), fromLog),
      );
  }
  function detail(p) {
    const body = screen(p.name, home, "Планы тренировок");
    const ws = logs(p);
    el(body, "small", p.items.length + " упр. · Выполнено раз — " + ws.length);
    btn(body, "▷  Начать тренировку", () => launch(p), "primary");
    btn(body, "Изменить план", () => editor(copy(p), () => detail(p)));
    const box = card(body);
    if (p.note) el(box, "p", p.note);
    p.items.forEach((e, i) => {
      if (e.pair && p.items[i - 1]?.pair !== e.pair)
        el(box, "b", "По очереди", "pairTitle");
      const line = el(box, "div", "", e.pair ? "paired" : "");
      el(line, "h3", name(e));
      el(line, "small", e.sets.map((s) => showGoal(e, s)).join(" · "));
      if (e.note) el(line, "p", e.note);
    });
    el(body, "h3", "История плана · " + ws.length);
    if (!ws.length) el(body, "small", "Здесь появятся результаты тренировок.");
    ws.forEach((w) =>
      entry(body, date(w.start), w.items.map((x) => x.name).join(" · "), () => {
        view.close();
        vzOpen(w);
      }),
    );
    btn(body, "Создать копию", () =>
      editor({ ...copy(p), id: newId(), name: p.name + " · копия" }, () =>
        detail(p),
      ),
    );
    btn(
      body,
      "Удалить план",
      () => {
        if (
          confirm(
            "Удалить план «" +
              p.name +
              "»? Записанные тренировки останутся в истории.",
          ) &&
          save({ ...data, plans: data.plans.filter((q) => q !== p) })
        )
          home();
      },
      "link danger",
    );
  }
  function launch(p) {
    if (data.active) return alert("Уже есть активная тренировка.");
    const w = { start: Date.now(), items: [], plan: copy(p) };
    for (const e of w.plan.items) {
      const x = match(data.library, e);
      if (!x)
        return alert(
          "Проверь упражнение «" +
            e.name +
            "». Его тип изменился. Удали его из плана и добавь заново.",
        );
      e.name = x.name;
      w.items.push({ ...x, sets: [], draft: freshSet(e.sets[0]) });
    }
    page = 0;
    if (save({ ...data, active: w })) {
      view.close();
      list.scrollTop = 0;
    }
  }
  function persist(p) {
    if (!valid(p))
      return alert("Проверь название, упражнения и значения подходов.");
    let list = data.plans.slice(),
      i = list.findIndex((q) => q.id === p.id);
    if (i < 0) list.unshift(p);
    else list[i] = p;
    return save({ ...data, plans: list });
  }
  function editor(p, exit) {
    const old = JSON.stringify(p);
    const body = screen(
      "Конструктор",
      () => {
        if (
          old === JSON.stringify(p) ||
          confirm("Выйти без сохранения изменений?")
        )
          exit();
      },
      "Отменить",
    );
    const meta = card(body);
    function input(parent, key, o, title) {
      const l = el(parent, "label", title),
        f = el(l, "input");
      f.value = o[key];
      f.oninput = () => (o[key] = f.value);
      return f;
    }
    const title = input(meta, "name", p, "Название плана");
    input(meta, "note", p, "Комментарий к тренировке");
    const items = el(body, "div");
    const tools = el(view, "div", "", "planTools");
    btn(
      tools,
      "Сохранить план",
      () => {
        if (!p.name.trim()) {
          title.focus();
          return alert("Укажи название плана.");
        }
        if (!p.items.length) return alert("Добавь упражнение.");
        if (persist(p)) detail(p);
      },
      "primary",
    );
    function pick() {
      openSheet("Добавить упражнение");
      const f = el(content, "input", "", "search");
      f.placeholder = "Поиск по названию";
      const results = el(content, "div");
      function filter() {
        results.replaceChildren();
        for (const x of data.library.filter(
          (x) =>
            !byId(p.items, x.id) &&
            x.name.toLowerCase().includes(f.value.trim().toLowerCase()),
        )) {
          const prior = previousPerformance(x)?.sets;
          entry(
            results,
            x.name,
            prior
              ? "Последний раз · " + describeSet(x.mode, prior.at(-1))
              : x.mode,
            () => {
              const sets = prior
                ? prior.map(([w, r]) => [w, r, null])
                : [[0, timed(x.mode) ? 30 : 10, null]];
              p.items.push({
                id: x.id,
                name: x.name,
                mode: x.mode,
                sets,
                note: "",
                pair: "",
              });
              sheet.close();
              draw();
              body.scrollTop = body.scrollHeight;
            },
          );
        }
        if (!results.children.length)
          el(
            results,
            "p",
            "Нет подходящих упражнений. Новые можно создать в разделе «Упражнения».",
          );
      }
      f.oninput = filter;
      filter();
    }
    function draw() {
      const top = body.scrollTop;
      items.replaceChildren();
      btn(items, "＋ Добавить упражнение", pick);
      if (p.items.filter((e) => !e.pair).length > 1)
        btn(items, "Выполнять по очереди", () => group(p, draw));
      let parent = items;
      p.items.forEach((e, i) => {
        if (!e.pair) parent = items;
        else if (e.pair !== p.items[i - 1]?.pair) {
          parent = el(items, "div", "", "planPair");
          const r = row(parent);
          el(r, "b", "По очереди");
          btn(
            r,
            "Разъединить",
            () => {
              const id = e.pair;
              p.items.forEach((q) => {
                if (q.pair === id) q.pair = "";
              });
              draw();
            },
            "link",
          );
        }
        const box = card(parent),
          h = row(box);
        el(h, "h3", name(e));
        btn(h, "•••", () => menu(p, i, draw), "more").ariaLabel =
          "Порядок и удаление";
        if (!match(data.library, e))
          el(
            box,
            "p",
            "Тип изменился. Удали упражнение и добавь заново.",
            "danger",
          );
        historyBlock(box, e);
        const t = timed(e.mode),
          unit = weightMode(e.mode) === "Противовес" ? "Помощь, кг" : "Вес, кг";
        const head = el(box, "div", "", "planSet");
        for (const label of [
          "№",
          weighted(e.mode) ? unit : "",
          t ? "Время" : "Повторы",
          "",
        ])
          el(head, "small", label);
        e.sets.forEach((s, j) => {
          const line = el(box, "div", "", "planSet");
          el(line, "span", j + 1);
          if (weighted(e.mode))
            btn(line, format(s[0]), () => edit(e, s, j, 0, draw));
          else el(line, "span");
          btn(line, t ? duration(s[1]) : s[1] + (s[2] ? "–" + s[2] : ""), () =>
            t ? editDuration(e, s, j, draw) : reps(e, s, j, draw),
          );
          if (e.sets.length > 1)
            btn(
              line,
              "×",
              () => {
                e.sets.splice(j, 1);
                draw();
              },
              "link danger",
            ).ariaLabel = "Убрать подход " + (j + 1);
        });
        if (!t) el(box, "small", "Нажми на повторы, чтобы задать диапазон.");
        btn(
          box,
          "＋ Подход",
          () => {
            e.sets.push([...e.sets.at(-1)]);
            draw();
          },
          "link",
        );
        input(box, "note", e, "Заметка к упражнению");
      });
      body.scrollTop = top;
    }
    draw();
  }
  function historyBlock(box, e) {
    const last = data.history
      .map((w) => [w, match(w.items, e)])
      .filter(([, x]) => x?.sets.length)
      .slice(0, 3);
    if (!last.length) {
      el(box, "small", "Пока нет записей");
      return;
    }
    const d = el(box, "details");
    el(
      d,
      "summary",
      "Последний раз · " + describeSet(e.mode, last[0][1].sets.at(-1)),
    );
    for (const [w, x] of last) {
      el(d, "b", date(w.start));
      for (const s of x.sets)
        el(
          d,
          "p",
          describeSet(e.mode, s) +
            (data.effortMode === "off" ? "" : " · " + effortText(s)),
        );
    }
  }
  function menu(p, i, draw) {
    const xs = p.items,
      e = xs[i];
    openSheet(name(e));
    for (const n of [-1, 1]) {
      let j = i + n;
      if (!xs[j]) continue;
      if (xs[j].pair !== e.pair && e.pair) continue;
      if (!e.pair && xs[j].pair) while (xs[j + n]?.pair === xs[j].pair) j += n;
      btn(content, n < 0 ? "↑ Выше" : "↓ Ниже", () => {
        xs.splice(i, 1);
        xs.splice(j, 0, e);
        sheet.close();
        draw();
      });
    }
    if (e.pair)
      el(
        content,
        "small",
        "Для переноса за пределы группы сначала разъедини её.",
      );
    btn(content, "Убрать из плана", () => {
      xs.splice(i, 1);
      normalize(p);
      sheet.close();
      draw();
    });
  }
  function group(p, draw) {
    openSheet("Выполнять по очереди");
    el(
      content,
      "p",
      "Выбери два упражнения для пары или больше для круга. Делай по одному подходу каждого упражнения и повторяй круг.",
    );
    const chosen = new Set();
    const selected = () => p.items.filter((x) => chosen.has(x));
    for (const e of p.items.filter((x) => !x.pair)) {
      const b = btn(content, name(e), () => {
        if (chosen.has(e)) chosen.delete(e);
        else chosen.add(e);
        b.textContent = (chosen.has(e) ? "✓ " : "") + name(e);
        ok.disabled = chosen.size < 2;
        preview.textContent = selected().map(name).join(" → ");
      });
    }
    const preview = el(content, "p");
    const ok = btn(
      content,
      "Объединить",
      () => {
        const entries = selected(),
          index = p.items.indexOf(entries[0]),
          id = newId();
        entries.forEach((e) => (e.pair = id));
        p.items = p.items.filter((e) => !chosen.has(e));
        p.items.splice(index, 0, ...entries);
        sheet.close();
        draw();
      },
      "primary",
    );
    ok.disabled = true;
  }
  function reps(e, s, i, draw) {
    openSheet("Повторы");
    el(content, "p", name(e) + " · Подход " + (i + 1));
    const toggles = row(content),
      fields = row(content);
    toggles.classList.add("repLine");
    fields.classList.add("repLine");
    const exact = btn(toggles, "Точное число", () => toggle(false));
    const range = btn(toggles, "Диапазон", () => toggle(true));
    function input(title, n) {
      const l = el(fields, "label", title),
        f = el(l, "input");
      f.inputMode = "numeric";
      f.value = n;
      f.onfocus = () => {
        current = f;
        f.select();
      };
      return f;
    }
    const min = input("Минимум", s[1]),
      max = input("Максимум", s[2] || s[1] + 2);
    let current = min;
    function toggle(r) {
      current = min;
      max.parentElement.hidden = !r;
      min.parentElement.firstChild.nodeValue = r ? "Минимум" : "Повторы";
      range.className = r ? "primary" : "plus";
      exact.className = r ? "plus" : "primary";
    }
    toggle(!!s[2]);
    const jumps = row(content);
    jumps.classList.add("repLine");
    for (const n of [-5, -2, 2, 5])
      btn(
        jumps,
        (n > 0 ? "+" : "") + n,
        () => (current.value = Math.max(1, (Number(current.value) || 0) + n)),
      );
    const err = el(content, "p", "", "danger");
    btn(
      content,
      "Применить",
      () => {
        const r = !max.parentElement.hidden;
        const good = (f) =>
          /^\d+$/.test(f.value) &&
          Number.isSafeInteger(+f.value) &&
          +f.value > 0;
        if (!good(min) || (r && (!good(max) || +min.value >= +max.value))) {
          err.textContent = r
            ? "Максимум должен быть больше минимума. Введи целые числа от 1."
            : "Введи целое число от 1.";
          return;
        }
        s[1] = +min.value;
        s[2] = r ? +max.value : null;
        sheet.close();
        draw();
      },
      "primary",
    );
  }
  function goal(item) {
    return match(data.active?.plan?.items, item);
  }
  function hint(item, heading) {
    const e = goal(item);
    if (!e) return;
    const n = item.sets.length,
      s = e.sets[n],
      a = textNode("div", "");
    a.className = "planGoal";
    el(
      a,
      "b",
      s
        ? "По плану · " +
            (n + 1) +
            " из " +
            e.sets.length +
            " · " +
            showGoal(e, s)
        : "✓ По плану выполнено · можно добавить подход",
    );
    const others = data.active.items.filter(
      (x) => e.pair && x !== item && goal(x)?.pair === e.pair,
    );
    if (others.length)
      el(a, "small", "По очереди · " + others.map((x) => x.name).join(" + "));
    if (e.note) el(a, "small", e.note);
    heading.after(a);
  }
  function historyActions(w, details) {
    if (!w.items.some((e) => e.sets.length)) return;
    const create = () => {
      sheet.close();
      editor(fromWorkout(w), () => view.close());
    };
    if (!w.plan) {
      btn(details, "Создать план из тренировки", create);
      return;
    }
    el(details, "h3", w.plan.name);
    const original = el(details, "details");
    el(original, "summary", "Цели на дату тренировки");
    if (w.plan.note) el(original, "p", w.plan.note);
    for (const e of w.plan.items)
      el(
        original,
        "p",
        e.name + " · " + e.sets.map((s) => showGoal(e, s)).join(" · "),
      );
    const p = byId(data.plans, w.plan.id);
    if (!p) {
      btn(details, "Сохранить как новый план", create);
      return;
    }
    btn(details, "Обновить план или создать копию", () => {
      openSheet("План «" + p.name + "»");
      el(
        content,
        "p",
        "Записанная тренировка уже сохранена. Исходный план можно оставить без изменений.",
      );
      btn(content, "Обновить план", () => {
        openSheet("Обновить план?");
        el(
          content,
          "p",
          "Заменятся веса и точные повторы совпадающих упражнений. Диапазоны и пропущенные подходы сохранятся. Для нового состава упражнений создай копию.",
        );
        const next = copy(p);
        for (const e of next.items) {
          const x = match(w.items, e);
          x?.sets.forEach(([kg, r], i) => {
            const s = e.sets[i];
            e.sets[i] = s?.[2] ? [kg, s[1], s[2]] : [kg, r, null];
          });
        }
        if (JSON.stringify(next) === JSON.stringify(p))
          el(content, "p", "Нет изменений для переноса.");
        else
          btn(
            content,
            "Подтвердить обновление",
            () => {
              if (persist(next)) {
                sheet.close();
                detail(next);
              }
            },
            "primary",
          );
        btn(content, "Отмена", () => sheet.close());
      });
      btn(content, "Сохранить как новый план", create);
      btn(content, "Оставить без изменений", () => sheet.close(), "primary");
    });
  }
  return { valid, validList, home, hint, goal, historyActions };
})();
