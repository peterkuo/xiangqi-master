# 專案交接｜xiangqi-master（象棋大師）

> 家族共通規則與踩坑請見 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md) 與 [TWO-PLAYER-GAME-SPEC.md](../../webapp-kit/docs/TWO-PLAYER-GAME-SPEC.md)。

## 目前狀態（v003）
- **授權**：**GNU GPL-3.0-or-later**（專案例外：內建 KuihuaFish 單執行緒 WASM + CC0 1.0 Xiangqi NNUE）。
- **正式站**：`https://peterkuo.github.io/xiangqi-master/`（Repo：`peterkuo/xiangqi-master`）。
- **近期更新（v003）**：
  - 透過 `tools/sync-ui.mjs` 移植 `../xiangqi` 校準後的 L1–L5 輕量引擎至 `lite-ai.js`（零冷啟動秒回應、體感與輕量版一致）；L6「特級大師」與「◎ 評估」維持 100% KuihuaFish NNUE WASM。
  - 更新 `tools/preview.mjs` 允許 `lite-ai.js`、`sw.js` 快取清單與 `offline.html`（內嵌 gzip WASM + NNUE，免 `SharedArrayBuffer` / COOP / COEP）。

## 單向同步機制（嚴禁反向覆蓋 `../xiangqi`）
- 介面、規則與 L1–L5 輕量 AI 統一維護於 `../xiangqi`（MIT），於本專案執行：
```powershell
node tools/sync-ui.mjs
node tools/offline.mjs
node --test tools/verify.mjs tests/xiangqi-master.test.mjs
node tools/preview.mjs
```
- `sync-ui.mjs` 單向同步 `engine.js`、`app.js`、`style.css`、`qr.js`、`classics.js`、`pvp.js`、`locales.js`、`lite-ai.js`（源自 `../xiangqi/ai.js` 改名防衝突），保留本專案獨立 `ai.js`、`config.js`、`vendor/kuihuafish/`、`LICENSE` 與 `sw.js`。

## 已驗收項目
- `tools/verify.mjs`：16/16 PASS；`tests/xiangqi-master.test.mjs` 通過；`preview.mjs` 區網與 `offline.html` 單檔皆已驗證。
