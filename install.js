// Device preferences stay outside workout backups.
const installation = (() => {
  const url = "https://evgenyd99.github.io/Private-training/";
  const seen = "forma-install-hint-v1";
  const standalone = matchMedia("(display-mode: standalone)");
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let promptEvent;
  let installed = false;
  let dismissed = false;
  const running = () => installed || standalone.matches || navigator.standalone;

  function hideHint() {
    dismissed = true;
    document.querySelector(".install-hint")?.remove();
    try {
      localStorage.setItem(seen, "1");
    } catch { /* Keep dismissal for this session. */ }
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event;
    refreshButton();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    promptEvent = null;
    hideHint();
    refreshButton();
  });
  standalone.addEventListener?.("change", () => {
    if (running()) document.querySelector(".install-hint")?.remove();
    refreshButton();
  });

  function refreshButton() {
    const button = document.querySelector("#install-now");
    if (button) button.hidden = !promptEvent || running();
  }

  async function install() {
    const request = promptEvent;
    if (!request) return;
    promptEvent = null;
    refreshButton();
    try {
      await request.prompt();
      if ((await request.userChoice).outcome === "accepted") hideHint();
    } catch {
      // The manual instructions remain visible if the browser declines.
    }
  }

  const paths = {
    phone: "M8 2h8q3 0 3 3v14q0 3-3 3H8q-3 0-3-3V5q0-3 3-3 M11 19h2 M12 6v9m-4-4 4 4 4-4",
    share: "M8 9H5v12h14V9h-3 M12 14V2m-4 4 4-4 4 4",
    home: "M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1 M6 12h12 M12 6v12",
    done: "M4 12l5 5L20 6",
    menu: "M12 5v.1 M12 12v.1 M12 19v.1",
  };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[name]);
    path.setAttribute("stroke-width", name === "menu" ? 4 : 1.8);
    svg.append(path);
    return svg;
  }

  function guide() {
    openSheet("Установка «вЗале»");
    const tabs = textNode("div", "");
    tabs.className = "install-tabs";
    const steps = textNode("ol", "");
    steps.className = "install-steps";
    const android = action(tabs, "Android", () => show(false));
    const ios = action(tabs, "iPhone", () => show(true));
    content.append(tabs, steps);
    function show(iPhone) {
      ios.setAttribute("aria-pressed", iPhone);
      android.setAttribute("aria-pressed", !iPhone);
      steps.replaceChildren();
      function step(symbol, label, detail) {
        const row = textNode("li", "");
        const info = textNode("div", "");
        info.append(textNode("strong", label), textNode("span", detail));
        row.append(icon(symbol), info);
        steps.append(row);
      }
      if (iPhone) {
        step("share", "Safari → «Поделиться»", "Откройте ссылку в Safari. Нажмите квадрат со стрелкой вверх. Иногда он в меню «…».");
        step("home", "На экран «Домой»", "Прокрутите список действий вниз. Если пункта нет, откройте «Изменить действия» и добавьте его.");
        step("done", "Добавить", "Включите «Открывать как веб-приложение», если есть такой переключатель. Нажмите «Добавить».");
      } else {
        step("menu", "Chrome → меню ⋮", "Откройте ссылку в Chrome. Нажмите три точки в правом верхнем углу.");
        step("phone", "Добавить на главный экран", "Выберите этот пункт или «Установить приложение».");
        step("done", "Установить", "Подтвердите установку. Если доступен только ярлык, выберите «Создать ярлык» и подтвердите добавление.");
      }
      const note = textNode("p", running()
        ? "Приложение «вЗале» уже установлено. Эти шаги пригодятся на другом телефоне."
        : "Лучше установить «вЗале» до первой тренировки. Если уже есть записи, сохраните копию в разделе «Данные». У приложения и браузера могут быть разные хранилища.");
      note.className = "install-note";
      content.querySelector(".install-note")?.remove();
      content.querySelector("#install-now")?.remove();
      content.append(note);
      if (!iPhone) {
        action(content, "Установить", install, "primary").id = "install-now";
        refreshButton();
      }
    }
    show(apple);
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "«вЗале»", url });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    openSheet("Поделиться «вЗале»");
    const field = textNode("input", "");
    field.value = url;
    field.readOnly = true;
    field.setAttribute("aria-label", "Ссылка на «вЗале»");
    field.onclick = () => field.select();
    const status = textNode("p", "По ссылке откроется приложение без ваших записей.");
    status.setAttribute("role", "status");
    content.append(field, status);
    action(content, "Скопировать ссылку", async () => {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = "Ссылка скопирована";
      } catch {
        field.focus();
        field.select();
        status.textContent = "Удерживайте выделенную ссылку и выберите «Скопировать».";
      }
    }, "primary");
  }

  function profileLinks() {
    const box = textNode("section", "");
    box.className = "install-links";
    action(box, "Установить «вЗале» на телефон", guide, "link").prepend(icon("phone"));
    action(box, "Поделиться «вЗале»", share, "link").prepend(icon("share"));
    list.prepend(box);
  }

  function hint() {
    if (running() || dismissed || data.history.length) return;
    try {
      if (localStorage.getItem(seen)) return;
    } catch { /* Storage can be restricted by the browser. */ }
    const box = card();
    box.classList.add("install-hint");
    const logo = new Image(44, 44);
    logo.alt = "";
    logo.src = "./vz-192.png";
    box.append(logo, textNode("h3", "Установите «вЗале» на телефон"),
      textNode("p", "Запускайте с главного экрана и записывайте тренировки даже без интернета."));
    const buttons = textNode("div", "");
    buttons.className = "line";
    action(buttons, "Как установить", () => {
      hideHint();
      guide();
    });
    action(buttons, "Позже", hideHint, "link");
    box.append(buttons);
  }
  return { hint, profileLinks };
})();
