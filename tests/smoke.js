// Starts the real page, makes a move, and checks that the game is saved: node tests/smoke.js (Node 24)
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium, webkit } = require('../../../../vendor/playwright');
const shots = path.join(__dirname, 'shots'); fs.mkdirSync(shots, { recursive: true });
async function check(type, name, viewport) {
  const b = await type.launch();
  try {
    const page = await (await b.newContext({ viewport, reducedMotion: 'reduce' })).newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/fonts\.g/, (r) => r.abort());   // the game must also work without the web font
    await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await page.waitForTimeout(1500);
    for (const d of await page.locator('dialog[open] [data-x]').all()) if (await d.isVisible()) await d.click();
    const score = async () => Number((await page.locator('#score').innerText()).replace(/\D/g, '')), before = await score();
    // try swaps until one makes a match
    const q = await page.locator('#board').boundingBox(), z = q.width / 7, at = (r, c) => [q.x + (c + .5) * z, q.y + (r + .5) * z];
    let moved = false;
    for (let r = 0; r < 8 && !moved; r++) for (let c = 0; c < 6 && !moved; c++) {
      await page.mouse.click(...at(r, c)); await page.mouse.click(...at(r, c + 1)); await page.waitForTimeout(700); moved = (await score()) > before;
    }
    assert(moved, 'a match scores'); await page.waitForTimeout(2500); await page.screenshot({ path: path.join(shots, name + '.png') });
    const s = await score(); await page.reload(); await page.waitForTimeout(1500); assert((await score()) >= s, 'the game is saved');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scrolling');
    // a board with no moves: a regular game ends and records the score, a special board is reshuffled
    const load = async (at) => { await page.evaluate((at) => {
      const S = JSON.parse(localStorage.getItem('winter-gems-1'));
      S.at = at; S.best = { relaxed: 100 }; S.games[at] = { ...S.games.relaxed, score: 4321, lit: 0, stuck: 0, g: Array.from({ length: 8 }, (_, r) => Array.from({ length: 7 }, (_, c) => [c % 3 + 3 * (r % 2), 0])) };
      localStorage.setItem('winter-gems-1', JSON.stringify(S)); }, at); await page.reload(); await page.waitForTimeout(1500); };
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('winter-gems-1')));
    await load('relaxed'); assert.equal(await page.locator('#endh').innerText(), 'No moves left');
    assert.match(await page.locator('#endp').innerText(), /4,321 points.*best yet/); assert(!await page.locator('#enda').isVisible(), 'the level cannot be retried');
    assert.equal((await saved()).best.relaxed, 4321); await page.screenshot({ path: path.join(shots, name + '-end.png') });
    await page.reload(); await page.waitForTimeout(1000); assert(await page.locator('#end').isVisible(), 'the game is still over after a reload');
    await page.locator('#endb').click(); await page.waitForTimeout(500);
    assert.equal(await score(), 0); assert.equal((await saved()).best.relaxed, 4321); assert(!await page.locator('#end').isVisible());
    await load('b0'); assert(!await page.locator('#end').isVisible(), 'a special board does not end'); assert.equal(await score(), 4321);
    assert.notDeepEqual((await saved()).games.b0.g[0].map((x) => x[0]).concat((await saved()).games.b0.g[1].map((x) => x[0])), [0, 1, 2, 0, 1, 2, 0, 3, 4, 5, 3, 4, 5, 3]);
    assert.deepEqual(errors, []); console.log(name + ': passed');
  } finally { await b.close(); }
}
(async () => {
  await check(chromium, 'desktop', { width: 1280, height: 800 }); await check(webkit, 'phone', { width: 390, height: 664 });
})().catch((e) => { console.error(e); process.exit(1); });
