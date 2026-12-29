const cardio = (() => {
  const sports = ["Бег", "Ходьба", "Лыжи"];
  const total = (w) => (w.cardio || []).reduce((s, c) => s + c.seconds, 0);
  const valid = (c) =>
    sports.includes(c.type) &&
    Number.isFinite(c.km) &&
    c.km >= 0.001 &&
    c.km <= 9999 &&
    Number.isInteger(c.seconds) &&
    c.seconds > 0 &&
    c.seconds < 86400 &&
    (c.pulse === null ||
      (Number.isInteger(c.pulse) && c.pulse > 0 && c.pulse <= 300)) &&
    typeof c.note === "string" &&
    c.note.length <= 1000;
  const two = (n) => String(n).padStart(2, "0");
  const duration = (s) =>
    [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(two).join(":");
  function metrics(c) {
    const pace = Math.round(c.seconds / c.km);
    return "Темп " + Math.floor(pace / 60) + ":" + two(pace % 60) + " мин/км";
  }
  const label = (c) =>
    c.type +
    " · " +
    String(c.km).replace(".", ",") +
    " км · " +
    duration(c.seconds);
  const extra = (c) =>
    metrics(c) + (c.pulse ? " · " + c.pulse + " уд/мин" : "");
  const describe = (w) =>
    (w.cardio || [])
      .map((c) => [label(c), extra(c), c.note].filter(Boolean).join(" · "))
      .join(" / ") || "Нет";
  function wheel(parent, title, max, initial, update) {
    const col = textNode("div", "");
    col.append(textNode("small", title));
    const el = textNode("div", "");
    el.className = "time-wheel";
    el.tabIndex = 0;
    el.setAttribute("role", "spinbutton");
    el.setAttribute("aria-label", title);
    el.setAttribute("aria-valuemin", 0);
    el.setAttribute("aria-valuemax", max);
    col.append(el);
    parent.append(col);
    // Keep full cycles on both sides so a single swipe crosses zero.
    const size = max + 1;
    const center = 2 * size;
    for (let i = 0; i < 5 * size; i++) {
      const opt = textNode("div", two(i % size));
      opt.onclick = () => select(i);
      el.append(opt);
    }
    const height = el.firstChild.offsetHeight;
    const index = () => Math.round(el.scrollTop / height);
    const read = () => ((index() % size) + size) % size;
    function sync() {
      if (el.hidden) return;
      el.setAttribute("aria-valuenow", read());
      update();
    }
    function select(n) {
      el.scrollTop = (center + (n % size)) * height;
      sync();
    }
    el.scrollTop = (center + initial) * height;
    el.setAttribute("aria-valuenow", initial);
    let timer;
    el.onscroll = () => {
      sync();
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!el.hidden && (index() < center || index() >= center + size))
          select(read());
      }, 180);
    };
    el.onkeydown = (e) => {
      const target = {
        ArrowDown: read() + 1,
        ArrowUp: read() - 1,
        Home: 0,
        End: max,
      }[e.key];
      if (target !== undefined) {
        e.preventDefault();
        select(target);
      }
    };
    const field = document.createElement("input");
    field.hidden = true;
    field.inputMode = "numeric";
    field.maxLength = 2;
    field.setAttribute("aria-label", title);
    field.onfocus = () => field.select();
    col.append(field);
    function value() {
      if (field.hidden) return read();
      return /^\d{0,2}$/.test(field.value) && +field.value <= max
        ? +field.value
        : NaN;
    }
    function setManual(manual) {
      const n = value();
      field.hidden = !manual;
      el.hidden = manual;
      if (manual) field.value = two(n);
      else select(n);
    }
    return { value, setManual };
  }
  function open(w = null, after = null, old = null) {
    openSheet("Кардио");
    const form = document.createElement("form");
    form.className = "aerobic";
    form.innerHTML =
      '<label>Вид кардио<select name="sport"></select></label><label>Дистанция, км<input name="km" inputmode="decimal" placeholder="5,00" maxlength="9"></label><div class="duration-heading"><b>Длительность тренировки</b><button type="button" class="link">Ввести вручную</button></div><div class="wheels"></div><div class="pace"></div><label>Средний пульс, уд/мин<input name="pulse" inputmode="numeric" placeholder="Необязательно" maxlength="3"></label><label>Комментарий<textarea name="note" rows="2" placeholder="Необязательно" maxlength="1000"></textarea></label><small role="alert"></small><button class="primary">Записать</button>';
    content.append(form);
    const { sport, km, pulse, note } = form.elements;
    for (const name of sports) sport.add(new Option(name, name));
    sport.value = old?.type || sports[0];
    km.value = old?.km ?? "";
    pulse.value = old?.pulse ?? "";
    note.value = old?.note ?? "";
    const initial = duration(old?.seconds || 0).split(":");
    const wheels = ["Часы", "Минуты", "Секунды"].map((t, i) =>
      wheel(form.querySelector(".wheels"), t, i ? 59 : 23, +initial[i], update),
    );
    function read() {
      const distance = km.value.trim();
      return {
        type: sport.value,
        km: /^\d*([.,]\d{1,3})?$/.test(distance)
          ? Number(distance.replace(",", "."))
          : NaN,
        seconds: wheels.reduce((v, part) => 60 * v + part.value(), 0),
        pulse:
          pulse.value === ""
            ? null
            : /^\d+$/.test(pulse.value)
              ? Number(pulse.value)
              : NaN,
        note: note.value.trim(),
      };
    }
    const error = form.querySelector("[role=alert]");
    const toggle = form.querySelector(".duration-heading button");
    let manual = false;
    function checkTime() {
      if (Number.isFinite(read().seconds)) return true;
      error.textContent = "Часы от 00 до 23, минуты и секунды от 00 до 59.";
      return false;
    }
    toggle.onclick = () => {
      if (!checkTime()) return;
      manual = !manual;
      wheels.forEach((part) => part.setManual(manual));
      toggle.textContent = manual ? "Прокрутка" : "Ввести вручную";
      update();
    };
    function update() {
      const c = read();
      error.textContent = "";
      form.querySelector(".pace").textContent = valid({ ...c, pulse: null })
        ? metrics(c)
        : "Укажите дистанцию и длительность";
    }
    form.oninput = update;
    update();
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!checkTime()) return;
      const c = read();
      if (!valid(c)) {
        error.textContent = !valid({ ...c, seconds: 1, pulse: null })
          ? "Укажите дистанцию от 0,001 до 9999 км (до трёх знаков после запятой)."
          : !c.seconds
            ? "Выберите длительность больше нуля."
            : "Проверьте пульс (1–300) или оставьте поле пустым.";
        return;
      }
      if (!w) {
        const end = Date.now();
        const record = {
          start: end - c.seconds * 1000,
          end,
          items: [],
          cardio: [c],
        };
        if (save({ ...data, history: [record, ...data.history] }, "finished")) {
          sheet.close();
          navigate(0);
          backups.remind();
        }
      } else {
        const entries = (w.cardio ??= []);
        if (old) entries[entries.indexOf(old)] = c;
        else entries.push(c);
        sheet.close();
        after();
      }
    };
  }
  function render(parent, w, after) {
    for (const c of w.cardio || []) {
      const box = textNode("div", "");
      box.className = "aero-block";
      box.append(textNode("b", label(c)), textNode("small", extra(c)));
      if (c.note) box.append(textNode("p", c.note));
      parent.append(box);
      if (after) {
        const row = textNode("div", "");
        row.className = "between";
        box.append(row);
        action(row, "Изменить", () => open(w, after, c), "link");
        if (!w.end || w.items.length || w.cardio.length > 1)
          action(
            row,
            "Удалить",
            () => {
              if (!confirm("Удалить запись «" + label(c) + "»?")) return;
              w.cardio.splice(w.cardio.indexOf(c), 1);
              if (!w.cardio.length) delete w.cardio;
              after();
            },
            "link danger",
          );
      }
    }
    if (after)
      action(parent, "＋ Кардио", () => open(w, after), "plus cardio-add");
  }
  return { open, valid, render, total, describe };
})();
