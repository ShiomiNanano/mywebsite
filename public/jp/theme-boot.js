/* 首屏前同步时光纸色与字号，避免夕/夜主题闪白 */
(function () {
  'use strict';
  try {
    var html = document.documentElement;
    var mood = localStorage.getItem('daydream-jp-mood') || 'morning';
    if (mood !== 'morning' && mood !== 'dusk' && mood !== 'night') mood = 'morning';
    html.setAttribute('data-mood', mood);
    html.setAttribute('data-font', localStorage.getItem('daydream-jp-font') || '2');
    html.setAttribute('data-lead', localStorage.getItem('daydream-jp-lead') || 'normal');
    var tc = mood === 'night' ? '#0b101b' : (mood === 'dusk' ? '#f4e6d8' : '#f7f3eb');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tc);
  } catch (e) {}
})();
