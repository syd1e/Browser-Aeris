<dialog xmlns="http://www.w3.org/1999/xhtml" id="aeris-proxy-dialog" aria-labelledby="ap-title">
  <form id="ap-form" autocomplete="off">
    <h2 id="ap-title">Прокси</h2>
    <p id="ap-status"></p>
    <label for="ap-server">Адрес сервера</label>
    <input id="ap-server" placeholder="socks5://127.0.0.1:1080" spellcheck="false" maxlength="320" required="required"/>
    <p>Поддерживаются HTTP и SOCKS5. Для адреса без схемы используется HTTP. Пароль HTTP вводится в запросе браузера.</p>
    <label for="ap-exclude">Напрямую, без прокси</label>
    <textarea id="ap-exclude" placeholder="example.com, shop.example.org" spellcheck="false" maxlength="4096" rows="3"></textarea>
    <p>Эти домены и их поддомены увидят ваш IP. Другие адреса на той же странице используют свои правила.</p>
    <p>Настройка действует во всех окнах AERIS. После изменения перезапустите браузер для закрытия прежних соединений. Звонки через WebRTC могут не работать.</p>
    <div id="ap-error" role="alert"></div>
    <div id="ap-actions"><button type="button" id="ap-off">Отключить</button><button type="button" id="ap-cancel">Отмена</button><button type="submit" id="ap-apply">Включить</button></div>
  </form>
</dialog>

