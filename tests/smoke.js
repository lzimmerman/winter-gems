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
    // special gem combos, frozen gems and Climb, each on a board that has no other moves
    const setup = async (at, cells, more = {}) => { await page.evaluate(([at, cells, more]) => {
      const S = JSON.parse(localStorage.getItem('winter-gems-1')), g = Array.from({ length: 8 }, (_, r) => Array.from({ length: 7 }, (_, c) => [c % 3 + 3 * (r % 2), 0, 0]));
      for (const [r, c, v] of cells) g[r][c] = v;
      S.at = S.mode = at; S.sky = { n: 0, p: 0 }; S.games[at] = { ...S.games.relaxed, score: 0, level: 1, lit: 0, stuck: 0, streak: 0, ...more, g };
      localStorage.setItem('winter-gems-1', JSON.stringify(S)); }, [at, cells, more]); await page.reload(); await page.waitForTimeout(1200); };
    const swap = async (a, b) => { await page.mouse.click(...at(...a)); await page.mouse.click(...at(...b)); };
    const settled = async () => { let old = -1, now = await score(); while (now !== old) { await page.waitForTimeout(1500); old = now; now = await score(); } await page.waitForTimeout(1500); };
    await setup('relaxed', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]], [5, 1, [4, 0, 1]]]);
    assert(!await page.locator('#end').isVisible(), 'two sparkles are a move'); await swap([3, 2], [3, 3]); await settled();
    assert(await score() >= 720, 'two sparkles clear three rows and columns'); assert((await saved()).games.relaxed.g.flat().every((x) => !x[2]), 'a match thaws the gem beside it');
    await setup('relaxed', [[3, 2, [-1, 0, 0]], [3, 3, [3, 1, 0]]]); await swap([3, 2], [3, 3]); await settled();
    assert(await score() >= 1000, 'a snowflake and a sparkle clear most of the board');
    await setup('relaxed', [[3, 2, [-1, 0, 0]], [3, 3, [3, 0, 1]], [0, 0, [0, 0, 1]]]); await swap([3, 2], [3, 3]); await page.waitForTimeout(800);
    assert.equal(await score(), 0, 'a frozen gem cannot be swapped');
    await setup('relaxed', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 1]]]); assert(await page.locator('#end').isVisible(), 'a frozen gem is not a move');
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { level: 9, lit: 139 }); await swap([3, 2], [3, 3]); await settled();
    const climb = (await saved()).games.climb; assert(climb.level >= 10, 'Climb goes up a level'); assert(climb.g.flat().some((x) => x[2]), 'Climb freezes gems');
    await setup('climb', [[1, 1, [6, 0, 0]], [2, 4, [6, 1, 0]], [3, 2, [-1, 0, 0]], [4, 5, [6, 0, 1]], [6, 1, [1, 0, 1]], [6, 4, [1, 0, 1]], [5, 3, [3, 0, 1]], [5, 6, [2, 0, 1]], [7, 0, [3, 0, 1]], [0, 2, [2, 1, 1]]], { level: 12 });
    await page.waitForTimeout(1000); await page.screenshot({ path: path.join(shots, name + '-climb.png') });
    assert.deepEqual(errors, []); console.log(name + ': passed');
  } finally { await b.close(); }
}
(async () => {
  await check(chromium, 'desktop', { width: 1280, height: 800 }); await check(webkit, 'phone', { width: 390, height: 664 });
})().catch((e) => { console.error(e); process.exit(1); });
