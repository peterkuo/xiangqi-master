# 專案交接｜xiangqi-master（象棋大師）

> 家族共通規則與踩坑請見 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)；本專案專屬決策與坑點見 [KNOWLEDGE.md](./KNOWLEDGE.md)。

## 目前狀態（v008）
- **授權**：**GNU GPL-3.0-or-later**（專案例外：內建 KuihuaFish 單執行緒 WASM + CC0 1.0 Xiangqi NNUE）。
- **正式站**：`https://peterkuo.github.io/xiangqi-master/`（Repo：`peterkuo/xiangqi-master`）。
- **歷史封存**：已封存 `v001`（`634faca`）與 `v003`（`ad6fe6a`）於 `history/`。
- **本輪更新（v008，2026-12-27 — 長將不變作負規則與 AI 避長將修正，同步修繕上游 `../xiangqi` v010）**：
  - **規則引擎（`engine.js`）**：`getGameStatus()` 新增 `historyChecks` 參數，當局面第 3 次重複時回溯兩輪循環，單方連續將軍直接判「長將判負」（`reason: 'perpetualCheck'`, `winner: 應將方`）；雙方互將或一般重複維持判和棋。
  - **雙引擎避長將**：`lite-ai.js`（L1–L5）將造成第 3 次重複之將軍步於根節點與搜尋樹改判敗局分（不再給 `0` 和棋分）；`ai.js`（L6 與 MultiPV 評估）改送完整 `position fen <startFen> moves ...` 讓 KuihuaFish（Pikafish WASM）原生識別歷史重複與象棋長將判負規則。
  - **UI、18 語系與驗收**：`app.js` 同步追蹤 `historyChecks` 與傳遞 `startFen`/`historyMoves`，18 語系補齊 `winPerpetual`/`losePerpetual`/`redWinsPerpetual`/`blackWinsPerpetual`，重建 `offline.html`（v008），通過 24/24 測試（含 L4 與 L6 WASM 避長將回歸）、`stability-lint` 0 error 與 `stability-smoke` 8/8 gates。
- **前輪更新（v007 — Wave 2 對齊 `TWO-PLAYER-GAME-SPEC.md` v2＋`R163` 護眼配色，原地保留 Pikafish/NNUE 引擎與 R106 修正）**：
  - **手機 `390×844` 5 層 Flex 直列**：重構直向 `main` 為 Flex（`.topbar` 單行 `≤ 52px`、窄螢幕隱藏版本號與模式徽章、`.status-bar` 單行 `28px`、`.board-stage` 移至 `#moveLog` 上方且 `flex: 0 0 auto`、`#moveLog` 獨佔彈性區、`#playBar button` 硬鎖 `46–56px`），橫向維持左欄滿版棋盤＋右欄 `18.5rem` Grid（`#evalBar` 垂直 `12px` 細條置於棋盤左緣）；同步補 `.menu-stack`/`.newgame-opts` `grid-template-columns: minmax(0, 1fr)` 清除 `R170` lint 警告。
  - **`R163` 護眼背景與功能區配色**：於「？」偏好設定新增 6 組校準色票（暖米白／羊皮紙／豆沙綠／霧藍冷灰／書房深茶木／深夜炭墨）與自訂 `<input type="color">`（WCAG 相對亮度推導 `--surface`/`--btn`/`--line`/`--ink`/`--red` 及語意徽章），持久化至 `prefs`、深色同步微降棋盤亮度濾鏡，並附 18 語系 `evalBasisNote` 說明。
  - **`v2` 體驗升級（保留 `ai.js`/`vendor/` 零更動）**：新增 `#evalBar` 細長勝率條與 `#evalBtn`/`#studyEvalBtn` 脈衝思考圓點、`#reviewStrip` 賽後手動掃描 3 大失誤覆盤（序列呼叫 WASM 評估、繪製迷你勝率曲線並寫入本機 `mistakes` 錯題本）、`boardSvg` 雙模式指標拖曳（觸控上偏 `30px`＋`touch-action: none`）、猜招 `±3%` 好手同認＋錯題記錄、分享挑戰題 `#challenge=1`（不破梗進猜招，沿用 `studyEvalPausedByGuess`）及線上認輸 3 秒二次確認（`R099`）。
  - **18 語系與離線單檔**：補齊 19 個 v2＋R163 語系鍵（18 語系全通過無禁詞測試），重建 `offline.html`（v007）。
- **前輪更新（v006 — 依共通規範提案 `R106` 進行全面體檢與修繕）**：
  - **(1) 猜招防洩題＋兩段式提示**：進入猜招自動暫停並隱藏 AI 評估箭頭與 `#statusMeta` 勝率、鎖定 `#studyEvalBtn`（退出猜招／點擊「從這步開打」接手／切換別局時自動恢復先前評估狀態）；`.study-pills` 新增 `#studyGuessHintBtn`（「💡 提示」），第 1 下標示起點棋子虛線圈（`data-hint-stage="origin"`），第 2 下顯示正解虛線箭頭（`data-hint-stage="arrow"`），使用提示另計 `studyGuessHints` 次數且不計入純命中率 `hits/tries`（不灌水）。
  - **(2) 內建歷史經典名局完整性**：已核對 `classics.js` 全數 100 局（15 古譜佈局與排局殘局、25 現代開局、30 殺法題、15 陷阱飛刀、15 殘局定式），皆屬佈局／開局／殺法／排局殘局而非中局截斷之真實實戰對局，且經 `XiangqiEngine` 驗證 100% 合法步與 30 題殺法全數紅勝終局（**原本已符合**，並已補入自動化測試守門）。
  - **(3) 棋譜編號一致性與 (4) 誠實引擎棋力宣稱（18 語系＋README）**：核對棋譜晶片（`1. 炮二平五`…）、狀態列 `moveCount`（`第 {n} 手`）與名局列表步數單位（`步` / `moves`）一致且全 18 語系無 `Pure-JS` 殘留；移除 `README.md` 與 `locales.js`（`en`/`zh-TW`/`zh-CN`）中未換算的 `3000+ ELO` 宣稱，並清除其餘 15 語系殘留英文舊句（`"Search adapts to your device speed"`），統一改以全 18 語系誠實說明「Pikafish WASM + CC0 NNUE 全力模式（搜尋深度與表現依裝置 CPU、WASM SIMD 與思考時間而異）」。
  - **(5) 新手友善預設難度 Lv.2**：調整 `config.js` 與 `app.js` 預設難度為 `2`（保留 `localStorage` 記住使用者上次選擇）。
  - **自動化測試與離線單檔**：`tests/xiangqi-master.test.mjs` 新增 R106 5 大項目測試並重建 `offline.html`（v006）。
  - **待同步提醒**：本輪修正尚未同步回上游 `../xiangqi`（單向同步方向仍應先將本輪與 v004/v005 通用 UI/安全修正吸收至 `../xiangqi` 再執行 `sync-ui.mjs`）。
- **前輪更新（v005 — 依 `docs/REVIEW.md` Top 3 旗艦打磨）**：
  - **評估深度／載入態／紅方勝率現身狀態列**：`app.js` 新增 `formatEvalMeta()` 接線至 `#statusMeta`，開啟「◎ 評估」冷啟動時即時顯示 `NNUE 載入中…`，串流搜尋顯示 `NNUE d{depth}… · 紅方 {winPct}%`，完成後定格顯示 `NNUE d{depth} · 紅方 {winPct}%`（打譜模式同步顯示於步數旁，L6 特級大師思考時亦顯示 `NNUE 載入中…`）。
  - **主畫面 80/20 減重**：將低頻 `#language` 語系選單自頂欄 `.top-controls` 移入 `#helpDialog` `.prefs-box`；將原本於 `#playBar` 彈出且無標籤的 `#evalSelfSelect`／`#evalOpponentSelect` 移入 `#helpDialog` `.prefs-box` 並附上清楚文字標籤（`#evalOpponentSelect` 支援 `auto` 跟隨目前對手）；將 Siri 捷徑與自動化收合進 `<details id="shortcutsDetails">`。
  - **凸顯特級大師 NNUE、分享收斂與死碼清理**：`#levelSelect` 第 6 級明確標示 `★ 6. 特級大師 (NNUE)`；將原雙層彈窗 `#qrDialog` 併入 `#notationDialog` 內嵌 `#inlineQrPanel` 並強化主分享按鈕視覺層級；對弈模式新增桌面單鍵快捷鍵 `Z`（悔棋）／`Y`（重做）／`E`（開關評估）；修正 `renderBoardPngFile()` 頁尾文字色碼對齊 `--muted`（`#5f584d`）；清除 `app.js` 未接線死綁定（`startupModeSelect`、`saveStartupBtn`、`evalToggleBtn`、`evalOpponentPrefSelect`、`pvpAssistCapSelect`、`pvpMidCap`）與 `style.css` 廢棄的 `.hold-confirm-btn`／`.eval-mini-sel` 規則。
  - **離線單檔重建**：已以 `node tools/offline.mjs` 重建 `offline.html`（v005）。
- **前輪更新（v004 — R2 規範升級、UI 打磨與 CI）**：
  - **四層知識庫**：升級 `docs/KNOWLEDGE.md` 為四層黃金結構（≤ 150 行），補齊技術真相與踩坑紀錄。
  - **穩健性底線**：`localStorage` 讀寫全數 `try/catch` 並加上 `schemaVersion: 1`（損毀 JSON 安全降級不白屏）；新增全域 `error` / `unhandledrejection` 逃生列（18 語系，「重設設定」與 `history.go(0)`「重新載入」自救按鈕，避開 `location.reload` 與裸 `localStorage` 靜態限制）；確認零外部執行期 CDN 依賴（僅線上 P2P 連線時連 PeerJS signaling）。
  - **系列一致性與 UI/UX 打磨**：
    - 補齊 CSS Tokens `--radius: 12px`、`--tap-min: 44px`、`@media (prefers-reduced-motion: reduce)`。
    - 調深 `--muted` 為 `#5f584d`（通過 WCAG AA：`--btn` 5.43 / `--bg` 6.22 / `--surface` 6.67）。
    - 修正未定義 `var(--panel)` Bug → `var(--surface)`（`.pvp-banner` 與 `.pvp-code-input` 不再透明）。
    - 升級主要按鈕與頂欄控制至 `≥ 44×44px`，桌面橫向側欄放寬至 `18.5rem` 以免擠壓 `#levelSelect`。
    - 統一微互動：`#appToast` 調整為 `1.8s` 平滑淡出不擠動版面（連點不截斷）；新增 `@media (hover: hover)` 柔和懸停回饋；補齊全域 `?` 開說明與 `Esc` 關最上層彈窗（`Ctrl/⌘+S` 下載離線單檔維持不變）。
    - 補齊 Open Graph meta（`og:type`、`og:title`、`og:description`、`og:url`）與 `#quickShareBtn` `aria-haspopup="dialog"`。
    - R053 分享：維持象棋憲法右上角獨立彎箭頭 `#quickShareBtn`（開啟含圖文連結 `navigator.share`、降級複製乾淨正式網址、QR Code 與 1.8s Toast 之分享彈窗）。
  - **CI 與煙霧測試**：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（靜態＋引擎測試、Playwright 桌面 `1280×800`／手機 `390×844` 無頭測試與 Pages 探活）。

## 單向同步機制（嚴禁反向覆蓋 `../xiangqi`）
- 提醒：本輪 R2 升級直接套用於 `xiangqi-master`（未修改 `../xiangqi`）。未來若要再次執行 `node tools/sync-ui.mjs`，**請先確認上游 `../xiangqi` 已同步納入上述 R2 修正**，避免覆蓋倒退。
```powershell
node tools/offline.mjs
node --test tools/verify.mjs tests/xiangqi-master.test.mjs
node tools/preview.mjs 4174
```

## 已驗收項目
- `node --test tools/verify.mjs tests/xiangqi-master.test.mjs`：**23/23 PASS**（含 R106 Lv.2 預設與記憶、100 局名局庫 100% 合法步＋殺法紅勝終局驗證、18 語系與 README 誠實引擎宣稱無 ELO/Pure-JS、猜招防洩題＋兩段式提示結構、L1–L5 輕量 AI、KuihuaFish WASM + NNUE L6/MultiPV/searchmoves、18 語系、`offline.html` 完整性與 `history/v003.html` 隔離驗證）。
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs xiangqi-master`：**0 error(s), 0 warn(s)**。
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs xiangqi-master`：**5/5 gates PASS**。
- 無頭瀏覽器（Edge CDP）實測 R106 互動流程：驗證首次預設 Lv.2 與重整記憶、猜招自動暫停／隱藏 NNUE 評估並鎖定評估鈕、兩段式提示（起點虛線圈→正解虛線箭頭）與純命中率不灌水、退出猜招／從這步開打／切換名局自動恢復評估，以及手機 `390×844` 0px 水平溢出。
- 本輪修改已於本機完成驗收並重建 `offline.html`（v006），已獲使用者授權 `git & gh` 提交、推送至 `origin/main` 並投遞 `directory-queue` 同步公開清單。
