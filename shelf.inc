<dialog xmlns="http://www.w3.org/1999/xhtml" id="as-editor" aria-labelledby="as-caption">
  <form id="as-form" autocomplete="off">
    <h2 id="as-caption">Сохранить страницу</h2>
    <label>Название<input id="as-name" maxlength="96" required="required"/></label>
    <label id="as-address">Адрес<input id="as-url" placeholder="https://" spellcheck="false" maxlength="4096"/></label>
    <label>Расположение<select id="as-parent"></select></label>
    <p role="alert" id="as-error"></p>
    <div><button type="button" id="as-delete">Удалить</button><button type="button" id="as-cancel">Отмена</button><button type="submit" id="as-submit">Сохранить</button></div>
  </form>
</dialog>
