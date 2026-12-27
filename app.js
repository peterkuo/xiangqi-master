'use strict';

(() => {
  const E = XiangqiEngine;
  const AI = XiangqiAI;
  const PVP = typeof BoardPvP !== 'undefined' ? BoardPvP : null;
  const C = typeof XiangqiClassics !== 'undefined' ? XiangqiClassics : { GAMES: [], byId: () => null };
  const CFG = typeof XiangqiConfig !== 'undefined' ? XiangqiConfig : {
    id: 'xiangqi',
    publicUrl: 'https://peterkuo.github.io/xiangqi/',
    shortUrlLabel: 'peterkuo.github.io/xiangqi',
    downloadPrefix: 'xiangqi',
    levels: [1, 2, 3, 4, 5, 6],
    defaultLevel: 2
  };
  const MAX_LEVEL = CFG.levels[CFG.levels.length - 1] || 6;
  const el = id => document.getElementById(id);

  const LANG_KEY = CFG.id + '.language';
  const STATE_KEY = CFG.id + '.state';
  const PREFS_KEY = CFG.id + '.prefs';
  const MISTAKES_KEY = CFG.id + '.mistakes';
  const STORAGE_SCHEMA = 1;

  // R163: Eye-care background + functional chrome palettes (preset + custom luminance-adaptive hex)
  const BG_PRESETS = {
    warm: { bg: '#f4f1e8', surface: '#fbf9f3', btn: '#e7e2d5', active: '#dcd5c4', ink: '#2c2a26', muted: '#5f584d', line: '#d6cfc0', accent: '#3d5a4c', accentInk: '#ffffff', red: '#b52b27', dark: false },
    parchment: { bg: '#dfd9cb', surface: '#e8e2d5', btn: '#d5cebe', active: '#c8c0ae', ink: '#27231e', muted: '#524b41', line: '#c4bba8', accent: '#355245', accentInk: '#ffffff', red: '#a82622', dark: false },
    sage: { bg: '#d3dfd4', surface: '#dfe9e0', btn: '#c8d6c9', active: '#bacab9', ink: '#1e2820', muted: '#465448', line: '#b4c6b6', accent: '#2c5540', accentInk: '#ffffff', red: '#a42622', dark: false },
    slate: { bg: '#d4dce3', surface: '#e0e7ed', btn: '#c8d2dc', active: '#b9c5d1', ink: '#1d252d', muted: '#47535f', line: '#b2beca', accent: '#2b4f6e', accentInk: '#ffffff', red: '#a42622', dark: false },
    walnut: { bg: '#231f1b', surface: '#2e2923', btn: '#3a332b', active: '#473e34', ink: '#f3ece0', muted: '#c2b6a3', line: '#4d443a', accent: '#7da68d', accentInk: '#141c17', red: '#ff8c82', dark: true },
    charcoal: { bg: '#161918', surface: '#202523', btn: '#2a312e', active: '#353e3a', ink: '#eef1ed', muted: '#b1bbb5', line: '#3b4440', accent: '#7bb396', accentInk: '#111814', red: '#ff8c82', dark: true }
  };

  function hexToRgb(hex) {
    const clean = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!clean) return null;
    const n = parseInt(clean[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + clamp(r) + clamp(g) + clamp(b);
  }
  function relLum([r, g, b]) {
    const f = c => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function shiftRgb(rgb, delta) {
    return [rgb[0] + delta, rgb[1] + delta, rgb[2] + delta];
  }
  function deriveCustomPalette(hex) {
    const rgb = hexToRgb(hex) || [244, 241, 232];
    const L = relLum(rgb);
    const dark = L < 0.32;
    const surface = rgbToHex(...shiftRgb(rgb, dark ? 14 : 11));
    const btn = rgbToHex(...shiftRgb(rgb, dark ? 26 : -14));
    const active = rgbToHex(...shiftRgb(rgb, dark ? 38 : -26));
    const line = rgbToHex(...shiftRgb(rgb, dark ? 44 : -32));
    return {
      bg: rgbToHex(...rgb),
      surface,
      btn,
      active,
      ink: dark ? '#f2f0eb' : '#1f1d1a',
      muted: dark ? '#c2beb5' : '#4a4640',
      line,
      accent: dark ? '#7cb396' : '#2f5242',
      accentInk: dark ? '#101814' : '#ffffff',
      red: dark ? '#ff8c82' : '#a82622',
      dark
    };
  }
  function applyBgTheme(themeKey, customHex) {
    const p = themeKey === 'custom' ? deriveCustomPalette(customHex) : (BG_PRESETS[themeKey] || BG_PRESETS.warm);
    const root = document.documentElement.style;
    root.setProperty('--bg', p.bg);
    root.setProperty('--surface', p.surface);
    root.setProperty('--btn', p.btn);
    root.setProperty('--btn-active', p.active);
    root.setProperty('--ink', p.ink);
    root.setProperty('--muted', p.muted);
    root.setProperty('--line', p.line);
    root.setProperty('--accent', p.accent);
    root.setProperty('--accent-ink', p.accentInk);
    root.setProperty('--red', p.red);
    root.setProperty('--danger-bg', '#a83c32');
    root.setProperty('--dialog-bg', p.surface);
    root.setProperty('--chip-black', p.dark ? '#e8e4dc' : '#222528');
    root.setProperty('--badge-endgame-bg', p.dark ? '#42331f' : '#f5e6cc');
    root.setProperty('--badge-endgame-fg', p.dark ? '#f3d099' : '#7c4a0a');
    root.setProperty('--badge-study-bg', p.dark ? '#23382c' : '#e1efe7');
    root.setProperty('--badge-study-fg', p.dark ? '#a8dfc0' : '#21523b');
    root.setProperty('--badge-pvp-bg', p.dark ? '#213146' : '#e4ebf5');
    root.setProperty('--badge-pvp-fg', p.dark ? '#a7cdf5' : '#244a75');
    root.setProperty('--warn-bg', p.dark ? '#3d301d' : '#f5ebd6');
    root.setProperty('--warn-border', p.dark ? '#695232' : '#dfc99a');
    root.setProperty('--warn-fg', p.dark ? '#f2cf95' : '#6d4c17');
    root.setProperty('--confirm-bg', p.dark ? '#3f2523' : '#fdf3f2');
    root.setProperty('--confirm-border', p.dark ? '#6e3e3a' : '#ebd0cd');
    document.body.dataset.bgDark = p.dark ? '1' : '0';
    for (const sw of document.querySelectorAll('.bg-swatch')) {
      sw.setAttribute('aria-checked', sw.dataset.bgTheme === themeKey ? 'true' : 'false');
    }
    if (el('bgColorPicker')) {
      el('bgColorPicker').value = themeKey === 'custom' && /^#[0-9a-f]{6}$/i.test(customHex || '') ? customHex : p.bg;
    }
  }

  function loadMistakes() {
    try {
      const raw = localStorage.getItem(MISTAKES_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(x => x && typeof x.fen === 'string' && Array.isArray(x.moves)).slice(0, 50) : [];
    } catch { return []; }
  }
  function saveMistakeEntry(entry) {
    try {
      const list = loadMistakes();
      const key = `${entry.fen}|${entry.moves[0] || ''}`;
      const filtered = list.filter(x => `${x.fen}|${x.moves[0] || ''}` !== key);
      filtered.unshift({ ...entry, ts: Date.now() });
      localStorage.setItem(MISTAKES_KEY, JSON.stringify(filtered.slice(0, 50)));
    } catch {}
  }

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
  const studyBar = el('studyBar');
  const undoBtn = el('undoBtn');
  const redoBtn = el('redoBtn');
  const swapBtn = el('swapBtn');
  const evalBtn = el('evalBtn');
  const menuBtn = el('menuBtn');

  const helpDialog = el('helpDialog');
  const newGameDialog = el('newGameDialog');
  const gameDialog = el('gameDialog');
  const notationDialog = el('notationDialog');
  const studyDialog = el('studyDialog');
  const pvpDialog = el('pvpDialog');
  const urlConfirmDialog = el('urlConfirmDialog');

  // --- Preferences & Language ---
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  const prefs = { sound: true, startupMode: 'last', fixedLevel: CFG.defaultLevel, evalProfile: 'deep', evalSelf: MAX_LEVEL, evalOpponent: 'auto', bgTheme: 'warm', bgCustom: '#f4f1e8' };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (saved && typeof saved === 'object' && (saved.schemaVersion === undefined || Number.isInteger(saved.schemaVersion))) {
      if (typeof saved.sound === 'boolean') prefs.sound = saved.sound;
      if (saved.startupMode === 'fixed' || saved.startupMode === 'last') prefs.startupMode = saved.startupMode;
      if (Number.isInteger(saved.fixedLevel) && saved.fixedLevel >= 1 && saved.fixedLevel <= MAX_LEVEL) {
        prefs.fixedLevel = saved.fixedLevel;
      }
      if (saved.evalProfile === 'fast' || saved.evalProfile === 'deep' || saved.evalProfile === 'ultra') {
        prefs.evalProfile = saved.evalProfile;
      }
      if (saved.evalOpponent === 'auto' || (Number.isInteger(saved.evalOpponent) && saved.evalOpponent >= 1 && saved.evalOpponent <= MAX_LEVEL)) {
        prefs.evalOpponent = saved.evalOpponent;
      }
      if (Number.isInteger(saved.evalSelf) && saved.evalSelf >= 1 && saved.evalSelf <= MAX_LEVEL) {
        prefs.evalSelf = saved.evalSelf;
      }
      if (saved.bgTheme === 'custom' || (typeof saved.bgTheme === 'string' && Object.hasOwn(BG_PRESETS, saved.bgTheme))) {
        prefs.bgTheme = saved.bgTheme;
      }
      if (typeof saved.bgCustom === 'string' && /^#[0-9a-f]{6}$/i.test(saved.bgCustom)) {
        prefs.bgCustom = saved.bgCustom;
      }
    }
  } catch {}

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ schemaVersion: STORAGE_SCHEMA, ...prefs })); } catch {}
  }

  function effectiveEvalOpponent() {
    return prefs.evalOpponent === 'auto' ? level : Number(prefs.evalOpponent) || MAX_LEVEL;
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
  let level = CFG.defaultLevel;
  let selectedSq = -1;
  let evalEnabled = false;
  let evalArrows = [];
  let evalDepth = 0;
  let evalRunning = false;
  let aiThinking = false;
  let aiAbort = null;
  let evalAbort = null;
  let lastAiMs = 0;
  let reviewingHistory = false; // true when inspecting an earlier move from the move log (pauses AI auto-reply, allows eval!)

  // Endgame setup mode state
  let mode = 'play'; // 'play' | 'setup' | 'study'
  let setupBoard = null;
  let setupTurn = 'w';
  let setupPlayerSide = 'w';
  let setupSelectedTray = ''; // piece char like 'R', 'p', or ''
  let setupSelectedSq = -1;

  // Study mode state
  let studyData = null; // { id, title, startFen, moves: [ucci], notes, side }
  let studyCursor = 0;
  let studyFlipped = false;
  let studyBranch = null; // null or { basePly, moves: [ucci] }
  let studyAutoTimer = null;
  let studyReplyTimer = null;
  let studyCat = 'all';
  let studyQuery = '';
  let studyReturnPoint = null; // saved { data, ply, flipped } when user takes over to play against AI
  let studyGuessMode = false;
  let studyGuessHits = 0;
  let studyGuessTries = 0;
  let studyGuessHints = 0;
  let studyGuessHintStage = 0; // 0: none, 1: origin piece ring, 2: answer arrow
  let studyGuessHintUsedThisPly = false;
  let studyEvalPausedByGuess = false;

  function resetGuessHintForPly() {
    studyGuessHintStage = 0;
    studyGuessHintUsedThisPly = false;
  }

  function formatGuessStatus(tpl, moveText) {
    const t = T();
    let msg = tpl
      .replace('{hits}', String(studyGuessHits))
      .replace('{tries}', String(studyGuessTries));
    if (moveText !== undefined) msg = msg.replace('{move}', moveText);
    if (studyGuessHints > 0 && tpl !== t.studyGuessDoneHints && tpl !== t.studyGuessHitHinted && tpl !== t.studyGuessHint1 && tpl !== t.studyGuessHint2) {
      msg += (t.studyGuessHintsSuffix || '').replace('{hints}', String(studyGuessHints));
    } else {
      msg = msg.replace('{hints}', String(studyGuessHints));
    }
    return msg;
  }

  function exitStudyGuessMode({ restoreEval = true } = {}) {
    studyGuessMode = false;
    resetGuessHintForPly();
    studyGuessHits = 0;
    studyGuessTries = 0;
    studyGuessHints = 0;
    if (restoreEval && studyEvalPausedByGuess) {
      evalEnabled = true;
      studyEvalPausedByGuess = false;
    } else if (!restoreEval) {
      studyEvalPausedByGuess = false;
    }
  }

  // Two-Player (Online P2P & Same-Device Tabletop) state
  let pvpMode = 'ai'; // 'ai' | 'online' | 'local'
  let pvpSession = null;
  let pvpRoomCode = '';
  let pvpConnected = false;
  let pvpSpectator = false;
  let pvpSpectatorCount = 0;
  let spectatorFlipped = false;
  let pvpRules = PVP ? PVP.defaultRules() : { undo: 'consent', assist: 'off', assistCap: 3 };
  let pvpIncomingReq = null; // { id, type, ... }
  let pvpPendingOut = null;  // { id, type, ... } — prevents split-brain & forged res_* packets
  let pvpReqSeq = 0;
  let pvpOppAssistActive = false;
  let pvpOutcome = null; // null | { reason: 'draw'|'resign', winner: null|'w'|'b' }
  let localOrient = 'face'; // 'face' | 'same' | 'flip'
  let localFlipped = false;
  let localFlipTimer = null;
  let lobbyHostSide = 'w';
  let lobbyRules = PVP ? PVP.defaultRules() : { undo: 'consent', assist: 'off', assistCap: 3, handicapSide: 'b' };

  function localizedText(val) {
    if (!val) return '';
    if (typeof val === 'string') return val;
    const lang = currentLang();
    if (val[lang]) return val[lang];
    if (lang.startsWith('zh') && val['zh-TW']) return val['zh-TW'];
    return val.en || val['zh-TW'] || Object.values(val)[0] || '';
  }

  function isBoardFlipped() {
    if (mode === 'play') {
      if (pvpMode === 'local') return localFlipped;
      if (pvpMode === 'online' && pvpSpectator) return spectatorFlipped;
      return playerSide === 'b';
    }
    if (mode === 'study') return studyFlipped;
    return false;
  }

  function stopStudyAuto() {
    if (studyAutoTimer) { clearInterval(studyAutoTimer); studyAutoTimer = null; }
    if (studyReplyTimer) { clearTimeout(studyReplyTimer); studyReplyTimer = null; }
  }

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
  let historyChecks = [];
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
    historyChecks = [E.isInCheck(board, turn)];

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
      historyChecks.push(E.isInCheck(board, turn));
    }
    gameStatus = E.getGameStatus(board, turn, halfmove, historyKeys, historyChecks);
    if (pvpMode === 'online' || cursor >= moves.length) reviewingHistory = false;
  }

  function saveState() {
    if (pvpMode !== 'ai') return;
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({
        schemaVersion: STORAGE_SCHEMA,
        startFen, moves, cursor, playerSide, level
      }));
    } catch {}
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return false;
      if (raw.schemaVersion !== undefined && !Number.isInteger(raw.schemaVersion)) return false;
      if (typeof raw.startFen === 'string' && E.parseFen(raw.startFen)) startFen = raw.startFen;
      if (Array.isArray(raw.moves)) moves = raw.moves.filter(m => typeof m === 'string');
      if (Number.isInteger(raw.cursor)) cursor = Math.max(0, Math.min(moves.length, raw.cursor));
      if (raw.playerSide === 'w' || raw.playerSide === 'b') playerSide = raw.playerSide;
      if (Number.isInteger(raw.level) && raw.level >= 1 && raw.level <= MAX_LEVEL) {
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
    const flipped = isBoardFlipped();
    const vr = flipped ? (9 - r) : r;
    const vc = flipped ? (8 - c) : c;
    return { x: PAD_X + vc * CELL_X, y: PAD_Y + vr * CELL_Y };
  }

  function drawStarMark(parent, col, row) {
    const flipped = isBoardFlipped();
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
    const flipped = isBoardFlipped();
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
    if (mode !== 'setup' && lastMove) {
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

    // Legal targets (play/study mode) or valid placement squares (setup mode)
    const legalTargets = new Set();
    const canMoveNow = (mode === 'play' && turn === playerSide && !aiThinking && !gameStatus.over) ||
      (mode === 'study' && !gameStatus.over);
    if (canMoveNow && selectedSq >= 0) {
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
      const isSelected = (mode !== 'setup' && sq === selectedSq) || (mode === 'setup' && sq === setupSelectedSq);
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
      if (mode === 'play' && pvpMode === 'local' && localOrient === 'face') {
        const topSide = localFlipped ? 'w' : 'b';
        if (E.sideOf(p) === topSide) txt.setAttribute('transform', 'rotate(180 0 0)');
      }
      txt.textContent = E.PIECE_CHARS[p];
      g.appendChild(txt);

      // Subtle crimson alert halo around the King/General when in check (omitted from clean share images)
      if (mode !== 'setup' && gameStatus.inCheck && (p === (turn === 'w' ? 'K' : 'k'))) {
        const halo = svgEl('circle', {
          cx: 0, cy: 0, r: PIECE_R + 4,
          fill: 'rgba(181, 43, 39, 0.14)',
          stroke: '#b52b27', 'stroke-width': 2.6, opacity: 0.9,
          'data-share-omit': '1'
        });
        g.appendChild(halo);
      }

      // Capture ring if enemy target
      if (mode !== 'setup' && legalTargets.has(sq)) {
        g.appendChild(svgEl('circle', {
          cx: 0, cy: 0, r: PIECE_R + 2,
          fill: 'none', stroke: '#b52b27', 'stroke-width': 2.5, opacity: 0.72
        }));
      }

      piecesGroup.appendChild(g);
    }
    boardSvg.appendChild(piecesGroup);

    // Captured piece subtle corner badge on last capture square (omitted from clean endgame share images)
    if (mode !== 'setup' && lastMove && lastMove.captured) {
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
      if (activeBoard[sq] && mode !== 'setup') continue;
      const { x, y } = sqToXY(sq);
      dotsGroup.appendChild(svgEl('circle', {
        cx: x, cy: y, r: mode === 'setup' ? 5.5 : 6.2,
        fill: mode === 'setup' ? 'rgba(61, 90, 76, 0.36)' : 'rgba(61, 90, 76, 0.62)'
      }));
    }
    boardSvg.appendChild(dotsGroup);

    // Two-stage Guess-the-Move hint overlay (Stage 1: origin piece dashed ring, Stage 2: dashed answer arrow)
    if (mode === 'study' && studyGuessMode && !studyBranch && studyData && studyCursor < studyData.moves.length && studyGuessHintStage > 0) {
      const hintMove = E.ucciToMove(board, turn, studyData.moves[studyCursor]);
      if (hintMove) {
        const hintGroup = svgEl('g', { 'pointer-events': 'none', 'data-share-omit': '1', class: 'guess-hint-overlay' });
        const ha = sqToXY(hintMove.from), hb = sqToXY(hintMove.to);
        hintGroup.appendChild(svgEl('circle', {
          cx: ha.x, cy: ha.y, r: PIECE_R + 4,
          fill: 'none', stroke: '#c0841a', 'stroke-width': 2.8,
          'stroke-dasharray': '5 4', opacity: 0.94,
          'data-hint-stage': 'origin'
        }));
        if (studyGuessHintStage >= 2) {
          const hdx = hb.x - ha.x, hdy = hb.y - ha.y;
          const hdist = Math.hypot(hdx, hdy) || 1;
          const hux = hdx / hdist, huy = hdy / hdist;
          const hnx = -huy, hny = hux;
          const sx = ha.x + hux * 16, sy = ha.y + huy * 16;
          const ex = hb.x - hux * 18, ey = hb.y - huy * 18;
          hintGroup.appendChild(svgEl('line', {
            x1: sx, y1: sy, x2: ex, y2: ey,
            stroke: '#c0841a', 'stroke-width': 3.4, 'stroke-dasharray': '6 5',
            'stroke-linecap': 'round', opacity: 0.92,
            'data-hint-stage': 'arrow'
          }));
          const tipX = ex + hux * 6, tipY = ey + huy * 6;
          const baseX = tipX - hux * 11, baseY = tipY - huy * 11;
          hintGroup.appendChild(svgEl('polygon', {
            points: `${tipX},${tipY} ${baseX + hnx * 5.5},${baseY + hny * 5.5} ${baseX - hnx * 5.5},${baseY - hny * 5.5}`,
            fill: '#c0841a', opacity: 0.92
          }));
          hintGroup.appendChild(svgEl('circle', {
            cx: hb.x, cy: hb.y, r: PIECE_R + 3,
            fill: 'none', stroke: '#c0841a', 'stroke-width': 2.2,
            'stroke-dasharray': '4 3', opacity: 0.88
          }));
        }
        boardSvg.appendChild(hintGroup);
      }
    }

    // Evaluation overlays + ranked win% badges (play & study modes, collision-free for Rook/Cannon collinear moves)
    let evalPillsGroup = null;
    const isEvalTurnOk = pvpMode === 'local' || reviewingHistory || turn === playerSide;
    const isGameEnded = gameStatus.over || Boolean(pvpOutcome);
    const showEvalNow = evalEnabled && evalArrows.length > 0 && !aiThinking && !isGameEnded &&
      !(mode === 'study' && studyGuessMode) &&
      ((mode === 'play' && isEvalTurnOk) || mode === 'study');
    if (showEvalNow) {
      const evalGroup = svgEl('g', { 'pointer-events': 'none', 'data-share-omit': '1' });
      evalPillsGroup = svgEl('g', { 'data-share-omit': '1' });

      // In Study Mode mainline, also highlight the classic study's actual next move in warm gold for comparison
      // (Hidden in Guess-the-Move mode so it never spoils the answer!)
      if (mode === 'study' && !studyBranch && !studyGuessMode && studyData && studyCursor < studyData.moves.length) {
        const bookMove = E.ucciToMove(board, turn, studyData.moves[studyCursor]);
        if (bookMove) {
          const ba = sqToXY(bookMove.from), bb = sqToXY(bookMove.to);
          const bdx = bb.x - ba.x, bdy = bb.y - ba.y;
          const bdist = Math.hypot(bdx, bdy) || 1;
          const bux = bdx / bdist, buy = bdy / bdist;
          evalGroup.appendChild(svgEl('line', {
            x1: ba.x + bux * 16, y1: ba.y + buy * 16,
            x2: bb.x - bux * 18, y2: bb.y - buy * 18,
            stroke: '#c0841a', 'stroke-width': 3.2, 'stroke-dasharray': '6 5',
            'stroke-linecap': 'round', opacity: 0.85
          }));
          evalGroup.appendChild(svgEl('circle', {
            cx: bb.x, cy: bb.y, r: PIECE_R + 3,
            fill: 'none', stroke: '#c0841a', 'stroke-width': 2.2,
            'stroke-dasharray': '4 3', opacity: 0.88
          }));
        }
      }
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
  function describeMoveList(baseFen, ucciList) {
    const parsed = E.parseFen(baseFen) || E.parseFen(E.INITIAL_FEN);
    const b = parsed.board.slice();
    let tr = parsed.turn;
    const out = [];
    for (let i = 0; i < ucciList.length; i++) {
      const m = E.ucciToMove(b, tr, ucciList[i]);
      if (!m) break;
      const capChar = m.captured ? E.PIECE_CHARS[m.captured] : '';
      out.push({
        ply: i + 1,
        side: tr,
        label: `${i + 1}. ${E.moveToChinese(b, m)}`,
        capturedChar: capChar
      });
      E.applyMoveInPlace(b, m);
      tr = E.opposite(tr);
    }
    return out;
  }

  function makeMoveChip(entry, isActive, isFuture, onClick) {
    const t = T();
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'move-chip ' + (entry.side === 'w' ? 'is-red' : 'is-black') +
      (isActive ? ' active' : '') + (isFuture ? ' is-future' : '');
    chip.append(document.createTextNode(entry.label));
    if (entry.capturedChar) {
      const tag = document.createElement('span');
      tag.className = 'cap-tag';
      tag.textContent = (t.capturePrefix || '吃') + entry.capturedChar;
      chip.append(tag);
    }
    chip.onclick = onClick;
    return chip;
  }

  function jumpToPlayHistory(targetPly) {
    if (mode !== 'play' || pvpMode === 'online') return;
    abortAllSearch();
    if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
    cursor = Math.max(0, Math.min(moves.length, targetPly));
    reviewingHistory = cursor < moves.length;
    selectedSq = -1;
    evalArrows = [];
    rebuildPosition();
    if (pvpMode === 'local' && localOrient === 'flip') localFlipped = (turn === 'b');
    updateStatusAndButtons();
    renderBoard();
    if (evalEnabled && !gameStatus.over) refreshEvaluation();
  }

  function renderMoveLog() {
    const logEl = el('moveLog');
    if (!logEl) return;
    if (mode !== 'play') {
      logEl.hidden = true;
      return;
    }
    logEl.hidden = false;
    logEl.innerHTML = '';
    const t = T();
    if (moves.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'move-log-empty';
      empty.textContent = t.moveLogEmpty;
      logEl.appendChild(empty);
      return;
    }
    const entries = describeMoveList(startFen, moves);
    let activeEl = null;
    for (const entry of entries) {
      const isAct = entry.ply === cursor;
      const isFut = entry.ply > cursor;
      const chip = makeMoveChip(entry, isAct, isFut, () => jumpToPlayHistory(entry.ply));
      if (pvpMode === 'online') chip.disabled = true;
      logEl.appendChild(chip);
      if (isAct) activeEl = chip;
    }
    if (activeEl && activeEl.scrollIntoView) {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }

  function syncTopLevelIndicator() {
    const t = T();
    const mb = el('modeBadge');
    if (mb) {
      if (mode === 'setup') {
        mb.className = 'mode-badge is-endgame';
        mb.textContent = t.modeTagSetup;
      } else if (mode === 'study') {
        mb.className = 'mode-badge is-study';
        mb.textContent = studyGuessMode ? t.modeTagGuess : t.modeTagStudy;
      } else if (pvpMode === 'online') {
        mb.className = 'mode-badge is-pvp';
        mb.textContent = pvpSpectator ? t.modeTagSpectator : t.modeTagOnline;
      } else if (pvpMode === 'local') {
        mb.className = 'mode-badge is-pvp';
        mb.textContent = t.modeTagLocal;
      } else if (startFen !== E.INITIAL_FEN) {
        mb.className = 'mode-badge is-endgame';
        mb.textContent = t.modeTagEndgame;
      } else {
        mb.className = 'mode-badge';
        mb.textContent = t.modeTagAi;
      }
    }
    if (mode === 'study' || mode === 'setup') {
      levelSelect.hidden = false;
      levelSelect.disabled = true;
      levelSelect.innerHTML = '';
      levelSelect.add(new Option(mode === 'study' ? t.modeBadgeStudy : t.modeBadgeSetup, 'mode'));
      if (el('pvpRoomBadge')) el('pvpRoomBadge').hidden = true;
      if (el('localOrientSelect')) el('localOrientSelect').hidden = true;
      if (el('pvpRulesBtn')) el('pvpRulesBtn').hidden = true;
      return;
    }
    levelSelect.disabled = false;
    if (levelSelect.options.length !== CFG.levels.length) populateLevels();
  }

  function formatEvalMeta(t) {
    const effectiveOver = gameStatus.over || Boolean(pvpOutcome);
    const evalTurnAllowed = pvpMode === 'local' || pvpSpectator || reviewingHistory || turn === playerSide;
    const onlineAssistOk = pvpMode !== 'online' || pvpSpectator || (PVP && PVP.canUseAssist(pvpRules, playerSide));
    const showEvalMeta = evalEnabled && !aiThinking && !effectiveOver && onlineAssistOk &&
      !(mode === 'study' && studyGuessMode) &&
      ((mode === 'play' && evalTurnAllowed) || mode === 'study');
    if (!showEvalMeta) return '';
    if (evalRunning && evalDepth <= 0) {
      return `NNUE ${t.pastLoading}`;
    }
    if (evalDepth <= 0) return '';
    const depthStr = evalRunning ? `NNUE d${evalDepth}…` : `NNUE d${evalDepth}`;
    if (evalArrows.length > 0 && Number.isFinite(evalArrows[0].winPct)) {
      const redPct = turn === 'w' ? evalArrows[0].winPct : (100 - evalArrows[0].winPct);
      return `${depthStr} · ${t.sideRed} ${redPct}%`;
    }
    return depthStr;
  }

  function updateStatusAndButtons() {
    const t = T();
    syncTopLevelIndicator();
    statusMeta.className = '';
    statusMeta.removeAttribute('title');
    if (mode === 'setup') {
      statusText.className = '';
      statusText.textContent = t.setupBanner;
      statusMeta.textContent = setupTurn === 'w' ? t.redFirst : t.blackFirst;
      playBar.hidden = true;
      setupBar.hidden = false;
      studyBar.hidden = true;
      if (el('moveLog')) el('moveLog').hidden = true;
      if (el('resumeAiBtn')) el('resumeAiBtn').hidden = true;
      el('backToStudyBtn').hidden = true;
      el('setupSideBtn').textContent = setupPlayerSide === 'w' ? t.youPlayRed : t.youPlayBlack;
      el('setupTurnBtn').textContent = setupTurn === 'w' ? t.redFirst : t.blackFirst;
      renderSetupTrays();
      syncEvalBar();
      syncReviewStrip();
      return;
    }

    if (mode === 'study' && studyData) {
      playBar.hidden = true;
      setupBar.hidden = true;
      studyBar.hidden = false;
      if (el('moveLog')) el('moveLog').hidden = true;
      if (el('resumeAiBtn')) el('resumeAiBtn').hidden = true;
      el('backToStudyBtn').hidden = true;
      statusText.className = gameStatus.inCheck ? 'check-alert' : '';
      const sideLabel = turn === 'w' ? t.sideRed : t.sideBlack;
      const total = studyData.moves.length;
      if (studyBranch) {
        statusText.textContent = t.studyBranchBanner
          .replace('{n}', String(studyBranch.basePly))
          .replace('{side}', sideLabel);
      } else if (gameStatus.over) {
        if (gameStatus.reason === 'perpetualCheck') {
          statusText.textContent = gameStatus.winner === 'w' ? t.redWinsPerpetual : t.blackWinsPerpetual;
        } else {
          statusText.textContent = gameStatus.winner === 'w' ? t.studyRedWins : (gameStatus.winner === 'b' ? t.studyBlackWins : t.drawGeneric);
        }
      } else {
        const capSuffix = (lastMove && lastMove.captured)
          ? ' · ' + t.capturedNote.replace('{piece}', E.PIECE_CHARS[lastMove.captured])
          : '';
        statusText.textContent = `${t.studyModeBadge} · ${sideLabel}${capSuffix}`;
      }
      const stepLabel = studyBranch
        ? `${studyBranch.basePly}+${studyBranch.moves.length} / ${total}`
        : `${studyCursor} / ${total}`;
      const evalMeta = formatEvalMeta(t);
      if (evalMeta) {
        statusMeta.textContent = `${evalMeta} · ${stepLabel}`;
        statusMeta.className = evalRunning ? 'is-eval-running' : 'is-eval-ready';
      } else {
        statusMeta.textContent = stepLabel;
      }
      renderStudyPanel();
      if (el('studyEvalBtn')) el('studyEvalBtn').classList.toggle('is-thinking', Boolean(evalEnabled && evalRunning));
      syncEvalBar();
      syncReviewStrip();
      return;
    }

    playBar.hidden = false;
    setupBar.hidden = true;
    studyBar.hidden = true;
    el('backToStudyBtn').hidden = !studyReturnPoint || pvpMode !== 'ai';
    statusText.className = '';

    // Top bar mode chrome
    const roomBadge = el('pvpRoomBadge');
    const localOrientSel = el('localOrientSelect');
    const rulesBtn = el('pvpRulesBtn');
    if (pvpMode === 'online') {
      levelSelect.hidden = true;
      localOrientSel.hidden = true;
      roomBadge.hidden = false;
      roomBadge.className = 'pvp-badge' + (pvpConnected ? '' : ' is-warn');
      let badgeTxt = (pvpConnected ? '● ' : '○ ') + t.pvpRoomBadge.replace('{code}', pvpRoomCode || '----');
      if (pvpSpectator) badgeTxt += ' · ' + t.modeTagSpectator;
      else if (pvpSpectatorCount > 0) badgeTxt += ' · ' + t.pvpSpectatorCount.replace('{n}', String(pvpSpectatorCount));
      roomBadge.textContent = badgeTxt;
      rulesBtn.hidden = pvpSpectator;
    } else if (pvpMode === 'local') {
      levelSelect.hidden = true;
      roomBadge.hidden = false;
      roomBadge.className = 'pvp-badge is-local';
      roomBadge.textContent = t.pvpLocalBadge;
      localOrientSel.hidden = false;
      localOrientSel.value = localOrient;
      rulesBtn.hidden = true;
    } else {
      levelSelect.hidden = false;
      roomBadge.hidden = true;
      localOrientSel.hidden = true;
      rulesBtn.hidden = true;
    }

    el('pvpOppAssistBar').hidden = !(pvpMode === 'online' && pvpOppAssistActive);
    if (pvpMode === 'online' && pvpOppAssistActive) {
      el('pvpOppAssistBar').textContent = '◎ ' + t.pvpOppAssistOn;
    }

    // Dynamic bottom bar labels & icons per mode
    const setBtn = (btn, icon, label) => {
      const iEl = btn.querySelector('.btn-icon');
      const lEl = btn.querySelector('.btn-label');
      if (iEl) iEl.textContent = icon;
      if (lEl) lEl.textContent = label;
    };
    if (pvpMode === 'online' && pvpSpectator) {
      undoBtn.hidden = true;
      redoBtn.hidden = true;
      setBtn(swapBtn, '⇅', t.pvpFlipBoard);
      setBtn(evalBtn, '◎', t.evaluate);
      setBtn(menuBtn, '☰', t.pvpRoomMenu);
      if (el('newGameQuickBtn')) el('newGameQuickBtn').hidden = true;
    } else if (pvpMode === 'online') {
      undoBtn.hidden = false;
      redoBtn.hidden = false;
      setBtn(undoBtn, '↶', t.pvpReqUndo);
      setBtn(redoBtn, '⚑', t.pvpDrawResign);
      setBtn(swapBtn, '⇅', t.pvpReqSwap);
      setBtn(evalBtn, '◎', t.evaluate);
      setBtn(menuBtn, '☰', t.pvpRoomMenu);
      if (el('newGameQuickBtn')) el('newGameQuickBtn').hidden = true;
    } else if (pvpMode === 'local') {
      undoBtn.hidden = false;
      redoBtn.hidden = false;
      setBtn(undoBtn, '↶', t.undo);
      setBtn(redoBtn, '↷', t.redo);
      setBtn(swapBtn, '⇅', t.pvpFlipBoard);
      setBtn(evalBtn, '◎', t.evaluate);
      setBtn(menuBtn, '☰', t.modesMenu);
      if (el('newGameQuickBtn')) el('newGameQuickBtn').hidden = false;
    } else {
      undoBtn.hidden = false;
      redoBtn.hidden = false;
      setBtn(undoBtn, '↶', t.undo);
      setBtn(redoBtn, '↷', t.redo);
      setBtn(swapBtn, '⇅', t.swap);
      setBtn(evalBtn, '◎', t.evaluate);
      setBtn(menuBtn, '☰', t.modesMenu);
      if (el('newGameQuickBtn')) el('newGameQuickBtn').hidden = false;
    }

    const effectiveOver = gameStatus.over || Boolean(pvpOutcome);
    const showResumeAi = reviewingHistory && pvpMode === 'ai' && !effectiveOver && turn !== playerSide;
    if (el('resumeAiBtn')) el('resumeAiBtn').hidden = !showResumeAi;
    if (reviewingHistory && pvpMode !== 'online' && !effectiveOver) {
      const sideLabel = turn === 'w' ? t.sideRed : t.sideBlack;
      if (pvpMode === 'ai' && turn !== playerSide) {
        statusText.textContent = t.moveLogReviewAi.replace('{n}', String(cursor)).replace('{side}', sideLabel);
      } else {
        statusText.textContent = t.moveLogReviewYou.replace('{n}', String(cursor)).replace('{side}', sideLabel);
      }
    } else if (pvpOutcome) {
      if (pvpOutcome.reason === 'draw') statusText.textContent = t.pvpDrawAgreed;
      else if (pvpOutcome.winner === playerSide) statusText.textContent = t.pvpResignedOpp;
      else statusText.textContent = t.pvpResignedYou;
    } else if (gameStatus.over) {
      if (gameStatus.winner === null) {
        statusText.textContent = t['draw_' + gameStatus.reason] || t.drawGeneric;
      } else if (pvpMode === 'local') {
        if (gameStatus.reason === 'perpetualCheck') {
          statusText.textContent = gameStatus.winner === 'w' ? t.redWinsPerpetual : t.blackWinsPerpetual;
        } else {
          statusText.textContent = gameStatus.winner === 'w' ? t.studyRedWins : t.studyBlackWins;
        }
      } else if (gameStatus.winner === playerSide) {
        statusText.textContent = gameStatus.reason === 'perpetualCheck'
          ? t.winPerpetual
          : (gameStatus.reason === 'stalemate' ? t.winStalemate : t.winCheckmate);
      } else {
        statusText.textContent = gameStatus.reason === 'perpetualCheck'
          ? t.losePerpetual
          : (gameStatus.reason === 'stalemate' ? t.loseStalemate : t.loseCheckmate);
      }
    } else if (pvpMode === 'online') {
      if (pvpSpectator) {
        const turnSideLabel = turn === 'w' ? t.sideRed : t.sideBlack;
        statusText.textContent = pvpConnected
          ? t.pvpSpectatingTurn.replace('{side}', turnSideLabel)
          : t.pvpStatusDisconnected;
      } else {
        const sideLabel = playerSide === 'w' ? t.sideRed : t.sideBlack;
        if (!pvpConnected) {
          statusText.textContent = t.pvpStatusWaiting.replace('{code}', pvpRoomCode || '----');
        } else if (turn === playerSide) {
          if (gameStatus.inCheck) {
            statusText.className = 'check-alert';
            statusText.textContent = t.yourTurnCheck.replace('{side}', sideLabel);
          } else {
            statusText.textContent = t.pvpYourTurn.replace('{side}', sideLabel);
          }
        } else {
          statusText.textContent = t.pvpOppTurn;
        }
      }
    } else if (pvpMode === 'local') {
      const sideLabel = turn === 'w' ? t.sideRed : t.sideBlack;
      if (gameStatus.inCheck) {
        statusText.className = 'check-alert';
        statusText.textContent = t.yourTurnCheck.replace('{side}', sideLabel);
      } else {
        statusText.textContent = t.pvpLocalTurn.replace('{side}', sideLabel);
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
    const evalMeta = formatEvalMeta(t);
    if (aiThinking && level === MAX_LEVEL) {
      statusMeta.textContent = `NNUE ${t.pastLoading}`;
      statusMeta.className = 'is-eval-running';
      statusMeta.title = moveLabel;
    } else if (evalMeta) {
      statusMeta.textContent = evalMeta;
      statusMeta.className = evalRunning ? 'is-eval-running' : 'is-eval-ready';
      statusMeta.title = moveLabel;
    } else {
      statusMeta.textContent = moveLabel;
    }
    renderMoveLog();

    if (pvpMode === 'online' && pvpSpectator) {
      undoBtn.disabled = true;
      redoBtn.disabled = true;
      swapBtn.disabled = false;
      evalBtn.setAttribute('aria-pressed', evalEnabled ? 'true' : 'false');
      evalBtn.disabled = effectiveOver;
    } else if (pvpMode === 'online') {
      undoBtn.disabled = !pvpConnected || cursor === 0 || pvpRules.undo === 'none' || effectiveOver;
      redoBtn.disabled = !pvpConnected || effectiveOver;
      swapBtn.disabled = !pvpConnected || effectiveOver;
      evalBtn.setAttribute('aria-pressed', evalEnabled ? 'true' : 'false');
      evalBtn.disabled = !pvpConnected || effectiveOver;
    } else if (pvpMode === 'local') {
      undoBtn.disabled = cursor === 0;
      redoBtn.disabled = cursor >= moves.length;
      swapBtn.disabled = false;
      evalBtn.setAttribute('aria-pressed', evalEnabled ? 'true' : 'false');
      evalBtn.disabled = effectiveOver;
    } else {
      undoBtn.disabled = cursor === 0 && !aiThinking;
      redoBtn.disabled = cursor >= moves.length || aiThinking;
      swapBtn.disabled = false;
      evalBtn.setAttribute('aria-pressed', evalEnabled ? 'true' : 'false');
      evalBtn.disabled = effectiveOver;
    }
    evalBtn.classList.toggle('is-thinking', Boolean(evalEnabled && evalRunning));
    syncEvalBar();
    syncReviewStrip();
  }

  function syncEvalBar() {
    const bar = el('evalBar');
    const fill = el('evalBarFill');
    if (!bar || !fill) return;
    const isGameEnded = gameStatus.over || Boolean(pvpOutcome);
    const show = evalEnabled && !isGameEnded && !(mode === 'study' && studyGuessMode) && mode !== 'setup';
    bar.hidden = !show;
    if (!show) return;
    let redPct = 50;
    if (evalArrows && evalArrows.length > 0 && typeof evalArrows[0].winPct === 'number') {
      const sidePct = Math.max(1, Math.min(99, evalArrows[0].winPct));
      redPct = turn === 'w' ? sidePct : (100 - sidePct);
    }
    const isWide = window.matchMedia && window.matchMedia('(min-width: 720px) and (orientation: landscape)').matches;
    if (isWide) {
      fill.style.width = '100%';
      fill.style.height = `${redPct}%`;
    } else {
      fill.style.height = '100%';
      fill.style.width = `${redPct}%`;
    }
    const lbl = (T().evalBarLabel || 'Red win rate {pct}%').replace('{pct}', String(Math.round(redPct)));
    bar.setAttribute('title', lbl);
    bar.setAttribute('aria-label', lbl);
  }

  let reviewScanning = false;
  let reviewAbort = null;
  function syncReviewStrip() {
    const strip = el('reviewStrip');
    const btn = el('reviewMistakesBtn');
    if (!strip || !btn) return;
    const eligible = mode === 'play' && pvpMode === 'ai' && (gameStatus.over || Boolean(pvpOutcome)) && moves.length >= 4;
    strip.hidden = !eligible;
    if (!eligible && el('reviewResults')) {
      el('reviewResults').hidden = true;
      if (el('reviewCloseBtn')) el('reviewCloseBtn').hidden = true;
      if (el('reviewProgressText')) el('reviewProgressText').hidden = true;
    }
  }

  async function runPostgameReview() {
    if (reviewScanning) return;
    if (reviewAbort) reviewAbort.aborted = true;
    const token = { aborted: false };
    reviewAbort = token;
    reviewScanning = true;
    const t = T();
    const prog = el('reviewProgressText');
    const resBox = el('reviewResults');
    const closeBtn = el('reviewCloseBtn');
    const listEl = el('reviewList');
    const chartEl = el('reviewChart');
    const scanBtn = el('reviewMistakesBtn');
    if (scanBtn) scanBtn.disabled = true;
    if (prog) { prog.hidden = false; prog.textContent = t.reviewScanning.replace('{i}', '0').replace('{n}', String(moves.length)); }
    if (resBox) resBox.hidden = true;

    try {
      const parsed = E.parseFen(startFen) || E.parseFen(E.INITIAL_FEN);
      const wb = parsed.board.slice();
      let tr = parsed.turn;
      const winCurve = [];
      const drops = [];

      for (let i = 0; i < moves.length; i++) {
        if (token.aborted) return;
        const m = E.ucciToMove(wb, tr, moves[i]);
        if (!m) break;
        const fenBefore = E.boardToFen(wb, tr, 0, Math.floor(i / 2) + 1);
        const moveZh = E.moveToChinese(wb, m);
        const topBefore = await AI.evaluateMovesAsync(wb, tr, -1, { profile: 'fast', timeMs: 120, limit: 1, selfLevel: 6, opponentLevel: 6, signal: token });
        if (token.aborted) return;
        const bestSidePct = topBefore && topBefore[0] ? topBefore[0].winPct : 50;
        const bestMoveUcci = topBefore && topBefore[0] ? E.moveToUcci(topBefore[0].move) : moves[i];
        const beforeRedPct = tr === 'w' ? bestSidePct : (100 - bestSidePct);
        if (i === 0) winCurve.push(beforeRedPct);

        E.applyMoveInPlace(wb, m);
        const oppTr = E.opposite(tr);
        const topAfter = await AI.evaluateMovesAsync(wb, oppTr, -1, { profile: 'fast', timeMs: 120, limit: 1, selfLevel: 6, opponentLevel: 6, signal: token });
        if (token.aborted) return;
        const afterOppPct = topAfter && topAfter[0] ? topAfter[0].winPct : 50;
        const afterRedPct = oppTr === 'w' ? afterOppPct : (100 - afterOppPct);
        winCurve.push(afterRedPct);

        if (tr === playerSide) {
          const drop = tr === 'w' ? (beforeRedPct - afterRedPct) : (afterRedPct - beforeRedPct);
          if (drop >= 8) {
            drops.push({ ply: i, moveZh, drop: Math.round(drop), fen: fenBefore, bestUcci: bestMoveUcci, side: tr });
          }
        }
        tr = oppTr;
        if (prog) prog.textContent = t.reviewScanning.replace('{i}', String(i + 1)).replace('{n}', String(moves.length));
      }

      drops.sort((a, b) => b.drop - a.drop);
      const top3 = drops.slice(0, 3);
      for (const d of top3) {
        saveMistakeEntry({
          id: `m-${d.ply}-${d.bestUcci}`,
          cat: 'mistakes',
          title: { en: `#${d.ply + 1} ${d.moveZh} (−${d.drop}%)`, 'zh-TW': `第 ${d.ply + 1} 步 ${d.moveZh}（−${d.drop}%）` },
          sub: { en: 'Game mistake', 'zh-TW': '實戰失誤' },
          fen: d.fen,
          side: d.side,
          moves: [d.bestUcci]
        });
      }

      if (chartEl && winCurve.length > 1) {
        chartEl.innerHTML = '';
        chartEl.appendChild(svgEl('line', { x1: 0, y1: 22, x2: 280, y2: 22, stroke: 'var(--line)', 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
        const pts = winCurve.map((pct, idx) => {
          const x = (idx / Math.max(1, winCurve.length - 1)) * 280;
          const y = 4 + ((100 - Math.max(0, Math.min(100, pct))) / 100) * 36;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        chartEl.appendChild(svgEl('polyline', { fill: 'none', stroke: 'var(--red)', 'stroke-width': 2, points: pts }));
      }
      if (listEl) {
        listEl.innerHTML = '';
        if (top3.length === 0) {
          const empty = document.createElement('span');
          empty.className = 'muted';
          empty.textContent = t.reviewNone;
          listEl.appendChild(empty);
        } else {
          for (const d of top3) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'review-mistake-btn';
            b.textContent = t.reviewMistakeItem.replace('{ply}', String(d.ply + 1)).replace('{move}', d.moveZh).replace('{drop}', String(d.drop));
            b.onclick = () => {
              abortAllSearch();
              cursor = d.ply;
              reviewingHistory = true;
              evalEnabled = true;
              selectedSq = -1;
              rebuildPosition();
              updateStatusAndButtons();
              renderBoard();
              refreshEvaluation();
            };
            listEl.appendChild(b);
          }
        }
      }
      if (resBox) resBox.hidden = false;
      if (closeBtn) closeBtn.hidden = false;
      if (prog) prog.hidden = true;
    } finally {
      reviewScanning = false;
      if (scanBtn) scanBtn.disabled = false;
    }
  }

  // --- Progressive Evaluation Hints ---
  async function refreshEvaluation() {
    if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
    evalArrows = [];
    evalDepth = 0;
    evalRunning = false;
    const evalTurnAllowed = pvpMode === 'local' || pvpSpectator || reviewingHistory || turn === playerSide;
    const effectiveOver = gameStatus.over || Boolean(pvpOutcome);
    const onlineAssistOk = pvpMode !== 'online' || pvpSpectator || (PVP && PVP.canUseAssist(pvpRules, playerSide));
    const evalAllowed = evalEnabled && !aiThinking && !effectiveOver && onlineAssistOk &&
      !(mode === 'study' && studyGuessMode) &&
      ((mode === 'play' && evalTurnAllowed) || mode === 'study');
    if (!evalAllowed) {
      updateStatusAndButtons();
      renderBoard();
      return;
    }
    const token = { aborted: false };
    evalAbort = token;
    evalRunning = true;
    updateStatusAndButtons();
    const localRedLv = prefs.evalSelf;
    const localBlkLv = prefs.evalOpponent === 'auto' ? MAX_LEVEL : (Number(prefs.evalOpponent) || MAX_LEVEL);
    const computedSelfLv = mode === 'study'
      ? MAX_LEVEL
      : (pvpMode === 'online'
        ? MAX_LEVEL
        : (pvpMode === 'local' ? (turn === 'w' ? localRedLv : localBlkLv) : prefs.evalSelf));
    const computedOppLv = mode === 'study'
      ? MAX_LEVEL
      : (pvpMode === 'ai'
        ? effectiveEvalOpponent()
        : (pvpMode === 'local' ? (turn === 'w' ? localBlkLv : localRedLv) : MAX_LEVEL));
    const evalStartFen = mode === 'study' && studyData ? studyData.startFen : startFen;
    const evalHistoryMoves = mode === 'study' && studyData
      ? (studyBranch ? studyData.moves.slice(0, studyBranch.basePly).concat(studyBranch.moves) : studyData.moves.slice(0, studyCursor))
      : moves.slice(0, cursor);
    const evalOpts = {
      signal: token,
      profile: prefs.evalProfile,
      selfLevel: computedSelfLv,
      opponentLevel: computedOppLv,
      historyCounts: buildHistoryCounts(),
      startFen: evalStartFen,
      historyMoves: evalHistoryMoves,
      limit: selectedSq >= 0 ? 5 : 3,
      onProgress(movesList, depth, isDone) {
        if (token.aborted) return;
        evalArrows = movesList;
        evalDepth = depth;
        evalRunning = !isDone;
        updateStatusAndButtons();
        renderBoard();
      }
    };
    await AI.evaluateMovesAsync(board, turn, selectedSq, evalOpts);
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
      historyCounts: buildHistoryCounts(),
      startFen,
      historyMoves: moves.slice(0, cursor)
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
    reviewingHistory = false;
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

    if (!gameStatus.over && !pvpOutcome) {
      if (pvpMode === 'online') {
        const moveHash = E.positionKey(board, turn);
        if (isPlayer && pvpSession) {
          pvpSession.send({ type: 'move', ucci, ply: cursor, hash: moveHash });
        }
        if (pvpSession && pvpSession.role === 'host') {
          pvpSession.broadcastSpectators({ type: 'move', ucci, ply: cursor, hash: moveHash });
        }
        if (evalEnabled && (pvpSpectator || turn === playerSide)) refreshEvaluation();
      } else if (pvpMode === 'local') {
        if (localOrient === 'flip') {
          if (localFlipTimer) clearTimeout(localFlipTimer);
          localFlipTimer = setTimeout(() => {
            localFlipTimer = null;
            if (pvpMode === 'local' && localOrient === 'flip') {
              localFlipped = (turn === 'b');
              renderBoard();
            }
          }, 420);
        }
        if (evalEnabled) refreshEvaluation();
      } else if (turn !== playerSide) {
        maybeRunAi();
      } else if (evalEnabled) {
        refreshEvaluation();
      }
    } else if (pvpMode === 'online' && pvpSession) {
      const moveHash = E.positionKey(board, turn);
      if (isPlayer) pvpSession.send({ type: 'move', ucci, ply: cursor, hash: moveHash });
      if (pvpSession.role === 'host') pvpSession.broadcastSpectators({ type: 'move', ucci, ply: cursor, hash: moveHash });
    }
  }

  // --- Board Drag-and-Drop (pointer dual mode, ghost lifted 30px above finger) ---
  let dragState = null;
  function clientToSvgPt(clientX, clientY) {
    const r = boardSvg.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: ((clientX - r.left) / r.width) * 460,
      y: ((clientY - r.top) / r.height) * 510
    };
  }
  function svgPtToSq(pt) {
    if (!pt) return -1;
    const fCol = Math.round((pt.x - PAD_X) / CELL_X);
    const fRow = Math.round((pt.y - PAD_Y) / CELL_Y);
    if (fCol < 0 || fCol > 8 || fRow < 0 || fRow > 9) return -1;
    const flipped = isBoardFlipped();
    const row = flipped ? (9 - fRow) : fRow;
    const col = flipped ? (8 - fCol) : fCol;
    return E.sqOf(row, col);
  }
  let suppressNextClick = false;
  boardSvg.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (mode === 'setup' || aiThinking || gameStatus.over || pvpOutcome) return;
    const turnOwned = mode === 'study'
      || pvpMode === 'local'
      || (pvpMode === 'ai' && (turn === playerSide || reviewingHistory))
      || (pvpMode === 'online' && pvpConnected && !pvpSpectator && turn === playerSide);
    if (!turnOwned) return;
    const pt = clientToSvgPt(ev.clientX, ev.clientY);
    const sq = svgPtToSq(pt);
    if (sq < 0 || !board[sq] || E.sideOf(board[sq]) !== turn) return;
    dragState = {
      pointerId: ev.pointerId,
      fromSq: sq,
      startX: ev.clientX,
      startY: ev.clientY,
      active: false,
      ghost: null,
      piece: board[sq]
    };
  });
  boardSvg.addEventListener('pointermove', ev => {
    if (!dragState || ev.pointerId !== dragState.pointerId) return;
    const dist = Math.hypot(ev.clientX - dragState.startX, ev.clientY - dragState.startY);
    if (!dragState.active && dist < 8) return;
    if (!dragState.active) {
      dragState.active = true;
      selectedSq = dragState.fromSq;
      renderBoard();
      const g = svgEl('g', { 'pointer-events': 'none', id: 'dragGhost' });
      const ink = E.isRed(dragState.piece) ? '#b52b27' : '#222528';
      g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: PIECE_R, fill: 'url(#pieceGrad)', stroke: '#3d5a4c', 'stroke-width': 2.6 }));
      g.appendChild(svgEl('circle', { cx: 0, cy: 0, r: PIECE_R - 3.6, fill: 'none', stroke: ink, 'stroke-width': 1, opacity: 0.6 }));
      const txt = svgEl('text', { x: 0, y: 7.5, 'text-anchor': 'middle', fill: ink, 'font-size': 22, 'font-weight': 700, 'font-family': '"KaiTi", "DFKai-SB", "BiauKai", serif' });
      txt.textContent = E.PIECE_CHARS[dragState.piece];
      g.appendChild(txt);
      boardSvg.appendChild(g);
      dragState.ghost = g;
      try { boardSvg.setPointerCapture(ev.pointerId); } catch {}
    }
    const liftPx = ev.pointerType === 'touch' ? 30 : 0;
    const pt = clientToSvgPt(ev.clientX, ev.clientY - liftPx);
    if (pt && dragState.ghost) {
      dragState.ghost.setAttribute('transform', `translate(${pt.x}, ${pt.y}) scale(1.15)`);
    }
  });
  const endDrag = ev => {
    if (!dragState || ev.pointerId !== dragState.pointerId) return;
    const ds = dragState;
    dragState = null;
    if (ds.ghost && ds.ghost.parentNode) ds.ghost.remove();
    if (!ds.active) return;
    suppressNextClick = true;
    setTimeout(() => { suppressNextClick = false; }, 120);
    const liftPx = ev.pointerType === 'touch' ? 30 : 0;
    const dropSq = svgPtToSq(clientToSvgPt(ev.clientX, ev.clientY - liftPx));
    if (dropSq >= 0 && dropSq !== ds.fromSq) {
      const legal = E.generateLegalMoves(board, turn);
      const chosen = legal.find(m => m.from === ds.fromSq && m.to === dropSq);
      if (chosen) {
        if (mode === 'study') playStudyVariationMove(chosen);
        else commitMove(chosen, true);
        return;
      }
    }
    renderBoard();
  };
  boardSvg.addEventListener('pointerup', endDrag);
  boardSvg.addEventListener('pointercancel', endDrag);

  // --- Board Tap Handler ---
  boardSvg.addEventListener('click', ev => {
    if (suppressNextClick) { suppressNextClick = false; return; }
    const evalTarget = ev.target.closest('[data-eval-to]');
    const effectiveOver = gameStatus.over || Boolean(pvpOutcome);
    const turnOwned = pvpMode === 'local'
      || (pvpMode === 'ai' && (turn === playerSide || reviewingHistory))
      || (pvpMode === 'online' && pvpConnected && !pvpSpectator && turn === playerSide);
    const canTapMove = !aiThinking && !effectiveOver &&
      ((mode === 'play' && turnOwned) || mode === 'study');
    if (evalTarget && canTapMove) {
      const fromSq = Number(evalTarget.dataset.evalFrom);
      const toSq = Number(evalTarget.dataset.evalTo);
      if (Number.isInteger(fromSq) && Number.isInteger(toSq)) {
        const legal = E.generateLegalMoves(board, turn);
        const chosen = legal.find(m => m.from === fromSq && m.to === toSq);
        if (chosen) {
          if (mode === 'study') playStudyVariationMove(chosen);
          else commitMove(chosen, true);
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

    if (mode === 'study') {
      if (gameStatus.over) return;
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
          playStudyVariationMove(chosen);
          return;
        }
      }
      if (clickedPiece && E.sideOf(clickedPiece) === turn) {
        selectedSq = sq;
        renderBoard();
        if (evalEnabled) refreshEvaluation();
      } else {
        selectedSq = -1;
        renderBoard();
        if (evalEnabled) refreshEvaluation();
      }
      return;
    }

    if (aiThinking || gameStatus.over || pvpOutcome) return;
    if (pvpMode === 'online' && (!pvpConnected || pvpSpectator || turn !== playerSide)) return;
    if (pvpMode === 'ai' && !reviewingHistory && turn !== playerSide) return;
    const activeTurnSide = (pvpMode === 'local' || reviewingHistory) ? turn : playerSide;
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

    if (clickedPiece && E.sideOf(clickedPiece) === activeTurnSide) {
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
    if (pvpMode === 'online') {
      if (!pvpConnected || pvpSpectator || !pvpSession || cursor === 0 || pvpRules.undo === 'none') return;
      sendPvpRequest('undo', { targetPly: cursor - 1 });
      statusText.textContent = T().pvpProposeSent;
      return;
    }
    if (pvpMode === 'local') {
      abortAllSearch();
      if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
      if (cursor === 0) return;
      cursor = Math.max(0, cursor - 1);
      selectedSq = -1;
      evalArrows = [];
      pvpOutcome = null;
      rebuildPosition();
      if (localOrient === 'flip') localFlipped = (turn === 'b');
      updateStatusAndButtons();
      renderBoard();
      if (evalEnabled && !gameStatus.over) refreshEvaluation();
      return;
    }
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
    if (mode !== 'play') return;
    if (pvpMode === 'online') {
      if (!pvpConnected || gameStatus.over || pvpOutcome) return;
      el('pvpDrawResignBar').hidden = !el('pvpDrawResignBar').hidden;
      return;
    }
    if (pvpMode === 'local') {
      if (cursor >= moves.length) return;
      abortAllSearch();
      if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
      cursor += 1;
      selectedSq = -1;
      evalArrows = [];
      rebuildPosition();
      if (localOrient === 'flip') localFlipped = (turn === 'b');
      updateStatusAndButtons();
      renderBoard();
      if (evalEnabled && !gameStatus.over) refreshEvaluation();
      return;
    }
    if (aiThinking || cursor >= moves.length) return;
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
    if (pvpMode === 'online') {
      if (pvpSpectator) {
        spectatorFlipped = !spectatorFlipped;
        renderBoard();
        return;
      }
      if (!pvpConnected || !pvpSession || gameStatus.over || pvpOutcome) return;
      sendPvpRequest('swap');
      statusText.textContent = T().pvpProposeSent;
      return;
    }
    if (pvpMode === 'local') {
      if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
      localFlipped = !localFlipped;
      renderBoard();
      return;
    }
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
    if (pvpMode === 'online' && !pvpSpectator) {
      if (!PVP || !PVP.canUseAssist(pvpRules, playerSide)) {
        openPvpDialog();
        el('pvpActiveStatus').textContent = T().pvpAssistLocked;
        return;
      }
      evalEnabled = !evalEnabled;
      if (pvpSession) pvpSession.send({ type: 'assist_state', active: evalEnabled });
      updateStatusAndButtons();
      if (evalEnabled) refreshEvaluation();
      else {
        if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
        evalArrows = [];
        renderBoard();
      }
      return;
    }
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
    level = Number(levelSelect.value) || CFG.defaultLevel;
    saveState();
    if (evalEnabled && mode === 'play' && pvpMode === 'ai') refreshEvaluation();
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

  if (el('resumeAiBtn')) {
    el('resumeAiBtn').onclick = () => {
      if (mode !== 'play' || pvpMode !== 'ai' || !reviewingHistory) return;
      abortAllSearch();
      if (cursor < moves.length) moves.length = cursor;
      reviewingHistory = false;
      selectedSq = -1;
      evalArrows = [];
      saveState();
      updateStatusAndButtons();
      renderBoard();
      if (!gameStatus.over && turn !== playerSide) maybeRunAi();
    };
  }

  if (el('newGameQuickBtn')) {
    el('newGameQuickBtn').onclick = () => {
      const parsedStart = E.parseFen(startFen) || E.parseFen(E.INITIAL_FEN);
      const isCustomStart = startFen !== E.INITIAL_FEN;
      newGameSide = playerSide;
      newGameFirst = isCustomStart ? parsedStart.turn : 'w';
      syncNewGameOptionButtons();
      const restartBtn = el('restartEndgameBtn');
      const stdBtn = el('newGameBtn');
      if (restartBtn) restartBtn.hidden = !isCustomStart;
      if (stdBtn) {
        stdBtn.className = isCustomStart ? '' : 'primary-btn';
        stdBtn.textContent = isCustomStart ? T().editEndgameAgain : T().newGame;
      }
      newGameDialog.showModal();
    };
  }

  if (el('restartEndgameBtn')) {
    el('restartEndgameBtn').onclick = () => {
      pvpOutcome = null;
      reviewingHistory = false;
      const parsed = E.parseFen(startFen) || E.parseFen(E.INITIAL_FEN);
      const resetFen = E.boardToFen(parsed.board, newGameFirst, parsed.halfmove, parsed.fullmove);
      startFreshGame(resetFen, newGameSide, [], Boolean(studyReturnPoint));
      if (newGameDialog && newGameDialog.open) newGameDialog.close();
    };
  }

  if (el('soloAiBtn')) {
    el('soloAiBtn').onclick = () => {
      gameDialog.close();
      if (pvpSession) { pvpSession.close(); pvpSession = null; }
      if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
      pvpMode = 'ai';
      pvpConnected = false;
      pvpSpectator = false;
      pvpSpectatorCount = 0;
      spectatorFlipped = false;
      pvpOutcome = null;
      pvpOppAssistActive = false;
      reviewingHistory = false;
      clearConsentBanner();
      startFreshGame(E.INITIAL_FEN, 'w', []);
    };
  }

  menuBtn.onclick = () => {
    if (pvpMode === 'online') {
      openPvpDialog();
      return;
    }
    gameDialog.showModal();
  };

  if (el('newGameBtn')) {
    el('newGameBtn').onclick = () => {
      if (startFen !== E.INITIAL_FEN) {
        const parsed = E.parseFen(startFen) || E.parseFen(E.INITIAL_FEN);
        if (newGameDialog && newGameDialog.open) newGameDialog.close();
        enterSetupMode(parsed.board, newGameFirst);
        return;
      }
      pvpOutcome = null;
      reviewingHistory = false;
      if (pvpMode === 'local') {
        if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
        localFlipped = (localOrient === 'flip' && newGameFirst === 'b');
      }
      startFreshGame(makeStandardFen(newGameFirst), newGameSide, []);
      if (newGameDialog && newGameDialog.open) newGameDialog.close();
    };
  }

  function disconnectPvpIfActive(forceAi = false) {
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
    if (pvpMode === 'online' || forceAi) {
      pvpMode = 'ai';
      pvpConnected = false;
      pvpSpectator = false;
      pvpSpectatorCount = 0;
      spectatorFlipped = false;
      pvpRoomCode = '';
    }
    pvpOutcome = null;
    pvpOppAssistActive = false;
    clearConsentBanner();
  }

  function startFreshGame(fen = E.INITIAL_FEN, newSide = playerSide, initialMoves = [], keepStudyReturn = false) {
    abortAllSearch();
    exitStudyGuessMode({ restoreEval: true });
    if (!keepStudyReturn) studyReturnPoint = null;
    reviewingHistory = false;
    pvpOutcome = null;
    pvpOppAssistActive = false;
    clearConsentBanner();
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
    if (!gameStatus.over && pvpMode === 'ai' && turn !== playerSide) maybeRunAi();
    else if (evalEnabled && !gameStatus.over) refreshEvaluation();
  }

  // --- Endgame Setup Mode ---
  el('endgameBtn').onclick = () => {
    gameDialog.close();
    enterSetupMode(board.slice(), turn);
  };

  function enterSetupMode(initialBoard, initialTurn) {
    abortAllSearch();
    exitStudyGuessMode({ restoreEval: true });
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
    selectedSq = -1;
    evalArrows = [];
    rebuildPosition();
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
    disconnectPvpIfActive(true);
    startFreshGame(fen, setupPlayerSide, []);
  };

  // --- Study Mode (Classic Games & Replay) ---
  function rebuildStudyPosition() {
    if (!studyData) return;
    const parsed = E.parseFen(studyData.startFen) || E.parseFen(E.INITIAL_FEN);
    board = parsed.board.slice();
    turn = parsed.turn;
    halfmove = parsed.halfmove;
    fullmove = parsed.fullmove;
    lastMove = null;
    historyKeys = [E.positionKey(board, turn)];
    historyChecks = [E.isInCheck(board, turn)];

    const limit = studyBranch ? studyBranch.basePly : studyCursor;
    for (let i = 0; i < limit && i < studyData.moves.length; i++) {
      const m = E.ucciToMove(board, turn, studyData.moves[i]);
      if (!m) break;
      const cap = E.applyMoveInPlace(board, m);
      lastMove = m;
      halfmove = cap ? 0 : halfmove + 1;
      if (turn === 'b') fullmove++;
      turn = E.opposite(turn);
      historyKeys.push(E.positionKey(board, turn));
      historyChecks.push(E.isInCheck(board, turn));
    }
    if (studyBranch) {
      for (const ucci of studyBranch.moves) {
        const m = E.ucciToMove(board, turn, ucci);
        if (!m) break;
        const cap = E.applyMoveInPlace(board, m);
        lastMove = m;
        halfmove = cap ? 0 : halfmove + 1;
        if (turn === 'b') fullmove++;
        turn = E.opposite(turn);
        historyKeys.push(E.positionKey(board, turn));
        historyChecks.push(E.isInCheck(board, turn));
      }
    }
    gameStatus = E.getGameStatus(board, turn, halfmove, historyKeys, historyChecks);
  }

  function computeStudyMoveLabels() {
    if (!studyData) return [];
    return describeMoveList(studyData.startFen, studyData.moves);
  }

  let studyMoveLabels = [];
  function enterStudyMode(data, initialPly = 0) {
    abortAllSearch();
    stopStudyAuto();
    exitStudyGuessMode({ restoreEval: true });
    mode = 'study';
    studyData = {
      id: data.id || '',
      cat: data.cat || '',
      title: data.title || T().studyCustomTitle,
      startFen: data.startFen || data.fen || E.INITIAL_FEN,
      moves: (data.moves || []).slice(),
      notes: data.notes || null,
      side: data.side || 'w'
    };
    studyMoveLabels = computeStudyMoveLabels();
    studyCursor = Math.max(0, Math.min(studyData.moves.length, Number(initialPly) || 0));
    studyFlipped = studyData.side === 'b';
    studyBranch = null;
    selectedSq = -1;
    evalArrows = [];
    el('studyStatus').textContent = '';
    rebuildStudyPosition();
    updateStatusAndButtons();
    renderBoard();
    if (evalEnabled && !gameStatus.over) refreshEvaluation();
  }

  function renderStudyPanel() {
    if (!studyData) return;
    const t = T();
    el('studyTitle').textContent = localizedText(studyData.title);

    const noteEl = el('studyNote');
    const noteObj = (!studyBranch && studyData.notes && studyCursor > 0)
      ? studyData.notes[studyCursor - 1]
      : null;
    const noteText = localizedText(noteObj);
    if (noteText) {
      noteEl.textContent = noteText;
      noteEl.hidden = false;
    } else {
      noteEl.textContent = '';
      noteEl.hidden = true;
    }

    const listEl = el('studyMoves');
    listEl.innerHTML = '';
    const startChip = document.createElement('button');
    startChip.type = 'button';
    startChip.className = 'move-chip' + (!studyBranch && studyCursor === 0 ? ' active' : '');
    startChip.textContent = t.studyStartChip;
    startChip.onclick = () => jumpStudy(0);
    listEl.appendChild(startChip);

    let activeEl = (!studyBranch && studyCursor === 0) ? startChip : null;
    const visibleMovesCount = studyGuessMode ? Math.min(studyCursor, studyMoveLabels.length) : studyMoveLabels.length;
    for (let i = 0; i < visibleMovesCount; i++) {
      const isAct = !studyBranch && studyCursor === i + 1;
      const chip = makeMoveChip(studyMoveLabels[i], isAct, false, () => jumpStudy(i + 1));
      listEl.appendChild(chip);
      if (isAct) activeEl = chip;
    }
    if (activeEl && activeEl.scrollIntoView) {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    el('studyFirstBtn').disabled = !studyBranch && studyCursor === 0;
    el('studyPrevBtn').disabled = !studyBranch && studyCursor === 0;
    el('studyNextBtn').disabled = Boolean(studyBranch) || studyCursor >= studyData.moves.length;
    el('studyPlayBtn').setAttribute('aria-pressed', studyAutoTimer ? 'true' : 'false');
    el('studyPlayBtn').querySelector('.btn-icon').textContent = studyAutoTimer ? '⏸' : '▶';
    el('studyPlayBtn').querySelector('.btn-label').textContent = studyAutoTimer ? t.studyPause : t.studyPlay;
    el('studyEvalBtn').disabled = studyGuessMode;
    el('studyEvalBtn').setAttribute('aria-pressed', (!studyGuessMode && evalEnabled) ? 'true' : 'false');
    if (el('studyGuessBtn')) el('studyGuessBtn').setAttribute('aria-pressed', studyGuessMode ? 'true' : 'false');
    if (el('studyGuessHintBtn')) {
      const canHint = studyGuessMode && !studyBranch && studyCursor < studyData.moves.length;
      el('studyGuessHintBtn').hidden = !canHint;
      el('studyGuessHintBtn').disabled = !canHint || studyGuessHintStage >= 2;
    }

    const retBtn = el('studyReturnBtn');
    if (studyBranch) {
      retBtn.hidden = false;
      retBtn.textContent = t.studyReturnMain.replace('{n}', String(studyBranch.basePly));
    } else {
      retBtn.hidden = true;
    }
  }

  function jumpStudy(targetPly, playAudio = false) {
    if (mode !== 'study' || !studyData) return;
    stopStudyAuto();
    abortAllSearch();
    studyBranch = null;
    resetGuessHintForPly();
    studyCursor = Math.max(0, Math.min(studyData.moves.length, targetPly));
    selectedSq = -1;
    evalArrows = [];
    rebuildStudyPosition();
    if (playAudio && lastMove) {
      if (gameStatus.inCheck) playSound('check');
      else if (lastMove.captured) playSound('capture');
      else playSound('move');
    }
    if (!playAudio && studyGuessMode) {
      el('studyStatus').textContent = studyCursor < studyData.moves.length
        ? formatGuessStatus(T().studyGuessPrompt)
        : '';
    }
    updateStatusAndButtons();
    renderBoard();
    if (evalEnabled && !gameStatus.over) refreshEvaluation();
  }

  function stepStudy(delta) {
    if (mode !== 'study' || !studyData) return;
    if (studyBranch) {
      if (delta < 0) {
        studyBranch.moves.pop();
        if (studyBranch.moves.length === 0) studyBranch = null;
        abortAllSearch();
        resetGuessHintForPly();
        selectedSq = -1;
        evalArrows = [];
        rebuildStudyPosition();
        updateStatusAndButtons();
        renderBoard();
        if (evalEnabled && !gameStatus.over) refreshEvaluation();
      }
      return;
    }
    const next = studyCursor + delta;
    if (next < 0 || next > studyData.moves.length) return;
    jumpStudy(next, delta > 0);
  }

  function playStudyVariationMove(move) {
    if (mode !== 'study' || !studyData) return;
    stopStudyAuto();
    abortAllSearch();
    const ucci = E.moveToUcci(move);
    if (studyGuessMode && !studyBranch && studyCursor < studyData.moves.length) {
      const t = T();
      if (studyData.moves[studyCursor] === ucci) {
        const usedHint = studyGuessHintUsedThisPly;
        if (!usedHint) {
          studyGuessTries += 1;
          studyGuessHits += 1;
        }
        const moveText = E.moveToChinese(board, move);
        const nextPly = studyCursor + 1;
        resetGuessHintForPly();
        jumpStudy(nextPly, true);
        if (nextPly >= studyData.moves.length) {
          const pct = studyGuessTries > 0 ? Math.round((studyGuessHits / studyGuessTries) * 100) : 0;
          const tpl = studyGuessHints > 0 ? t.studyGuessDoneHints : t.studyGuessDone;
          el('studyStatus').textContent = formatGuessStatus(tpl).replace('{pct}', String(pct));
        } else {
          const tpl = usedHint ? t.studyGuessHitHinted : t.studyGuessHit;
          el('studyStatus').textContent = formatGuessStatus(tpl, moveText);
          // Auto-play the opponent's mainline reply so the player can immediately guess their next move!
          const expectedStudy = studyData;
          studyReplyTimer = setTimeout(() => {
            studyReplyTimer = null;
            if (mode === 'study' && studyGuessMode && studyData === expectedStudy && !studyBranch && studyCursor === nextPly) {
              jumpStudy(nextPly + 1, true);
            }
          }, 450);
        }
      } else {
        const snapFen = E.boardToFen(board, turn, halfmove, fullmove);
        const moveText = E.moveToChinese(board, move);
        const bookUcci = studyData.moves[studyCursor];
        const bookMove = E.ucciToMove(board, turn, bookUcci);
        const mainText = bookMove ? E.moveToChinese(board, bookMove) : bookUcci;
        const guessSide = turn;
        const expectedStudy = studyData;
        const expectedCursor = studyCursor;
        const checkBoard = board.slice();
        const usedHint = studyGuessHintUsedThisPly;
        // Quick sequential ±3% win-rate equivalence check before declaring miss
        (async () => {
          let isEquivalent = false;
          try {
            if (bookMove) {
              const b1 = checkBoard.slice();
              E.applyMoveInPlace(b1, move);
              const b2 = checkBoard.slice();
              E.applyMoveInPlace(b2, bookMove);
              const rUser = await AI.evaluateMovesAsync(b1, E.opposite(guessSide), -1, { profile: 'fast', timeMs: 140, limit: 1, selfLevel: 6, opponentLevel: 6 });
              const rBook = await AI.evaluateMovesAsync(b2, E.opposite(guessSide), -1, { profile: 'fast', timeMs: 140, limit: 1, selfLevel: 6, opponentLevel: 6 });
              const userPct = 100 - (rUser && rUser[0] ? rUser[0].winPct : 50);
              const bookPct = 100 - (rBook && rBook[0] ? rBook[0].winPct : 50);
              if (userPct >= bookPct - 3) isEquivalent = true;
            }
          } catch {}
          if (mode !== 'study' || !studyGuessMode || studyData !== expectedStudy || studyCursor !== expectedCursor) return;
          if (isEquivalent) {
            if (!usedHint) {
              studyGuessTries += 1;
              studyGuessHits += 1;
            }
            const nextPly = studyCursor + 1;
            resetGuessHintForPly();
            jumpStudy(nextPly, true);
            const pct = studyGuessTries > 0 ? Math.round((studyGuessHits / studyGuessTries) * 100) : 0;
            el('studyStatus').textContent = nextPly >= studyData.moves.length
              ? formatGuessStatus(studyGuessHints > 0 ? t.studyGuessDoneHints : t.studyGuessDone).replace('{pct}', String(pct))
              : formatGuessStatus(t.studyGuessGood, moveText).replace('{main}', mainText).replace('{pct}', String(pct));
            if (nextPly < studyData.moves.length) {
              studyReplyTimer = setTimeout(() => {
                studyReplyTimer = null;
                if (mode === 'study' && studyGuessMode && studyData === expectedStudy && !studyBranch && studyCursor === nextPly) {
                  jumpStudy(nextPly + 1, true);
                }
              }, 520);
            }
          } else {
            studyGuessTries += 1;
            selectedSq = -1;
            playSound('move');
            saveMistakeEntry({
              id: `g-${studyData.id || 'c'}-${expectedCursor}`,
              cat: 'mistakes',
              title: { en: `${localizedText(studyData.title)} · #${expectedCursor + 1}`, 'zh-TW': `${localizedText(studyData.title)} · 第 ${expectedCursor + 1} 步` },
              sub: { en: 'Guess miss', 'zh-TW': '猜招答錯' },
              fen: snapFen,
              side: guessSide,
              moves: [bookUcci]
            });
            el('studyStatus').textContent = formatGuessStatus(t.studyGuessMiss);
            renderBoard();
          }
        })();
      }
      return;
    }
    if (!studyBranch && studyCursor < studyData.moves.length && studyData.moves[studyCursor] === ucci) {
      const nextPly = studyCursor + 1;
      jumpStudy(nextPly, true);
      // In tactical mate puzzles, automatically play the opponent's mainline response after a brief calm pause
      if (studyData.cat === 'tactics' && !gameStatus.over && nextPly < studyData.moves.length) {
        const expectedStudy = studyData;
        studyReplyTimer = setTimeout(() => {
          studyReplyTimer = null;
          if (mode === 'study' && studyData === expectedStudy && !studyBranch && studyCursor === nextPly) {
            jumpStudy(nextPly + 1, true);
          }
        }, 420);
      }
      return;
    }
    if (!studyBranch) {
      studyBranch = { basePly: studyCursor, moves: [] };
    }
    studyBranch.moves.push(ucci);
    selectedSq = -1;
    evalArrows = [];
    const wasCapture = Boolean(move.captured);
    rebuildStudyPosition();
    if (gameStatus.inCheck) playSound('check');
    else if (wasCapture) playSound('capture');
    else playSound('move');
    updateStatusAndButtons();
    renderBoard();
    if (evalEnabled && !gameStatus.over) refreshEvaluation();
  }

  function buildStudyShareUrl(customStartFen = null, customMoves = null, customPly = null, customId = null, isChallenge = false) {
    const id = customId !== null ? customId : (studyData && !studyBranch ? studyData.id : '');
    const ply = customPly !== null ? customPly : (studyBranch ? studyBranch.basePly + studyBranch.moves.length : studyCursor);
    const chSuffix = isChallenge ? '&challenge=1' : '';
    if (id && !customMoves) {
      return `${PUBLIC_URL}#study=${encodeURIComponent(id)}&ply=${ply}${chSuffix}`;
    }
    const sFen = customStartFen || (studyData ? studyData.startFen : startFen);
    const mList = customMoves || (studyBranch
      ? studyData.moves.slice(0, studyBranch.basePly).concat(studyBranch.moves)
      : (studyData ? studyData.moves : moves.slice(0, cursor)));
    const parts = ['study=1'];
    if (sFen && sFen !== E.INITIAL_FEN) parts.push(`fen=${compactFenForUrl(sFen)}`);
    if (mList.length > 0) parts.push(`moves=${mList.join(',')}`);
    if (ply > 0) parts.push(`ply=${ply}`);
    if (isChallenge) parts.push('challenge=1');
    return `${PUBLIC_URL}#${parts.join('&')}`;
  }

  if (el('studyGuessBtn')) {
    el('studyGuessBtn').onclick = () => {
      if (mode !== 'study' || !studyData) return;
      stopStudyAuto();
      if (!studyGuessMode) {
        studyGuessMode = true;
        studyBranch = null;
        studyGuessHits = 0;
        studyGuessTries = 0;
        studyGuessHints = 0;
        resetGuessHintForPly();
        if (evalEnabled) {
          studyEvalPausedByGuess = true;
          evalEnabled = false;
        }
        if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
        evalArrows = [];
        evalDepth = 0;
        evalRunning = false;
        el('studyStatus').textContent = formatGuessStatus(T().studyGuessPrompt);
        updateStatusAndButtons();
        renderBoard();
      } else {
        exitStudyGuessMode({ restoreEval: true });
        el('studyStatus').textContent = '';
        updateStatusAndButtons();
        renderBoard();
        if (evalEnabled && !gameStatus.over) refreshEvaluation();
      }
    };
  }

  if (el('studyGuessHintBtn')) {
    el('studyGuessHintBtn').onclick = () => {
      if (mode !== 'study' || !studyGuessMode || studyBranch || !studyData || studyCursor >= studyData.moves.length) return;
      if (studyGuessHintStage >= 2) return;
      studyGuessHintStage += 1;
      if (!studyGuessHintUsedThisPly) {
        studyGuessHintUsedThisPly = true;
        studyGuessHints += 1;
      }
      const t = T();
      el('studyStatus').textContent = formatGuessStatus(studyGuessHintStage === 1 ? t.studyGuessHint1 : t.studyGuessHint2);
      renderStudyPanel();
      renderBoard();
    };
  }

  el('studyFirstBtn').onclick = () => jumpStudy(0);
  el('studyPrevBtn').onclick = () => stepStudy(-1);
  el('studyNextBtn').onclick = () => stepStudy(1);
  el('studyPlayBtn').onclick = () => {
    if (mode !== 'study' || !studyData) return;
    if (studyAutoTimer) {
      stopStudyAuto();
      updateStatusAndButtons();
      return;
    }
    if (studyBranch) studyBranch = null;
    if (studyCursor >= studyData.moves.length) studyCursor = 0;
    rebuildStudyPosition();
    updateStatusAndButtons();
    renderBoard();
    studyAutoTimer = setInterval(() => {
      if (mode !== 'study' || !studyData || studyCursor >= studyData.moves.length) {
        stopStudyAuto();
        updateStatusAndButtons();
        return;
      }
      studyCursor++;
      selectedSq = -1;
      evalArrows = [];
      rebuildStudyPosition();
      if (lastMove) {
        if (gameStatus.inCheck) playSound('check');
        else if (lastMove.captured) playSound('capture');
        else playSound('move');
      }
      updateStatusAndButtons();
      renderBoard();
      if (studyCursor >= studyData.moves.length) {
        stopStudyAuto();
        updateStatusAndButtons();
        if (evalEnabled && !gameStatus.over) refreshEvaluation();
      }
    }, 1450);
    updateStatusAndButtons();
  };

  el('studyEvalBtn').onclick = () => {
    if (mode !== 'study' || studyGuessMode) return;
    evalEnabled = !evalEnabled;
    updateStatusAndButtons();
    if (evalEnabled) refreshEvaluation();
    else {
      if (evalAbort) { evalAbort.aborted = true; evalAbort = null; }
      evalArrows = [];
      renderBoard();
    }
  };

  el('studyReturnBtn').onclick = () => {
    if (!studyBranch) return;
    jumpStudy(studyBranch.basePly);
  };

  el('studyTakeoverBtn').onclick = () => {
    if (mode !== 'study' || !studyData) return;
    stopStudyAuto();
    exitStudyGuessMode({ restoreEval: true });
    studyReturnPoint = {
      data: studyData,
      ply: studyBranch ? studyBranch.basePly : studyCursor,
      flipped: studyFlipped
    };
    const fen = E.boardToFen(board, turn, halfmove, fullmove);
    disconnectPvpIfActive(true);
    level = MAX_LEVEL;
    levelSelect.value = String(level);
    startFreshGame(fen, turn, [], true);
  };

  el('backToStudyBtn').onclick = () => {
    if (!studyReturnPoint) return;
    const saved = studyReturnPoint;
    studyReturnPoint = null;
    enterStudyMode(saved.data, saved.ply);
    studyFlipped = saved.flipped;
    renderBoard();
  };

  el('studyFlipBtn').onclick = () => {
    if (mode !== 'study') return;
    studyFlipped = !studyFlipped;
    renderBoard();
  };

  el('studyShareBtn').onclick = () => {
    copyText(buildStudyShareUrl(), el('studyStatus'), T().copiedStudyUrl);
  };

  el('studyListBtn').onclick = () => {
    stopStudyAuto();
    openStudyLibrary();
  };

  el('studyExitBtn').onclick = () => {
    stopStudyAuto();
    abortAllSearch();
    exitStudyGuessMode({ restoreEval: true });
    mode = 'play';
    selectedSq = -1;
    evalArrows = [];
    rebuildPosition();
    updateStatusAndButtons();
    renderBoard();
    if (evalEnabled && turn === playerSide && !gameStatus.over) refreshEvaluation();
  };

  // --- Study Library Dialog ---
  function renderStudyLibrary() {
    const t = T();
    const cats = [
      ['all', t.cat_all],
      ['ancient', t.cat_ancient],
      ['opening', t.cat_opening],
      ['tactics', t.cat_tactics],
      ['trap', t.cat_trap],
      ['endgame', t.cat_endgame],
      ['mistakes', t.cat_mistakes]
    ];
    const mistakeList = loadMistakes();
    const catsEl = el('studyCats');
    catsEl.innerHTML = '';
    for (const [key, label] of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn';
      btn.setAttribute('aria-pressed', studyCat === key ? 'true' : 'false');
      const count = key === 'all' ? C.GAMES.length
        : (key === 'mistakes' ? mistakeList.length : C.GAMES.filter(g => g.cat === key).length);
      btn.textContent = `${label} (${count})`;
      btn.onclick = () => { studyCat = key; renderStudyLibrary(); };
      catsEl.appendChild(btn);
    }

    const q = studyQuery.trim().toLowerCase();
    const sourceList = studyCat === 'mistakes' ? mistakeList : C.GAMES;
    const filtered = sourceList.filter(g => {
      if (studyCat !== 'all' && studyCat !== 'mistakes' && g.cat !== studyCat) return false;
      if (!q) return true;
      const hay = `${g.title['zh-TW'] || ''} ${g.title['zh-CN'] || ''} ${g.title.en || ''} ${g.sub['zh-TW'] || ''} ${g.sub.en || ''}`.toLowerCase();
      return hay.includes(q);
    });

    const listEl = el('studyList');
    listEl.innerHTML = '';
    if (studyCat === 'mistakes' && filtered.length === 0) {
      const emptyP = document.createElement('p');
      emptyP.className = 'muted';
      emptyP.textContent = t.mistakesEmpty;
      listEl.appendChild(emptyP);
    }
    for (const g of filtered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'study-item';
      const titleStrong = document.createElement('strong');
      titleStrong.textContent = localizedText(g.title);
      const subSpan = document.createElement('span');
      subSpan.textContent = `${localizedText(g.sub)} · ${g.moves.length} ${t.studyPliesUnit}`;
      btn.append(titleStrong, subSpan);
      btn.onclick = () => {
        studyDialog.close();
        enterStudyMode(g, 0);
      };
      listEl.appendChild(btn);
    }
  }

  function openStudyLibrary() {
    el('studySearch').placeholder = T().studySearchPlaceholder;
    el('studySearch').value = studyQuery;
    renderStudyLibrary();
    studyDialog.showModal();
  }

  el('studyLibraryBtn').onclick = () => {
    gameDialog.close();
    openStudyLibrary();
  };

  el('studySearch').oninput = () => {
    studyQuery = el('studySearch').value;
    renderStudyLibrary();
  };

  // Keyboard navigation in Study Mode
  document.addEventListener('keydown', ev => {
    if (mode !== 'study' || !studyData) return;
    if (document.querySelector('dialog[open]')) return;
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); stepStudy(-1); }
    else if (ev.key === 'ArrowRight') { ev.preventDefault(); stepStudy(1); }
    else if (ev.key === 'Home') { ev.preventDefault(); jumpStudy(0); }
    else if (ev.key === 'End') { ev.preventDefault(); jumpStudy(studyData.moves.length); }
    else if (ev.key === ' ') { ev.preventDefault(); el('studyPlayBtn').click(); }
  });

  // --- Notation (PGN / FEN) Dialog ---
  function getExportSnapshot() {
    if (mode === 'setup') {
      const fen = E.boardToFen(setupBoard, setupTurn, 0, 1);
      return {
        startFen: fen,
        board: setupBoard.slice(),
        turn: setupTurn,
        halfmove: 0,
        fullmove: 1,
        fen,
        moves: [],
        shareSide: setupPlayerSide
      };
    }
    if (mode === 'study' && studyData) {
      const sFen = studyData.startFen || E.INITIAL_FEN;
      const parsed = E.parseFen(sFen) || E.parseFen(E.INITIAL_FEN);
      const b = parsed.board.slice();
      let tr = parsed.turn;
      let hm = parsed.halfmove;
      let fm = parsed.fullmove;
      const activeMoves = [];
      const ucciList = studyBranch
        ? studyData.moves.slice(0, studyBranch.basePly).concat(studyBranch.moves)
        : studyData.moves.slice(0, studyCursor);
      for (const u of ucciList) {
        const m = E.ucciToMove(b, tr, u);
        if (!m) break;
        activeMoves.push(m);
        const cap = E.applyMoveInPlace(b, m);
        hm = cap ? 0 : hm + 1;
        if (tr === 'b') fm++;
        tr = E.opposite(tr);
      }
      return {
        startFen: sFen,
        board: b,
        turn: tr,
        halfmove: hm,
        fullmove: fm,
        fen: E.boardToFen(b, tr, hm, fm),
        moves: activeMoves,
        shareSide: studyFlipped ? 'b' : 'w'
      };
    }
    const useBeforeAi = pvpMode === 'ai' && exportMoment === 'beforeAi' && cursor > 0 && turn === playerSide;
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
      startFen,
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

  let notationDialogMode = 'notation'; // 'share' | 'notation'
  function syncExportMomentUI() {
    const canBeforeAi = mode === 'play' && pvpMode === 'ai' && cursor > 0 && turn === playerSide;
    const row = el('exportMomentRow');
    row.hidden = !canBeforeAi;
    if (!canBeforeAi) exportMoment = 'current';
    el('momentCurrentBtn').setAttribute('aria-pressed', exportMoment === 'current' ? 'true' : 'false');
    el('momentBeforeAiBtn').setAttribute('aria-pressed', exportMoment === 'beforeAi' ? 'true' : 'false');
    const roomBox = el('exportRoomBox');
    if (roomBox) {
      const showRoom = notationDialogMode === 'share' && mode === 'play' && pvpMode === 'online' && Boolean(pvpRoomCode);
      roomBox.hidden = !showRoom;
      if (showRoom && el('exportRoomLinkBtn')) {
        el('exportRoomLinkBtn').textContent = (pvpConnected || pvpSpectator) ? T().pvpCopySpectate : T().pvpCopyInvite;
      }
    }
    const hasMoves = (mode === 'study' && studyData && studyData.moves.length > 0) || (mode === 'play' && cursor > 0);
    if (el('shareChallengeRow')) el('shareChallengeRow').hidden = !hasMoves;
    if (!hasMoves && el('shareChallengeCheck')) el('shareChallengeCheck').checked = false;
    const qrPanel = el('inlineQrPanel');
    if (qrPanel && !qrPanel.hidden) {
      const snap = getExportSnapshot();
      el('qrBox').innerHTML = renderEndgameQrSvg(buildShareUrl(true, snap.fen, snap.shareSide));
    }
  }

  el('momentCurrentBtn').onclick = () => { exportMoment = 'current'; syncExportMomentUI(); };
  el('momentBeforeAiBtn').onclick = () => { exportMoment = 'beforeAi'; syncExportMomentUI(); };

  function openNotationDialog(viewMode = 'notation') {
    if (mode === 'setup') {
      const check = E.validateSetup(setupBoard, setupTurn);
      if (!check.ok) {
        const hint = el('setupHint');
        const errMsg = T()['err_' + (check.code || check.error)] || T().err_invalidFen;
        if (hint) {
          hint.className = 'setup-hint error';
          hint.textContent = errMsg;
        }
        showToast(errMsg);
        return;
      }
    }
    if (gameDialog && gameDialog.open) gameDialog.close();
    if (pvpDialog && pvpDialog.open) pvpDialog.close();
    notationDialogMode = viewMode === 'share' ? 'share' : 'notation';
    exportMoment = 'current';
    const isShare = notationDialogMode === 'share';
    const hideImport = isShare || pvpMode === 'online';
    if (el('exportShareGroup')) el('exportShareGroup').hidden = !isShare;
    if (el('exportNotationGroup')) el('exportNotationGroup').hidden = isShare;
    if (el('importSection')) el('importSection').hidden = hideImport;
    if (el('exportSectionHeading')) el('exportSectionHeading').hidden = hideImport;
    if (el('notationDialogTitle')) {
      el('notationDialogTitle').textContent = isShare
        ? T().quickShare
        : (pvpMode === 'online' ? T().exportTitle : T().notationTitle);
    }
    el('exportStatus').textContent = '';
    el('photoPromptStatus').textContent = '';
    el('importStatus').textContent = '';
    el('importStatus').className = 'inline-status';
    if (el('inlineQrPanel')) el('inlineQrPanel').hidden = true;
    if (el('showQrBtn')) el('showQrBtn').setAttribute('aria-expanded', 'false');
    syncExportMomentUI();
    notationDialog.showModal();
  }

  el('notationBtn').onclick = () => openNotationDialog('notation');
  function showInlineQr(urlText, toggleIfOpen = false) {
    const panel = el('inlineQrPanel');
    const btn = el('showQrBtn');
    if (!panel) return;
    if (toggleIfOpen && !panel.hidden) {
      panel.hidden = true;
      if (btn) btn.setAttribute('aria-expanded', 'false');
      return;
    }
    el('qrBox').innerHTML = renderEndgameQrSvg(urlText);
    panel.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    if (panel.scrollIntoView) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (el('exportRoomLinkBtn')) {
    el('exportRoomLinkBtn').onclick = () => {
      if (!pvpRoomCode) return;
      copyText(buildRoomInviteUrl(pvpRoomCode), el('exportStatus'), T().pvpInviteCopied.replace('{code}', pvpRoomCode));
    };
  }
  if (el('exportRoomQrBtn')) {
    el('exportRoomQrBtn').onclick = () => {
      if (!pvpRoomCode) return;
      showInlineQr(buildRoomInviteUrl(pvpRoomCode), false);
    };
  }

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
    const snap = getExportSnapshot();
    showInlineQr(buildShareUrl(true, snap.fen, snap.shareSide), true);
  };

  function currentPgnText() {
    const snap = getExportSnapshot();
    let result = '*';
    if (mode === 'play' && exportMoment === 'current') {
      if (pvpOutcome) {
        result = pvpOutcome.winner === 'w' ? '1-0' : (pvpOutcome.winner === 'b' ? '0-1' : '1/2-1/2');
      } else if (gameStatus.over) {
        result = gameStatus.winner === 'w' ? '1-0' : (gameStatus.winner === 'b' ? '0-1' : '1/2-1/2');
      }
    }
    const redName = mode === 'study' ? 'Red'
      : (pvpMode === 'ai' ? (playerSide === 'w' ? 'Player' : `AI Lv.${level}`) : 'Red');
    const blackName = mode === 'study' ? 'Black'
      : (pvpMode === 'ai' ? (playerSide === 'b' ? 'Player' : `AI Lv.${level}`) : 'Black');
    return E.exportPgn(snap.startFen, snap.moves, {
      red: redName,
      black: blackName,
      result
    });
  }

  function currentFenText() {
    return getExportSnapshot().fen;
  }

  function showVisibleCopyFallback(str) {
    const row = el('copyFallbackRow');
    const inp = el('copyFallbackInput');
    const lbl = el('copyFallbackLabel');
    if (!row || !inp) return;
    if (lbl) lbl.textContent = T().copyFallbackShown;
    inp.value = str;
    row.hidden = false;
    inp.focus();
    inp.select();
  }

  if (el('copyFallbackClose')) {
    el('copyFallbackClose').onclick = () => { el('copyFallbackRow').hidden = true; };
  }

  let toastTimer = null;
  let toastFadeTimer = null;
  let lastActionEl = null;
  document.addEventListener('click', ev => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('button, a, label') : null;
    if (btn) lastActionEl = btn;
  }, true);

  function showToast(msg, anchorEl = null) {
    if (!msg) return;
    const toast = el('appToast');
    if (!toast) return;
    toast.textContent = `✓ ${msg}`;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (toastFadeTimer) { clearTimeout(toastFadeTimer); toastFadeTimer = null; }
    toast.classList.remove('is-fading');
    if (typeof toast.showPopover === 'function') {
      try {
        if (toast.matches(':popover-open')) toast.hidePopover();
        toast.showPopover();
      } catch {
        toast.classList.add('is-open');
      }
    } else {
      const openDialogs = document.querySelectorAll('dialog[open]');
      const host = openDialogs.length ? openDialogs[openDialogs.length - 1] : document.body;
      if (toast.parentNode !== host) host.appendChild(toast);
      toast.classList.add('is-open');
    }
    // Position right next to the clicked button (above it, or below if near top edge)
    const target = anchorEl || lastActionEl || document.activeElement;
    const rect = target && target.getBoundingClientRect ? target.getBoundingClientRect() : null;
    if (rect && (rect.width > 0 || rect.height > 0)) {
      toast.classList.add('anchored');
      const tw = toast.offsetWidth || 180;
      const th = toast.offsetHeight || 36;
      const vw = window.innerWidth || 360;
      const vh = window.innerHeight || 640;
      let left = rect.left + rect.width / 2 - tw / 2;
      left = Math.max(10, Math.min(vw - tw - 10, left));
      let top = rect.top - th - 8;
      if (top < 10) top = Math.min(vh - th - 10, rect.bottom + 8);
      toast.style.left = `${Math.round(left)}px`;
      toast.style.top = `${Math.round(top)}px`;
      toast.style.bottom = 'auto';
    } else {
      toast.classList.remove('anchored');
      toast.style.left = '';
      toast.style.top = '';
      toast.style.bottom = '';
    }
    toastFadeTimer = setTimeout(() => {
      toast.classList.add('is-fading');
      toastFadeTimer = null;
    }, 1580);
    toastTimer = setTimeout(() => {
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
      toast.classList.remove('is-open', 'is-fading');
      toastTimer = null;
    }, 1800);
  }

  function tryCopySync(str) {
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      // Append inside an open modal <dialog> if present (body is inert during showModal)
      const openDialogs = document.querySelectorAll('dialog[open]');
      const host = openDialogs.length ? openDialogs[openDialogs.length - 1] : document.body;
      host.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  async function copyText(str, statusEl, okMsg) {
    if (statusEl) statusEl.className = 'inline-status';
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(str);
        copied = true;
      }
    } catch {}
    if (!copied) copied = tryCopySync(str);
    if (copied) {
      if (statusEl) statusEl.textContent = okMsg;
      if (el('copyFallbackRow')) el('copyFallbackRow').hidden = true;
      showToast(okMsg);
    } else if (notationDialog && notationDialog.open && el('importInput')) {
      el('importInput').value = str;
      el('importInput').focus();
      el('importInput').select();
      if (statusEl) statusEl.textContent = T().copyFallback;
    } else {
      showVisibleCopyFallback(str);
      if (statusEl) statusEl.textContent = T().copyFallbackShown;
    }
  }

  // Top-bar universal Share button (opens pure Share view: endgame image/QR/link, study link, room link)
  if (el('quickShareBtn')) {
    el('quickShareBtn').onclick = () => openNotationDialog('share');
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
        try {
          board = customBoard;
          lastMove = null;
          evalEnabled = false;
          selectedSq = -1;
          renderBoard();
          clone = boardSvg.cloneNode(true);
        } finally {
          board = savedBoard;
          lastMove = savedLast;
          evalEnabled = savedEval;
          selectedSq = savedSel;
          renderBoard();
        }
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
        ctx.fillStyle = '#5f584d';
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
    const hasNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
    // Copy synchronously BEFORE any async PNG render so the browser user-gesture does not expire
    let preCopied = false;
    if (!hasNativeShare) {
      preCopied = tryCopySync(shareText);
    }
    const pngFile = await renderBoardPngFile(title, customBoard);

    if (hasNativeShare) {
      // 1. Try sharing board PNG + text + official URL together
      if (pngFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [pngFile] })) {
        try {
          await navigator.share({ title, text: shareText, files: [pngFile] });
          if (statusEl) {
            statusEl.className = 'inline-status';
            statusEl.textContent = t.sharedEndgame;
          }
          showToast(t.sharedEndgame);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      // 2. Fallback to text + URL native share
      try {
        await navigator.share({ title, text: title, url: shareUrl });
        if (statusEl) {
          statusEl.className = 'inline-status';
          statusEl.textContent = t.sharedEndgame;
        }
        showToast(t.sharedEndgame);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    // Desktop fallback: download board PNG snapshot + ensure text & official URL are copied
    if (pngFile) triggerFileDownload(pngFile);
    if (preCopied) {
      const doneMsg = pngFile ? t.sharedEndgameFallback : t.copiedUrl;
      if (statusEl) {
        statusEl.className = 'inline-status';
        statusEl.textContent = doneMsg;
      }
      if (el('copyFallbackRow')) el('copyFallbackRow').hidden = true;
      showToast(doneMsg);
    } else {
      await copyText(shareText, statusEl, pngFile ? t.sharedEndgameFallback : t.copiedUrl);
    }
  }

  el('shareEndgameBtn').onclick = () => {
    const snap = getExportSnapshot();
    const customB = (mode === 'setup' || exportMoment === 'beforeAi') ? snap.board : null;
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
    showToast(T().downloadedPgn);
  };

  el('copyPgnBtn').onclick = () => copyText(currentPgnText(), el('exportStatus'), T().copiedPgn);
  el('copyFenBtn').onclick = () => copyText(currentFenText(), el('exportStatus'), T().copiedFen);
  el('copyShareUrlBtn').onclick = () => {
    const snap = getExportSnapshot();
    copyText(buildShareUrl(true, snap.fen, snap.shareSide), el('exportStatus'), T().copiedUrl);
  };

  el('copyStudyUrlBtn').onclick = () => {
    const snap = getExportSnapshot();
    const ucciMoves = snap.moves.map(m => E.moveToUcci(m));
    const classicId = (mode === 'study' && studyData && !studyBranch) ? (studyData.id || '') : '';
    const ply = mode === 'study' ? (studyBranch ? ucciMoves.length : studyCursor) : ucciMoves.length;
    const includeChallenge = Boolean(el('shareChallengeCheck') && el('shareChallengeCheck').checked);
    copyText(buildStudyShareUrl(snap.startFen, ucciMoves, ply, classicId, includeChallenge), el('exportStatus'), T().copiedStudyUrl);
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

  el('importToStudyBtn').onclick = () => {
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
    notationDialog.close();
    enterStudyMode({
      title: T().studyCustomTitle,
      startFen: res.startFen,
      moves: ucciMoves
    }, 0);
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
    disconnectPvpIfActive(true);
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
    const searchParams = new URLSearchParams(location.search);
    const rawHash = location.hash.replace(/^#/, '');
    const params = new URLSearchParams(rawHash);

    const hRoom = searchParams.get('room') || params.get('room');
    if (hRoom && PVP) {
      const cleanCode = PVP.sanitizeRoomCode(hRoom);
      if (cleanCode.length >= 4) {
        if (location.protocol !== 'file:') {
          const cleanSearch = location.search.replace(/([?&])room=[^&]*&?/, '$1').replace(/[?&]$/, '');
          history.replaceState(null, '', location.pathname + cleanSearch);
        }
        openPvpDialog('join', cleanCode);
        startOnlineGuest(cleanCode);
        return;
      }
    }

    if (!rawHash) return;
    const hLevel = Number(params.get('level'));
    const hSide = params.get('side');
    const hMode = params.get('mode');
    const hFen = params.get('fen');
    const hStudy = params.get('study');
    const hChallenge = params.get('challenge') === '1';
    const hMoves = params.get('moves');
    const hPly = Number(params.get('ply')) || 0;

    if (hStudy) {
      const classic = C.byId(hStudy);
      let studyPayload = null;
      if (classic) {
        studyPayload = classic;
      } else {
        let sFen = E.INITIAL_FEN;
        if (hFen) {
          const parsed = E.parseFen(hFen.replaceAll('_', ' '));
          if (parsed && E.validateSetup(parsed.board, parsed.turn).ok) {
            sFen = E.boardToFen(parsed.board, parsed.turn, parsed.halfmove, parsed.fullmove);
          }
        }
        const rawMoves = hMoves ? hMoves.split(',').map(s => s.trim()).filter(Boolean) : [];
        const p = E.parseFen(sFen);
        const b = p.board.slice();
        let tr = p.turn;
        const validMoves = [];
        for (const u of rawMoves) {
          const m = E.ucciToMove(b, tr, u);
          if (!m) break;
          validMoves.push(u);
          E.applyMoveInPlace(b, m);
          tr = E.opposite(tr);
        }
        studyPayload = { title: T().studySharedTitle, startFen: sFen, moves: validMoves };
      }
      enterStudyMode(studyPayload, hPly);
      if (hChallenge && el('studyGuessBtn')) {
        studyGuessMode = true;
        if (evalEnabled) {
          studyEvalPausedByGuess = true;
          evalEnabled = false;
        }
        evalArrows = [];
        evalDepth = 0;
        evalRunning = false;
        studyGuessHits = 0;
        studyGuessTries = 0;
        studyGuessHints = 0;
        resetGuessHintForPly();
        if (el('studyStatus')) el('studyStatus').textContent = formatGuessStatus(T().studyGuessPrompt);
        updateStatusAndButtons();
        renderBoard();
      }
      if (location.protocol !== 'file:') {
        history.replaceState(null, '', location.pathname + location.search);
      }
      return;
    }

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
  const evalSelfSelect = el('evalSelfSelect');
  const evalOpponentSelect = el('evalOpponentSelect');

  soundToggle.checked = prefs.sound;
  soundToggle.onchange = () => { prefs.sound = soundToggle.checked; savePrefs(); };

  // Wire R163 eye-care background swatches & custom picker
  applyBgTheme(prefs.bgTheme, prefs.bgCustom);
  for (const sw of document.querySelectorAll('.bg-swatch')) {
    sw.onclick = () => {
      prefs.bgTheme = sw.dataset.bgTheme;
      savePrefs();
      applyBgTheme(prefs.bgTheme, prefs.bgCustom);
    };
  }
  if (el('bgColorPicker')) {
    el('bgColorPicker').oninput = () => {
      prefs.bgTheme = 'custom';
      prefs.bgCustom = el('bgColorPicker').value;
      savePrefs();
      applyBgTheme('custom', prefs.bgCustom);
    };
  }
  if (el('reviewMistakesBtn')) {
    el('reviewMistakesBtn').onclick = () => runPostgameReview();
  }
  if (el('reviewCloseBtn')) {
    el('reviewCloseBtn').onclick = () => {
      if (reviewAbort) reviewAbort.aborted = true;
      if (el('reviewResults')) el('reviewResults').hidden = true;
      if (el('reviewCloseBtn')) el('reviewCloseBtn').hidden = true;
    };
  }
  window.addEventListener('resize', () => syncEvalBar());
  evalProfileSelect.value = prefs.evalProfile;
  evalProfileSelect.onchange = () => {
    const v = evalProfileSelect.value;
    prefs.evalProfile = (v === 'fast' || v === 'ultra') ? v : 'deep';
    savePrefs();
    if (evalEnabled && (mode === 'play' || mode === 'study')) refreshEvaluation();
  };
  if (evalSelfSelect) {
    evalSelfSelect.onchange = () => {
      prefs.evalSelf = Math.max(1, Math.min(MAX_LEVEL, Number(evalSelfSelect.value) || MAX_LEVEL));
      savePrefs();
      if (evalEnabled && (mode === 'play' || mode === 'study')) refreshEvaluation();
    };
  }
  if (evalOpponentSelect) {
    evalOpponentSelect.onchange = () => {
      const v = evalOpponentSelect.value;
      prefs.evalOpponent = v === 'auto' ? 'auto' : Math.max(1, Math.min(MAX_LEVEL, Number(v) || MAX_LEVEL));
      savePrefs();
      if (evalEnabled && (mode === 'play' || mode === 'study')) refreshEvaluation();
    };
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
      const label = i === MAX_LEVEL
        ? `★ ${i}. ${t['level' + i]} (NNUE)`
        : `${i}. ${t['level' + i]}`;
      levelSelect.add(new Option(label, String(i)));
    }
    levelSelect.value = String(level);
    if (evalSelfSelect) {
      evalSelfSelect.innerHTML = '';
      for (const i of CFG.levels) {
        evalSelfSelect.add(new Option(`${i}. ${t['level' + i]}`, String(i)));
      }
      evalSelfSelect.value = String(prefs.evalSelf);
    }
    if (evalOpponentSelect) {
      evalOpponentSelect.innerHTML = '';
      evalOpponentSelect.add(new Option(t.evalOpponentAuto, 'auto'));
      for (const i of CFG.levels) {
        evalOpponentSelect.add(new Option(`${i}. ${t['level' + i]}`, String(i)));
      }
      evalOpponentSelect.value = String(prefs.evalOpponent);
    }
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
    if (el('quickShareBtn')) {
      el('quickShareBtn').setAttribute('aria-label', t.quickShare);
      el('quickShareBtn').title = t.quickShare;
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

  // --- Two-Player (Online P2P & Same-Device Tabletop) ---
  function formatRulesSummary(r) {
    const t = T();
    const undoStr = r.undo === 'none' ? t.pvpUndoNone : t.pvpUndoConsent;
    const astLabel = r.assist === 'both' ? t.pvpAssistBoth
      : (r.assist === 'red' ? t.pvpAssistRed : (r.assist === 'black' ? t.pvpAssistBlack : t.pvpAssistOff));
    return `${undoStr} · ${astLabel}`;
  }

  function buildRoomInviteUrl(code) {
    const isWeb = typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
    const base = isWeb ? `${location.origin}${location.pathname}` : CFG.publicUrl;
    return `${base}?room=${code}`;
  }

  function renderPvpQr(code) {
    const box = el('pvpQrBox');
    if (!box) return;
    box.innerHTML = renderEndgameQrSvg(buildRoomInviteUrl(code));
  }

  function syncLobbyButtons() {
    el('pvpSideW').setAttribute('aria-pressed', lobbyHostSide === 'w' ? 'true' : 'false');
    el('pvpSideB').setAttribute('aria-pressed', lobbyHostSide === 'b' ? 'true' : 'false');
    el('pvpSideRand').setAttribute('aria-pressed', lobbyHostSide === 'rand' ? 'true' : 'false');
    el('pvpUndoConsent').setAttribute('aria-pressed', lobbyRules.undo === 'consent' ? 'true' : 'false');
    el('pvpUndoNone').setAttribute('aria-pressed', lobbyRules.undo === 'none' ? 'true' : 'false');
    if (el('pvpAssistSelect')) el('pvpAssistSelect').value = lobbyRules.assist;
  }

  function setPvpLobbyTab(tab) {
    el('pvpTabCreate').setAttribute('aria-pressed', tab === 'create' ? 'true' : 'false');
    el('pvpTabJoin').setAttribute('aria-pressed', tab === 'join' ? 'true' : 'false');
    el('pvpTabLocal').setAttribute('aria-pressed', tab === 'local' ? 'true' : 'false');
    el('pvpPaneCreate').hidden = tab !== 'create';
    el('pvpPaneJoin').hidden = tab !== 'join';
    el('pvpPaneLocal').hidden = tab !== 'local';
  }

  function openPvpDialog(tab = 'create', prefillCode = '') {
    if (!pvpDialog) return;
    el('pvpLobbyStatus').textContent = '';
    el('pvpActiveStatus').textContent = '';
    const inOnline = pvpMode === 'online' && pvpSession;
    el('pvpLobbyPanel').hidden = inOnline;
    el('pvpActivePanel').hidden = !inOnline;
    if (inOnline) {
      const baseRoom = T().pvpRoomBadge.replace('{code}', pvpRoomCode);
      el('pvpActiveInfo').textContent = pvpSpectator
        ? `${baseRoom} · ${T().modeTagSpectator}`
        : (pvpSpectatorCount > 0 ? `${baseRoom} · ${T().pvpSpectatorCount.replace('{n}', String(pvpSpectatorCount))}` : baseRoom);
      if (el('pvpActiveCopyBtn')) {
        el('pvpActiveCopyBtn').textContent = (pvpConnected || pvpSpectator) ? T().pvpCopySpectate : T().pvpCopyInvite;
      }
      el('pvpMidUndo').value = pvpRules.undo;
      el('pvpMidAssist').value = pvpRules.assist;
      const hideForSpec = pvpSpectator;
      el('pvpMidUndo').closest('.pref-row').hidden = hideForSpec;
      el('pvpMidAssist').closest('.pref-row').hidden = hideForSpec;
      el('pvpProposeRulesBtn').hidden = hideForSpec;
      el('pvpActiveDrawBtn').closest('.btn-row').hidden = hideForSpec;
    } else {
      syncLobbyButtons();
      const hasCustomPos = startFen !== E.INITIAL_FEN || cursor > 0;
      const defaultPos = hasCustomPos ? 'current' : 'standard';
      if (el('pvpStartPosSelect')) {
        el('pvpStartPosSelect').value = defaultPos;
        if (el('pvpStartFenRow')) el('pvpStartFenRow').hidden = true;
      }
      if (el('pvpLocalStartPosSelect')) {
        el('pvpLocalStartPosSelect').value = defaultPos;
        if (el('pvpLocalStartFenRow')) el('pvpLocalStartFenRow').hidden = true;
      }
      el('pvpCreatedBox').hidden = true;
      setPvpLobbyTab(tab);
      if (prefillCode) el('pvpJoinInput').value = prefillCode;
    }
    if (!pvpDialog.open) pvpDialog.showModal();
  }

  function clearConsentBanner() {
    pvpIncomingReq = null;
    el('pvpConsentBanner').hidden = true;
    el('pvpDrawResignBar').hidden = true;
  }

  function showConsentBanner(req, text) {
    pvpIncomingReq = req;
    el('pvpConsentText').textContent = text;
    el('pvpConsentBanner').hidden = false;
  }

  function broadcastSpectatorSync() {
    if (!pvpSession || pvpSession.role !== 'host') return;
    pvpSession.broadcastSpectators({
      type: 'sync',
      startFen,
      moves,
      cursor,
      outcome: pvpOutcome,
      spectators: pvpSpectatorCount
    });
  }

  function setPvpLobbyBusy(busy) {
    if (el('pvpCreateBtn')) el('pvpCreateBtn').disabled = busy;
    if (el('pvpJoinBtn')) el('pvpJoinBtn').disabled = busy;
  }

  function sendPvpRequest(kind, extra = {}) {
    if (!pvpConnected || !pvpSession || pvpSpectator) return false;
    const id = `${pvpSession.role}-${++pvpReqSeq}`;
    pvpPendingOut = { id, type: kind, ...extra };
    return pvpSession.send({ type: 'req_' + kind, reqId: id, ...extra });
  }

  function handleIncomingPvpReq(reqObj, bannerText) {
    if (!pvpSession || pvpSpectator) return;
    // Split-brain tie-breaker: Host is authoritative when both sides send simultaneous requests
    if (pvpPendingOut) {
      if (pvpSession.role === 'host') {
        pvpSession.send({ type: 'res_' + reqObj.type, reqId: reqObj.id, ok: false });
        return;
      }
      // Guest yields its pending request to Host's incoming request
      pvpPendingOut = null;
    }
    showConsentBanner(reqObj, bannerText);
  }

  function acceptMatchingRes(kind, reqId) {
    if (!pvpPendingOut || pvpPendingOut.type !== kind) return false;
    if (reqId && pvpPendingOut.id && reqId !== pvpPendingOut.id) return false;
    pvpPendingOut = null;
    return true;
  }

  function leavePvpToAi() {
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
    pvpMode = 'ai';
    pvpConnected = false;
    pvpSpectator = false;
    pvpSpectatorCount = 0;
    spectatorFlipped = false;
    pvpRoomCode = '';
    pvpOppAssistActive = false;
    pvpOutcome = null;
    pvpPendingOut = null;
    setPvpLobbyBusy(false);
    clearConsentBanner();
    if (pvpDialog && pvpDialog.open) pvpDialog.close();
    updateStatusAndButtons();
    renderBoard();
    if (!gameStatus.over && turn !== playerSide) maybeRunAi();
  }

  function handlePvpMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    const t = T();
    const isGuestRole = Boolean(pvpSession && pvpSession.role === 'guest');
    if (msg.type === 'hello') {
      if (!isGuestRole) return;
      pvpRules = PVP.normalizeRules(msg.rules);
      pvpSpectator = msg.role === 'spectator';
      pvpSpectatorCount = Number(msg.spectators) || (pvpSpectator ? 1 : 0);
      spectatorFlipped = false;
      playerSide = pvpSpectator ? 'w' : (msg.hostSide === 'w' ? 'b' : 'w');
      startFen = (typeof msg.startFen === 'string' && E.parseFen(msg.startFen)) ? msg.startFen : E.INITIAL_FEN;
      moves = Array.isArray(msg.moves) ? msg.moves.filter(x => typeof x === 'string') : [];
      cursor = Number.isInteger(msg.cursor) ? Math.max(0, Math.min(moves.length, msg.cursor)) : moves.length;
      pvpOutcome = msg.outcome || null;
      pvpPendingOut = null;
      pvpOppAssistActive = false;
      evalEnabled = false;
      evalArrows = [];
      selectedSq = -1;
      mode = 'play';
      rebuildPosition();
      updateStatusAndButtons();
      renderBoard();
      if (pvpDialog && pvpDialog.open) pvpDialog.close();
    } else if (msg.type === 'sync') {
      if (!isGuestRole) return;
      startFen = (typeof msg.startFen === 'string' && E.parseFen(msg.startFen)) ? msg.startFen : E.INITIAL_FEN;
      moves = Array.isArray(msg.moves) ? msg.moves.filter(x => typeof x === 'string') : [];
      cursor = Number.isInteger(msg.cursor) ? Math.max(0, Math.min(moves.length, msg.cursor)) : moves.length;
      pvpOutcome = msg.outcome || null;
      if (typeof msg.spectators === 'number') pvpSpectatorCount = msg.spectators;
      selectedSq = -1;
      evalArrows = [];
      rebuildPosition();
      updateStatusAndButtons();
      renderBoard();
      if (evalEnabled && pvpSpectator && !gameStatus.over && !pvpOutcome) refreshEvaluation();
    } else if (msg.type === 'req_sync') {
      if (pvpSession && pvpSession.role === 'host') {
        pvpSession.send({ type: 'sync', startFen, moves, cursor, outcome: pvpOutcome, spectators: pvpSpectatorCount });
      }
    } else if (msg.type === 'spectators') {
      pvpSpectatorCount = Math.max(0, Number(msg.count) || 0);
      updateStatusAndButtons();
    } else if (msg.type === 'move' && typeof msg.ucci === 'string') {
      if (pvpOutcome || gameStatus.over) return;
      if (!pvpSpectator && turn === playerSide) return;
      if (Number.isInteger(msg.ply) && msg.ply !== cursor + 1) {
        if (isGuestRole && pvpSession) pvpSession.send({ type: 'req_sync' });
        return;
      }
      const m = E.ucciToMove(board, turn, msg.ucci);
      if (m) {
        commitMove(m, false);
        if (typeof msg.hash === 'string' && E.positionKey(board, turn) !== msg.hash) {
          if (pvpSession && pvpSession.role === 'host') {
            pvpSession.send({ type: 'sync', startFen, moves, cursor, outcome: pvpOutcome, spectators: pvpSpectatorCount });
            broadcastSpectatorSync();
          } else if (isGuestRole && pvpSession) {
            pvpSession.send({ type: 'req_sync' });
          }
        }
      }
    } else if (msg.type === 'req_undo') {
      const targetPly = Math.max(0, Math.min(cursor, Number(msg.targetPly) || 0));
      handleIncomingPvpReq({ id: msg.reqId || '', type: 'undo', targetPly }, t.pvpReqUndoIncoming.replace('{n}', String(targetPly)));
    } else if (msg.type === 'res_undo') {
      if (!acceptMatchingRes('undo', msg.reqId)) return;
      if (msg.ok) {
        abortAllSearch();
        cursor = Math.max(0, Math.min(moves.length, Number(msg.targetPly) || 0));
        moves = moves.slice(0, cursor);
        selectedSq = -1;
        evalArrows = [];
        pvpOutcome = null;
        rebuildPosition();
        updateStatusAndButtons();
        renderBoard();
        broadcastSpectatorSync();
        showToast(t.pvpAccepted);
      } else {
        statusText.textContent = t.pvpDeclined;
        showToast(t.pvpDeclined);
      }
    } else if (msg.type === 'req_swap') {
      handleIncomingPvpReq({ id: msg.reqId || '', type: 'swap' }, t.pvpReqSwapIncoming);
    } else if (msg.type === 'res_swap') {
      if (!acceptMatchingRes('swap', msg.reqId)) return;
      if (msg.ok) {
        playerSide = E.opposite(playerSide);
        selectedSq = -1;
        evalArrows = [];
        updateStatusAndButtons();
        renderBoard();
        showToast(t.pvpAccepted);
      } else {
        statusText.textContent = t.pvpDeclined;
        showToast(t.pvpDeclined);
      }
    } else if (msg.type === 'req_rules' && msg.rules) {
      const proposed = PVP.normalizeRules(msg.rules);
      handleIncomingPvpReq({ id: msg.reqId || '', type: 'rules', rules: proposed }, t.pvpReqRulesIncoming.replace('{summary}', formatRulesSummary(proposed)));
    } else if (msg.type === 'res_rules') {
      if (!acceptMatchingRes('rules', msg.reqId)) return;
      if (msg.ok && msg.rules) {
        pvpRules = PVP.normalizeRules(msg.rules);
        if (!PVP.canUseAssist(pvpRules, playerSide)) {
          evalEnabled = false;
          evalArrows = [];
        }
        if (pvpDialog && pvpDialog.open) pvpDialog.close();
        updateStatusAndButtons();
        renderBoard();
        showToast(t.pvpAccepted);
      } else {
        if (el('pvpActiveStatus')) el('pvpActiveStatus').textContent = t.pvpDeclined;
        statusText.textContent = t.pvpDeclined;
        showToast(t.pvpDeclined);
      }
    } else if (msg.type === 'req_draw') {
      handleIncomingPvpReq({ id: msg.reqId || '', type: 'draw' }, t.pvpReqDrawIncoming);
    } else if (msg.type === 'res_draw') {
      if (!acceptMatchingRes('draw', msg.reqId)) return;
      if (msg.ok) {
        pvpOutcome = { reason: 'draw', winner: null };
        evalEnabled = false;
        evalArrows = [];
        if (pvpDialog && pvpDialog.open) pvpDialog.close();
        updateStatusAndButtons();
        renderBoard();
        broadcastSpectatorSync();
        showToast(t.pvpDrawAgreed);
      } else {
        if (el('pvpActiveStatus')) el('pvpActiveStatus').textContent = t.pvpDeclined;
        statusText.textContent = t.pvpDeclined;
        showToast(t.pvpDeclined);
      }
    } else if (msg.type === 'req_rematch') {
      handleIncomingPvpReq({ id: msg.reqId || '', type: 'rematch' }, t.pvpReqRematchIncoming);
    } else if (msg.type === 'res_rematch') {
      if (!acceptMatchingRes('rematch', msg.reqId)) return;
      if (msg.ok) {
        playerSide = E.opposite(playerSide);
        pvpOutcome = null;
        pvpOppAssistActive = false;
        moves = [];
        cursor = 0;
        selectedSq = -1;
        evalArrows = [];
        if (pvpDialog && pvpDialog.open) pvpDialog.close();
        rebuildPosition();
        updateStatusAndButtons();
        renderBoard();
        broadcastSpectatorSync();
        showToast(t.pvpAccepted);
      } else {
        if (el('pvpActiveStatus')) el('pvpActiveStatus').textContent = t.pvpDeclined;
        statusText.textContent = t.pvpDeclined;
        showToast(t.pvpDeclined);
      }
    } else if (msg.type === 'resign') {
      pvpOutcome = { reason: 'resign', winner: playerSide };
      evalEnabled = false;
      evalArrows = [];
      updateStatusAndButtons();
      renderBoard();
      broadcastSpectatorSync();
    } else if (msg.type === 'assist_state') {
      pvpOppAssistActive = Boolean(msg.active);
      updateStatusAndButtons();
    }
  }

  function resolvePvpStartFen(selectId, inputId) {
    const sel = el(selectId);
    const val = sel ? sel.value : 'standard';
    if (val === 'current') {
      return { ok: true, fen: E.boardToFen(board, turn, 0, 1) };
    }
    if (val === 'fen') {
      const raw = el(inputId) ? el(inputId).value.trim() : '';
      if (!raw) return { ok: false, error: T().err_empty };
      const parsed = E.parseFen(raw);
      if (!parsed) return { ok: false, error: T().err_invalidFen };
      const chk = E.validateSetup(parsed.board, parsed.turn);
      if (!chk.ok) return { ok: false, error: T()['err_' + (chk.code || chk.error)] || T().err_invalidFen };
      return { ok: true, fen: E.boardToFen(parsed.board, parsed.turn, parsed.halfmove, parsed.fullmove) };
    }
    return { ok: true, fen: E.INITIAL_FEN };
  }

  function startOnlineHost(customCode, explicitFen = null) {
    if (!PVP) return;
    let chosenFen = explicitFen;
    if (!chosenFen) {
      const resolved = resolvePvpStartFen('pvpStartPosSelect', 'pvpStartFenInput');
      if (!resolved.ok) {
        el('pvpLobbyStatus').textContent = resolved.error;
        return;
      }
      chosenFen = resolved.fen;
    }
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    abortAllSearch();
    const code = customCode || PVP.generateRoomCode();
    pvpMode = 'online';
    pvpRoomCode = code;
    pvpConnected = false;
    pvpSpectator = false;
    pvpSpectatorCount = 0;
    spectatorFlipped = false;
    pvpRules = PVP.normalizeRules(lobbyRules);
    pvpOutcome = null;
    pvpOppAssistActive = false;
    const chosenSide = lobbyHostSide === 'rand' ? (Math.random() < 0.5 ? 'w' : 'b') : lobbyHostSide;
    playerSide = chosenSide;
    startFen = chosenFen;
    moves = [];
    cursor = 0;
    selectedSq = -1;
    evalEnabled = false;
    evalArrows = [];
    mode = 'play';
    rebuildPosition();

    el('pvpCreatedCode').textContent = code;
    el('pvpCreatedBox').hidden = false;
    renderPvpQr(code);

    setPvpLobbyBusy(true);
    pvpPendingOut = null;
    pvpSession = PVP.createRoom('xiangqi', code, {
      onStatus(st, detail) {
        const t = T();
        if (st === 'signaling') el('pvpLobbyStatus').textContent = t.pvpStatusSignaling;
        else if (st === 'waiting') {
          setPvpLobbyBusy(false);
          el('pvpLobbyStatus').textContent = t.pvpStatusWaiting.replace('{code}', code);
        } else if (st === 'connecting') el('pvpLobbyStatus').textContent = t.pvpStatusConnecting;
        else if (st === 'connected') {
          setPvpLobbyBusy(false);
          pvpConnected = true;
          pvpSession.send({
            type: 'hello',
            hostSide: playerSide,
            startFen,
            moves,
            cursor,
            rules: pvpRules,
            outcome: pvpOutcome,
            spectators: pvpSpectatorCount
          });
          if (pvpDialog && pvpDialog.open) pvpDialog.close();
          updateStatusAndButtons();
          renderBoard();
        } else if (st === 'disconnected') {
          pvpConnected = false;
          pvpOppAssistActive = false;
          pvpPendingOut = null;
          updateStatusAndButtons();
          statusText.textContent = t.pvpStatusDisconnected;
        } else if (st === 'error') {
          setPvpLobbyBusy(false);
          if (detail === 'roomTaken') {
            el('pvpLobbyStatus').textContent = t.pvpErrTaken;
            startOnlineHost(PVP.generateRoomCode(), chosenFen);
          } else {
            el('pvpLobbyStatus').textContent = detail === 'unsupported' ? t.pvpErrUnsupported : t.pvpErrNetwork;
          }
        }
      },
      onMessage: handlePvpMessage,
      onSpectator(newPeerId, count) {
        pvpSpectatorCount = count;
        if (newPeerId && pvpSession) {
          pvpSession.sendToSpectator(newPeerId, {
            type: 'hello',
            role: 'spectator',
            hostSide: playerSide,
            startFen,
            moves,
            cursor,
            rules: pvpRules,
            outcome: pvpOutcome,
            spectators: count
          });
        }
        if (pvpSession) {
          pvpSession.send({ type: 'spectators', count });
          pvpSession.broadcastSpectators({ type: 'spectators', count });
        }
        updateStatusAndButtons();
      }
    });
    updateStatusAndButtons();
    renderBoard();
  }

  function startOnlineGuest(rawCode) {
    if (!PVP) return;
    const code = PVP.sanitizeRoomCode(rawCode);
    if (code.length < 4) {
      el('pvpLobbyStatus').textContent = T().pvpErrInvalid;
      return;
    }
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    abortAllSearch();
    pvpMode = 'online';
    pvpRoomCode = code;
    pvpConnected = false;
    pvpSpectator = false;
    pvpSpectatorCount = 0;
    spectatorFlipped = false;
    pvpOutcome = null;
    pvpOppAssistActive = false;
    mode = 'play';

    setPvpLobbyBusy(true);
    pvpPendingOut = null;
    pvpSession = PVP.joinRoom('xiangqi', code, {
      onStatus(st, detail) {
        const t = T();
        if (st === 'signaling') el('pvpLobbyStatus').textContent = t.pvpStatusSignaling;
        else if (st === 'connecting') el('pvpLobbyStatus').textContent = t.pvpStatusConnecting;
        else if (st === 'connected') {
          setPvpLobbyBusy(false);
          pvpConnected = true;
          el('pvpLobbyStatus').textContent = t.pvpStatusConnected.replace('{code}', code);
          updateStatusAndButtons();
        } else if (st === 'disconnected') {
          pvpConnected = false;
          pvpOppAssistActive = false;
          pvpPendingOut = null;
          updateStatusAndButtons();
          statusText.textContent = t.pvpStatusDisconnected;
        } else if (st === 'error') {
          setPvpLobbyBusy(false);
          if (pvpSession) { pvpSession.close(); pvpSession = null; }
          pvpMode = 'ai';
          pvpRoomCode = '';
          pvpConnected = false;
          updateStatusAndButtons();
          el('pvpLobbyStatus').textContent = detail === 'roomNotFound' ? t.pvpErrNotFound
            : (detail === 'unsupported' ? t.pvpErrUnsupported : t.pvpErrNetwork);
        }
      },
      onMessage: handlePvpMessage
    });
    updateStatusAndButtons();
  }

  function startLocalMatch(orient) {
    const resolved = resolvePvpStartFen('pvpLocalStartPosSelect', 'pvpLocalStartFenInput');
    if (!resolved.ok) {
      el('pvpLobbyStatus').textContent = resolved.error;
      return;
    }
    if (pvpSession) { pvpSession.close(); pvpSession = null; }
    abortAllSearch();
    pvpMode = 'local';
    pvpConnected = false;
    pvpSpectator = false;
    pvpSpectatorCount = 0;
    spectatorFlipped = false;
    pvpOutcome = null;
    pvpOppAssistActive = false;
    localOrient = (orient === 'same' || orient === 'flip') ? orient : 'face';
    const parsedStart = E.parseFen(resolved.fen) || E.parseFen(E.INITIAL_FEN);
    localFlipped = localOrient === 'flip' ? (parsedStart.turn === 'b') : false;
    clearConsentBanner();
    startFen = resolved.fen;
    moves = [];
    cursor = 0;
    selectedSq = -1;
    evalArrows = [];
    mode = 'play';
    rebuildPosition();
    if (pvpDialog && pvpDialog.open) pvpDialog.close();
    updateStatusAndButtons();
    renderBoard();
  }

  // Wire PvP UI events
  if (el('pvpBtn')) el('pvpBtn').onclick = () => { gameDialog.close(); openPvpDialog('create'); };
  if (el('pvpRulesBtn')) el('pvpRulesBtn').onclick = () => openPvpDialog();
  if (el('pvpTabCreate')) el('pvpTabCreate').onclick = () => setPvpLobbyTab('create');
  if (el('pvpTabJoin')) el('pvpTabJoin').onclick = () => setPvpLobbyTab('join');
  if (el('pvpTabLocal')) el('pvpTabLocal').onclick = () => setPvpLobbyTab('local');

  if (el('pvpSideW')) el('pvpSideW').onclick = () => { lobbyHostSide = 'w'; syncLobbyButtons(); };
  if (el('pvpSideB')) el('pvpSideB').onclick = () => { lobbyHostSide = 'b'; syncLobbyButtons(); };
  if (el('pvpSideRand')) el('pvpSideRand').onclick = () => { lobbyHostSide = 'rand'; syncLobbyButtons(); };
  if (el('pvpUndoConsent')) el('pvpUndoConsent').onclick = () => { lobbyRules.undo = 'consent'; syncLobbyButtons(); };
  if (el('pvpUndoNone')) el('pvpUndoNone').onclick = () => { lobbyRules.undo = 'none'; syncLobbyButtons(); };
  if (el('pvpAssistSelect')) el('pvpAssistSelect').onchange = () => { lobbyRules.assist = el('pvpAssistSelect').value; syncLobbyButtons(); };

  if (el('pvpStartPosSelect')) {
    el('pvpStartPosSelect').onchange = () => {
      if (el('pvpStartFenRow')) el('pvpStartFenRow').hidden = el('pvpStartPosSelect').value !== 'fen';
      el('pvpLobbyStatus').textContent = '';
    };
  }
  if (el('pvpLocalStartPosSelect')) {
    el('pvpLocalStartPosSelect').onchange = () => {
      if (el('pvpLocalStartFenRow')) el('pvpLocalStartFenRow').hidden = el('pvpLocalStartPosSelect').value !== 'fen';
      el('pvpLobbyStatus').textContent = '';
    };
  }
  if (el('pvpCreateBtn')) el('pvpCreateBtn').onclick = () => startOnlineHost();
  if (el('pvpJoinBtn')) el('pvpJoinBtn').onclick = () => startOnlineGuest(el('pvpJoinInput').value);
  if (el('pvpStartLocalBtn')) el('pvpStartLocalBtn').onclick = () => startLocalMatch(el('pvpLocalOrientInit').value);

  const copyRoomInvite = statusElId => {
    const inviteUrl = buildRoomInviteUrl(pvpRoomCode);
    copyText(inviteUrl, el(statusElId), T().pvpInviteCopied.replace('{code}', pvpRoomCode));
  };
  if (el('pvpCopyInviteBtn')) el('pvpCopyInviteBtn').onclick = () => copyRoomInvite('pvpLobbyStatus');
  if (el('pvpActiveCopyBtn')) el('pvpActiveCopyBtn').onclick = () => copyRoomInvite('pvpActiveStatus');

  if (el('localOrientSelect')) {
    el('localOrientSelect').onchange = () => {
      if (localFlipTimer) { clearTimeout(localFlipTimer); localFlipTimer = null; }
      localOrient = el('localOrientSelect').value;
      localFlipped = localOrient === 'flip' ? (turn === 'b') : false;
      renderBoard();
    };
  }

  if (el('pvpProposeRulesBtn')) {
    el('pvpProposeRulesBtn').onclick = () => {
      if (!pvpConnected || !pvpSession) return;
      const proposed = PVP.normalizeRules({
        undo: el('pvpMidUndo').value,
        assist: el('pvpMidAssist').value
      });
      sendPvpRequest('rules', { rules: proposed });
      el('pvpActiveStatus').textContent = T().pvpProposeSent;
    };
  }

  const sendDrawOffer = () => {
    if (!pvpConnected || !pvpSession) return;
    sendPvpRequest('draw');
    el('pvpDrawResignBar').hidden = true;
    if (pvpDialog && pvpDialog.open) pvpDialog.close();
    statusText.textContent = T().pvpProposeSent;
  };
  let resignArmed = false;
  let resignArmTimer = null;
  const resetResignArm = () => {
    resignArmed = false;
    if (resignArmTimer) { clearTimeout(resignArmTimer); resignArmTimer = null; }
    if (el('pvpBarResignBtn')) el('pvpBarResignBtn').textContent = T().pvpResign;
    if (el('pvpActiveResignBtn')) el('pvpActiveResignBtn').textContent = T().pvpResign;
  };
  const sendResign = () => {
    if (!pvpConnected || !pvpSession || pvpSpectator) return;
    if (!resignArmed) {
      resignArmed = true;
      if (el('pvpBarResignBtn')) el('pvpBarResignBtn').textContent = T().pvpResignConfirm;
      if (el('pvpActiveResignBtn')) el('pvpActiveResignBtn').textContent = T().pvpResignConfirm;
      resignArmTimer = setTimeout(resetResignArm, 3000);
      return;
    }
    resetResignArm();
    pvpSession.send({ type: 'resign', side: playerSide });
    pvpOutcome = { reason: 'resign', winner: E.opposite(playerSide) };
    el('pvpDrawResignBar').hidden = true;
    if (pvpDialog && pvpDialog.open) pvpDialog.close();
    updateStatusAndButtons();
    renderBoard();
    broadcastSpectatorSync();
  };
  if (el('pvpBarDrawBtn')) el('pvpBarDrawBtn').onclick = sendDrawOffer;
  if (el('pvpActiveDrawBtn')) el('pvpActiveDrawBtn').onclick = sendDrawOffer;
  if (el('pvpBarResignBtn')) el('pvpBarResignBtn').onclick = sendResign;
  if (el('pvpActiveResignBtn')) el('pvpActiveResignBtn').onclick = sendResign;
  if (el('pvpBarCancelBtn')) el('pvpBarCancelBtn').onclick = () => { el('pvpDrawResignBar').hidden = true; };
  if (el('pvpActiveRematchBtn')) {
    el('pvpActiveRematchBtn').onclick = () => {
      if (!pvpConnected || !pvpSession) return;
      sendPvpRequest('rematch');
      el('pvpActiveStatus').textContent = T().pvpProposeSent;
    };
  }
  if (el('pvpActiveNotationBtn')) {
    el('pvpActiveNotationBtn').onclick = () => openNotationDialog('notation');
  }
  if (el('pvpLeaveBtn')) el('pvpLeaveBtn').onclick = leavePvpToAi;

  if (el('pvpAcceptBtn')) {
    el('pvpAcceptBtn').onclick = () => {
      const req = pvpIncomingReq;
      clearConsentBanner();
      if (!req || !pvpSession) return;
      if (req.type === 'undo') {
        pvpSession.send({ type: 'res_undo', reqId: req.id, ok: true, targetPly: req.targetPly });
        abortAllSearch();
        cursor = Math.max(0, Math.min(moves.length, req.targetPly));
        moves = moves.slice(0, cursor);
        selectedSq = -1;
        evalArrows = [];
        pvpOutcome = null;
        rebuildPosition();
        updateStatusAndButtons();
        renderBoard();
        broadcastSpectatorSync();
      } else if (req.type === 'swap') {
        pvpSession.send({ type: 'res_swap', reqId: req.id, ok: true });
        playerSide = E.opposite(playerSide);
        selectedSq = -1;
        evalArrows = [];
        updateStatusAndButtons();
        renderBoard();
      } else if (req.type === 'rules') {
        pvpSession.send({ type: 'res_rules', reqId: req.id, ok: true, rules: req.rules });
        pvpRules = PVP.normalizeRules(req.rules);
        if (!PVP.canUseAssist(pvpRules, playerSide)) { evalEnabled = false; evalArrows = []; }
        updateStatusAndButtons();
        renderBoard();
      } else if (req.type === 'draw') {
        pvpSession.send({ type: 'res_draw', reqId: req.id, ok: true });
        pvpOutcome = { reason: 'draw', winner: null };
        evalEnabled = false;
        evalArrows = [];
        updateStatusAndButtons();
        renderBoard();
        broadcastSpectatorSync();
      } else if (req.type === 'rematch') {
        pvpSession.send({ type: 'res_rematch', reqId: req.id, ok: true });
        playerSide = E.opposite(playerSide);
        pvpOutcome = null;
        pvpOppAssistActive = false;
        moves = [];
        cursor = 0;
        selectedSq = -1;
        evalArrows = [];
        rebuildPosition();
        updateStatusAndButtons();
        renderBoard();
        broadcastSpectatorSync();
      }
    };
  }
  if (el('pvpDeclineBtn')) {
    el('pvpDeclineBtn').onclick = () => {
      const req = pvpIncomingReq;
      clearConsentBanner();
      if (!req || !pvpSession) return;
      pvpSession.send({ type: 'res_' + req.type, reqId: req.id, ok: false });
    };
  }

  // --- Global Keyboard Shortcuts (? opens Help, Esc closes topmost dialog) ---
  document.addEventListener('keydown', ev => {
    if (ev.defaultPrevented) return;
    if (ev.key === 'Escape') {
      const openDialogs = document.querySelectorAll('dialog[open]');
      if (openDialogs.length) {
        const top = openDialogs[openDialogs.length - 1];
        if (typeof top.close === 'function') {
          ev.preventDefault();
          top.close();
        }
      }
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (document.querySelector('dialog[open]')) return;
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (ev.target && ev.target.isContentEditable)) return;
    if (ev.key === '?') {
      ev.preventDefault();
      if (el('help')) el('help').click();
    } else if (mode === 'play') {
      const k = ev.key.toLowerCase();
      if (k === 'z' && !undoBtn.hidden && !undoBtn.disabled) {
        ev.preventDefault();
        undoBtn.click();
      } else if (k === 'y' && !redoBtn.hidden && !redoBtn.disabled) {
        ev.preventDefault();
        redoBtn.click();
      } else if (k === 'e' && !evalBtn.hidden && !evalBtn.disabled) {
        ev.preventDefault();
        evalBtn.click();
      }
    }
  });

  // --- Global Error Escape Hatch ---
  const ERROR_LABELS = {
    en: ['Something unexpected happened.', 'Reset settings', 'Reload'],
    'zh-TW': ['發生未預期的錯誤，您可以重設設定或重新載入。', '重設設定', '重新載入'],
    'zh-CN': ['发生未预期的错误，您可以重设设置或重新载入。', '重设设置', '重新载入'],
    ja: ['予期しないエラーが発生しました。', '設定をリセット', '再読み込み'],
    ko: ['예기치 않은 오류가 발생했습니다.', '설정 초기화', '새로고침'],
    es: ['Ocurrió un error inesperado.', 'Restablecer', 'Recargar'],
    pt: ['Ocorreu um erro inesperado.', 'Redefinir', 'Recarregar'],
    fr: ['Une erreur inattendue est survenue.', 'Réinitialiser', 'Recharger'],
    de: ['Ein unerwarteter Fehler ist aufgetreten.', 'Zurücksetzen', 'Neu laden'],
    it: ['Si è verificato un errore imprevisto.', 'Reimposta', 'Ricarica'],
    ru: ['Произошла непредвиденная ошибка.', 'Сбросить', 'Обновить'],
    tr: ['Beklenmeyen bir hata oluştu.', 'Ayarları sıfırla', 'Yenile'],
    ar: ['حدث خطأ غير متوقع.', 'إعادة ضبط', 'إعادة تحميل'],
    hi: ['एक अप्रत्याशित त्रुटि हुई।', 'रीसेट करें', 'पुनः लोड'],
    bn: ['একটি অপ্রত্যাশিত ত্রুটি ঘটেছে।', 'রিসেট করুন', 'রিলোড'],
    id: ['Terjadi kesalahan yang tidak terduga.', 'Reset pengaturan', 'Muat ulang'],
    vi: ['Đã xảy ra lỗi ngoài ý muốn.', 'Đặt lại cài đặt', 'Tải lại'],
    th: ['เกิดข้อผิดพลาดที่ไม่คาดคิด', 'รีเซ็ตการตั้งค่า', 'โหลดใหม่']
  };
  let errorBarEl = null;
  function showGlobalErrorBanner(reason) {
    const text = String(reason && (reason.message || reason) || '');
    if (/ResizeObserver loop|AbortError/i.test(text)) return;
    if (typeof document === 'undefined' || !document.body) return;
    if (errorBarEl) { errorBarEl.hidden = false; return; }
    const lang = (typeof currentLang === 'function' ? currentLang() : 'en') || 'en';
    const [msg, resetLbl, reloadLbl] = ERROR_LABELS[lang] || ERROR_LABELS.en;
    const bar = document.createElement('div');
    bar.className = 'app-error-bar';
    bar.setAttribute('role', 'alert');
    const msgEl = document.createElement('span');
    msgEl.className = 'app-error-msg';
    msgEl.textContent = msg;
    const actions = document.createElement('div');
    actions.className = 'app-error-actions';
    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.textContent = resetLbl;
    resetBtn.onclick = () => {
      try { localStorage.removeItem(STATE_KEY); } catch {}
      try { localStorage.removeItem(PREFS_KEY); } catch {}
      try { localStorage.removeItem(LANG_KEY); } catch {}
      history.go(0);
    };
    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'primary-btn';
    reloadBtn.textContent = reloadLbl;
    reloadBtn.onclick = () => { history.go(0); };
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '×';
    closeBtn.onclick = () => { bar.hidden = true; };
    actions.append(resetBtn, reloadBtn, closeBtn);
    bar.append(msgEl, actions);
    document.body.appendChild(bar);
    errorBarEl = bar;
  }
  window.addEventListener('error', ev => {
    if (ev && ev.message) showGlobalErrorBanner(ev.error || ev.message);
  });
  window.addEventListener('unhandledrejection', ev => {
    if (ev && ev.reason) showGlobalErrorBanner(ev.reason);
  });

  // --- Boot ---
  loadState();
  rebuildPosition();
  translate();
  checkHashLaunch();
  if (mode === 'play' && pvpMode === 'ai' && !gameStatus.over && turn !== playerSide) {
    maybeRunAi();
  }
})();
