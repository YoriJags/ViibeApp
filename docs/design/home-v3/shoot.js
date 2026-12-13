// node shoot.js : renders mock/*.html to png/ at 390x844 @2x
const puppeteer = require('C:/Users/OAJAGUN/Downloads/ViibeApp/exports/node_modules/puppeteer');
const path = require('path');
(async () => { const b = await puppeteer.launch(); const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  for (const s of ['H1','H2','H3','H4','H5','O1','O2','O3']) {
    await p.goto('file:///' + path.join(__dirname, 'mock', s + '.html').replace(/\\/g, '/'), { waitUntil: 'networkidle0', timeout: 60000 });
    await p.screenshot({ path: path.join(__dirname, 'png', s + '.png') }); console.log('shot', s); }
  await b.close(); })();
