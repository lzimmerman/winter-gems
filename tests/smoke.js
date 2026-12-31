// Starts the real page, makes a move, and checks that the game is saved: node tests/smoke.js (Node 24)
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium, webkit } = require('../../../../vendor/playwright');
const shots = path.join(__dirname, 'shots'); fs.mkdirSync(shots, { recursive: true });
async function check(type, name, viewport) {
  const b = await type.launch();
  try {
    const page = await (await b.newContext({ viewport, reducedMotion: 'reduce' })).newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/fonts\.g/, (r) => r.abort());   // nothing may need Google Fonts
    await page.goto('file://' + path.join(__dirname, '..', 'index.html')); await page.waitForTimeout(1500);
    for (const d of await page.locator('dialog[open] [data-x]').all()) if (await d.isVisible()) await d.click();
    const score = async () => Number((await page.locator('#score').innerText()).replace(/\D/g, '')), before = await score();
    // try swaps until one makes a match
    const q = await page.locator('#board').boundingBox(), at = (r, c) => [q.x + (c + .5) * q.width / 7, q.y + (r + .5) * q.height / 8];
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
    assert.match(await page.locator('#endp').innerText(), /4,321 points.*best yet/); assert(!await page.locator('#enda').isVisible(), 'no stars for a reshuffle');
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
      localStorage.setItem('winter-gems-1', JSON.stringify(S)); }, [at, cells, more]); await page.reload(); await page.waitForTimeout(1200); Object.assign(q, await page.locator('#board').boundingBox()); };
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
    // figures: one swap that does more than finish a line. The base board has kinds 0 to 5 in a pattern without moves, and kind 6 is only in the figure
    const six = [6, 0, 0], figure = async (cells, a, b, say, most, least, file, at = 'relaxed') => {
      await setup(at, cells); await swap(a, b); await page.waitForFunction((t) => document.getElementById('told').textContent === t, say, { timeout: 4000 }); await page.waitForTimeout(60);
      const marks = await page.locator('.gem.mark').count(); assert(marks >= least && marks <= most, `${say} marks ${marks} more gems`); if (file) await page.screenshot({ path: path.join(shots, `${name}-${file}.png`) }); await settled(); return score(); };
    // a cross with a different gem in the middle: the arm above moves in, and the stem and the empty arm are cleared too
    assert(await figure([[2, 3, six], [3, 2, six], [3, 4, six], [4, 3, six]], [2, 3], [3, 3], 'Crossroads!', 2, 2, 'crossroads') >= 50, 'the whole cross is cleared');
    // the same line of three without a stem is an ordinary match
    await setup('relaxed', [[2, 3, six], [3, 2, six], [3, 4, six]]); await page.evaluate(() => { document.getElementById('told').textContent = ''; }); await swap([2, 3], [3, 3]); await page.waitForTimeout(250); assert.equal(await page.locator('.gem.mark').count(), 0, 'a line of three marks nothing'); await settled(); assert(await score() >= 30);
    // a corner of three by three, a T and a cross: the square around them is cleared, and a sparkle is left
    assert(await figure([[2, 1, six], [3, 1, six], [4, 2, six], [4, 3, six], [5, 1, six]], [5, 1], [4, 1], 'Corner!', 4, 4, 'corner') >= 90, 'the square is cleared'); assert((await saved()).games.relaxed.streak >= 1, 'a corner makes a sparkle');
    assert(await figure([[3, 1, six], [3, 3, six], [4, 2, six], [5, 2, six], [2, 2, six]], [2, 2], [3, 2], 'T shape!', 4, 4) >= 90);
    // twin lines, ABA over BAB: each takes two more gems. At the edge of the board, both come from the same side
    const B4 = [4, 0, 0]; assert(await figure([[3, 1, six], [3, 2, B4], [3, 3, six], [4, 1, B4], [4, 2, six], [4, 3, B4]], [3, 2], [4, 2], 'Twin lines!', 4, 4, 'twin') >= 100, 'two lines and four more gems');
    assert(await figure([[3, 0, six], [3, 1, [5, 0, 0]], [3, 2, six], [4, 0, [5, 0, 0]], [4, 1, six], [4, 2, [5, 0, 0]]], [3, 1], [4, 1], 'Twin lines!', 4, 4) >= 100, 'at the edge');
    // both gems finish a line: three falling stars, which choose the frozen gems first
    { const ice = [[7, 0, [3, 0, 1]], [7, 6, [3, 0, 1]], [0, 6, [0, 0, 1]]]; assert(await figure([[3, 0, six], [3, 1, six], [3, 3, six], [3, 2, [5, 0, 0]], [2, 3, [5, 0, 0]], [4, 3, [5, 0, 0]], ...ice], [3, 2], [3, 3], 'Double match!', 3, 3, 'double') >= 90, 'two lines and three stars'); assert((await saved()).games.relaxed.g.flat().every((x) => x[2] !== 1), 'the stars chose the frozen gems'); }
    // two snowflakes clear the board, and the new one has sparkles
    await setup('relaxed', [[3, 2, [-1, 0, 0]], [3, 3, [-1, 0, 0]]], { lit: -900 }); /* the tree is not finished, so no constellation covers the message */ await swap([3, 2], [3, 3]); await page.waitForFunction(() => /^Cleared once/.test(document.getElementById('msg').textContent) && document.querySelector('#msg use'), null, { timeout: 30000 }); await page.waitForTimeout(150); await page.screenshot({ path: path.join(shots, name + '-magic.png') }); await settled(); assert(await score() >= 1120, 'two snowflakes clear the board'); assert((await saved()).games.relaxed.g.flat().filter((x) => x[1]).length >= 3, 'three sparkles are left');
    { const left = new Set((await saved()).games.relaxed.g.flat().map((x) => x[0]).filter((t) => t >= 0)); assert(left.size <= 5, 'one kind of gem is missing from the new board: ' + [...left]); }
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { level: 9, lit: 139 }); await swap([3, 2], [3, 3]);
    await page.waitForSelector('#bulbs.gleam .halo >> nth=11'); await page.waitForTimeout(450); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${page.viewportSize().width}.png` });
    await settled(); assert.equal(await page.locator('#bulbs.gleam').count(), 0, 'the lights reset after they gleam');
    const climb = (await saved()).games.climb; assert(climb.level >= 10, 'Climb goes up a level'); assert(climb.g.flat().some((x) => x[2]), 'Climb freezes gems');
    await setup('climb', [[1, 1, [6, 0, 0]], [2, 4, [6, 1, 0]], [3, 2, [-1, 0, 0]], [4, 5, [6, 0, 1]], [6, 1, [1, 0, 1]], [6, 4, [1, 0, 1]], [5, 3, [3, 0, 1]], [5, 6, [2, 0, 1]], [7, 0, [3, 0, 1]], [0, 2, [2, 1, 1]]], { level: 12 });
    await page.waitForTimeout(1000); await page.screenshot({ path: path.join(shots, name + '-climb.png') });
    const edit = async (f) => { await page.evaluate((f) => { const S = JSON.parse(localStorage.getItem('winter-gems-1')); eval(f); localStorage.setItem('winter-gems-1', JSON.stringify(S)); }, f); await page.reload(); await page.waitForTimeout(1200); };
    // enough stars for a special board: a small card the first time, and a glittering star after that
    { const flake = [[3, 0, six], [3, 1, six], [3, 3, six], [3, 4, six], [2, 2, six]], stars = async (n, told, owned) => { await setup('relaxed', flake); await edit(`S.stars = ${n}; S.told = ${told}; S.owned = ${JSON.stringify(owned)}; S.games.relaxed.streak = 0`); Object.assign(q, await page.locator('#board').boundingBox()); await swap([2, 2], [3, 2]); };
      await stars(14, 0, []); await page.waitForSelector('#open[open]', { timeout: 20000 }); assert.match(await page.locator('#openp').innerText(), /You have \d+ stars, and Ornament box costs 15/); await page.screenshot({ path: path.join(shots, name + '-open.png') }); assert.equal((await saved()).told, 1);
      await page.locator('#openb').click(); assert(await page.locator('#shop').isVisible(), 'the card goes to the boards'); await page.locator('#shop .go [data-x]').click();
      await stars(14, 1, []); await page.waitForSelector('#stars.glit', { timeout: 20000 }); await page.screenshot({ path: path.join(shots, name + '-glitter.png') }); await settled(); assert(!await page.locator('#open').isVisible(), 'the card comes only once');
      await stars(17, 0, ['b0']); await page.waitForSelector('#stars.glit', { timeout: 20000 }); await settled(); assert(!await page.locator('#open').isVisible(), 'and not for a player who has a board');
      await stars(3, 1, []); await settled(); assert.equal(await page.locator('#stars.glit').count(), 0, 'too few stars'); await edit('S.stars = 0; S.owned = []'); }
    // a reshuffle for stars, retries and levels that get harder
    await setup('relaxed', [], { score: 50, rescues: 0 }); await edit('S.stars = 35; S.games.relaxed.stuck = 1');
    assert.match(await page.locator('#enda').innerText(), /10 stars/); await page.screenshot({ path: path.join(shots, name + '-rescue.png') }); await page.locator('#enda').click(); await page.waitForTimeout(1200);
    let g = await saved(); assert.equal(g.stars, 25); assert.equal(g.games.relaxed.stuck, 0); assert.equal(await score(), 50, 'a reshuffle continues the game'); assert(!await page.locator('#end').isVisible());
    await edit('S.games.relaxed.stuck = 1'); assert.match(await page.locator('#enda').innerText(), /20 stars/, 'the next one costs more');
    await setup('moves', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { moves: 0, tries: 1, level: 12, from: 0 }); assert.match(await page.locator('#enda').innerText(), /1 left/);
    await page.locator('#enda').click(); await page.waitForTimeout(500); g = await saved(); assert.equal(g.games.moves.tries, 0); assert.equal(g.games.moves.moves, 18, 'level 12 allows 18 moves');
    await edit('S.games.moves.moves = 0'); assert(!await page.locator('#enda').isVisible(), 'no retries left'); assert.match(await page.locator('#endp').innerText(), /used all your retries/);
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { level: 12, turns: 3 }); await swap([3, 2], [3, 3]); await settled(); assert.equal((await saved()).games.climb.g.flat().filter((x) => x[2]).length, 1, 'another gem freezes on the fourth move');
    // Blizzard: embers and time for good moves, powers, the storm, buying time, and a free reshuffle
    const B = async () => (await saved()).games.blizzard, power = (k) => page.locator(`#kit [data-k=${k}]`).click(), pair = [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]];
    const wide = { lit: 0, embers: 30, time: 60, level: 7, wind: 0, storm: 0, rescues: 0 };
    await setup('relaxed', pair); assert(!await page.locator('#kit').isVisible(), 'only Blizzard has powers');
    await setup('blizzard', pair, wide); assert(await page.locator('#kit').isVisible()); assert.match(await page.locator('#level').innerText(), /Level 7 . 1:00/);
    assert(await page.evaluate(() => { const r = document.querySelector('nav').getBoundingClientRect(); return r.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }), 'everything fits on the screen');
    await power('ball'); await page.waitForTimeout(100); assert.equal((await B()).embers, 30, 'choosing a target costs nothing'); assert.equal(await page.locator('#kit [aria-pressed=true]').count(), 1);
    await page.waitForTimeout(300); await page.screenshot({ path: path.join(shots, name + '-blizzard.png') });
    await power('ball'); await page.waitForTimeout(100); assert.equal(await page.locator('#kit [aria-pressed=true]').count(), 0, 'a second tap cancels');
    await power('ball'); await page.waitForTimeout(100); await page.mouse.click(...at(6, 5)); await settled(); g = await B(); assert.equal(g.embers, 25); assert(g.lit >= 9, 'a snowball clears nine gems'); assert.equal(g.wind, 0, 'a power is not a move');
    await setup('blizzard', pair, wide); await power('sleigh'); await page.waitForTimeout(100); await page.mouse.click(...at(6, 3)); await settled(); g = await B(); assert.equal(g.embers, 22); assert(g.lit >= 7, 'a sleigh clears a row');
    await setup('blizzard', [...pair, [0, 0, [0, 0, 1]], [7, 6, [3, 0, 1]]], { ...wide, time: 30 }); await power('lantern'); await page.waitForTimeout(900); g = await B(); assert.equal(g.embers, 24); assert(!g.g.flat().some((x) => x[2]), 'a lantern thaws'); assert(g.time > 37 && g.time <= 40, 'and adds time');
    await setup('blizzard', [[3, 2, [-1, 0, 0]]], wide); await power('aurora'); await page.waitForTimeout(1500); g = await B(); assert.equal(g.embers, 18); assert.equal(g.g.flat().filter((x) => x[1]).length, 5, 'an aurora makes five sparkles');
    await setup('blizzard', pair, { ...wide, embers: 1 }); await power('sleigh'); await page.waitForTimeout(100); assert.match(await page.locator('#tip').innerText(), /needs 8 embers/); assert.equal((await B()).embers, 1);
    const four = [[0, 1, [0, 0, 0]], [1, 2, [0, 0, 0]]];   // swapping (0, 2) and (1, 2) lines up four
    await setup('blizzard', four, { ...wide, embers: 0 }); await swap([0, 2], [1, 2]); await settled(); g = await B(); assert(g.embers >= 2, 'a sparkle earns embers'); assert.equal(g.wind, 1);
    await setup('blizzard', pair, { ...wide, level: 6, wind: 4 }); await swap([3, 2], [3, 3]); await page.waitForSelector('#board.hush .gem.lit'); await page.waitForTimeout(250); await page.screenshot({ path: path.join(shots, name + '-warning.png') });
    await page.waitForTimeout(500); assert(await page.evaluate(() => document.getElementById('level').classList.contains('held')), 'the clock is marked as stopped'); await settled();
    g = await B(); assert(g.storm > 0, 'a warning comes first'); assert.equal(await page.locator('#board.hush').count(), 0, 'the color returns'); if (g.storm === 1) assert.equal(await page.locator('#warn g').count(), 1); else assert.equal(g.g.flat().filter((x) => x[2] === 2).length, g.storm === 2 ? 3 : 2, 'the threat is marked');
    const again = g.storm; await swap(...(await page.evaluate(() => { document.getElementById('hint').click(); const B = document.getElementById('board').getBoundingClientRect(); return [...document.querySelectorAll('.gem.hint')].map((e) => { const R = e.getBoundingClientRect(); return [Math.floor((R.top + R.height / 2 - B.top) / B.height * 8), Math.floor((R.left + R.width / 2 - B.left) / B.width * 7)]; }); }))); await settled(); assert(again && (await B()).storm === 0, 'the storm strikes on the next move');
    await page.evaluate(() => { const S = JSON.parse(localStorage.getItem('winter-gems-1')); Object.assign(S.games.blizzard, { wind: 4, lit: 0, time: 60 }); localStorage.setItem('winter-gems-1', JSON.stringify(S)); }); await page.reload(); await page.waitForTimeout(1200);
    const next = await page.evaluate(() => { document.getElementById('hint').click(); const B = document.getElementById('board').getBoundingClientRect(); return [...document.querySelectorAll('.gem.hint')].map((e) => { const R = e.getBoundingClientRect(); return [Math.floor((R.top + R.height / 2 - B.top) / B.height * 8), Math.floor((R.left + R.width / 2 - B.left) / B.width * 7)]; }); });
    await swap(...next); await page.waitForFunction(() => document.querySelector('#board.hush') && /is coming/.test(document.getElementById('msg').textContent)); await settled();   // a later warning stops play like the first
    // a tap skips a pause, and does not pick a gem
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { level: 4, lit: 89 }); await swap([3, 2], [3, 3]); await page.waitForSelector('#board.hush'); const first = await page.locator('#msg').innerText(); await page.mouse.click(...at(4, 4)); await page.waitForTimeout(250);
    assert.match(first, /star/); assert.notEqual(await page.locator('#msg').innerText(), first, 'a tap skips to what is next'); assert.equal(await page.locator('.gem.sel').count(), 0, 'the tap only skips'); await settled();
    await setup('blizzard', [...pair, [7, 6, [2, 0, 2]], [3, 0, [3, 0, 2]]], { ...wide, storm: 2 }); await page.screenshot({ path: path.join(shots, name + '-marks.png') }); await swap([3, 2], [3, 3]); await settled(); g = await B(); assert.equal(g.storm, 0);
    const froze = g.g.flat().filter((x) => x[2] === 1).length; assert(froze === 1 || /dodged/.test(await page.locator('#tip').innerText()), 'frost freezes only the marked gem that was not cleared'); assert(!g.g.flat().some((x) => x[2] === 2), 'no marks are left');
    await setup('blizzard', pair, { ...wide, storm: 1, srow: 7, sdir: 1 }); await swap([3, 2], [3, 3]); await settled(); g = await B(); assert.equal(g.storm, 0); assert.equal(await page.locator('#gems .gem').count(), 56, 'a gust leaves 56 gems');
    await setup('blizzard', pair, { ...wide, time: 1 }); await swap([3, 2], [3, 3]); await settled(); await page.locator('#end').waitFor({ timeout: 100000 }); assert.equal(await page.locator('#endh').innerText(), 'Out of time'); await page.screenshot({ path: path.join(shots, name + '-outoftime.png') });
    const purse = (await B()).embers; await page.locator('#enda').click(); await page.waitForTimeout(300); g = await B(); assert.equal(g.embers, purse - 10); assert.equal(g.time, 20); assert(!await page.locator('#end').isVisible());
    await setup('blizzard', pair, { ...wide, time: 0, rescues: 1, embers: 14 }); assert.match(await page.locator('#endp').innerText(), /14 embers, and 20 more seconds cost 15/); assert(!await page.locator('#enda').isVisible());
    await page.locator('#endb').click(); await page.waitForTimeout(500); g = await B(); assert.equal(g.embers, 5); assert.equal(g.level, 1); assert.equal(g.time, 75);
    // snowdrifts: marked gems are buried, a drift cannot be swapped, clearing beside it digs it out, and a lantern melts it
    await setup('blizzard', [...pair, [7, 6, [2, 0, 2]]], { ...wide, storm: 3 }); await page.screenshot({ path: path.join(shots, name + '-snowmark.png') }); await swap([3, 2], [3, 3]); await settled(); g = await B(); const buried = g.g.flat().filter((x) => x[0] === -2).length;
    assert(buried === 1 || /dodged/.test(await page.locator('#tip').innerText()), 'snow buries the marked gem');
    await setup('blizzard', [...pair, [7, 6, [-2, 0, 0]], [7, 5, [-1, 0, 0]], [3, 0, [-2, 0, 0]]], { ...wide, lit: 0 }); await page.screenshot({ path: path.join(shots, name + '-drift.png') }); const before2 = await score(); await swap([7, 5], [7, 6]); await page.waitForTimeout(900); assert.equal(await score(), before2, 'a drift cannot be swapped');
    await power('lantern'); await page.waitForTimeout(900); g = await B(); assert(!g.g.flat().some((x) => x[0] === -2), 'a lantern melts drifts');
    await setup('blizzard', [...pair, [6, 5, [-2, 0, 0]]], wide); await power('sleigh'); await page.waitForTimeout(100); await page.mouse.click(...at(7, 0)); await settled(); assert(!(await B()).g.flat().some((x) => x[0] === -2), 'clearing beside a drift digs it out');
    // the eye of the storm: no clock, no storm, and a Blaze that waits
    await setup('blizzard', [...pair, [7, 6, [2, 0, 1]], [7, 0, [-2, 0, 0]]], { ...wide, level: 4, lit: 50, wind: 6, blaze: 5 }); await swap([3, 2], [3, 3]); await settled(); await page.waitForTimeout(3500); g = await B();
    assert.equal(g.level, 5); assert.match(await page.locator('#level').innerText(), /calm/); assert(!g.g.flat().some((x) => x[2] || x[0] === -2), 'the ice and snow melt'); assert.equal(await page.locator('main.eye').count(), 1); assert.equal(await page.locator('main.blaze').count(), 0);
    await page.screenshot({ path: path.join(shots, name + '-eye.png') });
    await setup('blizzard', four, { ...wide, level: 5, wind: 6, embers: 0, blaze: 5 }); await swap([0, 2], [1, 2]); await settled(); g = await B(); assert(g.level > 5 || g.storm === 0 && g.time === 60 && g.blaze === 5 && g.embers >= 2, 'the storm, the clock and the Blaze wait');
    // Blaze: a quick move fills the meter, points and lights count one and a half times, and it burns out
    await setup('blizzard', pair, { ...wide, heat: 2 }); await swap([3, 2], [3, 3]); await settled(); g = await B(); assert(g.heat >= 3 && !g.fires, 'a quick move warms the meter');
    await setup('blizzard', pair, { ...wide, level: 9, heat: 5 }); await swap([3, 2], [3, 3]); await page.waitForSelector('main.blaze'); await page.waitForTimeout(150); assert.equal(await page.locator('#msg').innerText(), 'Blaze!'); await page.screenshot({ path: path.join(shots, name + '-blaze.png') });
    await settled(); g = await B(); assert.equal(g.fires, 1); assert(g.lit >= 54 || g.level > 9, 'lights count more'); assert(g.score >= 1080, 'points count more');
    await page.waitForFunction(() => !document.querySelector('main.blaze'), null, { timeout: 30000 }); assert(await page.evaluate(() => parseFloat(document.querySelector('#heat i').style.width) < 100), 'it burns out');
    await setup('blizzard', pair, { ...wide, blaze: 5 }); assert.equal(await page.locator('main.blaze').count(), 1, 'a Blaze is saved'); await page.locator('#gear').click(); await page.locator('#modef summary').click(); await page.locator('.pick:has(#m-relaxed)').click(); await page.waitForTimeout(400); assert.equal(await page.locator('main.blaze').count(), 0, 'other modes do not burn'); await page.locator('#setd .main').click();
    // pause: the board is muted, the clock waits for the next move, and closing a dialog also stops the clock
    const time = async () => page.locator('#level').innerText(), dead = [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]], [7, 0, [0, 0, 1]]];
    await setup('blizzard', dead, wide); await swap([3, 2], [3, 3]); await settled(); await page.locator('#hold').click(); await page.waitForSelector('#board.hush'); const stopped = await time();
    await page.screenshot({ path: path.join(shots, name + '-paused.png') }); await page.waitForTimeout(1500); assert.equal(await time(), stopped, 'the clock stops'); await page.locator('#hint').click(); assert.equal(await page.locator('#board.hush').count(), 0, 'a tap ends the pause');
    await page.waitForTimeout(1500); assert.equal(await time(), stopped, 'the clock waits for a move');
    await page.locator('#help').click(); await page.locator('#helpd [data-x]').click(); await page.waitForTimeout(1500); assert.equal(await time(), stopped, 'the clock waits after a dialog');
    // with Reduce Motion, a hint has an outline
    await page.locator('#hint').click(); assert(await page.evaluate(() => { const e = document.querySelector('.gem.hint'); return e && getComputedStyle(e, '::after').boxShadow !== 'none'; }), 'a hint can be seen without motion');
    // the hint prefers four in a row, the arrow keys name the gem, and Escape cancels
    const hinted = () => page.evaluate(() => { document.getElementById('hint').click(); return document.getElementById('told').textContent; }), told = () => page.locator('#told').innerText();
    await setup('relaxed', [...four, [7, 4, [2, 0, 0]], [7, 6, [2, 0, 0]]]); for (let i = 0; i < 5; i++) assert.match(await hinted(), /row 1, column 3 with .*row 2, column 3/);
    await setup('relaxed', [...four, [3, 3, [4, 1, 1]]]); await page.locator('#board').focus(); await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown'); assert.equal(await told(), 'violet diamond, sparkling, frozen, row 4, column 4');
    await page.keyboard.press('Enter'); assert.match(await told(), /^Picked/); await page.keyboard.press('Escape'); assert.equal(await page.locator('.gem.sel').count(), 0, 'Escape cancels');
    // Gentle Blizzard has more time, thick ice becomes more common, and the later scenery is drawn
    await setup('gentle', pair, { ...wide, score: 50, time: 0, embers: 0 }); await page.locator('#endb').click(); await page.waitForTimeout(500); assert.equal((await saved()).games.gentle.time, 94);
    // Fierce Blizzard: two gusts cross, snow spreads from a drift, ice speeds up the clock, and nothing is taken away
    const F = async () => (await saved()).games.fierce;
    await setup('fierce', pair, { ...wide, score: 50, time: 0, embers: 0 }); await page.locator('#endb').click(); await page.waitForTimeout(500); g = await F(); assert.equal(g.time, 75); assert.equal(g.embers, 5, 'Fierce starts with the same time and embers');
    await setup('fierce', pair, { ...wide, storm: 1, srow: 6, sdir: 1 }); assert.equal(await page.locator('#warn g').count(), 2, 'two rows are marked'); await page.screenshot({ path: path.join(shots, name + '-fierce.png') });
    await swap([3, 2], [3, 3]); await settled(); assert.equal((await F()).storm, 0); assert.equal(await page.locator('#gems .gem').count(), 56, 'two gusts leave 56 gems');
    let near = 0; for (let k = 0; k < 6 && !near; k++) { await setup('fierce', [...pair, [7, 6, [-2, 0, 0]]], { ...wide, level: 7, wind: 2 }); await swap([3, 2], [3, 3]); await settled(); g = await F(); if (g.storm === 3) { near = 1; const M = g.g.flatMap((R, r) => R.flatMap((x, c) => x[2] === 2 ? [[r, c]] : [])), D = g.g.flatMap((R, r) => R.flatMap((x, c) => x[0] === -2 ? [[r, c]] : [])); assert(!D.length || M.some(([r, c]) => D.some(([a, b]) => Math.abs(a - r) + Math.abs(b - c) === 1)), 'snow spreads beside a drift'); } }
    const run = async (more) => { await setup('fierce', [...pair, ...more], { ...wide, level: 7, time: 60 }); await swap([3, 2], [3, 3]); await settled(); const a = await page.locator('#level').innerText(); await page.waitForTimeout(6000); const b = await page.locator('#level').innerText(), s = (x) => { const [, m, t] = x.match(/(\d):(\d\d)/); return m * 60 + +t; }; return s(a) - s(b); };
    const warmRun = await run([]), coldRun = await run([[7, 0, [-2, 0, 0]], [7, 1, [-2, 0, 0]], [7, 5, [-2, 0, 0]], [7, 6, [-2, 0, 0]], [0, 0, [-2, 0, 0]], [0, 6, [-2, 0, 0]]]); assert(coldRun > warmRun, `ice speeds up the clock: ${warmRun} and ${coldRun}`);
    // the strengths are one choice in Settings, and the last one is remembered
    await page.locator('#gear').click(); assert.equal(await page.locator('#moden').innerText(), 'Fierce Blizzard'); await page.locator('#modef summary').click(); assert(await page.locator('#m-blizzard').isChecked() && await page.locator('#g-fierce').isChecked());
    await page.locator('#setd').evaluate((d) => { d.scrollTop = 0; }); await page.screenshot({ path: path.join(shots, name + '-strength.png') }); assert(await page.evaluate(() => [...document.querySelectorAll('#gales span')].every((e) => e.scrollWidth <= e.clientWidth + 1)), 'the strengths fit'); assert(await page.evaluate(() => { const d = document.getElementById('setd').getBoundingClientRect(), m = document.getElementById('gales').getBoundingClientRect(); return innerHeight < 700 || m.bottom <= d.bottom; }), 'the strengths are in view when the section opens');
    await page.locator('.pick:has(#m-relaxed)').click(); await page.waitForTimeout(400); assert.equal((await saved()).mode, 'relaxed'); await page.locator('.pick:has(#m-blizzard)').click(); await page.waitForTimeout(400); assert.equal((await saved()).mode, 'fierce', 'the last strength is remembered');
    await page.locator('#gales label:has(#g-gentle)').click(); await page.waitForTimeout(400); assert.equal((await saved()).mode, 'gentle'); assert.match(await page.locator('#s-blizzard').innerText(), /25% more time/); await page.locator('#setd .main').click();
    await setup('ice', pair, { level: 14, ice: Array.from({ length: 56 }, (_, i) => i === 21 ? 1 : 0), iceN: 1, lit: 0 }); await swap([3, 2], [3, 3]); await settled(); await page.waitForTimeout(3000); g = (await saved()).games.ice; assert.equal(g.level, 15); assert.equal(g.iceN, 80, 'all the ice is thick at level 15');
    await setup('relaxed', pair, { level: 16 }); assert(await page.evaluate(() => document.fonts.check('600 16px Fredoka') && [...document.fonts].some((f) => f.status === 'loaded')), 'the font comes with the game'); await page.screenshot({ path: path.join(shots, name + '-scenery.png') });
    // a swipe made while gems move is made when they stop
    const swipe = async (a, b) => { await page.mouse.move(...at(...a)); await page.mouse.down(); await page.mouse.move(...at(...b), { steps: 3 }); await page.mouse.up(); };
    await setup('relaxed', [...four, [6, 5, [1, 0, 0]], [7, 4, [2, 0, 0]], [7, 6, [2, 0, 0]], [6, 6, [4, 0, 0]]], { turns: 0 }); await swipe([0, 2], [1, 2]); await swipe([6, 5], [7, 5]); await settled(); assert.equal((await saved()).games.relaxed.turns, 1, 'a remembered swipe that makes no match costs nothing');
    await setup('relaxed', [...four, [6, 5, [0, 0, 0]], [7, 4, [0, 0, 0]], [7, 6, [0, 0, 0]]], { turns: 0 }); await swipe([0, 2], [1, 2]); await swipe([6, 5], [7, 5]); await settled(); assert.equal((await saved()).games.relaxed.turns, 2, 'a swipe is remembered');
    // the woodpile: listed by cost, between the older boards, which have the same ids and costs as before
    await edit('S.stars = 20; S.owned = []; S.told = 1'); await page.locator('#stars').click(); assert.deepEqual(await page.locator('#list [data-b]').evaluateAll((l) => l.slice(0, 5).map((x) => x.dataset.b + x.textContent.trim())), ['b015', 'b118', 'wood20', 'b221', 'b324']); assert.equal(await page.locator('#list [data-b]').count(), 11);
    await page.locator('[data-b="wood"]').click(); await page.waitForTimeout(900); { const w = await saved(); assert.equal(w.stars, 0); assert.deepEqual(w.owned, ['wood']); assert.equal(w.at, 'wood'); } assert.match(await page.locator('#board').evaluate((b) => b.outerHTML + document.querySelector('main').innerHTML), /#p[0-5]/, 'its own pieces'); await page.screenshot({ path: path.join(shots, name + '-wood.png') }); await edit("S.at = 'relaxed'; S.owned = []; delete S.games.wood");
    // special boards save the fewest moves
    await setup('b0', pair, { turns: 41, got: [0, 0, 0, 0, 0, 0, 0], lit: 299 }); await edit("S.owned = ['b0']; S.best.b0 = 50; S.sky = { n: 8, p: 0 }; S.games.b0.done = 0"); await swap([3, 2], [3, 3]); await page.locator('#end').waitFor({ timeout: 20000 });
    assert.match(await page.locator('#endp').innerText(), /in 42 moves.*fewest yet.*50/); assert.equal((await saved()).best.b0, 42); await page.locator('#enda').click(); await page.waitForTimeout(800);
    if (await page.locator('#end').isVisible()) await page.locator('#endb').click(); await page.locator('#stars').click(); assert.match(await page.locator('#list').innerText(), /Fewest moves: 42/); await page.screenshot({ path: path.join(shots, name + '-fewest.png') }); await page.locator('#shop .go [data-x]').click();
    // high scores, version, reset and its undo
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { score: 777 });
    await page.evaluate(() => { const S = JSON.parse(localStorage.getItem('winter-gems-1')); S.best.moves = 5555; S.stars = 9; localStorage.setItem('winter-gems-1', JSON.stringify(S)); }); await page.reload(); await page.waitForTimeout(1200);
    await page.locator('#scoreb').click(); const list = await page.locator('#bestl').innerText(); assert.match(list, /5,555/); assert.match(list, /777/);
    await page.screenshot({ path: path.join(shots, name + '-scores.png') }); await page.locator('#best [data-x]').click();
    await page.locator('#gear').click(); assert.match(await page.locator('#ver').innerText(), /version \d+\.\d+\.\d+/); assert(!await page.locator('#unwipe').isVisible());
    assert.equal(await page.locator('#moden').innerText(), 'Climb'); assert(!await page.locator('#modes').isVisible() && !await page.locator('#wipe').isVisible(), 'the sections start closed'); await page.locator('#progress summary').click();
    await page.locator('#wipe').click(); await page.locator('#yes').click(); await page.waitForTimeout(600);
    let now = await saved(); assert.equal(now.stars, 0); assert.deepEqual(now.best, {}); assert.equal(now.at, 'relaxed'); assert.equal(await score(), 0);
    await page.locator('#gear').click(); await page.locator('#progress summary').click(); await page.locator('#unwipe').click(); await page.locator('#yes').click(); await page.waitForTimeout(600);
    now = await saved(); assert.equal(now.stars, 9); assert.equal(now.best.moves, 5555); assert.equal(now.at, 'climb'); assert.equal(await score(), 777);
    // copied progress comes back whole after a reset, broken text changes nothing, and a save from the old Timed mode still opens
    await page.evaluate(() => { window.copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copied = t; } } }); });
    const open = async () => { await page.locator('#gear').click(); await page.locator('#progress summary').click(); };
    await open(); await page.locator('#copy').click(); assert.match(await page.locator('#saved').innerText(), /^Copied/); const code = await page.evaluate(() => window.copied), whole = await saved();
    await page.screenshot({ path: path.join(shots, name + '-progress.png') });
    await page.locator('#wipe').click(); await page.locator('#yes').click(); await page.waitForTimeout(600); assert.equal((await saved()).stars, 0);
    await open(); await page.locator('#code').fill(code.slice(0, 200)); await page.locator('#paste').click(); assert.match(await page.locator('#saved').innerText(), /not a complete copy/); assert.equal((await saved()).stars, 0);
    await page.locator('#code').fill('  ' + code.slice(0, 90) + '\n' + code.slice(90) + ' '); await page.locator('#paste').click(); assert.match(await page.locator('#askt').innerText(), /9 stars/); await page.locator('#yes').click(); await page.waitForTimeout(600);
    now = await saved(); assert.equal(await score(), 777); for (const k of ['stars', 'owned', 'won', 'best', 'at', 'mode', 'sky']) assert.deepEqual(now[k], whole[k], k + ' is restored');
    for (const k of Object.keys(whole.games)) assert.deepEqual(now.games[k].g, whole.games[k].g, k + ' has the same board');
    await page.evaluate(() => { const S = JSON.parse(localStorage.getItem('winter-gems-1')); S.at = S.mode = 'timed'; S.games.timed = S.games.climb; localStorage.setItem('winter-gems-1', JSON.stringify(S)); }); await page.reload(); await page.waitForTimeout(1200);
    now = await saved(); if (await page.locator('#end').isVisible()) await page.locator('#endb').click(); await page.locator('#gear').click(); assert.equal(await page.locator('#moden').innerText(), 'Relaxed'); await page.locator('#modef summary').click(); assert.equal(await page.locator('#modes input').count(), 8);
    assert(await page.evaluate(() => { const d = document.getElementById('setd').getBoundingClientRect(), m = document.querySelector('.pick:has(#m-blizzard)').getBoundingClientRect(); return m.bottom <= d.bottom && m.top >= d.top; }), 'every mode is in view when the section opens');
    await page.screenshot({ path: path.join(shots, name + '-modes.png') }); await page.locator('#setd .main').click();
    // sound effects: off at first, and the switch and the volume are saved
    await page.locator('#gear').click(); assert(!await page.locator('#sound').isVisible(), 'the Sound section starts closed'); await page.screenshot({ path: path.join(shots, name + '-settings-closed.png') });
    await page.locator('#sounds summary').click(); assert(!await page.locator('#sound').isChecked(), 'sound is off at first');
    await page.locator('#sound').click(); await page.locator('#soundvol').fill('30');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('winter-gems-effects'))), { on: true, volume: .3 }); assert(!/music/i.test(await page.locator('#setd').innerText()), 'there is no music');
    await page.screenshot({ path: path.join(shots, name + '-settings.png') });
    assert.deepEqual(errors, []); console.log(name + ': passed');
  } finally { await b.close(); }
}
(async () => {
  await check(chromium, 'desktop', { width: 1280, height: 800 }); await check(webkit, 'phone', { width: 390, height: 664 });
})().catch((e) => { console.error(e); process.exit(1); });
