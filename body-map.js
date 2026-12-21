// Local calendar days keep the period stable across daylight saving changes.
function calendarDay(time) {
  const d = new Date(time);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

function bodyMap() {
  const root = document.createElement("div");
  root.className = "body-map";
  root.innerHTML = `<div class="left">
<div class="tabs" id="modes" role="group" aria-label="Показатель"><button>Подходы</button><button>Тренировки</button><button>Давность</button></div>
<section class="panel" id="map">
<div class="line"><select id="period" class="time" aria-label="Период"><option value="0">Последняя</option><option value="7">7 дней</option><option value="30">30 дней</option><option value="90">90 дней</option></select><div id="counts"></div></div>
<div class="figures" id="figures"><div class="figure" id="front"></div><div class="figure" id="rear"></div></div>
<div class="views" role="group" aria-label="Ракурс" id="views"><button>Спереди</button><button>Оба вида</button><button>Сзади</button></div>
<div id="legend" class="legend"></div>
<p id="hint">Нажмите на мышцу или выберите её в списке</p><button id="info" class="link">Как считаем?</button></section>
</div>
<aside>
<section id="detail" class="panel" aria-live="polite"></section>
<section id="groups" class="panel"><div class="line"><h2>Группы мышц</h2><span class="label" id="unit"></span></div><div id="ranks"></div><div id="other"></div></section>
</aside>
`;
  list.append(root);
  const $ = (id) => root.querySelector("#" + id);
  const names = [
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
    "Без группы",
  ];
  const escapeText = (value) => textNode("span", value).innerHTML;
  const shape =
    "M100 6 Q80 5 80 28 L82 38 Q81 43 90 52 L89 62 Q80 69 65 72 C51 73 43 80 42 100 Q35 119 35 132 L31 146 Q23 154 20 176 L13 202 L7 211 L3 225 Q3 229 9 221 L8 234 Q9 242 16 237 L23 222 L23 206 L39 175 Q44 164 45 152 Q52 145 59 120 L62 115 L69 153 L68 173 Q61 184 60 201 Q53 222 55 246 Q55 260 63 286 L64 305 Q61 314 64 327 Q58 349 64 369 L70 400 L68 409 L57 423 Q55 431 69 430 L85 427 Q91 425 87 411 L85 398 L90 354 Q94 341 89 324 L91 303 L96 271 L98 243 L100 225";
  const front = [
    [4, "M60 74 Q42 76 42 104 Q52 99 59 94 L68 76Z"],
    [0, "M98 82 C86 77 77 75 69 77 L58 98 Q72 116 96 107 Q101 105 98 82Z"],
    [5, "M56 101 Q40 106 36 139 Q36 149 45 141 Q56 127 56 101Z"],
    [7, "M33 147 Q23 157 20 178 L14 202 L22 204 Q34 177 43 154Z"],
    [7, "M35 154 Q28 172 22 193"],
    [8, "M81 112 L97 111 L98 126 L81 125Z"],
    [8, "M81 127 L98 128 L98 142 L82 140Z"],
    [8, "M82 142 L98 144 L98 159 L84 155Z"],
    [8, "M84 157 L98 161 L98 190 Q89 182 84 157Z"],
    [8, "M63 106 L79 113 L78 138 L69 132Z"],
    [8, "M70 135 L79 141 L83 160 L69 151Z"],
    [8, "M70 155 L83 164 L94 188 L68 171Z"],
    [2, "M66 192 Q51 221 58 256 L68 287 Q70 256 73 239 Q73 214 66 192Z"],
    [2, "M68 193 Q80 204 85 231 L78 284 Q68 258 75 236Z"],
    [2, "M90 224 L97 231 Q95 268 87 294 Q74 293 82 268Z"],
    [2, "M73 198 L98 221 L96 245 L87 231Z"],
    [9, "M64 327 Q57 345 68 377 L74 394 L70 343Z"],
    [9, "M87 323 Q96 338 86 374 L82 398 L81 352Z"],
  ];
  const rear = [
    [1, "M90 56 L98 61 L98 109 Q88 87 65 74 Q80 69 90 56Z"],
    [4, "M61 74 Q42 76 42 103 L58 94 L73 85Z"],
    [1, "M60 95 L75 86 Q90 94 96 114 Q74 115 60 95Z"],
    [1, "M60 99 Q78 117 97 117 L98 156 Q77 144 69 128Z"],
    [1, "M70 134 Q81 149 91 151 L98 176 Q79 171 70 166Z"],
    [6, "M43 105 L58 97 Q58 118 46 145 L37 139Z"],
    [6, "M52 107 L44 125 L43 133"],
    [7, "M33 146 L44 154 Q39 174 22 204 L14 202 L22 166Z"],
    [7, "M39 157 L27 176 L22 193"],
    [3, "M67 176 Q85 166 98 182 L98 211 Q91 227 62 215 Q56 200 67 176Z"],
    [2, "M60 216 Q53 237 60 266 L70 295 Q78 271 74 223Z"],
    [2, "M76 224 Q86 226 97 218 Q98 246 88 284 L83 294 L77 264Z"],
    [9, "M68 321 Q55 348 71 368 Q78 368 77 344 L74 326Z"],
    [9, "M82 320 Q96 338 87 362 Q85 371 79 370 L79 343Z"],
  ];
  function body(back) {
    let paths = (back ? rear : front)
      .map(
        ([id, d]) =>
          '<path data-id="' +
          id +
          '" class="muscle" d="' +
          d +
          '"><title>' +
          names[id] +
          "</title></path>",
      )
      .join("");
    let half = '<path class="base" d="' + shape + 'Z" stroke="none"/>' + paths;
    const face = back ? "M83 39 Q100 47 117 39" : "M89 51 Q100 61 111 51";
    return (
      '<svg viewBox="0 0 200 438" role="img" aria-label="' +
      (back ? "Мышцы сзади" : "Мышцы спереди") +
      '"><ellipse cx="100" cy="429" rx="54" ry="5" fill="var(--line)"/><g>' +
      half +
      '</g><g transform="translate(200 0) scale(-1 1)">' +
      half +
      '</g><path d="' +
      face +
      '" stroke="var(--edge-body)" fill="none"/></svg>'
    );
  }
  $("front").innerHTML = body(false);
  $("rear").innerHTML = body(true);

  const today = calendarDay(Date.now());
  const libraryById = new Map(data.library.map((e) => [e.id, e]));
  const logs = data.history
    .slice()
    .sort((a, b) => b.start - a.start)
    .flatMap(({ start, items }, i) =>
      items
        .filter((item) => item.sets.length)
        .map((item) => {
          const current = libraryById.get(item.id);
          const exercise = current ?? item;
          const groups = muscleGroups(exercise).map((name) => {
            if (!names.includes(name)) names.push(name);
            return names.indexOf(name);
          });
          return {
            id: item.id,
            name: exercise.name,
            groups: groups.length ? groups : [11],
            unit: item.mode,
            day: today - calendarDay(start),
            start,
            i,
            sets: item.sets,
            current: !!current,
          };
        }),
    );
  let mode = 0,
    period = 7,
    selected,
    side = 1,
    rows,
    stats,
    limits;
  const fmtDay = (time) =>
    new Date(time).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
    });
  const plural = new Intl.PluralRules("ru");
  const word = (n, a, b, c) =>
    n + " " + { one: a, few: b, many: c }[plural.select(n)];
  const sets = (n) => word(n, "подход", "подхода", "подходов"),
    sessions = (n) => word(n, "тренировка", "тренировки", "тренировок"),
    ago = (n) =>
      n === null
        ? "нет данных"
        : n === 0
          ? "сегодня"
          : n === 1
            ? "вчера"
            : word(n, "день", "дня", "дней") + " назад";
  const count = (entries) => entries.reduce((n, r) => n + r.sets.length, 0);
  const unique = (entries) => new Set(entries.map((r) => r.i)).size;
  function summary(entries) {
    const total = count(entries),
      visits = unique(entries),
      last = entries.length ? entries[0].day : null;
    return { entries, total, visits, last, value: [total, visits, last][mode] };
  }
  function level(s) {
    if (!s.total) return 0;
    if (mode === 2)
      return s.last <= 2 ? 4 : s.last <= 4 ? 3 : s.last <= 7 ? 2 : 1;
    return 1 + limits.filter((n) => s.value >= n).length;
  }
  const color = (s) => "var(--c" + level(s) + ")";
  function short(s) {
    return mode !== 2 ? s.value : s.last === null ? "—" : s.last + " дн.";
  }
  function long(s) {
    return mode === 0
      ? sets(s.total)
      : mode === 1
        ? sessions(s.visits)
        : ago(s.last);
  }
  function view(n) {
    side = n;
    $("front").hidden = n === 2;
    $("rear").hidden = n === 0;
    $("figures").classList.toggle("zoom", n !== 1);
    Array.from($("views").children).forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === n)),
    );
  }
  function select(id, fromList = false) {
    selected = id;
    if (
      id < 10 &&
      ((side === 2 && [0, 5, 8].includes(id)) ||
        (side === 0 && [1, 3, 6].includes(id)))
    )
      view(side === 2 ? 0 : 2);
    paint();
    if (fromList) {
      $("detail")
        .querySelector(".feature")
        .scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      const bottom = $("detail")
        .querySelector(".feature")
        .getBoundingClientRect().bottom;
      const edge = list.getBoundingClientRect().bottom;
      if (bottom > edge)
        list.scrollBy({ top: bottom - edge + 14, behavior: "smooth" });
    }
  }
  function calculate() {
    rows = logs.filter((r) =>
      period === 0 ? r.i === 0 : r.day >= 0 && r.day < period,
    );
    stats = names.map((_, id) =>
      summary(rows.filter((r) => r.groups.includes(id))),
    );
    if (selected === undefined || (selected >= 10 && !stats[selected].total)) {
      selected = stats.reduce(
        (best, s, id) => (s.total > stats[best].total ? id : best),
        0,
      );
    }
    limits = (
      mode === 0
        ? { 0: [2, 4, 7], 7: [4, 7, 10], 30: [10, 20, 30], 90: [25, 50, 75] }
        : { 0: [2, 3, 4], 7: [2, 3, 4], 30: [3, 5, 7], 90: [6, 12, 18] }
    )[period];
    $("counts").textContent =
      sessions(unique(rows)) + " · " + sets(count(rows));
    $("counts").title = rows.length
      ? fmtDay(rows.at(-1).start) + " — " + fmtDay(rows[0].start)
      : "";
    Array.from($("modes").children).forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i === mode)),
    );
    const [a, b, c] = limits,
      range = (l, h) => (l === h ? String(l) : l + "–" + h);
    let labels =
      mode === 2
        ? ["Нет", "8+ дн.", "5–7", "3–4", "0–2"]
        : ["0", range(1, a - 1), range(a, b - 1), range(b, c - 1), c + "+"];
    $("legend").innerHTML = labels
      .map(
        (v, i) =>
          '<span class="swatch"><i style="background:var(--c' +
          i +
          ')"></i>' +
          v +
          "</span>",
      )
      .join("");
    $("unit").textContent = ["Подходы", "Занятия", "Давность"][mode];
    $("hint").textContent =
      mode === 2
        ? "Справа на шкале — недавние занятия. «Нет» — без записей за период."
        : "Нажмите на мышцу или выберите её в списке";
    paint();
  }
  function paint() {
    root.querySelectorAll(".muscle").forEach((path) => {
      const id = +path.dataset.id,
        s = stats[id];
      path.style.fill = color(s);
      path.classList.toggle("active", id === selected);
      path.querySelector("title").textContent = names[id] + " · " + long(s);
    });
    const s = stats[selected];
    const facts = [
      [s.total, "Подходы"],
      [s.visits, "Занятия"],
      [s.last === null ? "—" : s.last + " дн.", "Давность"],
    ];
    $("detail").innerHTML =
      '<div class="feature"><div class="line"><h2>' +
      escapeText(names[selected]) +
      '</h2><button id="allGroups">Все группы ↓</button></div><div class="facts">' +
      facts
        .map(
          ([n, title], i) =>
            '<div class="' +
            (mode === i ? "main" : "") +
            '"><strong>' +
            n +
            "</strong><small>" +
            title +
            "</small></div>",
        )
        .join("") +
      '</div></div><div id="exercises"></div>';
    $("allGroups").onclick = () =>
      $("groups").scrollIntoView({ behavior: "smooth" });
    if (!logs.length)
      $("exercises").innerHTML =
        "<p>Здесь появятся данные после завершения первой тренировки.</p>";
    else if (!s.total)
      $("exercises").innerHTML =
        "<p>За этот период записей нет. Попробуйте выбрать другой период.</p>";
    const ids = Array.from(new Set(s.entries.map((r) => r.id)));
    const groups = ids.map((id) =>
      summary(s.entries.filter((r) => r.id === id)),
    );
    groups.sort((a, b) => (mode === 2 ? a.last - b.last : b.value - a.value));
    for (const group of groups) {
      const r = group.entries[0],
        button = document.createElement("button");
      button.className = "map-entry";
      button.innerHTML =
        "<span>" +
        escapeText(r.name) +
        "<small>" +
        fmtDay(r.start) +
        " · " +
        (mode === 1 ? sets(group.total) : sessions(group.visits)) +
        "</small></span><b>" +
        short(group) +
        '</b><span class="chev">›</span>';
      button.onclick = () => exercise(group);
      $("exercises").append(button);
    }
    const sorted = stats
      .map((s, i) => i)
      .filter((i) => i < 10 || stats[i].total);
    sorted.sort((a, b) =>
      mode === 2
        ? (stats[a].last ?? Infinity) - (stats[b].last ?? Infinity)
        : stats[b].value - stats[a].value,
    );
    const high = Math.max(1, ...stats.map((s) => s.value || 0));
    $("ranks").replaceChildren();
    for (const id of sorted) {
      const t = stats[id],
        button = document.createElement("button");
      button.className = "rank";
      button.setAttribute("aria-pressed", String(id === selected));
      button.setAttribute("aria-label", names[id] + " · " + long(t));
      const percent = mode === 2 ? level(t) * 25 : (t.value * 100) / high;
      button.innerHTML =
        "<span>" +
        escapeText(names[id]) +
        '</span><span class="track"><i style="width:' +
        percent +
        "%;background:" +
        color(t) +
        '"></i></span><b>' +
        short(t) +
        "</b>";
      button.onclick = () => select(id, true);
      $("ranks").append(button);
    }
    $("other").innerHTML = stats.slice(10).some((t) => t.total)
      ? "«Всё тело», свои названия и записи без группы показываются только в списке."
      : "";
  }

  function dialog(title, html) {
    openSheet(title);
    content.innerHTML = html;
  }
  function exercise(s) {
    const r = s.entries[0];
    dialog(
      r.name,
      "<p>" +
        sets(s.total) +
        " · " +
        sessions(s.visits) +
        "</p>" +
        s.entries
          .map(
            (row) =>
              '<div class="map-session"><b>' +
              date(row.start) +
              "</b><small>" +
              escapeText(row.unit) +
              " · " +
              (row.current ? "Карточка" : "Запись тренировки") +
              " · " +
              row.groups.map((i) => escapeText(names[i])).join(", ") +
              "</small>" +
              row.sets
                .map(
                  ([w, n, d], j) =>
                    '<p class="between"><small>№ ' +
                    (j + 1) +
                    "</small><b>" +
                    format(w) +
                    " кг × " +
                    n +
                    "</b><small>Трудность " +
                    d +
                    "/10</small></p>",
                )
                .join("") +
              "</div>",
          )
          .join(""),
    );
  }
  $("info").onclick = () =>
    dialog(
      "Как читается карта",
      "<p>Учитываем завершённые тренировки по дате начала. Периоды в днях включают сегодня. Изменения групп в библиотеке действуют и на прошлые занятия.</p>" +
        [
          [
            "Подходы",
            "Каждый записанный подход учитываем один раз в каждой отмеченной группе. Три подхода жима дают три для груди и три для трицепса. В общем счётчике остаётся три.",
          ],
          [
            "Тренировки",
            "Считаем занятия с группой. Несколько упражнений на спину в один день в рамках одной тренировки дают одно занятие.",
          ],
          [
            "Давность",
            "Число дней с последней тренировки группы в выбранном периоде. Чем ближе цвет к правому краю шкалы, тем свежее запись. Прочерк означает отсутствие данных за период.",
          ],
          [
            "Цвет",
            "Шкала подходов и занятий меняется вместе с периодом. Это диапазоны для отображения, а не нормы нагрузки. Цвет не учитывает вес, трудность и физиологическое восстановление.",
          ],
          [
            "Распределение",
            "Берём группы из карточки упражнения. Если она недоступна, используем запись из тренировки. Общую группу «Ноги» показываем с обеих сторон бедра. Левую и правую стороны не разделяем. Коэффициенты участия мышц не применяем.",
          ],
          [
            "За пределами схемы",
            "«Всё тело», собственные названия и упражнения без группы остаются в списке. Мы не распределяем их автоматически по силуэту.",
          ],
        ]
          .map(([t, p]) => "<h3>" + t + "</h3><p>" + p + "</p>")
          .join(""),
    );
  $("period").value = "7";
  $("period").onchange = (e) => {
    period = +e.target.value;
    calculate();
  };
  Array.from($("modes").children).forEach(
    (b, i) =>
      (b.onclick = () => {
        mode = i;
        calculate();
      }),
  );
  Array.from($("views").children).forEach(
    (b, i) => (b.onclick = () => view(i)),
  );
  $("figures").onclick = (e) => {
    const path = e.target.closest(".muscle");
    if (path) select(+path.dataset.id);
  };
  view(1);
  calculate();
}
