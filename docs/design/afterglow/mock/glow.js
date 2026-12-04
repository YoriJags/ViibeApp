// The glow line: the night's live energy as a ridge, the memory as a line of light.
// <div data-ridge="40,52,..." data-memory="86" data-avg="74" data-peak="1:40 AM"
//      data-ticks="10 PM,12 AM,2 AM,4 AM" data-band="7,21" data-bars="3,9,..." data-h="180"></div>
// Values are 0 to 100, one per 15 minutes. Empty entries are gaps with no readings.
(function () {
  const ladder = [[100, '#FFBE3B'], [85, '#FFBE3B'], [72, '#FF5A1F'], [55, '#E23B4E'], [40, '#B3216B'], [20, '#5B2A9E'], [0, '#2A2238']];
  const smooth = (p) => {
    let d = `M${p[0][0]},${p[0][1]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
    }
    return d;
  };
  let n = 0;
  document.querySelectorAll('[data-ridge]').forEach((el) => {
    n += 1;
    const raw = el.dataset.ridge.split(',');
    const vals = raw.map((v) => (v.trim() === '' ? null : +v));
    const W = el.clientWidth, H = +(el.dataset.h || 170);
    const top = 26, bottom = el.dataset.bars ? 44 : 6;
    const y = (v) => top + (1 - v / 100) * (H - top - bottom);
    const x = (i) => (i / (vals.length - 1)) * W;
    const pts = vals.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    const base = H - bottom;
    const id = 'g' + n;
    const stops = ladder.map(([v, c]) => `<stop offset="${(y(v) / H).toFixed(3)}" stop-color="${c}"/>`).join('');
    let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible">
      <defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${H}">${stops}</linearGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity=".25"/></linearGradient>
      <mask id="${id}m"><rect width="${W}" height="${H}" fill="url(#${id}f)"/></mask>
      <filter id="${id}b" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="5"/></filter></defs>`;
    svg += `<line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="rgba(255,255,255,.10)"/>`;
    if (pts.length > 1) {
      const line = smooth(pts);
      const area = `${line} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z`;
      svg += `<path d="${area}" fill="url(#${id})" mask="url(#${id}m)"/>`;
      svg += `<path d="${line}" fill="none" stroke="url(#${id})" stroke-width="2.5"/>`;
      if (el.dataset.band) {
        const [a, b] = el.dataset.band.split(',').map(Number);
        svg += `<rect x="0" y="0" width="${x(a)}" height="${base}" fill="rgba(10,9,13,.62)"/>`;
        svg += `<rect x="${x(b)}" y="0" width="${W - x(b)}" height="${base}" fill="rgba(10,9,13,.62)"/>`;
        svg += `<line x1="${x(a)}" x2="${x(a)}" y1="${top - 6}" y2="${base}" stroke="#fff" stroke-opacity=".7" stroke-dasharray="2 4"/>`;
        svg += `<line x1="${x(b)}" x2="${x(b)}" y1="${top - 6}" y2="${base}" stroke="#fff" stroke-opacity=".7" stroke-dasharray="2 4"/>`;
      }
      if (el.dataset.peak) {
        let pi = 0; vals.forEach((v, i) => { if (v != null && v > vals[pi]) pi = i; });
        const px = x(pi), py = y(vals[pi]), pv = vals[pi];
        const pc = pv >= 85 ? '#FFD27A' : pv >= 65 ? '#FF7A45' : pv >= 45 ? '#FF6F7E' : '#A98BE0';
        svg += `<circle cx="${px}" cy="${py}" r="9" fill="${pc}" opacity=".25"/><circle cx="${px}" cy="${py}" r="4.5" fill="${pc}" stroke="#0A090D" stroke-width="2"/>`;
        const anchor = px > W * 0.8 ? 'end' : px < W * 0.2 ? 'start' : 'middle';
        svg += `<text x="${px}" y="${py - 14}" text-anchor="${anchor}" fill="${pc}" font-family="Inter" font-weight="700" font-size="11">${el.dataset.peakLabel || (pv >= 85 ? 'Peak' : 'Top')} ${Math.round(vals[pi])} at ${el.dataset.peak}</text>`;
      }
    } else {
      svg += `<text x="${W / 2}" y="${base - 12}" text-anchor="middle" fill="rgba(255,255,255,.48)" font-family="Inter" font-size="13">No live readings that night</text>`;
    }
    if (el.dataset.avg) {
      const ay = y(+el.dataset.avg);
      svg += `<line x1="0" x2="${W}" y1="${ay}" y2="${ay}" stroke="rgba(255,255,255,.45)" stroke-dasharray="1 5" stroke-linecap="round" stroke-width="2"/>`;
      svg += `<text x="0" y="${ay + 16}" fill="rgba(255,255,255,.6)" font-family="Inter" font-weight="600" font-size="11">Live ${el.dataset.avg}</text>`;
    }
    if (el.dataset.memory) {
      const my = y(+el.dataset.memory);
      svg += `<line x1="0" x2="${W}" y1="${my}" y2="${my}" stroke="#FFF5DE" stroke-width="6" opacity=".55" filter="url(#${id}b)"/>`;
      svg += `<line x1="0" x2="${W}" y1="${my}" y2="${my}" stroke="#FFF5DE" stroke-width="2"/>`;
      svg += `<text x="0" y="${my - 9}" text-anchor="start" fill="#FFF5DE" font-family="Space Grotesk" font-weight="700" font-size="13">${el.dataset.memoryLabel || 'Memory'} ${el.dataset.memory}</text>`;
    }
    if (el.dataset.bars) {
      const bars = el.dataset.bars.split(',').map(Number), max = Math.max(...bars), bw = W / bars.length;
      bars.forEach((b, i) => {
        const h = (b / max) * 30;
        svg += `<rect x="${i * bw + 1.5}" y="${H - 6 - h}" width="${bw - 3}" height="${Math.max(h, 1)}" rx="1.5" fill="rgba(255,255,255,${b === max ? .9 : .32})"/>`;
      });
    }
    if (el.dataset.mini != null) svg = svg.replace(/<text[^>]*>[^<]*<\/text>/g, '');
    el.innerHTML = svg;
    if (el.dataset.ticks) {
      const t = document.createElement('div');
      t.className = 'ticks';
      t.innerHTML = el.dataset.ticks.split(',').map((s) => `<span>${s}</span>`).join('');
      el.appendChild(t);
    }
  });
})();
