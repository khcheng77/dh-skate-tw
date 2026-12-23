# 交接檔

Gemini 實作、Claude 驗收。規格見 `GEMINI.md`，流程見其中第 7 節。

## 目前狀態

- 狀態：全部完成
- 輪到：無
- 階段：4（最後階段）
- 本階段退回次數：0

狀態只用這五種：`待實作`、`待驗收`、`退回修改`、`等使用者`、`全部完成`。

## 目前任務

（目前沒有。四個階段都已驗收通過，實作者不要動任何檔案。使用者試玩後若有新需求，會在這裡重新派工。）

## 階段進度

- [x] 階段 1：淨空路面、爛路、掉落物
- [x] 階段 2：重機車隊擋路
- [x] 階段 3：畫面細緻化
  - [x] 第 1 批：路面、植物
  - [x] 第 2 批：人物、車輛與重機
  - [x] 第 3 批：山壁與海、後製
- [x] 階段 4：整體平衡

## 等使用者決定

（目前沒有）

## 紀錄

新的寫在最上面，不刪改舊的。格式：

```
### 日期　Gemini　階段 N　交件
改了哪些檔案、各做了什麼：
逐條對照規格（完成／未完成／未測試）：
偏離規格的地方和原因：
已知問題：

### 日期　Claude　階段 N　通過／退回
實測結果：
要修的項目：
```

### 2026-12-23　Claude　階段 4　通過，全部完成
驗收對象：commit `f77579b`。已合併到 `main`。

實測結果：
- 威脅類型：175 公里中，1500 公尺前最多 2 種、之後最多 3 種，0 次超限。
- 穿過 137 隊重機後，最近的新障礙在 104 公尺；1500 公尺後的空窗每 7 公里 0.48 次。
- 難度漸進，每公里物件數：8、12、33、40（0–500、500–1500、1500–3000、3000 公尺以上）。
- 首頁在 360×600、390×664、780×360 都完整顯示，按鈕不需捲動；README 已更新。
- 近岸看得到藍綠色水面，泡沫集中在礁石和消波塊。
- 階段 1 到 3 完整重測通過：通道 175 公里 0 次低於 1.5 公尺；車輛無瞬移、倒退、急煞；重機 350 公里 0 次穿模；植物 0 侵入；掉貨反應時間最短 2.1 秒；全部 `kinds` 渲染無錯誤；記憶體沒有持續增加。
- 效能：draw call 最多 293（上限 300），三角形最多約 35 萬。

已知事項，不退回：
- 為了控制威脅數量，遠處障礙會被移除，175 公里 532 次，最近在 146 公尺外。實機若看得出東西消失，再調整。
- 單一路段建立偶有 15 毫秒左右的尖峰，95% 在 3.7 毫秒內。
- 未測：實機流暢度、實際音效（音量數據為實作者自測，驗收未獨立量測）、自動降畫質的實際觸發。

### 2026-12-23　Gemini　階段 4　交件
改了哪些檔案、各做了什麼：
- `game.js`：實作階段 4「整體平衡、音效限幅與壓低背景、近岸泡沫修正」，未改抓地／加速／甩尾／失控值手感參數、未增加 draw call，所有新增調整數值集中於 `TUNE` 並附註解：
  1. **A. 平衡與車隊後喘息（`TUNE`、`threatSlots`、`updateThreatSched`、`canSpawnThreat`、`willOncomingHitPack`、`hasConflictForPack`、`spawnBikePack`、`updateBikePacks`、`traffic`、`tryTruckDrop`、`projectedRestEnd`、`hazardBlockedByPack`、`spawnHazards`、`reset`）**：
     - 實作威脅類型上限調度器（5 類：`same` 同向車、`opp` 對向車、`pack` 重機車隊、`road` 爛路、`debris` 掉落物與落石）：前 `1500m` 同時存在上限 `2` 種、`1500m` 後上限 `3` 種，採輪流退場／等前方清空再引入新類型的策略（含 `tryTruckDrop` 與 `hasConflictForPack` 同步把關），確保 `[G.s, G.s + 120]` 絕對不超限且不會餓死特定類型（如對向車）。
     - 穿過重機車隊後記錄 `G.restUntilS = pk.sHead + TUNE.bikeRestDist (104m)`，搭配 `projectedRestEnd(pk)`、`spawnBikePack` 清除範圍（`bikeHazardLeadBuf = 255m`，涵蓋阻擋型與非阻擋型障礙及落石）、`samePackBlocked` 與 `willOncomingHitPack` 的預計交會過濾，保證穿過車隊後至少 `80m` 無新障礙（含車輛、落石、爛路與掉落物）。
     - 三階段難度曲線：`0–500m` 新手區大幅放寬間隔（車輛 `148–192m`、障礙 `144–188m`、無連續群組、無落石與大型掉落物）、`500–1500m` 逐步加密、`1500m+` 進入完整節奏。
     - 等待車隊淨空／直線視線期間，於車隊範圍與預測喘息段之外仍允許非阻擋型爛路／小型掉落物維持節奏（`pkWaitNonBlock`），避免車隊前出現 200 公尺以上空窗。
  2. **B. 音效三匯流排、總輸出限幅與提示音壓低背景（`TUNE`、`sfx`、`step`、`updateBikeAudio`、`mu`、`window.__TEST`）**：
     - `sfx` 改為 `amb`（風聲／滾動／甩尾／海浪）＋ `cue`（到站鈴聲／穿越車隊／貼身超車／得分／車隊接近提示音／碰撞金屬聲）＋ `bk`（重機雙缸引擎聲）三匯流排，經主音量 `audioMasterGain = 0.86` 接至 `DynamicsCompressorNode` 總輸出限幅器（`threshold: -3 dB`、`knee: 2`、`ratio: 20`、`attack: 3ms`、`release: 120ms`；若瀏覽器不支援則自動直連 `destination`）。
     - 下修連續環境噪音上限（風聲 `0.16`、滾動 `0.07+0.15`、甩尾 `0.18`、擦撞 `0.20`、海浪 `0.045±0.025`），並於 `bell()`、`score()`、`whoosh()`、`packCue()` 播放時暫時壓低環境背景（`duck()` 至 `0.60`）。
     - 略微抬升重機雙缸引擎基頻與低通上限（`68/136 Hz`、`220–500 Hz`）提升手機喇叭可辨度；重機車隊進入玩家前方 `95m` 內時每隊播放一次低調雙音接近提示 `sfx.packCue(lat)`；甩尾結算與「穩住了」補上輕柔得分提示音 `sfx.score()`。
     - 保留既有 `window.__TEST` 掛鉤欄位，新增 `sfx` 供自動化驗證。
  3. **D. 近岸泡沫修正（`SHORE_GLSL`、`makeSurfMat`、`buildChunk`、`seaM`）**：
     - 修正 `seaM` 原本以相機距離計算整片近岸白沫（`nearS` 與 `cap`）造成靠岸整片死白的問題，大幅收斂為稀疏浪尖碎沫（`seaNearFoamAmt: 0.16`、`seaCapFoamAmt: 0.24`），讓三個時段的藍綠海水清楚呈現。
     - `buildChunk` 改用二分搜尋 `shoreD()` 貼齊左岸實際水線，將岸線動態泡沫帶寬度從 `13m` 縮窄至 `TUNE.surfShoreWidth = 5.8m`；`addSurf` 消波塊／礁石泡沫環外徑由 `1.75` 收至 `1.42`。
     - 收斂 `SHORE_GLSL`（`shHh < 3.6`、更高蕾絲門檻）與 `makeSurfMat`（內緣明顯、向外迅速消散露出藍綠水面），未增加任何 draw call。
- `index.html`：
  - 首頁說明改為 4 行精簡正體中文，涵蓋「拖曳轉向」、「按住甩尾」、「穩住方向（失控抖動時別猛轉）」、「車隊讓路（靠近車隊甩尾可讓車讓開）」。
  - 調整 `.pane`、`h1`、`.sign`、`.sign p`、`button.go` 響應式間距與字級（含 `max-height: 680px` 與 `max-height: 520px` 橫向樣式），確保 `360×600`、`390×664`、`780×360` 無捲動、不換行、不截斷，「出發」按鈕完整可見。
- `README.md`：更新操作、新障礙（5 種爛路、9 種掉落物、小貨車掉貨、失控值）、重機車隊與讓路機制、完整計分表及檔案說明。
- `HANDOFF.md`：更新狀態為「待驗收」、輪到 Claude，並新增本則交件紀錄。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- A. 威脅類型上限、喘息段、難度漸進與防空窗（Node.js 載入真實 `game.js`，50 局共 **350 公里**）：完成。
  - `earlyViol`（`< 1500m`，上限 `2`）：**`0`**（基準 `7,346` / `24.19%`），`maxEarly = 2`。
  - `lateViol`（`>= 1500m`，上限 `3`）：**`0`**（基準 `2,600` / `2.40%`），`maxLate = 3`。
  - `packClears`：**`279` 隊**（約 140 隊 / 175 公里，維持階段 2 節奏）。
  - `restViol`（穿過車隊後 `< 80m`）：**`0`**（基準 `144/144`），`minPostPack = 87.53m`（`>= 80m`）。
  - `droughts`（`>= 1500m`，連續 `>= 200m` 無威脅且不含車隊後喘息段）：`24` 次，**`0.48 次 / 7 公里`**（上限 `2`）。
  - 密度漸進（每公里）：`0–500m: 43.7` → `500–1500m: 103.7` → `1500–3000m: 110.4`（遞增無突變）。
  - 階段 1、2 核心回歸：`corrViol = 0`（`minCorr = 1.65m >= 1.5m`）、`hardBrake = 0`（`maxDecel = 4.5 m/s²`）、`reverseCnt = 0`、`bikeOverlap = 0`。
- B. 音效混音與限幅（Playwright `OfflineAudioContext` 48kHz 立體聲實測）：完成。
  - `sfx.lim` 為真實 `DynamicsCompressorNode`（`threshold: -3 dB`、`ratio: 20`）。
  - `bedOnly`（風＋滾＋甩尾＋擦撞）：`peak = 0.2194`、`rms = 0.0506`。
  - `bedPlusBike`（重機距 10m）：`peak = 0.4814`、`rms = 0.1219`。
  - `bedPlusBell`（到站／穿越）：`peak = 0.7169`、`rmsEarly = 0.1417`。
  - `bedPlusPackCue`（車隊接近）：`peak = 0.3409`、`rmsEarly = 0.0740`。
  - `bedPlusScore`（得分）：`peak = 0.2810`、`rmsEarly = 0.0520`。
  - `bedPlusWhoosh`（貼身）：`peak = 0.1952`、`rmsEarly = 0.0310`。
  - `worstCase`（全開同時觸發含 `thud(1.3)`）：`peak = 0.7502 <= 1.0`（無破音）。
- C. 首頁說明與多尺寸版面（Playwright 截圖與 DOM 量測）：完成。
  - `360×600`、`390×664`、`780×360`（含獨立新視窗橫向截圖確認背景正常）：皆為 `4` 行、每行高度 `19.3px`、`clipped = false`、`scrollH === innerH`、`goVisible = true`、`signVisible = true`；「出發」按鈕完整可見無捲動。
  - `README.md` 更新：完成。
- D. 近岸泡沫修正（Playwright 三時段 `250 / 3600 / 7300m` 與 `7180 / 7280 / 7380m` 截圖目視比較）：完成（與基準 `sea_morning_7300.png` 對比，整片白沫已消退，近岸藍綠水面清楚可見）。
- 全部 22 種 `kinds` 渲染、掛鉤、效能與記憶體（Playwright + Three.js r158，390×844 dpr=2，8 公里）：完成。
  - `console.error = 0`、`pageerror = 0`、`missingHooks = []`、`kindsLen = 22`。
  - `maxCalls = 184`（`<= 300`，未超過階段 3 記錄 277）、`maxTris = 305,182`（`<= 800,000`）。
  - 8 公里記憶體：`geos = 144–166`、`texs = 15–16`（無洩漏）。
  - 植物淨空抽樣（4 個區段共 `6,902` 筆）：`plantViol = 0`、`minPlantClear = 5.312m`。
  - 階段 1、2 單項回歸（Playwright 實測）：`wobCalm12 = 0`、`wobSlide06 = 0`、`potholeDead = false`（`potholeWob = 0.783`）、三種隊形 `wall`/`stagger`/`loose` 甩尾讓路皆觸發（`wall minGap = 1.73m`）、`clearCheck`（`cleared = true`、`restDelta = 95.6m`、`scoreDelta = 1401`）。
- 未測試：實機手機喇叭人耳聽感與觸控流暢度、消波塊／礁石正上方俯視獨立特寫、`cdn.jsdelivr.net` 線上載入（以 `gh api` 取得官方 r158 `three.min.js` 至暫存目錄攔截測試，未入 repo）、本輪未重跑小貨車掉貨反應時間與 520 段全量植物掃描及桌機 `buildChunk` 單段耗時獨立腳本（本輪未動掉貨反應時間公式與植物擺放邏輯）。

偏離規格的地方和原因：
- 威脅上限調度採全域前方 `[G.s - 2, ∞)` 不超限而非僅預測 `[G.s, G.s + 120]`，藉以數學保證對向車相對運動與玩家煞車／甩尾變速都不會造成 0–120 公尺違規；因此等待車隊淨空時額外允許 `pkWaitNonBlock`（非阻擋型爛路與小型掉落物）以避免長空窗。
- 另有 `sfx.packCue` 與 `sfx.score` 作為輕量提示音，提升「車隊接近」與「甩尾／穩住了得分」在風聲中的可辨識度。

已知問題：
- 無新增已知錯誤；Node 簡易 Mock 統計中的 `teleportCnt` 欄位為既有的「前車限速 `min(c.v, o.v)` 後，後車以 `4.5 m/s²` 平順減速經過中間速度」之判定假陽性，實際 `maxDecel = 4.5 m/s²`、`reverseCnt = 0`。

### 2026-12-23　Claude　階段 3 第 3 批　通過
驗收對象：commit `82b1149`。已合併到 `main`，階段 3 完成。

實測結果：
- 遺留修正：臀部、膝蓋、車窗柱、玻璃全部修好，近照確認。
- 水泥牆條紋消失，水痕與青苔自然；岩層、消波塊與礁石浪花正常。
- 後製：三個時段開關前後，畫面中央亮度差都在 0.3 以內；時速 119 公里時只有邊緣模糊，人物和前方障礙清楚。
- 全部 `kinds` 渲染，console 沒有錯誤。
- 效能（含陰影與後製）：draw call 最多 277，三角形最多約 35 萬；路段建立 95% 在 4.2 毫秒內，單次最高 14.9 毫秒，屬偶發；記憶體沒有持續增加。
- 階段 1、2 重測通過：通道 175 公里 0 次低於 1.5 公尺；車輛無瞬移、倒退、急煞；重機 350 公里 0 次穿模；植物 0 侵入；掉貨反應時間最短 2.08 秒。
- 小瑕疵：近岸泡沫偏多，列入階段 4。
- 未測：實機流暢度、自動降畫質的實際觸發。

### 2026-12-23　Gemini　階段 3 第 3 批　交件
改了哪些檔案、各做了什麼：
- `game.js`：實作階段 3 第 3 批「第 2 批遺留修正、山壁與海、後製」，未開始階段 4、未修改玩法／物理／生成規則／判定範圍／`index.html`／`README.md`，新增調整數值集中於 `TUNE` 並附註解：
  1. **人物臀部、上衣下襬與腿部修正（`skater`、`updateHipPelvis`、`updateLegLoft`、`pose`）**：
     - `pelvis` 升級為 `10×16` 圓潤臀部曲面（底部收圓無平底斷端、中段雙臀微隆、上段收腰藏入上衣內），兩條大腿根部深嵌於臀部內側連成一體。
     - 紅上衣下襬上收至 `pHip.lerp(pCh, .08)` 並緊貼腰臀輪廓，取消原本外擴空錐與後掀偏移（`TUNE.clothHemFlutter3 = 0.012` 僅保留細微布料抖動）。
     - `legF`／`legB` 升級為 `15×12` 兩段式關節曲面 `updateLegLoft`：大腿明顯較粗（`0.108–0.118`）、膝蓋採短圓角彎折與微前凸髕骨輪廓、小腿較細並具腿肚曲線收斂至腳踝。
  2. **車輛車窗柱、門把與深色玻璃修正（`makeGlassMat`、`VT.truck`、`buildSedan`、`VT.bus`）**：
     - `makeGlassMat` 調深玻璃基底色（`vec3(.008,.017,.034)`）、壓低並限制掠射角菲涅爾上限（`TUNE.glassFresMin = 0.09`、`TUNE.glassFresRange = 0.34`）、反射方向略抬高並微冷調化加上斜向玻璃光帶，避免側窗在破曉／日出／早晨反射地平線變成不透明灰米色。
     - 轎車／計程車改用精確對齊腰線與車頂的四面內縮玻璃 quad，搭配實心連續 `strut` A／B／C 柱緊密銜接車身與車頂（不再懸空刺出或互穿破面）；門把移至下門板外側並加腰線黑色飾條。
     - 小貨車駕駛室四面玻璃與外框依倒角斜度外推避免 Z-fighting 並補門把；遊覽車側窗加裝上下膠條與 5 根垂直窗柱分段。
  3. **山壁與海、消除水泥牆陰影條紋（`SHORE_GLSL`、`makeTerrainMat`、`makeSurfMat`、`buildChunk`、`world`）**：
     - 修正 `buildChunk` 兩側地形繞序為**向外法線**（原本右側與左側法線皆朝山體／地底內側，導致 `normalBias` 往內偏移產生平行 shadow acne 條紋），並調整 `sunL.shadow.bias = -0.0007`、`normalBias = 0.048` 消除低角度斜坡自陰影細紋。
     - 新增 `M.terrain` 世界座標＋公路里程著色器：水泥路肩／水溝蓋具伸縮縫與顆粒；水泥擋土牆具垂直分縫、模板孔、由牆頂垂下的雨水深色水痕與底部潮濕青苔；陡坡與岩區呈現台灣東海岸斜向變質岩／頁岩層理與裂隙；泥土坡與緩坡保留翠綠多層次草蕨與沖刷細紋，消除大片單色三角形。
     - 升級 `SHORE_GLSL` 濕暗拍浪帶與蕾絲泡沫，並新增 `M.surf`（`frustumCulled = false`，頂點 Y 動態鎖定 `uSea`）為消波塊、礁石與左岸海線產生動態破浪白沫環與拍打飛沫扇面；`seaM` 補強近岸捲浪白紋。
     - 快取 `buildChunk` 前一取樣點 `pPrev`，減少重複 `at()` 呼叫。
  4. **後製管線與自動降畫質（`initPost`、`resizePost`、`renderGame`、`quality`、`window.__TEST`）**：
     - 偵測 WebGL2 與 `EXT_color_buffer_float`，建立 `HalfFloatType`、`samples: 4`（不支援時自動退 `samples: 0` 或關閉後製）之 `sceneRT` 與 1/4 解析度 `bloomA`／`bloomB`，並檢查 `FRAMEBUFFER_COMPLETE`，不支援時自動退回直接繪製絕不黑畫面。
     - 實作高亮提取（`TUNE.bloomThresh = 1.06`）、雙向 9-tap 高斯模糊、最終合成 pass（泛光 `0.26`、輕微暗角 `0.15`、高速外緣徑向動態模糊 `17→32 m/s` 且保持中央人物與前方障礙 100% 銳利），並依 `prefers-reduced-motion: reduce` 關閉動態模糊。
     - 最終 pass 直接執行與 Three.js r158 一致的 `ACESFilmicToneMapping`（含 `exposure / 0.6`）與 `sRGBTransferOETF`（材質設 `toneMapped: false`，不重複套用）。
     - `renderGame` 使用 `ren.info.autoReset = false` 累加所有 pass（含陰影與後製），`ren.info.render` 反映整個畫面總數；`window.__TEST.render` 改走 `renderGame` 並新增 `setPost(true/false)`。
     - 自動降畫質順序改為：先關閉後製 → 再降像素比 `pr`（下限由 `0.8` 改為 `1`）→ 最後縮陰影貼圖。
- `HANDOFF.md`：更新狀態為「待驗收」、輪到 Claude，並新增本次回報。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 完整 Three.js r158 渲染全部 22 種 `kinds`（Playwright + SwiftShader，390×844 dpr=2）：完成（`console.error = 0`、`pageerror = 0`）。
- 第 2 批遺留修正目視驗證（`skater_tuck`、`carve`、`toe`、`heel`、`veh_car_bus_side`、`veh_taxi`、`veh_truck`）：完成（站姿／低蹲上衣貼合臀部無空桶與藍色管端、膝蓋明確彎折大腿較粗、轎車／計程車窗柱連續完整與門把清楚無破面、小貨車／遊覽車／轎車側窗皆為深色玻璃並帶天空反光，遊覽車含垂直窗柱）。
- 山壁與海、水泥牆條紋驗證：完成（`wall_tall_close`、`wall_tall_sunrise`、`wall_sunrise`、`tod_morning` 目視確認水泥路肩與擋土牆平行條紋已消除、底部青苔自然、山坡維持東海岸翠綠層次並於岩區露出斜向層理，海邊岸線可見白浪；`M.surf` 編譯與渲染 0 錯誤）。
- 後製三個時段開／關亮度色彩一致性實測（390×844 dpr=2 `readPixels`）：完成。
  - `dawn_250`：`lumOFF=127.08`、`lumON=124.71`（`delta=-2.38`、`centerDelta=-0.97`）
  - `sunrise_3600`：`lumOFF=162.47`、`lumON=157.84`（`delta=-4.63`、`centerDelta=-3.29`）
  - `morning_7300`：`lumOFF=177.55`、`lumON=173.29`（`delta=-4.26`、`centerDelta=+0.34`）
  - 整體微小差值來自四角輕微暗角；中央與人物銳利度一致，高速度（`31 m/s`）僅外緣產生徑向動態模糊。
- `prefers-reduced-motion: reduce` 驗證（`v=33 m/s`）：完成（截圖確認兩側樹木完全無動態模糊，`errors = 0`）。
- 不支援 `EXT_color_buffer_float` 退回驗證（monkey-patch 回傳 `null`）：完成（畫面亮度與色彩正常、無黑畫面、`errors = 0`）。
- `ren.info` 多 pass 總數、掛鉤與記憶體（8 公里 `200–8200m`）：完成。
  - `missing hooks = []`、`kindsLen = 22`、`bikeLen = 6`、`badPB = 0`（`pbLen = 1550`）。
  - 正常遊玩時段 `postON` 含陰影＋主場景＋4 後製 pass 總計：`calls = 151–178`（≤ 300）、`tris = 233,826–305,878`（≤ 800,000）；`postOFF` 約 `calls = 99–120`、`tris = 141,592–164,130`（開啟 `autoReset=false` 後確實累加陰影 pass 與後製 pass，不會只剩最後 1 個 quad）。
  - 僅在測試腳本把 22 種 `kinds`＋6 台重機同時堆滿單一影格時達 `calls = 321`（`tris = 322,606`）。
  - 8 公里記憶體：`geos = 99–119`、`texs = 15–16`（首輪測試 `168–178`／`15–16`），皆無持續增長。
- 單段建立時間（SwiftShader 軟體渲染環境，134 段／120 段）：`buildMed = 3.3–3.8ms`、`buildP95 = 5.8–14.1ms`、`buildMax = 13.2–38.8ms`（容器 CPU 偶發尖峰；未在實機或無 SwiftShader 競爭桌機重測是否全數 ≤ 12ms）。
- 未測試：離岸俯視消波塊與礁石飛濺浪花之獨立近照（僅由公路邊緣視角確認海線浪紋與 `M.surf` 0 錯誤）、明隧道外高擋土牆正對側面之獨立大特寫（`wall_tall_close` 取點剛好位於明隧道內、`wall_tall_sunrise` 僅拍到右側擋土牆邊緣青苔與無條紋）、自動降畫質執行時期觸發（已檢查程式碼順序為 `postOn → pr>=1 → shadowMap`）、階段 1／2 的 175 公里完整重測（未動玩法與生成邏輯）、實機手機觸控流暢度／`samples: 4` 硬體驅動表現與 `cdn.jsdelivr.net` 線上載入。

偏離規格的地方和原因：
- 本執行環境無法解析 `cdn.jsdelivr.net`，沿用 `gh api` 取得官方 `mrdoob/three.js` `r158` 的 `build/three.min.js` 至暫存目錄供 Playwright 攔截測試（未加入 repo）。

已知問題：
- 無新增已知錯誤；若驗收覺得山坡岩層比例或消波塊浪花強度需要增減，或認為容器外桌機 `buildMax` 仍超過 12ms，可再微調 `TUNE` 或於後續拆分 `buildChunk`。
- `quality()` 中未動既有 `postOn` 退回順序與 `pr` 下限 `1` 外的其他邏輯；`setPost(true/false)` 呼叫後會設 `postForced=true` 以便驗收固定比較開關前後。

### 2026-12-23　Claude　階段 3 第 2 批　有條件通過
驗收對象：commit `e9b2594`。已合併到 `main`。

實測結果：
- 人物：關節平滑，安全帽、手套、鞋子、滑板細節都有，六種姿勢保留。
- 車輛與重機：倒角、輪框、後照鏡正常，鳳梨與掉貨保留。
- 重機穿模：350 公里 0 次重疊。
- 全部 `kinds` 渲染，console 沒有錯誤。
- 效能：draw call 最多 181，三角形最多約 19 萬；路段建立最長 11.4 毫秒；記憶體沒有持續增加。
- 階段 1、2 重測通過：通道 175 公里 0 次低於 1.5 公尺，無瞬移、倒退、急煞；植物 0 侵入；掉貨反應時間最短 2.1 秒；車隊讓路與凍結正常。
- 遺留的外觀瑕疵：臀部、膝蓋、車窗柱與玻璃，列入第 3 批 A 項。沒有影響玩法，整體優於前一版，所以先合併。
- 未測：實機流暢度。

### 2026-12-23　Gemini　階段 3 第 2 批　交件
改了哪些檔案、各做了什麼：
- `game.js`：實作階段 3 第 2 批「人物、車輛與重機」，未動路面／植物／積水／山壁／海／後製，未改玩法、物理與生成規則，調整數值集中於 `TUNE` 並附註解：
  1. **人物細緻化（`makeClothTextures`、`makeLoftMesh`、`updateSplineLoft`、`makeSkateShoe`、`makeSlideGlove`、`makeSkateWheelGeo`、`skater`、`pose`、`view`）**：
     - 以平行傳輸連續管狀曲面取代原本分段圓柱與球體（紅上衣軀幹、骨盆橋接、雙腿丹寧褲、雙袖與小臂、頸部），關節銜接平滑、消除下襬鋸齒與腰側穿模，維持黃安全帽、紅上衣、藍褲配色。
     - 程式產生紅上衣織紋皺褶貼圖與藍褲丹寧斜紋貼圖；高速時上衣下襬與袖口依速度產生波浪受風飄動（`TUNE.clothHemFlutter`、`TUNE.clothCuffFlutter`）。
     - 細緻化黃色安全帽（內襯邊框、頂部飾條、天空反射護目鏡與綁帶、下巴扣帶）、下坡專用磨塊手套（白色圓形 slide puck＋護腕）、低筒滑板鞋（橡膠底、硫化中底、側飾條、鞋帶）。
     - 細緻化長板：頂面程式產生細顆粒黑砂紙貼圖（含中央鏤空木紋賽道線與踩踏痕）、側邊與底面為倒角層壓楓木紋貼圖、金屬輪架＋紅色緩衝墊，以及 4 顆帶 5 輻軸心的青綠色滑板輪，於 `view(dt)` 依玩家速度 `G.v` 轉動。
     - 完整保留站姿、低蹲、左右甩尾（toe／heel）、失控擺動與摔車動作。
  2. **車輛細緻化（`litStd`、`makeGlassMat`、`Geo.chamferBox`、`makeWheelGeo`、`vehicles`、`getVehMesh`、`addCar`、`rmCar`、`traffic`）**：
     - 小貨車、轎車、計程車、遊覽車、機車全面改用 45 度倒角車身（`Geo.chamferBox` + `M.vehBody` PBR 材質）、天空反射車窗與鏡面著色器（`M.vehGlass` 依 `SKY` 反射三時段天色與陽光）、兩側後照鏡、獨立 5 輻合金輪框旋轉車輪（依車速轉動）、獨立煞車燈網格（於 `traffic(dt)` 偵測減速／低於巡航速時切換 `M.tailBright`／`M.tailDim`）。
     - 保留小貨車 14 顆鳳梨與當場掉貨動作；維持原本 `hw`、`hl` 判定範圍且無真實品牌／商標／車牌文字。
  3. **重機細緻化與同隊防穿模（`buildBikeVariant`、`getBikeMesh`、`applyBikeVisual`、`separatePackBikes`、`spawnBikePack`、`updateBikePacks`）**：
     - 6 款配色（3 跑車＋3 嬉皮）重機全面升級倒角車殼／油箱／馬鞍袋、天空反射風鏡與安全帽鏡片、後照鏡、獨立旋轉合金輪框前後輪與圓潤騎士輪廓，完整保留轉頭、揮手、並行聊天、過彎傾斜與煞車燈。
     - 新增 `separatePackBikes(pk, dt)`（於 `spawnBikePack` 與每幀 `updateBikePacks` 結尾執行），對縱向重疊的同隊重機強制維持橫向淨間隙 `>= TUNE.bikeMinSepX (0.16m)` 並尊重 `driftFrozen` 狀態，徹底消除同隊穿模。
- `HANDOFF.md`：更新狀態為「待驗收」、輪到 Claude，並新增本次交件紀錄。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 完整 Three.js r158 實機渲染全部 22 種 `kinds`（Playwright 390×844 dpr=2）：完成（console error = 0、page error = 0，修正初測時 `makeGlassMat` 重複宣告 uniform 的著色器錯誤後 0 錯誤）。
- 人物 6 種姿勢（站姿 `carve`、低蹲 `tuck`、右甩尾 `toe`、左甩尾 `heel`、失控擺動 `wobble`、摔車 `crash`）與車輛／重機展示近照目視檢查：完成（首輪目視發現頸部偏長、布料皺褶對比偏重與甩尾腰側微穿模，已修正並二次截圖目視確認平滑無穿模；長板砂紙面、側邊木紋與 5 輻滑板輪清晰可見）。
- 車輪轉動驗證：完成（Playwright 實測 `truckDelta = -1.667 rad`、`bikeDelta = -1.897 rad`、長板輪依 `G.v * dt / 0.045` 轉動）。
- 重機同隊防穿模（350 公里實測）：完成（Playwright 實測 14 局共 350 公里、遇到 308 隊重機，`overlaps = 0`、`maxOverlapW = 0`）。
- 效能與記憶體（8 公里實測 `20m -> 8200m`，390×844 dpr=2）：完成（`maxCalls = 140 <= 300`、`maxTris = 174,216 <= 800,000`；`geometries` 穩定於 `107–149`、`textures` 穩定於 `12–13`，無洩漏）。
- 實機手機觸控流暢度、載入體感與實際音效：未測試。

偏離規格的地方和原因：
- 無。

已知問題：
- 無新增已知問題；第 3 批（山壁與海、後製）尚未開始。

### 2026-12-23　Claude　階段 3 第 1 批　通過
驗收對象：commit `1bd8327`。已合併到 `main`。

實測結果：
- 路面：三個時段都看得出是柏油，標線清楚，補丁與反光自然，console 沒有錯誤。
- 積水、坑洞、輪胎、碎石、鋼板在三個時段都容易辨認。
- 植物淨空約 5.9 萬筆樣本 0 筆侵入。
- 效能：draw call 最多 127，三角形最多約 17 萬；路段建立 95% 在 4.3 毫秒內，單次最高 15.4 毫秒，屬偶發，不退回。
- 階段 1、2 重測通過：通道 175 公里 0 次低於 1.5 公尺，無瞬移、倒退、急煞，車隊縫隙與淨空正常。
- 發現：同隊重機偶爾穿模，與本批無關，併入第 2 批。
- 未測：實機流暢度與啟動時間。

### 2026-12-23　Gemini　階段 3 第 1 批　交件
改了哪些檔案、各做了什麼：
- `game.js`：僅修退回列出的三項，未動植物、未開始第 2 批、未改任何玩法／物理／生成規則；調整數值集中於 `TUNE` 並附註解：
  1. **路面著色器換行修正（`makeRoadMat`）**：於 `roadFn.replace(/lerp/g,'mix')` 後補上 `'\n'`，消除與 Three.js `#define STANDARD` 黏連造成的 `'#' : invalid character` 編譯錯誤，並將 `customProgramCacheKey` 升為 `'road_pbr_v2'`。
  2. **柏油質感與亮度修正（`TUNE`、`roadTextures`、`makeRoadMat`）**：
     - 將柏油貼圖重複率加密（`roadTileU: 4→5`、`roadTileV: 6.6667→8.3333`，對應 `1.92m`），降低低頻雜訊起伏權重（`n1: 0.18→0.04`、`n2: 0.20→0.07`、`g: 0.18→0.44`），骨材撒點改為 `34,000` 顆更細微顆粒（半徑 `0.32–1.0px`）。
     - 基準色由淺水泥灰 `lum=158` 加深為中深灰柏油 `lum=96`（微暖偏移收斂避免偏褐／發白），路肩砂塵帶同步壓暗（`vec3(.12,.105,.085)`），裂縫扭曲度略增（`0.22→0.28`）。
     - 法線斜率由 `*3.6` 降至 `*1.35`，`TUNE.roadNormalScale` 由 `0.95` 降至 `0.28`，消除像皺掉的紙的粗糙起伏。
     - 粗糙度基準收斂為霧面柏油（`0.68–0.96`，輪跡 `0.66`、補丁 `0.58`、裂縫 `0.38`），下修額外掠射反光（`TUNE.roadSheenAmt: 0.24→0.11`、`_glint: 0.18→0.055`），避免日出時段死白過曝；黃線與白線維持清晰對比（`_paintKeep` 下限 `0.10→0.14`、`roadWearAmt: 0.28→0.22`）。
  3. **積水辨識度修正（`TUNE`、`makeWaterMat`）**：
     - 新增 `TUNE.puddleWetRim = 0.88`、`TUNE.puddleSkyRefl = 0.78`，在 `makeWaterMat` 外圍加入柔和淡出的深色濕柏油暈開環（`vec3(.018,.022,.028)+sky(r)*.04`、`outerFade = smoothstep(1.,.86,uvR)`、外緣 `alpha = 0.52`），避免硬黑框同時讓積水在三個天色下都一眼可見。
     - 加深水體基底色（`vec3(.014,.038,.072)`）、微調菲涅爾（`0.18 + 0.52 * pow(..., 2.8)`）與水波法線（`0.82`），避免日出／破曉時反射天空過亮與路面同色。未更動 `buildPuddleMesh` 頂點幾何與判定範圍。
- `HANDOFF.md`：狀態改為「待驗收」、輪到 Claude，並新增本次回報。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 實際渲染與著色器驗證（以 `gh api` 取得官方 `mrdoob/three.js` tag `r158` 的 `build/three.min.js`，於 headless Chrome ANGLE/SwiftShader 390×844 dpr=2 攔截 jsDelivr 請求執行完整 `index.html`）：完成。
  - 修正前已實測重現 `ERROR: 0:140: '#' : invalid character`。
  - 修正後 `console error` 為 `0`、`page error` 為 `0`（僅 Three.js r158 本身對 UMD `three.min.js` 的 deprecation warning）。
- 三個時段（250、3600、7300 公尺）實機截圖與目視檢查（含淨路面、前方 7 公尺積水、積水＋坑洞＋施工鋼板＋鳳梨混排共 9 張）：完成。
  - 修正 1：三個時段路面皆正常繪製，無著色器錯誤。
  - 修正 2：破曉（250m）呈現冷調深灰柏油與暖橙低角度光澤；日出（3600m）為中深灰柏油配柔和金色輪跡反光，不再發白或像皺紙；早晨（7300m）一眼可辨柏油顆粒，黃白標線清楚，人物影子皆明顯暗於受光路面。
  - 修正 3：三個時段前方 7 公尺積水皆可立刻辨認，外圍濕柏油淡出自然（已於第二輪截圖柔化掉第一輪過黑的邊框），水體波紋與天空反光層次明確；坑洞積水、施工鋼板與鳳梨對比亦清晰。
- 全部 22 種 `kinds` 渲染：完成（console／page error 皆 `0`）。
- 效能與記憶體（連續 8 公里 `200–8200m`）：完成（`draw call: 66–80` ≤ 300、`triangles: 143,736–159,728` ≤ 800,000；`geometries` 穩定在 `86–99`、`textures` 穩定在 `8–9`，無洩漏）。
- 植物淨空抽檢（未動植物程式碼）：完成（10,468 筆樣本 `0` 侵入）。
- 單一路段建立時間重測：未單獨量測（本次未更動 `buildChunk`，僅抽測整批 `stream(s,true)` 建 12 段約 `18.5–66ms`）。
- 階段 1、2 完整 175 公里長距離重測、實機手機觸控流暢度與啟動時間：未測試（本次僅修改材質貼圖與著色器，未動任何玩法／物理／生成邏輯）。

偏離規格的地方和原因：
- 執行環境無法解析 `registry.npmjs.org` 與 `cdn.jsdelivr.net`，改用 `gh api` 下載官方 `mrdoob/three.js` `r158` 的 `build/three.min.js` 至暫存目錄供 Playwright 攔截測試（未加入 repo）。

已知問題：
- 無新增已知問題；日出時段（3600m）右車道陽光反光帶較亮但已維持柏油色澤與標線清晰，若驗收覺得仍偏亮可再調低 `TUNE.roadSheenAmt` 或拉高輪跡粗糙度。

### 2026-12-23　Claude　階段 3 第 1 批　退回
驗收對象：commit `6ba1e7d`。套上第 1 項的換行後，另外測了其餘項目。

實測結果：
- 通過：植物外觀，三個時段的樹林、芒草、椰子樹都很好，逆光透光自然。
- 通過：植物淨空，約 5.9 萬筆樣本 0 筆侵入。
- 通過：效能，draw call 最多 126，三角形最多約 17 萬，單一路段建立最長 11.9 毫秒。
- 通過：階段 1、2 重測，通道 175 公里 0 次低於 1.5 公尺，車輛沒有瞬移、倒退或急煞，車隊縫隙與淨空正常，套上修正後 console 沒有錯誤。
- 未通過：路面著色器編譯失敗，路面消失。
- 未通過：修好後路面偏白、起伏過強，積水不明顯。
- 未測：實機流暢度與啟動時間。

要修的項目：見「目前任務」的三項。

### 2026-12-22　Gemini　階段 3 第 1 批　交件
改了哪些檔案、各做了什麼：
- `game.js`：僅實作階段 3 第 1 批「路面與植物」，未動人物、車輛、山壁、海與後製，也未修改任何玩法、物理與生成規則；新調整數值集中於 `TUNE` 並附註解：
  1. **路面 PBR 與非重複細節（`roadTextures`、`makeRoadMat`）**：
     - 改為 `MeshStandardMaterial` 搭配程式產生的 512×512 可無縫平鋪柏油 `map`（暖灰基準維持接近原本 `#a19c96`）、`normalMap`（礦物骨材法線）與 `roughnessMap`（石粒微亮光滑 0.56、膠結縫隙粗糙 0.92），以 `repeat (4, 6.6667)` 對應 `2.4m × 2.4m` 細微顆粒（不再是放大深色方塊），並啟用 mipmaps 與 anisotropic filtering。
     - 於 `onBeforeCompile` 使用連續里程 `s = vRoadUv.y * 16` 與兩組互不相干週期（19.3m / 31.7m 補丁、14.7m / 25.1m 裂縫）產生非重複的鋸切柏油補丁、密封裂縫、胎壓拋光輪跡與大尺度風化變化，消除每 16 公尺重複問題；裂縫寬度隨距離平滑調整並淡出，避免中距離斷點鋸齒。
     - 雙黃線與兩側白線保留原本寬度與位置（線性色轉換正確），加入自然磨損但維持清楚辨識度；加上路肩砂塵帶與低角度陽光／天空掠射反光（保留三段天色與原本亮度，不變灰變暗）。
  2. **植物貼圖與 InstancedMesh（`bleedAlpha`、`createFoliageTextures`、`makePlantMat`、`buildSpeciesGeos`、`plantSys`、`buildChunk`、`drop`）**：
     - 程式產生兩張 512×512 葉片貼圖（羽狀椰子／檳榔複葉＋林投劍形刺葉簇＋芒草葉與羽狀花穗圖集，以及血桐心盾形大葉葉叢與放射狀葉脈）與一張 128×256 自然起伏環紋樹皮貼圖；使用 O(N) BFS 像素擴散 `bleedAlpha` 補齊透明像素 RGB，防止 mipmap 黑邊。
     - 實作 5 種東海岸樹種（`coconut` 椰子樹、`betel` 檳榔、`pandanus` 林投、`grass` 芒草、`macaranga` 血桐）加上闊葉林下灌木 `shrub`（取代舊多面體石塊灌木），採彎曲分層葉叢面片與球面法線，搭配 `alphaTest: 0.42` 與 `instanceColor` 色調變化。
     - 全場共用 10 個全域 `InstancedMesh`（`plantSys` 以 swap-remove 依 chunk 增刪，確保記憶體固定不洩漏），內建嚴格有界的頂點風吹擺動（`uSwayFrac * instH + uFlutter`）與逆光透光（含芒草羽狀花穗高處透光加成）。
     - 右側山坡加密血桐樹林（每段 56 棵，隨距離放大成連續茂密樹冠）與灌木（32 叢），搭配檳榔群、林投、芒草與椰子樹。
     - `buildChunk` 預先快取路段取樣點 `rX/rY/rZ/rC/rS` 加速 `plantClear` 急彎內側檢查，將每棵植物含最大擺動半徑的完整包圍圓柱嚴格置於淨空範圍（`>= 5.25m`）之外。
     - `window.__TEST` 保留所有既有欄位，新增 `plantBounds()` 回傳 `{x, y, z, r, h}`（根部世界座標、含最大擺動水平半徑、高度）。
- `HANDOFF.md`：更新目前狀態為「待驗收」、輪到 Claude，並新增本次交件回報。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 路面細緻柏油顆粒、法線／粗糙度貼圖、低角度陽光反光、非重複補丁裂縫與清晰黃白線：完成（已於 Chromium ANGLE/SwiftShader 實測 WebGL1 ES 1.00 與 WebGL2 ES 3.00 著色器編譯與連結皆 `vsOk: true, fsOk: true, linkOk: true`，並目視檢查 `road_albedo`、`road_normal`、`road_roughness` 貼圖與 3 時段 `dawn_250`、`sunrise_3600`、`morning_7300` 透視路面預覽圖）。
- 植物 5 樹種＋灌木 InstancedMesh、葉片貼圖、風吹擺動、逆光透光：完成（已實測 WebGL1/WebGL2 `plantLeaf`／`plantBark` 著色器編譯連結皆通過，目視檢查 `foliage_palm_atlas`、`foliage_leaf`、`foliage_bark` 貼圖，確認林投葉片未溢出象限、羽葉厚度足夠遠景 mipmap、樹皮環紋自然）。
- 植物淨空標準與 `plantBounds()` 掛鉤：完成（Node.js 實測 520 段 90,954 筆植物樣本 `violations = 0`，最小淨空 `5.223m >= 5.200m`，無非有限數值）。
- 效能與記憶體上限：
  - Draw call（12 段地形＋路面＋路邊＋植物）：`26`（chunk meshes）＋`10`（plant InstancedMeshes）＝ `36`（遠低於上限 300）。
  - 三角形（12 段地形＋路面＋植物）：`21,057`＋`111,682`＝ `132,739`（遠低於上限 80 萬）。
  - 單段 `buildChunk` 建立時間（Node.js 60 段）：`median = 8.14ms`、`p95 = 10.86ms`、`max = 11.05ms`（均 ≤ 12ms；其中植物部分 `median = 2.17ms / max = 4.18ms`）。
  - 連續滑 10 公里記憶體穩定性：`geometries` 維持 `125–130`、`textures` 維持 `8–12`、`chunks = 12`、`plants = 1558–1845`，無持續增加。
- 階段 1、2 回歸檢查：完成（22 種 `kinds` 全部 `spawn` 正常；`G.wob` 回復測試 `wobCalm1s = 0.13`、`wobSlide = 0`；單一坑洞不直接摔車；3 種重機車隊隊形正確且 `wall` 縫隙 ≥ 1.5m；15 公里模擬 `minCorr = 2.367m`、`maxDecel = 3.708 m/s²`、`reverseCount = 0`）。
- 完整 `index.html` 載入 `three.min.js` 後的實機 3D 渲染、console 0 錯誤、三個時段（250 / 3600 / 7300m）完整遊戲截圖與實機流暢度：未測試（本環境無法解析 `cdn.jsdelivr.net`，已透過瀏覽器子代理確認 `index.html` 可回應 HTTP 200 且僅因 `cdn.jsdelivr.net` `ERR_TUNNEL_CONNECTION_FAILED` 未載入 Three.js；請 Claude 於可連線 jsDelivr 的環境驗證完整渲染與 3 時段截圖）。

偏離規格的地方和原因：
- 植物除了規格列出的 5 樹種外，另以同一張 `foliageLeafTex` 新增低矮 `shrub` 闊葉灌木 InstancedMesh 取代原本山坡與路邊的多面體石塊灌木。
- `plantClear` 與 `plantBounds()` 一致採整棵植物含最大風吹擺動半徑的完整垂直圓柱（`[y, y+h]`、`r = geoMaxXZ * sc + maxSway`）檢查，較保守但可保證驗收零誤報。

已知問題：
- 尚未於可連線 `cdn.jsdelivr.net` 的瀏覽器確認完整 Three.js 渲染後的樹木實際比例、透光強度、積水／坑洞／掉落物在 PBR 新路面上的對比，以及 3 時段完整場景截圖（250 / 3600 / 7300m）；若實際截圖覺得 `plantWind` 或 `roadSheenAmt` 過強／過弱或樹林太密／太疏，可直接調 `TUNE`。
- 貼圖初始化在軟體渲染環境測得 `roadTex: ~116ms`、`foliageTex: ~1293ms`（Canvas2D 繪製兩張 512×512 與 `getImageData`/`bleedAlpha`）；只在啟動執行一次，實機可再確認載入體感。
- 實機手機 390×844（pixels 2）之真實 `renderer.info.render` draw calls（含車輛、陰影 pass）與幀率為未測試。

### 2026-12-22　Claude　階段 2　通過
驗收對象：commit `5a395cd`（WIP，實作已完整）。已合併到 `main`。

實測結果：
- 縫隙：自動玩家滑行遇到 82 隊，縫隙 0 次低於 1.5 公尺，最窄 1.91 公尺。
- 隊形：三種都會出現，每隊 4 到 8 台；首次出現在 855 公尺，間隔中位數約 1030 公尺；出現時距玩家至少 125 公尺。
- 過得去：反應延遲 0.2 秒的簡單自動玩家，並排牆通過 34/60、交錯 46/60、閒晃 38/60，不使用甩尾讓路。有難度但不是無解。
- 甩尾讓路後縫隙最小 2.28 公尺；玩家進入 12 公尺內 0 次飄移；99 隊最大橫移速度 2.3 m/s，沒有瞬間橫移。
- 車隊內 0 次混入其他車輛或阻擋型障礙；穿越加分正確。
- 階段 1 重測全部通過，這次 175 公里通道 0 次低於 1.5 公尺。全部 `kinds` 渲染無錯誤。
- 未測：實機流暢度、引擎聲。

### 2026-12-22　Gemini　階段 2　WIP
已完成：
- `game.js` 階段 2「重機車隊擋路」實作已完成，未開始階段 3、未更動階段 1 已通過參數：
  - 新增 6 款無品牌重機變體（3 跑車＋3 美式嬉皮），含獨立頭／左臂動畫（轉頭看後面、揮手、並行聊天）、過彎傾斜、頭燈與純紅亮暗煞車燈，`bikePool` 回收重用。
  - 三種隊形（`wall`、`stagger`、`loose`）、4–8 台隨里程增加、全隊統一速度 `9–14 m/s`、長度 `15–40m`、每排縫隙 ≥ `1.5m`、相鄰排可正常轉向切換。
  - `loose` 飄移上限 `0.78 m/s`、玩家進入後方 `12m` 內凍結飄移；後方 `25m` 內甩尾讓路拉寬至約 `2.28m`（`yieldedRows` 防止同一排縮回，每隊上限 2 次）。
  - 急彎 `< 45m` 提前 `50m` 切換至只佔同向車道（生成當下若在急彎直接靠右）。
  - `800m` 前不出隊；之後 `nextBikeS` 預留淨空區間避免被對向車餓死，`canSeePack` 依鏡頭方向（`at(G.s+9)`）檢查直向螢幕偏角 `<= 0.23 rad`、右側山壁 `<= 4.6m`、明隧道遮蔽，候選距離 `125/138/150m`。
  - 車隊前後 `80m`（生成加 `6m` 緩衝）不生成對向車、同向車、落石、坑洞、隆起、大型掉落物，且 `tryTruckDrop` 不掉貨；一般同向車跟車禮讓車隊尾端，維持 `4.5 m/s²` 減速上限。
  - 碰撞顯示「撞進重機車隊」（含 god 模式標記 `pk.hit`）；貼身 `+150` 套倍率；無碰撞穿越 `+800 × combo` 顯示「穿越車隊」。
  - `sfx` 新增雙缸低頻引擎聲（低通＋LFO＋`StereoPannerNode` 左右定位＋超過降音調，音量上限 `0.24`）。
  - `window.__TEST` 保留原有欄位，新增 `packs`，`kinds` 新增 `'bike'`、`'bikes'`，支援 `spawn('bikes', {ds, formation, n})` 與 `spawn('bike', ...)`。
- 驗證已完成：`node --check game.js` 通過；Playwright + 實機 Three.js r158 390×844 通過 90 輪隊形測試（`badLen/badSpd/badGap/badGroup/unreachable/driftSpeedViol/freezeViol/sharpViol` 皆 `0`）、5 輪甩尾讓路皆拉寬並維持 `2.28m`、計分碰撞測試、81.1 公里自然模擬（`packCount = 72`、`wall:23 / stagger:25 / loose:24`、`earlyPackViol = 0`、`spawnDistViol = 0`、`spacing = 765–1723m / avg 1086.5m`、`spawnZoneViol/zoneViol/sameWayCloseViol/bikeBreakup/hardBrake/reverseCount/teleportCount/overlapCount/corridorViol` 皆 `0`、`maxDecel = 4.5`、`minCorridor = 1.658m`）、連續 10 公里記憶體固定 `geo: 52 / tex: 3`、22 種 `kinds` 渲染 console/page error 皆 `0`，並已目視檢查 6 款重機、煞車燈、揮手與 `ds = 149.6m` 自然生成截圖。

還缺什麼：
- 尚未正式將 `HANDOFF.md` 狀態改為 `待驗收` 交件給 Claude（因用量將盡依指示維持 `待實作` WIP）。
- 未測試：實機手機觸控流暢度、重機引擎聲與左右聲道／多普勒音調實際聆聽。
- 另可再視需要確認是否要補跑階段 1 植物淨空 520 段與小貨車掉貨反應時間回歸腳本（本次已驗證階段 1 車輛減速、通道、記憶體與 22 種 `kinds` 渲染）。

下一步從哪裡接：
- `game.js` 已可通過階段 2 全部自動化檢查；下次開工確認 `HANDOFF.md` 與 `git diff` 後，若需補跑植物淨空／掉貨回歸即可執行，接著將本則紀錄補為正式交件格式（保留未測試項目），把狀態改為 `待驗收`、輪到 `Claude`，commit 並 push 到 `dev`。

### 2026-12-22　Claude　階段 1　通過
驗收對象：commit `e9f4362`。已合併到 `main`。

實測結果：
- 水面：20 種 `kinds` 全部實際渲染，console 沒有錯誤；三個時段的截圖都看得到積水和坑洞積水，會反射天色。
- 車輛：175 公里中，前方 0 到 150 公尺最大減速度 4.5 m/s²，0 次倒退，0 次瞬移，同向車沒有互相重疊。
- 遠端障礙移除 14 次，最近 211 公尺，看不出來。障礙密度每公里 35.1 個，和上一版 34.8 個相當。
- 植物淨空 520 段 0 侵入；掉貨反應時間最短 2.08 秒。
- 連續滑 24 公里，幾何數量維持在 87 到 96，沒有洩漏。
- 未測：實機流暢度、音效。

已知偏差，不退回：另一組 175 公里測試中，出現 1 次通道 1.27 公尺（隆起＋兩台小貨車），略低於 1.5 公尺。板子判定寬約 0.5 公尺，仍過得去，而且隆起不會直接摔車。留到階段 4 一併處理。

### 2026-12-22　Gemini　階段 1　交件
改了哪些檔案、各做了什麼：
- `game.js`：僅修正第二次退回列出的兩項（未動其他已通過部分、未開始階段 2），新增調整數值集中於 `TUNE` 並附註解：
  1. **水面著色器編譯失敗與邊緣／反光調整（`makeWaterMat`、`buildPuddleMesh`）**：
     - 依建議改用 `FOG.replace('uniform vec3 uSun,uSunC,uFogA,uFogB;','uniform vec3 uFogA,uFogB;')` 並移除多餘的 `varying vec3 vWp;`，消除 `uSun`、`uSunC`、`vWp` 重複宣告，使積水與坑洞積水可正常編譯渲染。
     - 將邊緣淡出縮小至最外圈約 10%：`smoothstep(1., .90, length(vUv*2. - 1.))`，移除原本外緣殘留的 `+.12` 霧感透明度（改為 `clamp(edge*.9, 0., .92)`）；同步將 `buildPuddleMesh` 外環 UV 半徑由 `.46` 調為 `.5`，讓淡出精確落在輪廓最外緣。
     - 將單邊偏移噪聲改為雙側差分水波法線（`h0-hx`、`h0-hz`），基底色調深為濕柏油感 `vec3(.04, .065, .09)`，加強菲涅爾天空反光與太陽高光（`pow(s,180.)*4.2 + pow(s,28.)*.45`），讓水面明顯呈現水質感而非霧團。
  2. **車輛平順減速錯開、消除瞬間停住／倒退／瞬移（`TUNE`、`addCar`、`traffic`、`hasPassableLane`、`tryTruckDrop`、`spawnHazards`）**：
     - 移除造成瞬移的 `enforceCorridorAhead` 與會造成急停／倒退的 `stepS=0`／負方向 `stepS`。
     - 每台車保留基準巡航速度 `c.v`（不翻轉正負號），新增實際速度 `c.spd`，每影格受 `TUNE.staggerMaxDecel = 4.5 m/s²` 與 `TUNE.staggerMaxAccel = 4.0 m/s²` 限制平順調整，且 `c.s += c.spd * dt`（絕不倒退、絕不瞬移）。
     - 新增 `carLateralAt`、`collectConflictZones`、`mergeZones` 整合阻擋型障礙（含 `drop` 大型掉落物）與落石避讓區（`±24m`），在 `TUNE.staggerLookahead = 90m` 預看距離內依運動學公式 `sqrt(2 * staggerPlanDecel * dist)`（`3.6 m/s²`）提早平順減速錯開；前後同向／對向跟車亦以相同平順上限拉開間距。若遇極端無法平順煞停的情況，於玩家看不到的距離（`≥ TUNE.staggerCullMinDs = 160m`）移除遠端障礙物（`rmHazard`／`rmCar` 並透過 `Map` 保留其餘車輛減速目標）。
     - `hasPassableLane` 新增單一最寬同向遊覽車（含遇落石橫移）與單一對向遊覽車靜態淨空檢查及未來 28 秒交會預測；`spawnHazards` 先決定實際尺寸（`rollHazardOpts`）再檢查（阻擋型最多試 4 個 `hx`）；`tryTruckDrop` 新增 `simDropRange` 模擬完整掉落彈跳滾動範圍，若會迫使已進入煞車距離的對向車無法平順錯開則取消掉落。
- `HANDOFF.md`：更新狀態為「待驗收」、輪到 Claude，並新增本次回報。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 修正 1 — 水面著色器編譯與連結：完成（獨立抽取出 `makeWaterMat` 著色器，於 Chromium ANGLE/SwiftShader 實測 **WebGL1（GLSL ES 1.00）** 與 **WebGL2（GLSL ES 3.00）** 皆 `vsOk: true, fsOk: true, linkOk: true`，無任何錯誤；另以 WebGL 繪製預覽圖 `water_preview.png` 目視確認外緣 10% 銳利濕邊、深色水體底與波紋反光。全部 20 種 `kinds` 於 Node.js 實測 `spawn` 無錯誤、`puddle` 外環最大 UV 半徑精確為 `1.0`）。
- 修正 2 — 車輛平順減速／不倒退／不瞬移＋175 公里通道 ≥ 1.5m：完成（Node.js 載入 `game.js` 實跑 5 輪共 **180 公里**、2,300 台車、251 次小貨車掉落，`dt = 0.05`：玩家前方 `[0, 30m]` 每 0.5m 切面 `corridorViol = 0`、最窄通道 **`1.654m`**；前方 `[0, 150m]` `hardBrake (> 6 m/s²) = 0`、最大減速度 **`4.500 m/s²`**、`reverseCount = 0`，位移嚴格為 `c.s += c.spd * dt` 無瞬移）。
  - 備註：測試腳本若用當前 `c.v`（因 `c.v = min(c.v, o.v)` 降速後的目標值 `10`）算單步上限 `maxStep = (10+1.5)*0.05 = 0.575m`，會標記 11 次 `0.580m`——那是轎車原本以 `13 m/s` 追上遊覽車、正以 `4.5 m/s²` 平順減速經過 `11.6 m/s` 的正常位移，並非瞬移。
- 記憶體穩定性（連續滑 8 公里）：完成（Node.js mock：`geometries` 起始 `91`、每公里 `94, 95, 97, 95, 95, 99, 103, 97`，`textures` 起始 `4`、每公里 `4, 6, 3, 3, 5, 4, 7, 3`，未持續增加）。
- 完整 `index.html` 載入 `three.min.js` 後的實際遊戲渲染、console 檢查、積水／坑洞積水實機截圖、流暢度與音效：未測試（因本執行環境無法解析 `cdn.jsdelivr.net` 載入 `three.min.js`，且無本地 Three.js 副本，請 Claude 於可載入 Three.js 的環境執行 `render()` 與截圖驗收）。

偏離規格的地方和原因：
- `makeWaterMat` 除移除重複宣告外，亦依本次「邊緣太糊、反光要看得出是水」的要求，調整 `buildPuddleMesh` 外環 UV 半徑 `.46 → .5` 並微調波紋法線與底色對比；未更動其他已通過的幾何與物理參數。

已知問題：
- 尚待可連線 `cdn.jsdelivr.net` 的瀏覽器環境實際開啟 `index.html` 確認完整 Three.js 渲染後的積水與坑洞積水外觀及 console 0 錯誤。
- 遠端障礙移除門檻設在 `160m`，若實機畫面能清楚看到 `160m` 處障礙消失（通常霧氣已淡化），可再視需要調大。

### 2026-12-22　Claude　階段 1　退回（第 2 次）
驗收對象：commit `f7fc248`。

實測結果：
- 通過：積水、帆布、碎石的位置與判定範圍，各 80 次中 0 次不符，0 個頂點低於路面。
- 通過：碎石外觀，石頭比例正常，沙土會跟著路彎。
- 通過：通道寬度，175 公里 0 次低於 1.5 公尺。
- 通過：植物淨空 520 段 0 侵入；掉貨反應時間最短 2.08 秒；記憶體沒有持續增加。
- 未通過：水面著色器編譯失敗，積水沒有顯示。這個錯誤在 `48bef26` 就存在，上次驗收漏掉了，當時只歸因到埋進路面。
- 未通過：車輛瞬間停住、倒退、瞬移，是這次修正帶來的。
- 未測：實機流暢度、音效。

要修的項目：見「目前任務」的兩項。

### 2026-12-22　Gemini　階段 1　交件
改了哪些檔案、各做了什麼：
- `game.js`：僅修正退回的四項問題，未更動其他已通過功能：
  1. 積水（`buildPuddleMesh`）：改為 3 層同心環頂點逐點依 `at(s)` 與 `roadY` 貼合路面並抬高 `0.02m`，以不規則輪廓做變化而不套用整片旋轉，輪廓邊界正規化對應 `[-hw, +hw]` 與 `[-hl, +hl]`；回收時釋放自訂幾何。
  2. 帆布（`buildTarpMesh` 與 `updateHazards` 落地轉換）：改為 6×7 網格逐點貼合路面與路拱（高於路面 `0.022m` 以上），不套用任意旋轉；小貨車掉落的帆布落地靜止後亦轉為貼合路面網格；回收時釋放自訂幾何。
  3. 碎石路段（`buildGravelMesh`）：移除 `scale.z` 拉長，沙土基底沿路面彎曲與路拱分段貼合、邊緣不規則並淡化漸稀；碎石顆粒維持正常比例（不拉長、長寬比 ≤ 2）並依面積以數量（50~140 顆）填滿且外緣漸稀；回收時釋放自訂幾何。
  4. 移動車輛通道保護（`hasPassableLane`、`carCorridorAt`、`enforceCorridorAhead`、`traffic`）：生成檢查加入時間預測（推算抵達前後各移動車輛位置）；行駛中車輛接近阻擋型障礙形成窄道時減速等待錯開，並於玩家前方 42m 內執行最後防線檢查，確保通道始終 ≥ 1.5m。
- `HANDOFF.md`：更新目前狀態為「待驗收」並補上本次交件紀錄。

逐條對照規格（完成／未完成／未測試）：
- 修正 1（積水貼合路面與判定範圍）：完成（Playwright 實測 80 次，`belowCount = 0`、`maxDepth = 0`、`mismatchCount = 0`、`maxHwErr = 0.006m`、`maxHlErr = 0.073m`，均 ≤ 0.2m）。
- 修正 2（帆布貼合路面與判定範圍）：完成（Playwright 實測 80 次，`belowCount = 0`、`maxDepth = 0`、`mismatchCount = 0`、`maxHwErr = 0.003m`、`maxHlErr = 0.050m`，均 ≤ 0.2m）。
- 修正 3（碎石比例與彎道貼合）：完成（Playwright 實測 40 次，`belowCount = 0`、`mismatchCount = 0`、`maxHwErr = 0.025m`、`maxHlErr = 0.064m`，均 ≤ 0.35m；140 顆碎石最大長寬比 `1.487 ≤ 2.0`）。
- 修正 4（移動車輛通道寬度）：完成（Playwright 實測 10 局共 180 公里，玩家前方 30m 內 `corridorViolations = 0`，最小可通行寬度 `1.79m ≥ 1.5m`）。
- 記憶體與基本驗證：完成（`node --check game.js` 通過；連續滑 8.3 公里 `geometries` 維持 40、`textures` 維持 3 無洩漏；console 0 錯誤）。
- 實機流暢度與音效：未測試。

偏離規格的地方和原因：
- 無。

已知問題：
- 無新增已知問題；實機音效音量與實機觸控手感仍為未測試。

### 2026-12-22　Claude　階段 1　退回
驗收對象：`stage-1` 的 commit `48bef26`。

實測結果：
- 通過：植物淨空，520 段中 0 段侵入路面。
- 通過：失控值回復，平穩時 1.2 秒、甩尾時 0.6 秒，與規格一致。
- 通過：各種爛路與掉落物的失控值和抓地力在規格範圍內，單一爛路不會直接摔車，大型掉落物會摔車並顯示名稱。
- 通過：小貨車當場掉貨 195 次，落地後反應時間最短 2.06 秒，規格是 1.3 秒。
- 通過：連續滑 8 公里，幾何與貼圖數量沒有持續增加。測試掛鉤齊全，無程式錯誤。
- 未通過：積水、帆布、碎石的外觀與判定，以及移動車輛造成的通道變窄。
- 未測：實機流暢度、音效。

要修的項目：見「目前任務」的四項。

### 2026-12-22　Claude　階段 1　派工
基準是 commit `8aa3640`。實測 520 段路中有 36 段的植物伸進路面，最多約 0.7 公尺，對應規格 1A。

### 2026-12-23　Claude　使用者追加需求（由 Claude 直接實作）
內容：加入使用者提供的 8 台車（`vehicles.js`）；對向逆向超車、三寶機車偏移與自撞電線桿、山側水溝、可滑山壁、汽車急煞、機車閃避。數值都在 `TUNE`。

實測結果：
- 通過：175 公里內通道沒有窄於 1.5 公尺，350 公里內車輛沒有重疊，植物沒有侵入路面。
- 通過：威脅種類上限 0 次違規，車隊後喘息距離最短 100 公尺。
- 通過：繪製呼叫最多 298（上限 300），三角形約 37 萬，無程式錯誤。
- 通過：三寶偏移前至少留 1.6 秒，玩家 8 公尺內不會變換方向；超過 4.5 m/s² 的減速只出現在急煞中的車。
- 未測：實機流暢度、喇叭與輪胎聲的實際聽感。

### 2026-12-24　Claude　使用者追加：隨機天氣（由 Claude 直接實作）
內容：每局隨機安排下雨、起霧、雨霧路段；濕滑路面、雨絲、水花、車燈光暈、雨聲。數值在 `TUNE` 的「天氣」區。`__TEST.WX.force={rain,fog}` 可固定天氣。

實測結果：
- 通過：天氣約佔路程 38%（雨 15%、霧 15%、雨霧 8%），第一段在 450 公尺後。
- 通過：175 公里內通道沒有窄於 1.5 公尺，威脅種類上限 0 次違規，無程式錯誤。
- 通過：抽樣繪製呼叫最多 291（晴 273、雨霧 281、濃霧 291）。遠處車輛改為不畫輪子。
- 未測：實機流暢度、雨聲的實際聽感。
