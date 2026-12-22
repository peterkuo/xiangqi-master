# 權利與第三方聲明｜xiangqi-master（象棋大師）

- **專案授權（專案例外）**：本專案因整合 GPL-3.0 象棋引擎 KuihuaFish（Pikafish 改良版），整體依 **GNU General Public License v3.0 or later（GPL-3.0-or-later）** 散布，完整條文見根目錄 [LICENSE](../LICENSE)（與 `vendor/kuihuafish/COPYING.md` 一致）。
- **UI 與共用規則層**：單向同步自同層輕量版 `../xiangqi`（原創 MIT 程式碼），依相容條款併入本 GPL-3.0 作品。
- **第三方元件**：
  1. **KuihuaFish（`vendor/kuihuafish/kuihuafish.js`, `kuihuafish.wasm`）**：來自 npm 套件 `xiaokuihua-engine-xiangqi` 1.0.1（改自 Pikafish 2026-09-06，原著作者 the Pikafish developers），依 **GPL-3.0-or-later** 授權使用，完整來源與建置紀錄保留於 `vendor/kuihuafish/SOURCE.md` 與 `COPYING.md`。
  2. **Xiangqi NNUE 權重（`vendor/kuihuafish/xiangqi-net.data`）**：為 `xiangqi-c07e94a5c7cb.nnue`（gzip 壓縮，SHA-256 記錄於 `vendor/kuihuafish/NNUE-LICENSE.md`），由 Pikafish 開發團隊訓練、依 **CC0 1.0 Public Domain** 釋出（可自由使用與再散布）。
  3. **`qr.js`**：取自 `@paulmillr/qr` 0.3.0 的 QR 編碼部分，依 **MIT License** 使用（Copyright © 2023 Paul Miller）。
- **TaiOne 筆名商標**：依共用規範 `legal.md` 沿用既有查核紀錄。
- **隱私與統計**：僅在正式站 `https://peterkuo.github.io/xiangqi-master/` 連線開啟時以共用 GoatCounter 統計單純頁面瀏覽，不傳送殘局、棋譜或網址片段。
