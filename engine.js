'use strict';

// Xiangqi (Chinese Chess) core rules, FEN, ICCS/UCCI, and Chinese notation engine.
// Board is 90 squares: row 0 (top, Black back rank / rank 9) .. row 9 (bottom, Red back rank / rank 0), col 0..8 (a..i).
// Red pieces: K A B R N C P  (帥 仕 相 俥 傌 炮 兵)
// Black pieces: k a b r n c p (將 士 象 車 馬 包 卒)

const XiangqiEngine = (() => {
  const INITIAL_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';
  const PIECE_LIMITS = {
    K: 1, A: 2, B: 2, R: 2, N: 2, C: 2, P: 5,
    k: 1, a: 2, b: 2, r: 2, n: 2, c: 2, p: 5
  };
  const PIECE_CHARS = {
    K: '帥', A: '仕', B: '相', R: '俥', N: '傌', C: '炮', P: '兵',
    k: '將', a: '士', b: '象', r: '車', n: '馬', c: '包', p: '卒'
  };
  const RED_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const BLACK_NUMS = ['', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  const isRed = p => p >= 'A' && p <= 'Z';
  const isBlack = p => p >= 'a' && p <= 'z';
  const sideOf = p => (p ? (isRed(p) ? 'w' : 'b') : null);
  const opposite = s => (s === 'w' ? 'b' : 'w');
  const rowOf = sq => (sq / 9) | 0;
  const colOf = sq => sq % 9;
  const sqOf = (r, c) => r * 9 + c;
  const inBoard = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;

  function inPalace(r, c, side) {
    if (c < 3 || c > 5) return false;
    return side === 'w' ? (r >= 7 && r <= 9) : (r >= 0 && r <= 2);
  }

  function isValidSetupSquare(piece, sq) {
    const r = rowOf(sq), c = colOf(sq);
    const t = piece.toUpperCase();
    const s = isRed(piece) ? 'w' : 'b';
    if (t === 'K') return inPalace(r, c, s);
    if (t === 'A') {
      if (s === 'w') return (r === 9 && (c === 3 || c === 5)) || (r === 8 && c === 4) || (r === 7 && (c === 3 || c === 5));
      return (r === 0 && (c === 3 || c === 5)) || (r === 1 && c === 4) || (r === 2 && (c === 3 || c === 5));
    }
    if (t === 'B') {
      if (s === 'w') return (r === 9 && (c === 2 || c === 6)) || (r === 7 && (c === 0 || c === 4 || c === 8)) || (r === 5 && (c === 2 || c === 6));
      return (r === 0 && (c === 2 || c === 6)) || (r === 2 && (c === 0 || c === 4 || c === 8)) || (r === 4 && (c === 2 || c === 6));
    }
    if (t === 'P') {
      if (s === 'w') return r <= 4 || ((r === 5 || r === 6) && c % 2 === 0);
      return r >= 5 || ((r === 3 || r === 4) && c % 2 === 0);
    }
    return inBoard(r, c);
  }

  function parseFen(fen) {
    if (typeof fen !== 'string') return null;
    const trimmed = fen.trim();
    if (!trimmed) return null;
    const parts = trimmed.split(/\s+/);
    const ranks = parts[0].split('/');
    if (ranks.length !== 10) return null;
    const board = new Array(90).fill('');
    for (let r = 0; r < 10; r++) {
      let c = 0;
      for (const ch of ranks[r]) {
        if (ch >= '1' && ch <= '9') {
          c += Number(ch);
        } else if (PIECE_LIMITS[ch]) {
          if (c >= 9) return null;
          board[sqOf(r, c)] = ch;
          c++;
        } else {
          return null;
        }
      }
      if (c !== 9) return null;
    }
    const turnToken = (parts[1] || 'w').toLowerCase();
    const turn = turnToken === 'b' ? 'b' : (turnToken === 'w' || turnToken === 'r' ? 'w' : null);
    if (!turn) return null;
    const halfmove = Math.max(0, Number.parseInt(parts[4] || '0', 10) || 0);
    const fullmove = Math.max(1, Number.parseInt(parts[5] || '1', 10) || 1);
    return { board, turn, halfmove, fullmove };
  }

  function boardToFen(board, turn = 'w', halfmove = 0, fullmove = 1) {
    const ranks = [];
    for (let r = 0; r < 10; r++) {
      let line = '', empty = 0;
      for (let c = 0; c < 9; c++) {
        const p = board[sqOf(r, c)];
        if (!p) empty++;
        else {
          if (empty) { line += empty; empty = 0; }
          line += p;
        }
      }
      if (empty) line += empty;
      ranks.push(line);
    }
    return `${ranks.join('/')} ${turn} - - ${halfmove} ${fullmove}`;
  }

  function positionKey(board, turn) {
    return board.map(p => p || '.').join('') + turn;
  }

  function findKing(board, side) {
    const target = side === 'w' ? 'K' : 'k';
    for (let i = 0; i < 90; i++) if (board[i] === target) return i;
    return -1;
  }

  function kingsFacing(board) {
    const rk = findKing(board, 'w');
    const bk = findKing(board, 'b');
    if (rk < 0 || bk < 0) return false;
    if (colOf(rk) !== colOf(bk)) return false;
    const c = colOf(rk);
    for (let r = rowOf(bk) + 1; r < rowOf(rk); r++) {
      if (board[sqOf(r, c)]) return false;
    }
    return true;
  }

  function isSquareAttacked(board, sq, bySide) {
    const r = rowOf(sq), c = colOf(sq);
    const oppR = bySide === 'w' ? 'R' : 'r';
    const oppC = bySide === 'w' ? 'C' : 'c';
    const oppK = bySide === 'w' ? 'K' : 'k';
    const oppN = bySide === 'w' ? 'N' : 'n';
    const oppP = bySide === 'w' ? 'P' : 'p';

    // Orthogonal rays: Rook, Cannon, Flying King
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of dirs) {
      let nr = r + dr, nc = c + dc, jumped = false;
      while (inBoard(nr, nc)) {
        const p = board[sqOf(nr, nc)];
        if (p) {
          if (!jumped) {
            if (p === oppR || (p === oppK && dc === 0)) return true;
            jumped = true;
          } else {
            if (p === oppC) return true;
            break;
          }
        }
        nr += dr; nc += dc;
      }
    }

    // Horse attacks (reverse check: horse leg is adjacent diagonally to sq, wait: leg is orthogonal to horse!)
    const horseOffsets = [
      [-2, -1, -1, -1], [-2, 1, -1, 1],
      [2, -1, 1, -1], [2, 1, 1, 1],
      [-1, -2, -1, -1], [1, -2, 1, -1],
      [-1, 2, -1, 1], [1, 2, 1, 1]
    ];
    for (const [hr, hc, lr, lc] of horseOffsets) {
      const nr = r + hr, nc = c + hc;
      if (inBoard(nr, nc) && board[sqOf(nr, nc)] === oppN) {
        if (!board[sqOf(r + lr, c + lc)]) return true;
      }
    }

    // Pawn attacks
    if (bySide === 'w') {
      // Red pawn moves up (r - 1), so attacks sq from r + 1, or sideways if sq is on black side (r <= 4)
      if (inBoard(r + 1, c) && board[sqOf(r + 1, c)] === oppP) return true;
      if (r <= 4) {
        if (c > 0 && board[sqOf(r, c - 1)] === oppP) return true;
        if (c < 8 && board[sqOf(r, c + 1)] === oppP) return true;
      }
    } else {
      // Black pawn moves down (r + 1), so attacks sq from r - 1, or sideways if sq is on red side (r >= 5)
      if (inBoard(r - 1, c) && board[sqOf(r - 1, c)] === oppP) return true;
      if (r >= 5) {
        if (c > 0 && board[sqOf(r, c - 1)] === oppP) return true;
        if (c < 8 && board[sqOf(r, c + 1)] === oppP) return true;
      }
    }

    return false;
  }

  function isInCheck(board, side) {
    const ksq = findKing(board, side);
    if (ksq < 0) return true;
    return isSquareAttacked(board, ksq, opposite(side));
  }

  function generatePseudoMoves(board, side, onlyCaptures = false) {
    const moves = [];
    for (let sq = 0; sq < 90; sq++) {
      const p = board[sq];
      if (!p || sideOf(p) !== side) continue;
      const r = rowOf(sq), c = colOf(sq);
      const t = p.toUpperCase();

      const push = (nr, nc) => {
        const to = sqOf(nr, nc);
        const cap = board[to];
        if (cap && sideOf(cap) === side) return;
        if (onlyCaptures && !cap) return;
        moves.push({ from: sq, to, piece: p, captured: cap || '' });
      };

      if (t === 'K') {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nr = r + dr, nc = c + dc;
          if (inPalace(nr, nc, side)) push(nr, nc);
        }
      } else if (t === 'A') {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const nr = r + dr, nc = c + dc;
          if (inPalace(nr, nc, side)) push(nr, nc);
        }
      } else if (t === 'B') {
        for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
          const nr = r + dr, nc = c + dc;
          if (!inBoard(nr, nc)) continue;
          if (side === 'w' && nr < 5) continue;
          if (side === 'b' && nr > 4) continue;
          if (!board[sqOf(r + dr / 2, c + dc / 2)]) push(nr, nc);
        }
      } else if (t === 'N') {
        const steps = [
          [-2, -1, -1, 0], [-2, 1, -1, 0],
          [2, -1, 1, 0], [2, 1, 1, 0],
          [-1, -2, 0, -1], [1, -2, 0, -1],
          [-1, 2, 0, 1], [1, 2, 0, 1]
        ];
        for (const [dr, dc, lr, lc] of steps) {
          const nr = r + dr, nc = c + dc;
          if (inBoard(nr, nc) && !board[sqOf(r + lr, c + lc)]) push(nr, nc);
        }
      } else if (t === 'R') {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          let nr = r + dr, nc = c + dc;
          while (inBoard(nr, nc)) {
            const target = board[sqOf(nr, nc)];
            if (!target) {
              if (!onlyCaptures) moves.push({ from: sq, to: sqOf(nr, nc), piece: p, captured: '' });
            } else {
              if (sideOf(target) !== side) moves.push({ from: sq, to: sqOf(nr, nc), piece: p, captured: target });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      } else if (t === 'C') {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          let nr = r + dr, nc = c + dc, jumped = false;
          while (inBoard(nr, nc)) {
            const target = board[sqOf(nr, nc)];
            if (!jumped) {
              if (!target) {
                if (!onlyCaptures) moves.push({ from: sq, to: sqOf(nr, nc), piece: p, captured: '' });
              } else {
                jumped = true;
              }
            } else if (target) {
              if (sideOf(target) !== side) moves.push({ from: sq, to: sqOf(nr, nc), piece: p, captured: target });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      } else if (t === 'P') {
        const forward = side === 'w' ? -1 : 1;
        if (inBoard(r + forward, c)) push(r + forward, c);
        const crossed = side === 'w' ? r <= 4 : r >= 5;
        if (crossed) {
          if (c > 0) push(r, c - 1);
          if (c < 8) push(r, c + 1);
        }
      }
    }
    return moves;
  }

  function applyMoveInPlace(board, move) {
    const captured = board[move.to];
    board[move.to] = board[move.from];
    board[move.from] = '';
    return captured;
  }

  function undoMoveInPlace(board, move, captured) {
    board[move.from] = board[move.to];
    board[move.to] = captured;
  }

  function generateLegalMoves(board, side, onlyCaptures = false) {
    const pseudo = generatePseudoMoves(board, side, onlyCaptures);
    const legal = [];
    for (const m of pseudo) {
      const cap = applyMoveInPlace(board, m);
      const ok = !isInCheck(board, side);
      undoMoveInPlace(board, m, cap);
      if (ok) legal.push(m);
    }
    return legal;
  }

  function hasInsufficientMaterial(board) {
    for (let i = 0; i < 90; i++) {
      const t = board[i].toUpperCase();
      if (t === 'R' || t === 'N' || t === 'C' || t === 'P') return false;
    }
    return true;
  }

  function getGameStatus(board, turn, halfmove = 0, historyKeys = null, historyChecks = null) {
    const legal = generateLegalMoves(board, turn);
    const inCheck = isInCheck(board, turn);
    if (legal.length === 0) {
      return {
        over: true,
        winner: opposite(turn),
        reason: inCheck ? 'checkmate' : 'stalemate',
        inCheck
      };
    }
    if (hasInsufficientMaterial(board)) {
      return { over: true, winner: null, reason: 'material', inCheck };
    }
    if (halfmove >= 120) {
      return { over: true, winner: null, reason: 'fiftyMove', inCheck };
    }
    if (historyKeys) {
      const key = positionKey(board, turn);
      const indices = [];
      for (let i = 0; i < historyKeys.length; i++) {
        if (historyKeys[i] === key) indices.push(i);
      }
      if (indices.length >= 3) {
        // Xiangqi perpetual check rule: unilateral perpetual check across 2 consecutive cycles loses.
        if (Array.isArray(historyChecks) && historyChecks.length === historyKeys.length) {
          const lastIdx = indices[indices.length - 1];
          const cycleStart = indices[indices.length - 3];
          let lastMoverAllCheck = false;
          let turnAllCheck = false;
          let lastMoverCount = 0;
          let turnCount = 0;
          if (lastIdx > cycleStart) {
            lastMoverAllCheck = true;
            turnAllCheck = true;
            for (let p = cycleStart + 1; p <= lastIdx; p++) {
              const byLastMover = ((lastIdx - p) % 2) === 0;
              if (byLastMover) {
                lastMoverCount++;
                if (!historyChecks[p]) lastMoverAllCheck = false;
              } else {
                turnCount++;
                if (!historyChecks[p]) turnAllCheck = false;
              }
            }
          }
          if (lastMoverCount > 0 && lastMoverAllCheck && !turnAllCheck) {
            return { over: true, winner: turn, reason: 'perpetualCheck', inCheck };
          }
          if (turnCount > 0 && turnAllCheck && !lastMoverAllCheck) {
            return { over: true, winner: opposite(turn), reason: 'perpetualCheck', inCheck };
          }
        }
        return { over: true, winner: null, reason: 'repetition', inCheck };
      }
    }
    return { over: false, winner: null, reason: null, inCheck };
  }

  function validateSetup(board, turn) {
    const counts = {};
    for (let i = 0; i < 90; i++) {
      const p = board[i];
      if (!p) continue;
      if (!PIECE_LIMITS[p]) return { ok: false, code: 'invalidPiece' };
      counts[p] = (counts[p] || 0) + 1;
      if (counts[p] > PIECE_LIMITS[p]) return { ok: false, code: 'tooManyPieces' };
      if (!isValidSetupSquare(p, i)) return { ok: false, code: 'invalidSquare' };
    }
    if ((counts.K || 0) !== 1 || (counts.k || 0) !== 1) return { ok: false, code: 'missingKing' };
    if (kingsFacing(board)) return { ok: false, code: 'kingsFacing' };
    if (isInCheck(board, opposite(turn))) return { ok: false, code: 'opponentInCheck' };
    return { ok: true, code: null };
  }

  function sqToUcci(sq) {
    const colChar = String.fromCharCode(97 + colOf(sq));
    const rankNum = 9 - rowOf(sq);
    return colChar + rankNum;
  }

  function ucciToSq(str) {
    if (!str || str.length !== 2) return -1;
    const c = str.charCodeAt(0) - 97;
    const rank = Number(str[1]);
    if (c < 0 || c > 8 || !Number.isInteger(rank) || rank < 0 || rank > 9) return -1;
    return sqOf(9 - rank, c);
  }

  function moveToUcci(move) {
    return sqToUcci(move.from) + sqToUcci(move.to);
  }

  function ucciToMove(board, turn, str) {
    const clean = str.trim().toLowerCase();
    if (!/^[a-i][0-9][a-i][0-9]$/.test(clean)) return null;
    const from = ucciToSq(clean.slice(0, 2));
    const to = ucciToSq(clean.slice(2, 4));
    const legal = generateLegalMoves(board, turn);
    return legal.find(m => m.from === from && m.to === to) || null;
  }

  function fileNumber(col, side) {
    return side === 'w' ? (9 - col) : (col + 1);
  }

  function formatNum(n, side) {
    return side === 'w' ? RED_NUMS[n] : BLACK_NUMS[n];
  }

  function moveToChinese(board, move) {
    const p = board[move.from] || move.piece;
    const side = sideOf(p);
    const fr = rowOf(move.from), fc = colOf(move.from);
    const tr = rowOf(move.to), tc = colOf(move.to);
    const type = p.toUpperCase();
    const label = PIECE_CHARS[p];

    // Find same-type friendly pieces on the same column
    const sameCol = [];
    for (let r = 0; r < 10; r++) {
      const sq = sqOf(r, fc);
      if (board[sq] === p) sameCol.push(sq);
    }
    // Sort front-to-back from side's perspective
    sameCol.sort((a, b) => side === 'w' ? (rowOf(a) - rowOf(b)) : (rowOf(b) - rowOf(a)));

    let prefix;
    if (sameCol.length > 1 && type !== 'A' && type !== 'B') {
      const idx = sameCol.indexOf(move.from);
      if (sameCol.length === 2) {
        prefix = (idx === 0 ? '前' : '後') + label;
      } else if (sameCol.length === 3) {
        prefix = (idx === 0 ? '前' : idx === 1 ? '中' : '後') + label;
      } else {
        prefix = RED_NUMS[idx + 1] + label;
      }
    } else {
      prefix = label + formatNum(fileNumber(fc, side), side);
    }

    let action, target;
    if (fr === tr) {
      action = '平';
      target = formatNum(fileNumber(tc, side), side);
    } else {
      const forward = side === 'w' ? (tr < fr) : (tr > fr);
      action = forward ? '進' : '退';
      if (type === 'N' || type === 'A' || type === 'B') {
        target = formatNum(fileNumber(tc, side), side);
      } else {
        target = formatNum(Math.abs(tr - fr), side);
      }
    }
    return prefix + action + target;
  }

  function normalizeChineseNotation(str) {
    const map = {
      '０': '0', '１': '1', '２': '2', '３': '3', '４': '4',
      '５': '5', '６': '6', '７': '7', '８': '8', '９': '9',
      '进': '進', '后': '後', '车': '車', '马': '馬', '砲': '炮',
      '帅': '帥', '将': '將', '傌': '馬', '俥': '車', '包': '炮'
    };
    return str.trim().replace(/./g, ch => map[ch] || ch);
  }

  function parseChineseMove(board, turn, raw) {
    const target = normalizeChineseNotation(raw);
    if (target.length < 4) return null;
    const legal = generateLegalMoves(board, turn);
    // Exact or normalized match
    for (const m of legal) {
      if (normalizeChineseNotation(moveToChinese(board, m)) === target) return m;
    }
    // Fallback: match ignoring digit style (Arabic vs Chinese numerals)
    const toDigit = s => s.replace(/[一二三四五六七八九]/g, ch => String(RED_NUMS.indexOf(ch)));
    const normTarget = toDigit(target);
    for (const m of legal) {
      if (toDigit(normalizeChineseNotation(moveToChinese(board, m))) === normTarget) return m;
    }
    return null;
  }

  function exportPgn(startFen, moveHistory, meta = {}) {
    const lines = [
      `[Game "Chinese Chess"]`,
      `[Event "${meta.event || 'Xiangqi Local Game'}"]`,
      `[Date "${meta.date || new Date().toISOString().slice(0, 10).replaceAll('-', '.')}"]`,
      `[Red "${meta.red || 'Player'}"]`,
      `[Black "${meta.black || 'AI'}"]`,
      `[Result "${meta.result || '*'}"]`,
      `[Format "Chinese"]`
    ];
    if (startFen && startFen !== INITIAL_FEN) {
      lines.push(`[FEN "${startFen}"]`);
    }
    lines.push('');

    const startState = parseFen(startFen || INITIAL_FEN);
    const board = startState.board.slice();
    let turn = startState.turn;
    const tokens = [];
    let moveNum = startState.fullmove || 1;
    if (turn === 'b' && moveHistory.length > 0) {
      tokens.push(`${moveNum}. ...`);
    }
    for (let i = 0; i < moveHistory.length; i++) {
      const m = moveHistory[i];
      const cn = moveToChinese(board, m);
      if (turn === 'w') tokens.push(`${moveNum}.`);
      tokens.push(cn);
      applyMoveInPlace(board, m);
      turn = opposite(turn);
      if (turn === 'w') moveNum++;
    }
    tokens.push(meta.result || '*');
    lines.push(tokens.join(' '));
    return lines.join('\n') + '\n';
  }

  function extractFenFromText(rawText) {
    if (typeof rawText !== 'string') return null;
    const match = rawText.match(/(?:^|[\s`"'(])([KABRNCPkabrncp1-9]{1,9}(?:\/[KABRNCPkabrncp1-9]{1,9}){9})(?:\s+([wbrWBR])(?:\s+-\s+-\s+(\d+)\s+(\d+))?)?(?=$|[\s`"',.)])/);
    if (!match) return null;
    const candidate = `${match[1]} ${(match[2] || 'w').toLowerCase()} - - ${match[3] || '0'} ${match[4] || '1'}`;
    return parseFen(candidate);
  }

  function importGameOrFen(rawText) {
    if (typeof rawText !== 'string' || !rawText.trim()) {
      return { ok: false, error: 'empty' };
    }
    const text = rawText.trim();

    // 1. Check if the entire input is a direct FEN string
    const directFen = parseFen(text);
    if (directFen) {
      const check = validateSetup(directFen.board, directFen.turn);
      if (!check.ok) return { ok: false, error: check.code, parsedFen: directFen };
      return {
        ok: true,
        kind: 'fen',
        startFen: boardToFen(directFen.board, directFen.turn, directFen.halfmove, directFen.fullmove),
        moves: [],
        headers: {}
      };
    }

    // 1b. If pasted from an AI assistant reply without PGN headers, extract an embedded FEN line
    // (Skip if the whole text is already a direct FEN attempt that failed parseFen, e.g. invalid turn or 10 columns)
    const firstTok = text.split(/\s+/)[0] || '';
    const looksLikeDirectFen = firstTok.split('/').length === 10;
    if (!/^\s*\[/.test(text) && !looksLikeDirectFen) {
      const embedded = extractFenFromText(text);
      if (embedded) {
        const check = validateSetup(embedded.board, embedded.turn);
        if (!check.ok) return { ok: false, error: check.code, parsedFen: embedded };
        return {
          ok: true,
          kind: 'fen',
          startFen: boardToFen(embedded.board, embedded.turn, embedded.halfmove, embedded.fullmove),
          moves: [],
          headers: {}
        };
      }
    }

    // 2. Parse PGN headers and move tokens
    const headers = {};
    const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*$/gm;
    let body = text.replace(headerRegex, (_, k, v) => {
      headers[k] = v;
      return ' ';
    });

    const startFen = headers.FEN || INITIAL_FEN;
    const startState = parseFen(startFen);
    if (!startState) return { ok: false, error: 'invalidFen' };
    const setupCheck = validateSetup(startState.board, startState.turn);
    if (!setupCheck.ok) return { ok: false, error: setupCheck.code };

    // Strip comments { ... } and ; ...
    body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    // Strip move numbers like "1.", "12...", and result tokens
    const rawTokens = body.split(/\s+/).filter(Boolean);
    const moves = [];
    const board = startState.board.slice();
    let turn = startState.turn;

    for (let tok of rawTokens) {
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)) break;
      if (/^\d+\.+$/.test(tok) || tok === '...') continue;
      tok = tok.replace(/^\d+\.+/, '').replace(/[+#!?]+$/, '');
      if (!tok) continue;

      let m = ucciToMove(board, turn, tok);
      if (!m) m = parseChineseMove(board, turn, tok);
      if (!m) {
        return { ok: false, error: 'invalidMove', token: tok, ply: moves.length + 1 };
      }
      moves.push(m);
      applyMoveInPlace(board, m);
      turn = opposite(turn);
    }

    if (moves.length === 0 && !headers.FEN) {
      return { ok: false, error: 'unrecognized' };
    }

    return {
      ok: true,
      kind: 'pgn',
      startFen: boardToFen(startState.board, startState.turn, startState.halfmove, startState.fullmove),
      moves,
      headers
    };
  }

  return {
    INITIAL_FEN,
    PIECE_LIMITS,
    PIECE_CHARS,
    isRed,
    isBlack,
    sideOf,
    opposite,
    rowOf,
    colOf,
    sqOf,
    inBoard,
    inPalace,
    isValidSetupSquare,
    parseFen,
    boardToFen,
    positionKey,
    findKing,
    kingsFacing,
    isSquareAttacked,
    isInCheck,
    generatePseudoMoves,
    generateLegalMoves,
    applyMoveInPlace,
    undoMoveInPlace,
    hasInsufficientMaterial,
    getGameStatus,
    validateSetup,
    sqToUcci,
    ucciToSq,
    moveToUcci,
    ucciToMove,
    moveToChinese,
    parseChineseMove,
    exportPgn,
    extractFenFromText,
    importGameOrFen
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = XiangqiEngine;
}
