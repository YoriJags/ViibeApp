// Rings (Apple Fitness style) and sparklines for Direction 2.
// <div data-rings='[[82,"#FF5A1F","#FFBE3B"],[40,"#FF3366","#FF6B35"]]' data-size="220" data-stroke="16" data-gap="6"></div>
// <svg data-spark="10,20,30" data-color="#FF7A45" width="80" height="28"></svg>
(function () {
  const run = () => {
    document.querySelectorAll('[data-rings]').forEach((el, k) => {
      const rings = JSON.parse(el.getAttribute('data-rings'));
      const size = +el.getAttribute('data-size') || 200, sw = +el.getAttribute('data-stroke') || 14, gap = +el.getAttribute('data-gap') || 5;
      const glow = el.hasAttribute('data-glow');
      let defs = '', body = '';
      rings.forEach(([pct, c1, c2], i) => {
        const r = size / 2 - sw / 2 - i * (sw + gap), C = 2 * Math.PI * r, id = `g${k}_${i}`;
        defs += `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c2 || c1}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`;
        body += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${c1}" stroke-opacity=".16" stroke-width="${sw}"/>`;
        body += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(C * pct) / 100} ${C}" transform="rotate(-90 ${size / 2} ${size / 2})" ${glow ? `filter="url(#glow${k})"` : ''}/>`;
      });
      if (glow) defs += `<filter id="glow${k}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
      const inner = el.innerHTML;
      el.style.position = 'relative'; el.style.width = size + 'px'; el.style.height = size + 'px';
      el.innerHTML = `<svg width="${size}" height="${size}" style="position:absolute;inset:0;overflow:visible"><defs>${defs}</defs>${body}</svg><div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center">${inner}</div>`;
    });
    document.querySelectorAll('svg[data-spark]').forEach((s, k) => {
      const v = s.getAttribute('data-spark').split(',').map(Number), c = s.getAttribute('data-color') || '#fff';
      const w = +s.getAttribute('width'), h = +s.getAttribute('height'), mx = Math.max(...v), mn = Math.min(...v, 0);
      const pts = v.map((y, i) => [(i / (v.length - 1)) * w, h - 3 - ((y - mn) / (mx - mn || 1)) * (h - 6)]);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const id = 'sp' + k + Math.random().toString(36).slice(2, 6);
      s.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
        <path d="${d} L ${w} ${h} L 0 ${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="3.5" fill="${c}"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="7" fill="${c}" fill-opacity=".25"/>`;
      s.style.overflow = 'visible';
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
