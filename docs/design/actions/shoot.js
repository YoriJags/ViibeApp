// Render mock/*.html to png/ at 390x844 @2x. Usage: node shoot.js [filter]
// Files named *_tall.html also get a full-length render.
const puppeteer = require('C:/Users/OAJAGUN/Downloads/ViibeApp/exports/node_modules/puppeteer');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const dir = path.join(__dirname, 'mock'), out = path.join(__dirname, 'png');
const filter = process.argv[2] || '';
(async () => {
  const b = await puppeteer.launch({ headless: 'new' });
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.html') && f.includes(filter));
  for (const f of files) {
    const p = await b.newPage();
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await p.goto(pathToFileURL(path.join(dir, f)).href, { waitUntil: 'networkidle0' });
    await p.evaluate(() => document.fonts.ready);
    await new Promise((r) => setTimeout(r, 250));
    const info = await p.evaluate(() => {
      const fonts = [document.fonts.check('700 20px "Space Grotesk"'), document.fonts.check('400 13px "Inter"')];
      const bad = [];
      document.querySelectorAll('.phone *').forEach((el) => {
        if (el.closest('.scroller,.chips,.noclip,svg')) return;
        const cs = getComputedStyle(el);
        if (el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible') bad.push('clip:' + el.textContent.trim().slice(0, 40));
        if (el.children.length === 0 && el.textContent.trim()) {
          const r = el.getBoundingClientRect();
          if (r.right > 391 && r.width > 0 && !el.closest('.bleed')) bad.push('off-right:' + el.textContent.trim().slice(0, 30) + '@' + Math.round(r.right));
        }
      });
      const t = document.body.innerText; const em = /\u2014/.test(t);
      return { fonts, bad: bad.slice(0, 12), em, h: document.querySelector('.phone').scrollHeight };
    });
    const base = f.replace('.html', '');
    const ph = await p.$('.phone');
    if (f.includes('_tall')) {
      await p.setViewport({ width: 390, height: info.h, deviceScaleFactor: 2 });
      await new Promise((r) => setTimeout(r, 150));
      await ph.screenshot({ path: path.join(out, base + '.png') });
    } else {
      await p.screenshot({ path: path.join(out, base + '.png'), clip: { x: 0, y: 0, width: 390, height: 844 } });
    }
    console.log(base, 'fonts', info.fonts.join(','), info.em ? 'EMDASH!' : '', info.bad.length ? JSON.stringify(info.bad) : 'ok');
    await p.close();
  }
  await b.close();
})();
