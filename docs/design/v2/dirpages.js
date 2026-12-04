// Builds direction_1_editorial_night.html/.png and direction_2_live_pulse.html/.png
const puppeteer = require('C:/Users/OAJAGUN/Downloads/ViibeApp/exports/node_modules/puppeteer');
const fs = require('fs'), path = require('path');
const out = __dirname;
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(out, 'png', f + '.png')).toString('base64');

const energy = [['Peak', '#FFD27A', '#FFBE3B', '85+'], ['Lit', '#FF7A45', '#FF5A1F', '65 to 84'], ['Charged', '#FF6F7E', '#E23B4E', '45 to 64, full room'], ['Warming', '#F05AA0', '#B3216B', '45 to 64'], ['Chill', '#A98BE0', '#5B2A9E', '20 to 44'], ['Quiet', '#9A8FB3', '#4A3F66', 'under 20']];
const scenes = [
  ['Clubs', '#8FE9FF', 'Late, dark, strobe energy', 'Full-bleed hero with fine ice-blue strobe lines; high contrast photo grade; quick 120 bpm pulse on the hero and live dot.', 'The set and who is on the decks, door and queue, dress code, tables, when to leave', 'THE SET (Mellow, Building, Killing it)'],
  ['Lounges', '#E2A673', 'Warm, low, intimate', 'Framed, inset photo instead of full bleed; warm copper grade and film grain; fades at 600ms, nothing snaps.', 'Music volume (sound sensing dB), service, seating and booths, ambience, when to leave', 'SERVICE (Slow, Decent, On point)'],
  ['Raves', '#C8FF3C', 'Raw, industrial, high contrast', 'Black and white photo with scanlines; uppercase titles; acid green as the only accent; square-cut 8pt corners.', 'Lineup and set times with ON NOW, the gate (scans per minute), borrowed ground and pin, Community or Official label', 'THE SET'],
  ['Festivals', '#6FE0D0', 'Daylight to night, expansive', 'Wide panoramic crops; dusk sky gradient from teal to pink; stage tabs across the top.', 'Stages (tab per stage), grounds map, gate scans, when to leave, set times', 'THE SET'],
  ['Concerts', '#FFF1D6', 'Stage-lit, artist-led', 'Spotlight cone from the top of the hero; artist name is the headline; warm white accent.', 'The artist, doors and stage times, the gate, when to leave (lead module), Official label and VIIBE Certified organiser', 'CROWD RESPONSE (Flat, Building, Going off)'],
  ['Block parties', '#4BE08A', 'Street, colourful, communal', 'Zebra-crossing stripe at the foot of the hero; saturated street photo; the crowd is the hero image.', 'The street or area, free or door entry, crowd movement, Pulse sponsor', 'THE CROWD (Standing, Mixed, Dancing)'],
];

const D = {
  1: {
    file: 'direction_1_editorial_night', name: 'Editorial Night', kicker: 'Direction 1',
    line: 'VIIBE as a nightlife magazine that updates every minute. Big type and real photography lead; data sits inside the story.',
    bg: '#0A090D', s1: '#141218', s2: '#1D1A23', font: 44,
    principles: [
      ['Lead with the place', 'Every venue, event and scene opens on a photo. The score sits on the image like a magazine cover line.'],
      ['One headline per screen', 'A 44pt Space Grotesk title tells you the answer first: "Lagos is Lit." Everything else supports it.'],
      ['Shelves, not stacks', 'Home is a run of horizontal shelves (Alive right now, Made for your night, Browse by scene). 20 modules become 9 shelves and one collapsible "More tonight" group.'],
      ['Pink means act', 'Brand pink #FF3366 is reserved for the primary button, the active tab and Certified. It never colours a score.'],
      ['Calm motion', '240ms ease-out, cross-fades, gentle parallax on heroes. Shelves snap. Nothing bounces.'],
    ],
    colours: [['Background', '#0A090D', 'Warm black, never indigo'], ['Surface 1', '#141218', 'Cards and shelves'], ['Surface 2', '#1D1A23', 'Chips, inputs, ghost buttons'], ['Brand pink', '#FF3366', 'Primary action, active tab, Certified'], ['Brand gradient', 'linear-gradient(135deg,#FF3366,#FF6B35)', 'Wordmark glow, clout card, Live choice'], ['Demo gold', '#F5C542', 'The DEMO tag and the demo tour only'], ['Text', '#FFFFFF', 'Primary 100%, secondary 70%, tertiary 48%']],
    type: [['44', 'Space Grotesk 700, -1.8', 'Page and venue titles, the city reading'], ['28', 'Space Grotesk 700, -0.8', 'Card headlines, event names'], ['20', 'Space Grotesk 700, -0.3', 'Shelf titles, scores in lists'], ['15', 'Inter 400 / 600 / 700', 'Body, list titles'], ['13', 'Inter 500', 'Secondary lines, meta'], ['11', 'Inter 700, caps, +1.4', 'Eyebrows, energy words, scene tags']],
    radii: [['8', 'Thumbnails, rave corners, small tiles'], ['16', 'Cards, image cards, sheets'], ['999', 'Pills, chips, buttons']],
    elev: 'Flat. Separation comes from tone (bg, s1, s2) and photography, not shadow. One lifted level for sheets and the lounge frame: 0 24px 60px rgba(0,0,0,.55). Tab bar is 86% black with a 20px blur.',
    icons: 'Ionicons outline at 15, 20 and 24pt, 2pt stroke, white or 48% white. Emoji only where a person typed them or as reactions in the Reactor and Moments. Badges use line glyphs on metal, not emoji.',
    game: 'The game layer is styled like Spotify Wrapped: one bold gradient clout card with a progress bar to Diamond, a streak strip of 10 nights with flame cells and the 1.5x multiplier, and badges as struck metal medals (gold, silver, bronze, diamond) with locked ones shown as a progress ring. Tonight\'s Arc is a 5-segment bar on home. Venue Battle is a two-colour bar where each side keeps its energy colour. AfterHours is an image card on Profile.',
    shots: ['launch', 'home_demo', 'home_live', 'venue_club', 'venue_lounge', 'venue_rave', 'event_concert', 'scene_hub', 'tonight', 'profile'],
    sceneHow: 'Scenes change the photo grade, the texture over the hero, the hero shape (full bleed, framed or monochrome) and the module order. The type scale, buttons, chips and footer never change.',
  },
  2: {
    file: 'direction_2_live_pulse', name: 'Live Pulse', kicker: 'Direction 2',
    line: 'VIIBE as an instrument panel for the night. Energy is the hero: glowing rings, live lines and numbers that move.',
    bg: '#07060B', s1: 'rgba(255,255,255,.045)', s2: 'rgba(255,255,255,.08)', font: 56,
    principles: [
      ['Energy is the hero', 'The city reading is a ring, a venue is a gauge, a list row is a glowing bar plus a live line. You read the night before you read a word.'],
      ['Three rings, one glance', 'Home opens on Apple Fitness style rings: the city (energy colour), your Tonight\'s Arc (pink) and your crew (white).'],
      ['Glass over glow', 'Cards are frosted glass over an ambient glow tinted by the city\'s energy. A quiet night glows violet, a Lit night glows orange.'],
      ['Pink means you', 'Brand pink marks the primary action and your own progress. Scores always take their energy colour.'],
      ['Motion carries meaning', 'Rings fill on open, numbers tick, the ambient glow breathes faster at Peak and slower at Chill. Reduce Motion turns all of it off.'],
    ],
    colours: [['Background', '#07060B', 'Near black'], ['Glass', 'rgba(255,255,255,.045)', 'Cards with 24px blur and a 8% hairline'], ['Glass 2', 'rgba(255,255,255,.08)', 'Buttons, icon buttons'], ['Ambient glow', 'radial-gradient(#FF5A1F55, transparent)', 'Tinted by the city reading'], ['Brand pink', '#FF3366', 'Primary action, your ring, active tab'], ['Demo gold', '#F5C542', 'The DEMO tag and the demo tour only'], ['Text', '#FFFFFF', 'Primary 100%, secondary 72%, tertiary 48%']],
    type: [['56', 'Space Grotesk 700, -2.4, tabular', 'Live numbers: city, venue score, clout'], ['28', 'Space Grotesk 700, -0.8', 'Titles and venue names'], ['20', 'Space Grotesk 600, -0.3', 'Section titles, list scores'], ['15', 'Inter 400 / 600', 'Body, list titles'], ['13', 'Inter 500', 'Secondary lines, meta'], ['11', 'Inter 600, caps, +1.6', 'Labels, energy words, scene tags']],
    radii: [['12', 'Tiles, thumbnails, rave panels'], ['24', 'Glass cards and sheets'], ['999', 'Pills, chips, buttons, floating tab bar']],
    elev: 'Two levels. Glass (blur 24, hairline 8%) sits on the ambient glow. Floating elements (tab bar, footer actions) add 0 16px 40px rgba(0,0,0,.6). Energy glows are light, not shadow: a 12 to 24px blur in the energy fill colour behind scores at Peak and Lit only.',
    icons: 'Ionicons outline at 15, 20 and 22pt, 2pt stroke. The active tab icon glows pink. Emoji only as user content and reactions. Badges are faceted gems with line glyphs.',
    game: 'The game layer borrows Apple Fitness. Profile opens on three rings: clout to Diamond (pink), streak to the 14-night bonus (Lit orange) and accuracy (white), with your avatar in the middle. Badges are faceted gems that glow by tier; locked ones are dashed outlines with a percentage. Venue Battle is a glowing tug of war. The Vibe Reactor is a filling ring. Coins sit in one glass row with Cash out. AfterHours is a gradient card that says "On Fire".',
    shots: ['launch', 'home_demo', 'home_live', 'venue_club', 'venue_lounge', 'venue_rave', 'event_concert', 'scene_hub', 'tonight', 'profile'],
    sceneHow: 'Scenes change the backdrop photo grade, the texture, the gauge style (ring for clubs, small ring plus dB dial for lounges, raw bar meter for raves, timeline for concerts) and the scene accent on labels. Glass cards, rings, the footer and type never change.',
  },
};

function page(n) {
  const d = D[n];
  const sw = (c) => `<span class="sw" style="background:${c}"></span>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>VIIBE ${d.name}</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:${d.bg};color:#fff;font-family:Inter;-webkit-font-smoothing:antialiased;width:1440px;padding:64px 72px 80px;
 ${n === 2 ? 'background-image:radial-gradient(50% 30% at 20% 0%,rgba(255,90,31,.22),transparent 70%),radial-gradient(40% 25% at 90% 5%,rgba(255,51,102,.2),transparent 70%);' : ''}}
.k{font:700 13px Inter;letter-spacing:2.4px;text-transform:uppercase;color:#FF3366}
h1{font:700 88px/1 'Space Grotesk';letter-spacing:-3.5px;margin-top:10px}
.lead{font:400 22px/1.45 Inter;color:rgba(255,255,255,.75);max-width:900px;margin-top:16px}
h2{font:700 28px 'Space Grotesk';letter-spacing:-.6px;margin:56px 0 18px}
.grid{display:grid;gap:16px}
.card{background:${n === 1 ? '#141218' : 'rgba(255,255,255,.045)'};border:${n === 1 ? 'none' : '1px solid rgba(255,255,255,.08)'};border-radius:${n === 1 ? 16 : 24}px;padding:20px}
.card h3{font:700 18px 'Space Grotesk';margin-bottom:6px}
.card p,.p{font:400 15px/1.5 Inter;color:rgba(255,255,255,.72)}
.sw{display:inline-block;width:44px;height:44px;border-radius:12px;flex:none;border:1px solid rgba(255,255,255,.1)}
.crow{display:flex;gap:14px;align-items:center}
.lab{font:600 15px Inter}.mini{font:500 13px Inter;color:rgba(255,255,255,.55)}
.trow{display:grid;grid-template-columns:120px 300px 1fr;align-items:baseline;gap:20px;padding:14px 0;border-top:1px solid rgba(255,255,255,.08)}
.erow{display:flex;gap:12px}
.e{flex:1;border-radius:14px;padding:14px;background:rgba(255,255,255,.03)}
.e .bar{height:8px;border-radius:4px;margin:10px 0 8px}
.scn{display:grid;grid-template-columns:150px 1.2fr 1.3fr 1fr;gap:18px;padding:16px 0;border-top:1px solid rgba(255,255,255,.08);align-items:start}
.scn .nm{font:700 18px 'Space Grotesk';display:flex;align-items:center;gap:10px}
.dot{width:12px;height:12px;border-radius:50%}
.shots{display:grid;grid-template-columns:repeat(5,1fr);gap:20px}
.shots img{width:100%;border-radius:22px;box-shadow:0 0 0 1px rgba(255,255,255,.12),0 20px 40px rgba(0,0,0,.5)}
.shots .c{font:600 13px Inter;color:rgba(255,255,255,.6);margin-top:8px;text-align:center}
.space{display:flex;gap:10px;align-items:flex-end}
.space b{display:block;background:#FF3366;opacity:.8;border-radius:3px}
</style></head><body>
<div class="k">${d.kicker} · VIIBE v2 · mockups for decision</div>
<h1>${d.name}</h1>
<div class="lead">${d.line} Same VIIBE: neon night, brand pink #FF3366, Space Grotesk with Inter, and energy colour that only ever means energy.</div>

<h2>Principles</h2>
<div class="grid" style="grid-template-columns:repeat(5,1fr)">${d.principles.map(([h, p]) => `<div class="card"><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>

<h2>Colour roles</h2>
<div class="grid" style="grid-template-columns:repeat(4,1fr)">${d.colours.map(([l, c, u]) => `<div class="card crow">${sw(c)}<div><div class="lab">${l}</div><div class="mini">${u}</div></div></div>`).join('')}</div>
<div class="p" style="margin:22px 0 12px">Energy keeps its meaning everywhere: the word always travels with the colour, and nothing else on screen uses these six hues. Values are the existing ladder in src/theme/tokens.ts (ink for text, fill for bars and glow).</div>
<div class="erow">${energy.map(([n2, ink, fill, r]) => `<div class="e"><div style="font:700 11px Inter;letter-spacing:1.4px;text-transform:uppercase;color:${ink}">${n2}</div><div class="bar" style="background:${fill};${n === 2 ? `box-shadow:0 0 14px ${fill}` : ''}"></div><div class="mini">${r}</div></div>`).join('')}</div>

<h2>Type scale: six sizes</h2>
<div>${d.type.map(([s, f, u]) => `<div class="trow"><div style="font:700 ${s}px/1 '${+s >= 20 ? 'Space Grotesk' : 'Inter'}';${+s === 11 ? 'letter-spacing:1.4px;text-transform:uppercase' : ''}">${+s === 11 ? 'Peak' : s}</div><div class="lab">${s}pt · ${f}</div><div class="mini">${u}</div></div>`).join('')}</div>

<div class="grid" style="grid-template-columns:1fr 1fr 1fr;margin-top:8px">
 <div><h2>Spacing: 4pt grid</h2><div class="card"><div class="space">${[4, 8, 12, 16, 20, 24, 32, 40].map((v) => `<div style="text-align:center"><b style="width:${v}px;height:${v}px"></b><div class="mini" style="margin-top:6px">${v}</div></div>`).join('')}</div><p style="margin-top:14px">Side gutter ${n === 1 ? '20' : '16'}. Card padding 16 to 20. Section gap ${n === 1 ? '32' : '24'}.</p></div></div>
 <div><h2>Radii: three</h2><div class="card">${d.radii.map(([r, u]) => `<div class="crow" style="margin-bottom:12px"><span style="width:56px;height:40px;border:2px solid #FF3366;border-radius:${Math.min(+r, 20)}px;flex:none"></span><div><div class="lab">${r}</div><div class="mini">${u}</div></div></div>`).join('')}</div></div>
 <div><h2>Elevation and icons</h2><div class="card"><p>${d.elev}</p><p style="margin-top:12px">${d.icons}</p></div></div>
</div>

<h2>The game layer, made premium</h2>
<div class="card"><p style="font-size:17px">${d.game} Every element of the game layer stays: clout, coins, venue battles, streaks and the streak bonus, badges, Tonight's Arc, crews, the Reactor, Viibe moments, AfterHours and the sponsored Pulse cards.</p></div>

<h2>Scenes: one system, six atmospheres</h2>
<div class="p" style="margin-bottom:10px">${d.sceneHow} Scene accents are chrome only (scene tag, hub header, texture). They are chosen to sit outside the energy ladder, and scores always take their energy colour. Every venue and event page keeps Rate the Viibe, Check in, the Reactor, the timeline, Moments and scouts below the scene modules. Browsing by scene: the chips on home become scene entry points, the "Browse by scene" shelf opens a hub per scene (mocked: Clubs), and the hub's own chip row moves sideways between scenes.</div>
<div class="scn" style="border-top:none"><div class="mini">Scene</div><div class="mini">Atmosphere</div><div class="mini">Modules on the venue or event page, in order</div><div class="mini">Rating dimension (RateVibeModal VENUE_DIMENSION)</div></div>
${scenes.map(([nm, c, mood, how, mods, dim]) => `<div class="scn"><div class="nm"><span class="dot" style="background:${c}"></span>${nm}</div><div><div class="lab">${mood}</div><div class="p" style="margin-top:4px">${how}</div></div><div class="p">${mods}</div><div class="p">${dim}</div></div>`).join('')}

<h2>Demo and live</h2>
<div class="grid" style="grid-template-columns:1fr 1fr"><div class="card"><h3>Demo</h3><p>The finished app with the whole city reading: 82 Lit, 247 scouts, Lagos Night Owls with 2 of 4 out. A small gold DEMO tag in the header replaces the full-width yellow banner. Every phase of the night is reachable.</p></div>
<div class="card"><h3>Live, quiet night</h3><p>Never zeroed. No "0 spots live, 0% city energy". ${n === 1 ? 'The hero becomes a warm, low-lit invitation, "Lagos is just getting started."' : 'The rings stay, the city ring sits empty and dashed, the ambient glow turns violet and breathes slowly.'} Personal progress (Arc, streak) still shows. Events listed this week fill the screen, and venues show "No reading" with a hollow dot plus when they usually fill.</p></div></div>

<h2>The screens</h2>
<div class="shots">${d.shots.map((s) => `<div><img src="${b64('d' + n + '_' + s)}"><div class="c">${s.replace(/_/g, ' ')}</div></div>`).join('')}</div>
</body></html>`;
}

(async () => {
  const b = await puppeteer.launch({ headless: 'new' });
  for (const n of [1, 2]) {
    const html = page(n);
    if (/\u2014/.test(html)) console.log('EM DASH in', n);
    const f = path.join(out, D[n].file + '.html');
    fs.writeFileSync(f, html);
    const p = await b.newPage();
    await p.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1.5 });
    await p.goto('file:///' + f.replace(/\\/g, '/'), { waitUntil: 'load', timeout: 90000 });
    await p.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 800));
    await p.screenshot({ path: path.join(out, D[n].file + '.png'), fullPage: true });
    console.log('page', D[n].file);
    await p.close();
  }
  await b.close();
})();
