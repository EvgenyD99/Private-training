// Three fields identify legacy sets. Only explicit choices carry a scale.
const effortNames = [
  "Очень легко",
  "Легко",
  "С усилием",
  "Тяжело",
  "На пределе",
];
const effortModes = {
  simple: "Простой",
  detailed: "Подробный",
  off: "Отключено",
};
const effortScale = (set) => (set.length === 3 ? 10 : set[3]);
const effortNumber = (set) =>
  set[2] == null ? "—" : set[2] + "/" + effortScale(set);
const effortText = (set) =>
  set[2] == null
    ? "Без оценки"
    : effortScale(set) === 5
      ? effortNames[set[2] - 1] + " · " + effortNumber(set)
      : "Трудность " + effortNumber(set);
const freshSet = ([kg, amount]) => [kg, amount, null, null];
function upgradeDiary(state) {
  if (state.version === 1) {
    state.version = 2;
    state.effortMode = "detailed";
    // Old drafts always had a suggestion, even if never touched.
    for (const item of state.active?.items || [])
      item.draft = freshSet(item.draft);
  }
  state.version = 4;
  state.plans ??= [];
  return state;
}
function validEffort(set, version) {
  if (set.length === 3)
    return Number.isInteger(set[2]) && set[2] >= 1 && set[2] <= 10;
  if (![2, 3, 4].includes(version) || set.length !== 4) return false;
  const [, , value, scale] = set;
  return (
    (value === null && scale === null) ||
    ([5, 10].includes(scale) &&
      Number.isInteger(value) &&
      value >= 1 &&
      value <= scale)
  );
}
function effortSettings() {
  openSheet("Настройки тренировок");
  content.append(textNode("h3", "Оценка трудности"));
  const descriptions = [
    "одно касание",
    "Шкала от 1 до 10",
    "Скрыть при записи",
  ];
  Object.keys(effortModes).forEach((mode, i) => {
    const current = mode === data.effortMode;
    const b = action(
      content,
      (current ? "✓ " : "") + effortModes[mode] + " · " + descriptions[i],
      () => {
        if (!current) {
          const items = data.active?.items || [];
          if (
            items.some((x) => x.draft[2] != null) &&
            !confirm(
              "Снять оценки в незаписанных подходах? Вес, повторы и время сохранятся.",
            )
          )
            return;
          for (const item of items) item.draft = freshSet(item.draft);
          data.effortMode = mode;
          save();
        }
        sheet.close();
      },
      current ? "primary" : "plus",
    );
    b.setAttribute("aria-pressed", current);
  });
  content.append(
    textNode(
      "p",
      "Записанные оценки остаются в истории. Любой подход можно записать без оценки.",
    ),
  );
}
function faceIcon(i) {
  const bg = ["#b6f1dc", "#daf2aa", "#ffe598", "#ffc098", "#ffa7ad"][i];
  const ink = ["#11614c", "#426413", "#77500c", "#933910", "#91263b"][i];
  const eyes = [
    "M7 13q3 3 6 0m6 0q3 3 6 0",
    "M10 12v2m12-2v2",
    "M10 12v2m12-2v2",
    "M7 10l6 4-6 2m18-6-6 4 6 2",
    "M7 9l5 3m8 0 5-3M8 16q2-3 5 0m6 0q2-3 5 0",
  ][i];
  const mouth = [
    "M10 19q6 8 12 0",
    "M11 20q5 4 10 0",
    "M12 21h8",
    "M11 23q5-6 10 0",
    "M13 24c0-6 6-6 6 0Z",
  ][i];
  return (
    '<svg aria-hidden="true" viewBox="-3 -3 38 38"><circle cx="16" cy="16" r="19" fill="' +
    bg +
    '"/><path fill="none" stroke="' +
    ink +
    '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="' +
    eyes +
    " " +
    mouth +
    '"/></svg>'
  );
}
function effortOptions(parent, scale, selected, pick) {
  const grid = textNode("div", "");
  grid.className = scale === 5 ? "effort-faces" : "effort-numbers";
  parent.append(grid);
  const hints = [
    "Почти без усилий",
    "Почти без усилий",
    "Очень легко",
    "Очень легко",
    "Легко",
    "Умеренно",
    "Ощутимо тяжело",
    "Тяжело",
    "Очень тяжело",
    "На пределе",
  ];
  for (let i = 0; i < scale; i++) {
    const button = action(grid, "", () => pick(i + 1), "effort-choice");
    if (scale === 5) button.innerHTML = faceIcon(i);
    button.append(
      textNode("span", scale === 5 ? effortNames[i] : i + 1 + " · " + hints[i]),
    );
    button.setAttribute("aria-pressed", selected === i + 1);
  }
}
function editEffort(item, set, index, apply) {
  openSheet("Трудность · подход " + (index + 1));
  content.append(textNode("p", item.name + " · " + effortText(set)));
  let scale = effortScale(set) || (data.effortMode === "simple" ? 5 : 10);
  const holder = textNode("div", "");
  content.append(holder);
  function show() {
    holder.replaceChildren();
    function pick(value) {
      set.splice(2, 2, value, value ? scale : null);
      sheet.close();
      apply();
    }
    effortOptions(
      holder,
      scale,
      effortScale(set) === scale ? set[2] : null,
      pick,
    );
    action(holder, "Без оценки", () => pick(null));
    if (set !== item.draft)
      action(
        holder,
        scale === 5 ? "Шкала 1–10" : "Простой",
        () => {
          scale = scale === 5 ? 10 : 5;
          show();
        },
        "link",
      );
  }
  show();
}
function lastEffort(item) {
  const rated = (s) => s[2] != null;
  return (
    item.sets.findLast(rated) || previousPerformance(item)?.sets.findLast(rated)
  );
}
function effortDraft(parent, item) {
  const mode = data.effortMode;
  if (mode === "off") return;
  const set = item.draft,
    simple = mode === "simple";
  const last = lastEffort(item);
  const block = textNode("div", "");
  block.className = "effort-block";
  parent.append(block);
  const title = textNode("div", "");
  title.className = "between";
  block.append(title);
  action(
    title,
    "Трудность ⓘ",
    () => {
      openSheet("Как дался подход?");
      content.append(
        textNode(
          "p",
          timed(item.mode)
            ? "Сколько ещё времени удалось бы продолжать с той же техникой?"
            : "Сколько сил осталось на повторы с той же техникой?",
        ),
        textNode(
          "p",
          "Оценивайте только этот подход. Последняя оценка служит подсказкой. Чтобы пропустить, просто запишите подход без выбора.",
        ),
      );
      action(content, "Настройки тренировок", effortSettings);
    },
    "link",
  );
  function pick(v) {
    set[2] = set[2] === v ? null : v;
    set[3] = set[2] == null ? null : simple ? 5 : 10;
    save();
  }
  if (simple) {
    title.append(
      textNode("small", set[2] ? "✓ " + effortNames[set[2] - 1] : "Без оценки"),
    );
    effortOptions(block, 5, set[2], pick);
  } else {
    action(
      title,
      effortNumber(set),
      () => editEffort(item, set, item.sets.length, save),
      "effort-digit",
    );
  }
  if (!simple && !set[2] && last && effortScale(last) === 10)
    action(
      block,
      "Повторить · " + effortNumber(last),
      () => pick(last[2]),
      "link",
    );
  else
    block.append(
      textNode(
        "small",
        set[2]
          ? simple
            ? "Ещё одно нажатие снимет выбор"
            : "Оценка выбрана"
          : last
            ? "Последняя оценка · " +
              (effortScale(last) === 5
                ? effortNames[last[2] - 1]
                : effortNumber(last))
            : "Можно записать без оценки",
      ),
    );
}

const labels = ["Вес, кг", "Повторы", "Трудность"];
const panel = document.querySelector("dialog");
const field = document.querySelector("#value");
const list = document.querySelector(".scroller");
const format = (n) => String(n).replace(".", ",");
// Keep each panel open across re-renders without changing the saved workout.
const comparisons = new WeakMap();
function comparison(item) {
  const past = previousPerformance(item);
  if (!past)
    return textNode(
      "small",
      "После первой тренировки здесь появится сравнение.",
    );

  const when = new Date(past.start);
  const today = new Date();
  const dateLabel = when.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: when.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
  const previousLabel =
    when.toDateString() === today.toDateString()
      ? when.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
      : dateLabel;
  const panel = document.createElement("details");
  panel.className = "comparison";
  panel.open = comparisons.get(item)?.open ?? false;
  comparisons.set(item, panel);

  const summary = document.createElement("summary");
  const mode = weightMode(item.mode) === "Противовес" ? " · Противовес" : "";
  summary.append(
    textNode("small", "В прошлый раз · " + previousLabel + mode),
    textNode(
      "b",
      past.sets.map((set) => describeSet(item.mode, set, true)).join(" · "),
    ),
  );
  const table = document.createElement("table");
  table.setAttribute("aria-label", "Сравнение подходов · " + item.name);
  const head = table.createTHead().insertRow();
  head.append(
    textNode("th", "№"),
    textNode("th", previousLabel),
    textNode("th", "Сегодня"),
  );
  const body = table.createTBody();
  for (let i = 0; i < Math.max(past.sets.length, item.sets.length); i++) {
    const row = body.insertRow();
    row.append(textNode("th", i + 1));
    for (const set of [past.sets[i], item.sets[i]]) {
      const cell = row.insertCell();
      if (set) {
        cell.append(
          describeSet(item.mode, set),
          textNode("small", effortText(set)),
        );
      } else cell.textContent = "—";
    }
  }
  panel.append(summary, table);
  const current = textNode("div", "Сегодня");
  current.className = "current-sets between";
  current.append(textNode("small", "Записано подходов · " + item.sets.length));
  const block = document.createDocumentFragment();
  block.append(panel, current);
  return block;
}
function workout() {
  const items = data.active.items;
  list.replaceChildren();
  updateTime();
  if (data.active.plan?.note) list.append(textNode("p", data.active.plan.note));
  if (!items.length && !data.active.cardio?.length) emptyWorkout();
  for (const item of items) {
    const card = document.createElement("section");
    card.className = "card";
    card.innerHTML =
      '<h3></h3><div class="row labels"><span>№</span><span>Вес, кг</span><span>Повторы</span><span>Трудность</span><span></span></div>';
    const heading = card.querySelector("h3");
    heading.className = "between";
    heading.textContent = item.name;
    action(heading, "•••", () => options(item), "more").ariaLabel =
      "Настройки упражнения";
    plans.hint(item, heading);
    if (item.note) heading.after(textNode("small", item.note));
    const labelsRow = card.querySelector(".labels");
    if (weightMode(item.mode) === "Противовес")
      labelsRow.children[1].textContent = "Помощь, кг";
    const time = timed(item.mode);
    if (!time) card.classList.add("compact-sets");
    if (time) labelsRow.children[2].textContent = "Время";
    if (!weighted(item.mode)) {
      card.classList.add("no-weight");
      labelsRow.children[1].remove();
    }
    labelsRow.hidden = time && !item.sets.length;
    labelsRow.before(comparison(item));
    list.append(card);
    const compact = data.effortMode === "detailed";
    const separate = !time && !compact;
    if (separate) labelsRow.hidden = !item.sets.length;
    const rows = time ? item.sets : [...item.sets, item.draft];
    rows.forEach((set, index) => {
      const done = index < item.sets.length;
      const row = document.createElement("div");
      row.className = done ? "row done" : "row";
      const number = textNode("small", index + 1);
      if (done) {
        const mark = textNode("span", "✓");
        mark.className = "recorded-mark";
        mark.ariaLabel = "Записан";
        number.prepend(mark);
      } else {
        const caption = textNode(
          "div",
          needsWeight(item)
            ? "Новый подход · " + weightPrompt(item)
            : "Новый подход",
        );
        caption.className = "new-set";
        card.append(caption);
      }
      row.append(number);
      set.slice(0, done || compact ? 3 : 2).forEach((number, k) => {
        const cell = document.createElement("button");
        if (!weighted(item.mode) && k === 0) return;
        const seconds = time && k === 1;
        if (k === 2) cell.className = "effort-value";
        cell.textContent =
          !done && k === 0 && needsWeight(item)
            ? "—"
            : k === 2
              ? done
                ? effortNumber(set)
                : (number ?? "—")
              : seconds
                ? duration(number)
                : format(number);
        cell.setAttribute(
          "aria-label",
          (seconds ? "Время" : labels[k]) + " " + cell.textContent,
        );
        cell.onclick = () => edit(item, set, index, k);
        row.append(cell);
      });
      if (done) {
        addDeleteButton(row, data.active, item, index);
      } else if (separate) {
        row.classList.add("effort-input");
        const headings = textNode("div", "");
        headings.className = "row labels effort-input";
        headings.append(
          ...Array.from(labelsRow.children)
            .slice(0, -2)
            .map((el) => el.cloneNode(true)),
        );
        card.append(headings, row);
        effortDraft(card, item);
        action(
          card,
          "Записать подход",
          () => recordSet(item),
          "primary record-effort",
        );
        return;
      } else {
        const tick = action(row, "Записать", () => recordSet(item), "tick");
        tick.ariaLabel = "Записать подход";
      }
      card.append(row);
      if (!done && compact && !set[2]) {
        const last = lastEffort(item);
        if (last && effortScale(last) === 10)
          action(
            card,
            "Повторить трудность · " + effortNumber(last),
            () => {
              set.splice(2, 2, last[2], 10);
              save();
            },
            "link",
          );
        else
          card.append(
            textNode(
              "small",
              last
                ? "Последняя оценка · " + effortText(last)
                : "Трудность можно пропустить",
            ),
          );
      }
    });
    if (time) timedDraft(card, item);
    if (changedDraft(item)) {
      const message = textNode("small", "Изменения ещё не записаны");
      message.className = "draft-warning";
      card.append(message);
    }
  }
  cardio.render(list, data.active, () => save());
}
function edit(item, set, index, k, apply = save) {
  if (k === 2) return editEffort(item, set, index, apply);
  if (k === 1 && timed(item.mode)) return editDuration(item, set, index, apply);
  const min = k === 0 ? 0 : 1;

  const valid = () =>
    (k === 0 ? /^\d+([.,]\d+)?$/ : /^\d+$/).test(field.value) &&
    Number.isFinite(read()) &&
    read() >= min;
  const read = () => Number(field.value.replace(",", "."));
  field.inputMode = k === 0 ? "decimal" : "numeric";
  field.value = format(set[k]);
  field.setCustomValidity("");
  field.oninput = () => field.setCustomValidity("");
  field.onfocus = () => field.select();
  panel.querySelector("#caption").textContent = labels[k];
  panel.querySelector("#context").textContent =
    item.name + " · Подход " + (index + 1);
  const previous = item.draft && previousPerformance(item)?.sets[index];
  if (previous)
    panel.querySelector("#context").textContent +=
      " · В прошлый раз " + format(previous[k]) + [" кг", ""][k];
  const jumps = panel.querySelector("#jumps");
  jumps.replaceChildren();
  const steps = k === 0 ? [-5, -2.5, 2.5, 5] : k === 1 ? [-5, -2, 2, 5] : [];
  for (const step of steps) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.step = step;
    button.textContent = (step > 0 ? "+" : "−") + format(Math.abs(step));
    jumps.append(button);
  }
  panel.querySelectorAll("[data-step]").forEach((button) => {
    button.onclick = () => {
      const base = valid() ? read() : set[k];
      field.value = format(
        Math.max(min, Number((base + Number(button.dataset.step)).toFixed(6))),
      );
      field.setCustomValidity("");
    };
  });
  panel.querySelector("form").onsubmit = (event) => {
    event.preventDefault();
    if (!valid()) {
      field.setCustomValidity(
        ["Введите вес от 0 кг", "Введите целое число от 1"][k],
      );
      field.reportValidity();
      return;
    }
    if (
      item.draft &&
      !plans.goal(item)?.sets[item.sets.length] &&
      index === item.sets.length - 1 &&
      item.draft[k] === set[k]
    )
      item.draft[k] = read();
    set[k] = read();
    panel.close();
    apply();
  };
  panel.showModal();
}
panel.querySelector("#close").onclick = () => panel.close();

const key = "forma.v1";
const initial = [
  ["Подтягивания в гравитроне", "Спина", "Противовес"],
  ["Приседания с гирей", "Ноги", "Вес снаряда"],
  ["Жим от груди в тренажёре", "Грудь"],
  ["Выпады с гирями", "Ноги"],
  ["Горизонтальная тяга", "Спина"],
  ["Подъём блина перед собой", "Плечи"],
  ["Разгибание ног в тренажёре", "Ноги"],
  ["Сгибание рук с гантелями", "Бицепс", "Одна гантель"],
];
const modes = [
  "Рабочий вес",
  "Вес снаряда",
  "Одна гантель",
  "Блины без грифа",
  "Противовес",
  "Собственный вес",
  "Дополнительный вес",
];
// Existing weight modes keep their original names and repetition-based sets.
const types = ["Вес и повторения", "Повторения", "Время", "Вес и время"];
const timedPrefix = types[3] + " · ";
const timed = (mode) => mode === types[2] || mode.startsWith(timedPrefix);
const weighted = (mode) => mode !== types[1] && mode !== types[2];
const weightMode = (mode) =>
  mode.startsWith(timedPrefix) ? mode.slice(timedPrefix.length) : mode;
const typeOfMode = (mode) =>
  types[timed(mode) ? (weighted(mode) ? 3 : 2) : weighted(mode) ? 0 : 1];
const validMode = (mode) =>
  typeof mode === "string" &&
  (!weighted(mode) || modes.includes(weightMode(mode)));
function duration(seconds) {
  const n = Math.round(seconds);
  return (
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0")
  );
}
function describeSet(mode, [kg, value], compact = false) {
  const prefix = weighted(mode) ? format(kg) + (compact ? "×" : " кг × ") : "";
  return (
    prefix +
    (timed(mode) ? duration(value) : value + (!weighted(mode) ? " повт." : ""))
  );
}
function initialDraft(exercise) {
  return freshSet(
    previousPerformance(exercise)?.sets.at(-1) || [
      0,
      timed(exercise.mode) ? 30 : 10,
    ],
  );
}
const maxDuration = 999 * 60 + 59;
function editDuration(item, set, index, apply) {
  openSheet("Время подхода");
  const form = document.createElement("form");
  form.className = "time-form";
  form.innerHTML = `
 <div class="between"><label>Минуты<input name="minutes" inputmode="numeric" maxlength="3"></label>
 <b>:</b><label>Секунды<input name="seconds" inputmode="numeric" maxlength="2"></label></div>
 <div class="quick-times"></div><p role="alert"></p><button class="primary">Применить</button>`;
  const [m, s] = form.querySelectorAll("input");
  const fill = (n) => {
    m.value = Math.floor(n / 60);
    s.value = String(n % 60).padStart(2, "0");
    form.querySelector("p").textContent = "";
  };
  fill(set[1]);
  for (const input of [m, s]) input.onfocus = () => input.select();
  for (const n of [30, 45, 60, 90, 120])
    action(
      form.querySelector(".quick-times"),
      duration(n),
      () => fill(n),
      "",
    ).type = "button";
  form.onsubmit = (e) => {
    e.preventDefault();
    const n = Number(m.value) * 60 + Number(s.value);
    if (
      !/^\d{0,3}$/.test(m.value) ||
      !/^\d{0,2}$/.test(s.value) ||
      Number(s.value) > 59 ||
      !n
    ) {
      form.querySelector("p").textContent =
        "Укажите время больше нуля. Секунды от 0 до 59.";
      return;
    }
    if (
      item.draft &&
      !plans.goal(item)?.sets[item.sets.length] &&
      index === item.sets.length - 1 &&
      item.draft[1] === set[1]
    )
      item.draft[1] = n;
    set[1] = n;
    sheet.close();
    apply();
  };
  content.append(textNode("p", item.name + " · Подход " + (index + 1)), form);
}
function timedDraft(card, item) {
  const set = item.draft,
    index = item.sets.length;
  const block = document.createElement("div");
  block.className = "timed-draft";
  block.append(textNode("h3", "Подход " + (index + 1)));
  if (needsWeight(item)) block.append(textNode("small", weightPrompt(item)));
  for (const k of weighted(item.mode) ? [0, 1] : [1]) {
    const title = [
      weightMode(item.mode) === "Противовес" ? "Помощь, кг" : "Вес, кг",
      "Время",
    ][k];
    const head = textNode("div", title);
    head.className = "between";
    head.append(textNode("small", ["", "мин : сек"][k]));
    const group = document.createElement("div");
    group.className = "stepper" + (k === 1 ? " seconds" : "");
    function step(direction) {
      const delta = [2.5, 5][k] * direction;
      set[k] = Math.max(
        k ? 1 : 0,
        Math.min(
          [Infinity, maxDuration][k],
          Number((set[k] + delta).toFixed(6)),
        ),
      );
      save();
    }
    const suffix = k === 1 ? "5" : "";
    action(group, "−" + suffix, () => step(-1), "").ariaLabel =
      "Уменьшить · " + title;
    const value =
      k === 1 ? duration(set[k]) : needsWeight(item) ? "—" : format(set[k]);
    action(group, value, () => edit(item, set, index, k), "digit").ariaLabel =
      title + " " + value;
    action(group, "+" + suffix, () => step(1), "").ariaLabel =
      "Увеличить · " + title;
    block.append(head, group);
  }
  effortDraft(block, item);
  action(block, "Записать подход", () => recordSet(item), "primary");
  block.append(textNode("small", "Нажмите на время для точного ввода"));
  card.append(block);
}
// Zero can be intentional. Ask only when it is not the last recorded weight.
function weightPrompt(item) {
  return weightMode(item.mode) === "Противовес"
    ? "Укажите помощь"
    : "Укажите вес";
}
function needsWeight(item) {
  if (
    !weighted(item.mode) ||
    weightMode(item.mode) === "Собственный вес" ||
    item.draft[0] !== 0
  )
    return false;
  const previous = item.sets.at(-1) || previousPerformance(item)?.sets.at(-1);
  return previous?.[0] !== 0;
}
function recordSet(item) {
  if (needsWeight(item)) {
    const assist = weightMode(item.mode) === "Противовес";
    openSheet(weightPrompt(item));
    content.append(
      textNode("p", item.name + " · Подход " + (item.sets.length + 1)),
    );
    action(
      content,
      assist ? "Ввести помощь, кг" : "Ввести вес, кг",
      () => {
        sheet.close();
        edit(item, item.draft, item.sets.length, 0);
      },
      "primary",
    );
    action(
      content,
      assist ? "Без помощи" : "Без веса",
      () => {
        sheet.close();
        commitSet(item);
      },
      "plus",
    );
    content.append(
      textNode(
        "small",
        "Выбор «" +
          (assist ? "Без помощи" : "Без веса") +
          "» сразу запишет подход с 0 кг.",
      ),
    );
    return;
  }
  commitSet(item);
}
function commitSet(item) {
  item.sets.push(item.draft);
  item.draft = freshSet(plans.goal(item)?.sets[item.sets.length] || item.draft);
  if (!save()) return;
  const notice = document.createElement("div");
  notice.className = "set-notice between";
  notice.setAttribute("role", "status");
  notice.append(textNode("span", "Подход " + item.sets.length + " записан"));
  action(
    notice,
    "Отменить",
    () => {
      if (!notice.isConnected) return;
      item.draft = item.sets.pop();
      if (
        effortScale(item.draft) !==
        (data.effortMode === "simple"
          ? 5
          : data.effortMode === "detailed"
            ? 10
            : null)
      )
        item.draft = freshSet(item.draft);
      save();
    },
    "link",
  );
  document.querySelector(".title").append(notice);
  setTimeout(() => notice.remove(), 4500);
}

const sheet = document.querySelector("#sheet");
const content = document.querySelector("#content");
const end = document.querySelector(".end");
const nav = document.querySelector("nav");
const meta = document.querySelector(".meta");
const pages = ["Главная", "Упражнения", "Статистика", "Данные", "Профиль"];
let page = 0;
let snapshot;
let data;

function validBackup(state) {
  const validExercise = (e) =>
    typeof e.id === "string" &&
    e.id &&
    typeof e.name === "string" &&
    e.name.trim() &&
    typeof e.group === "string" &&
    (e.groups === undefined ||
      (Array.isArray(e.groups) &&
        e.groups.every((name) => typeof name === "string" && name.trim()) &&
        e.groups.join(", ") === e.group)) &&
    typeof e.note === "string" &&
    validMode(e.mode);
  const validSet = (s, mode) =>
    Array.isArray(s) &&
    validEffort(s, state.version) &&
    Number.isFinite(s[0]) &&
    s[0] >= 0 &&
    (weighted(mode) || s[0] === 0) &&
    (!timed(mode) || s[1] <= maxDuration) &&
    Number.isInteger(s[1]) &&
    s[1] > 0;
  const validWorkout = (w) =>
    (w.plan === undefined || (state.version === 4 && plans.valid(w.plan))) &&
    Number.isSafeInteger(w.start) &&
    Number.isFinite(new Date(w.start).getTime()) &&
    (w.cardio === undefined ||
      (state.version >= 3 &&
        Array.isArray(w.cardio) &&
        w.cardio.every(cardio.valid))) &&
    Array.isArray(w.items) &&
    new Set(w.items.map((e) => e.id)).size === w.items.length &&
    w.items.every(
      (e) =>
        validExercise(e) &&
        Array.isArray(e.sets) &&
        e.sets.every((set) => validSet(set, e.mode)),
    );
  return (
    (state.version === 1 ||
      ([2, 3, 4].includes(state.version) &&
        typeof state.effortMode === "string" &&
        Object.hasOwn(effortModes, state.effortMode))) &&
    (state.version === 4
      ? plans.validList(state.plans)
      : state.plans === undefined) &&
    (state.profile === undefined || profile.valid(state.profile)) &&
    Array.isArray(state.library) &&
    state.library.every(validExercise) &&
    new Set(state.library.map((e) => e.id)).size === state.library.length &&
    (state.active === null ||
      (validWorkout(state.active) &&
        state.active.items.every(
          (e) =>
            validSet(e.draft, e.mode) &&
            (state.version === 1 ||
              (e.draft.length === 4 &&
                (e.draft[2] == null ||
                  e.draft[3] ===
                    (state.effortMode === "simple"
                      ? 5
                      : state.effortMode === "detailed"
                        ? 10
                        : null)))) &&
            state.library.some((x) => x.id === e.id),
        ))) &&
    Array.isArray(state.history) &&
    state.history.every(
      (w) =>
        validWorkout(w) &&
        Number.isSafeInteger(w.end) &&
        w.end - w.start >= cardio.total(w) * 1000 &&
        Number.isFinite(new Date(w.end).getTime()),
    )
  );
}
function save(candidate = data, reason = "edit") {
  const top = list.scrollTop;
  try {
    if (localStorage.getItem(key) !== snapshot)
      throw Error("Данные изменились в другой вкладке.");
    const next = JSON.stringify(candidate);
    localStorage.setItem(key, next);
    snapshot = next;
    data = candidate;
  } catch (error) {
    alert(
      "Изменение не сохранено. " +
        error.message +
        " Проверьте доступ к памяти телефона.",
    );
    if (candidate === data) location.reload();
    return;
  }
  backups.track(reason);
  render();
  list.scrollTop = top;
  return true;
}
function textNode(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function action(parent, label, handler, style = "plus") {
  const button = textNode("button", label);
  button.className = style;
  button.onclick = handler;
  parent.append(button);
  return button;
}
function card(parent = list) {
  const box = document.createElement("section");
  box.className = "card";
  parent.append(box);
  return box;
}
function openSheet(title) {
  document.querySelector("#heading").textContent = title;
  content.replaceChildren();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
document.querySelector("#dismiss").onclick = () => sheet.close();
const date = (time) =>
  new Date(time).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const count = (w) => w.items.reduce((sum, item) => sum + item.sets.length, 0);
const minutes = (w) =>
  Math.max(0, Math.floor(((w.end || Date.now()) - w.start) / 60000));
function updateTime() {
  const w = data.active;
  meta.textContent =
    new Date(w.start).toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    }) +
    " · " +
    minutes(w) +
    " мин · Выполнено упражнений: " +
    recordedExercises(w).length +
    (w.cardio?.length ? " · Кардио: " + w.cardio.length : "");
}
function navigate(index) {
  historyPanels = new WeakMap();
  page = index;
  render();
  list.scrollTop = 0;
}
function start(exercises = []) {
  data.active = { start: Date.now(), items: [] };
  for (const exercise of exercises) addExercise(exercise);
  page = 0;
  save();
  list.scrollTop = 0;
}
function previousPerformance(exercise) {
  for (const w of data.history) {
    const item = w.items.find(
      (e) => e.id === exercise.id && e.mode === exercise.mode,
    );
    if (item?.sets.length) return { start: w.start, sets: item.sets };
  }
}
function addExercise(exercise) {
  data.active.items.push({
    ...exercise,
    sets: [],
    draft: initialDraft(exercise),
  });
}
function emptyWorkout() {
  const box = card();
  box.append(
    textNode("h3", "С чего начнём?"),
    textNode(
      "p",
      "Выберите упражнение из библиотеки или введите новое название.",
    ),
  );
  action(box, "Выбрать упражнение", () => library(true), "primary");
}
function revealExercise() {
  const last = [...list.querySelectorAll("main > .card")]
    .filter((card) =>
      card.querySelector(".record-effort,.tick,.timed-draft,.new-set"),
    )
    .at(-1);
  if (last)
    list.scrollTop +=
      last.getBoundingClientRect().top - list.getBoundingClientRect().top;
  else list.scrollTop = list.scrollHeight;
}
const vzPaths = {
  book: "M5 4h14v16H5zM8 9h8M8 13h8M8 17h4",
  gym: "M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12",
  run: "M2 12h5l4-9 4 18 3-9h4",
  next: "M5 12h14m-6-6 6 6-6 6",
  repeat: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  color:
    "M12 3a9 9 0 0 0 0 18c5 0-1-6 4-6h2c6 0 3-12-6-12M7 12h.2M9 8h.2M14 7h.2M17 10h.2",
  check: "M4 13l5 5L20 6",
  go: "M9 5l7 7-7 7",
};
function vi(key) {
  return (
    '<svg class="vi" aria-hidden="true" viewBox="0 0 24 24"><path d="' +
    vzPaths[key] +
    '"/></svg>'
  );
}
function vzCard(w) {
  let strength = w.items.length > 0,
    name = [
      ...(strength ? ["Силовая"] : []),
      ...(w.cardio || []).map((c) => c.type),
    ].join(" + ");
  return (
    '<span class="vzbadge">' +
    vi(strength ? "gym" : "run") +
    '</span><span class="vztxt"><b>' +
    name +
    "</b><small>" +
    new Date(w.start).toLocaleDateString("ru", {
      day: "numeric",
      month: "long",
    }) +
    " · " +
    minutes(w) +
    " мин" +
    (strength
      ? " · " + w.items.length + " упр."
      : " · " +
        (w.cardio || [])
          .reduce((sum, c) => sum + c.km, 0)
          .toLocaleString("ru") +
        " км") +
    "</small></span>"
  );
}
function vzOpen(w) {
  navigate(2);
  let panels = [...list.querySelectorAll("details")];
  panels.forEach((el) => (el.open = false));
  let details = historyPanels.get(w);
  if (details) {
    details.open = true;
    list.scrollTop =
      details.parentElement.getBoundingClientRect().top -
      list.getBoundingClientRect().top +
      list.scrollTop -
      48;
  }
}
function home() {
  if (data.active) return workout();
  const now = new Date(),
    today = (now.getDay() + 6) % 7;
  let days = Array.from(
    { length: 7 },
    (_, i) =>
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - today + i,
        12,
      ),
  );
  const span =
    days[0].toLocaleDateString("ru", { day: "numeric", month: "short" }) +
    " – " +
    days[6].toLocaleDateString("ru", { day: "numeric", month: "short" });
  document.body.dataset.weekDay = now.toDateString();
  let byDay = days.map((d, i) =>
    i > today
      ? []
      : data.history.filter(
          (w) => new Date(w.start).toDateString() === d.toDateString(),
        ),
  );
  let recent = byDay.flat(),
    n = recent.length,
    m = recent.reduce((a, w) => a + minutes(w), 0);
  let hero = card();
  hero.className = "vzh";
  hero.innerHTML =
    '<svg class="tracks" viewBox="0 0 340 190" preserveAspectRatio="none">' +
    Array.from(
      { length: 18 },
      (_, j) =>
        '<path d="M' +
        (118 + j * 7) +
        " -15 Q" +
        (208 + j * 5) +
        " " +
        (122 - j * 4) +
        " 370 " +
        (24 + j * 6) +
        '"/>',
    ).join("") +
    '</svg><div class="vzrow"><b>На этой неделе</b><button aria-label="Открыть статистику">' +
    vi("next") +
    '</button></div><div class="vzn"><strong>' +
    n +
    "</strong> " +
    (n % 100 >= 11 && n % 100 <= 14
      ? "тренировок"
      : n % 10 == 1
        ? "тренировка"
        : [2, 3, 4].includes(n % 10)
          ? "тренировки"
          : "тренировок") +
    "<i></i>" +
    (m >= 60 ? Math.floor(m / 60) + " ч " : "") +
    (m % 60) +
    ' мин</div><div class="vzdays"></div>';
  hero.querySelector("button").onclick = () => navigate(2);
  const dates = textNode("span", span);
  dates.className = "vzdaterange";
  hero.querySelector("b").after(dates);
  days.forEach((d, i) => {
    let rows = byDay[i],
      b = action(
        hero.lastChild,
        "",
        () => {
          openSheet(
            d.toLocaleDateString("ru", { day: "numeric", month: "long" }),
          );
          if (!rows.length)
            content.append(textNode("p", "В этот день нет записей."));
          rows.forEach((w) => {
            let el = action(
              content,
              "",
              () => {
                sheet.close();
                vzOpen(w);
              },
              "vzitem",
            );
            el.innerHTML = vzCard(w) + vi("go");
          });
        },
        (rows.length ? "has " : "") +
          (i === today ? "today" : i > today ? "future" : ""),
      );
    b.innerHTML =
      d.toLocaleDateString("ru", { weekday: "short" }) +
      "<span>" +
      d.getDate() +
      "</span>";
    if (i === today) b.setAttribute("aria-current", "date");
    if (i > today) b.disabled = true;
    b.ariaLabel =
      d.toLocaleDateString("ru", { day: "numeric", month: "long" }) +
      (i > today ? ", будущий день" : ", тренировок: " + rows.length);
  });
  const block = textNode("div", "");
  block.className = "vzacts";
  list.append(block);
  for (let k of [0, 1]) {
    let b = action(block, "", () => (k ? cardio.open() : start()), "vzbtn");
    b.innerHTML =
      vi(k ? "run" : "gym") +
      "<span>" +
      (k ? "Кардио" : "Силовая тренировка") +
      "</span><b>+</b>";
  }
  const planButton = action(block, "", plans.home, "vzbtn");
  planButton.innerHTML = vi("book") + "<span>Планы тренировок</span><b>›</b>";
  installation.notice();
  if (!data.history.length) {
    const empty = card();
    empty.append(
      textNode("h3", "Первая тренировка"),
      textNode(
        "p",
        "Начните силовую или запишите кардио. Здесь появятся ваши занятия за неделю.",
      ),
    );
    action(empty, "Открыть упражнения", () => navigate(1));
    return;
  }
  const heading = textNode("div", "");
  heading.className = "vzrow vzhead";
  list.append(heading);
  heading.innerHTML = "<h2>Недавние</h2>";
  action(heading, "Все записи", () => navigate(2), "link");
  let rows = card();
  rows.className += " vzrecent";

  data.history.slice(0, 3).forEach((w) => {
    let b = action(rows, "", () => vzOpen(w), "vzitem");
    b.innerHTML = vzCard(w) + vi("go");
  });
  let last = data.history.find((w) =>
    w.items.some((item) => data.library.some((e) => e.id === item.id)),
  );
  if (last) {
    let b = action(
      block,
      "",
      () =>
        start(
          last.items
            .map((e) => data.library.find((x) => x.id === e.id))
            .filter(Boolean),
        ),
      "vzrepeat",
    );
    b.innerHTML = vi("repeat") + "Повторить последнюю силовую";
  }
}
function vzOverview() {
  const panel = card();
  panel.classList.add("vzoverview");
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 27);
  const weeks = Array.from({ length: 4 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + 7 * i);
    const next = new Date(d);
    next.setDate(next.getDate() + 7);
    return {
      t: d.toLocaleDateString("ru", { day: "numeric", month: "short" }),
      rows: data.history.filter((w) => w.start >= +d && w.start < +next),
    };
  });
  let choice = "Время";
  function paint() {
    panel.replaceChildren();
    const line = textNode("div", "");
    line.className = "vzrow";
    panel.append(line);
    line.append(textNode("h3", "За 28 дней"));
    const toggle = textNode("div", "");
    line.append(toggle);
    for (let name of ["Время", "Кардио"]) {
      const btn = action(
        toggle,
        name,
        () => {
          choice = name;
          paint();
          panel
            .querySelector("[aria-pressed=true]")
            .focus({ preventScroll: true });
        },
        "vzmetric",
      );
      btn.setAttribute("aria-pressed", String(name === choice));
    }
    const hours = choice === "Время";
    const vs = weeks.map((x) =>
      x.rows.reduce(
        (sum, w) =>
          sum +
          (hours ? minutes(w) : (w.cardio || []).reduce((a, c) => a + c.km, 0)),
        0,
      ),
    );
    const total = vs.reduce((a, b) => a + b, 0),
      fmt = (x) => x.toLocaleString("ru", { maximumFractionDigits: 2 });
    const big = textNode(
      "strong",
      hours
        ? Math.floor(total / 60) + " ч " + (total % 60) + " мин"
        : fmt(total) + " км",
    );
    panel.append(big);
    const bars = textNode("div", "");
    bars.className = "vzbars";
    panel.append(bars);
    weeks.forEach((week, i) => {
      const b = textNode("div", "");
      b.innerHTML =
        "<b>" +
        fmt(vs[i]) +
        '</b><i style="height:' +
        Math.max(3, Math.round((vs[i] / Math.max(...vs, 0.001)) * 52)) +
        'px"></i>' +
        week.t;
      bars.append(b);
    });
    panel.append(
      textNode(
        "small",
        hours
          ? "Минуты за неделю · подпись под столбцом — начало недели"
          : "Километры за неделю · все виды кардио",
      ),
    );
  }
  paint();
}
let historyPanels = new WeakMap();
function addDeleteButton(row, w, item, index) {
  const label = `Удалить подход №${index + 1} · ${item.name}`;
  function remove() {
    const archived = w !== data.active;
    const last = archived && count(w) === 1 && !w.cardio?.length;
    const set = item.sets[index];
    const message = [
      label + "?",
      describeSet(item.mode, set) + " · " + effortText(set),
    ];
    if (archived) message.push(date(w.start));
    if (last)
      message.push(
        "Это единственный подход. Тренировка тоже исчезнет из истории.",
      );
    if (!confirm(message.join("\n"))) return;
    const followsLast =
      !archived &&
      (index === item.sets.length - 1 || plans.goal(item)) &&
      !changedDraft(item);
    item.sets.splice(index, 1);
    const nextGoal = !archived && plans.goal(item)?.sets[item.sets.length];
    if (nextGoal && followsLast) item.draft = freshSet(nextGoal);
    else if (followsLast)
      item.draft = item.sets.length
        ? freshSet(item.sets.at(-1))
        : initialDraft(item);
    if (archived && !item.sets.length)
      w.items = w.items.filter((entry) => entry !== item);
    if (last) data.history = data.history.filter((entry) => entry !== w);
    save();
  }
  const button = action(row, "", remove, "delete-set");
  button.ariaLabel = label;
  decorateDelete(button);
}
function decorateDelete(button) {
  button.title = "Удалить подход";
  button.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>';
}
function showWorkout(w, expanded = false) {
  const box = card();
  const details = document.createElement("details");
  details.open = historyPanels.get(w)?.open ?? expanded;
  historyPanels.set(w, details);
  details.append(
    textNode(
      "summary",
      date(w.start) +
        (w.cardio?.length
          ? " · " + w.cardio.map((c) => c.type).join(", ")
          : ""),
    ),
    textNode(
      "small",
      w.cardio?.length && !w.items.length
        ? "Кардио"
        : minutes(w) + " мин · Упражнений: " + recordedExercises(w).length,
    ),
  );
  if (Number.isFinite(w.editedAt))
    details.append(textNode("small", "Изменено · " + date(w.editedAt)));
  action(
    details,
    "Изменить тренировку",
    () => editWorkout(w),
    "plus edit-workout",
  );
  plans.historyActions(w, details);
  for (const item of w.items) {
    const record = textNode("div", item.name);
    record.className = "record";
    record.append(
      textNode("small", item.mode + " · " + setCountLabel(item.sets.length)),
    );
    item.sets.forEach((set, index) => {
      const row = textNode(
        "div",
        describeSet(item.mode, set) + " · " + effortText(set),
      );
      row.className = "between saved-set";
      addDeleteButton(row, w, item, index);
      record.append(row);
    });
    details.append(record);
  }
  cardio.render(details, w);
  if (!data.active && w.items.length) {
    action(details, "Повторить тренировку", () =>
      start(
        w.items
          .map((e) => data.library.find((x) => x.id === e.id))
          .filter(Boolean),
      ),
    );
  }
  box.append(details);
}
function statisticsPage(active = 0) {
  list.replaceChildren();
  list.scrollTop = 0;
  const tabs = document.createElement("div");
  tabs.className = "statistics-tabs";
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "Раздел статистики");
  list.append(tabs);
  ["Тренировки", "Упражнения", "Карта тела"].forEach((label, index) => {
    const button = action(tabs, label, () => statisticsPage(index), "");
    button.setAttribute("aria-pressed", String(index === active));
  });
  if (active === 2) return bodyMap();
  if (active === 1) return library(false, true);
  if (!data.history.length)
    card().append(textNode("p", "Здесь появятся завершённые тренировки."));
  if (data.history.length) vzOverview();
  data.history.forEach((w) => showWorkout(w));
}
function library(picking = false, statistics = false) {
  if (picking) openSheet("Добавить упражнение");
  const parent = picking ? content : list;
  const search = document.createElement("input");
  search.type = "search";
  search.className = "search";
  search.placeholder = "Название или группа мышц";
  parent.append(search);
  const create = action(parent, "＋ Создать упражнение", () =>
    editExercise(null, search.value, picking),
  );
  const results = card(parent);
  function filter() {
    results.replaceChildren();
    const query = search.value.trim().toLowerCase();
    create.hidden =
      statistics || data.library.some((e) => e.name.toLowerCase() === query);
    for (const exercise of data.library) {
      if (!(exercise.name + " " + exercise.group).toLowerCase().includes(query))
        continue;
      const added =
        picking && data.active.items.some((e) => e.id === exercise.id);
      const button = action(
        results,
        exercise.name,
        () => {
          if (statistics) return showStats(exercise);
          if (!picking) return editExercise(exercise);
          addExercise(exercise);
          sheet.close();
          save();
          revealExercise();
        },
        "entry",
      );
      if (!picking && !statistics) {
        const row = document.createElement("div");
        row.className = "library-row";
        results.append(row);
        row.append(button);
        const stats = action(
          row,
          "",
          () => showStats(exercise),
          "stats-button",
        );
        stats.ariaLabel = "Статистика · " + exercise.name;
        stats.title = "Статистика упражнения";
        stats.innerHTML =
          '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 20V12M10 20V5M16 20V9M22 20V3"/></svg>';
      }
      button.disabled = added;
      button.append(
        textNode(
          "small",
          added
            ? "Уже добавлено"
            : [exercise.group, exercise.mode].filter(Boolean).join(" · "),
        ),
      );
    }
    if (!results.children.length)
      results.append(textNode("p", "Совпадений нет"));
  }
  search.oninput = filter;
  filter();
}
// Legacy names may include commas. Treat each old value as a single group.
function muscleGroups(exercise) {
  return exercise.groups ?? (exercise.group ? [exercise.group] : []);
}

function setupGroups(form, exercise) {
  const choices = form.querySelector(".group-options");
  const input = form.elements.customGroup;
  const selected = new Set(exercise ? muscleGroups(exercise) : []);
  const available = new Set([
    "Грудь",
    "Спина",
    "Ноги",
    "Ягодицы",
    "Плечи",
    "Бицепс",
    "Трицепс",
    "Предплечья",
    "Пресс",
    "Икры",
    "Всё тело",
    ...data.library.flatMap(muscleGroups),
  ]);

  const checkboxes = new Map();
  function addChoice(name) {
    const label = textNode("label", name);
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selected.has(name);
    checkbox.onchange = () => {
      if (checkbox.checked) selected.add(name);
      else selected.delete(name);
    };
    label.prepend(checkbox);
    choices.append(label);
    checkboxes.set(name, checkbox);
  }
  for (const name of available) addChoice(name);

  function addCustom() {
    const name = input.value.trim();
    if (!name) return;
    if (!checkboxes.has(name)) addChoice(name);
    checkboxes.get(name).checked = true;
    selected.add(name);
    input.value = "";
  }
  form.querySelector(".add-group").onclick = addCustom;
  input.onkeydown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addCustom();
    }
  };
  return () => {
    addCustom();
    return [...selected];
  };
}

function editExercise(exercise, name = "", picking = false) {
  openSheet(exercise ? "Карточка упражнения" : "Новое упражнение");
  const form = document.createElement("form");
  form.innerHTML = `
    <label>Название<input name="title" required maxlength="120"></label>
    <label>Тип выполнения<select name="execution"></select></label>
    <fieldset class="muscles">
      <legend>Группы мышц</legend>
      <div class="group-options"></div>
      <div class="custom-group">
        <input name="customGroup" maxlength="60" placeholder="Своя группа" aria-label="Своя группа мышц">
        <button type="button" class="add-group">Добавить</button>
      </div>
    </fieldset>
    <label>Учёт веса<select name="mode"></select></label>
    <label>Заметки<textarea name="note" rows="2"></textarea></label>
    <button class="primary">Сохранить</button>`;
  const fields = form.elements;
  fields.title.value = exercise?.name || name;
  const readGroups = setupGroups(form, exercise);
  fields.note.value = exercise?.note || "";
  for (const mode of modes) fields.mode.add(new Option(mode, mode));
  for (const type of types) fields.execution.add(new Option(type, type));
  fields.execution.value = typeOfMode(exercise?.mode || modes[0]);
  fields.mode.value =
    exercise && weighted(exercise.mode) ? weightMode(exercise.mode) : modes[0];
  fields.execution.onchange = () => {
    fields.mode.parentElement.hidden = [types[1], types[2]].includes(
      fields.execution.value,
    );
  };
  fields.execution.onchange();
  const active = data.active?.items.find((e) => e.id === exercise?.id);
  fields.mode.disabled = fields.execution.disabled = !!active?.sets.length;
  if (active?.sets.length)
    fields.execution.parentElement.after(
      textNode(
        "small",
        "Тип и учёт веса можно изменить после завершения тренировки.",
      ),
    );
  if (picking)
    form.querySelector(".primary").textContent = "Создать и добавить";
  form.onsubmit = (event) => {
    event.preventDefault();
    const title = fields.title.value.trim();
    if (!title) return alert("Укажите название");
    if (
      data.library.some(
        (e) => e !== exercise && e.name.toLowerCase() === title.toLowerCase(),
      )
    )
      return alert("Это упражнение уже есть в библиотеке.");
    const groups = readGroups();
    const updated = {
      id: exercise?.id || crypto.randomUUID(),
      name: title,
      groups,
      group: groups.join(", "),
      mode: [
        fields.mode.value,
        types[1],
        types[2],
        timedPrefix + fields.mode.value,
      ][fields.execution.selectedIndex],
      note: fields.note.value.trim(),
    };
    if (exercise) Object.assign(exercise, updated);
    else data.library.unshift(updated);
    if (active) {
      if (active.mode !== updated.mode) active.draft = initialDraft(updated);
      Object.assign(active, updated);
    }
    if (picking) addExercise(updated);
    sheet.close();
    save();
    if (picking) revealExercise();
  };
  content.append(form);
}
function options(item) {
  openSheet(item.name);
  content.append(textNode("p", item.mode));
  action(content, "Изменить карточку", () =>
    editExercise(data.library.find((e) => e.id === item.id)),
  );
  const items = data.active.items;
  const index = items.indexOf(item);
  function move(position) {
    items.splice(index, 1);
    if (position !== null) items.splice(position, 0, item);
    sheet.close();
    save();
  }
  if (index > 0) action(content, "↑ Выше", () => move(index - 1));
  if (index < items.length - 1)
    action(content, "↓ Ниже", () => move(index + 1));
  if (!item.sets.length)
    action(content, "Убрать из тренировки", () => move(null), "plus danger");
  else
    content.append(
      textNode("p", "Чтобы удалить подход, нажмите на корзину справа от него."),
    );
}
document.querySelector("footer .plus").onclick = () => library(true);
const recordedExercises = (w) => w.items.filter((item) => item.sets.length > 0);
function changedDraft(item) {
  const base =
    plans.goal(item)?.sets[item.sets.length] ||
    item.sets.at(-1) ||
    initialDraft(item);
  return (
    item.draft[2] != null ||
    item.draft[0] !== base[0] ||
    item.draft[1] !== base[1]
  );
}
function setCountLabel(n) {
  const forms = { one: "подход", few: "подхода", many: "подходов" };
  return n + " " + forms[new Intl.PluralRules("ru").select(n)];
}
function workoutSummary() {
  const w = data.active;
  const recorded = recordedExercises(w);
  const pending = w.items.filter(changedDraft);
  openSheet("Завершить тренировку?");
  const summary = document.createElement("div");
  summary.className = "workout-summary";
  content.append(summary);
  const total = textNode("div", "Выполнено упражнений");
  total.className = "between exercise-total";
  total.append(textNode("b", recorded.length));
  if (recorded.length || !w.cardio?.length) summary.append(total);
  cardio.render(summary, w);
  summary.append(
    textNode(
      "p",
      w.items.length
        ? "Нажмите на упражнение, чтобы вернуться к нему."
        : w.cardio?.length
          ? ""
          : "В тренировке пока нет упражнений.",
    ),
  );
  if (pending.length) {
    const warning = textNode(
      "p",
      "Есть неподтверждённые изменения. В историю попадут только записанные подходы.",
    );
    warning.className = "pending";
    summary.append(warning);
  }
  w.items.forEach((item, index) => {
    const row = action(
      summary,
      "",
      () => {
        sheet.close();
        const target = list.querySelectorAll(":scope > section.card")[index];
        if (target) {
          target.scrollIntoView({ block: "start" });
          const button = target.querySelector(
            ".tick, .record-effort, .timed-draft .primary",
          );
          button?.scrollIntoView({ block: "nearest" });
          button?.focus({ preventScroll: true });
        }
      },
      "exercise-summary",
    );
    const name = textNode("span", item.name);
    if (changedDraft(item)) {
      name.append(
        textNode(
          "small",
          "Не записан подход №" +
            (item.sets.length + 1) +
            " · " +
            describeSet(item.mode, item.draft) +
            " · " +
            effortText(item.draft),
        ),
      );
    }
    row.append(name, textNode("b", setCountLabel(item.sets.length)));
  });
  action(summary, "Вернуться к тренировке", () => sheet.close(), "primary");
  action(
    summary,
    recorded.length || w.cardio?.length
      ? "Завершить и сохранить"
      : "Завершить без записей",
    () => {
      if (!pending.length) return finishWorkout(w, recorded);
      openSheet("Остались изменения");
      content.append(
        textNode(
          "p",
          "Изменённые подходы без подтверждения будут потеряны. Упражнений с такими изменениями — " +
            pending.length +
            ".",
        ),
      );
      action(content, "Проверить сводку", workoutSummary, "primary");
      action(
        content,
        "Завершить без черновиков",
        () => finishWorkout(w, recorded),
        "plus danger",
      );
    },
    "plus finish",
  );
}
end.onclick = workoutSummary;
function finishWorkout(w, recorded) {
  if (w !== data.active) return;
  sheet.close();
  const completed = recorded.length || w.cardio?.length;
  if (completed) {
    w.end = Math.max(Date.now(), w.start);
    w.start = Math.min(w.start, w.end - cardio.total(w) * 1000);
    w.items = recorded;
    for (const item of w.items) delete item.draft;
    data.history.unshift(w);
    page = 2;
  }
  data.active = null;
  if (save(data, completed ? "finished" : "edit") && completed) {
    backups.remind();
    const saved = historyPanels.get(w);
    if (saved) {
      saved.open = true;
      const msg = textNode("div", "✓ Тренировка сохранена");
      msg.className = "vzconfirm";
      msg.setAttribute("role", "status");
      saved.before(msg);
      list.scrollTop =
        saved.parentElement.getBoundingClientRect().top -
        list.getBoundingClientRect().top +
        list.scrollTop -
        48;
      return;
    }
  }
  list.scrollTop = 0;
}
function download(raw) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([raw], { type: "application/json" }),
  );
  link.download =
    "вЗале-" + new Date().toISOString().replaceAll(":", "-") + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
const appVersion = "1.6-move";
const releaseDate = "31 декабря 2026 г.";
const changes = [
  [
    "вЗале " + appVersion,
    "Инструкция по переносу дневника на app.vzale.fit доступна на главной, в данных и профиле.",
  ],
  [
    "вЗале 1.6",
    "Планы тренировок на главной. Соберите план из упражнений или из истории, задайте диапазоны повторов, пары и круги. Занятия записываются как обычно. Планы входят в резервную копию.",
  ],
  [
    "вЗале 1.5.4",
    "Forma теперь называется «вЗале». История и настройки сохранены. На главной — неделя с понедельника по воскресенье, повтор силовой и недавние занятия. В статистике — время и дистанция за 28 дней. Для первого подхода с нулевым весом можно выбрать «Без веса».",
  ],
  [
    "Forma 1.5.3-r1",
    "На главной — «Силовая тренировка» и «Кардио». Вид кардио выбирается из списка. Время можно прокручивать по кругу или вводить вручную.",
  ],
  [
    "Forma 1.5.3",
    "Кардио отдельно или вместе с упражнениями. В разделе «Данные» доступны напоминания о копии и проверка файла перед восстановлением.",
  ],
  [
    "Forma 1.5.2-r1",
    "Профиль → Настройки тренировок → Оценка трудности. Выберите простой режим, шкалу 1–10 или отключите поле. Оценку можно пропустить. Повторное нажатие на значок снимает выбор. Старые оценки сохранены.",
  ],
  [
    "Forma 1.5.1",
    "В «Профиле» появились инструкции для Android и iPhone и кнопка «Поделиться Forma». Ссылка открывает приложение без ваших личных записей.",
  ],
  [
    "Forma 1.5.0",
    "На главной или в «Статистике» раскройте занятие и нажмите «Изменить тренировку». Исправьте время, упражнения и подходы. «Сохранить» откроет подробную сводку перед подтверждением.",
  ],
  [
    "Forma 1.4.1",
    "Нажмите «Записать» после подхода. Галочка перед номером подтверждает запись. Перед завершением проверьте число выполненных упражнений и подходы по каждому.",
  ],
  [
    "Forma 1.4.0",
    "В карточке упражнения выберите тип выполнения. Для планки и канатов укажите «Время». Меняйте его на 5 секунд или нажмите на цифры. В статистике доступны среднее, максимум и сумма за тренировку.",
  ],
  [
    "Forma 1.3.0",
    "«История» теперь называется «Статистика». На вкладке «Карта тела» выберите период и нажмите на мышцу, чтобы увидеть упражнения и подходы.",
  ],
  [
    "Forma 1.2.5",
    "Во вкладке «Упражнения» нажмите значок графика справа от названия. Смотрите средний вес, повторы, трудность и частоту тренировок по месяцам.",
  ],
  [
    "Forma 1.2.4",
    "В «Профиле» появились темы «Сталь» и «Новогодняя». Праздничная тема действует до 14 января 2027 года включительно.",
  ],
  [
    "Forma 1.2.3",
    "В «Профиле» откройте «Оформление». Выберите тему «Ирис», «Тиффани», «Светлая мята» или «Ночь».",
  ],
  [
    "Forma 1.2.2",
    "В «Данных» можно узнать версию, проверить обновления и прочитать, что изменилось.",
  ],
  [
    "Forma 1.2.1",
    "Нажмите на сводку «В прошлый раз» в тренировке, чтобы сравнить подходы, вес, повторы и трудность.",
  ],
  [
    "Удаление подходов",
    "Корзина справа от подхода работает в текущей тренировке и в истории.",
  ],
  [
    "Forma 1.1",
    "В профиле появились дневник замеров и графики веса, обхвата талии и других показателей.",
  ],
];

function showChanges() {
  openSheet("Что нового?");
  for (const [title, description] of changes) {
    content.append(textNode("h3", title), textNode("p", description));
  }
}

// A newer worker can already control an older open page after clients.claim().
function installedVersion(worker) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => {
      channel.port1.close();
      reject(new Error("No version response"));
    }, 4000);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timeout);
      channel.port1.close();
      if (typeof data === "string" && data) resolve(data);
      else reject(new Error("Missing version"));
    };
    worker.postMessage("forma-version", [channel.port2]);
  });
}

async function latestVersion() {
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new Error("Missing registration");
  await registration.update();
  const worker =
    registration.installing || registration.waiting || registration.active;
  if (worker.state !== "activated") {
    await new Promise((resolve, reject) => {
      const check = () => {
        if (worker.state === "activated") resolve();
        else if (worker.state === "redundant")
          reject(new Error("Install failed"));
        else return;
        worker.removeEventListener("statechange", check);
      };
      worker.addEventListener("statechange", check);
      check();
    });
  }
  return installedVersion(worker);
}

let checking = false;
let readyVersion = "";
let checkMessage = "";
function updateControls() {
  const button = document.getElementById("check-update");
  if (!button) return;
  button.disabled = checking;
  button.textContent = checking
    ? "Проверяем…"
    : readyVersion
      ? "Открыть «вЗале» " + readyVersion
      : "Проверить обновления";
  document.getElementById("update-status").textContent = checkMessage;
}

async function checkUpdate() {
  if (readyVersion) return location.reload();
  if (checking) return;
  checking = true;
  checkMessage = "";
  updateControls();
  let timer;
  try {
    if (!navigator.onLine) throw new Error("Offline");
    const version = await Promise.race([
      latestVersion(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timeout")), 20000);
      }),
    ]);
    if (version === appVersion) {
      checkMessage = "У вас последняя версия «вЗале».";
    } else {
      readyVersion = version;
      checkMessage =
        "Обновление готово. При перезапуске «вЗале» записи сохранятся.";
    }
  } catch {
    checkMessage = navigator.onLine
      ? "Не удалось проверить обновления. Проверьте соединение и повторите попытку."
      : "Нет интернета. Подключитесь к сети и повторите проверку.";
  } finally {
    clearTimeout(timer);
    checking = false;
    updateControls();
  }
}

function about() {
  const box = card();
  const heading = textNode("h3", "О приложении");
  heading.className = "about-heading";
  heading.append(textNode("span", "Версия " + appVersion));
  box.append(heading, textNode("p", "Дата обновления · " + releaseDate));
  const status = textNode("p", "");
  status.id = "update-status";
  status.setAttribute("role", "status");
  box.append(status);
  if ("serviceWorker" in navigator) {
    action(box, "Проверить обновления", checkUpdate).id = "check-update";
    updateControls();
  } else {
    status.textContent =
      "Для обновления откройте «вЗале» через HTTPS в Safari или Chrome.";
  }
  action(box, "Что нового?", showChanges, "about-news");
}

const themes = [
  ["vz", "вЗале · Шалфей"],
  ["iris", "Ирис"],
  ["tiffany", "Тиффани"],
  ["mint", "Светлая мята"],
  ["night", "Ночь"],
  ["steel", "Сталь"],
  ["winter", "Новогодняя"],
];
const themeKey = "forma.theme";
// Keep the permanent theme intact while the seasonal override is active.
const winterKey = "forma.winter2027";
const winterEnd = () => new Date(2027, 0, 15).getTime();
const winterAvailable = () => Date.now() < winterEnd();
function restoreTheme() {
  const winter = winterAvailable() && localStorage.getItem(winterKey) === "on";
  applyTheme(winter ? "winter" : localStorage.getItem(themeKey));
}
let seasonTimer;
function checkSeason() {
  clearTimeout(seasonTimer);
  const remaining = winterEnd() - Date.now();
  if (remaining > 0) {
    seasonTimer = setTimeout(checkSeason, Math.min(remaining, 86400000));
    return;
  }
  if (document.documentElement.dataset.theme === "winter") restoreTheme();
  if (sheet.open && content.querySelector(".theme-choice[data-theme=winter]"))
    appearance();
}
function applyTheme(value) {
  const name = themes.some(([id]) => id === value) ? value : "vz";
  const root = document.documentElement;
  root.dataset.theme = name;
  if (page === 4) profile.redrawGraph();
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(
    root,
  )
    .getPropertyValue("--page")
    .trim();
  for (const button of document.querySelectorAll(".theme-choice")) {
    button.setAttribute("aria-pressed", String(button.dataset.theme === name));
  }
}
document.getElementById("appearance").onclick = appearance;
function appearance() {
  openSheet("Оформление");
  const grid = document.createElement("div");
  grid.className = "themes";
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Цветовая тема");
  content.append(grid);
  for (const [id, label] of themes) {
    if (id === "winter" && !winterAvailable()) continue;
    const button = action(
      grid,
      label,
      () => {
        if (id === "winter" && !winterAvailable()) return checkSeason();
        applyTheme(id);
        try {
          if (id === "winter") {
            localStorage.setItem(winterKey, "on");
          } else {
            localStorage.setItem(themeKey, id);
            localStorage.removeItem(winterKey);
          }
        } catch {
          alert("Тема изменена, но сохранить её на устройстве не удалось.");
        }
      },
      "theme-choice",
    );
    button.dataset.theme = id;
    button.setAttribute(
      "aria-pressed",
      String(document.documentElement.dataset.theme === id),
    );
    const swatch = document.createElement("span");
    swatch.className = "theme-sample";
    swatch.setAttribute("aria-hidden", "true");
    swatch.append(document.querySelector(".brand svg").cloneNode(true));
    button.prepend(swatch);
  }
  content.append(
    textNode(
      "p",
      winterAvailable()
        ? "«Новогодняя» доступна до 14 января включительно. Затем вернётся предыдущая тема."
        : "Выбранная тема сохраняется на этом устройстве.",
    ),
  );
  action(content, "Готово", () => sheet.close(), "primary");
}

function backup() {
  backups.render();
  installation.notice();
  about();
  const status = card();
  status.append(
    textNode("h3", "Работа без интернета"),
    textNode("p", offlineStatus),
    textNode(
      "p",
      "Новый ярлык устанавливайте с app.vzale.fit.",
    ),
  );
}
function render() {
  document.querySelector(".set-notice")?.remove();
  closeStats?.();
  document.querySelector(".title").hidden = false;
  const training = page === 0 && data.active;
  const vp = document.querySelector("#palette");
  vp.hidden = !!training || page === 4;
  vp.innerHTML = vi("color");
  vp.onclick = appearance;
  document.querySelector(".title").hidden = page === 0 && !training;
  end.hidden = !training;
  document.querySelector("footer").hidden =
    !training || (!data.active.items.length && !data.active.cardio?.length);
  document.querySelector("h1").textContent = training
    ? data.active.plan?.name || "Тренировка"
    : pages[page];
  meta.textContent =
    page === 0
      ? new Date().toLocaleDateString("ru-RU", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })
      : "";
  list.replaceChildren();
  nav.replaceChildren();
  pages.forEach((name, index) => {
    const label = index === 0 && data.active ? "Тренировка" : name;
    const tab = action(
      nav,
      label,
      () => navigate(index),
      index === page ? "active" : "",
    );
    profile.decorateTab(tab, index);
    if (index === page) tab.setAttribute("aria-current", "page");
  });
  document.getElementById("account").hidden = page !== 4;
  document.getElementById("appearance").hidden = page !== 4;
  [home, () => library(), () => statisticsPage(), backup, profile.render][
    page
  ]();
  if (page === 4) {
    const settings = card();
    settings.append(textNode("h3", "Настройки тренировок"));
    action(
      settings,
      "Оценка трудности · " + effortModes[data.effortMode] + " ›",
      effortSettings,
      "plus",
    );
    list.prepend(settings);
    installation.profileLinks();
  }
}
let offlineStatus = "Для работы без сети откройте сайт через HTTPS.";
async function prepareOffline() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
    offlineStatus = "Готово. Можно открывать «вЗале» без сети.";
  } catch {
    offlineStatus =
      "Не удалось сохранить приложение. Проверьте интернет и обновите страницу.";
  }
  if (page === 3) render();
}
function init() {
  try {
    restoreTheme();
    snapshot = localStorage.getItem(key);
    data =
      snapshot === null
        ? {
            version: 4,
            plans: [],
            effortMode: "simple",
            library: initial.map(([name, group, mode = "Рабочий вес"], i) => ({
              id: "base-" + i,
              name,
              group,
              mode,
              note: "",
            })),
            history: [],
            active: null,
          }
        : JSON.parse(snapshot);
    if (!validBackup(data)) throw Error();
    upgradeDiary(data);
  } catch {
    document
      .querySelector("article")
      .replaceChildren(
        textNode(
          "p",
          "Не удалось открыть данные «вЗале». Проверьте разрешение на хранение данных в браузере.",
        ),
      );
    if (snapshot)
      action(document.querySelector("article"), "Скачать исходные данные", () =>
        download(snapshot),
      );
    return;
  }
  render();
  setInterval(() => {
    if (page === 0 && data.active) updateTime();
  }, 10000);
  window.addEventListener("storage", (event) => {
    if (event.key === themeKey || event.key === winterKey) {
      restoreTheme();
    }
    if (event.key === key || event.key === null) location.reload();
  });
  checkSeason();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkSeason();
  });
  prepareOffline();
}
init();
function checkCalendar() {
  if (
    data &&
    !page &&
    !data.active &&
    document.body.dataset.weekDay !== new Date().toDateString()
  ) {
    render();
    list.scrollTop = 0;
  }
}
document.addEventListener("visibilitychange", checkCalendar);
setInterval(checkCalendar, 10000);
