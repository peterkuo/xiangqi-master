# 專案交接｜xiangqi-master（象棋大師）

> 家族共通規則與踩坑請見 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)；本專案專屬決策與坑點見 [KNOWLEDGE.md](./KNOWLEDGE.md)。

## 目前狀態（v005）
- **授權**：**GNU GPL-3.0-or-later**（專案例外：內建 KuihuaFish 單執行緒 WASM + CC0 1.0 Xiangqi NNUE）。
- **正式站**：`https://peterkuo.github.io/xiangqi-master/`（Repo：`peterkuo/xiangqi-master`）。
- **歷史封存**：已封存 `v001`（`634faca`）與 `v003`（`ad6fe6a`）於 `history/`。
- **本輪更新（v005 — 依 `docs/REVIEW.md` Top 3 旗艦打磨）**：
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
- `node --test tools/verify.mjs tests/xiangqi-master.test.mjs`：**19/19 PASS**（含 L1–L5 輕量 AI、KuihuaFish WASM + NNUE L6/MultiPV/searchmoves、18 語系、`offline.html` 完整性與 `history/v003.html` 隔離驗證）。
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs xiangqi-master`：**0 error(s), 0 warn(s)**。
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs xiangqi-master`：**5/5 gates PASS**。
- `webApps` 公開清單留待協調者統一批次同步（已於本輪更新至 `v005`）。
