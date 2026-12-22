# 專案交接｜xiangqi-master（象棋大師）

## 目標與使用情境
- 提供與輕量版 `xiangqi` 一致的無印木盤操作體驗，但底層升級為特級大師級單執行緒 WASM 引擎（KuihuaFish：Pikafish 2026-09-06 改良版 + CC0 1.0 Xiangqi NNUE）。
- 支援 `Ctrl+S` / `⌘S` 單檔離線遊玩（內嵌 gzip 壓縮 WASM + CC0 NNUE，總檔約 7 MB，免 `SharedArrayBuffer` / COOP / COEP）。

## 單向同步機制
- 介面與規則一律維護在 `../xiangqi`（MIT），於本專案執行 `node tools/sync-ui.mjs` 即可單向同步 `engine.js`、`app.js`、`style.css`、`qr.js`、`index.html`、`locales.js`、`tools/icons.mjs`，保留本專案獨立的 `ai.js`、`config.js`、`vendor/kuihuafish/`、`LICENSE (GPL-3.0)` 與 `sw.js`。

## 後續待辦
- 本機預覽與 `offline.html` 實測完成後，待使用者確認是否本機 Git 存檔與發布至 `peterkuo/xiangqi-master` 並收錄至 `webApps`。
- 方案 2（本機離線拍照辨識：點棋盤四角拉正 + 輕量 ONNX 模型）留待後續另行規劃。
