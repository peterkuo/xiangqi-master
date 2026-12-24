import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const E = req('../engine.js');
globalThis.XiangqiEngine = E;
const AI = req('../ai.js');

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
