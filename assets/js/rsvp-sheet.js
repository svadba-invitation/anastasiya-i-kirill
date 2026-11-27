/**
 * Анкета гостя → Google-таблица.
 *
 * Форма Tilda (с модулем guest_quiz для нескольких гостей) отправляет
 * анкету POST-запросом на forms.tildaapi.com. Этот скрипт перехватывает
 * именно этот запрос: вместо Tilda данные уходят в веб-приложение Google
 * Apps Script (адрес — атрибут data-endpoint у тега <script>, его ставит
 * сборка из content/site-texts.mjs, RSVP.endpoint), а форме возвращается
 * ответ в формате Tilda — успех или ошибка. Поэтому окно «спасибо», ошибки
 * и логика нескольких гостей работают как раньше.
 *
 * В таблицу уходит по строке на гостя: основной гость (поля формы) и гости
 * из сводки guest_bundle, которую собирает guest_quiz («ГОСТЬ 1 … Имя: …»).
 * Код Apps Script — scripts/google-apps-script.gs.
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var ENDPOINT = me && me.getAttribute('data-endpoint');
  if (!ENDPOINT || !window.XMLHttpRequest || !window.fetch || !window.URLSearchParams) return;

  var TILDA = /forms\.tildaapi\.com\/procces/;
  var MAIN_FIELDS = ['Имя', 'Ответ', 'Телефон', 'Трансфер', 'Второй день', 'С кем', 'Дети'];
  var ERROR_TEXT = 'Не получилось отправить анкету. Проверьте интернет и попробуйте ещё раз.';

  var P = XMLHttpRequest.prototype, nativeOpen = P.open, nativeSend = P.send;

  P.open = function (method, url) {
    this.__rsvpSheet = String(method).toUpperCase() === 'POST' && TILDA.test(String(url));
    return nativeOpen.apply(this, arguments);
  };

  P.send = function (body) {
    if (!this.__rsvpSheet) return nativeSend.apply(this, arguments);
    var xhr = this, params = toParams(body);
    // form-spec-comments — ловушка Tilda для ботов: человек её не видит
    if (params.get('form-spec-comments')) { reply(xhr, { results: ['0:0'] }); return; }
    fetch(ENDPOINT, {
      method: 'POST',
      // text/plain — «простой» запрос без предварительного OPTIONS, который
      // Apps Script не обрабатывает
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(collect(params)),
      redirect: 'follow',
    })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var d = null;
        try { d = JSON.parse(t); } catch (e) { /* не JSON — ошибка */ }
        reply(xhr, d && d.ok ? { results: ['0:0'] } : { error: ERROR_TEXT });
      })
      .catch(function () { reply(xhr, { error: ERROR_TEXT }); });
  };

  function toParams(body) {
    if (typeof body === 'string') return new URLSearchParams(body);
    var p = new URLSearchParams();
    if (body && typeof body.forEach === 'function') body.forEach(function (v, k) { p.append(k, String(v)); });
    return p;
  }

  /** { group, guests: [{Кто, Имя, Ответ, …}, …] } */
  function collect(params) {
    var main = { 'Кто': 'заполнил анкету' };
    MAIN_FIELDS.forEach(function (k) { main[k] = params.get(k) || ''; });
    var guests = [main], group = '';
    var bundle = params.get('guest_bundle') || '';
    var m = bundle.match(/ID группы:\s*(.+)/);
    if (m) group = m[1].trim();
    bundle.split(/\n\s*\n/).forEach(function (block) {
      var lines = block.split('\n');
      if (!/^\s*ГОСТЬ\s*\d+/i.test(lines[0] || '')) return;
      var g = {};
      lines.slice(1).forEach(function (line) {
        var i = line.indexOf(':');
        if (i < 1) return;
        var k = line.slice(0, i).trim(), v = line.slice(i + 1).trim();
        g[k === 'Тип' ? 'Кто' : k] = v;
      });
      if (Object.keys(g).length) guests.push(g);
    });
    return { group: group, guests: guests };
  }

  /** Ответ форме в формате Tilda: readyState 4, статус 200, JSON. */
  function reply(xhr, obj) {
    var text = JSON.stringify(obj);
    var set = function (k, v) { try { Object.defineProperty(xhr, k, { configurable: true, value: v }); } catch (e) { /* */ } };
    set('readyState', 4); set('status', 200); set('statusText', 'OK');
    set('responseText', text); set('response', text);
    setTimeout(function () {
      ['readystatechange', 'load', 'loadend'].forEach(function (type) {
        try { xhr.dispatchEvent(new Event(type)); } catch (e) { /* */ }
      });
    }, 0);
  }
})();
