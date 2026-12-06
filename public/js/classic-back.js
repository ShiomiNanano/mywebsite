/* 怀旧版（classic.html）返回日系新版悬浮胶囊，自动携带当前路由 hash */
(function () {
  'use strict';
  if (document.getElementById('backToModernBtn')) return;
  const a = document.createElement('a');
  a.id = 'backToModernBtn';
  a.href = '/' + (location.hash || '');
  a.textContent = '← 回到日系新版';
  a.title = '切换回新版日系界面（保留当前页面）';
  Object.assign(a.style, {
    position: 'fixed',
    left: '16px',
    bottom: '16px',
    zIndex: '9999',
    padding: '7px 14px',
    borderRadius: '999px',
    background: 'rgba(18, 28, 42, 0.88)',
    color: '#f4e6c6',
    border: '1px solid rgba(226, 198, 146, 0.5)',
    fontFamily: '"Noto Serif SC", serif',
    fontSize: '12.5px',
    letterSpacing: '0.06em',
    textDecoration: 'none',
    boxShadow: '0 8px 22px rgba(0, 0, 0, 0.42)',
    backdropFilter: 'blur(8px)',
    transition: 'transform 200ms ease, background 200ms ease',
  });
  a.addEventListener('mouseenter', () => { a.style.transform = 'translateY(-2px)'; a.style.background = 'rgba(26, 40, 60, 0.96)'; });
  a.addEventListener('mouseleave', () => { a.style.transform = ''; a.style.background = 'rgba(18, 28, 42, 0.88)'; });
  const sync = () => { a.href = '/' + (location.hash || ''); };
  window.addEventListener('hashchange', sync);
  document.addEventListener('DOMContentLoaded', () => {
    sync();
    document.body.appendChild(a);
  });
})();
