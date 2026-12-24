// One-way UI sync: copies shared MIT UI files from sibling ../xiangqi into xiangqi-master (GPL-3.0).
// Never copies back to ../xiangqi and never overwrites ai.js, config.js, LICENSE, vendor/, or sw.js.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceApp = resolve(root, '../xiangqi');

const SHARED_FILES = ['engine.js', 'classics.js', 'app.js', 'style.css', 'qr.js', 'pvp.js'];

const MASTER_LOCALE_OVERRIDES = {
  en: {
    appTitle: 'Xiangqi Master',
    level6: 'Grandmaster',
    helpLevels: '<strong>6 Grandmaster WASM Levels:</strong> Same 5 familiar tiers from Beginner to Master, plus Level 6 full-strength Grandmaster benchmarked against the human ceiling (3000+ ELO), powered by KuihuaFish (Pikafish + CC0 NNUE) in WebAssembly with native MultiPV WDL evaluation.<br><strong>License note:</strong> Unlike other MIT-licensed TaiOne apps, this edition is licensed under <strong>GNU GPL-3.0-or-later</strong> (bundled NNUE weights: CC0 1.0 Public Domain). For an MIT-licensed edition, use lightweight Xiangqi.',
    siriStep1: '<strong>1. Save:</strong> On iPhone/iPad, add Xiangqi Master to the Home Screen first from Safari.',
    siriStep2: '<strong>2. Install:</strong> Import the signed <strong>Xiangqi Master.shortcut</strong> once published, or create a shortcut opening the URL.',
    siriStep3: '<strong>3. Call:</strong> Say <strong>“Hey Siri, Xiangqi Master”</strong> (or your custom shortcut name).'
  },
  'zh-TW': {
    appTitle: '象棋大師',
    level6: '特級大師',
    helpLevels: '<strong>六級特級大師 WASM 引擎：</strong>前五級沿用與輕量版一致的階梯名稱（初學入門～省市強豪），第 6 級解鎖全火力「特級大師」，<strong>對標人類天花板</strong>（3000+ ELO）。內建 KuihuaFish（Pikafish 改良版 + CC0 NNUE 神經網路），於背景 Web Worker 運算不卡畫面，評估採原生 MultiPV 與校準勝率。<br><strong>授權特別說明：</strong>與 TaiOne 其他 MIT 授權專案不同，本特級大師版因內建 Pikafish 衍生 WASM 引擎，整體採用 <strong>GNU GPL-3.0-or-later</strong> 授權（隨附 NNUE 權重為 CC0 1.0 公眾領域）。若需 MIT 授權版本，請改用輕量版「象棋」。',
    siriStep1: '<strong>1. 儲存：</strong>先在 Safari 將「象棋大師」加入主畫面。',
    siriStep2: '<strong>2. 安裝：</strong>正式發布後可匯入已簽署的 <strong>象棋大師.shortcut</strong>，或在「捷徑」中建立打開網址的動作。',
    siriStep3: '<strong>3. 呼叫：</strong>先手動執行一次，再說<strong>「嘿 Siri，象棋大師」</strong>（改名後請說實際名稱）。'
  },
  'zh-CN': {
    appTitle: '象棋大师',
    level6: '特级大师',
    helpLevels: '<strong>六级特级大师 WASM 引擎：</strong>前五级沿用与轻量版一致的阶梯名称（初学入门～省市强豪），第 6 级解锁全火力“特级大师”，<strong>对标人类天花板</strong>（3000+ ELO）。内置 KuihuaFish（Pikafish 改良版 + CC0 NNUE 神经网络），在后台 Web Worker 运算不卡画面。<br><strong>授权特别说明：</strong>与 TaiOne 其他 MIT 授权项目不同，本特级大师版因内置 Pikafish 衍生 WASM 引擎，整体采用 <strong>GNU GPL-3.0-or-later</strong> 授权（随附 NNUE 权重为 CC0 1.0 公众领域）。若需 MIT 授权版本，请改用轻量版“象棋”。',
    siriStep1: '<strong>1. 保存：</strong>先在 Safari 将“象棋大师”添加到主屏幕。',
    siriStep2: '<strong>2. 安装：</strong>正式发布后可导入已签名的 <strong>象棋大师.shortcut</strong>。',
    siriStep3: '<strong>3. 呼叫：</strong>先手动运行一次，再说<strong>“嘿 Siri，象棋大师”</strong>。'
  },
  ja: { appTitle: 'シャンチーマスター', level6: 'グランドマスター' },
  ko: { appTitle: '중국장기 마스터', level6: '그랜드마스터' },
  es: { appTitle: 'Maestro de ajedrez chino', level6: 'Gran Maestro' },
  pt: { appTitle: 'Mestre de xadrez chinês', level6: 'Grande Mestre' },
  fr: { appTitle: 'Maître d’échecs chinois', level6: 'Grand Maître' },
  de: { appTitle: 'Chinesisches Schach Meister', level6: 'Großmeister' },
  it: { appTitle: 'Maestro di scacchi cinesi', level6: 'Grande Maestro' },
  ru: { appTitle: 'Мастер сянци', level6: 'Гроссмейстер' },
  tr: { appTitle: 'Çin satrancı ustası', level6: 'Büyükusta' },
  ar: { appTitle: 'أستاذ الشطرنج الصيني', level6: 'أستاذ كبير' },
  hi: { appTitle: 'शियांगची मास्टर', level6: 'ग्रैंडमास्टर' },
  bn: { appTitle: 'শিয়াংচি মাস্টার', level6: 'গ্র্যান্ডমাস্টার' },
  id: { appTitle: 'Master catur Cina', level6: 'Grandmaster' },
  vi: { appTitle: 'Cờ tướng đại sư', level6: 'Đại kiện tướng' },
  th: { appTitle: 'เซียนหมากรุกจีน', level6: 'แกรนด์มาสเตอร์' }
};

export function syncUi() {
  for (const rel of SHARED_FILES) {
    copyFileSync(resolve(sourceApp, rel), resolve(root, rel));
  }

  // Sync calibrated lightweight L1-L5 engine from ../xiangqi/ai.js as lite-ai.js
  const liteCode = readFileSync(resolve(sourceApp, 'ai.js'), 'utf8')
    .replaceAll('\r\n', '\n')
    .replace('const XiangqiAI = (() => {', 'const XiangqiLiteAI = (() => {')
    .replace('module.exports = XiangqiAI;', 'module.exports = XiangqiLiteAI;');
  writeFileSync(resolve(root, 'lite-ai.js'), liteCode);

  // Sync index.html with Xiangqi Master metadata, URLs, and GPL-3.0 license link
  let html = readFileSync(resolve(sourceApp, 'index.html'), 'utf8').replaceAll('\r\n', '\n');
  html = html
    .replace('<title>Xiangqi</title>', '<title>Xiangqi Master</title>')
    .replace(
      'content="Xiangqi — a calm, minimal offline Chinese Chess game against a 6-level AI with move evaluation, endgame setup, and PGN/FEN support."',
      'content="Xiangqi Master — offline Chinese Chess powered by a Grandmaster-strength Pikafish WASM + CC0 NNUE engine with MultiPV evaluation, endgame setup, and PGN/FEN."'
    )
    .replaceAll('https://peterkuo.github.io/xiangqi/', 'https://peterkuo.github.io/xiangqi-master/')
    .replace('download="xiangqi.html"', 'download="xiangqi-master.html"')
    .replace('data-text="appTitle">Xiangqi</strong>', 'data-text="appTitle">Xiangqi Master</strong>')
    .replace('  <script defer src="./ai.js"></script>', '  <script defer src="./lite-ai.js"></script>\n  <script defer src="./ai.js"></script>')
    .replace('© 2026 TaiOne · MIT License', '© 2026 TaiOne · GNU GPL-3.0-or-later (Engine: GPL-3.0 · NNUE: CC0 1.0)');
  writeFileSync(resolve(root, 'index.html'), html);

  // Sync locales.js from ../xiangqi and apply Xiangqi Master overrides
  const req = createRequire(import.meta.url);
  const srcLocalesPath = resolve(sourceApp, 'locales.js');
  delete req.cache[srcLocalesPath];
  const { messages } = req(srcLocalesPath);
  const merged = {};
  for (const [code, base] of Object.entries(messages)) {
    const ov = MASTER_LOCALE_OVERRIDES[code] || {};
    merged[code] = { ...base, ...ov };
    if (!ov.helpLevels && merged[code].helpLevels) {
      merged[code].helpLevels += '<br><strong>License:</strong> GNU GPL-3.0-or-later (KuihuaFish WASM) · NNUE: CC0 1.0 Public Domain (unlike other MIT-licensed TaiOne apps).';
    }
  }
  const tail = readFileSync(srcLocalesPath, 'utf8')
    .replaceAll('\r\n', '\n')
    .split('\nfunction matchLanguage')[1];
  writeFileSync(resolve(root, 'locales.js'), `'use strict';\n\nconst messages = ${JSON.stringify(merged, null, 2)};\n\nfunction matchLanguage${tail}`);

  console.log('Synced UI from ../xiangqi -> xiangqi-master (engine.js, lite-ai.js, app.js, style.css, qr.js, index.html, locales.js).');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) syncUi();
