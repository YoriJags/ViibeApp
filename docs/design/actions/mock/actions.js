// Venue footer actions: the venue page behind, and the three directions in every state.
// One dataset: Escape Nightclub, Victoria Island, Peak 94, 8 here, checked in 24 min.
(function () {
  const IMG = 'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=900&q=80';
  const PEAK = '#FFBE3B';

  const venue = (level = 94) => { const lv = levelOf(level); const word = level >= 85 ? 'Peak, heating up' : lv[2];
    // The room's other answers move with its level, so one screen tells one story.
    const room = level >= 85 ? { set: 'Killing it', bars: 3, crowd: 'Packed', door: 'Short queue' }
      : level >= 50 ? { set: 'Good set', bars: 2, crowd: 'Busy', door: 'Walk in' }
      : { set: 'Mellow', bars: 1, crowd: 'Thin', door: 'Walk in' };
    return `
    <div class="vhero"><img src="${IMG}"><div class="scrim"></div>
      <div class="vmeta"><div class="scene">Club &nbsp;<span style="color:rgba(255,255,255,.7);font-weight:500">Victoria Island</span></div>
      <div class="vname">Escape Nightclub</div></div></div>
    <div class="reading"><div class="n" style="color:var(--${lv[1]})">${level}</div><div><div class="s" style="color:var(--${lv[1]})">${word}</div><div class="s2">7 of 11 scouts, last 90 min</div></div>
      <div style="margin-left:auto;text-align:right"><div style="font:700 22px var(--display);color:#FFF5DE">8</div><div class="s2" style="margin-top:0">here now</div></div></div>
    <div class="card"><div class="t">The set</div><div class="lvl">${[1,2,3].map((n) => `<span style="background:${n <= room.bars ? `var(--${lv[1]}-f)` : 'rgba(255,245,222,.1)'}"></span>`).join('')}</div>
      <div class="cap">${room.set}, say 7 of 11 scouts</div></div>
    <div style="display:flex;gap:10px;margin:12px 16px 0">
      <div class="card" style="margin:0;flex:1;padding:14px 16px"><div class="cap" style="margin:0">Crowd</div><div class="t" style="font-size:17px;margin-top:4px">${room.crowd}</div></div>
      <div class="card" style="margin:0;flex:1;padding:14px 16px"><div class="cap" style="margin:0">Door</div><div class="t" style="font-size:17px;margin-top:4px">${room.door}</div></div></div>`; };

  const meter = (level) => {
    const k = Math.max(.4, level / 100);
    return `<span class="meter">${[7, 12, 18].map((h) => `<i style="height:${Math.round(h * k)}px"></i>`).join('')}</span>`;
  };
  const pin = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  const go = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l18-8-8 18-2-8-8-2z"/></svg>';
  const person = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
  const clock = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';

  // What each side says in each state.
  const here = (s) => s === 'checking' ? ['<span class="spin"></span>', 'Checking in', '']
    : s === 'in' ? ['<span class="radar in"></span>', 'Checked in', '24 min']
    : s === 'nocheckin' ? [go, 'Directions', ''] : ['<span class="radar"></span>', "I'm here", ''];
  const read = (s) => s === 'signedout' ? { on: false, icon: person, l: 'Sign in to read', sub: '' }
    : s === 'far' ? { on: false, icon: pin, l: 'Get closer', sub: '1.2 km away' }
    : s === 'cooldown' ? { on: false, icon: clock, l: 'Next reading', sub: 'in 18 min' }
    : { on: true, icon: meter(94), l: 'Read the room', sub: 'Escape reads 94' };

  const A = (s, press) => {
    const h = here(s), r = read(s);
    return `<div class="row">
      <div class="btn glass grow">${h[0]}<div class="stack"><span class="l">${h[1]}</span>${h[2] ? `<span class="sub">${h[2]}</span>` : ''}</div></div>
      <div class="btn ${r.on ? 'gloss' : 'glass'} ${press ? 'pressed' : ''}" style="flex:1.25">${r.icon}<div class="stack"><span class="l">${r.l}</span>${r.sub ? `<span class="sub">${r.sub}</span>` : ''}</div></div>
    </div>`;
  };

  const B = (s, press) => {
    const h = here(s), r = read(s);
    return `<div class="capsule glass">
      <div class="left">${h[0]}<div class="stack"><span class="l" style="font:700 15px var(--display)">${h[1]}</span>${h[2] ? `<span class="sub" style="font:500 11px var(--text);opacity:.75">${h[2]}</span>` : ''}</div></div>
      <div class="right ${r.on ? 'gloss' : ''} ${press ? 'pressed' : ''}" style="${r.on ? '' : 'background:rgba(255,245,222,.06)'}">${r.icon}<div class="stack"><span class="l" style="font:700 16px var(--display)">${r.l}</span>${r.sub ? `<span class="sub" style="font:500 11px var(--text);opacity:.82">${r.sub}</span>` : ''}</div></div>
    </div>`;
  };

  const ring = (frac, color) => {
    const R = 42, C = 2 * Math.PI * R;
    return `<svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="${R}" fill="none" stroke="rgba(255,245,222,.10)" stroke-width="4"/>
      ${frac > 0 ? '' : '<!--'}<circle cx="46" cy="46" r="${R}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"
        stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 46 46)"/>${frac > 0 ? '' : '-->'}</svg>`;
  };
  // The energy ladder (src/theme/tokens.ts): the orb wears the room's own level.
  const LADDER = [[85,'peak','Peak'],[65,'lit','Lit'],[50,'charged','Charged'],[35,'warming','Warming'],[20,'chill','Chill'],[0,'quiet','Quiet']];
  const levelOf = (v) => LADDER.find(([min]) => v >= min);
  const C = (s, press, level = 94) => {
    const lv = levelOf(level);
    // "cooldown+in": still checked in while the next reading cools down.
    const checked = s.endsWith('+in'); s = s.replace('+in', '');
    const r = read(s);
    if (r.on) { r.sub = `Escape reads ${level}`; }
    // The orb row has room for short chips only; Go is always on the right.
    const h = s === 'checking' ? ['<span class="spin"></span>', 'Checking', ''] : s === 'in' || checked ? ['<span class="radar in"></span>', 'Checked in', ''] : ['<span class="radar"></span>', "I'm here", ''];
    const left = s === 'nocheckin' ? '<span style="min-width:92px"></span>' : null;
    const frac = s === 'cooldown' ? .3 : r.on ? level / 100 : 0;
    const col = s === 'cooldown' ? 'rgba(255,245,222,.5)' : `var(--${lv[1]})`;
    const dark = lv[1] === 'peak' || lv[1] === 'lit';
    const orbIcon = r.on ? `<span style="color:${dark ? '#1A1206' : '#fff'};transform:scale(1.35)">${meter(level)}</span>` : `<span style="color:#FFF5DE">${r.icon}</span>`;
    return `<div class="orbfoot"></div>
      <div class="orbrow">
        ${left || `<div class="chip glass">${h[0]}<span>${h[1]}</span></div>`}
        <div class="chip glass">${go}<span>Go</span></div>
      </div>
      <div class="orbwrap"><div class="ring">${ring(frac, col)}<div class="orb ${r.on ? 'gloss e-' + lv[1] : 'glass'} ${press ? 'pressed' : ''}">${orbIcon}</div></div>
        <div class="orblabel">${r.l}<span class="sub">${r.sub || '&nbsp;'}</span></div></div>`;
  };

  window.VA = { venue, A, B, C };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-venue]').forEach((el) => { el.innerHTML = venue(Number(el.dataset.level) || 94); });
    document.querySelectorAll('[data-dir]').forEach((el) => {
      el.innerHTML = window.VA[el.dataset.dir](el.dataset.state || 'ready', el.hasAttribute('data-press'), Number(el.dataset.level) || 94);
    });
  });
})();
