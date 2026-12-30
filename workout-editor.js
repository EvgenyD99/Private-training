// The editor owns its copy. Array identity tracks each original set across deletions.
function editWorkout(original) {
  const copy = (obj) => JSON.parse(JSON.stringify(obj));
  const draft = copy(original);
  const oldSets = new Map();
  function remember(item, source) {
    item.sets.forEach((set, index) => oldSets.set(set, source.sets[index]));
  }
  draft.items.forEach((item, index) => remember(item, original.items[index]));
  const find = (workout, id) => workout.items.find((item) => item.id === id);
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(original);
  const editor = document.createElement("dialog");
  editor.id = "workout-editor";
  editor.setAttribute("aria-labelledby", "edit-title");
  editor.innerHTML = `
 <div class="between editor-top"><h2 id="edit-title">Редактирование</h2><button class="link">Отмена</button></div>
 <div id="editor-status" aria-live="polite"></div>
 <div class="scroller"></div>
 <div class="editor-tools"><button class="plus">＋ Упражнение</button><button class="primary">Сохранить</button></div>`;
  document.body.append(editor);
  const body = editor.querySelector(".scroller");
  const submit = editor.querySelector(".primary");
  submit.onclick = review;
  editor.querySelector(".plus").onclick = pick;
  editor.querySelector(".link").onclick = cancel;
  editor.oncancel = (e) => {
    e.preventDefault();
    cancel();
  };
  function warn(e) {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = true;
    }
  }
  window.addEventListener("beforeunload", warn);
  editor.onclose = () => {
    window.removeEventListener("beforeunload", warn);
    editor.remove();
  };
  const day = (ms) =>
    new Date(ms).toLocaleDateString("ru-RU", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  const pad = (n) => String(n).padStart(2, "0");
  const clock = (ms) =>
    pad(new Date(ms).getHours()) + ":" + pad(new Date(ms).getMinutes());
  function localDate(ms) {
    const d = new Date(ms);
    return [
      String(d.getFullYear()).padStart(4, "0"),
      pad(d.getMonth() + 1),
      pad(d.getDate()),
    ].join("-");
  }
  const describe = (item, set) =>
    describeSet(item.mode, set) + " · " + effortText(set);
  function ask(title, body, label, yes) {
    openSheet(title);
    content.append(textNode("p", body));
    action(content, "Вернуться", () => sheet.close(), "primary");
    action(
      content,
      label,
      () => {
        sheet.close();
        yes();
      },
      "plus danger",
    );
  }
  function cancel() {
    if (!dirty()) return editor.close();
    ask(
      "Отменить изменения?",
      "Исходная тренировка останется без изменений. Все правки в этой копии будут потеряны.",
      "Отменить изменения",
      () => editor.close(),
    );
  }
  function commit(remove = false) {
    const history = data.history.slice();
    const i = history.indexOf(original);
    if (i < 0) return alert("Тренировка уже недоступна.");
    if (remove) history.splice(i, 1);
    else {
      draft.editedAt = Date.now();
      history[i] = draft;
      history.sort((a, b) => b.start - a.start);
    }
    const candidate = { ...data, history };
    if (!validBackup(candidate))
      return alert("Проверьте значения в тренировке.");
    if (!save(candidate)) return;
    if (sheet.open) sheet.close();
    editor.close();
    if (!remove) {
      const details = historyPanels.get(draft);
      if (details) {
        details.open = true;
        details.scrollIntoView({ block: "start" });
      }
    }
  }
  function updateMeta() {
    openSheet("Дата и время");
    const form = document.createElement("form");
    form.className = "edit-date";
    form.innerHTML = `<label>Дата тренировки<input type="date" name="day" required></label>
 <div class="between"><label>Начало<input type="time" name="start" required></label>
 <label>Длительность, мин<input name="minutes" inputmode="numeric" required></label></div>
 <p role="status"></p><button class="primary">Применить</button>`;
    const fields = form.elements;
    fields.day.max = localDate(Date.now());
    fields.day.value = localDate(draft.start);
    fields.start.value = clock(draft.start);
    fields.minutes.value = minutes(draft);
    const note = form.querySelector("p");
    function read() {
      const unchanged =
        fields.day.value === localDate(draft.start) &&
        fields.start.value === clock(draft.start);
      const start = unchanged
        ? draft.start
        : new Date(fields.day.value + "T" + fields.start.value).getTime();
      const n = Number(fields.minutes.value);
      // Keep precise sub-minute durations if the minutes field wasn't changed.
      const length = n === minutes(draft) ? draft.end - draft.start : n * 60000;
      const end = start + length;
      if (
        !Number.isFinite(start) ||
        localDate(start) !== fields.day.value ||
        clock(start) !== fields.start.value ||
        start > Date.now()
      ) {
        note.textContent = "Выберите прошедшую дату и время.";
        return;
      }
      if (
        !/^\d+$/.test(fields.minutes.value) ||
        !Number.isFinite(new Date(end).getTime()) ||
        (n < 1 && minutes(draft) !== 0)
      ) {
        note.textContent = "Укажите длительность в целых минутах от 1.";
        return;
      }
      note.textContent = "Окончание · " + date(end);
      if (end > Date.now()) {
        note.textContent += ". Тренировка не может закончиться в будущем.";
        return;
      }
      if (end - start < cardio.total(draft) * 1000) {
        note.textContent = "Длительность меньше записанного кардио.";
        return;
      }
      return { start, end };
    }
    form.oninput = read;
    form.onsubmit = (e) => {
      e.preventDefault();
      const result = read();
      if (result) {
        Object.assign(draft, result);
        sheet.close();
        draw();
      }
    };
    content.append(form);
    read();
  }
  function pick() {
    openSheet("Добавить упражнение");
    const search = document.createElement("input");
    search.type = "search";
    search.className = "search";
    search.placeholder = "Название или группа мышц";
    const results = document.createElement("div");
    content.append(
      search,
      textNode("p", "После добавления проверьте значения первого подхода."),
      results,
    );
    function filter() {
      results.replaceChildren();
      const q = search.value.trim().toLowerCase();
      const pool = new Map(
        [...data.library, ...original.items].map((x) => [x.id, x]),
      );
      for (const exercise of pool.values()) {
        if (
          find(draft, exercise.id) ||
          !(exercise.name + " " + exercise.group).toLowerCase().includes(q)
        )
          continue;
        const old = find(original, exercise.id);
        const btn = action(
          results,
          exercise.name,
          () => {
            const item = copy(exercise);
            if (old) remember(item, old);
            else {
              const prior = data.history
                .filter((w) => w.start < draft.start)
                .map((w) => find(w, item.id))
                .find((x) => x?.mode === item.mode && x.sets.length);
              item.sets = [
                freshSet(prior?.sets.at(-1) || [0, timed(item.mode) ? 30 : 10]),
              ];
            }
            draft.items.push(item);
            sheet.close();
            draw(item);
          },
          "entry",
        );
        btn.append(
          textNode(
            "small",
            old ? "Восстановить исходные подходы" : exercise.mode,
          ),
        );
      }
      if (!results.children.length)
        results.append(
          textNode(
            "p",
            "Нет доступных упражнений. Проверьте поиск или библиотеку.",
          ),
        );
    }
    search.oninput = filter;
    filter();
  }
  function removeItem(item) {
    if (draft.items.length === 1 && !draft.cardio?.length) {
      openSheet("Последнее упражнение");
      content.append(
        textNode(
          "p",
          "Добавьте другое упражнение или удалите всю тренировку отдельной кнопкой внизу.",
        ),
      );
      return;
    }
    ask(
      "Убрать упражнение?",
      item.name +
        " · " +
        setCountLabel(item.sets.length) +
        ". Карточка останется в библиотеке.",
      "Убрать из тренировки",
      () => {
        draft.items.splice(draft.items.indexOf(item), 1);
        draw();
      },
    );
  }
  function menu(item) {
    openSheet(item.name);
    const items = draft.items,
      i = items.indexOf(item);
    function move(delta) {
      items.splice(i, 1);
      items.splice(i + delta, 0, item);
      sheet.close();
      draw(item);
    }
    if (i > 0) action(content, "↑ Переместить выше", () => move(-1));
    if (i < items.length - 1)
      action(content, "↓ Переместить ниже", () => move(1));
    action(
      content,
      "Убрать из тренировки",
      () => removeItem(item),
      "plus danger",
    );
  }
  function renderItem(item) {
    const box = card(body);
    const heading = textNode("h3", item.name);
    heading.className = "between";
    box.append(heading);
    action(heading, "•••", () => menu(item), "more").ariaLabel =
      "Действия · " + item.name;
    if (!find(original, item.id))
      box.append(textNode("small", "Добавлено · Проверьте значения"));
    const time = timed(item.mode);
    const cols = weighted(item.mode) ? [0, 1, 2] : [1, 2];
    if (!weighted(item.mode)) box.classList.add("no-weight");
    const titles = [
      weightMode(item.mode) === "Противовес" ? "Помощь, кг" : "Вес, кг",
      time ? "Время" : "Повторы",
      "Трудность",
    ];
    const labels = textNode("div", "");
    labels.className = "row labels";
    box.append(labels);
    for (const label of ["№", ...cols.map((k) => titles[k]), ""])
      labels.append(textNode("span", label));
    item.sets.forEach((set, j) => {
      const row = document.createElement("div"),
        old = oldSets.get(set);
      row.className = "row edit-row" + (old ? "" : " added");
      row.append(textNode("small", (old ? "✓ " : "＋ ") + (j + 1)));
      for (const k of cols) {
        const value =
          k === 2
            ? effortNumber(set)
            : k === 1 && time
              ? duration(set[k])
              : format(set[k]);
        const cell = action(
          row,
          value,
          () => edit(item, set, j, k, () => draw()),
          old && (old[k] !== set[k] || (k === 2 && old[3] !== set[3]))
            ? "modified"
            : "",
        );
        if (k === 2) cell.classList.add("effort-value");
        cell.ariaLabel = titles[k] + " " + value + " · Подход " + (j + 1);
      }
      const del = action(
        row,
        "",
        () => {
          if (item.sets.length === 1) return removeItem(item);
          ask(
            "Убрать подход №" + (j + 1) + "?",
            item.name + " · " + describe(item, set),
            "Убрать подход",
            () => {
              item.sets.splice(j, 1);
              draw();
            },
          );
        },
        "delete-set",
      );
      decorateDelete(del);
      del.ariaLabel = "Удалить подход " + (j + 1);
      box.append(row);
    });
    action(box, "＋ Добавить подход", () => {
      item.sets.push(freshSet(item.sets.at(-1) || [0, time ? 30 : 10]));
      draw(item);
    });
    return box;
  }
  function draw(focus) {
    const top = body.scrollTop;
    body.replaceChildren();
    submit.disabled =
      !dirty() ||
      (!draft.items.length && !draft.cardio?.length) ||
      draft.items.some((x) => !x.sets.length);
    editor.querySelector("#editor-status").textContent = dirty()
      ? "Есть несохранённые изменения"
      : "Копия завершённой тренировки";
    const meta = action(body, "", updateMeta, "hero edit-meta");
    meta.innerHTML =
      '<span class="between"><b></b><span>Изменить ›</span></span><span class="between"></span>';
    meta.querySelector("b").textContent = day(draft.start);
    for (const [text, value] of [
      ["Начало", clock(draft.start)],
      ["Длительность", minutes(draft) + " мин"],
      ["Упражнений", draft.items.length],
    ]) {
      const cell = textNode("span", "");
      cell.append(textNode("small", text), textNode("b", value));
      meta.lastElementChild.append(cell);
    }
    if (draft.items.length)
      body.append(textNode("p", "Нажмите на число, чтобы исправить подход."));
    let target;
    for (const item of draft.items) {
      const box = renderItem(item);
      if (item === focus) target = box;
    }
    cardio.render(body, draft, () => {
      const limit = draft.end - cardio.total(draft) * 1000;
      draft.start = draft.items.length ? Math.min(limit, draft.start) : limit;
      draw();
    });
    action(
      body,
      "Удалить тренировку",
      () =>
        ask(
          "Удалить тренировку?",
          date(original.start) +
            ". Будут удалены всё занятие и текущие правки. Отменить удаление нельзя.",
          "Удалить тренировку",
          () => commit(true),
        ),
      "plus danger",
    );
    body.scrollTop = top;
    target?.querySelector(".plus").scrollIntoView({ block: "nearest" });
  }
  // Only new or changed zero weights need an explicit choice.
  const confirmedZero = new WeakSet();
  function review() {
    for (const item of draft.items) {
      if (!weighted(item.mode) || weightMode(item.mode) === "Собственный вес")
        continue;
      const j = item.sets.findIndex(
        (set) =>
          set[0] === 0 &&
          oldSets.get(set)?.[0] !== 0 &&
          !confirmedZero.has(set),
      );
      if (j < 0) continue;
      const set = item.sets[j],
        assist = weightMode(item.mode) === "Противовес";
      openSheet(weightPrompt(item));
      content.append(textNode("p", item.name + " · Подход " + (j + 1)));
      action(
        content,
        assist ? "Ввести помощь, кг" : "Ввести вес, кг",
        () => {
          sheet.close();
          edit(item, set, j, 0, () => draw(item));
        },
        "primary",
      );
      action(
        content,
        assist ? "Без помощи" : "Без веса",
        () => {
          confirmedZero.add(set);
          review();
        },
        "plus",
      );
      return;
    }
    openSheet("Сохранить изменения?");
    const counts = {
      "Добавлено упражнений": 0,
      "Убрано упражнений": 0,
      "Добавлено подходов": 0,
      "Исправлено подходов": 0,
      "Убрано подходов": 0,
    };
    const details = document.createElement("div");
    details.className = "edit-breakdown";
    function note(title, lines) {
      if (!lines.length) return;
      details.append(textNode("h3", title));
      for (const line of lines) details.append(textNode("p", line));
    }
    const times = [];
    for (const [label, a, b] of [
      ["Дата", day(original.start), day(draft.start)],
      ["Начало", clock(original.start), clock(draft.start)],
      ["Длительность", minutes(original) + " мин", minutes(draft) + " мин"],
    ]) {
      if (a !== b) times.push(label + " · " + a + " → " + b);
    }
    note("Дата и время", times);
    if (JSON.stringify(original.cardio) !== JSON.stringify(draft.cardio))
      note("Кардио", [
        cardio.describe(original) + " → " + cardio.describe(draft),
      ]);
    const common = (a, b) =>
      a.items.filter((x) => find(b, x.id)).map((x) => x.id);
    if (
      JSON.stringify(common(original, draft)) !==
      JSON.stringify(common(draft, original))
    )
      note(
        "Новый порядок",
        draft.items.map((item, i) => i + 1 + ". " + item.name),
      );
    const kept = new Set();
    for (const item of draft.items) {
      const before = find(original, item.id),
        lines = [];
      if (!before) counts["Добавлено упражнений"]++;
      item.sets.forEach((set, j) => {
        const prior = oldSets.get(set);
        const current = "№" + (j + 1) + " · " + describe(item, set);
        if (!prior) {
          counts["Добавлено подходов"]++;
          lines.push("＋ " + current);
          return;
        }
        kept.add(prior);
        if (set.some((v, i) => v !== prior[i])) {
          counts["Исправлено подходов"]++;
          const oldNumber = before.sets.indexOf(prior) + 1;
          lines.push(
            "№" + oldNumber + " · " + describe(item, prior) + " → " + current,
          );
        }
      });
      if (before)
        before.sets.forEach((set, j) => {
          if (!kept.has(set)) {
            counts["Убрано подходов"]++;
            lines.push("Убран №" + (j + 1) + " · " + describe(item, set));
          }
        });
      note((before ? "" : "Добавлено · ") + item.name, lines);
    }
    for (const item of original.items) {
      if (find(draft, item.id)) continue;
      counts["Убрано упражнений"]++;
      counts["Убрано подходов"] += item.sets.length;
      note(
        "Убрано · " + item.name,
        item.sets.map((set, j) => "№" + (j + 1) + " · " + describe(item, set)),
      );
    }
    content.append(
      textNode("p", date(draft.start) + " · " + minutes(draft) + " мин"),
    );
    for (const [label, n] of Object.entries(counts))
      if (n) {
        const row = textNode("div", label);
        row.className = "between edit-count";
        row.append(textNode("b", n));
        content.append(row);
      }
    content.append(details);
    action(content, "Сохранить изменения", () => commit(), "primary");
    action(content, "Вернуться к редактированию", () => sheet.close());
  }
  draw();
  editor.showModal();
}
