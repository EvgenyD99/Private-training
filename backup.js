const backups = (() => {
  const tracking = "forma.backup";
  const defaults = () => ({
    frequency: "3",
    count: 0,
    last: null,
    changed: false,
    since: Date.now(),
  });
  function read() {
    try {
      return { ...defaults(), ...JSON.parse(localStorage.getItem(tracking)) };
    } catch {
      return defaults();
    }
  }
  function write(s) {
    try {
      localStorage.setItem(tracking, JSON.stringify(s));
    } catch {
      alert(
        "Не удалось сохранить настройки напоминания. Проверьте свободное место.",
      );
    }
  }
  function track(reason) {
    const s = read();
    if (reason === "restore")
      return write({ ...defaults(), frequency: s.frequency, changed: true });
    if (reason === "finished") {
      s.count++;
      s.paused = false;
    }
    s.changed = true;
    write(s);
  }
  function due(s) {
    return (
      !s.paused &&
      s.changed &&
      (s.frequency === "week"
        ? Date.now() - s.since >= 604800000
        : s.frequency !== "off" && s.count >= Number(s.frequency))
    );
  }
  function request() {
    if (localStorage.getItem(key) !== snapshot)
      return alert("Дневник изменён в другой вкладке. Обновите страницу.");
    const now = Date.now();
    download(
      JSON.stringify(
        {
          ...data,
          exportedAt: now,
          setFields: ["weightKg", "repetitions", "effort", "scale"],
          timedSetFields: ["weightKg", "durationSeconds", "effort", "scale"],
          effortGuide:
            "3 fields: legacy 1-10, confirmation unknown. 4 fields: explicit value and scale (5 or 10), null/null if skipped. Average separately.",
          timedModes: [types[2], ...modes.map((m) => timedPrefix + m)],
        },
        null,
        2,
      ),
    );
    write({
      ...defaults(),
      frequency: read().frequency,
      last: now,
      since: now,
    });
    if (page === 3) navigate(3);
    return true;
  }
  function status(s) {
    return (
      (s.last
        ? "Последний запрос скачивания · " +
          date(s.last) +
          (s.changed
            ? ". С тех пор есть изменения."
            : ". С тех пор изменений нет.")
        : "Дата скачивания неизвестна.") +
      " Завершено тренировок " +
      (s.last ? "после запроса" : "с начала отсчёта") +
      " — " +
      s.count +
      "."
    );
  }
  function remind() {
    const s = read();
    if (!due(s)) return;
    openSheet("Пора сохранить дневник");
    content.append(
      textNode("p", status(s)),
      textNode(
        "p",
        "Данные хранятся в этом браузере. После скачивания проверьте файл в загрузках.",
      ),
    );
    action(
      content,
      "Скачать копию JSON",
      () => {
        if (request()) sheet.close();
      },
      "primary",
    );
    action(content, "До следующей тренировки", () => {
      write({ ...s, paused: true });
      sheet.close();
    });
    action(
      content,
      "Настроить напоминания",
      () => {
        sheet.close();
        navigate(3);
      },
      "link",
    );
  }
  function compare(file, name) {
    openSheet("Проверка копии");
    const panel = textNode("div", "");
    panel.className = "backup-panel";
    content.append(panel);
    const stamp =
      Number.isFinite(new Date(file.exportedAt).getTime()) &&
      Number.isInteger(file.exportedAt)
        ? file.exportedAt
        : null;
    panel.append(
      textNode("b", name),
      textNode(
        "small",
        stamp ? "Копия создана · " + date(stamp) : "Дата создания неизвестна",
      ),
    );
    const { version, library, history, profile, active, effortMode } = file;
    const candidate = upgradeDiary({
      version,
      plans: file.plans,
      library,
      history,
      profile,
      active,
      effortMode,
    });
    const last = (d) => d.history.reduce((t, w) => Math.max(t, w.start), 0);
    for (const [title, d] of [
      ["Сейчас", data],
      ["В файле", candidate],
    ]) {
      panel.append(
        textNode("h3", title),
        textNode(
          "p",
          "Тренировок — " +
            d.history.length +
            " · Упражнений в библиотеке — " +
            d.library.length +
            " · Планов — " +
            d.plans.length +
            " · Дней с замерами — " +
            (d.profile?.rows.length || 0),
        ),
        textNode(
          "small",
          "Последняя тренировка · " +
            (last(d) ? date(last(d)) : "нет") +
            " · Текущая · " +
            (d.active ? "есть" : "нет"),
        ),
      );
    }
    const workouts = new Set(history.map((w) => JSON.stringify(w)));
    const missing = data.history.filter(
      (w) => !workouts.has(JSON.stringify(w)),
    ).length;
    if (
      last(data) > last(candidate) ||
      (stamp && stamp < read().last && missing) ||
      (stamp &&
        data.history.some((w) => Math.max(w.end, w.editedAt || 0) > stamp))
    )
      panel.append(
        textNode("b", "Внимание! Копия старее записей на устройстве."),
      );
    if (missing)
      panel.append(
        textNode(
          "b",
          "Тренировок, которые отсутствуют или отличаются в файле — " +
            missing +
            ".",
        ),
      );
    if (data.effortMode !== candidate.effortMode)
      panel.append(textNode("b", "Режим оценки трудности изменится."));
    if (data.active)
      panel.append(
        textNode(
          "b",
          "Текущая тренировка на устройстве будет заменена или удалена.",
        ),
      );
    if (JSON.stringify(data.profile) !== JSON.stringify(profile))
      panel.append(
        textNode(
          "b",
          profile
            ? "Профиль или замеры отличаются."
            : "В файле нет профиля. Текущие замеры будут удалены.",
        ),
      );
    if (JSON.stringify(data.plans) !== JSON.stringify(candidate.plans))
      panel.append(
        textNode(
          "b",
          "Планы отличаются. При восстановлении текущие планы будут заменены планами из файла.",
        ),
      );
    if (JSON.stringify(data.library) !== JSON.stringify(library))
      panel.append(textNode("b", "Библиотеки упражнений отличаются."));
    panel.append(
      textNode(
        "p",
        "Формат проверен. Данные пока не изменены. Восстановление полностью заменит дневник без объединения и отмены.",
      ),
    );
    action(panel, "Скачать текущий дневник", () => {
      if (request())
        panel.querySelector(".feedback").textContent =
          "Проверьте файл в загрузках перед заменой.";
    });
    const hint = textNode("small", "");
    hint.className = "feedback";
    panel.append(hint);
    const label = textNode("label", "Подтверждаю полную замену данных");
    label.className = "consent";
    const check = document.createElement("input");
    check.type = "checkbox";
    label.prepend(check);
    panel.append(label);
    const accept = action(
      panel,
      "Заменить дневник",
      () => {
        if (!check.checked || !save(candidate, "restore")) return;
        sheet.close();
        navigate(0);
      },
      "primary danger",
    );
    accept.disabled = true;
    check.onchange = () => (accept.disabled = !check.checked);
    action(panel, "Закрыть без изменений", () => sheet.close());
  }
  function render() {
    const s = read(),
      box = card();
    box.classList.add("backup-panel");
    box.append(
      textNode("h3", "Резервная копия"),
      textNode("p", status(s)),
      textNode(
        "small",
        "Дневник хранится только в этом браузере. Запрос скачивания не гарантирует сохранение файла. Проверьте загрузки.",
      ),
    );
    action(box, "Скачать копию JSON", request, "primary");
    const label = textNode("label", "Напоминания");
    const select = document.createElement("select");
    for (const [v, t] of [
      ["1", "После каждой тренировки"],
      ["3", "Каждые 3 тренировки"],
      ["week", "Раз в неделю"],
      ["off", "Выключены"],
    ])
      select.add(new Option(t, v));
    select.value = s.frequency;
    select.onchange = () => {
      write({ ...read(), frequency: select.value, paused: false });
      navigate(3);
    };
    label.append(select);
    box.append(
      label,
      textNode(
        "small",
        s.paused
          ? "Отложено до следующей тренировки."
          : "Подсказка появляется в приложении после завершения занятия.",
      ),
    );
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.hidden = true;
    box.append(file);
    action(box, "Проверить и восстановить", () => file.click());
    file.onchange = async () => {
      const selected = file.files[0];
      if (!selected) return;
      file.value = "";
      let restored;
      try {
        restored = JSON.parse(await selected.text());
        if (!validBackup(restored)) throw Error();
      } catch {
        return alert(
          "Не удалось прочитать копию дневника. Проверьте файл. Дневник не изменён.",
        );
      }
      compare(restored, selected.name);
    };
    const help = document.createElement("details");
    help.append(
      textNode("summary", "Где найти файл и как перенести дневник?"),
      textNode(
        "p",
        "Android · «Мои файлы» или «Файлы» → «Загрузки». На iPhone откройте «Файлы» → «Обзор» → iCloud Drive или «На iPhone» → «Загрузки». Папка зависит от настроек браузера.",
      ),
      textNode(
        "p",
        "Найдите файл «вЗале-…json» или «Forma-…json» и проверьте его кнопкой выше. Закройте проверку без изменений. Храните отдельную копию в безопасном месте. На новом телефоне откройте «вЗале» → Данные → Проверить и восстановить. Сравните записи перед заменой. Сохраните старый дневник до проверки переноса.",
      ),
    );
    box.append(help);
  }
  return { track, render, remind };
})();
