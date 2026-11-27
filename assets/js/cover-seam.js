/**
 * Стык видео штор (обложка) и видео зала.
 *
 * Ролики склеены по кадрам: последний кадр штор — это первый кадр исходника
 * зала, а видео зала начинается со второго (см. README, «Видео открытия
 * штор»). Скрипт переключает их по кадрам, а не по таймеру:
 *
 *   1. ловим момент, когда на экран вышел последний кадр штор, и через ~1/24 с
 *      запускаем видео зала;
 *   2. в том же кадре, в котором на экран вышел первый кадр зала, убираем
 *      обложку целиком: сам блок со шторами и ДВЕ бежевые подложки под ним,
 *      которые создаёт модуль click_on (.uc-click_on-backdrop и
 *      .pi-preloader-handoff-bg). Если убрать только блок, подложки остаются
 *      и закрывают зал бежевым до таймера модуля — так и было: секунда
 *      бежевого экрана на стыке;
 *   3. перед запуском снимаем превью-картинку модуля video — стоп-кадр,
 *      который лежит поверх ролика (z-index 2). Модуль убирает её сам только
 *      когда сам запускает видео, а зал теперь запускает этот скрипт.
 *
 * Запасные пути: модуль click_on по своему таймеру всё равно растворяет и
 * удаляет обложку (fadeAt/removeAt в build.mjs), а если зал через 6.5 с после
 * нажатия стоит на паузе — запускаем его.
 */
(function () {
  'use strict';

  var FRAME = 1000 / 24;          // длительность кадра роликов, мс
  var START_LATENCY = 20;         // примерное время старта воспроизведения, мс

  function findVideo(part) {
    var list = document.querySelectorAll('video');
    for (var i = 0; i < list.length; i++) {
      if ((list[i].currentSrc || list[i].src || '').indexOf(part) >= 0) return list[i];
    }
    return null;
  }

  function hide(el) {
    if (!el) return;
    el.style.setProperty('transition', 'none', 'important');
    el.style.setProperty('opacity', '0', 'important');
    el.style.setProperty('visibility', 'hidden', 'important');
    el.style.setProperty('pointer-events', 'none', 'important');
  }

  /**
   * Надписи первого экрана (имена, дата, «листайте вниз») и дымка под ними
   * скрыты, пока закрыта обложка (класс hero-await), и проявляются анимацией
   * по классу hero-reveal — правила в site-overrides.css. Без скрипта классов
   * нет, и надписи видны сразу.
   */
  var root = document.documentElement;
  function revealHero() {
    root.classList.remove('hero-await');
    root.classList.add('hero-reveal');
  }

  /** Обложка целиком: блок со шторами и обе подложки модуля click_on. */
  function hideCover() {
    hide(document.querySelector('.uc-click_on'));
    hide(document.querySelector('.uc-click_on-backdrop'));
    hide(document.querySelector('.pi-preloader-handoff-bg'));
    revealHero();
  }

  /** Снимает превью-картинку модуля video с блока ролика. */
  function removePreview(video) {
    var target = video.parentElement;
    if (!target) return;
    var previews = target.querySelectorAll('.proinvite-video-preview');
    for (var i = 0; i < previews.length; i++) {
      var url = previews[i]._proinviteObjectUrl;
      if (url && window.URL && window.URL.revokeObjectURL) window.URL.revokeObjectURL(url);
      previews[i].parentNode.removeChild(previews[i]);
    }
    video._proinvitePreview = null;
  }

  /** Колбэк на первый кадр, который видео реально вывело на экран. */
  function onFirstFrame(video, fn) {
    if (typeof video.requestVideoFrameCallback === 'function') {
      video.requestVideoFrameCallback(function () { fn(); });
    } else {
      video.addEventListener('playing', function () {
        window.requestAnimationFrame(function () { window.requestAnimationFrame(fn); });
      }, { once: true });
    }
  }

  function play(video) {
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  function onOpen() {
    var cover = findVideo('cover-curtains');
    var hero = findVideo('hero-couple');

    setTimeout(function () { var h = findVideo('hero-couple'); if (h && h.paused) play(h); }, 6500);
    setTimeout(revealHero, 7000); // надписи не должны остаться скрытыми
    if (!cover || !hero) return;

    var started = false;
    function startHero() {
      if (started) return;
      started = true;
      removePreview(hero);
      onFirstFrame(hero, hideCover);
      setTimeout(hideCover, 1500); // если первый кадр так и не отрапортовал
      // Ролик и так стоит на нулевом кадре (превью у модуля выключено,
      // build.mjs). Перематываем, только если это не так: перемотка перед
      // стартом заставляет декодер начинать заново, и первые кадры запаздывают.
      if (hero.currentTime > 0.001) { try { hero.currentTime = 0; } catch (e) { /* ничего */ } }
      play(hero);
    }

    if (typeof cover.requestVideoFrameCallback === 'function') {
      var lastFrameAt = Math.max(0, (cover.duration || 0) - 1.5 / 24);
      var onCoverFrame = function (now, meta) {
        if (cover.duration && meta.mediaTime >= lastFrameAt) {
          setTimeout(startHero, Math.max(0, FRAME - START_LATENCY));
        } else if (!started) {
          cover.requestVideoFrameCallback(onCoverFrame);
        }
      };
      cover.requestVideoFrameCallback(onCoverFrame);
    }
    cover.addEventListener('ended', startHero, { once: true });
    setTimeout(startHero, 6000); // видео штор так и не доиграло
  }

  function arm() {
    var btn = document.querySelector('.open_btn');
    if (!btn) { setTimeout(arm, 100); return; }
    // обложка на месте — прячем надписи под ней до первого кадра зала
    if (!root.classList.contains('hero-reveal')) root.classList.add('hero-await');
    btn.addEventListener('click', onOpen, { once: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm);
  else arm();
})();
