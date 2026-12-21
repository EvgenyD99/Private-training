const profile = (() => {
  const $ = (id) => document.getElementById(id);
  const paths = {
    scale:
      "M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3M7 8Q12 4 17 8M12 11L15 7",
    tape: "M3 9C3 3 17 3 17 9S3 15 3 9M3 9V15Q3 19 10 19H22V13H10M17 9V13M17 13V16M13 13V16M8 9H12",
    edit: "M4 16L16 4Q18 2 20 4Q22 6 20 8L8 20L3 21ZM14 6L18 10",
    right: "M9 5L16 12L9 19",
    home: "M3 10L12 3L21 10V21H15V14H9V21H3Z",
    gym: "M2 10V14M5 6V18M8 9V15M8 12H16M16 9V15M19 6V18M22 10V14",
    time: "M3 5V10H8M3 10A9 9 0 1 1 4 16M12 7V12L16 14",
    db: "M3 6C3 1 21 1 21 6S3 11 3 6V18C3 23 21 23 21 18V6M3 12C3 17 21 17 21 12",
    user: "M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21V19C4 12 20 12 20 19V21",
  };
  function icon(key) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
      paths[key] +
      '"/></svg>'
    );
  }
  function day(offset) {
    const d = new Date();
    d.setDate(d.getDate() + (offset ?? 0));
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  }
  function dateLabel(date) {
    if (date === day(0)) return "Сегодня";
    if (date === day(-1)) return "Вчера";
    return new Date(date + "T12:00")
      .toLocaleDateString("ru", {
        day: "numeric",
        month: "short",
        year: date.slice(0, 4) !== day(0).slice(0, 4) ? "numeric" : undefined,
      })
      .replace(".", "");
  }
  function number(n) {
    return n.toLocaleString("ru", { maximumFractionDigits: 2 });
  }
  function plot(points, metric) {
    const canvas = $("graph"),
      width = canvas.clientWidth;
    canvas.width = width * 3;
    canvas.height = 300;
    const colors = getComputedStyle(canvas);
    const line = colors.getPropertyValue("--on-feature").trim();
    const point = colors.getPropertyValue("--point").trim();
    const pen = canvas.getContext("2d");
    pen.scale(3, 3);
    pen.font = "12px Arial";
    pen.fillStyle = line;
    canvas.setAttribute(
      "aria-label",
      metrics[metric][0] +
        " по датам. " +
        points
          .map((r) => dateLabel(r.date) + " " + number(r.values[metric]))
          .join(", "),
    );
    if (points.length < 2) {
      pen.fillText("Для графика нужно два замера за период", 0, 45, width);
      return;
    }
    const values = points.map((r) => r.values[metric]);
    const low = Math.min(...values),
      high = Math.max(...values);
    const start = Date.parse(points[0].date),
      span = Date.parse(points.at(-1).date) - start;
    const xy = points.map((r) => [
      6 + ((width - 14) * (Date.parse(r.date) - start)) / span,
      high === low ? 40 : 11 + (54 * (high - r.values[metric])) / (high - low),
    ]);
    pen.setLineDash([3, 5]);
    pen.strokeStyle = line + "40";
    for (const y of [11, 38, 65]) {
      pen.beginPath();
      pen.moveTo(0, y);
      pen.lineTo(width, y);
      pen.stroke();
    }
    pen.setLineDash([]);
    pen.beginPath();
    xy.forEach(([x, y]) => pen.lineTo(x, y));
    pen.lineWidth = 2.5;
    pen.lineJoin = "round";
    pen.strokeStyle = line;
    pen.stroke();
    pen.lineTo(xy.at(-1)[0], 77);
    pen.lineTo(6, 77);
    const gradient = pen.createLinearGradient(0, 5, 0, 77);
    gradient.addColorStop(0, line + "50");
    gradient.addColorStop(1, line + "00");
    pen.fillStyle = gradient;
    pen.fill();
    xy.forEach(([x, y], i) => {
      pen.beginPath();
      pen.arc(x, y, i === xy.length - 1 ? 5 : 3, 0, Math.PI * 2);
      pen.fillStyle = i === xy.length - 1 ? point : line;
      pen.fill();
      if (i === xy.length - 1) pen.stroke();
    });
    pen.fillStyle = line;
    pen.fillText(dateLabel(points[0].date), 0, 94);
    pen.textAlign = "right";
    pen.fillText(dateLabel(points.at(-1).date), width, 94);
  }

  const metrics = {
    weight: ["Вес", "кг", "scale"],
    waist: ["Обхват талии", "см", "tape"],
    chest: ["Обхват груди", "см"],
    hips: ["Обхват бёдер", "см"],
    arm: ["Обхват плеча", "см"],
    forearm: ["Обхват предплечья", "см"],
    thigh: ["Обхват бедра", "см"],
    calf: ["Обхват голени", "см"],
    neck: ["Обхват шеи", "см"],
    fat: ["Доля жира", "%"],
    muscle: ["Мышечная масса", "кг"],
    visceral: ["Висцеральный жир", "баллы"],
  };
  const extras = Object.keys(metrics).slice(2);
  let metric = "weight";
  let period = 30;

  function decorateTab(tab, index) {
    const key = ["home", "gym", "time", "db", "user"][index];
    tab.insertAdjacentHTML("afterbegin", "<span>" + icon(key) + "</span>");
  }

  function validDate(value) {
    return (
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value
    );
  }
  function validNumber(key, value) {
    return (
      Number.isFinite(value) &&
      value > 0 &&
      value < 10000 &&
      (key !== "fat" || value <= 100)
    );
  }
  function valid(info) {
    if (
      !info ||
      typeof info.name !== "string" ||
      !["", "Мужской", "Женский"].includes(info.sex) ||
      !(info.birth === "" || validDate(info.birth)) ||
      !(info.height === null || validNumber("height", info.height)) ||
      !Array.isArray(info.extras) ||
      !info.extras.every((key) => extras.includes(key)) ||
      new Set(info.extras).size !== info.extras.length ||
      !Array.isArray(info.rows)
    )
      return false;
    const dates = new Set();
    for (const row of info.rows) {
      if (
        !row ||
        !validDate(row.date) ||
        dates.has(row.date) ||
        !row.values ||
        typeof row.values !== "object" ||
        Array.isArray(row.values)
      )
        return false;
      dates.add(row.date);
      const entries = Object.entries(row.values);
      if (
        !entries.length ||
        !entries.every(
          ([key, value]) =>
            Object.hasOwn(metrics, key) && validNumber(key, value),
        )
      )
        return false;
    }
    return true;
  }

  function age(birth) {
    const today = day();
    const years =
      Number(today.slice(0, 4)) -
      Number(birth.slice(0, 4)) -
      (today.slice(5) < birth.slice(5) ? 1 : 0);
    const unit = new Intl.PluralRules("ru").select(years);
    return years + " " + { one: "год", few: "года", many: "лет" }[unit];
  }
  function parseValue(input) {
    const str = input.value.trim();
    if (!str) return null;
    return /^\d+([.,]\d{1,2})?$/.test(str)
      ? Number(str.replace(",", "."))
      : NaN;
  }
  function persist(info) {
    data.profile = info;
    sheet.close();
    save();
  }
  function settings(info) {
    openSheet("О себе");
    const form = document.createElement("form");
    form.innerHTML = `
 <label>Имя<input name="personName" maxlength="60" autocomplete="given-name"></label>
 <label>Дата рождения <span id="age"></span><input type="date" name="birth" max="${day()}"></label>
 <label>Пол<select name="sex"><option value="">Не указан</option><option>Мужской</option><option>Женский</option></select></label>
 <label>Рост, см<input name="height" inputmode="decimal"></label>
 <details><summary>Дополнительные измерения</summary>
 <p>Вес и талия доступны всегда. Скрытые показатели сохраняются в дневнике.</p>
 </details><button class="primary">Сохранить</button>`;
    content.append(form);
    const fields = form.elements;
    fields.personName.value = info.name;
    fields.birth.value = info.birth;
    fields.sex.value = info.sex;
    fields.height.value = info.height ? format(info.height) : "";
    fields.birth.oninput = () => {
      const birth = fields.birth.value;
      $("age").textContent = birth && birth <= day() ? "· " + age(birth) : "";
    };
    fields.birth.oninput();
    for (const key of extras) {
      const label = textNode("label", metrics[key][0]);
      label.className = "extra-choice";
      const check = document.createElement("input");
      check.type = "checkbox";
      check.value = key;
      check.name = "extra";
      check.checked = info.extras.includes(key);
      label.prepend(check);
      form.querySelector("details").append(label);
    }
    form.onsubmit = (event) => {
      event.preventDefault();
      const height = parseValue(fields.height);
      if (height !== null && !validNumber("height", height))
        return alert("Проверьте рост в сантиметрах.");
      persist({
        ...info,
        name: fields.personName.value.trim(),
        sex: fields.sex.value,
        birth: fields.birth.value,
        height,
        extras: new FormData(form).getAll("extra"),
      });
    };
  }

  function editor(info, row = null, focus = "weight") {
    openSheet(row ? "Изменить замер" : "Новый замер");
    const form = document.createElement("form");
    form.innerHTML = `
 <label>Дата<input type="date" name="when" required max="${day()}"></label>
 <label for="kg">Вес, кг</label>
 <div class="controls">
 <button type="button" data-step="-0.1" aria-label="Минус 100 граммов">−</button>
 <input id="kg" name="weight" inputmode="decimal" placeholder="—">
 <button type="button" data-step="0.1" aria-label="Плюс 100 граммов">+</button>
 </div>
 <div class="flex">
 <button type="button" class="step" data-step="-0.5">−0,5 кг</button>
 <button type="button" class="step" data-step="0.5">+0,5 кг</button>
 </div>
 <button id="waistLink" class="link" type="button">＋ Добавить обхват талии</button>
 <div id="measureFields"></div>
 <p role="alert" id="measurementError"></p>
 <button class="primary">Сохранить замер</button>`;
    content.append(form);
    const fields = form.elements;
    fields.when.value = row?.date || day();
    const previous = info.rows.findLast((r) => r.values.weight)?.values.weight;
    const weight = fields.weight;
    if (previous && !row) weight.placeholder = format(previous);
    for (const key of ["waist", ...info.extras]) {
      const [name, unit] = metrics[key];
      const label = textNode("label", name + ", " + unit);
      const input = document.createElement("input");
      input.name = key;
      input.inputMode = "decimal";
      label.append(input);
      $("measureFields").append(label);
    }
    const keys = ["weight", "waist", ...info.extras];
    for (const key of keys) {
      const input = fields[key];
      if (row?.values[key]) input.value = format(row.values[key]);
      input.onfocus = () => input.select();
    }
    const waist = fields.waist.parentElement;
    waist.hidden = focus !== "waist" && !fields.waist.value;
    $("waistLink").hidden = !waist.hidden;
    $("waistLink").onclick = () => {
      waist.hidden = false;
      $("waistLink").hidden = true;
      fields.waist.focus();
    };
    for (const button of form.querySelectorAll("[data-step]")) {
      button.onclick = () => {
        const base = parseValue(weight) ?? previous ?? 0;
        if (!Number.isFinite(base)) return weight.focus();
        const value = Number((base + Number(button.dataset.step)).toFixed(2));
        if (validNumber("weight", value)) weight.value = format(value);
      };
    }
    if (row)
      action(
        content,
        "Удалить замер",
        () => {
          if (!confirm("Удалить все измерения за этот день, включая скрытые?"))
            return;
          persist({ ...info, rows: info.rows.filter((r) => r !== row) });
        },
        "plus danger",
      );
    form.onsubmit = (event) => {
      event.preventDefault();
      const date = fields.when.value;
      const values = { ...row?.values };
      const error = $("measurementError");
      for (const key of keys) {
        const value = parseValue(fields[key]);
        if (value === null) delete values[key];
        else if (validNumber(key, value)) values[key] = value;
        else {
          error.textContent =
            "Проверьте поле «" +
            metrics[key][0] +
            "». Укажите положительное число с точностью до сотых." +
            (key === "fat" ? " Максимум 100%." : "");
          fields[key].focus();
          return;
        }
      }
      if (!Object.keys(values).length) {
        error.textContent = "Укажите хотя бы один показатель.";
        return;
      }
      const old = info.rows.find((r) => r.date === date && r !== row);
      if (
        old &&
        !confirm(
          "За этот день уже есть замер. Объединить записи? Новые значения заменят совпадающие показатели.",
        )
      )
        return;
      const rows = info.rows.filter((r) => r !== row && r !== old);
      rows.push({ date, values: { ...old?.values, ...values } });
      rows.sort((a, b) => a.date.localeCompare(b.date));
      metric = keys.find((key) => values[key]) || "weight";
      persist({ ...info, rows });
    };
  }

  function historyRows(parent, info, records, visible) {
    for (const row of records) {
      const entry = action(
        parent,
        dateLabel(row.date),
        () => editor(info, row),
        "measurement",
      );
      const summary = visible
        .filter((k) => row.values[k])
        .map((k) => {
          const [label, unit] = metrics[k];
          return (
            (extras.includes(k) ? label + " " : "") +
            number(row.values[k]) +
            " " +
            unit
          );
        });
      entry.append(textNode("b", summary.join(" · ")));
      entry.insertAdjacentHTML("beforeend", icon("right"));
    }
  }

  function showIndices(info) {
    const box = document.createElement("details");
    box.className = "card";
    box.append(textNode("summary", "Расчётные показатели"));
    if (!info.height)
      box.append(
        textNode(
          "p",
          "Укажите рост в разделе «О себе» для расчёта показателей.",
        ),
      );
    else {
      for (const key of ["weight", "waist"]) {
        const latest = info.rows.findLast((r) => r.values[key]);
        const label = key === "weight" ? "ИМТ" : "Талия / рост";
        if (!latest) {
          box.append(
            textNode(
              "p",
              label +
                " — добавьте " +
                (key === "weight" ? "вес" : "обхват талии"),
            ),
          );
          continue;
        }
        const result =
          key === "weight"
            ? latest.values.weight / (info.height / 100) ** 2
            : latest.values.waist / info.height;
        box.append(
          textNode(
            "p",
            label + " · " + number(result) + " · " + dateLabel(latest.date),
          ),
        );
      }
    }
    $("indices").append(box);
  }

  let drawGraph;
  function render() {
    drawGraph = null;
    const info = data.profile || {
      name: "",
      birth: "",
      height: null,
      sex: "",
      extras: [],
      rows: [],
    };
    const visible = ["weight", "waist", ...info.extras];
    const records = info.rows
      .filter((row) => visible.some((k) => row.values[k]))
      .sort((a, b) => b.date.localeCompare(a.date));
    list.replaceChildren($("profile-view").content.cloneNode(true));
    $("person").textContent = info.name || "О себе";
    $("account").onclick = () => settings(info);
    $("empty").hidden = !!records.length;
    $("filled").hidden = !records.length;
    $("empty").querySelector(".badge").innerHTML = icon("scale");
    $("first").onclick = $("add").onclick = () => editor(info);
    if (!records.length) return;
    if (!visible.includes(metric) || !records.some((r) => r.values[metric]))
      metric = visible.find((k) => records.some((r) => r.values[k]));
    const [title, unit, symbol] = metrics[metric];
    const series = records.filter((r) => r.values[metric]).reverse();
    const current = series.at(-1);
    $("metricIcon").innerHTML = icon(symbol || "tape");
    $("metric").textContent = title;
    $("date").textContent = dateLabel(current.date);
    $("measure").textContent = number(current.values[metric]);
    $("measure").append(textNode("span", " " + unit));
    const cutoff = day(1 - period);
    const points = series.filter((r) => !period || r.date >= cutoff);
    if (points.length > 1) {
      const diff = current.values[metric] - points[0].values[metric];
      $("delta").textContent =
        (diff > 0 ? "+" : diff < 0 ? "−" : "") +
        number(Math.abs(diff)) +
        " " +
        unit +
        " за период";
    }
    for (const [days, label] of [
      [7, "7 дней"],
      [30, "Месяц"],
      [90, "3 мес."],
      [0, "Всё время"],
    ]) {
      const button = action(
        $("range"),
        label,
        () => {
          period = days;
          render();
        },
        period === days ? "on" : "",
      );
      button.setAttribute("aria-pressed", String(period === days));
    }
    drawGraph = () => plot(points, metric);
    drawGraph();
    for (const key of visible) {
      if (key === metric) continue;
      const [name, suffix, shape] = metrics[key];
      const recent = records.find((r) => r.values[key]);
      const button = action(
        $("others"),
        "",
        () => {
          if (!recent) return editor(info, null, key);
          metric = key;
          render();
          list.scrollTop = 0;
        },
        "metric-card card",
      );
      button.innerHTML =
        '<span class="badge">' +
        icon(shape || "tape") +
        '</span><span class="details">' +
        name +
        "<small>" +
        (recent ? dateLabel(recent.date) : "Добавить замер") +
        "</small></span><strong>" +
        (recent ? number(recent.values[key]) + " " + suffix : "＋") +
        "</strong>" +
        icon("right");
    }
    showIndices(info);
    historyRows($("rows"), info, records.slice(0, 3), visible);
    $("history").onclick = () => {
      openSheet("История замеров");
      historyRows(content, info, records, visible);
    };
  }
  $("account").insertAdjacentHTML("beforeend", icon("edit"));
  return { valid, render, decorateTab, redrawGraph: () => drawGraph?.() };
})();
