/**
 * Обратный отсчёт до свадьбы. Разметку (.wedding-countdown с data-target)
 * собирает scripts/build-texts.mjs из COUNTDOWN в content/site-texts.mjs.
 * Время цели — с часовым поясом, поэтому у гостя в любом поясе отсчёт верный.
 * Обновление — ровно на смене секунды, чтобы цифры не «плавали».
 */
(function () {
  'use strict';

  // склонение: 1 день, 2 дня, 5 дней
  function plural(n, one, few, many) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  }
  var FORMS = {
    d: ['день', 'дня', 'дней'],
    h: ['час', 'часа', 'часов'],
    m: ['минута', 'минуты', 'минут'],
    s: ['секунда', 'секунды', 'секунд']
  };
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function start(box) {
    var target = Date.parse(box.getAttribute('data-target'));
    if (isNaN(target)) return;
    var nums = {}, labs = {};
    ['d', 'h', 'm', 's'].forEach(function (k) {
      nums[k] = box.querySelector('[data-wc="' + k + '"]');
      labs[k] = box.querySelector('[data-wc-lab="' + k + '"]');
    });

    function render() {
      var left = Math.max(0, Math.floor((target - Date.now()) / 1000));
      if (left === 0) {
        var row = box.querySelector('.wc-row');
        var title = box.querySelector('.wc-title');
        if (row) row.outerHTML = '<div class="wc-after">' + (box.getAttribute('data-after') || '') + '</div>';
        if (title) title.style.display = 'none';
        return false;
      }
      var v = {
        d: Math.floor(left / 86400),
        h: Math.floor(left % 86400 / 3600),
        m: Math.floor(left % 3600 / 60),
        s: left % 60
      };
      for (var k in v) {
        if (nums[k]) nums[k].textContent = k === 'd' ? String(v[k]) : pad(v[k]);
        if (labs[k]) labs[k].textContent = plural(v[k], FORMS[k][0], FORMS[k][1], FORMS[k][2]);
      }
      return true;
    }

    (function tick() {
      if (render()) setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    })();
  }

  function init() {
    var boxes = document.querySelectorAll('.wedding-countdown[data-target]');
    for (var i = 0; i < boxes.length; i++) start(boxes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
