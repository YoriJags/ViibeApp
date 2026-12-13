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

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-screen]').forEach((el) => { el.innerHTML = S[el.dataset.screen](); });
  });
})();
