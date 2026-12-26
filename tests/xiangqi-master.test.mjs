import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const req = createRequire(import.meta.url);
const E = req('../engine.js');
globalThis.XiangqiEngine = E;
const AI = req('../ai.js');
const { messages } = req('../locales.js');

test('L1-L5 inherit calibrated lightweight engine with instant legal moves', async () => {
  const st = E.parseFen(E.INITIAL_FEN);
  const legal = E.generateLegalMoves(st.board, 'w');
  for (const lv of [1, 2, 3, 4, 5]) {
    const res = await AI.chooseMoveAsync(st.board, 'w', lv, { disableBook: true });
    assert.ok(res && res.move, 'Level ' + lv + ' should return a move');
    assert.ok(legal.some(m => m.from === res.move.from && m.to === res.move.to));
  }
});

test('KuihuaFish WASM + CC0 NNUE powers Level 6 Grandmaster and MultiPV evaluation', async () => {
  // User screenshot middlegame position where lightweight JS missed deeper tactics
  const fen = '2b1kab2/r1n1a4/3cc3n/p1R1p1p1p/9/2P3P2/P3P3P/C1N1B1C2/4AN1r1/2BAK3R w - - 0 1';
  const st = E.parseFen(fen);

  const res = await AI.chooseMoveAsync(st.board, 'w', 6, { timeMs: 350 });
  assert.ok(res && res.move, 'WASM engine should return a move');
  const legal = E.generateLegalMoves(st.board, 'w');
  assert.ok(legal.some(m => m.from === res.move.from && m.to === res.move.to));
  assert.ok(res.depth >= 6, 'Expected deep WASM search, got depth ' + res.depth);

  // MultiPV whole-board evaluation with progressive updates
  const depths = [];
  const top3 = await AI.evaluateMovesAsync(st.board, 'w', -1, {
    profile: 'fast',
    timeMs: 350,
    onProgress(list, d) {
      assert.ok(list.length > 0 && list.length <= 3);
      depths.push(d);
    }
  });
  assert.equal(top3.length, 3);
  assert.ok(depths.length >= 2);
  assert.ok(top3[0].winPct >= 1 && top3[0].winPct <= 99);

  // Single-piece searchmoves evaluation (Red Horse at f1 = sqOf(8, 5))
  const horseSq = E.sqOf(8, 5);
  const horseEval = await AI.evaluateMovesAsync(st.board, 'w', horseSq, { profile: 'fast', timeMs: 250 });
  assert.ok(horseEval.length > 0 && horseEval.length <= 5);
  for (const item of horseEval) assert.equal(item.move.from, horseSq);
  await AI.shutdown();
});

test('offline.html embeds GPL-3.0 license and gzipped WASM + CC0 NNUE', () => {
  const html = readFileSync('offline.html', 'utf8');
  assert.ok(html.includes('GNU GENERAL PUBLIC LICENSE'));
  assert.ok(html.includes('window.__XIANGQI_MASTER_EMBED__'));
  assert.ok(html.length > 5_000_000 && html.length < 10_000_000, 'Expected ~7MB portable offline HTML');
});

test('R106 (5): default difficulty is beginner-friendly Lv.2 while preserving saved selection', () => {
  const cfgCtx = {};
  runInNewContext(readFileSync('config.js', 'utf8') + '\nthis.XiangqiConfig = XiangqiConfig;', cfgCtx);
  assert.equal(cfgCtx.XiangqiConfig.defaultLevel, 2);
  const appSrc = readFileSync('app.js', 'utf8');
  assert.match(appSrc, /defaultLevel:\s*2/);
  assert.match(appSrc, /let level = CFG\.defaultLevel;/);
  assert.match(appSrc, /if \(Number\.isInteger\(raw\.level\) && raw\.level >= 1 && raw\.level <= MAX_LEVEL\) \{\s*level = raw\.level;/);
});

test('R106 (2): all 100 classics have 100% legal moves and tactics terminate in Red win', () => {
  const ctx = { XiangqiEngine: E };
  runInNewContext(readFileSync('classics.js', 'utf8') + '\nthis.XiangqiClassics = XiangqiClassics;', ctx);
  const games = ctx.XiangqiClassics.GAMES;
  assert.equal(games.length, 100);
  for (const g of games) {
    const start = E.parseFen(g.fen || E.INITIAL_FEN);
    assert.ok(start, g.id + ' valid FEN');
    const board = start.board.slice();
    let turn = start.turn;
    for (let i = 0; i < g.moves.length; i++) {
      const m = E.ucciToMove(board, turn, g.moves[i]);
      assert.ok(m, `${g.id} move #${i} (${g.moves[i]}) must be legal`);
      E.applyMoveInPlace(board, m);
      turn = E.opposite(turn);
    }
    if (g.cat === 'tactics') {
      const status = E.getGameStatus(board, turn, 0, []);
      assert.equal(status.over, true, `${g.id} tactic must terminate`);
      assert.equal(status.winner, 'w', `${g.id} tactic must end in Red win`);
    }
  }
});

test('R106 (3)+(4): honest Pikafish WASM NNUE claims across all 18 languages & README, zero ELO/Pure-JS remnants', () => {
  const readme = readFileSync('README.md', 'utf8');
  assert.doesNotMatch(readme, /\bELO\b|3000\+|Pure[-\s]?JS/i);
  assert.match(readme, /Pikafish WASM \+ CC0 NNUE/);

  assert.equal(Object.keys(messages).length, 18);
  for (const [lang, t] of Object.entries(messages)) {
    for (const [k, v] of Object.entries(t)) {
      const s = String(v);
      assert.doesNotMatch(s, /\bELO\b|3000|Pure[-\s]?JS|adapts to your device speed/i, `${lang}.${k} contains banned claim`);
    }
    assert.match(t.helpLevels, /Pikafish/i, `${lang}.helpLevels should mention Pikafish`);
    assert.match(t.helpLevels, /WASM/i, `${lang}.helpLevels should mention WASM`);
    assert.match(t.helpLevels, /NNUE/i, `${lang}.helpLevels should mention NNUE`);
    for (const reqKey of ['studyGuessHint', 'studyGuessHint1', 'studyGuessHint2', 'studyGuessHitHinted', 'studyGuessDoneHints', 'studyGuessHintsSuffix']) {
      assert.ok(t[reqKey]?.trim(), `${lang}.${reqKey} missing`);
    }
  }
});

test('R106 (1): guess mode anti-spoiler guards and two-stage hint markup/wiring exist', () => {
  const html = readFileSync('index.html', 'utf8');
  const appSrc = readFileSync('app.js', 'utf8');
  assert.match(html, /id="studyGuessBtn"[\s\S]*?id="studyGuessHintBtn"[^>]*hidden[^>]*data-text="studyGuessHint"/);
  assert.match(appSrc, /studyEvalPausedByGuess/);
  assert.match(appSrc, /studyGuessHintStage/);
  assert.match(appSrc, /studyGuessHintUsedThisPly/);
  assert.match(appSrc, /el\('studyEvalBtn'\)\.disabled = studyGuessMode;/);
  assert.match(appSrc, /'data-hint-stage': 'origin'/);
  assert.match(appSrc, /'data-hint-stage': 'arrow'/);
});
