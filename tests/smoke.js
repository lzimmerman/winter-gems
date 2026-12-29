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
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { level: 9, lit: 139 }); await swap([3, 2], [3, 3]);
    await page.waitForSelector('#bulbs.gleam .halo >> nth=11'); await page.waitForTimeout(450); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${page.viewportSize().width}.png` });
    await settled(); assert.equal(await page.locator('#bulbs.gleam').count(), 0, 'the lights reset after they gleam');
    const climb = (await saved()).games.climb; assert(climb.level >= 10, 'Climb goes up a level'); assert(climb.g.flat().some((x) => x[2]), 'Climb freezes gems');
    await setup('climb', [[1, 1, [6, 0, 0]], [2, 4, [6, 1, 0]], [3, 2, [-1, 0, 0]], [4, 5, [6, 0, 1]], [6, 1, [1, 0, 1]], [6, 4, [1, 0, 1]], [5, 3, [3, 0, 1]], [5, 6, [2, 0, 1]], [7, 0, [3, 0, 1]], [0, 2, [2, 1, 1]]], { level: 12 });
    await page.waitForTimeout(1000); await page.screenshot({ path: path.join(shots, name + '-climb.png') });
    // a reshuffle for stars, retries and levels that get harder
    const edit = async (f) => { await page.evaluate((f) => { const S = JSON.parse(localStorage.getItem('winter-gems-1')); eval(f); localStorage.setItem('winter-gems-1', JSON.stringify(S)); }, f); await page.reload(); await page.waitForTimeout(1200); };
    await setup('relaxed', [], { score: 50, rescues: 0 }); await edit('S.stars = 35; S.games.relaxed.stuck = 1');
    assert.match(await page.locator('#enda').innerText(), /10 stars/); await page.screenshot({ path: path.join(shots, name + '-rescue.png') }); await page.locator('#enda').click(); await page.waitForTimeout(1200);
    let g = await saved(); assert.equal(g.stars, 25); assert.equal(g.games.relaxed.stuck, 0); assert.equal(await score(), 50, 'a reshuffle continues the game'); assert(!await page.locator('#end').isVisible());
    await edit('S.games.relaxed.stuck = 1'); assert.match(await page.locator('#enda').innerText(), /20 stars/, 'the next one costs more');
    await setup('moves', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { moves: 0, tries: 1, level: 12, from: 0 }); assert.match(await page.locator('#enda').innerText(), /1 left/);
    await page.locator('#enda').click(); await page.waitForTimeout(500); g = await saved(); assert.equal(g.games.moves.tries, 0); assert.equal(g.games.moves.moves, 18, 'level 12 allows 18 moves');
    await edit('S.games.moves.moves = 0'); assert(!await page.locator('#enda').isVisible(), 'no retries left'); assert.match(await page.locator('#endp').innerText(), /used all your retries/);
    await setup('climb', [[3, 2, [5, 1, 0]], [3, 3, [3, 1, 0]]], { level: 12, turns: 3 }); await swap([3, 2], [3, 3]); await settled(); assert.equal((await saved()).games.climb.g.flat().filter((x) => x[2]).length, 1, 'another gem freezes on the fourth move');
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
    now = await saved(); if (await page.locator('#end').isVisible()) await page.locator('#endb').click(); await page.locator('#gear').click(); assert.equal(await page.locator('#moden').innerText(), 'Relaxed'); await page.locator('#modef summary').click(); assert.equal(await page.locator('#modes input').count(), 4);
    await page.screenshot({ path: path.join(shots, name + '-modes.png') }); await page.locator('#setd .main').click();
    // music: the switch and the volume are saved, the melodies are well made, and every mix of players is neither silent nor too loud
    await page.locator('#gear').click(); assert(!await page.locator('#musicon').isVisible(), 'the Sound section starts closed'); await page.screenshot({ path: path.join(shots, name + '-settings-closed.png') });
    await page.locator('#sounds summary').click(); assert(!await page.locator('#sound').isChecked() && !await page.locator('#musicon').isChecked(), 'all sound is off at first');
    await page.locator('#sound').click(); await page.locator('#soundvol').fill('30');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('winter-gems-effects'))), { on: true, volume: .3 });
    assert.deepEqual(await page.evaluate(() => winterMusic.ready()), { psaltery: 11, cello: 9 }, 'the recordings load');
    await page.locator('#musicon').click(); await page.locator('#musicvol').fill('40'); await page.waitForTimeout(1500);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('winter-gems-music'))), { on: true, volume: .4 });
    await page.locator('#setd').evaluate((d) => { d.scrollTop = 0; }); await page.screenshot({ path: path.join(shots, name + '-settings.png') });
    await page.locator('#setd').evaluate((d) => { d.scrollTop = 9999; }); await page.screenshot({ path: path.join(shots, name + '-settings2.png') }); await page.locator('#musicon').click();
    const tunes = await page.evaluate(() => winterMusic.MODES.flatMap((m, k) => Array.from({ length: 200 }, () => ({ k, home: m.top, notes: winterMusic.compose(m) }))));
    for (const { home, notes } of tunes) {
      const beats = notes.reduce((n, x) => n + x[1], 0); assert.equal(beats % 15, 0, 'whole phrases of five bars'); assert.equal(notes.at(-1)[0], home, 'it closes on the home note');
      assert(notes.every((x) => x[0] >= home - 7 && x[0] <= home + 16), 'the notes are in range'); assert(notes.every((x, i) => !i || x[3] || Math.abs(x[0] - notes[i - 1][0]) <= 12), 'no wild leaps');
    }
    assert(new Set(tunes.map((t) => t.k + JSON.stringify(t.notes))).size > 990, 'the melodies differ');
    const loud = await page.evaluate(async () => { const out = []; for (let w = 0; w < winterMusic.PLAYERS.length; w++) {
      const d = (await winterMusic.render(w % 5, w, 10)).getChannelData(0); let peak = 0, sum = 0; for (const x of d) { peak = Math.max(peak, Math.abs(x)); sum += x * x; } out.push([winterMusic.MODES[w % 5].n, winterMusic.PLAYERS[w].join('+'), +peak.toFixed(2), +Math.sqrt(sum / d.length).toFixed(3)]); } return out; });
    for (const x of loud) { console.log('  ' + x.join('  ')); assert(x[2] < .98 && x[3] > .008, x.join(' ') + ' is silent or too loud'); }
    assert.deepEqual(errors, []); console.log(name + ': passed');
  } finally { await b.close(); }
}
(async () => {
  await check(chromium, 'desktop', { width: 1280, height: 800 }); await check(webkit, 'phone', { width: 390, height: 664 });
})().catch((e) => { console.error(e); process.exit(1); });
