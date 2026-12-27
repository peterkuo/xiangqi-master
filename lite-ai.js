'use strict';

// Pure JS Xiangqi AI with 6 human-understandable levels, opening book,
// PVS + Null-Move Pruning + LMR + Killer/History ordering + Transposition Table,
// device-adaptive time/node budgets, and progressive iterative-deepening evaluation.

const XiangqiLiteAI = (() => {
  const E = typeof XiangqiEngine !== 'undefined' ? XiangqiEngine : require('./engine.js');

  const DEFAULT_PARAMS = {
    valR: 920,
    valC: 460,
    valN: 410,
    valA: 205,
    valB: 205,
    valP: 100,
    pstScale: 1.0,
    defSynergy: 28,
    noAdvisorPen: 35,
    endgameKnight: 18,
    endgameCannon: -14,
    crossedPawnBonus: 0,
    centralCannonBonus: 0,
    rookRankBonus: 0
  };

  function compileParams(raw) {
    const p = raw ? { ...DEFAULT_PARAMS, ...raw } : { ...DEFAULT_PARAMS };
    p._pv = { K: 10000, R: p.valR, C: p.valC, N: p.valN, A: p.valA, B: p.valB, P: p.valP };
    return p;
  }

  let activeParams = compileParams(DEFAULT_PARAMS);

  function setParams(next) {
    if (next && typeof next === 'object') {
      activeParams = compileParams(next);
    }
    return getParams();
  }

  function getParams() {
    const out = {};
    for (const k of Object.keys(DEFAULT_PARAMS)) out[k] = activeParams[k];
    return out;
  }

  // Piece-square tables from Red's perspective (row 0 = top/Black back rank, row 9 = bottom/Red back rank)
  const PST_PAWN = [
     0,  3,  6,  9, 12,  9,  6,  3,  0,
    18, 38, 60, 84, 98, 84, 60, 38, 18,
    14, 28, 46, 64, 80, 64, 46, 28, 14,
    10, 22, 32, 38, 44, 38, 32, 22, 10,
     6, 12, 18, 24, 28, 24, 18, 12,  6,
     2,  0,  8,  0,  8,  0,  8,  0,  2,
     0,  0, -2,  0,  4,  0, -2,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0,  0
  ];

  const PST_HORSE = [
     4,  8, 16, 12,  4, 12, 16,  8,  4,
     4, 10, 28, 18,  8, 18, 28, 10,  4,
    12, 14, 18, 22, 18, 22, 18, 14, 12,
     8, 24, 18, 26, 22, 26, 18, 24,  8,
     6, 16, 14, 20, 18, 20, 14, 16,  6,
     4, 12, 16, 14, 12, 14, 16, 12,  4,
     2,  6,  8,  6, 10,  6,  8,  6,  2,
     4,  2,  8,  8,  4,  8,  8,  2,  4,
     0,  2,  4,  4, -2,  4,  4,  2,  0,
     0, -4,  0,  0,  0,  0,  0, -4,  0
  ];

  const PST_CANNON = [
     6,  4,  0, -10, -12, -10,  0,  4,  6,
     2,  2,  0,  -4, -14,  -4,  0,  2,  2,
     2,  2,  0, -10,  -8, -10,  0,  2,  2,
     0,  0, -2,   4,  12,   4, -2,  0,  0,
     0,  0,  0,   2,  10,   2,  0,  0,  0,
    -2,  0,  4,   2,   8,   2,  4,  0, -2,
     0,  0,  0,   2,   4,   2,  0,  0,  0,
     4,  0,  8,   6,  12,   6,  8,  0,  4,
     0,  2,  4,   6,   6,   6,  4,  2,  0,
     0,  0,  2,   6,   6,   6,  2,  0,  0
  ];

  const PST_ROOK = [
    14, 14, 12, 18, 16, 18, 12, 14, 14,
    16, 22, 18, 26, 28, 26, 18, 22, 16,
    12, 12, 12, 18, 18, 18, 12, 12, 12,
    12, 18, 16, 22, 22, 22, 16, 18, 12,
    12, 14, 12, 18, 18, 18, 12, 14, 12,
    12, 16, 14, 20, 20, 20, 14, 16, 12,
     6, 10,  8, 14, 14, 14,  8, 10,  6,
     4,  8,  6, 14, 12, 14,  6,  8,  4,
     8,  4,  8, 16,  8, 16,  8,  4,  8,
    -2, 10,  6, 14, 12, 14,  6, 10, -2
  ];

  const PST_KING = [
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0,  0,  0,  0, 0, 0, 0,
     0, 0, 0, -4, -6, -4, 0, 0, 0,
     0, 0, 0,  0,  2,  0, 0, 0, 0,
     0, 0, 0,  2,  8,  2, 0, 0, 0
  ];

  const PST_ADVISOR = [
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 2, 0, 2, 0, 0, 0,
     0, 0, 0, 0, 10, 0, 0, 0, 0,
     0, 0, 0, 4, 0, 4, 0, 0, 0
  ];

  const PST_ELEPHANT = [
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 2, 0, 0, 0, 2, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 0, 0, 10, 0, 0, 0, 0,
     0, 0, 0, 0, 0, 0, 0, 0, 0,
     0, 0, 4, 0, 0, 0, 4, 0, 0
  ];

  const PST_MAP = {
    K: PST_KING, A: PST_ADVISOR, B: PST_ELEPHANT,
    R: PST_ROOK, N: PST_HORSE, C: PST_CANNON, P: PST_PAWN
  };

  // Compact classical opening book keyed by board+turn FEN prefix
  const OPENING_BOOK = {
    // Initial position (Red to move): 中炮, 仙人指路, 飛相, 起馬
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w': ['h2e2', 'b2e2', 'g3g4', 'c3c4', 'c0e2', 'h0g2'],
    // Initial position (Black to move)
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR b': ['h7e7', 'b7e7', 'c6c5', 'g6g5', 'g9e7', 'b9c7'],
    // After Red 炮二平五 (h2e2): Black responds 屏風馬 / 順炮 / 反宮馬
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RNBAKABNR b': ['h9g7', 'b9c7', 'h7e7', 'b7e7'],
    // After Red 炮八平五 (b2e2)
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/4C2C1/9/RNBAKABNR b': ['b9c7', 'h9g7', 'b7e7', 'h7e7'],
    // After Red 炮二平五, Black 馬8進7 (h9g7): Red 馬二進三
    'rnbakab1r/9/1c4nc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RNBAKABNR w': ['h0g2', 'b0c2'],
    // After Red 炮二平五, Black 馬8進7, Red 馬二進三 (h0g2): Black 車9平8 / 卒7進1 / 馬2進3
    'rnbakab1r/9/1c4nc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1N2/9/RNBAKAB1R b': ['i9h9', 'b9c7', 'g6g5'],
    // After Red 兵三進一 (g3g4) 仙人指路: Black 卒底炮 / 對挺卒 / 飛象
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/6P2/P1P1P3P/1C5C1/9/RNBAKABNR b': ['b7c7', 'g6g5', 'g9e7', 'h9g7'],
    // After Red 兵七進一 (c3c4) 仙人指路
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/2P6/P3P1P1P/1C5C1/9/RNBAKABNR b': ['h7g7', 'c6c5', 'c9e7', 'b9c7'],
    // After Red 相七進五 (c0e2) 飛相局
    'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2B2C1/9/RN1AKABNR b': ['h7e7', 'b7e7', 'h9g7', 'c6c5']
  };

  // Six calibrated levels with node caps (deterministic on L4-L6) and time caps (responsive on phones)
  const LEVELS = {
    1: { maxDepth: 1, maxNodes: 420, timeMs: 120, noise: 165, quiesce: true, blunderRate: 0.14, book: false, nmp: false, lmr: false },
    2: { maxDepth: 2, maxNodes: 2600, timeMs: 180, noise: 38, quiesce: true, blunderRate: 0.02, book: false, nmp: false, lmr: false },
    3: { maxDepth: 3, maxNodes: 6400, timeMs: 280, noise: 12, quiesce: true, blunderRate: 0, book: true, nmp: false, lmr: true },
    4: { maxDepth: 4, maxNodes: 8500, timeMs: 360, noise: 0, quiesce: true, blunderRate: 0, book: true, nmp: true, lmr: true },
    5: { maxDepth: 5, maxNodes: 26000, timeMs: 450, noise: 0, quiesce: true, blunderRate: 0, book: true, nmp: true, lmr: true },
    6: { maxDepth: 8, maxNodes: 100000, timeMs: 950, noise: 0, quiesce: true, blunderRate: 0, book: true, nmp: true, lmr: true }
  };

  // Three evaluation strength presets for progressive background refinement
  const EVAL_PROFILES = {
    fast: { maxDepth: 3, maxNodes: 36000, timeMs: 650 },
    deep: { maxDepth: 5, maxNodes: 165000, timeMs: 2200 },
    ultra: { maxDepth: 8, maxNodes: 560000, timeMs: 6500 }
  };

  // Deterministic Zobrist keys (32-bit xorshift pair)
  const PIECE_TYPES = ['K', 'A', 'B', 'R', 'N', 'C', 'P', 'k', 'a', 'b', 'r', 'n', 'c', 'p'];
  const PIECE_INDEX = Object.fromEntries(PIECE_TYPES.map((p, i) => [p, i]));
  const ZOBRIST_HI = new Uint32Array(14 * 90);
  const ZOBRIST_LO = new Uint32Array(14 * 90);
  let seed = 0x9e3779b9;
  const nextRand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
  for (let i = 0; i < 14 * 90; i++) {
    ZOBRIST_HI[i] = nextRand();
    ZOBRIST_LO[i] = nextRand();
  }
  const TURN_HI = nextRand(), TURN_LO = nextRand();

  // Zero-allocation lossless 53-bit Zobrist hash (eliminates JS float-rounding & sign-bit collisions)
  function hashBoard(board, turn) {
    let hi = 0, lo = 0;
    for (let sq = 0; sq < 90; sq++) {
      const p = board[sq];
      if (!p) continue;
      const idx = PIECE_INDEX[p] * 90 + sq;
      hi ^= ZOBRIST_HI[idx];
      lo ^= ZOBRIST_LO[idx];
    }
    if (turn === 'b') { hi ^= TURN_HI; lo ^= TURN_LO; }
    return ((hi & 0x1fffff) * 4294967296) + (lo >>> 0);
  }

  function makeRng(seedVal) {
    if (seedVal === undefined || seedVal === null) return Math.random;
    let s = (Number(seedVal) >>> 0) || 1;
    return () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }

  function evaluate(board, side, params = activeParams) {
    const P = (params && params._pv) ? params : activeParams;
    const pv = P._pv;
    const pstScale = P.pstScale;
    const hasExtra = P.rookRankBonus !== 0 || P.crossedPawnBonus !== 0 || P.centralCannonBonus !== 0;
    let redScore = 0, blackScore = 0;
    let redA = 0, redB = 0, blackA = 0, blackB = 0;
    let redR = 0, blackR = 0, totalPieces = 0;

    for (let sq = 0; sq < 90; sq++) {
      const p = board[sq];
      if (!p) continue;
      totalPieces++;
      const t = p.toUpperCase();
      if (E.isRed(p)) {
        redScore += pv[t] + (pstScale === 1 ? PST_MAP[t][sq] : PST_MAP[t][sq] * pstScale);
        if (t === 'A') redA++;
        else if (t === 'B') redB++;
        else if (t === 'R') {
          redR++;
          if (hasExtra && sq < 45) redScore += P.rookRankBonus;
        } else if (hasExtra) {
          if (t === 'P' && sq < 45) redScore += P.crossedPawnBonus;
          else if (t === 'C' && (sq % 9) === 4) redScore += P.centralCannonBonus;
        }
      } else {
        const r = (sq / 9) | 0, c = sq - r * 9;
        const mirrored = (9 - r) * 9 + c;
        blackScore += pv[t] + (pstScale === 1 ? PST_MAP[t][mirrored] : PST_MAP[t][mirrored] * pstScale);
        if (t === 'A') blackA++;
        else if (t === 'B') blackB++;
        else if (t === 'R') {
          blackR++;
          if (hasExtra && r >= 5) blackScore += P.rookRankBonus;
        } else if (hasExtra) {
          if (t === 'P' && r >= 5) blackScore += P.crossedPawnBonus;
          else if (t === 'C' && c === 4) blackScore += P.centralCannonBonus;
        }
      }
    }

    // Defensive synergy: intact Advisors + Elephants protect well against Rooks
    if (blackR > 0) {
      if (redA === 2 && redB === 2) redScore += P.defSynergy;
      else if (redA === 0) redScore -= P.noAdvisorPen;
    }
    if (redR > 0) {
      if (blackA === 2 && blackB === 2) blackScore += P.defSynergy;
      else if (blackA === 0) blackScore -= P.noAdvisorPen;
    }

    // Endgame adjustment: Knights grow slightly stronger as board clears, Cannons lose screens
    if (totalPieces <= 16) {
      for (let sq = 0; sq < 90; sq++) {
        const p = board[sq];
        if (!p) continue;
        if (p === 'N') redScore += P.endgameKnight;
        else if (p === 'n') blackScore += P.endgameKnight;
        else if (p === 'C') redScore += P.endgameCannon;
        else if (p === 'c') blackScore += P.endgameCannon;
      }
    }

    const diff = Math.round(redScore - blackScore);
    return side === 'w' ? diff : -diff;
  }

  function hasMajorPiece(board, side) {
    for (let sq = 0; sq < 90; sq++) {
      const p = board[sq];
      if (!p || E.sideOf(p) !== side) continue;
      const t = p.toUpperCase();
      if (t === 'R' || t === 'N' || t === 'C') return true;
    }
    return false;
  }

  function scoreToWinPct(score) {
    if (score >= 9000) return 99;
    if (score <= -9000) return 1;
    const pct = Math.round(100 / (1 + Math.exp(-score / 340)));
    return Math.max(1, Math.min(99, pct));
  }

  const MATE_SCORE = 20000;
  const MATE_BOUND = MATE_SCORE - 500;
  const TT_MAX = 65536;

  function createSearchState(cfg, deadline, signal, historyCounts, params) {
    return {
      cfg,
      deadline,
      signal,
      params: params || activeParams,
      historyCounts: historyCounts || null,
      nodes: 0,
      aborted: false,
      allowAbort: true,
      tt: new Map(),
      killers: Array.from({ length: 32 }, () => [0, 0]),
      history: new Int32Array(90 * 90),
      lastYield: Date.now()
    };
  }

  function orderMoves(moves, ttBestKey, ply, st) {
    const k1 = st && ply < 32 ? st.killers[ply][0] : 0;
    const k2 = st && ply < 32 ? st.killers[ply][1] : 0;
    const hist = st ? st.history : null;
    const pv = ((st && st.params && st.params._pv) || activeParams._pv);

    const scoreOf = m => {
      const key = (m.from << 7) | m.to;
      if (key === ttBestKey) return 1000000;
      if (m.captured) {
        return 100000 + pv[m.captured.toUpperCase()] * 10 - pv[m.piece.toUpperCase()];
      }
      if (key === k1) return 90000;
      if (key === k2) return 85000;
      return hist ? hist[m.from * 90 + m.to] : 0;
    };

    return moves.sort((a, b) => scoreOf(b) - scoreOf(a));
  }

  function shouldStop(st) {
    if (st.aborted) return true;
    if (st.signal && st.signal.aborted) { st.aborted = true; return true; }
    if (!st.allowAbort) return false;
    if (st.nodes >= st.cfg.maxNodes) { st.aborted = true; return true; }
    if ((st.nodes & 255) === 0 && Date.now() >= st.deadline) { st.aborted = true; return true; }
    return false;
  }

  function quiesce(board, side, alpha, beta, qDepth, st) {
    st.nodes++;
    if (shouldStop(st)) return 0;

    const inCheck = E.isInCheck(board, side);
    if (!inCheck) {
      const standPat = evaluate(board, side, st.params);
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
      if (qDepth >= 5) return alpha;
    } else if (qDepth >= 6) {
      return evaluate(board, side, st.params);
    }

    // When in check, must search all legal evasions (cannot stand pat while being checkmated!)
    const moves = orderMoves(E.generateLegalMoves(board, side, !inCheck), 0, 31, st);
    if (inCheck && moves.length === 0) return -MATE_SCORE + 20 + qDepth;

    for (const m of moves) {
      const cap = E.applyMoveInPlace(board, m);
      const score = -quiesce(board, E.opposite(side), -beta, -alpha, qDepth + 1, st);
      E.undoMoveInPlace(board, m, cap);
      if (st.aborted) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function toTtScore(score, ply) {
    if (score > MATE_BOUND) return score + ply;
    if (score < -MATE_BOUND) return score - ply;
    return score;
  }

  function fromTtScore(score, ply) {
    if (score > MATE_BOUND) return score - ply;
    if (score < -MATE_BOUND) return score + ply;
    return score;
  }

  function negamax(board, side, depth, alpha, beta, ply, allowNull, st) {
    st.nodes++;
    if (shouldStop(st)) return 0;

    const hKey = hashBoard(board, side);
    const origAlpha = alpha;
    const ttEntry = st.tt.get(hKey);
    if (ttEntry && ttEntry.depth >= depth) {
      const ttSc = fromTtScore(ttEntry.score, ply);
      if (ttEntry.flag === 0) return ttSc;
      if (ttEntry.flag === 1 && ttSc > alpha) alpha = ttSc;
      else if (ttEntry.flag === 2 && ttSc < beta) beta = ttSc;
      if (alpha >= beta) return ttSc;
    }

    const inCheck = E.isInCheck(board, side);
    if (inCheck && depth <= 0 && ply < 14) depth = 1; // Check extension

    if (depth <= 0) {
      return st.cfg.quiesce ? quiesce(board, side, alpha, beta, 0, st) : evaluate(board, side, st.params);
    }

    // Null-Move Pruning: only at depth >= 4 and ply >= 2 so immediate quiet tactical replies (like Cannon pins) are never pruned
    if (st.cfg.nmp && allowNull && !inCheck && depth >= 4 && ply >= 2 && hasMajorPiece(board, side)) {
      const r = depth >= 7 ? 3 : 2;
      const nullScore = -negamax(board, E.opposite(side), depth - 1 - r, -beta, -beta + 1, ply + 1, false, st);
      if (st.aborted) return 0;
      if (nullScore >= beta) return beta;
    }

    const moves = orderMoves(E.generateLegalMoves(board, side), ttEntry ? ttEntry.bestKey : 0, ply, st);
    if (moves.length === 0) {
      return -MATE_SCORE + ply;
    }

    let bestScore = -Infinity;
    let bestKey = 0;
    let sawRepetition = false;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const cap = E.applyMoveInPlace(board, m);
      let score;

      const nextSide = E.opposite(side);
      if (ply > 0 && st.historyCounts && (st.historyCounts.get(E.positionKey(board, nextSide)) || 0) >= 2) {
        score = E.isInCheck(board, nextSide) ? (-MATE_SCORE + ply + 1) : 0;
        sawRepetition = true;
      } else if (i === 0) {
        // Full window on Principal Variation move
        score = -negamax(board, E.opposite(side), depth - 1, -beta, -alpha, ply + 1, true, st);
      } else {
        // Late Move Reductions (LMR) + Principal Variation Search (PVS)
        // Never reduce at ply <= 1 so the opponent's immediate quiet tactical replies are always searched at full depth
        let reduction = 0;
        if (st.cfg.lmr && ply >= 2 && depth >= 3 && i >= 4 && !inCheck && !m.captured) {
          reduction = (i >= 10 && depth >= 5) ? 2 : 1;
        }
        score = -negamax(board, E.opposite(side), depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true, st);
        if (!st.aborted && score > alpha && reduction > 0) {
          score = -negamax(board, E.opposite(side), depth - 1, -alpha - 1, -alpha, ply + 1, true, st);
        }
        if (!st.aborted && score > alpha && score < beta) {
          score = -negamax(board, E.opposite(side), depth - 1, -beta, -alpha, ply + 1, true, st);
        }
      }

      E.undoMoveInPlace(board, m, cap);
      if (st.aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestKey = (m.from << 7) | m.to;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (!m.captured && ply < 32) {
          const mk = (m.from << 7) | m.to;
          if (st.killers[ply][0] !== mk) {
            st.killers[ply][1] = st.killers[ply][0];
            st.killers[ply][0] = mk;
          }
          st.history[m.from * 90 + m.to] += depth * depth;
        }
        break;
      }
    }

    if (!sawRepetition) {
      if (st.tt.size >= TT_MAX) st.tt.clear();
      const flag = bestScore <= origAlpha ? 2 : (bestScore >= beta ? 1 : 0);
      st.tt.set(hKey, { depth, score: toTtScore(bestScore, ply), flag, bestKey });
    }
    return bestScore;
  }

  const yieldTick = () => new Promise(resolve => setTimeout(resolve, 0));

  function probeBook(board, side, rng) {
    const fenPrefix = E.boardToFen(board, side, 0, 1).split(' ').slice(0, 2).join(' ');
    const list = OPENING_BOOK[fenPrefix];
    if (!list || list.length === 0) return null;
    const pick = list[Math.floor(rng() * list.length)];
    return E.ucciToMove(board, side, pick);
  }

  async function chooseMoveAsync(board, side, level = 3, options = {}) {
    const baseCfg = LEVELS[level] || LEVELS[3];
    const cfg = options.maxNodes ? { ...baseCfg, maxNodes: options.maxNodes } : baseCfg;
    const params = options.params ? compileParams(options.params) : activeParams;
    const rng = makeRng(options.seed);
    const start = Date.now();
    const deadline = start + (options.timeMs || cfg.timeMs);
    const signal = options.signal || null;
    const historyCounts = options.historyCounts || null;

    const legal = E.generateLegalMoves(board, side);
    if (legal.length === 0) return null;
    if (legal.length === 1) {
      const sc = evaluate(board, side, params);
      return { move: legal[0], score: sc, winPct: scoreToWinPct(sc), depth: 1, nodes: 1, elapsedMs: 0 };
    }

    // Opening book hit for Level 3..6 (can be disabled in headless benchmarks)
    if (cfg.book && !options.disableBook) {
      const bookMove = probeBook(board, side, rng);
      if (bookMove) {
        const sc = evaluate(board, side, params);
        return { move: bookMove, score: sc, winPct: scoreToWinPct(sc), depth: 1, nodes: 1, elapsedMs: Date.now() - start, fromBook: true };
      }
    }

    const workBoard = board.slice();
    const st = createSearchState(cfg, deadline, signal, historyCounts, params);
    let scoredMoves = legal.map(m => ({ move: m, score: 0 }));
    let completedDepth = 0;

    for (let depth = 1; depth <= cfg.maxDepth; depth++) {
      // Guarantee depth 1 always finishes so timeout never leaves uninitialized 0-score moves
      st.allowAbort = depth > 1;
      const iterScores = [];
      let alpha = -MATE_SCORE * 2;
      const beta = MATE_SCORE * 2;
      const ordered = depth === 1 ? orderMoves(legal.slice(), 0, 0, st) : scoredMoves.map(x => x.move);

      const needExactRoot = cfg.noise > 0 || cfg.blunderRate > 0;
      for (let i = 0; i < ordered.length; i++) {
        const m = ordered[i];
        const cap = E.applyMoveInPlace(workBoard, m);
        const nextSide = E.opposite(side);
        let score;
        if (historyCounts && (historyCounts.get(E.positionKey(workBoard, nextSide)) || 0) >= 2) {
          score = E.isInCheck(workBoard, nextSide) ? (-MATE_SCORE + 1) : 0;
        } else if (i === 0 || needExactRoot) {
          score = -negamax(workBoard, nextSide, depth - 1, -MATE_SCORE * 2, MATE_SCORE * 2, 1, true, st);
        } else {
          score = -negamax(workBoard, nextSide, depth - 1, -alpha - 1, -alpha, 1, true, st);
          if (!st.aborted && score > alpha) {
            score = -negamax(workBoard, nextSide, depth - 1, -beta, -alpha, 1, true, st);
          }
        }
        E.undoMoveInPlace(workBoard, m, cap);

        if (st.aborted) break;
        iterScores.push({ move: m, score });
        if (score > alpha) alpha = score;

        if (depth > 1 && Date.now() - st.lastYield >= 12) {
          await yieldTick();
          st.lastYield = Date.now();
          if (signal && signal.aborted) { st.aborted = true; break; }
        }
      }

      if (st.aborted) break;
      iterScores.sort((a, b) => b.score - a.score);
      scoredMoves = iterScores;
      completedDepth = depth;
      if (scoredMoves[0].score > MATE_BOUND) break;
    }

    if (signal && signal.aborted) return null;

    let chosen = scoredMoves[0];
    const hasForcedMate = scoredMoves[0].score > MATE_BOUND;
    if (!hasForcedMate) {
      if (cfg.blunderRate > 0 && scoredMoves.length > 1 && rng() < cfg.blunderRate) {
        // Controlled human-like inaccuracy: on Level 2, avoid throwing away a major piece (>= 300cp)
        const maxDrop = level >= 2 ? 260 : 9999;
        const pool = scoredMoves.slice(0, Math.min(5, scoredMoves.length))
          .filter(x => scoredMoves[0].score - x.score <= maxDrop);
        if (pool.length > 1) chosen = pool[Math.floor(rng() * pool.length)];
      } else if (cfg.noise > 0 && scoredMoves.length > 1) {
        let bestNoisy = -Infinity;
        for (const item of scoredMoves) {
          const noisy = item.score + (rng() * 2 - 1) * cfg.noise;
          if (noisy > bestNoisy) { bestNoisy = noisy; chosen = item; }
        }
      }
    }

    return {
      move: chosen.move,
      score: chosen.score,
      winPct: scoreToWinPct(chosen.score),
      depth: completedDepth || 1,
      nodes: st.nodes,
      elapsedMs: Date.now() - start
    };
  }

  const OPP_MODEL = {
    1: { k: 6, temp: 240 },
    2: { k: 5, temp: 150 },
    3: { k: 4, temp: 90 },
    4: { k: 3, temp: 48 },
    5: { k: 2, temp: 22 }
  };

  function evalAgainstOpponent(workBoard, mySide, deepMyScore, oppCfg, st) {
    const oppSide = E.opposite(mySide);
    const replies = orderMoves(E.generateLegalMoves(workBoard, oppSide), 0, 1, st);
    if (replies.length === 0) return MATE_SCORE - 1;
    const scores = [];
    for (let i = 0; i < replies.length; i++) {
      const r = replies[i];
      const cap = E.applyMoveInPlace(workBoard, r);
      const s = -quiesce(workBoard, mySide, -MATE_SCORE * 2, MATE_SCORE * 2, 2, st);
      E.undoMoveInPlace(workBoard, r, cap);
      if (st.aborted) return deepMyScore;
      scores.push(s);
    }
    if (scores.length === 0) return deepMyScore;
    scores.sort((a, b) => b - a);
    // Anchor the opponent's best refutation to at least the deep search refutation (-deepMyScore)
    // so tactical blunders (e.g. hanging a Cannon) are NEVER hidden by shallow horizon!
    const deepOppRefutation = -deepMyScore;
    if (deepOppRefutation > scores[0]) scores[0] = deepOppRefutation;
    const bestOpp = scores[0];
    if (bestOpp <= -MATE_SCORE + 100 || bestOpp >= MATE_SCORE - 100) return -bestOpp;
    const topK = scores.slice(0, oppCfg.k);
    let wSum = 0, sSum = 0;
    for (const s of topK) {
      const w = Math.exp((s - bestOpp) / oppCfg.temp);
      wSum += w;
      sSum += w * (-s);
    }
    return Math.round(sSum / wSum);
  }

  const SELF_DEPTH = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 6, 6: 99 };

  // Progressive iterative-deepening move evaluation.
  // Calls options.onProgress(topMoves, depth, isDone) after each completed depth so the UI refines smoothly.
  async function evaluateMovesAsync(board, side, selectedSq = -1, options = {}) {
    const profile = EVAL_PROFILES[options.profile] || EVAL_PROFILES.fast;
    const selfLevel = Number.isInteger(options.selfLevel) ? Math.max(1, Math.min(6, options.selfLevel)) : 6;
    const opponentLevel = Number.isInteger(options.opponentLevel) ? Math.max(1, Math.min(6, options.opponentLevel)) : 6;
    const start = Date.now();
    const timeMs = options.timeMs || profile.timeMs;
    const maxDepth = Math.min(options.maxDepth || profile.maxDepth, SELF_DEPTH[selfLevel] || 99);
    const maxNodes = options.maxNodes || profile.maxNodes;
    const signal = options.signal || null;
    const limit = options.limit || (selectedSq >= 0 ? 5 : 3);
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;

    const allLegal = E.generateLegalMoves(board, side);
    const targets = selectedSq >= 0 ? allLegal.filter(m => m.from === selectedSq) : allLegal;
    if (targets.length === 0) return [];

    const workBoard = board.slice();
    const cfg = { maxDepth, maxNodes, timeMs, quiesce: true, nmp: false, lmr: true };
    const st = createSearchState(cfg, start + timeMs, signal, options.historyCounts || null);

    // Depth 1 fast pass over all target moves
    let ranked = [];
    for (const m of orderMoves(targets.slice(), 0, 0, st)) {
      const cap = E.applyMoveInPlace(workBoard, m);
      const nextSide = E.opposite(side);
      const score = (st.historyCounts && (st.historyCounts.get(E.positionKey(workBoard, nextSide)) || 0) >= 2)
        ? (E.isInCheck(workBoard, nextSide) ? (-MATE_SCORE + 1) : 0)
        : -negamax(workBoard, nextSide, 0, -MATE_SCORE * 2, MATE_SCORE * 2, 1, false, st);
      E.undoMoveInPlace(workBoard, m, cap);
      ranked.push({ move: m, score, winPct: scoreToWinPct(score) });
    }
    ranked.sort((a, b) => b.score - a.score);
    let completedDepth = 1;
    if (signal && signal.aborted) return null;
    if (onProgress) onProgress(ranked.slice(0, limit), 1, maxDepth <= 1);

    // Progressive deepening: keep ALL moves at depth 2 so quiet defensive moves are never dropped early;
    // at depth 3+, focus on top candidates and use soft lower-bound pruning beyond the top `limit` moves.
    for (let depth = 2; depth <= maxDepth; depth++) {
      if (st.aborted) break;
      const iter = [];
      const poolSize = selectedSq >= 0
        ? ranked.length
        : (depth === 2 ? ranked.length : Math.min(18, ranked.length));
      const pool = ranked.slice(0, poolSize);

      for (let i = 0; i < pool.length; i++) {
        const item = pool[i];
        const cap = E.applyMoveInPlace(workBoard, item.move);
        const nextSide = E.opposite(side);
        // Once we have `limit` exact scores, prune clearly inferior moves faster with a safe margin
        let alphaBound = -MATE_SCORE * 2;
        if (iter.length >= limit) {
          const sortedSoFar = iter.map(x => x.score).sort((a, b) => b - a);
          alphaBound = sortedSoFar[limit - 1] - 60;
        }
        const score = (st.historyCounts && (st.historyCounts.get(E.positionKey(workBoard, nextSide)) || 0) >= 2)
          ? (E.isInCheck(workBoard, nextSide) ? (-MATE_SCORE + 1) : 0)
          : -negamax(workBoard, nextSide, depth - 1, -MATE_SCORE * 2, -alphaBound, 1, true, st);
        E.undoMoveInPlace(workBoard, item.move, cap);
        if (st.aborted) break;
        iter.push({ move: item.move, score, winPct: scoreToWinPct(score) });

        if (Date.now() - st.lastYield >= 12) {
          await yieldTick();
          st.lastYield = Date.now();
          if (signal && signal.aborted) { st.aborted = true; break; }
        }
      }
      if (st.aborted || iter.length < pool.length) break;
      iter.sort((a, b) => b.score - a.score);
      ranked = iter;
      completedDepth = depth;
      if (onProgress) onProgress(ranked.slice(0, limit), depth, depth === maxDepth);
      if (ranked[0].score > MATE_SCORE - 50) break;
    }

    if (signal && signal.aborted) return null;
    let finalTop = ranked.slice(0, limit);
    if (opponentLevel < 6 && OPP_MODEL[opponentLevel]) {
      const oppCfg = OPP_MODEL[opponentLevel];
      const oppSt = createSearchState(
        { maxDepth: 2, maxNodes: 120000, timeMs: 800, quiesce: true, nmp: false, lmr: false },
        Date.now() + 800,
        signal,
        options.historyCounts || null
      );
      const candCount = Math.min(Math.max(limit + 3, 6), ranked.length);
      const adjusted = [];
      for (let i = 0; i < candCount; i++) {
        const item = ranked[i];
        const cap = E.applyMoveInPlace(workBoard, item.move);
        const expScore = evalAgainstOpponent(workBoard, side, item.score, oppCfg, oppSt);
        E.undoMoveInPlace(workBoard, item.move, cap);
        if (signal && signal.aborted) return null;
        adjusted.push({ move: item.move, score: expScore, winPct: scoreToWinPct(expScore) });
      }
      adjusted.sort((a, b) => b.score - a.score);
      finalTop = adjusted.slice(0, limit);
    }
    if (onProgress) onProgress(finalTop, completedDepth, true);
    return finalTop;
  }

  return {
    LEVELS,
    EVAL_PROFILES,
    DEFAULT_PARAMS,
    getParams,
    setParams,
    evaluate,
    scoreToWinPct,
    chooseMoveAsync,
    evaluateMovesAsync
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = XiangqiLiteAI;
}
