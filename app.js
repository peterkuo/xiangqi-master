'use strict';

(() => {
  const E = XiangqiEngine;
  const AI = XiangqiAI;
  const CFG = typeof XiangqiConfig !== 'undefined' ? XiangqiConfig : {
    id: 'xiangqi',
    publicUrl: 'https://peterkuo.github.io/xiangqi/',
    shortUrlLabel: 'peterkuo.github.io/xiangqi',
    downloadPrefix: 'xiangqi',
    levels: [1, 2, 3, 4, 5, 6],
    defaultLevel: 3
  };
  const MAX_LEVEL = CFG.levels[CFG.levels.length - 1] || 6;
  const el = id => document.getElementById(id);

  const LANG_KEY = CFG.id + '.language';
  const STATE_KEY = CFG.id + '.state';
  const PREFS_KEY = CFG.id + '.prefs';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PAD_X = 34;
  const PAD_Y = 32;
  const CELL_X = 49;
  const CELL_Y = 49.5;
  const PIECE_R = 20.5;

  const languageEl = el('language');
  const levelSelect = el('levelSelect');
  const statusText = el('statusText');
  const statusMeta = el('statusMeta');
  const boardSvg = el('boardSvg');
  const playBar = el('playBar');
  const setupBar = el('setupBar');
  const undoBtn = el('undoBtn');
  const redoBtn = el('redoBtn');
  const swapBtn = el('swapBtn');
  const evalBtn = el('evalBtn');
  const menuBtn = el('menuBtn');

  const helpDialog = el('helpDialog');
  const gameDialog = el('gameDialog');
  const notationDialog = el('notationDialog');
  const urlConfirmDialog = el('urlConfirmDialog');

  // --- Preferences & Language ---
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  const prefs = { sound: true, startupMode: 'last', fixedLevel: CFG.defaultLevel, evalProfile: 'deep' };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      if (typeof saved.sound === 'boolean') prefs.sound = saved.sound;
      if (saved.startupMode === 'fixed' || saved.startupMode === 'last') prefs.startupMode = saved.startupMode;
      if (Number.isInteger(saved.fixedLevel) && saved.fixedLevel >= 1 && saved.fixedLevel <= MAX_LEVEL) {
        prefs.fixedLevel = saved.fixedLevel;
      }
      if (saved.evalProfile === 'fast' || saved.evalProfile === 'deep' || saved.evalProfile === 'ultra') {
        prefs.evalProfile = saved.evalProfile;
      }
    }
  } catch {}

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {}
  }

  function currentLang() {
    return langChoice || detectLanguage(navigator.languages, navigator.language);
  }

  function T() {
    return messages[currentLang()] || messages.en;
  }

  // --- Game State ---
  let startFen = E.INITIAL_FEN;
  let moves = []; // array of UCCI strings, e.g. 'h2e2'
  let cursor = 0; // number of moves currently applied (0..moves.length)
  let playerSide = 'w'; // 'w' = Red, 'b' = Black
  let level = prefs.startupMode === 'fixed' ? prefs.fixedLevel : CFG.defaultLevel;
  let selectedSq = -1;
  let evalEnabled = false;
  let evalArrows = [];
  let evalDepth = 0;
  let evalRunning = false;
  let aiThinking = false;
  let aiAbort = null;
  let evalAbort = null;
  let lastAiMs = 0;

  // Endgame setup mode state
  let mode = 'play'; // 'play' | 'setup'
  let setupBoard = null;
  let setupTurn = 'w';
  let setupPlayerSide = 'w';
  let setupSelectedTray = ''; // piece char like 'R', 'p', or ''
  let setupSelectedSq = -1;

  // New game dialog options & export snapshot moment
  let newGameSide = 'w';
  let newGameFirst = 'w';
  let exportMoment = 'current'; // 'current' | 'beforeAi'

  // Cached current position derived from startFen + moves[0..cursor]
  let board = [];
  let turn = 'w';
  let halfmove = 0;
  let fullmove = 1;
  let lastMove = null;
  let historyKeys = [];
  let gameStatus = { over: false, winner: null, reason: null, inCheck: false };

  // Expose guard for site.js manual update check
  window.xiangqiCanApplyUpdate = () => cursor === 0 && startFen === E.INITIAL_FEN && mode === 'play';

  // --- Wood Sound Synthesizer (Web Audio, zero external files, never silent keep-alive) ---
  let audioCtx = null;
  function playSound(kind) {
    if (!prefs.sound || typeof window === 'undefined') return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;

      const tap = (offset, freq, dur, gainVal) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + offset + dur);
        gain.gain.setValueAtTime(gainVal, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.01);
      };

      if (kind === 'capture') {
        tap(0, 320, 0.055, 0.22);
        tap(0.045, 210, 0.065, 0.18);
      } else if (kind === 'check') {
        tap(0, 520, 0.09, 0.16);
        tap(0.06, 660, 0.12, 0.12);
      } else {
        tap(0, 250, 0.05, 0.18);
      }
    } catch {}
  }

  // --- State Rebuild & Persistence ---
  function rebuildPosition() {
    const parsed = E.parseFen(startFen) || E.parseFen(E.INITIAL_FEN);
    board = parsed.board.slice();
    turn = parsed.turn;
    halfmove = parsed.halfmove;
    fullmove = parsed.fullmove;
    lastMove = null;
    historyKeys = [E.positionKey(board, turn)];

    for (let i = 0; i < cursor; i++) {
      const m = E.ucciToMove(board, turn, moves[i]);
      if (!m) {
        moves = moves.slice(0, i);
        cursor = i;
        break;
      }
      const cap = E.applyMoveInPlace(board, m);
      lastMove = m;
      halfmove = cap ? 0 : halfmove + 1;
      if (turn === 'b') fullmove++;
      turn = E.opposite(turn);
      historyKeys.push(E.positionKey(board, turn));
    }
    gameStatus = E.getGameStatus(board, turn, halfmove, historyKeys);
  }

  function saveState() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({
        startFen, moves, cursor, playerSide, level
      }));
    } catch {}
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return false;
      if (typeof raw.startFen === 'string' && E.parseFen(raw.startFen)) startFen = raw.startFen;
      if (Array.isArray(raw.moves)) moves = raw.moves.filter(m => typeof m === 'string');
      if (Number.isInteger(raw.cursor)) cursor = Math.max(0, Math.min(moves.length, raw.cursor));
      if (raw.playerSide === 'w' || raw.playerSide === 'b') playerSide = raw.playerSide;
      if (prefs.startupMode === 'last' && Number.isInteger(raw.level) && raw.level >= 1 && raw.level <= MAX_LEVEL) {
        level = raw.level;
      }
      return true;
    } catch {
      return false;
    }
  }

  function buildHistoryCounts() {
    const map = new Map();
    for (const k of historyKeys) map.set(k, (map.get(k) || 0) + 1);
    return map;
  }

  // --- Cancel Async Searches ---
  function abortAllSearch() {
    if (aiAbort) { aiAbort.aborted = true; aiAbort = null; }
    if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
    aiThinking = false;
    evalRunning = false;
  }

  // --- SVG Helpers ---
  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  function sqToXY(sq) {
    const r = E.rowOf(sq), c = E.colOf(sq);
    const flipped = mode === 'play' && playerSide === 'b';
    const vr = flipped ? (9 - r) : r;
    const vc = flipped ? (8 - c) : c;
    return { x: PAD_X + vc * CELL_X, y: PAD_Y + vr * CELL_Y };
  }

  function drawStarMark(parent, col, row) {
    const flipped = mode === 'play' && playerSide === 'b';
    const vr = flipped ? (9 - row) : row;
    const vc = flipped ? (8 - col) : col;
    const cx = PAD_X + vc * CELL_X;
    const cy = PAD_Y + vr * CELL_Y;
    const g = 4.5, len = 7;
    const segs = [];
    if (vc > 0) {
      segs.push(`M${cx - g - len},${cy - g}H${cx - g}V${cy - g - len}`);
      segs.push(`M${cx - g - len},${cy + g}H${cx - g}V${cy + g + len}`);
    }
    if (vc < 8) {
      segs.push(`M${cx + g + len},${cy - g}H${cx + g}V${cy - g - len}`);
      segs.push(`M${cx + g + len},${cy + g}H${cx + g}V${cy + g + len}`);
    }
    parent.appendChild(svgEl('path', {
      d: segs.join(' '),
      fill: 'none',
      stroke: '#6b4f35',
      'stroke-width': 1.25
    }));
  }

  function renderBoard() {
    const activeBoard = mode === 'setup' ? setupBoard : board;
    boardSvg.innerHTML = '';

    // Defs: wood gradient, piece gradient, shadows, arrow markers
    const defs = svgEl('defs');
    const woodGrad = svgEl('linearGradient', { id: 'woodGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    woodGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#eedcb8' }));
    woodGrad.appendChild(svgEl('stop', { offset: '55%', 'stop-color': '#e3cb9a' }));
    woodGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#d8bb84' }));
    defs.appendChild(woodGrad);

    const pieceGrad = svgEl('radialGradient', { id: 'pieceGrad', cx: '35%', cy: '30%', r: '70%' });
    pieceGrad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#fcf8ee' }));
    pieceGrad.appendChild(svgEl('stop', { offset: '75%', 'stop-color': '#f0e3c7' }));
    pieceGrad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#dcc499' }));
    defs.appendChild(pieceGrad);

    boardSvg.appendChild(defs);

    // Wood background
    boardSvg.appendChild(svgEl('rect', {
      x: 0, y: 0, width: 460, height: 510, rx: 8, fill: 'url(#woodGrad)'
    }));

    // Outer frame
    const left = PAD_X, right = PAD_X + 8 * CELL_X;
    const top = PAD_Y, bottom = PAD_Y + 9 * CELL_Y;
    boardSvg.appendChild(svgEl('rect', {
      x: left - 6, y: top - 6,
      width: (right - left) + 12, height: (bottom - top) + 12,
      fill: 'none', stroke: '#5b432c', 'stroke-width': 2.2
    }));

    const gridGroup = svgEl('g', { stroke: '#5b432c', 'stroke-width': 1.35 });
    // Horizontal lines
    for (let r = 0; r < 10; r++) {
      const y = top + r * CELL_Y;
      gridGroup.appendChild(svgEl('line', { x1: left, y1: y, x2: right, y2: y }));
    }
    // Vertical lines (split by river)
    const riverTop = top + 4 * CELL_Y;
    const riverBottom = top + 5 * CELL_Y;
    for (let c = 0; c < 9; c++) {
      const x = left + c * CELL_X;
      if (c === 0 || c === 8) {
        gridGroup.appendChild(svgEl('line', { x1: x, y1: top, x2: x, y2: bottom }));
      } else {
        gridGroup.appendChild(svgEl('line', { x1: x, y1: top, x2: x, y2: riverTop }));
        gridGroup.appendChild(svgEl('line', { x1: x, y1: riverBottom, x2: x, y2: bottom }));
      }
    }
    // Palace diagonals
    const pLeft = left + 3 * CELL_X, pRight = left + 5 * CELL_X;
    gridGroup.appendChild(svgEl('line', { x1: pLeft, y1: top, x2: pRight, y2: top + 2 * CELL_Y }));
    gridGroup.appendChild(svgEl('line', { x1: pRight, y1: top, x2: pLeft, y2: top + 2 * CELL_Y }));
    gridGroup.appendChild(svgEl('line', { x1: pLeft, y1: top + 7 * CELL_Y, x2: pRight, y2: bottom }));
    gridGroup.appendChild(svgEl('line', { x1: pRight, y1: top + 7 * CELL_Y, x2: pLeft, y2: bottom }));
    boardSvg.appendChild(gridGroup);

    // Cannon & Pawn crosshairs
    const stars = [
      [1, 2], [7, 2], [1, 7], [7, 7],
      [0, 3], [2, 3], [4, 3], [6, 3], [8, 3],
      [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]
    ];
    for (const [c, r] of stars) drawStarMark(boardSvg, c, r);

    // River labels (楚河 漢界)
    const riverMidY = (riverTop + riverBottom) / 2 + 7;
    const flipped = mode === 'play' && playerSide === 'b';
    const riverText1 = svgEl('text', {
      x: left + 2 * CELL_X, y: riverMidY,
      'text-anchor': 'middle', fill: '#6c5035', opacity: 0.72,
      'font-size': 21, 'font-family': '"KaiTi", "DFKai-SB", "BiauKai", serif',
      'letter-spacing': '6'
    });
    riverText1.textContent = flipped ? '漢界' : '楚河';
    const riverText2 = svgEl('text', {
      x: left + 6 * CELL_X, y: riverMidY,
      'text-anchor': 'middle', fill: '#6c5035', opacity: 0.72,
      'font-size': 21, 'font-family': '"KaiTi", "DFKai-SB", "BiauKai", serif',
      'letter-spacing': '6'
    });
    riverText2.textContent = flipped ? '楚河' : '漢界';
    boardSvg.appendChild(riverText1);
    boardSvg.appendChild(riverText2);

    // Last move subtle highlight + curved dashed trail (omitted from clean endgame share images)
    if (mode === 'play' && lastMove) {
      const lastGroup = svgEl('g', { 'data-share-omit': '1', 'pointer-events': 'none' });
      const a = sqToXY(lastMove.from);
      const b = sqToXY(lastMove.to);
      for (const sq of [lastMove.from, lastMove.to]) {
        const pt = sq === lastMove.from ? a : b;
        lastGroup.appendChild(svgEl('circle', {
          cx: pt.x, cy: pt.y, r: sq === lastMove.from ? PIECE_R * 0.78 : PIECE_R + 2.5,
          fill: 'none', stroke: '#3d5a4c', 'stroke-width': 2,
          'stroke-dasharray': sq === lastMove.from ? '4 4' : 'none',
          opacity: sq === lastMove.from ? 0.55 : 0.78
        }));
      }
      // Gentle curved dashed arc connecting old square to new square
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;
      const bow = Math.min(28, Math.max(14, dist * 0.16));
      const sx = a.x + ux * (PIECE_R * 0.8), sy = a.y + uy * (PIECE_R * 0.8);
      const ex = b.x - ux * (PIECE_R + 4), ey = b.y - uy * (PIECE_R + 4);
      const mx = (sx + ex) / 2 + nx * bow;
      const my = (sy + ey) / 2 + ny * bow;
      lastGroup.appendChild(svgEl('path', {
        d: `M${sx},${sy} Q${mx},${my} ${ex},${ey}`,
        fill: 'none', stroke: '#3d5a4c', 'stroke-width': 2.2,
        'stroke-dasharray': '5 5', 'stroke-linecap': 'round', opacity: 0.68
      }));
      // Small subtle arrowhead pointing into destination piece edge
      const tdx = ex - mx, tdy = ey - my;
      const td = Math.hypot(tdx, tdy) || 1;
      const tux = tdx / td, tuy = tdy / td;
      const tnx = -tuy, tny = tux;
      const tipX = ex + tux * 3, tipY = ey + tuy * 3;
      const baseX = tipX - tux * 8, baseY = tipY - tuy * 8;
      const pts = `${tipX},${tipY} ${baseX + tnx * 4.2},${baseY + tny * 4.2} ${baseX - tnx * 4.2},${baseY - tny * 4.2}`;
      lastGroup.appendChild(svgEl('polygon', { points: pts, fill: '#3d5a4c', opacity: 0.72 }));
      boardSvg.appendChild(lastGroup);
    }

    // Legal targets (play mode) or valid placement squares (setup mode)
    const legalTargets = new Set();
    if (mode === 'play' && selectedSq >= 0 && turn === playerSide && !aiThinking && !gameStatus.over) {
      for (const m of E.generateLegalMoves(board, turn)) {
        if (m.from === selectedSq) legalTargets.add(m.to);
      }
    } else if (mode === 'setup' && setupSelectedTray) {
      for (let sq = 0; sq < 90; sq++) {
        if (E.isValidSetupSquare(setupSelectedTray, sq)) legalTargets.add(sq);
      }
    } else if (mode === 'setup' && setupSelectedSq >= 0 && setupBoard[setupSelectedSq]) {
      const p = setupBoard[setupSelectedSq];
      for (let sq = 0; sq < 90; sq++) {
        if (sq !== setupSelectedSq && E.isValidSetupSquare(p, sq)) legalTargets.add(sq);
      }
    }

    // Render pieces
    const piecesGroup = svgEl('g');
    for (let sq = 0; sq < 90; sq++) {
      const p = activeBoard[sq];
      if (!p) continue;
      const { x, y } = sqToXY(sq);
      const isSelected = (mode === 'play' && sq === selectedSq) || (mode === 'setup' && sq === setupSelectedSq);
      const dy = isSelected ? -2.5 : 0;
      const g = svgEl('g', { transform: `translate(${x}, ${y + dy})` });

      // Drop shadow
      g.appendChild(svgEl('circle', {
        cx: 1, cy: 2.8, r: PIECE_R,
        fill: 'rgba(42, 28, 12, 0.24)'
      }));
      // Piece body
      g.appendChild(svgEl('circle', {
        cx: 0, cy: 0, r: PIECE_R,
        fill: 'url(#pieceGrad)',
        stroke: isSelected ? '#3d5a4c' : '#a98957',
        'stroke-width': isSelected ? 2.6 : 1.4
      }));
      // Inner carved ring
      const inkColor = E.isRed(p) ? '#b52b27' : '#222528';
      g.appendChild(svgEl('circle', {
        cx: 0, cy: 0, r: PIECE_R - 3.6,
        fill: 'none', stroke: inkColor, 'stroke-width': 1, opacity: 0.55
      }));
      // Traditional Hanzi character
      const txt = svgEl('text', {
        x: 0, y: 7.5,
        'text-anchor': 'middle',
        fill: inkColor,
        'font-size': 22,
        'font-weight': 700,
        'font-family': '"KaiTi", "DFKai-SB", "BiauKai", "Noto Serif TC", serif'
      });
      txt.textContent = E.PIECE_CHARS[p];
      g.appendChild(txt);

      // Capture ring if enemy target
      if (mode === 'play' && legalTargets.has(sq)) {
        g.appendChild(svgEl('circle', {
          cx: 0, cy: 0, r: PIECE_R + 2,
          fill: 'none', stroke: '#b52b27', 'stroke-width': 2.5, opacity: 0.72
        }));
      }

      piecesGroup.appendChild(g);
    }
    boardSvg.appendChild(piecesGroup);

    // Captured piece subtle corner badge on last capture square (omitted from clean endgame share images)
    if (mode === 'play' && lastMove && lastMove.captured) {
      const capGroup = svgEl('g', { 'data-share-omit': '1', 'pointer-events': 'none' });
      const dest = sqToXY(lastMove.to);
      const bx = Math.min(444, dest.x + 15.5);
      const by = Math.max(16, dest.y - 15.5);
      const capInk = E.isRed(lastMove.captured) ? '#b52b27' : '#222528';
      capGroup.appendChild(svgEl('circle', {
        cx: bx, cy: by, r: 10.5,
        fill: '#fbf7ee', stroke: '#8f8372', 'stroke-width': 1.25, opacity: 0.94
      }));
      const capTxt = svgEl('text', {
        x: bx, y: by + 4,
        'text-anchor': 'middle', fill: capInk,
        'font-size': 12.5, 'font-weight': 700, opacity: 0.82,
        'font-family': '"KaiTi", "DFKai-SB", "BiauKai", serif'
      });
      capTxt.textContent = E.PIECE_CHARS[lastMove.captured];
      capGroup.appendChild(capTxt);
      // Subtle diagonal slash to signify captured piece
      capGroup.appendChild(svgEl('line', {
        x1: bx - 6.5, y1: by + 6.5, x2: bx + 6.5, y2: by - 6.5,
        stroke: capInk, 'stroke-width': 1.15, opacity: 0.42
      }));
      boardSvg.appendChild(capGroup);
    }

    // Legal dots on empty squares (omitted from clean endgame share images)
    const dotsGroup = svgEl('g', { 'data-share-omit': '1' });
    for (const sq of legalTargets) {
      if (activeBoard[sq] && mode === 'play') continue;
      const { x, y } = sqToXY(sq);
      dotsGroup.appendChild(svgEl('circle', {
        cx: x, cy: y, r: mode === 'setup' ? 5.5 : 6.2,
        fill: mode === 'setup' ? 'rgba(61, 90, 76, 0.36)' : 'rgba(61, 90, 76, 0.62)'
      }));
    }
    boardSvg.appendChild(dotsGroup);

    // Evaluation overlays + ranked win% badges (play mode only, collision-free for Rook/Cannon collinear moves)
    let evalPillsGroup = null;
    if (mode === 'play' && evalEnabled && evalArrows.length > 0 && turn === playerSide && !aiThinking && !gameStatus.over) {
      const evalGroup = svgEl('g', { 'pointer-events': 'none', 'data-share-omit': '1' });
      evalPillsGroup = svgEl('g', { 'data-share-omit': '1' });
      const palette = ['#2a6b52', '#4a6a78', '#7d6b4f', '#8a8275', '#8a8275'];
      const rankMarks = ['①', '②', '③', '④', '⑤'];
      const widths = [5.2, 3.8, 2.8, 2.5, 2.5];
      const opacities = [0.9, 0.76, 0.62, 0.55, 0.55];
      const placedPills = [];

      const drawPill = (cx, cy, text, rankIdx, move) => {
        // Nudge slightly if another pill is too close
        let px = cx, py = cy;
        for (const p of placedPills) {
          if (Math.abs(px - p.x) < 48 && Math.abs(py - p.y) < 20) {
            py += (py >= p.y ? 20 : -20);
          }
        }
        px = Math.max(26, Math.min(434, px));
        py = Math.max(14, Math.min(496, py));
        placedPills.push({ x: px, y: py });

        const pillW = 48, pillH = 20;
        const fill = palette[Math.min(rankIdx, palette.length - 1)];
        const pillG = svgEl('g', {
          style: 'cursor: pointer'
        });
        pillG.dataset.evalFrom = String(move.from);
        pillG.dataset.evalTo = String(move.to);
        pillG.appendChild(svgEl('rect', {
          x: px - pillW / 2, y: py - pillH / 2,
          width: pillW, height: pillH, rx: 10,
          fill,
          stroke: '#fffef9', 'stroke-width': 1.6, opacity: rankIdx === 0 ? 0.98 : 0.92
        }));
        const pctTxt = svgEl('text', {
          x: px, y: py + 4,
          'text-anchor': 'middle', fill: '#ffffff',
          'font-size': 10.5, 'font-weight': 700,
          'font-family': 'system-ui, sans-serif',
          'pointer-events': 'none'
        });
        pctTxt.textContent = text;
        pillG.appendChild(pctTxt);
        evalPillsGroup.appendChild(pillG);
      };

      const drawArrow = (a, b, color, width, opacity, curveOffset) => {
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist, uy = dy / dist;
        const nx = -uy, ny = ux;
        const sx = a.x + ux * 16, sy = a.y + uy * 16;
        const ex = b.x - ux * 18, ey = b.y - uy * 18;

        if (curveOffset) {
          const mx = (sx + ex) / 2 + nx * curveOffset;
          const my = (sy + ey) / 2 + ny * curveOffset;
          evalGroup.appendChild(svgEl('path', {
            d: `M${sx},${sy} Q${mx},${my} ${ex},${ey}`,
            fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', opacity
          }));
          const tdx = ex - mx, tdy = ey - my;
          const td = Math.hypot(tdx, tdy) || 1;
          const tux = tdx / td, tuy = tdy / td;
          const tnx = -tuy, tny = tux;
          const headLen = 11;
          const tipX = ex + tux * 5, tipY = ey + tuy * 5;
          const baseX = tipX - tux * headLen, baseY = tipY - tuy * headLen;
          const pts = `${tipX},${tipY} ${baseX + tnx * 5.5},${baseY + tny * 5.5} ${baseX - tnx * 5.5},${baseY - tny * 5.5}`;
          evalGroup.appendChild(svgEl('polygon', { points: pts, fill: color, opacity }));
        } else {
          evalGroup.appendChild(svgEl('line', {
            x1: sx, y1: sy, x2: ex, y2: ey,
            stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', opacity
          }));
          const headLen = width > 4 ? 12 : 10;
          const tipX = ex + ux * 5, tipY = ey + uy * 5;
          const baseX = tipX - ux * headLen, baseY = tipY - uy * headLen;
          const pts = `${tipX},${tipY} ${baseX + nx * (headLen * 0.5)},${baseY + ny * (headLen * 0.5)} ${baseX - nx * (headLen * 0.5)},${baseY - ny * (headLen * 0.5)}`;
          evalGroup.appendChild(svgEl('polygon', { points: pts, fill: color, opacity }));
        }
      };

      if (selectedSq >= 0) {
        const best = evalArrows[0];
        drawArrow(sqToXY(best.move.from), sqToXY(best.move.to), palette[0], 4.4, 0.78, 0);

        for (let i = evalArrows.length - 1; i >= 0; i--) {
          const item = evalArrows[i];
          const dest = sqToXY(item.move.to);
          const isCapture = Boolean(activeBoard[item.move.to]);
          const py = isCapture ? dest.y - 17 : dest.y;
          const label = `${rankMarks[i] || (i + 1)} ${item.winPct}%`;
          drawPill(dest.x, py, label, i, item.move);
        }
      } else {
        const rayKey = m => {
          const dr = Math.sign(E.rowOf(m.to) - E.rowOf(m.from));
          const dc = Math.sign(E.colOf(m.to) - E.colOf(m.from));
          return `${m.from}:${dr},${dc}`;
        };
        const raySeen = new Map();
        const curveOffsets = evalArrows.map(item => {
          const rk = rayKey(item.move);
          const n = raySeen.get(rk) || 0;
          raySeen.set(rk, n + 1);
          if (n === 0) return 0;
          return (n % 2 === 1 ? 1 : -1) * 20;
        });

        for (let i = evalArrows.length - 1; i >= 0; i--) {
          const item = evalArrows[i];
          const a = sqToXY(item.move.from);
          const b = sqToXY(item.move.to);
          const color = palette[Math.min(i, palette.length - 1)];
          drawArrow(a, b, color, widths[i] || 2.8, opacities[i] || 0.62, curveOffsets[i]);
        }

        for (let i = 0; i < evalArrows.length; i++) {
          const item = evalArrows[i];
          const dest = sqToXY(item.move.to);
          const isCapture = Boolean(activeBoard[item.move.to]);
          const label = `${rankMarks[i] || (i + 1)} ${item.winPct}%`;
          drawPill(dest.x, isCapture ? dest.y - 17 : dest.y, label, i, item.move);
        }
      }
      boardSvg.appendChild(evalGroup);
    }

    // Transparent hit targets for all 90 intersections
    const hitGroup = svgEl('g');
    for (let sq = 0; sq < 90; sq++) {
      const { x, y } = sqToXY(sq);
      const hit = svgEl('rect', {
        x: x - CELL_X / 2, y: y - CELL_Y / 2,
        width: CELL_X, height: CELL_Y,
        fill: 'transparent',
        style: 'cursor: pointer'
      });
      hit.dataset.sq = String(sq);
      hitGroup.appendChild(hit);
    }
    boardSvg.appendChild(hitGroup);
    if (evalPillsGroup) boardSvg.appendChild(evalPillsGroup);
  }

  // --- Status & Controls Update ---
  function updateStatusAndButtons() {
    const t = T();
    if (mode === 'setup') {
      statusText.className = '';
      statusText.textContent = t.setupBanner;
      statusMeta.textContent = setupTurn === 'w' ? t.redFirst : t.blackFirst;
      playBar.hidden = true;
      setupBar.hidden = false;
      el('setupSideBtn').textContent = setupPlayerSide === 'w' ? t.youPlayRed : t.youPlayBlack;
      el('setupTurnBtn').textContent = setupTurn === 'w' ? t.redFirst : t.blackFirst;
      renderSetupTrays();
      return;
    }

    playBar.hidden = false;
    setupBar.hidden = true;
    statusText.className = '';

    if (gameStatus.over) {
      if (gameStatus.winner === null) {
        statusText.textContent = t['draw_' + gameStatus.reason] || t.drawGeneric;
      } else if (gameStatus.winner === playerSide) {
        statusText.textContent = gameStatus.reason === 'stalemate' ? t.winStalemate : t.winCheckmate;
      } else {
        statusText.textContent = gameStatus.reason === 'stalemate' ? t.loseStalemate : t.loseCheckmate;
      }
    } else if (aiThinking) {
      statusText.textContent = t.aiThinking;
    } else if (turn === playerSide) {
      const sideLabel = playerSide === 'w' ? t.sideRed : t.sideBlack;
      const capSuffix = (lastMove && lastMove.captured)
        ? ' · ' + t.capturedNote.replace('{piece}', E.PIECE_CHARS[lastMove.captured])
        : '';
      if (gameStatus.inCheck) {
        statusText.className = 'check-alert';
        statusText.textContent = t.yourTurnCheck.replace('{side}', sideLabel) + capSuffix;
      } else {
        statusText.textContent = t.yourTurn.replace('{side}', sideLabel) + capSuffix;
      }
    } else {
      statusText.textContent = t.aiTurn;
    }

    const moveLabel = t.moveCount.replace('{n}', String(cursor));
    if (evalEnabled && turn === playerSide && !aiThinking && !gameStatus.over && (evalRunning || evalDepth > 0)) {
      const eLabel = evalRunning
        ? t.evalProgress.replace('{d}', String(evalDepth || 1))
        : t.evalDone.replace('{d}', String(evalDepth));
      statusMeta.textContent = `${moveLabel} · ${eLabel}`;
    } else {
      statusMeta.textContent = lastAiMs > 0 ? `${moveLabel} · ${(lastAiMs / 1000).toFixed(1)}s` : moveLabel;
    }

    undoBtn.disabled = cursor === 0 && !aiThinking;
    redoBtn.disabled = cursor >= moves.length || aiThinking;
    evalBtn.setAttribute('aria-pressed', evalEnabled ? 'true' : 'false');
    evalBtn.disabled = gameStatus.over;
  }

  // --- Progressive Evaluation Hints ---
  async function refreshEvaluation() {
    if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
    evalArrows = [];
    evalDepth = 0;
    evalRunning = false;
    if (!evalEnabled || mode !== 'play' || turn !== playerSide || aiThinking || gameStatus.over) {
      updateStatusAndButtons();
      renderBoard();
      return;
    }
    const token = { aborted: false };
    evalAbort = token;
    evalRunning = true;
    updateStatusAndButtons();
    await AI.evaluateMovesAsync(board, turn, selectedSq, {
      signal: token,
      profile: prefs.evalProfile,
      historyCounts: buildHistoryCounts(),
      limit: selectedSq >= 0 ? 5 : 3,
      onProgress(movesList, depth, isDone) {
        if (token.aborted) return;
        evalArrows = movesList;
        evalDepth = depth;
        evalRunning = !isDone;
        updateStatusAndButtons();
        renderBoard();
      }
    });
  }

  // --- AI Move Trigger ---
  async function maybeRunAi() {
    if (mode !== 'play' || gameStatus.over || turn === playerSide) return;
    abortAllSearch();
    const token = { aborted: false };
    aiAbort = token;
    aiThinking = true;
    evalArrows = [];
    updateStatusAndButtons();
    renderBoard();

    // Small calm pause (120ms) so the player visually sees their own piece land before AI responds
    await new Promise(r => setTimeout(r, 120));
    if (token.aborted) return;

    const result = await AI.chooseMoveAsync(board, turn, level, {
      signal: token,
      historyCounts: buildHistoryCounts()
    });
    if (token.aborted || !result) return;

    aiThinking = false;
    aiAbort = null;
    lastAiMs = result.elapsedMs;
    commitMove(result.move, false);
  }

  function commitMove(move, isPlayer) {
    const ucci = E.moveToUcci(move);
    if (cursor < moves.length) moves.length = cursor;
    moves.push(ucci);
    cursor = moves.length;
    selectedSq = -1;
    evalArrows = [];

    const wasCapture = Boolean(move.captured);
    rebuildPosition();
    saveState();

    if (gameStatus.inCheck) playSound('check');
    else if (wasCapture) playSound('capture');
    else playSound('move');

    updateStatusAndButtons();
    renderBoard();

    if (!gameStatus.over) {
      if (turn !== playerSide) {
        maybeRunAi();
      } else if (evalEnabled) {
        refreshEvaluation();
      }
    }
  }

  // --- Board Tap Handler ---
  boardSvg.addEventListener('click', ev => {
    const evalTarget = ev.target.closest('[data-eval-to]');
    if (evalTarget && mode === 'play' && !aiThinking && !gameStatus.over && turn === playerSide) {
      const fromSq = Number(evalTarget.dataset.evalFrom);
      const toSq = Number(evalTarget.dataset.evalTo);
      if (Number.isInteger(fromSq) && Number.isInteger(toSq)) {
        const legal = E.generateLegalMoves(board, turn);
        const chosen = legal.find(m => m.from === fromSq && m.to === toSq);
        if (chosen) {
          commitMove(chosen, true);
          return;
        }
      }
    }

    const target = ev.target.closest('[data-sq]');
    if (!target) return;
    const sq = Number(target.dataset.sq);
    if (!Number.isInteger(sq) || sq < 0 || sq >= 90) return;

    if (mode === 'setup') {
      handleSetupSquareTap(sq);
      return;
    }

    if (aiThinking || gameStatus.over || turn !== playerSide) return;
    const clickedPiece = board[sq];

    if (selectedSq >= 0) {
      if (sq === selectedSq) {
        selectedSq = -1;
        renderBoard();
        if (evalEnabled) refreshEvaluation();
        return;
      }
      const legal = E.generateLegalMoves(board, turn);
      const chosen = legal.find(m => m.from === selectedSq && m.to === sq);
      if (chosen) {
        commitMove(chosen, true);
        return;
      }
    }

    if (clickedPiece && E.sideOf(clickedPiece) === playerSide) {
      selectedSq = sq;
      renderBoard();
      if (evalEnabled) refreshEvaluation();
    } else {
      selectedSq = -1;
      renderBoard();
      if (evalEnabled) refreshEvaluation();
    }
  });

  // --- Action Buttons ---
  undoBtn.onclick = () => {
    if (mode !== 'play') return;
    const wasAiThinking = aiThinking;
    abortAllSearch();
    if (cursor === 0) return;

    if (wasAiThinking || turn !== playerSide) {
      // Step back 1 ply to player's turn
      cursor = Math.max(0, cursor - 1);
    } else if (cursor >= 2) {
      // Step back 1 full round (AI + Player)
      cursor -= 2;
    } else {
      cursor = 0;
    }
    selectedSq = -1;
    evalArrows = [];
    lastAiMs = 0;
    rebuildPosition();
    saveState();
    updateStatusAndButtons();
    renderBoard();
    if (evalEnabled && turn === playerSide && !gameStatus.over) refreshEvaluation();
  };

  redoBtn.onclick = () => {
    if (mode !== 'play' || aiThinking || cursor >= moves.length) return;
    abortAllSearch();
    const step = (cursor + 2 <= moves.length) ? 2 : 1;
    cursor += step;
    selectedSq = -1;
    evalArrows = [];
    rebuildPosition();
    saveState();
    updateStatusAndButtons();
    renderBoard();
    if (!gameStatus.over && turn !== playerSide) maybeRunAi();
    else if (evalEnabled && turn === playerSide && !gameStatus.over) refreshEvaluation();
  };

  swapBtn.onclick = () => {
    if (mode !== 'play') return;
    abortAllSearch();
    playerSide = E.opposite(playerSide);
    selectedSq = -1;
    evalArrows = [];
    saveState();
    updateStatusAndButtons();
    renderBoard();
    if (!gameStatus.over && turn !== playerSide) maybeRunAi();
    else if (evalEnabled && turn === playerSide && !gameStatus.over) refreshEvaluation();
  };

  evalBtn.onclick = () => {
    if (mode !== 'play') return;
    evalEnabled = !evalEnabled;
    updateStatusAndButtons();
    if (evalEnabled) refreshEvaluation();
    else {
      if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
      evalArrows = [];
      renderBoard();
    }
  };

  levelSelect.onchange = () => {
    level = Number(levelSelect.value) || 3;
    saveState();
    updateStartupStatus();
  };

  // --- Game Menu Dialog ---
  function syncNewGameOptionButtons() {
    el('optSideRed').setAttribute('aria-pressed', newGameSide === 'w' ? 'true' : 'false');
    el('optSideBlack').setAttribute('aria-pressed', newGameSide === 'b' ? 'true' : 'false');
    el('optFirstRed').setAttribute('aria-pressed', newGameFirst === 'w' ? 'true' : 'false');
    el('optFirstBlack').setAttribute('aria-pressed', newGameFirst === 'b' ? 'true' : 'false');
  }

  el('optSideRed').onclick = () => { newGameSide = 'w'; syncNewGameOptionButtons(); };
  el('optSideBlack').onclick = () => { newGameSide = 'b'; syncNewGameOptionButtons(); };
  el('optFirstRed').onclick = () => { newGameFirst = 'w'; syncNewGameOptionButtons(); };
  el('optFirstBlack').onclick = () => { newGameFirst = 'b'; syncNewGameOptionButtons(); };

  function makeStandardFen(firstTurn) {
    return firstTurn === 'b'
      ? E.INITIAL_FEN.replace(' w ', ' b ')
      : E.INITIAL_FEN;
  }

  menuBtn.onclick = () => {
    newGameSide = playerSide;
    newGameFirst = 'w';
    syncNewGameOptionButtons();
    el('newGameConfirm').hidden = true;
    gameDialog.showModal();
  };

  el('newGameBtn').onclick = () => {
    if (cursor > 0 || startFen !== E.INITIAL_FEN) {
      el('newGameConfirm').hidden = false;
    } else {
      startFreshGame(makeStandardFen(newGameFirst), newGameSide, []);
      gameDialog.close();
    }
  };

  el('cancelNewGameBtn').onclick = () => { el('newGameConfirm').hidden = true; };
  el('confirmNewGameBtn').onclick = () => {
    startFreshGame(makeStandardFen(newGameFirst), newGameSide, []);
    gameDialog.close();
  };

  function startFreshGame(fen = E.INITIAL_FEN, newSide = playerSide, initialMoves = []) {
    abortAllSearch();
    mode = 'play';
    startFen = fen;
    moves = initialMoves.slice();
    cursor = moves.length;
    playerSide = newSide;
    selectedSq = -1;
    evalArrows = [];
    lastAiMs = 0;
    rebuildPosition();
    saveState();
    updateStatusAndButtons();
    renderBoard();
    if (!gameStatus.over && turn !== playerSide) maybeRunAi();
    else if (evalEnabled && !gameStatus.over) refreshEvaluation();
  }

  // --- Endgame Setup Mode ---
  el('endgameBtn').onclick = () => {
    gameDialog.close();
    enterSetupMode(board.slice(), turn);
  };

  function enterSetupMode(initialBoard, initialTurn) {
    abortAllSearch();
    mode = 'setup';
    setupBoard = initialBoard.slice();
    setupTurn = initialTurn || 'w';
    setupPlayerSide = playerSide;
    setupSelectedTray = '';
    setupSelectedSq = -1;
    el('setupHint').textContent = T().setupHint;
    el('setupHint').className = 'setup-hint';
    updateStatusAndButtons();
    renderBoard();
  }

  function renderSetupTrays() {
    const counts = {};
    for (const p of setupBoard) if (p) counts[p] = (counts[p] || 0) + 1;

    const fillTray = (container, order, cls) => {
      container.innerHTML = '';
      for (const p of order) {
        const rem = E.PIECE_LIMITS[p] - (counts[p] || 0);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tray-piece ${cls}${setupSelectedTray === p ? ' selected' : ''}`;
        btn.disabled = rem <= 0 && setupSelectedTray !== p;
        btn.innerHTML = `<span>${E.PIECE_CHARS[p]}</span><span class="tray-count">${rem}</span>`;
        btn.onclick = () => {
          setupSelectedSq = -1;
          setupSelectedTray = (setupSelectedTray === p) ? '' : p;
          renderSetupTrays();
          renderBoard();
        };
        container.appendChild(btn);
      }
    };

    fillTray(el('trayBlack'), ['k', 'a', 'b', 'r', 'n', 'c', 'p'], 'black');
    fillTray(el('trayRed'), ['K', 'A', 'B', 'R', 'N', 'C', 'P'], 'red');
  }

  function handleSetupSquareTap(sq) {
    const hint = el('setupHint');
    hint.className = 'setup-hint';
    hint.textContent = T().setupHint;

    if (setupSelectedTray) {
      if (!E.isValidSetupSquare(setupSelectedTray, sq)) return;
      const existing = setupBoard[sq];
      if (existing === setupSelectedTray) {
        setupBoard[sq] = '';
      } else {
        // Count check
        let used = 0;
        for (const p of setupBoard) if (p === setupSelectedTray) used++;
        if (used >= E.PIECE_LIMITS[setupSelectedTray]) return;
        setupBoard[sq] = setupSelectedTray;
        if (used + 1 >= E.PIECE_LIMITS[setupSelectedTray]) setupSelectedTray = '';
      }
      renderSetupTrays();
      renderBoard();
      return;
    }

    if (setupSelectedSq >= 0) {
      if (sq === setupSelectedSq) {
        // Second tap on same piece removes it to tray
        setupBoard[sq] = '';
        setupSelectedSq = -1;
      } else {
        const moving = setupBoard[setupSelectedSq];
        if (moving && E.isValidSetupSquare(moving, sq)) {
          setupBoard[sq] = moving;
          setupBoard[setupSelectedSq] = '';
          setupSelectedSq = -1;
        } else if (setupBoard[sq]) {
          setupSelectedSq = sq;
        } else {
          setupSelectedSq = -1;
        }
      }
      renderSetupTrays();
      renderBoard();
      return;
    }

    if (setupBoard[sq]) {
      setupSelectedSq = sq;
      renderBoard();
    }
  }

  el('setupSideBtn').onclick = () => {
    setupPlayerSide = E.opposite(setupPlayerSide);
    updateStatusAndButtons();
  };

  el('setupTurnBtn').onclick = () => {
    setupTurn = E.opposite(setupTurn);
    updateStatusAndButtons();
  };

  el('setupClearBtn').onclick = () => {
    setupBoard = new Array(90).fill('');
    setupBoard[E.sqOf(0, 4)] = 'k';
    setupBoard[E.sqOf(9, 4)] = 'K';
    setupSelectedTray = '';
    setupSelectedSq = -1;
    updateStatusAndButtons();
    renderBoard();
  };

  el('setupResetBtn').onclick = () => {
    setupBoard = E.parseFen(E.INITIAL_FEN).board.slice();
    setupTurn = 'w';
    setupSelectedTray = '';
    setupSelectedSq = -1;
    updateStatusAndButtons();
    renderBoard();
  };

  el('setupCancelBtn').onclick = () => {
    mode = 'play';
    updateStatusAndButtons();
    renderBoard();
  };

  el('setupShareBtn').onclick = () => {
    const check = E.validateSetup(setupBoard, setupTurn);
    const hint = el('setupHint');
    if (!check.ok) {
      hint.className = 'setup-hint inline-status error';
      hint.textContent = T()['err_' + check.code] || T().err_invalidSquare;
      return;
    }
    const fen = E.boardToFen(setupBoard, setupTurn, 0, 1);
    shareEndgamePosition(fen, setupTurn, setupPlayerSide, hint);
  };

  el('setupStartBtn').onclick = () => {
    const check = E.validateSetup(setupBoard, setupTurn);
    if (!check.ok) {
      const hint = el('setupHint');
      hint.className = 'setup-hint inline-status error';
      hint.textContent = T()['err_' + check.code] || T().err_invalidSquare;
      return;
    }
    const fen = E.boardToFen(setupBoard, setupTurn, 0, 1);
    startFreshGame(fen, setupPlayerSide, []);
  };

  // --- Notation (PGN / FEN) Dialog ---
  function getExportSnapshot() {
    const useBeforeAi = exportMoment === 'beforeAi' && cursor > 0 && turn === playerSide;
    const targetPly = useBeforeAi ? (cursor - 1) : cursor;
    const parsed = E.parseFen(startFen) || E.parseFen(E.INITIAL_FEN);
    const b = parsed.board.slice();
    let tr = parsed.turn;
    let hm = parsed.halfmove;
    let fm = parsed.fullmove;
    const activeMoves = [];
    for (let i = 0; i < targetPly; i++) {
      const m = E.ucciToMove(b, tr, moves[i]);
      if (!m) break;
      activeMoves.push(m);
      const cap = E.applyMoveInPlace(b, m);
      hm = cap ? 0 : hm + 1;
      if (tr === 'b') fm++;
      tr = E.opposite(tr);
    }
    return {
      board: b,
      turn: tr,
      halfmove: hm,
      fullmove: fm,
      fen: E.boardToFen(b, tr, hm, fm),
      moves: activeMoves,
      // When sharing "before AI reply", set recipient's side to the side that needs to respond
      shareSide: useBeforeAi ? tr : playerSide
    };
  }

  function syncExportMomentUI() {
    const canBeforeAi = cursor > 0 && turn === playerSide;
    const row = el('exportMomentRow');
    row.hidden = !canBeforeAi;
    if (!canBeforeAi) exportMoment = 'current';
    el('momentCurrentBtn').setAttribute('aria-pressed', exportMoment === 'current' ? 'true' : 'false');
    el('momentBeforeAiBtn').setAttribute('aria-pressed', exportMoment === 'beforeAi' ? 'true' : 'false');
    if (!el('qrPanel').hidden) {
      const snap = getExportSnapshot();
      el('qrBox').innerHTML = renderEndgameQrSvg(buildShareUrl(true, snap.fen, snap.shareSide));
    }
  }

  el('momentCurrentBtn').onclick = () => { exportMoment = 'current'; syncExportMomentUI(); };
  el('momentBeforeAiBtn').onclick = () => { exportMoment = 'beforeAi'; syncExportMomentUI(); };

  el('notationBtn').onclick = () => {
    gameDialog.close();
    exportMoment = 'current';
    el('exportStatus').textContent = '';
    el('photoPromptStatus').textContent = '';
    el('importStatus').textContent = '';
    el('importStatus').className = 'inline-status';
    el('qrPanel').hidden = true;
    syncExportMomentUI();
    notationDialog.showModal();
  };

  function renderEndgameQrSvg(urlText) {
    if (typeof XiangqiQR !== 'function') return '';
    const matrix = XiangqiQR(urlText, 'raw');
    const n = matrix.length;
    const rects = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (matrix[y][x]) rects.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
      }
    }
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" fill="#1e1d1a">${rects.join('')}</svg>`;
  }

  el('showQrBtn').onclick = () => {
    const panel = el('qrPanel');
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      const snap = getExportSnapshot();
      el('qrBox').innerHTML = renderEndgameQrSvg(buildShareUrl(true, snap.fen, snap.shareSide));
    }
  };

  function currentPgnText() {
    const snap = getExportSnapshot();
    let result = '*';
    if (exportMoment === 'current' && gameStatus.over) {
      result = gameStatus.winner === 'w' ? '1-0' : (gameStatus.winner === 'b' ? '0-1' : '1/2-1/2');
    }
    return E.exportPgn(startFen, snap.moves, {
      red: playerSide === 'w' ? 'Player' : `AI Lv.${level}`,
      black: playerSide === 'b' ? 'Player' : `AI Lv.${level}`,
      result
    });
  }

  function currentFenText() {
    return getExportSnapshot().fen;
  }

  async function copyText(str, statusEl, okMsg) {
    statusEl.className = 'inline-status';
    try {
      await navigator.clipboard.writeText(str);
      statusEl.textContent = okMsg;
    } catch {
      el('importInput').value = str;
      statusEl.textContent = T().copyFallback;
    }
  }

  const PUBLIC_URL = CFG.publicUrl;

  async function renderBoardPngFile(captionText, customBoard = null) {
    if (typeof document === 'undefined' || typeof XMLSerializer === 'undefined') return null;
    try {
      let clone;
      if (customBoard) {
        // Temporarily render custom snapshot board without mutating live game state
        const savedBoard = board;
        const savedLast = lastMove;
        const savedEval = evalEnabled;
        const savedSel = selectedSq;
        board = customBoard;
        lastMove = null;
        evalEnabled = false;
        selectedSq = -1;
        renderBoard();
        clone = boardSvg.cloneNode(true);
        board = savedBoard;
        lastMove = savedLast;
        evalEnabled = savedEval;
        selectedSq = savedSel;
        renderBoard();
      } else {
        clone = boardSvg.cloneNode(true);
      }
      clone.setAttribute('xmlns', SVG_NS);
      clone.setAttribute('width', '920');
      clone.setAttribute('height', '1020');
      // Omit evaluation arrows, last-move circles, and legal dots for a crisp textbook endgame image
      for (const node of clone.querySelectorAll('[data-share-omit]')) node.remove();
      const svgText = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      try {
        const img = await new Promise((resolve, reject) => {
          const elImg = new Image();
          elImg.onload = () => resolve(elImg);
          elImg.onerror = reject;
          elImg.setAttribute('src', svgUrl);
        });
        const footerH = 66;
        const canvas = document.createElement('canvas');
        canvas.width = 920;
        canvas.height = 1020 + footerH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.fillStyle = '#f4f1e8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, 920, 1020);

        // Minimal bottom strip: turn indicator on left + canonical site URL on right
        ctx.fillStyle = '#e7e0cf';
        ctx.fillRect(0, 1020, 920, footerH);
        ctx.fillStyle = '#2c2a26';
        ctx.font = '600 28px system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillText(captionText || T().appTitle, 28, 1020 + footerH / 2);
        ctx.fillStyle = '#6c655a';
        ctx.font = '500 24px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(CFG.shortUrlLabel, 892, 1020 + footerH / 2);

        const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!pngBlob) return null;
        return new File([pngBlob], CFG.downloadPrefix + '-endgame.png', { type: 'image/png' });
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    } catch {
      return null;
    }
  }

  function triggerFileDownload(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function shareEndgamePosition(fen, turnSide, sidePref, statusEl, customBoard = null) {
    const t = T();
    const turnLabel = turnSide === 'w' ? t.redFirst : t.blackFirst;
    const shareUrl = buildShareUrl(true, fen, sidePref);
    const title = `${t.appTitle} · ${turnLabel}`;
    const shareText = `${title}\n${shareUrl}`;
    const pngFile = await renderBoardPngFile(title, customBoard);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      // 1. Try sharing board PNG + text + official URL together
      if (pngFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [pngFile] })) {
        try {
          await navigator.share({ title, text: shareText, files: [pngFile] });
          statusEl.className = 'inline-status';
          statusEl.textContent = t.sharedEndgame;
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      // 2. Fallback to text + URL native share
      try {
        await navigator.share({ title, text: title, url: shareUrl });
        statusEl.className = 'inline-status';
        statusEl.textContent = t.sharedEndgame;
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    // Desktop fallback: download board PNG snapshot + copy text & official URL
    if (pngFile) triggerFileDownload(pngFile);
    await copyText(shareText, statusEl, pngFile ? t.sharedEndgameFallback : t.copiedUrl);
  }

  el('shareEndgameBtn').onclick = () => {
    const snap = getExportSnapshot();
    const customB = exportMoment === 'beforeAi' ? snap.board : null;
    shareEndgamePosition(snap.fen, snap.turn, snap.shareSide, el('exportStatus'), customB);
  };

  el('downloadPgnBtn').onclick = () => {
    const pgn = currentPgnText();
    const blob = new Blob([pgn], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.setAttribute('href', url);
    a.download = `${CFG.downloadPrefix}-${new Date().toISOString().slice(0, 10)}.pgn`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    el('exportStatus').textContent = T().downloadedPgn;
  };

  el('copyPgnBtn').onclick = () => copyText(currentPgnText(), el('exportStatus'), T().copiedPgn);
  el('copyFenBtn').onclick = () => copyText(currentFenText(), el('exportStatus'), T().copiedFen);
  el('copyShareUrlBtn').onclick = () => {
    const snap = getExportSnapshot();
    copyText(buildShareUrl(true, snap.fen, snap.shareSide), el('exportStatus'), T().copiedUrl);
  };

  el('importFile').onchange = async ev => {
    const file = ev.target.files?.[0];
    if (!file) return;
    el('importInput').value = await file.text();
    ev.target.value = '';
  };

  el('copyPhotoPromptBtn').onclick = () => {
    copyText(T().photoPromptText, el('photoPromptStatus'), T().copiedPhotoPrompt);
  };

  el('importToSetupBtn').onclick = () => {
    const status = el('importStatus');
    const raw = el('importInput').value;
    if (!raw.trim()) {
      status.className = 'inline-status error';
      status.textContent = T().err_empty;
      return;
    }
    const extracted = E.extractFenFromText(raw);
    if (extracted) {
      notationDialog.close();
      enterSetupMode(extracted.board, extracted.turn);
      const check = E.validateSetup(extracted.board, extracted.turn);
      if (!check.ok) {
        const hint = el('setupHint');
        hint.className = 'setup-hint inline-status error';
        hint.textContent = T()['err_' + check.code] || T().err_invalidSquare;
      }
      return;
    }
    const res = E.importGameOrFen(raw);
    if (!res.ok) {
      status.className = 'inline-status error';
      status.textContent = T()['err_' + res.error] || T().err_unrecognized;
      return;
    }
    const parsed = E.parseFen(res.startFen);
    const b = parsed.board.slice();
    let tr = parsed.turn;
    for (const m of res.moves) {
      E.applyMoveInPlace(b, m);
      tr = E.opposite(tr);
    }
    notationDialog.close();
    enterSetupMode(b, tr);
  };

  el('applyImportBtn').onclick = () => {
    const status = el('importStatus');
    const res = E.importGameOrFen(el('importInput').value);
    if (!res.ok) {
      status.className = 'inline-status error';
      if (res.error === 'invalidMove') {
        status.textContent = T().err_invalidMove.replace('{ply}', String(res.ply)).replace('{tok}', res.token);
      } else {
        status.textContent = T()['err_' + res.error] || T().err_unrecognized;
      }
      return;
    }
    const ucciMoves = res.moves.map(m => E.moveToUcci(m));
    const parsedStart = E.parseFen(res.startFen);
    startFreshGame(res.startFen, parsedStart.turn, ucciMoves);
    notationDialog.close();
  };

  // --- URL Parameters & Shortcuts ---
  function compactFenForUrl(fen) {
    const parts = fen.trim().split(/\s+/);
    const ranks = parts[0] || '';
    const turnPart = parts[1] || 'w';
    return `${ranks}_${turnPart}`;
  }

  function buildShareUrl(includeFen, customFen = null, customSide = null) {
    const useSide = customSide || playerSide;
    const sideStr = useSide === 'w' ? 'red' : 'black';
    const parts = [`level=${level}`, `side=${sideStr}`];
    if (includeFen) {
      parts.push(`fen=${compactFenForUrl(customFen || currentFenText())}`);
    }
    return `${PUBLIC_URL}#${parts.join('&')}`;
  }

  el('copySettingsUrlBtn').onclick = () => {
    copyText(buildShareUrl(false), el('copyUrlStatus'), T().copiedUrl);
  };

  let pendingUrlLaunch = null;
  let pendingUrlEdit = null;
  function checkHashLaunch() {
    const rawHash = location.hash.replace(/^#/, '');
    if (!rawHash) return;
    const params = new URLSearchParams(rawHash);
    const hLevel = Number(params.get('level'));
    const hSide = params.get('side');
    const hMode = params.get('mode');
    const hFen = params.get('fen');

    const nextLevel = (Number.isInteger(hLevel) && hLevel >= 1 && hLevel <= MAX_LEVEL) ? hLevel : null;
    const nextSide = hSide === 'red' ? 'w' : (hSide === 'black' ? 'b' : null);
    let validFen = null;
    if (hFen) {
      const normalizedFen = hFen.replaceAll('_', ' ');
      const parsed = E.parseFen(normalizedFen);
      if (parsed && E.validateSetup(parsed.board, parsed.turn).ok) {
        validFen = E.boardToFen(parsed.board, parsed.turn, parsed.halfmove, parsed.fullmove);
      }
    }

    if (!nextLevel && !nextSide && !validFen && hMode !== 'endgame') return;

    const applyLaunch = () => {
      if (nextLevel) { level = nextLevel; levelSelect.value = String(level); }
      if (validFen) {
        const p = E.parseFen(validFen);
        startFreshGame(validFen, nextSide || p.turn, []);
      } else if (hMode === 'endgame') {
        enterSetupMode(board.slice(), turn);
      } else if (nextSide && nextSide !== playerSide) {
        playerSide = nextSide;
        saveState();
        updateStatusAndButtons();
        renderBoard();
        if (!gameStatus.over && turn !== playerSide) maybeRunAi();
      }
      if (location.protocol !== 'file:') {
        history.replaceState(null, '', location.pathname + location.search);
      }
    };

    const applyEdit = () => {
      if (nextLevel) { level = nextLevel; levelSelect.value = String(level); }
      if (validFen) {
        const p = E.parseFen(validFen);
        if (nextSide) playerSide = nextSide;
        enterSetupMode(p.board, p.turn);
      } else {
        enterSetupMode(board.slice(), turn);
      }
      if (location.protocol !== 'file:') {
        history.replaceState(null, '', location.pathname + location.search);
      }
    };

    const hasProgress = cursor > 0 || startFen !== E.INITIAL_FEN;
    if (hasProgress && (validFen || hMode === 'endgame')) {
      pendingUrlLaunch = applyLaunch;
      pendingUrlEdit = applyEdit;
      el('urlConfirmSummary').textContent = validFen ? T().urlConfirmFen : T().urlConfirmEndgame;
      urlConfirmDialog.showModal();
    } else {
      applyLaunch();
    }
  }

  el('urlKeepBtn').onclick = () => {
    pendingUrlLaunch = null;
    pendingUrlEdit = null;
    if (location.protocol !== 'file:') history.replaceState(null, '', location.pathname + location.search);
    urlConfirmDialog.close();
  };
  el('urlEditBtn').onclick = () => {
    const fn = pendingUrlEdit;
    pendingUrlLaunch = null;
    pendingUrlEdit = null;
    urlConfirmDialog.close();
    if (fn) fn();
  };
  el('urlApplyBtn').onclick = () => {
    const fn = pendingUrlLaunch;
    pendingUrlLaunch = null;
    pendingUrlEdit = null;
    urlConfirmDialog.close();
    if (fn) fn();
  };

  // --- Help & Preferences ---
  const soundToggle = el('soundToggle');
  const evalProfileSelect = el('evalProfileSelect');
  const startupModeSelect = el('startupModeSelect');
  const saveStartupBtn = el('saveStartupBtn');

  soundToggle.checked = prefs.sound;
  soundToggle.onchange = () => { prefs.sound = soundToggle.checked; savePrefs(); };
  evalProfileSelect.value = prefs.evalProfile;
  evalProfileSelect.onchange = () => {
    const v = evalProfileSelect.value;
    prefs.evalProfile = (v === 'fast' || v === 'ultra') ? v : 'deep';
    savePrefs();
    if (evalEnabled && mode === 'play') refreshEvaluation();
  };
  startupModeSelect.value = prefs.startupMode;
  startupModeSelect.onchange = () => {
    prefs.startupMode = startupModeSelect.value === 'fixed' ? 'fixed' : 'last';
    savePrefs();
    updateStartupStatus();
  };
  saveStartupBtn.onclick = () => {
    prefs.startupMode = 'fixed';
    prefs.fixedLevel = level;
    startupModeSelect.value = 'fixed';
    savePrefs();
    updateStartupStatus(true);
  };

  function updateStartupStatus(justSaved = false) {
    const t = T();
    const lvName = t['level' + prefs.fixedLevel];
    if (justSaved) {
      el('startupStatus').textContent = t.startupSaved.replace('{level}', lvName);
    } else if (prefs.startupMode === 'fixed') {
      el('startupStatus').textContent = t.startupFixedInfo.replace('{level}', lvName);
    } else {
      el('startupStatus').textContent = t.startupLastInfo;
    }
  }

  // --- Translation ---
  el('version').textContent = RELEASE;
  languageEl.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    languageEl.add(new Option(text.name, code));
  }

  function populateLevels() {
    const t = T();
    levelSelect.innerHTML = '';
    for (const i of CFG.levels) {
      levelSelect.add(new Option(`${i}. ${t['level' + i]}`, String(i)));
    }
    levelSelect.value = String(level);
  }

  function translate() {
    const code = currentLang();
    const t = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    languageEl.options[0].textContent = t.auto;
    languageEl.value = langChoice || 'auto';

    for (const id of ['language', 'help', 'close']) {
      if (el(id)) el(id).setAttribute('aria-label', t[id]);
    }
    levelSelect.setAttribute('aria-label', t.difficultyLabel);
    for (const node of document.querySelectorAll('[data-text]')) {
      const val = t[node.dataset.text];
      if (val !== undefined) node.textContent = val;
    }
    for (const node of document.querySelectorAll('[data-html]')) {
      const val = t[node.dataset.html];
      if (val !== undefined) node.innerHTML = val;
    }
    populateLevels();
    updateStartupStatus();
    updateStatusAndButtons();
    renderBoard();
  }

  languageEl.onchange = () => {
    langChoice = matchLanguage(languageEl.value);
    try {
      if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };

  window.addEventListener('languagechange', () => { if (!langChoice) translate(); });
  window.addEventListener('hashchange', checkHashLaunch);
  el('help').onclick = () => {
    el('copyUrlStatus').textContent = '';
    updateStartupStatus();
    helpDialog.showModal();
  };

  // Strip internal launch/source params while preserving lang & hash
  if (location.protocol !== 'file:') {
    const u = new URL(location.href);
    if (u.searchParams.has('from')) {
      u.searchParams.delete('from');
      history.replaceState(null, '', u.href);
    }
  }

  // --- Boot ---
  loadState();
  rebuildPosition();
  translate();
  checkHashLaunch();
  if (mode === 'play' && !gameStatus.over && turn !== playerSide) {
    maybeRunAi();
  }
})();
