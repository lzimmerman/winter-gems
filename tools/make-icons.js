// Draw the home screen icons from the game's own snowflake gem: node tools/make-icons.js (Node 24)
//
// The picture is the game's red frame with its snow cap, light string and the ice gem. The middle 80% has everything
// that matters, because Android crops the maskable icon to a circle.
const path = require('path');
const { chromium } = require('../../../../vendor/playwright');
const root = path.join(__dirname, '..');
const bulb = (x, y, c, i) => `<radialGradient id="b${i}"><stop offset=".2" stop-color="${c}" stop-opacity=".9"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
  <circle cx="${x}" cy="${y + 26}" r="54" fill="url(#b${i})"/><rect x="${x - 10}" y="${y - 8}" width="20" height="18" rx="4" fill="#3f0712"/><ellipse cx="${x}" cy="${y + 30}" rx="17" ry="24" fill="${c}"/><ellipse cx="${x - 5}" cy="${y + 21}" rx="4.5" ry="7" fill="#fff" opacity=".9"/>`;
const art = (gem, round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%" style="display:block"><defs>${gem}
  <linearGradient id="red" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#c93643"/><stop offset=".5" stop-color="#a92336"/><stop offset="1" stop-color="#74132a"/></linearGradient>
  <radialGradient id="shine"><stop stop-color="#ffd9c9" stop-opacity=".55"/><stop offset="1" stop-color="#ffb3a0" stop-opacity="0"/></radialGradient>
  <clipPath id="edge"><rect width="512" height="512" rx="${round ? 112 : 0}"/></clipPath></defs>
  <g clip-path="url(#edge)"><rect width="512" height="512" fill="url(#red)"/><circle cx="256" cy="294" r="250" fill="url(#shine)"/>
  <path d="M-10 78Q70 138 150 110T362 110T522 78" fill="none" stroke="#3f0712" stroke-width="7"/>
  ${bulb(58, 113, '#ffd23f', 0)}${bulb(454, 113, '#4fdc8b', 1)}
  <svg x="71" y="104" width="370" height="370" viewBox="0 0 100 100" overflow="visible"><use href="#g3"/></svg>
  <path transform="translate(0 -25)" d="M0 0H512V96C486 128 456 124 436 104C412 82 384 92 366 112C344 136 306 134 286 112C266 92 240 94 222 110C198 132 160 128 142 106C124 86 98 90 82 110C58 136 24 132 0 104Z" fill="#7d93b8" opacity=".45"/>
  <path transform="translate(0 -34)" d="M0 0H512V96C486 128 456 124 436 104C412 82 384 92 366 112C344 136 306 134 286 112C266 92 240 94 222 110C198 132 160 128 142 106C124 86 98 90 82 110C58 136 24 132 0 104Z" fill="#f4faff"/></g></svg>`;
(async () => {
  const b = await chromium.launch();
  try {
    const game = await b.newPage(); await game.route(/fonts\.g/, (r) => r.abort());
    await game.goto('file://' + path.join(root, 'index.html')); await game.waitForSelector('#g3', { state: 'attached' });
    const gem = await game.evaluate(() => document.getElementById('g3').outerHTML);
    for (const [file, size, round] of [['apple-touch-icon', 180, 0], ['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable-512', 512, 0]]) {
      const p = await b.newPage({ viewport: { width: size, height: size } });
      await p.setContent(`<style>html,body{margin:0;height:100%;background:transparent}</style>${art(gem, round)}`);
      await p.screenshot({ path: path.join(root, 'icons', file + '.png'), omitBackground: true }); await p.close();
    }
  } finally { await b.close(); }
})();
