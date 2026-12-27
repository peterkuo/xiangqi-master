# 專案知識庫｜xiangqi-master（象棋大師）

> 最後壓縮日期：2026-12-25
> 本檔為 `xiangqi-master` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；≤ 150 行）。跨棋種共通憲法、L1–L6 校準與共用踩坑見 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)。

## ⚠️ 待裁決衝突／待確認是否過時

- **待協調（R2 直改與單向同步）**：`v004` 的 R2 規範升級與 UI 打磨直接套用於本專案（本輪未動 `../xiangqi`）。日後若要執行 `node tools/sync-ui.mjs`，**須先確認 `../xiangqi` 已同步吸收** `style.css` Tokens／對比／`--surface` 修正、`app.js` `schemaVersion`／錯誤逃生／1.8s Toast／`?`+`Esc` 快捷鍵與 `index.html` OG tags，以免覆蓋倒退。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 提供 **100% 離線、秒開、對標人類天花板（3000+ ELO）** 的特級大師級象棋 Web App，同時維持與輕量版 `xiangqi` 一致的平靜木紋介面與完整二人對戰體驗。

### 🏛️ 不可動憲法原則
1. **GPL-3.0-or-later 專案例外授權**：因內嵌 KuihuaFish（Pikafish 改良版單執行緒 WASM）與 CC0 1.0 Xiangqi NNUE，本專案採 `GPL-3.0-or-later`；與上游 `../xiangqi`（MIT）嚴格維持單向同步（`../xiangqi` → 本專案），嚴禁反向複製。
2. **L1–L5 輕量秒回、L6 與評估全火力 NNUE**：L1–L5 承繼校準輕量版 `lite-ai.js`（零冷啟動、體感一致）；L6「特級大師」與「◎ 評估」100% 跑 KuihuaFish NNUE WASM。
3. **象棋母版功能不打折**：名局打譜、擺殘局、PGN/FEN 存讀、二人對戰（同機／P2P＋8 人觀戰）、悔棋鐵律（電腦隨時同意／真人同意制）、獨立彎箭頭分享彈窗與 QR 皆須完整保留。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- （沿用 `TWO-PLAYER-GAME-SPEC.md` 核心定位：「我們提供，使用者可以不用；我們有了不提供，想要的使用者就覺得不貼心。一致的棋類體驗是重要的。」）

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-23`｜**單檔 `offline.html` 約 7.2 MB**｜為支援 `file://` 零網路離線玩特級大師引擎，將 gzip 壓縮的 WASM 與 CC0 NNUE 以 Base64 內嵌，並透過瀏覽器 `DecompressionStream('gzip')` + Blob Web Worker 啟動；優點是免 `SharedArrayBuffer` / COOP / COEP，代價是單檔體積約 7 MB（`tests/xiangqi-master.test.mjs` 守住 5–10 MB 上下限）。
- `2026-12-25`｜**`history.mjs` 與 `verify.mjs` 靜態隔離鐵律**｜封存腳本會用正則自動加上 `archive:xiangqi-master:vXXX:` 前綴並拒絕非白名單語法，因此 `app.js` 內**只能**直接呼叫 `localStorage.getItem/setItem/removeItem`（連註解都不可出現裸字 `localStorage`），且 `offline.html` 內禁止 `location.reload`（錯誤逃生按鈕改用 `history.go(0)`）。
- `2026-12-25`｜**零 CDN 依賴與線上 P2P 邊界**｜單機對弈、打譜、殘局、評估、QR 與離線單檔 100% 零外部請求；唯獨「線上雙人 P2P」連線時需連往 PeerJS signaling WebSocket（`wss://0.peerjs.com/peerjs`），斷線絕不影響單機使用。
- `2026-12-25`｜**GitHub Pages 部署與 CI 分工**｜新增 `.github/workflows/verify.yml`（跑靜態＋引擎測試、`tools/smoke.mjs` 桌面／手機無頭檢查與上線後 Pages 探活）；`history/vXXX.html` 每次發版封存前一公開版（約 7 MB／版），長期若 Repo 體積成長可再評估封存策略。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-25`｜**R2 規範升級與系列一致性（v004）**｜補齊 `--radius: 12px`、`--tap-min: 44px`、`@media (prefers-reduced-motion: reduce)`、Open Graph meta、`schemaVersion: 1` 安全儲存、全域錯誤逃生條（18 語系、`history.go(0)` 重載＋逐鍵清除設定）、`1.8s` 淡出 `#appToast`、`?` 開說明與 `Esc` 關最上層彈窗；R053 分享維持象棋憲法右上角獨立彎箭頭 `#quickShareBtn` 開啟分享彈窗（含 `navigator.share` 圖文連結降級複製＋QR＋1.8s Toast）。
- `2026-12-25`｜**新增 `tools/smoke.mjs` 與 `.github/workflows/verify.yml`**｜CI 實際執行 `node --test tools/verify.mjs tests/xiangqi-master.test.mjs` ＋ Playwright 桌面／手機煙霧測試（驗證 0 overflow、`#boardSvg`/`#quickShareBtn`/`#help` 可見）。
- `2026-12-24`｜**預覽與快取清單同步**｜新增 `lite-ai.js` 後已同步加入 `tools/preview.mjs` allowlist、`index.html`、`sw.js` 與 `tools/offline.mjs`。

### 踩坑與解法（防重踩）
- `2026-12-25`｜**`var(--panel)` 未定義導致 PvP 橫幅與房號輸入框背景透明**｜`.pvp-banner` 與 `.pvp-code-input` 原寫 `background: var(--panel)`，已改為 `var(--surface)`（實測 `rgb(251, 249, 243)`）。
- `2026-12-25`｜**`--muted` 在 `--btn` 上對比度不足 4.5:1**｜原 `#6c655a` 對 `#e7e2d5` 僅 `4.45:1`（未達 WCAG AA），調深為 `#5f584d` 後對 `--btn`/`--bg`/`--surface` 分別達 `5.43` / `6.22` / `6.67`。
- `2026-12-25`｜**桌面側欄 `17rem` 在 44px 按鍵下偏擠**｜將 `#quickShareBtn` / `#help` 升至 `44×44px` 後，`#levelSelect` 僅剩 `99px`；調整桌面橫向側欄至 `18.5rem`（並同步更新 `main` `max-width` 算式），不影響棋盤高度與視窗置中。
- `2026-12-25`｜**`verify.mjs` 禁止 `location.reload`、`history.mjs` 禁止裸 `localStorage`**｜全域錯誤逃生列改用 `history.go(0)` 並逐一呼叫 `localStorage.removeItem(STATE_KEY/PREFS_KEY/LANG_KEY)`，順利通過全部 19 項測試與 `v003` 封存。

## 📥 第四層：近期討論收件區（待壓縮）

- `2026-12-27`｜**長將不變作負規則與 AI 避長將修正（v008，同步上游 `../xiangqi` v010）**：依使用者實戰截圖回報，修正象棋單方長將 3 次重複誤判和棋問題（選項 A 標準規則）：`engine.js` 以 `historyChecks` 回溯兩輪循環判 `perpetualCheck`（長將方判負，雙方互將或一般重複維持判和）；`lite-ai.js`（L1–L5）將長將第 3 次重複判為敗局分、`ai.js`（L6＋評估）改傳 `position fen <startFen> moves ...` 啟用 Pikafish 原生重複／長將規則；補齊 18 語系長將勝敗文案與 L4/L6 回歸測試。
- `2026-12-26`｜**R106 全面體檢修繕（v006）**：
  - 預設難度由 Lv.4 下調為新手友善 Lv.2（`config.js` `defaultLevel: 2`，保留 `localStorage` 記憶）；
  - 猜招新增防洩題鎖定（`studyEvalPausedByGuess` 暫停並隱藏 AI 評估與 `#statusMeta` 勝率、鎖定 `#studyEvalBtn`，於退出猜招／從這步開打／換局時自動恢復）與兩段式「💡 提示」（起點虛線圈 `origin` → 正解虛線箭頭 `arrow`，另計 `studyGuessHints` 不灌水純命中率）；
  - 核對 `classics.js` 全 100 局（古譜佈局／開局／飛刀／殺法／排局殘局）皆為 100% 合法步且無中局截斷之真實對局；
  - 移除 `3000+ ELO` 與其餘 15 語系殘留英文舊句，全 18 語系＋`README.md` 統一改以誠實 Pikafish WASM + CC0 NNUE 全力模式與裝置 CPU／WASM SIMD／時間變因表述。
- `2026-12-25`｜已封存 `v003`（`ad6fe6a`）至 `history/v003.html`，並發布 `v004`（R2 規範升級、UI/WCAG AA 打磨、CI 與煙霧測試全綠）。
