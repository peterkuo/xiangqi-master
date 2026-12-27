'use strict';

// Xiangqi Master AI adapter: runs KuihuaFish (modified Pikafish + CC0 Fairy-Stockfish Xiangqi NNUE)
// in a background Blob Web Worker in browsers (works on HTTP/HTTPS AND file:// offline single-file HTML),
// or directly in Node.js for unit tests. Exposes the exact same XiangqiAI interface as lightweight xiangqi.

const XiangqiAI = (() => {
  const E = typeof XiangqiEngine !== 'undefined' ? XiangqiEngine : require('./engine.js');
  const LiteAI = typeof XiangqiLiteAI !== 'undefined' ? XiangqiLiteAI : require('./lite-ai.js');

  // L1-L5 inherit calibrated lightweight JS engine (instant, zero WASM cold-start, verified monotonic ladder);
  // L6 (Grandmaster) and Evaluate run full-strength KuihuaFish WASM + CC0 NNUE.
  const LEVELS = {
    1: { engine: 'lite', ...LiteAI.LEVELS[1] },
    2: { engine: 'lite', ...LiteAI.LEVELS[2] },
    3: { engine: 'lite', ...LiteAI.LEVELS[3] },
    4: { engine: 'lite', ...LiteAI.LEVELS[4] },
    5: { engine: 'lite', ...LiteAI.LEVELS[5] },
    6: { engine: 'wasm', depth: 0, timeMs: 2200, multiPv: 1, pickPool: 1 } // Full Grandmaster strength
  };

  const EVAL_PROFILES = {
    fast: { timeMs: 650, maxDepth: 14 },
    deep: { timeMs: 2200, maxDepth: 18 },
    ultra: { timeMs: 6000, maxDepth: 24 }
  };

  function scoreToWinPct(cp, mate = null) {
    if (mate !== null) return mate > 0 ? 99 : 1;
    if (cp >= 9000) return 99;
    if (cp <= -9000) return 1;
    const pct = Math.round(100 / (1 + Math.exp(-cp / 320)));
    return Math.max(1, Math.min(99, pct));
  }

  function parseInfoLine(line) {
    if (!line.startsWith('info ') || !line.includes(' pv ')) return null;
    const depthMatch = /\bdepth (\d+)/.exec(line);
    const mpvMatch = /\bmultipv (\d+)/.exec(line);
    const cpMatch = /\bscore cp (-?\d+)/.exec(line);
    const mateMatch = /\bscore mate (-?\d+)/.exec(line);
    const wdlMatch = /\bwdl (\d+) (\d+) (\d+)/.exec(line);
    const pvMatch = /\bpv ([a-i]\d[a-i]\d)/.exec(line);
    if (!depthMatch || !pvMatch) return null;

    const depth = Number(depthMatch[1]);
    const multipv = mpvMatch ? Number(mpvMatch[1]) : 1;
    const mate = mateMatch ? Number(mateMatch[1]) : null;
    const cp = mate !== null ? (mate > 0 ? 20000 - Math.abs(mate) : -20000 + Math.abs(mate)) : (cpMatch ? Number(cpMatch[1]) : 0);
    let winPct;
    if (wdlMatch && mate === null) {
      const w = Number(wdlMatch[1]), d = Number(wdlMatch[2]);
      winPct = Math.max(1, Math.min(99, Math.round((w + d / 2) / 10)));
    } else {
      winPct = scoreToWinPct(cp, mate);
    }
    return { depth, multipv, cp, mate, winPct, ucci: pvMatch[1] };
  }

  function base64ToUint8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function gunzipBytes(gzBytes) {
    if (typeof DecompressionStream !== 'undefined' && typeof Blob !== 'undefined') {
      const stream = new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const buf = await new Response(stream).arrayBuffer();
      return new Uint8Array(buf);
    }
    throw Error('DecompressionStream unavailable');
  }

  // --- Browser Web Worker Backend ---
  const WORKER_SCRIPT = `
    let engine = null;
    self.onmessage = async (e) => {
      const msg = e.data;
      if (msg.type === 'init') {
        try {
          const factory = (new Function(msg.jsText + '; return KuihuaFish;'))();
          const netBytes = new Uint8Array(msg.netBuf);
          const wasmBytes = new Uint8Array(msg.wasmBuf);
          engine = await factory({
            instantiateWasm(imports, receiveInstance) {
              WebAssembly.instantiate(wasmBytes, imports)
                .then(res => receiveInstance(res.instance, res.module))
                .catch(err => self.postMessage({ type: 'fatal', message: String(err && err.message || err) }));
              return {};
            },
            preRun: [m => { m.FS.writeFile('/xiangqi-c07e94a5c7cb.nnue', netBytes); }],
            print: () => {},
            printErr: () => {}
          });
          engine.addMessageListener(line => self.postMessage({ type: 'line', line: String(line) }));
          engine.postMessage('uci');
          engine.postMessage('setoption name EvalFile value /xiangqi-c07e94a5c7cb.nnue');
          engine.postMessage('setoption name UCI_ShowWDL value true');
          engine.postMessage('setoption name Hash value 32');
          engine.postMessage('isready');
        } catch (err) {
          self.postMessage({ type: 'fatal', message: String(err && err.message || err) });
        }
      } else if (msg.type === 'cmd' && engine) {
        engine.postMessage(msg.cmd);
      }
    };
  `;

  let backendPromise = null;
  let activeJob = null;

  function createBrowserBackend() {
    return (async () => {
      let jsText, wasmBytes, netBytes;
      const embed = typeof window !== 'undefined' ? window.__XIANGQI_MASTER_EMBED__ : null;
      if (embed && embed.js && embed.wasmGzB64 && embed.netGzB64) {
        jsText = embed.js;
        [wasmBytes, netBytes] = await Promise.all([
          gunzipBytes(base64ToUint8(embed.wasmGzB64)),
          gunzipBytes(base64ToUint8(embed.netGzB64))
        ]);
      } else {
        const [jsRes, wasmRes, netRes] = await Promise.all([
          fetch('./vendor/kuihuafish/kuihuafish.js'),
          fetch('./vendor/kuihuafish/kuihuafish.wasm'),
          fetch('./vendor/kuihuafish/xiangqi-net.data')
        ]);
        if (!jsRes.ok || !wasmRes.ok || !netRes.ok) throw Error('Engine assets unavailable');
        jsText = await jsRes.text();
        wasmBytes = new Uint8Array(await wasmRes.arrayBuffer());
        netBytes = await gunzipBytes(new Uint8Array(await netRes.arrayBuffer()));
      }

      const blob = new Blob([WORKER_SCRIPT], { type: 'text/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);
      URL.revokeObjectURL(blobUrl);

      const listeners = new Set();
      let readyResolve, readyReject;
      const readyPromise = new Promise((res, rej) => { readyResolve = res; readyReject = rej; });

      worker.onmessage = ev => {
        const data = ev.data;
        if (data.type === 'fatal') {
          readyReject(Error(data.message));
        } else if (data.type === 'line') {
          if (data.line === 'readyok') readyResolve();
          for (const fn of listeners) fn(data.line);
        }
      };
      worker.onerror = err => readyReject(err);

      worker.postMessage(
        { type: 'init', jsText, wasmBuf: wasmBytes.buffer, netBuf: netBytes.buffer },
        [wasmBytes.buffer, netBytes.buffer]
      );
      await readyPromise;

      return {
        send: cmd => worker.postMessage({ type: 'cmd', cmd }),
        onLine: fn => { listeners.add(fn); return () => listeners.delete(fn); },
        close: () => { worker.terminate(); }
      };
    })();
  }

  function createNodeBackend() {
    return (async () => {
      const fs = require('node:fs');
      const path = require('node:path');
      const zlib = require('node:zlib');
      const dir = path.join(__dirname, 'vendor', 'kuihuafish');
      const KuihuaFish = require(path.join(dir, 'kuihuafish.js'));
      const wasmBinary = fs.readFileSync(path.join(dir, 'kuihuafish.wasm'));
      const netBytes = zlib.gunzipSync(fs.readFileSync(path.join(dir, 'xiangqi-net.data')));

      const listeners = new Set();
      let readyResolve;
      const readyPromise = new Promise(res => { readyResolve = res; });

      const mod = await KuihuaFish({
        wasmBinary,
        preRun: [m => { m.FS.writeFile('/xiangqi-c07e94a5c7cb.nnue', netBytes); }],
        print: () => {},
        printErr: () => {}
      });
      mod.addMessageListener(line => {
        const s = String(line);
        if (s === 'readyok') readyResolve();
        for (const fn of listeners) fn(s);
      });
      mod.postMessage('uci');
      mod.postMessage('setoption name EvalFile value /xiangqi-c07e94a5c7cb.nnue');
      mod.postMessage('setoption name UCI_ShowWDL value true');
      mod.postMessage('isready');
      await readyPromise;

      return {
        send: cmd => mod.postMessage(cmd),
        onLine: fn => { listeners.add(fn); return () => listeners.delete(fn); },
        close: () => { mod.postMessage('quit'); }
      };
    })();
  }

  function getBackend() {
    if (!backendPromise) {
      const isNode = typeof process !== 'undefined' && process.versions && process.versions.node && typeof Worker === 'undefined';
      backendPromise = (isNode ? createNodeBackend() : createBrowserBackend()).catch(err => {
        backendPromise = null;
        throw err;
      });
    }
    return backendPromise;
  }

  // Serialized UCI search runner so overlapping UI requests cleanly `stop` the prior search first.
  function runUciSearch({ fen, startFen = null, historyMoves = null, multiPv, depth, timeMs, searchMoves, signal, onInfo }) {
    const prev = activeJob;
    if (prev && prev.cancel) prev.cancel();

    let settled = false;
    let cancelFn = null;
    const jobPromise = (async () => {
      if (prev) await prev.promise.catch(() => {});
      if (signal && signal.aborted) return null;

      const engine = await getBackend();
      if (signal && signal.aborted) return null;

      return new Promise(resolve => {
        let stopSent = false;
        let abortTimer = null;
        const finish = bestUcci => {
          if (settled) return;
          settled = true;
          if (abortTimer) clearInterval(abortTimer);
          unsub();
          resolve(bestUcci);
        };

        const sendStop = () => {
          if (!stopSent && !settled) {
            stopSent = true;
            engine.send('stop');
          }
        };
        cancelFn = sendStop;

        const unsub = engine.onLine(line => {
          if (line.startsWith('info ')) {
            const parsed = parseInfoLine(line);
            if (parsed && onInfo) onInfo(parsed);
          } else if (line.startsWith('bestmove ')) {
            const bm = line.split(/\s+/)[1] || null;
            finish(bm);
          }
        });

        abortTimer = setInterval(() => {
          if (signal && signal.aborted) sendStop();
        }, 25);

        engine.send(`setoption name MultiPV value ${multiPv}`);
        if (startFen && Array.isArray(historyMoves) && historyMoves.length > 0) {
          engine.send(`position fen ${startFen} moves ${historyMoves.join(' ')}`);
        } else {
          engine.send(`position fen ${fen}`);
        }
        const goParts = ['go'];
        // In Pikafish/Stockfish UCI, pass either movetime OR depth (not both together)
        if (timeMs > 0 && depth <= 0) goParts.push('movetime', String(timeMs));
        else if (depth > 0 && timeMs <= 0) goParts.push('depth', String(depth));
        else if (timeMs > 0) goParts.push('movetime', String(timeMs));
        if (searchMoves && searchMoves.length > 0) {
          goParts.push('searchmoves', ...searchMoves);
        }
        engine.send(goParts.join(' '));
      });
    })();

    const wrapper = { promise: jobPromise, cancel: () => { if (cancelFn) cancelFn(); } };
    activeJob = wrapper;
    return jobPromise.finally(() => {
      if (activeJob === wrapper) activeJob = null;
    });
  }

  async function chooseMoveAsync(board, side, level = 4, options = {}) {
    const lv = Math.max(1, Math.min(6, Number(level) || 4));
    // L1-L5 delegate to calibrated lightweight JS engine (instant, zero WASM cold-start)
    if (lv <= 5 && !options.forceWasm) {
      return LiteAI.chooseMoveAsync(board, side, lv, options);
    }

    const cfg = LEVELS[6];
    const start = Date.now();
    const legal = E.generateLegalMoves(board, side);
    if (legal.length === 0) return null;
    if (legal.length === 1) {
      return { move: legal[0], score: 0, winPct: 50, depth: 1, elapsedMs: 0 };
    }

    const fen = E.boardToFen(board, side, 0, 1);
    const pvMap = new Map();
    let bestDepth = 1;

    const bestUcci = await runUciSearch({
      fen,
      startFen: options.startFen || null,
      historyMoves: options.historyMoves || null,
      multiPv: cfg.multiPv,
      depth: cfg.depth,
      timeMs: options.timeMs || cfg.timeMs,
      signal: options.signal || null,
      onInfo: info => {
        bestDepth = Math.max(bestDepth, info.depth);
        pvMap.set(info.multipv, info);
      }
    });

    if (options.signal && options.signal.aborted) return null;

    let chosenInfo = pvMap.get(1) || null;
    if (cfg.pickPool > 1 && pvMap.size > 1) {
      const candidates = [...pvMap.values()].sort((a, b) => b.cp - a.cp).slice(0, cfg.pickPool);
      chosenInfo = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const ucci = (chosenInfo && chosenInfo.ucci) || bestUcci;
    const move = (ucci && E.ucciToMove(board, side, ucci)) || legal[0];
    return {
      move,
      score: chosenInfo ? chosenInfo.cp : 0,
      winPct: chosenInfo ? chosenInfo.winPct : 50,
      depth: bestDepth,
      elapsedMs: Date.now() - start
    };
  }

  const OPP_MODEL = {
    1: { depth: 1, k: 5, temp: 260, timeMs: 80 },
    2: { depth: 3, k: 4, temp: 165, timeMs: 100 },
    3: { depth: 6, k: 3, temp: 105, timeMs: 120 },
    4: { depth: 9, k: 2, temp: 60, timeMs: 140 },
    5: { depth: 13, k: 2, temp: 28, timeMs: 160 }
  };

  const SELF_DEPTH = { 1: 2, 2: 4, 3: 7, 4: 10, 5: 14, 6: 99 };

  async function evaluateMovesAsync(board, side, selectedSq = -1, options = {}) {
    const profile = EVAL_PROFILES[options.profile] || EVAL_PROFILES.deep;
    const selfLevel = Number.isInteger(options.selfLevel) ? Math.max(1, Math.min(6, options.selfLevel)) : 6;
    const opponentLevel = Number.isInteger(options.opponentLevel) ? Math.max(1, Math.min(6, options.opponentLevel)) : 6;
    const targetDepth = Math.min(options.maxDepth || profile.maxDepth, SELF_DEPTH[selfLevel] || 99);
    const allLegal = E.generateLegalMoves(board, side);
    const targets = selectedSq >= 0 ? allLegal.filter(m => m.from === selectedSq) : allLegal;
    if (targets.length === 0) return [];

    const limit = Math.min(options.limit || (selectedSq >= 0 ? 5 : 3), targets.length);
    const fen = E.boardToFen(board, side, 0, 1);
    const searchMoves = selectedSq >= 0 ? targets.map(m => E.moveToUcci(m)) : null;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;

    const byDepth = new Map();
    let latestList = [];
    let latestDepth = 1;
    let lastEmit = 0;

    const buildList = map => {
      const out = [];
      for (const info of map.values()) {
        const m = E.ucciToMove(board, side, info.ucci);
        if (m) out.push({ move: m, score: info.cp, winPct: info.winPct });
      }
      out.sort((a, b) => b.score - a.score);
      return out.slice(0, limit);
    };

    await runUciSearch({
      fen,
      startFen: options.startFen || null,
      historyMoves: options.historyMoves || null,
      multiPv: limit,
      depth: targetDepth,
      timeMs: options.timeMs || profile.timeMs,
      searchMoves,
      signal: options.signal || null,
      onInfo: info => {
        if (!byDepth.has(info.depth)) byDepth.set(info.depth, new Map());
        const dMap = byDepth.get(info.depth);
        dMap.set(info.multipv, info);
        if (info.depth >= latestDepth && (dMap.size >= limit || Date.now() - lastEmit > 160)) {
          const list = buildList(dMap);
          if (list.length > 0) {
            latestList = list;
            latestDepth = info.depth;
            lastEmit = Date.now();
            if (onProgress) onProgress(latestList, latestDepth, false);
          }
        }
      }
    });

    if (options.signal && options.signal.aborted) return null;
    // Emit final highest completed depth that has all `limit` MultiPV lines
    if (byDepth.size > 0) {
      const depthsDesc = [...byDepth.keys()].sort((a, b) => b - a);
      const bestD = depthsDesc.find(d => byDepth.get(d).size >= limit) ?? depthsDesc[0];
      const list = buildList(byDepth.get(bestD));
      if (list.length > 0) {
        latestList = list;
        latestDepth = bestD;
      }
    }
    if (opponentLevel < 6 && OPP_MODEL[opponentLevel] && latestList.length > 0) {
      const opp = OPP_MODEL[opponentLevel];
      const oppSide = E.opposite(side);
      const adjusted = [];
      for (const item of latestList) {
        if (options.signal && options.signal.aborted) return null;
        const nextBoard = board.slice();
        E.applyMoveInPlace(nextBoard, item.move);
        const oppLegal = E.generateLegalMoves(nextBoard, oppSide);
        if (oppLegal.length === 0) {
          adjusted.push({ move: item.move, score: 20000, winPct: 99 });
          continue;
        }
        const afterFen = E.boardToFen(nextBoard, oppSide, 0, 1);
        const oppPv = new Map();
        await runUciSearch({
          fen: afterFen,
          multiPv: Math.min(opp.k, oppLegal.length),
          depth: opp.depth,
          timeMs: opp.timeMs,
          signal: options.signal || null,
          onInfo: info => { oppPv.set(info.multipv, info); }
        });
        if (options.signal && options.signal.aborted) return null;
        const vals = [...oppPv.values()].sort((a, b) => b.cp - a.cp);
        if (vals.length === 0) {
          adjusted.push(item);
        } else {
          const bestOpp = vals[0].cp;
          if (Math.abs(bestOpp) >= 18000) {
            const sc = -bestOpp;
            adjusted.push({ move: item.move, score: sc, winPct: scoreToWinPct(sc, vals[0].mate !== null ? -vals[0].mate : null) });
          } else {
            let wSum = 0, sSum = 0;
            for (const v of vals) {
              const w = Math.exp((v.cp - bestOpp) / opp.temp);
              wSum += w;
              sSum += w * (-v.cp);
            }
            const expCp = Math.round(sSum / wSum);
            adjusted.push({ move: item.move, score: expCp, winPct: scoreToWinPct(expCp) });
          }
        }
      }
      adjusted.sort((a, b) => b.score - a.score);
      latestList = adjusted;
    }
    if (onProgress && latestList.length > 0) onProgress(latestList, latestDepth, true);
    return latestList;
  }

  async function shutdown() {
    if (!backendPromise) return;
    const p = backendPromise;
    backendPromise = null;
    try {
      const b = await p;
      if (b && b.close) b.close();
    } catch {}
  }

  return {
    LEVELS,
    EVAL_PROFILES,
    scoreToWinPct,
    chooseMoveAsync,
    evaluateMovesAsync,
    shutdown
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = XiangqiAI;
}
