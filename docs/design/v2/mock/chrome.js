// Injects the status bar and the tab bar so every mock shares them.
// <div class="phone" data-tab="home|tonight|crew|intel|profile" data-sb="22:41">
(function () {
  const run = () => {
    document.querySelectorAll('.phone').forEach((ph) => {
      const t = ph.getAttribute('data-time') || '22:41';
      const sb = document.createElement('div');
      sb.className = 'sb';
      sb.innerHTML = `<span>${t}</span><span class="r">
        <svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="#fff"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#fff"/><rect x="10" y="3" width="3" height="9" rx="1" fill="#fff"/><rect x="15" y="0" width="3" height="12" rx="1" fill="#fff"/></svg>
        <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0z" fill="#fff"/><path d="M3.4 6.8a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0z" fill="#fff"/><path d="M1.2 4.6a9.6 9.6 0 0 1 13.6 0L13.4 6a7.6 7.6 0 0 0-10.8 0z" fill="#fff"/></svg>
        <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="#fff" stroke-opacity=".4"/><rect x="2" y="2" width="17" height="9" rx="2" fill="#fff"/><rect x="25" y="4.5" width="1.5" height="4" rx=".7" fill="#fff" fill-opacity=".4"/></svg></span>`;
      ph.prepend(sb);
      const tab = ph.getAttribute('data-tab');
      if (tab) {
        const tabs = [['home', 'compass', 'Map'], ['tonight', 'flame', 'Tonight'], ['crew', 'users', 'Crew'], ['intel', 'sparkles', 'Intel'], ['profile', 'user', 'Profile']];
        const bar = document.createElement('nav');
        bar.className = 'tabbar';
        bar.innerHTML = tabs.map(([k, ic, l]) => `<div class="tab ${k === tab ? 'on' : ''}"><i data-i="${ic}"></i><span>${l}</span></div>`).join('') + '<div class="homeind"></div>';
        ph.appendChild(bar);
      }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
