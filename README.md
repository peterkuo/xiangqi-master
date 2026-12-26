# Xiangqi Master

> **License Notice:** Unlike TaiOne's other web apps (which use the permissive MIT License, including lightweight [Xiangqi](https://github.com/peterkuo/xiangqi)), **Xiangqi Master** is licensed under the **GNU General Public License v3.0 or later (GPL-3.0-or-later)** because it embeds the **KuihuaFish** (Pikafish-derived) WebAssembly engine. The bundled Fairy-Stockfish Xiangqi NNUE network (`xiangqi-c07e94a5c7cb.nnue`) is **CC0 1.0 Public Domain**. If you need an MIT-licensed Chinese Chess web app, please use [xiangqi](https://github.com/peterkuo/xiangqi).

Grandmaster-strength offline Chinese Chess (Xiangqi) powered by **KuihuaFish** (modified Pikafish compiled to single-threaded WebAssembly + SIMD) with the **CC0 Fairy-Stockfish Xiangqi NNUE** network.

- **6 levels (calibrated L1–L5 + Level 6 Grandmaster NNUE)**: beginner-friendly Lv.2 default with calibrated L1–L5 tiers, plus full-strength Level 6 Pikafish WASM + CC0 NNUE mode (KuihuaFish single-threaded WASM + SIMD). Actual search depth and playing strength depend on device CPU speed, WASM SIMD support, and allocated thinking time.
- **Native MultiPV + WDL evaluation**: streams progressive deep evaluation arrows with calibrated win-rate percentages, plus single-piece `searchmoves` analysis.
- **Shared calm wood UI**: synced one-way from [xiangqi](../xiangqi) — undo/redo, swap sides, endgame setup, photo-to-FEN helper, PGN/FEN export & import, textbook board PNG sharing, and offline endgame QR codes.
- **Works 100% offline**: single-threaded WASM (no COOP/COEP headers required) cached via Service Worker, or saved as a single portable HTML file (`Ctrl+S` / `⌘S`, ~7.2 MB with embedded gzipped WASM + CC0 NNUE and full GPL-3.0 license text).

## Local Development

```powershell
node tools/sync-ui.mjs
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs tests/xiangqi-master.test.mjs
node tools/preview.mjs 4174
```

## License

- **Application & KuihuaFish WASM Engine**: **GNU General Public License v3.0 or later (GPL-3.0-or-later)** — see [LICENSE](LICENSE), [vendor/kuihuafish/COPYING.md](vendor/kuihuafish/COPYING.md), [vendor/kuihuafish/SOURCE.md](vendor/kuihuafish/SOURCE.md), and [docs/RIGHTS.md](docs/RIGHTS.md).
- **Bundled NNUE Network (`xiangqi-c07e94a5c7cb.nnue`)**: **CC0 1.0 Public Domain** — see [vendor/kuihuafish/NNUE-LICENSE.md](vendor/kuihuafish/NNUE-LICENSE.md).
- **Why this differs from other TaiOne projects**: Most TaiOne web apps are MIT-licensed; this edition is strictly GPL-3.0-or-later to comply with Pikafish / KuihuaFish copyleft licensing. UI code is synced one-way only (`xiangqi` MIT → `xiangqi-master` GPL-3.0).

I write under the pen name TaiOne, which sounds like Taiwan. I hope these little tools bring Taiwan a little closer to your heart.
