# 產品評審團審查意見：`xiangqi-master`

> 修繕進度：已於 v005 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**84 / 100**（🟡 75-89 堪用待打磨）｜美學 86 · 介面合理性 81 · 極簡 76 · 傳播 84 · 護城河 89
> 一句總評：內藏 3000+ ELO NNUE 大殺器與教科書級盤面工藝，卻讓預設 Lv.4 跑輕量 JS、評估時無深度回饋且把設定下拉塞進主畫面。

---

## 1. 一句總評與五維短評

> **一句總評**：內藏 3000+ ELO NNUE 大殺器與教科書級盤面工藝，卻在首屏讓預設 Lv.4 跑輕量 JS、開啟「◎ 評估」時缺乏深度／載入回饋，還把無標籤的假設棋力下拉塞進主操作列。

| 評審維度 | 分數 | 一句短評 |
| --- | :---: | --- |
| 🎨 美學 (`aesthetics`) | **86** | 暖紙木紋、楷體棋子、無碰撞 MultiPV 箭頭與去標記 PNG 質感極佳，但手機頂欄換行且彈出式下拉偏工程感。 |
| 🖐️ 介面合理性 (`ux_ergonomics`) | **81** | 單手熱區與棋譜跳轉流暢，但 `evalDepth`／`evalRunning` 未顯示造成 WASM 冷啟動空等，且 `#evalSelfSelect` 無標籤。 |
| ✂️ 極簡 (`kiss_minimalism`) | **76** | 主動線仍算聚焦，但 `#language` 常駐頂欄、`#evalSlot` 彈出次級下拉、`#helpDialog` 混入 Siri 教學且殘留死碼。 |
| 🚀 傳播 (`virality`) | **84** | 獨立 `#quickShareBtn` 支援圖文 PNG、QR、打譜進度與 P2P 觀戰邀請，惟分享彈窗四卡並列且 QR 再疊一層 dialog。 |
| 🛡️ 差異化護城河 (`moat`) | **89** | 單執行緒 KuihuaFish WASM + CC0 NNUE 能在 `file://` 零網路全速運行，可惜預設 Lv.4 跑 `LiteAI` 藏住了王牌。 |

---

## 2. 七問直擊

### 1. 賣點是什麼？（誰在什麼情境下最受益？與同類重疊處？）
- **核心受眾與情境**：需要**完全離線、免安裝、對標人類天花板（3000+ ELO）**的象棋進階玩家、校隊／社團學員，以及想在通勤／無網路環境用電腦拆解殘局、打古譜（`classics.js` 內建 100 局名譜／殺法／飛刀／殘局）或用單檔 `offline.html` 隨身復盤的重度棋友。
- **與輕量版 `xiangqi` 的重疊與模糊點**：依 `ai.js`（第 13–20、289–291 行），**L1–L5 全部委派給純 JS 的 `LiteAI`（`lite-ai.js`）**，只有 **L6「特級大師」**與 **「◎ 評估」**才會真正喚醒 KuihuaFish WASM + NNUE。然而 `config.js` 把 `defaultLevel` 設為 `4`，且 `#levelSelect` 未區分輕量 JS 與 NNUE WASM。這導致多數玩家打開 *Xiangqi Master*、用預設難度下棋時，體感與輕量版幾乎完全重疊，第一時間感受不到「Master」真正的特級大師護城河。

### 2. 操作方式與介面配置合理、最佳化了嗎？
- **做得好的地方**：
  - 首屏 1 秒即可開局，無登入牆或教學遮罩；底部 `#playBar` 六鍵（悔棋／重做／換邊／評估／新局／模式）落在手機單手拇指熱區且全數維持 `min-height: 44px` 以上。
  - `#newGameQuickBtn` 先開 `#newGameDialog` 才重開局，防止誤觸清空；「棋譜列 `#moveLog`」支援點擊回顧任意一手並出現 `#resumeAiBtn`（「▶ 讓 AI 走這步」）；點擊 MultiPV 勝率膠囊（`[data-eval-to]`）可直接落子。
  - 同機雙人支援平板 `face` 對坐模式（自動將上方棋子旋轉 180°）。
- **明確扣分與卡點**：
  1. **NNUE 計算／冷啟動「無聲空等」**：`app.js` 雖宣告並更新 `evalDepth` 與 `evalRunning`（第 106–107、1188–1190 行），但 `updateStatusAndButtons()` **完全沒把它們渲染到 `#statusMeta` 或 `#evalBtn`**。首次點擊 `◎ 評估`（需解壓 `xiangqi-net.data` 與初始化 Blob Worker）或切換至 `ultra`（6.5 秒）時，`#evalBtn` 立刻變綠，但畫面上 1–2 秒內沒有任何深度或計算中提示，容易誤以為當機或沒反應。
  2. **手機端無標籤下拉突然冒出**：`style.css`（第 693–707 行）在手機直向開啟評估時，於 `#playBar` 最下方撐出第二排 `#evalSelfSelect`（`eval-open`）。由於只有滑鼠 `title` 提示而無可見文字標籤，手機玩家點擊 `◎ 評估` 後會突然看到底部多出一顆帶紅／黑框線的難度選單，不知道它代表「假設我方評估強度」。
  3. **桌面鍵盤流不對稱**：`study` 模式支援 `← / → / Home / End / Space`，全域支援 `?` 與 `Esc`，但桌面「對弈模式（`play`）」卻沒有 `Z`（悔棋）、`Y`（重做）、`E`（開關評估）等單鍵熱鍵，白白浪費桌面橫向佈局優勢。

### 3. KISS 了嗎？最簡了嗎？
- **5 秒直覺度**：棋盤與下棋動線 1 秒直覺；但主畫面上方與輔助設定仍有 80/20 減法空間：
  1. **頂欄 `.topbar` 擁擠**：`#language`（語系切換）屬於低頻一次性設定，卻常駐在 `.top-controls`（`max-width: 6.4rem`），導致 390px 手機上 `.title-group` 與 `.top-controls` 強制折成兩行，桌面側欄也必須為此撐寬、擠壓 `#levelSelect`。應收進 `#helpDialog` 的偏好設定區。
  2. **主畫面 `#evalSlot` 滲入低頻參數**：`#evalSelfSelect` 與 `#evalOpponentSelect` 屬於進階模擬參數（多數人開「◎ 評估」只想知道「這步幾％勝率、最強走法是什麼」），直接放在一級操作列會增加認知負擔，應移入 `#helpDialog` 的 `.prefs-box`（與「計算速度」同組）。
  3. **`#helpDialog` 過長且含工程／特定平台殘留**：單一說明彈窗混入三段式「Siri 捷徑與自動化」（含複製參數 URL，對非 iOS 桌面／Android 玩家是純干擾）、版本歷史、離線單檔下載與雙平台安裝教學；且 `app.js` 仍殘留未對應 HTML 元素的死綁定（`startupModeSelect`、`saveStartupBtn`、`evalToggleBtn`、`evalOpponentPrefSelect`、`pvpAssistCapSelect`），`style.css` 也殘留未使用的 `.hold-confirm-btn` 樣式。

### 4. 有達到預期的目標嗎？（宣稱 vs 實作落差）
- **核心技術與離線承諾 100% 兌現**：單執行緒 KuihuaFish WASM + CC0 NNUE、Blob Worker、`DecompressionStream('gzip')` 零網路 `file://` 單檔、MultiPV + WDL 勝率、`searchmoves` 單子分析、100 局名譜打譜／猜下一手、WebRTC P2P 雙人＋8 人觀戰、GPL-3.0 與隱私防線（`try/catch` + `schemaVersion: 1` + 18 語系錯誤逃生列）皆真實可跑且結構嚴謹。
- **體驗預期落差**：
  1. 「開局即感受大師引擎」的預期被 `defaultLevel: 4` 稀釋（L1–L5 皆為 `LiteAI`）。
  2. 「即時串流深度評估」的預期因 `evalDepth`／`evalRunning` 未接上 UI 而打折，使用者看不到引擎正在從第 4 層算到第 18 層的脈動。
  3. `index.html` 第 252 行註解寫著 `Hold-to-confirm when game in progress`，實際上僅靠對話框確認，未實作長按確認。

### 5. 有更好的做法嗎？（跳脫現狀的結構升級）
1. **在狀態列顯性化「大師引擎脈搏」**：當 `evalRunning` 或 `aiThinking`（Lv.6）運行時，於 `#statusMeta` 顯示即時狀態（如 `NNUE · d14…`／`計算中…`），結束後定格為 `NNUE · d18`，讓「特級大師級算力」成為看得到的爽感。
2. **將「特級大師（L6）」與「輕量分級（L1–L5）」在選單分組呈現，並提供「一鍵對弈 L6」亮點入口**：在 `#levelSelect` 用 `<optgroup>` 或標籤明示「模擬棋力（秒回）vs 特級大師 NNUE（3000+ ELO）」，讓玩家一眼知道該切哪裡體驗真正的大師引擎。
3. **重整 `#quickShareBtn` 分享彈窗層級**：把 `#qrDialog` 的 QR SVG 直接整合進 `#notationDialog` 的分享視圖內摺疊或置頂預覽，減少「點分享 → 再點 QR → 跳第二層 dialog」的雙層彈跳，並統一 `renderBoardPngFile` 頁尾色碼為 `#5f584d`（與 `--muted` AA 對比一致）。

---

## 3. 六大評審犀利點評

- 🎨 **美學與視覺總監**：棋盤木紋漸層、楷體字形、紅黑雙圈與去標記教科書 PNG 輸出已經達到精品水準；但手機端 `.topbar` 為了塞下 `#modeBadge`、`v004 by TaiOne`、`#levelSelect` 與 `#language` 被迫折行，破壞了頂部留白節奏。
- 🖐️ **互動與介面合理性審查員**：`evalDepth` 與 `evalRunning` 算好了卻沒畫上 `#statusMeta`，讓 WASM 冷啟動看起來像卡頓；手機開評估時底部突然長出無文字標籤的 `#evalSelfSelect`，觸控裝置完全沒有 hover `title` 可看，必須立刻改善。
- ✂️ **80/20 減法極簡師**：把「語系 `#language`」請出主畫面頂欄、把「假設棋力 `#evalSelfSelect`/`#evalOpponentSelect`」請出 `#playBar`，再把 Siri 捷徑收進 `<details>`，主介面會瞬間清爽 30% 而不失任何專業功能。
- 🚀 **病毒傳播與分享顧問**：能一鍵產出無箭頭干擾的標準棋盤 PNG + 官站網址，還能切換「AI 回覆前」殘局考朋友，這對棋友群組傳播超殺；但分享面板同時攤開四張長卡又另外彈 `#qrDialog`，收斂成「1 個主按鈕（分享圖文連結）＋並排次要動作（複製連結／顯示 QR）」轉換率會更高。
- 😈 **魔鬼代言人**：你把專案命名為 *Xiangqi Master*、主打 Pikafish + NNUE，結果新用戶一進來玩預設 Lv.4 居然是在跟純 JS `LiteAI` 下棋——那他為什麼不直接用輕量版 `xiangqi`？若不從預設值或標示上突出 NNUE，很容易被誤認為只是比較肥大的換皮版。
- 🎯 **領域／目標族群專家**：象棋進階棋友最在乎的是「邊擺邊算」「單子 `searchmoves`」和「殘局對練」，這些功能本案全都做對了！如果能在複盤點擊走法或 `◎ 評估` 時，把當前盤面的 `winPct` 紅方勝率數字直接定在 `#statusMeta` 旁邊，棋友研究開局陷阱會爽度倍增。

> **評審團觀點衝突處**：🎯 **領域專家**讚賞 `#evalSelfSelect`／`#evalOpponentSelect` 讓教練能模擬「L3 對手會如何應對」；✂️ **減法極簡師**與 🖐️ **互動審查員**則反對把它們直接掛在主操作列 `#playBar` 上，折衷解法是：**將兩者收進 `#helpDialog` 偏好區（或評估列右側一個小齒輪／文字摘要標籤），維持主列乾淨又保留進階教學彈性**。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **讓 `evalDepth`／`evalRunning` 與紅方勝率現身於 `#statusMeta`（投入極小 × 爽度極高）**
   - **位置**：`app.js` 的 `updateStatusAndButtons()` 與 `refreshEvaluation()`，搭配 `#statusMeta`。
   - **改法**：評估進行中顯示 `NNUE d{depth}…`（冷啟動尚未收到 `info` 時顯示 `NNUE 載入中…`），完成後顯示 `NNUE d{depth} · 紅 {winPct}%`。徹底消除 WASM 冷啟動黑盒感，並讓盤面算力可視化。
2. **將 `#language` 與 `#evalSelfSelect`／`#evalOpponentSelect` 移出主畫面（投入小 × 清爽度大增）**
   - **位置**：`index.html` 的 `.top-controls`（移除 `#language`）、`#playBar` 的 `#evalSlot`（移除兩顆 `.eval-mini-sel`），雙雙收進 `#helpDialog` 的 `.prefs-box`。
   - **改法**：頂欄只留 `#levelSelect`、`#quickShareBtn`、`#help`，手機端可大幅減少折行壓迫；底部 `#playBar` 開啟「◎ 評估」時不再於拇指下方突然彈出無標籤選單。
3. **凸顯「特級大師 NNUE」王牌身份，並清理死碼與雙層彈窗（投入小 × 定位清晰）**
   - **位置**：`config.js`／`locales.js`（或 `populateLevels()`）、`#notationDialog` 與 `app.js`。
   - **改法**：在 `#levelSelect` 明確標示 `6. 特級大師 (NNUE)` 與 `1–5` 的差異（並評估是否將 `defaultLevel` 或首次提示對準高階體驗）；將 `#qrDialog` 直接併入 `#notationDialog` 的分享區避免疊層；刪除 `app.js` 內無效 DOM 綁定（`startupModeSelect` 等）與 `style.css` 死掉的 `.hold-confirm-btn` 樣式。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

- **純 SVG 木紋盤面與去標記教科書級 PNG 分享**：`renderBoard()` 的弧形虛線著手軌跡、吃子角標、將軍紅暈、無碰撞 MultiPV 曲線箭頭，以及 `renderBoardPngFile()` 自動剔除 `[data-share-omit]` 生成極簡純淨棋圖，是整個系列的視覺標竿。
- **單執行緒 WASM + `DecompressionStream` 離線單檔架構**：免 COOP/COEP Header 就能在 `file://` 本機離線運行 KuihuaFish + CC0 NNUE，搭配 L1–L5 秒回設計兼顧流暢度與算力天花板。
- **100 局名譜打譜＋猜下一手＋一鍵從該局面挑戰 L6 AI**：`study` → `studyTakeoverBtn`（跳轉 Lv.6 實戰）→ `backToStudyBtn`（一鍵回到原打譜進度）的閉環設計極為貼心。
- **零伺服器 WebRTC P2P 與 8 人觀戰**：免登入、4 碼房號／QR 即連、悔棋與 AI 輔助雙方同意制（含對方開評估提示條），完整守住對弈公平性。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> **致 `xiangqi-master` 開發窗口**：v004 的架構與 R2 基礎已非常紮實，建議下一輪（v005）優先討論並排程以下三個高槓桿微調（同步注意 `../xiangqi` 單向同步規範）：
> 1. **補齊 NNUE 評估即時回饋**：將 `app.js` 內已計算但未顯示的 `evalRunning` 與 `evalDepth` 接上 `#statusMeta`（冷啟動顯示載入中、串流時顯示 `d{depth}` 與最佳步勝率），解決首次點擊 `◎ 評估` 的 1–2 秒無回饋體感。
> 2. **主畫面 80/20 再減重**：將低頻的 `#language` 語言選單（自 `.top-controls`）與無文字標籤的 `#evalSelfSelect`／`#evalOpponentSelect`（自 `#playBar`）移入 `#helpDialog` 的 `.prefs-box`，並把 Siri 捷徑教學收合進 `<details>`，同時清掉 `app.js` 未接線的 `startupModeSelect` 等殘留綁定與 `style.css` 的 `.hold-confirm-btn` 死碼。
> 3. **突顯 Master 差異化與分享收斂**：在 `#levelSelect` 清楚區隔 L1–L5（輕量秒回）與 L6（NNUE 特級大師），並在「對弈模式」補上桌面 `Z`/`Y`/`E` 快捷鍵；順手把 `renderBoardPngFile` 頁尾字色對齊 `--muted`（`#5f584d`），並評估將 `#qrDialog` 併入 `#notationDialog` 分享面板以減少彈窗層數。
