# 專案知識庫｜xiangqi-master（象棋大師）

> 最後更新：2026-12-24
> 跨棋種共通憲法、UI/RWD、L1–L6 校準 SOP 與共用踩坑已集中於 [KNOWLEDGE-TWO-PLAYER.md](../../webapp-kit/docs/KNOWLEDGE-TWO-PLAYER.md)，本檔僅保留 **xiangqi-master 專案獨有** 決策與坑點。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🏛️ 第一層：專案憲法原則（不可動底線）

1. **GPL-3.0-or-later 專案例外授權**：因內嵌 KuihuaFish（Pikafish 改良版單執行緒 WASM）與 CC0 1.0 Xiangqi NNUE，本專案採 `GPL-3.0-or-later`；與上游 `../xiangqi`（MIT）嚴格維持單向同步（`../xiangqi` → 本專案）。
2. **L1–L5 輕量秒回、L6 與評估全火力 NNUE**：L1–L5 由 `sync-ui.mjs` 自 `../xiangqi/ai.js` 同步為 `lite-ai.js`（零冷啟動、與輕量版體感 100% 一致）；L6「特級大師」與「◎ 評估」100% 跑 KuihuaFish NNUE WASM。

## ⭐ 第二層：核心重點與現行決策

- **單檔離線 `offline.html`**：內嵌 gzip 壓縮 WASM + CC0 NNUE（約 7 MB），不依賴 `SharedArrayBuffer` / COOP / COEP，支援 `file://` 直接開玩。
- **預覽與快取清單同步**：新增 `lite-ai.js` 後已同步加入 `tools/preview.mjs` allowlist、`index.html`、`sw.js` 與 `tools/offline.mjs`，避免區網預覽 404 或離線缺檔。

## 📥 第三層：近期討論收件區（待壓縮）

（目前清空）
