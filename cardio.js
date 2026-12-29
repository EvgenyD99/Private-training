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
    for (let i = 0; i <= max; i++) {
      const opt = textNode("div", two(i));
      opt.onclick = () => select(i);
      el.append(opt);
    }
    const height = el.firstChild.offsetHeight;
    const read = () =>
      Math.min(max, Math.max(0, Math.round(el.scrollTop / height)));
    function sync() {
      el.setAttribute("aria-valuenow", read());
      update();
    }
    function select(n) {
      el.scrollTop = n * height;
      sync();
    }
    el.scrollTop = initial * height;
    el.setAttribute("aria-valuenow", initial);
    el.onscroll = sync;
    el.onkeydown = (e) => {
      const shift = { ArrowDown: 1, ArrowUp: -1, Home: -max, End: max }[e.key];
      if (shift !== undefined) {
        e.preventDefault();
        select(read() + shift);
      }
    };
    return read;
  }
  function open(w = null, after = null, old = null) {
    openSheet("Кардио");
    const form = document.createElement("form");
    form.className = "aerobic";
    form.innerHTML =
      '<div class="sports"></div><label>Дистанция, км<input name="km" inputmode="decimal" placeholder="5,00" maxlength="9"></label><b>Длительность тренировки</b><div class="wheels"></div><div class="pace"></div><label>Средний пульс, уд/мин<input name="pulse" inputmode="numeric" placeholder="Необязательно" maxlength="3"></label><label>Комментарий<textarea name="note" rows="2" placeholder="Необязательно" maxlength="1000"></textarea></label><small role="alert"></small><button class="primary">Записать</button>';
    content.append(form);
    let type = old?.type || sports[0];
    const tabs = form.firstChild;
    for (const sport of sports) {
      const btn = action(
        tabs,
        sport,
        () => {
          type = sport;
          for (const b of tabs.children)
            b.setAttribute("aria-pressed", b === btn);
        },
        "",
      );
      btn.type = "button";
      btn.setAttribute("aria-pressed", sport === type);
    }
    const { km, pulse, note } = form.elements;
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
        type,
        km: /^\d*([.,]\d{1,3})?$/.test(distance)
          ? Number(distance.replace(",", "."))
          : NaN,
        seconds: wheels.reduce((v, get) => 60 * v + get(), 0),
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
    function update() {
      const c = read();
      error.textContent = "";
      form.querySelector(".pace").textContent = valid({ ...c, pulse: null })
        ? metrics(c)
        : "Введите дистанцию и прокрутите время";
    }
    form.oninput = update;
    update();
    form.onsubmit = (e) => {
      e.preventDefault();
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
