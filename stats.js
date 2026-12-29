let closeStats = null;
function showStats(exercise) {
  const priorView = Array.from(list.children);
  const scroll = list.scrollTop;
  const title = document.querySelector(".title");
  title.hidden = true;
  const view = document.createElement("div");
  view.className = "stats";
  view.innerHTML = `
    <div class="between"><button class="link" id="back">‹ Упражнения</button><button class="link" id="info">Как считаем?</button></div>
    <h1 id="name"></h1><p id="note"></p>
    <div class="between stat-actions"><button class="link" id="openHistory"></button><button id="frequency"></button></div>
    <section id="months" hidden></section>
    <div id="trend">
    <select id="mode" aria-label="Тип и способ учёта" hidden></select>
    <div id="metrics" class="bar" role="group" aria-label="Показатель"></div>
    <div class="between"><small id="total"></small><select id="set" aria-label="Какие подходы учитывать"></select></div>
    <section class="plot">
      <div class="between"><b id="metric"></b><small id="selected"></small></div>
      <div aria-live="polite"><span id="num"></span> <b id="unit"></b><span id="delta"></span></div>
      <div id="chart" role="slider" aria-label="Тренировка на графике" tabindex="0"></div>
      <div id="period" class="bar" role="group" aria-label="Период"></div>
    </section>
    <section id="detail" class="card">
      <div class="between"><button id="prev" class="arrow" aria-label="Предыдущая тренировка">‹</button><div id="date"></div><button id="next" class="arrow" aria-label="Следующая тренировка">›</button></div>
      <div id="times" hidden></div>
      <table id="sets"></table>
      <button id="cmp" class="link"></button>
    </section></div>`;
  list.replaceChildren(view);
  list.scrollTop = 0;
  const $ = (id) => view.querySelector("#" + id);
  $("back").onclick = () => {
    closeStats();
    title.hidden = false;
    list.replaceChildren(...priorView);
    list.scrollTop = scroll;
  };
  $("name").textContent = exercise.name;
  $("note").textContent = [exercise.group, exercise.mode]
    .filter(Boolean)
    .join(" · ");
  const workouts = [];
  for (const w of data.history) {
    const item = w.items.find((i) => i.id === exercise.id);
    if (item?.sets.length)
      workouts.push({
        date: new Date(w.start),
        mode: item.mode,
        sets: item.sets,
      });
  }
  workouts.sort((a, b) => a.date - b.date);
  const availableModes = new Set([
    exercise.mode,
    ...workouts.map((r) => r.mode),
  ]);
  let mode = exercise.mode,
    series = [],
    rows = [],
    points = [],
    selected;
  let scale = 10,
    metric = 0,
    setNumber = 0,
    period = 90,
    compare = false;
  const assistance = () => weightMode(mode) === "Противовес";
  const volumeAllowed = () =>
    ["Рабочий вес", "Вес снаряда", "Блины без грифа"].includes(mode);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const fmt = (n) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
  const date = (d, full = false) =>
    full
      ? d.toLocaleString("ru-RU", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : d.toLocaleDateString("ru-RU", {
          day: "2-digit",
          month: "2-digit",
          year:
            d.getFullYear() === new Date().getFullYear()
              ? undefined
              : "2-digit",
        });
  const plural = new Intl.PluralRules("ru");
  const countText = (n, forms) => n + " " + forms[plural.select(n)];
  const sessions = (n) =>
    countText(n, { one: "тренировка", few: "тренировки", many: "тренировок" });
  const setsN = (n) =>
    countText(n, { one: "подход", few: "подхода", many: "подходов" });
  function timeSummary(sets) {
    const seconds = sets.map((s) => s[1]);
    const total = sum(seconds);
    return [Math.round(total / seconds.length), Math.max(...seconds), total];
  }
  function measure(row) {
    const sets = setNumber
      ? row.sets.slice(setNumber - 1, setNumber)
      : row.sets;
    if (!sets.length) return null;
    if (metric === 2) {
      const rated = sets.filter((s) => effortScale(s) === scale);
      return rated.length ? sum(rated.map((s) => s[2])) / rated.length : null;
    }
    if (metric >= 4) return timeSummary(sets)[metric - 4];
    if (metric === 3) return sum(sets.map(([kg, reps]) => kg * reps));
    return sum(sets.map((s) => s[metric])) / (metric === 1 ? 1 : sets.length);
  }
  const metricValue = (n) => (metric >= 4 ? duration(n) : fmt(n));
  const unit = () =>
    metric >= 4 ? "мин:сек" : ["кг", "", "/ " + scale, "кг·повт."][metric];
  const label = () =>
    [
      assistance() ? "Помощь" : "Вес",
      "Повторы",
      "Трудность",
      "Объём",
      "Время",
      "Время",
      "Время",
    ][metric];
  $("info").onclick = () => {
    openSheet("Как считаем?");
    for (const [heading, body] of [
      [
        "Трудность",
        "Среднее по оценённым подходам каждой шкалы отдельно. В простом режиме используется шкала от 1 до 5. Старые оценки входят в шкалу 1–10, в ранних версиях они могли подставляться автоматически.",
      ],
      [
        "Время",
        "За занятие показываем среднее время подхода с округлением до секунды, самый длинный подход и сумму времени. При выборе номера показываем время одного подхода. Разные типы выполнения имеют отдельные графики.",
      ],
      [
        "Вес",
        "Среднее по записанным подходам за тренировку. Каждый подход учитывается одинаково. Для гравитрона вес означает помощь.",
      ],
      [
        "Повторы",
        "Сумма за тренировку. Повторы на каждую сторону не удваиваются.",
      ],
      [
        "Объём",
        "Сумма произведений веса и повторов каждого подхода. Показываем для рабочего веса, веса снаряда и блинов без грифа.",
      ],
      [
        "Динамика",
        "Точка — завершённая тренировка. Нажмите на неё, чтобы увидеть подходы. Разница рассчитана с предыдущей точкой периода. Если выбранного подхода нет, линия прерывается. Периоды — 30, 90, 180 или 365 дней либо вся история.",
      ],
      [
        "Частота",
        "Число завершённых тренировок с этим упражнением за календарный месяц по дате начала. Учитываются все типы выполнения. Отдельные карточки тренажёров считаются раздельно.",
      ],
    ])
      content.append(textNode("h3", heading), textNode("p", body));
  };
  function historyRows(parent, entries) {
    for (const r of entries.slice().reverse()) {
      const button = action(
        parent,
        date(r.date, true),
        () => {
          if (sheet.open) sheet.close();
          showFrequency(false);
          if (mode !== r.mode) configure(r.mode);
          if (measure(r) === null) {
            setNumber = 0;
            $("set").value = "0";
          }
          if (!inRange(r)) period = Infinity;
          selected = r;
          update();
          $("detail").scrollIntoView({ block: "nearest" });
        },
        "entry",
      );
      button.append(
        textNode(
          "small",
          r.mode +
            " · " +
            r.sets.map((set) => describeSet(r.mode, set)).join(" · "),
        ),
      );
    }
  }
  $("openHistory").textContent = "История (" + workouts.length + ")";
  $("openHistory").onclick = () => {
    openSheet("История упражнения");
    content.append(textNode("h3", exercise.name));
    if (!workouts.length)
      content.append(textNode("p", "Пока нет завершённых тренировок."));
    historyRows(content, workouts);
  };
  // Calendar months include zero counts. Future months are left blank.
  const now = new Date();
  const years = [
    ...new Set([
      now.getFullYear(),
      ...workouts.map((r) => r.date.getFullYear()),
    ]),
  ].sort((a, b) => b - a);
  let year = workouts.at(-1)?.date.getFullYear() ?? now.getFullYear();
  let month = workouts.at(-1)?.date.getMonth() ?? now.getMonth();
  function showFrequency(on) {
    $("trend").hidden = on;
    $("months").hidden = !on;
    $("frequency").textContent = on ? "← Динамика" : "Частота по месяцам";
    if (on) monthly();
    list.scrollTop = 0;
  }
  $("frequency").onclick = () => showFrequency($("months").hidden);
  function monthly() {
    const area = $("months");
    area.innerHTML =
      '<div class="card"><div class="between"><h2>Частота</h2><select aria-label="Год" id="year"></select></div><p id="yearTotal"></p><div id="bars"></div><small>Нажмите на месяц, чтобы увидеть тренировки.</small></div><section class="card" id="monthList"></section>';
    for (const y of years)
      $("year").add(new Option(String(y), String(y), false, y === year));
    const buckets = Array.from({ length: 12 }, () => []);
    const entries = workouts.filter((r) => r.date.getFullYear() === year);
    entries.forEach((r) => buckets[r.date.getMonth()].push(r));
    $("yearTotal").textContent = sessions(entries.length) + " за год";
    $("year").onchange = (e) => {
      year = +e.target.value;
      month =
        year === now.getFullYear()
          ? now.getMonth()
          : workouts
              .filter((r) => r.date.getFullYear() === year)
              .at(-1)
              .date.getMonth();
      monthly();
    };
    const max = Math.max(1, ...buckets.map((b) => b.length));
    function selectMonth(i) {
      month = i;
      Array.from($("bars").children).forEach((b, j) =>
        b.setAttribute("aria-pressed", i === j),
      );
      const box = $("monthList");
      box.replaceChildren(
        textNode("h3", months[i] + " · " + sessions(buckets[i].length)),
      );
      const heading = box.firstChild;
      heading.className = "between";
      const before = action(heading, "‹", () => selectMonth(i - 1), "arrow");
      heading.prepend(before);
      before.disabled = i === 0;
      before.ariaLabel = "Предыдущий месяц";
      const after = action(heading, "›", () => selectMonth(i + 1), "arrow");
      after.disabled = i === 11 || $("bars").children[i + 1].disabled;
      after.ariaLabel = "Следующий месяц";
      historyRows(box, buckets[i]);
      if (!buckets[i].length)
        box.append(textNode("p", "В этом месяце записей нет."));
    }
    const months =
      "Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split(
        " ",
      );
    buckets.forEach((b, i) => {
      const future =
        year === now.getFullYear() && i > now.getMonth() && !b.length;
      const button = action(
        $("bars"),
        future ? "—" : String(b.length),
        () => selectMonth(i),
        "month",
      );
      button.disabled = future;
      button.ariaLabel =
        months[i] + " · " + (future ? "ещё не наступил" : sessions(b.length));
      const bar = document.createElement("i");
      bar.style.height = (120 * b.length) / max + "px";
      button.append(bar, textNode("span", months[i].slice(0, 3)));
    });
    selectMonth(month);
  }
  const ranges = [
    [30, "Месяц"],
    [90, "3 мес."],
    [180, "6 мес."],
    [365, "Год"],
    [Infinity, "Всё время"],
  ];
  function inRange(r) {
    if (period === Infinity) return true;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - period + 1);
    return r.date >= start;
  }
  for (const value of availableModes) $("mode").add(new Option(value, value));
  $("mode").hidden = availableModes.size === 1;
  $("mode").onchange = (e) => configure(e.target.value);
  $("set").onchange = (e) => {
    setNumber = +e.target.value;
    update();
  };
  function configure(value) {
    mode = value;
    $("mode").value = mode;
    series = workouts.filter((r) => r.mode === mode);
    selected = null;
    setNumber = 0;
    metric = timed(mode) ? 4 : weighted(mode) ? 0 : 1;
    compare = false;
    if (series.length && !inRange(series.at(-1))) period = Infinity;
    $("set").replaceChildren(new Option("Все подходы", "0"));
    const max = series.reduce((n, r) => Math.max(n, r.sets.length), 0);
    for (let i = 1; i <= max; i++)
      $("set").add(new Option("Подход № " + i, String(i)));
    $("set").disabled = !max;
    update();
  }
  function metrics() {
    const names = [
      assistance() ? "Помощь" : "Вес",
      "Повторы",
      "Трудность",
      "Объём",
      setNumber ? "Время" : "Среднее",
      "Макс.",
      "Всего",
    ];
    const choices = timed(mode) ? (setNumber ? [4] : [4, 5, 6]) : [1];
    if (weighted(mode)) {
      if (timed(mode)) choices.push(0);
      else choices.unshift(0);
    }
    choices.push(2);
    if (volumeAllowed()) choices.push(3);
    if (!choices.includes(metric)) metric = choices[0];
    $("metrics").replaceChildren();
    $("metrics").classList.add("time-metrics");
    for (const i of choices) {
      for (const n of i === 2 ? availableScales() : [null]) {
        const button = action(
          $("metrics"),
          n ? "Трудность /" + n : names[i],
          () => {
            if (n) scale = n;
            metric = i;
            update();
          },
          "",
        );
        button.setAttribute(
          "aria-pressed",
          String(metric === i && (!n || n === scale)),
        );
      }
    }
  }
  function availableScales() {
    const scales = [5, 10].filter((n) =>
      series.some((r) => r.sets.some((s) => effortScale(s) === n)),
    );
    return scales.length ? scales : [data.effortMode === "simple" ? 5 : 10];
  }
  ranges.forEach(([days, title]) =>
    action(
      $("period"),
      title,
      () => {
        period = days;
        selected = null;
        update();
      },
      "",
    ),
  );
  function update() {
    if (!availableScales().includes(scale)) scale = availableScales()[0];
    rows = series.filter(inRange);
    points = rows.filter((r) => measure(r) !== null);
    if (!points.includes(selected)) selected = points.at(-1);
    metrics();
    Array.from($("period").children).forEach((b, i) =>
      b.setAttribute("aria-pressed", ranges[i][0] === period),
    );
    $("metric").textContent = setNumber
      ? label() + " · № " + setNumber
      : [
          assistance() ? "Средняя помощь" : "Средний вес",
          "Всего повторов",
          "Средняя трудность",
          "Объём за занятие",
          "Среднее время подхода",
          "Максимальное время",
          "Время за тренировку",
        ][metric];
    $("total").textContent = setNumber
      ? "С подходом № " +
        setNumber +
        " · " +
        points.length +
        " из " +
        rows.length +
        " тренировок"
      : sessions(rows.length) +
        "  ·  " +
        setsN(sum(rows.map((r) => r.sets.length)));

    if (metric === 2 && !setNumber) {
      const all = rows.flatMap((r) => r.sets);
      $("total").textContent =
        "Оценено по шкале 1–" +
        scale +
        " · " +
        all.filter((s) => effortScale(s) === scale).length +
        " из " +
        all.length;
    }
    $("detail").hidden = !selected;
    draw();
  }
  function draw() {
    const j = points.indexOf(selected),
      prior = points[j - 1];
    $("selected").textContent = selected ? date(selected.date) : "";
    $("num").textContent = selected ? metricValue(measure(selected)) : "—";
    $("unit").textContent = selected ? unit() : "";
    const diff = prior
      ? Math.round((measure(selected) - measure(prior)) * 100) / 100
      : 0;
    $("delta").textContent = prior
      ? (diff > 0 ? "+" : diff < 0 ? "−" : "") +
        metricValue(Math.abs(diff)) +
        (metric === 0 ? " кг" : "") +
        " с " +
        date(prior.date)
      : "";
    graph();
    if (!selected) return;
    $("date").innerHTML =
      "<h2>" +
      date(selected.date, true) +
      "</h2><small>" +
      setsN(selected.sets.length) +
      "</small>";
    $("times").hidden = !timed(mode) || !!setNumber;
    if (!$("times").hidden) {
      $("times").replaceChildren(
        ...timeSummary(selected.sets).map((value, i) => {
          const cell = textNode("div", duration(value));
          cell.append(textNode("small", ["Среднее", "Максимум", "Всего"][i]));
          return cell;
        }),
      );
    }
    $("prev").disabled = !prior;
    $("next").disabled = j === points.length - 1;
    const prev = series[series.indexOf(selected) - 1];
    $("cmp").hidden = !prev;
    const comparing = compare && prev;
    $("cmp").textContent = comparing
      ? "Скрыть сравнение"
      : "Сравнить с " + (prev ? date(prev.date) : "");
    $("cmp").setAttribute("aria-pressed", String(!!comparing));
    let html =
      "<thead><tr><th>№</th>" +
      (weighted(mode)
        ? "<th>" + (assistance() ? "Помощь" : "Вес") + ", кг</th>"
        : "") +
      "<th>" +
      (timed(mode) ? "Время" : "Повторы") +
      "</th><th>Трудность</th></tr></thead><tbody>";
    for (
      let i = 0;
      i < Math.max(selected.sets.length, comparing ? prev.sets.length : 0);
      i++
    ) {
      const val = (r, c) =>
        r.sets[i]
          ? c === 2
            ? effortNumber(r.sets[i])
            : (timed(mode) && c === 1 ? duration : format)(r.sets[i][c])
          : "—";
      html +=
        '<tr class="' +
        (setNumber === i + 1 ? "selected" : "") +
        '"><td>' +
        (i + 1) +
        "</td>" +
        (weighted(mode) ? [0, 1, 2] : [1, 2])
          .map(
            (c) =>
              "<td>" +
              val(selected, c) +
              (comparing ? "<small>" + val(prev, c) + "</small>" : "") +
              "</td>",
          )
          .join("") +
        "</tr>";
    }
    $("sets").innerHTML = html + "</tbody>";
    $("date").querySelector("small").textContent = comparing
      ? "Вторая строка — " + date(prev.date)
      : setsN(selected.sets.length);
  }
  $("cmp").onclick = () => {
    compare = !compare;
    draw();
  };
  function move(by) {
    const r = points[points.indexOf(selected) + by];
    if (r) {
      selected = r;
      draw();
    }
  }
  $("prev").onclick = () => move(-1);
  $("next").onclick = () => move(1);
  const chart = $("chart");
  let coords = [];
  function graph() {
    const w = chart.clientWidth,
      h = chart.clientHeight,
      top = 11,
      bottom = h - 27,
      end = w - 9;
    if (!w) return;
    coords = [];
    chart.setAttribute("aria-valuemin", 1);
    chart.setAttribute("aria-valuemax", Math.max(1, points.length));
    chart.setAttribute(
      "aria-valuenow",
      Math.max(1, points.indexOf(selected) + 1),
    );
    chart.setAttribute(
      "aria-valuetext",
      selected
        ? date(selected.date, true) +
            " · " +
            metricValue(measure(selected)) +
            " " +
            unit()
        : "Нет записей",
    );
    if (!points.length) {
      chart.innerHTML =
        '<div style="display:grid;place-items:center;height:100%;text-align:center;font-size:14px">' +
        (!series.length
          ? workouts.length
            ? "Нет записей с этим способом учёта. Выберите другой."
            : "График появится после первой тренировки"
          : !rows.length
            ? "За этот период записей нет.<br>Выберите другой период."
            : metric === 2
              ? "Нет оценок по этой шкале за выбранный период"
              : "Нет подхода № " +
                setNumber +
                " за период.<br>Выберите «Все подходы».") +
        "</div>";
      return;
    }
    const vals = points.map(measure),
      lo = Math.min(...vals),
      hi = Math.max(...vals),
      span = rows.at(-1).date - rows[0].date,
      left = Math.max(39, metricValue(hi).length * 7 + 6);
    const x = (r) =>
      span
        ? left + ((r.date - rows[0].date) / span) * (end - left)
        : (left + end) / 2;
    const y = (n) =>
      hi === lo
        ? (top + bottom) / 2
        : top + ((hi - n) / (hi - lo)) * (bottom - top);
    const txt = (x, y, t, align = "start") =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      align +
      '" fill="currentColor" font-size="11.5">' +
      t +
      "</text>";
    let svg =
      '<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs>';
    for (const v of hi === lo
      ? [hi]
      : metric >= 4 && hi - lo === 1
        ? [lo, hi]
        : [lo, metric >= 4 ? Math.round((lo + hi) / 2) : (lo + hi) / 2, hi]) {
      svg +=
        '<path stroke="currentColor" stroke-opacity=".23" stroke-dasharray="3 5" d="M' +
        left +
        " " +
        y(v) +
        " H" +
        end +
        '"/>' +
        txt(0, y(v) + 4, metricValue(v));
    }
    let segment = [];
    function finish() {
      if (segment.length > 1) {
        const path = "M" + segment.map((p) => p.join(" ")).join(" L");
        svg +=
          '<path d="' +
          path +
          " V" +
          (bottom + 6) +
          " H" +
          segment[0][0] +
          ' Z" fill="url(#fade)"/><path d="' +
          path +
          '" stroke="currentColor" stroke-width="2.5" fill="none"/>';
      }
      segment = [];
    }
    for (const r of rows) {
      if (measure(r) == null) {
        finish();
        svg += txt(x(r), bottom - 4, "–", "middle");
        continue;
      }
      const xy = [x(r), y(measure(r))];
      segment.push(xy);
      coords.push([xy[0], r]);
    }
    finish();
    svg +=
      '<path stroke="currentColor" stroke-opacity=".6" stroke-dasharray="3 4" d="M' +
      x(selected) +
      " " +
      top +
      " V" +
      (bottom + 6) +
      '"/>';
    for (const r of points) {
      const active = r === selected;
      svg +=
        '<circle cx="' +
        x(r) +
        '" cy="' +
        y(measure(r)) +
        '" r="' +
        (active ? 6 : 3.3) +
        '" fill="' +
        (active ? "var(--point)" : "currentColor") +
        '" stroke="currentColor" stroke-width="' +
        (active ? 2 : 0) +
        '"/>';
    }
    if (span) {
      svg +=
        txt(left - 4, h - 3, date(rows[0].date)) +
        txt(end + 6, h - 3, date(rows.at(-1).date), "end");
      const mid = rows.find(
        (r) => Math.abs((x(r) - left) / (end - left) - 0.5) < 0.14,
      );
      if (mid && end - left > 240 && period !== Infinity)
        svg += txt(x(mid), h - 3, date(mid.date), "middle");
    } else
      svg += txt(x(selected), h - 3, "Одна тренировка за период", "middle");
    chart.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 ' +
      w +
      " " +
      h +
      '">' +
      svg +
      "</svg>";
  }
  function choosePoint(e) {
    if (!coords.length) return;
    const target = e.clientX - chart.getBoundingClientRect().left;
    selected = coords.reduce((a, b) =>
      Math.abs(a[0] - target) < Math.abs(b[0] - target) ? a : b,
    )[1];
    draw();
  }
  chart.onpointerdown = (e) => chart.setPointerCapture(e.pointerId);
  chart.onpointerup = choosePoint;
  chart.onpointermove = (e) => {
    if (chart.hasPointerCapture(e.pointerId)) choosePoint(e);
  };
  chart.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowLeft" ? -1 : 1);
    }
  };

  $("frequency").textContent = "Частота по месяцам";
  configure(mode);
  const observer = new ResizeObserver(() => {
    if (chart.clientWidth) graph();
  });
  observer.observe(chart);
  closeStats = () => {
    observer.disconnect();
    closeStats = null;
  };
}
