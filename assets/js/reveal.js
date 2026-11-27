/**
 * Один раз прорисовывает тонкие золотые линии у дня недели в блоке «Дата и
 * место», когда блок попадает на экран. Класс wp-armed прячет линии, пока
 * блок не виден; wp-inview запускает прорисовку (правила — в
 * assets/css/text-content.css, раздел «Дата и место»). Без скрипта классов
 * нет, и линии просто нарисованы.
 */
(function () {
  'use strict';
  var block = document.getElementById('rec3630621301');
  if (!block || !('IntersectionObserver' in window)) return;
  block.classList.add('wp-armed');
  var io = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        block.classList.add('wp-inview');
        io.disconnect();
        return;
      }
    }
  }, { threshold: 0.35 });
  io.observe(block);
})();
