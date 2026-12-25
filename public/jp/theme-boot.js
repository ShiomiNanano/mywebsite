/* 首屏前同步时光纸色与字号 + 非阻塞异步加载 Google Fonts（彻底避免弱网/国内网络白屏卡死） */
(function () {
  'use strict';
  try {
    var html = document.documentElement;
    var mood = localStorage.getItem('daydream-jp-mood') || 'morning';
    if (mood !== 'morning' && mood !== 'dusk' && mood !== 'night') mood = 'morning';
    html.setAttribute('data-mood', mood);
    var hr = new Date().getHours();
    if (mood === 'morning' && hr >= 10 && hr < 16) html.setAttribute('data-sea', 'noon');
    else html.removeAttribute('data-sea');
    html.setAttribute('data-font', localStorage.getItem('daydream-jp-font') || '2');
    html.setAttribute('data-lead', localStorage.getItem('daydream-jp-lead') || 'normal');
    var tc = mood === 'night' ? '#0b101b' : (mood === 'dusk' ? '#f4e6d8' : '#f7f3eb');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tc);
  } catch (e) {}

  try {
    var gf = document.createElement('link');
    gf.rel = 'stylesheet';
    gf.media = 'print';
    gf.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@300;400;500;700&family=Noto+Serif+SC:wght@300;400;500;700&family=Shippori+Mincho:wght@400;500;600;700&family=Zen+Maru+Gothic:wght@400;500;700&display=swap';
    gf.addEventListener('load', function () { gf.media = 'all'; });
    (document.head || document.documentElement).appendChild(gf);
  } catch (e) {}
})();
