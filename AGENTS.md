# Xiangqi Master 專案規則

本專案沿用上層共用規範 `../webapp-kit/AGENTS.md`（備援快照見 `docs/WEBAPP-RULES.md`），並記錄下列專案例外。

## 專案例外與架構分工

- **授權例外（GPL-3.0）**：因整合開源單執行緒 WASM 象棋引擎 KuihuaFish（Pikafish 改良版，GPL-3.0-or-later）與 CC0 1.0 NNUE 權重，本專案整體採 **GNU GPL-3.0-or-later**（見 `LICENSE` 與 `docs/RIGHTS.md`），不沿用共用庫預設的 MIT。
- **單向 UI 同步（`xiangqi` → `xiangqi-master`）**：
  - 共用介面、規則與互動（`engine.js`、`app.js`、`style.css`、`qr.js`、`index.html`、`locales.js`、`tools/icons.mjs`）一律先改在輕量 MIT 版 `../xiangqi`，再於本專案執行 `node tools/sync-ui.mjs` 單向同步。
  - **嚴禁**將本專案的任何 GPL-3.0 程式碼反向複製回 `../xiangqi`。
- **大型離線單檔（~7 MB）**：`tools/offline.mjs` 將 gzip 壓縮的 WASM 與 CC0 NNUE 權重以 Base64 內嵌進 `offline.html`，於 `file://` 透過瀏覽器內建 `DecompressionStream('gzip')` 與 Blob Web Worker 零網路啟動。

## 常用指令

```powershell
node tools/sync-ui.mjs
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs tests/xiangqi-master.test.mjs
node tools/preview.mjs 4174
```
