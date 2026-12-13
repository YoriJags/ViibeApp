// Home v3 mocks: Jetron-style structure, VIIBE signature (every photo carries its live reading).
(function () {
  const U = (id, w = 500) => `https://images.unsplash.com/photo-${id}?w=${w}&q=70&auto=format&fit=crop`;
  const P = {
    club: '1566737236500-c8ac43014a67', crowd: '1470225620780-dba8ba36b745', stage: '1459749411175-04bf5292ceea',
    lounge: '1514525253161-7a46d19cd819', rave: '1574391884720-bbc3740c59d1',
  };
  const LADDER = [[85, 'peak', 'Peak'], [65, 'lit', 'Lit'], [50, 'charged', 'Charged'], [35, 'warming', 'Warming'], [20, 'chill', 'Chill'], [0, 'quiet', 'Quiet']];
  const lv = (v) => LADDER.find(([m]) => v >= m);
  const ROOMS = [
    { n: 'Escape Nightclub', a: 'Victoria Island', k: 'Club', s: 94, img: P.club, here: 214, x: 250, y: 455 },
    { n: 'Quilox Nightclub', a: 'Victoria Island', k: 'Club', s: 87, img: P.crowd, here: 160, x: 175, y: 380 },
    { n: 'Night Shift Rave', a: 'Oniru', k: 'Rave', s: 81, img: P.rave, here: 120, x: 318, y: 300 },
    { n: 'Shiro Lagos', a: 'Victoria Island', k: 'Lounge', s: 61, img: P.lounge, here: 58, x: 120, y: 520 },
    { n: 'Red Door Lounge', a: 'Lekki', k: 'Lounge', s: 72, img: P.stage, here: 64, x: 320, y: 600 },
    { n: 'Cova Lounge', a: 'Ikeja', k: 'Bar', s: 31, img: P.lounge, here: 11, x: 70, y: 255 },
    { n: 'House 70', a: 'Lekki', k: 'Lounge', s: 48, img: P.crowd, here: 26, x: 205, y: 640 },
  ];
  const col = (s) => `var(--${lv(s)[1]})`;
  const ic = {
    pin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    down: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 9l6 6 6-6"/></svg>',
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    map: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
    grid: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
    home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
    tonight: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    crew: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c2.6 0 4.6 1.6 5.4 4.5"/></svg>',
    intel: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17l5-5 4 4 8-8"/><path d="M14 8h6v6"/></svg>',
    me: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
    back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 6l-6 6 6 6"/></svg>',
    x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    tick: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>',
    img: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-8 8"/></svg>',
    cal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  };

  const tabs = (on = 'home', plus = false) => {
    const t = [['home', 'Home'], ['tonight', 'Tonight'], plus ? ['plus', ''] : null, ['crew', 'Crew'], ['intel', 'Intel'], ['me', 'Profile']].filter(Boolean);
    return `<nav class="tabs">${t.map(([k, l]) => k === 'plus' ? `<div class="tab"><div class="plus">${ic.plus}</div></div>`
      : `<div class="tab ${k === on ? 'on' : ''}">${ic[k]}<span>${l}</span></div>`).join('')}</nav>`;
  };
  const header = (hello) => `<div class="top">
      <div class="city">${ic.pin}<b>Victoria Island, Lagos</b>${ic.down}</div>
      <div class="hello">${hello}</div>
      <div class="search">${ic.search}Search a room, area or artist</div></div>`;
  const cats = (peaks = true) => {
    const C = [['Clubs', P.club, peaks ? '2 at Peak' : 'Opens 11 PM', 94], ['Raves', P.rave, peaks ? '1 Lit' : 'Doors 10 PM', 81], ['Lounges', P.lounge, peaks ? '3 warming' : 'Filling up', 61], ['Concerts', P.stage, 'Tonight 9 PM', 72]];
    return `<div class="cats">${C.map(([n, im, m, s]) => `<div class="cat"><img src="${U(im, 320)}"><div class="n">${n}</div>
      <div class="m" style="color:${peaks ? col(s) : 'var(--ink2)'}">${peaks ? `<span class="dot" style="background:var(--${lv(s)[1]}-f)"></span>` : ''}${m}</div></div>`).join('')}</div>`;
  };
  const row = (r) => `<div class="r"><div class="th"><img src="${U(r.img, 160)}"></div>
      <div><div class="t">${r.n}</div><div class="d">${r.k} in ${r.a}, ${r.here} here</div></div>
      <div class="score"><div class="v" style="color:${col(r.s)}">${r.s}</div><div class="w" style="color:${col(r.s)}">${lv(r.s)[2]}</div></div></div>`;
  const tile = (r) => `<div class="g"><img src="${U(r.img, 360)}"><div class="badge" style="color:${col(r.s)}"><span class="dot" style="background:var(--${lv(r.s)[1]}-f)"></span>${r.s}</div>
      <div class="nm">${r.n}</div><div class="ar">${r.a}, ${r.here} here</div></div>`;

  const S = {};
  S.H1 = () => `<div class="scroll">${header('Evening, Damilola.<br><em>Lagos is warming up.</em>')}
      <div class="sh"><h2>By kind of night</h2><span>See all</span></div>${cats()}
      <div class="sh"><h2>Rooms for you</h2><span>See all</span></div><div class="sub">From the rooms you read and the nights you went out</div>
      <div class="rows">${[ROOMS[0], ROOMS[2], ROOMS[4]].map(row).join('')}</div>
      <div class="sh"><h2>All rooms tonight</h2></div><div class="grid">${ROOMS.slice(0, 2).map(tile).join('')}</div></div>
      <div class="toggle">${ic.map}Map view</div>${tabs()}`;
  S.H2 = () => `<div class="scroll" style="padding-top:54px"><div class="top"><div class="city">${ic.pin}<b>Victoria Island, Lagos</b>${ic.down}</div></div>
      <div class="sh" style="margin-top:14px"><h2>All rooms tonight</h2><span>By reading</span></div>
      <div class="chips" style="padding:12px 20px 0;margin:0"><div class="chip on">All</div><div class="chip">Clubs</div><div class="chip">Raves</div><div class="chip">Lounges</div></div>
      <div class="grid">${[...ROOMS].sort((a, b) => b.s - a.s).slice(0, 6).map(tile).join('')}</div></div>
      <div class="toggle">${ic.map}Map view</div>${tabs()}`;
  const streets = `<svg class="streets" width="390" height="844" viewBox="0 0 390 844"><g fill="none" stroke="#221F28" stroke-width="10" stroke-linecap="round">
      <path d="M-20 300 C 90 330 200 360 420 330"/><path d="M-20 600 C 120 560 240 600 420 560"/><path d="M120 -20 C 140 260 170 520 150 880"/><path d="M300 -20 C 280 300 330 600 300 880"/></g>
      <g fill="none" stroke="#1A1820" stroke-width="5"><path d="M-20 450 L420 480"/><path d="M-20 720 L420 690"/><path d="M220 -20 L240 880"/><path d="M40 -20 L70 880"/></g>
      <path d="M-20 780 C 100 740 250 800 420 760 L420 900 L-20 900 Z" fill="#14202A"/></svg>`;
  S.H3 = () => `<div class="map">${streets}
      ${ROOMS.map((r) => { const d = 42 + Math.round(r.here / 7); return `<div class="pin" style="left:${r.x}px;top:${r.y}px;width:${d}px;height:${d}px;background:var(--${lv(r.s)[1]}-f)${r.s >= 85 ? `;box-shadow:0 0 0 6px rgba(255,190,59,.18)` : ''}"><img src="${U(r.img, 120)}"><span class="sc" style="color:${col(r.s)}">${r.s}</span></div>`; }).join('')}
      <div class="maptop"><div class="search">${ic.search}Search a room, area or artist</div>
        <div class="chips"><div class="chip on">All</div><div class="chip">Clubs</div><div class="chip">Raves</div><div class="chip">Lounges</div></div></div>
      <div class="area" style="left:40px;top:215px">IKEJA</div><div class="area" style="left:30px;top:430px">IKOYI</div><div class="area" style="left:210px;top:500px">VICTORIA ISLAND</div><div class="area" style="left:300px;top:400px">LEKKI</div><div class="legend"><div>Ring: how alive</div><div>Size: how many inside</div></div>
      <div class="peek"><div class="th" style="width:64px;height:64px;flex-basis:64px"><img src="${U(P.club, 160)}"></div>
        <div><div style="font:700 17px var(--display)">Escape Nightclub</div><div style="font:400 13px var(--text);color:var(--ink3);margin-top:3px">Victoria Island, 214 here, peaked 12:40</div></div>
        <div class="score"><div class="v" style="color:var(--peak)">94</div><div class="w" style="color:var(--peak)">Peak</div></div></div>
      <div class="toggle">${ic.grid}Grid view</div></div>${tabs()}`;
  S.H4 = () => `<div class="scroll">${header('Evening, Damilola.<br><em>Early yet. Here is how tonight usually goes.</em>')}
      <div class="curvecard"><div class="k">Victoria Island on a Friday</div><div class="h">Rooms usually fill from 11:30 PM and peak near 1:30 AM.</div>
        <svg width="310" height="64" viewBox="0 0 300 64" style="margin-top:10px"><defs><linearGradient id="n" x1="0" x2="1"><stop offset="0" stop-color="#A98BE0"/><stop offset=".35" stop-color="#F05AA0"/><stop offset=".5" stop-color="#FF7A45"/><stop offset=".6" stop-color="#FFD27A"/><stop offset="1" stop-color="#F05AA0"/></linearGradient></defs>
        <path d="M4 56 C 40 56, 60 52, 90 44 S 140 10, 180 10 S 235 38, 262 48 S 288 56, 296 56" fill="none" stroke="url(#n)" stroke-width="2.5" stroke-dasharray="4 5" stroke-linecap="round"/>
        <line x1="40" y1="2" x2="40" y2="62" stroke="#FFF5DE" stroke-opacity=".5"/><circle cx="40" cy="55" r="4" fill="#FFF5DE"/></svg>
        <div style="display:flex;justify-content:space-between;font:500 11px var(--text);color:var(--ink3);margin-top:4px"><span>Now, 9:40 PM</span><span>1 AM</span><span>4 AM</span></div></div>
      <div class="sh"><h2>By kind of night</h2><span>See all</span></div>${cats(false)}
      <div class="sh"><h2>Rooms for you</h2></div>
      <div class="rows">${[ROOMS[0], ROOMS[3]].map((r) => `<div class="r"><div class="th"><img src="${U(r.img, 160)}"></div><div><div class="t">${r.n}</div><div class="d">No reading yet, usually Lit by 12</div></div>
        <div class="score"><div class="v" style="color:var(--ink3)">--</div><div class="usual">Usual</div></div></div>`).join('')}</div></div>
      <div class="toggle">${ic.map}Map view</div>${tabs()}`;
  S.H5 = () => `<div class="scroll"><div class="top"><div class="sk" style="width:180px;height:16px"></div><div class="sk" style="width:260px;height:30px;margin-top:14px"></div><div class="sk" style="height:48px;border-radius:999px;margin-top:16px"></div></div>
      <div class="sh"><div class="sk" style="width:150px;height:20px"></div></div>
      <div class="cats">${[1, 2, 3].map(() => '<div class="cat sk"></div>').join('')}</div>
      <div class="sh"><div class="sk" style="width:130px;height:20px"></div></div>
      <div class="rows">${[1, 2, 3].map(() => '<div class="r"><div class="th sk"></div><div style="flex:1"><div class="sk" style="width:60%;height:14px"></div><div class="sk" style="width:40%;height:12px;margin-top:8px"></div></div></div>').join('')}</div></div>${tabs()}`;

  const KINDS = [['Club night', P.club, 'A DJ, a room, a long night'], ['Rave', P.rave, 'Through the night, often somewhere borrowed'], ['Concert', P.stage, 'An artist on a stage'], ['Festival', P.crowd, 'Several acts, often more than one day'], ['Lounge night', P.lounge, 'Drinks, music, a slower room'], ['Block party', P.crowd, 'A street or compound, open to the area']];
  const otop = (back) => `<div class="otop" style="padding-top:54px"><div class="iconbtn">${back ? ic.back : ic.x}</div><div style="font:600 14px var(--text);color:var(--ink3)">Put it on the map</div><div style="width:40px"></div></div>`;
  S.O1 = () => `<div class="scroll" style="padding-top:0;bottom:0">${otop(false)}
      <div class="otitle" style="margin-top:22px">What kind of night is it?</div><div class="odesc">Pick one. VIIBE reads every kind differently, so this shapes how the room is scored.</div>
      <div class="kinds">${KINDS.map(([n, im, m], i) => `<div class="kind ${i === 0 ? 'on' : ''}"><img src="${U(im, 300)}">${i === 0 ? `<div class="tick">${ic.tick}</div>` : ''}<div class="cap"><div class="n">${n}</div><div class="m">${m}</div></div></div>`).join('')}</div></div>
      <div class="dock"><div class="primary">Continue</div></div>`;
  S.O2 = () => `<div class="scroll" style="padding-top:0;bottom:0">${otop(true)}
      <div class="step">Step 1 of 2, the details</div><div class="steps"><i class="on"></i><i></i></div>
      <div class="cover"><img src="${U(P.club, 700)}"><div class="chg">${ic.img}Change cover</div></div>
      <div class="field"><label>Name</label><div class="input">Afro Nation Lagos: Friday</div></div>
      <div class="field"><label>Where</label><div class="input">${ic.pin}Escape Nightclub, Victoria Island</div></div>
      <div class="field"><div class="two"><div><label>Starts</label><div class="input">${ic.cal}19 Dec, 10 PM</div></div><div><label>Ends</label><div class="input ph">${ic.cal}Optional</div></div></div></div>
      <div class="field"><label>Getting in</label><div class="chips" style="margin:0"><div class="chip on">Ticketed</div><div class="chip">Pay at the door</div><div class="chip">Free</div></div></div></div>
      <div class="dock"><div class="primary">Continue</div></div>`;
  S.O3 = () => `<div class="scroll" style="padding-top:0;bottom:0">${otop(true)}
      <div class="step">Step 2 of 2, check it</div><div class="steps"><i class="on"></i><i class="on"></i></div>
      <div class="review"><div class="rph"><img src="${U(P.club, 700)}"></div><div class="b">
        <div style="font:600 12px var(--text);color:var(--s-club)">Club night</div><div style="font:700 22px var(--display);margin:4px 0 10px">Afro Nation Lagos: Friday</div>
        <div class="kv"><span>Where</span><b>Escape Nightclub, VI</b></div><div class="kv"><span>When</span><b>Fri 19 Dec, 10 PM</b></div><div class="kv"><span>Getting in</span><b>Ticketed</b></div></div></div>
      <div class="note">It goes to review first, usually within a few hours. Once it is live, you get the organiser screen and, after the night, the report of how your room read.</div></div>
      <div class="dock"><div class="primary">Send for review</div></div>`;


  // ===== Direction B: the night as time. Nothing here is a ticket-app pattern. =====
  // Each room has a curve: pk = where tonight peaks (0..1 across 10 PM to 4 AM), s = its peak reading.
  const NOW = 0.43; // about 12:35 AM
  const B = [
    { ...ROOMS[0], pk: .42, lane: 'peak', note: 'Peaked 12:40, holds till 2' },
    { ...ROOMS[1], pk: .47, lane: 'peak', note: 'At its peak now' },
    { ...ROOMS[2], pk: .62, lane: 'fill', note: 'Peaks near 1:45, go by 1' },
    { ...ROOMS[4], pk: .58, lane: 'fill', note: 'Filling fast, peaks 1:30' },
    { ...ROOMS[3], pk: .55, lane: 'easy', note: 'Warm, no queue' },
    { ...ROOMS[6], pk: .5, lane: 'easy', note: 'Walk straight in' },
    { ...ROOMS[5], pk: .35, lane: 'easy', note: 'Quiet, past its best' },
  ];
  const curvePts = (pk, amp, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const x = i / n; const y = amp * Math.exp(-((x - pk) ** 2) / 0.03) + 0.06; return [x, Math.min(y, 1)]; });
  const spark = (r, w = 204, h = 40, now = NOW, opts = {}) => {
    const pts = curvePts(r.pk, r.s / 100);
    const P2 = (a) => a.map(([x, y]) => `${(x * w).toFixed(1)},${(h - 4 - y * (h - 8)).toFixed(1)}`).join(' ');
    const past = pts.filter(([x]) => x <= now), fut = pts.filter(([x]) => x >= now - 0.001);
    const c = `var(--${lv(r.s)[1]})`; const nx = now * w; const ny = h - 4 - (pts[Math.round(now * 40)][1]) * (h - 8);
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;overflow:visible">
      <polyline points="${P2(past)}" fill="none" stroke="${c}" stroke-width="${opts.sw || 2.2}" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${P2(fut)}" fill="none" stroke="${c}" stroke-opacity=".45" stroke-width="${opts.sw || 2.2}" stroke-dasharray="3 4" stroke-linecap="round"/>
      ${opts.nodot ? '' : `<circle cx="${nx}" cy="${ny}" r="3.5" fill="#FFF5DE"/>`}</svg>`;
  };
  const badge = (r) => `<div class="badge" style="color:${col(r.s)}"><span class="dot" style="background:var(--${lv(r.s)[1]}-f)"></span>${r.s} ${lv(r.s)[2]}</div>`;
  const laneCard = (r) => `<div class="lc"><div class="ph2"><img src="${U(r.img, 460)}">${badge(r)}</div><div class="bd">
      <div class="t">${r.n}</div><div class="d">${r.a}, ${r.here} inside</div><div class="sp">${spark(r)}</div>
      <div class="d" style="margin-top:6px;color:var(--ink2)">${r.note}</div></div></div>`;
  const cityCurve = (now = NOW, early = false) => {
    const w = 366, h = 110; const pts = curvePts(.5, early ? .9 : .86, 60);
    const P2 = (a) => a.map(([x, y]) => `${(x * w).toFixed(1)},${(h - 22 - y * (h - 34)).toFixed(1)}`).join(' ');
    const past = pts.filter(([x]) => x <= now), fut = pts.filter(([x]) => x >= now - .001);
    const nx = now * w; const ny = h - 22 - pts[Math.round(now * 60)][1] * (h - 34);
    const area = `0,${h - 22} ${P2(past)} ${nx},${h - 22}`;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>
      <linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="#A98BE0"/><stop offset=".35" stop-color="#F05AA0"/><stop offset=".48" stop-color="#FF7A45"/><stop offset=".56" stop-color="#FFD27A"/><stop offset="1" stop-color="#F05AA0"/></linearGradient>
      <linearGradient id="ca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7A45" stop-opacity=".28"/><stop offset="1" stop-color="#FF7A45" stop-opacity="0"/></linearGradient></defs>
      <polygon points="${area}" fill="url(#ca)"/>
      <polyline points="${P2(past)}" fill="none" stroke="url(#cg)" stroke-width="3" stroke-linecap="round"/>
      <polyline points="${P2(fut)}" fill="none" stroke="url(#cg)" stroke-opacity=".5" stroke-width="3" stroke-dasharray="4 6" stroke-linecap="round"/>
      <line x1="${nx}" y1="4" x2="${nx}" y2="${h - 22}" stroke="#FFF5DE" stroke-opacity=".35"/><circle cx="${nx}" cy="${ny}" r="5" fill="#FFF5DE"/>
      <text x="${nx + 8}" y="14" fill="#FFF5DE" font-family="Inter" font-size="11" font-weight="600">Now</text>
      ${['10 PM', '11', '12 AM', '1', '2', '3', '4 AM'].map((t, i) => `<text x="${(i / 6) * (w - 30) + 2}" y="${h - 4}" fill="#8E869C" font-family="Inter" font-size="10.5">${t}</text>`).join('')}</svg>`;
  };
  const barTop = () => `<div class="bar"><div class="city">${ic.pin}<b>Victoria Island, Lagos</b>${ic.down}</div><div class="round">${ic.search}</div></div>`;
  const heatThumb = () => `<div class="heatcard">${[[70, 40, 90, '#FFBE3B'], [150, 55, 70, '#FF5A1F'], [240, 30, 60, '#B3216B'], [300, 60, 50, '#5B2A9E']].map(([x, y, d, c]) => `<div class="glow" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;background:${c}"></div>`).join('')}
      <div class="lbl">Where the heat is<span>7 rooms read in the last 20 minutes</span></div><div class="go">Open the heat map</div></div>`;

  S.H1 = () => `<div class="scroll">${barTop()}
      <div class="state">Lit, and rising.<br><em>Most rooms peak near 1:30.</em></div>
      <div class="citycurve">${cityCurve()}</div>
      <div class="dial"><span class="on">Now</span><span>1 AM</span><span>2 AM</span><span>3 AM</span></div>
      <div class="lh"><h2>At their peak</h2><span class="why">Go now</span></div><div class="lane">${B.filter((r) => r.lane === 'peak').map(laneCard).join('')}</div>
      <div class="lh"><h2>Filling up</h2><span class="why">Go within the hour</span></div><div class="lane">${B.filter((r) => r.lane === 'fill').map(laneCard).join('')}</div>
      ${heatThumb()}</div>${tabs()}`;
  S.H2 = () => `<div class="scroll">${barTop()}
      <div class="lh" style="margin-top:16px"><h2>Every room tonight</h2><span class="why">7 open</span></div>
      <div class="chips" style="padding:12px 20px 0;margin:0"><div class="chip on">Any time</div><div class="chip">Peaking now</div><div class="chip">Filling up</div><div class="chip">Walk in</div></div>
      <div class="rows" style="margin-top:6px">${[...B].sort((a, b) => b.s - a.s).map((r) => `<div class="lrow"><div class="th"><img src="${U(r.img, 140)}"></div>
        <div class="mid"><div class="t">${r.n}</div><div class="d">${r.note}</div></div>${spark(r, 84, 30, NOW, { sw: 2 })}
        <div class="score" style="width:46px"><div class="v" style="font-size:22px;color:${col(r.s)}">${r.s}</div><div class="w" style="color:${col(r.s)}">${lv(r.s)[2]}</div></div></div>`).join('')}</div></div>${tabs()}`;
  S.H3 = () => `<div class="map">${streets}
      ${B.map((r) => { const d = 70 + r.here * .55; const f = `var(--${lv(r.s)[1]}-f)`; return `<div class="glow" style="left:${r.x}px;top:${r.y}px;width:${d}px;height:${d}px;background:${f}"></div><div class="mscore" style="left:${r.x}px;top:${r.y}px;color:${col(r.s)}">${r.s} ${r.n.replace(/ (Nightclub|Lounge|Lagos|Rave)$/,'')}</div>`; }).join('')}
      <div class="area" style="left:40px;top:215px">IKEJA</div><div class="area" style="left:30px;top:430px">IKOYI</div><div class="area" style="left:210px;top:500px">VICTORIA ISLAND</div><div class="area" style="left:300px;top:400px">LEKKI</div>
      <div class="maptop"><div class="bar" style="padding:0"><div class="round">${ic.back}</div><div class="chips" style="margin:0"><div class="chip on">Heat now</div><div class="chip">Where it moves next</div></div></div></div>
      <div class="timebar"><div style="display:flex;align-items:center;gap:12px"><div class="play"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5l12 7-12 7z"/></svg></div>
        <div style="flex:1"><div style="font:700 15px var(--display)">Replay tonight</div><div style="font:400 12px var(--text);color:var(--ink3)">Watch the heat move from 10 PM to now</div></div></div>
        <div style="position:relative;height:6px;border-radius:3px;background:var(--s3);margin-top:12px"><div style="width:43%;height:100%;border-radius:3px;background:linear-gradient(90deg,#A98BE0,#F05AA0,#FF7A45,#FFD27A)"></div><div style="position:absolute;left:43%;top:50%;width:16px;height:16px;border-radius:50%;background:#FFF5DE;transform:translate(-50%,-50%)"></div></div>
        <div class="tt"><span>10 PM</span><span>12:35 AM, now</span><span>4 AM</span></div></div></div>${tabs()}`;
  S.H4 = () => `<div class="scroll">${barTop()}
      <div class="state">Early.<br><em>Rooms usually fill from 11:30.</em></div>
      <div class="citycurve">${cityCurve(.08, true)}</div>
      <div class="dial"><span class="on">Now</span><span>11 PM</span><span>12 AM</span><span>1 AM</span></div>
      <div class="lh"><h2>Usually first to fill</h2><span class="why">From past Fridays</span></div>
      <div class="lane">${[B[0], B[3]].map((r) => `<div class="lc"><div class="ph2"><img src="${U(r.img, 460)}"><div class="badge" style="color:var(--ink2)">No reading yet</div></div><div class="bd">
        <div class="t">${r.n}</div><div class="d">Usually ${lv(r.s)[2]} by 12:30</div><div class="sp">${spark(r, 204, 40, .08)}</div></div></div>`).join('')}</div>
      <div class="lh"><h2>Be the first reading</h2></div><div class="sub" style="margin-top:6px">The first scout inside a room tonight gets "Called it" if it peaks.</div></div>${tabs()}`;
  S.O1 = () => `<div class="scroll" style="padding-top:0;bottom:0">${otop(false)}
      <div class="bigin">Afro Nation Lagos: Friday<span class="cur"></span></div>
      <div class="field"><label>Kind of night</label><div class="chips" style="margin:0;flex-wrap:wrap"><div class="chip on">Club night</div><div class="chip">Rave</div><div class="chip">Concert</div><div class="chip">Festival</div><div class="chip">Lounge</div><div class="chip">Block party</div></div></div>
      <div class="field"><div class="two"><div><label>Where</label><div class="input">${ic.pin}Escape, VI</div></div><div><label>Doors</label><div class="input">${ic.cal}Fri 19, 10 PM</div></div></div></div>
      <div class="forecast"><div class="k">How it is likely to read</div><div class="h">Club nights at Escape on a Friday peak near 1:30 AM, at about 90.</div>
        <div style="margin-top:10px">${spark({ pk: .58, s: 90 }, 318, 56, .0, { nodot: true })}</div>
        <div style="display:flex;justify-content:space-between;font:500 11px var(--text);color:var(--ink3);margin-top:4px"><span>Doors 10 PM</span><span>Peak 1:30</span><span>4 AM</span></div>
        <div style="font:400 13px/1.45 var(--text);color:var(--ink2);margin-top:10px">Doors at 10 gives the room three hours to fill. Most nights here run thin until 11:30.</div></div></div>
      <div class="dock"><div class="primary">Continue</div></div>`;
  S.O2 = () => `<div class="scroll" style="padding-top:0;bottom:0">${otop(true)}
      <div class="step">Last step, check it</div><div class="steps"><i class="on"></i><i class="on"></i></div>
      <div class="review"><div class="rph"><img src="${U(P.club, 700)}"></div><div class="b">
        <div style="font:600 12px var(--text);color:var(--s-club)">Club night</div><div style="font:700 22px var(--display);margin:4px 0 10px">Afro Nation Lagos: Friday</div>
        <div class="kv"><span>Where</span><b>Escape Nightclub, VI</b></div><div class="kv"><span>Doors</span><b>Fri 19 Dec, 10 PM</b></div><div class="kv"><span>Likely peak</span><b style="color:var(--peak)">1:30 AM, about 90</b></div></div></div>
      <div class="note">After the night you get your room's report: its real curve against the forecast, the peak, and how many came back.</div></div>
      <div class="dock"><div class="primary">Send for review</div></div>`;

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-screen]').forEach((el) => { el.innerHTML = S[el.dataset.screen](); });
  });
})();
