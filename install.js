// Keep the old diary accessible until the owner has checked the import.
const installation = (() => {
  const url = "https://app.vzale.fit/";
  window.addEventListener("beforeinstallprompt", event => event.preventDefault());

  function notice() {
    const box = textNode("details", "");
    box.className = "move-notice";
    const title = textNode("summary", "«вЗале» переехало на app.vzale.fit");
    title.append(textNode("span", "Как перенести дневник"));
    const steps = textNode("ol", "");
    const link = textNode("a", "app.vzale.fit");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const open = textNode("li", "Откройте ");
    open.append(link, " в Chrome на Android или в Safari на iPhone. Если вы здесь впервые, просто установите новый ярлык. Восстанавливать файл не нужно.");
    steps.append(
      textNode("li", "Завершите тренировку. Здесь выберите «Данные → Скачать копию JSON». Сохраните файл и старый ярлык до проверки."),
      open,
      textNode("li", "Добавьте новый ярлык. На Android выберите в меню «Добавить на главный экран» → «Установить». На iPhone нажмите «Поделиться» → «На экран Домой»."),
      textNode("li", "Запустите новый ярлык. В пустом дневнике выберите «Данные → Проверить и восстановить», откройте файл и сверьте сводку."),
      textNode("li", "Если всё верно, подтвердите замену и нажмите «Заменить дневник». Проверьте тренировки, планы и замеры. Дальше записывайте занятия только по новому адресу."),
    );
    box.append(title,
      textNode("p", "Дневники не синхронизируются. Импорт полностью заменит данные по новому адресу. Если там уже есть нужные записи, остановитесь."),
      steps);
    list.prepend(box);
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
    action(box, "Поделиться «вЗале»", share, "link");
    list.prepend(box);
    notice();
  }
  return { notice, profileLinks };
})();
