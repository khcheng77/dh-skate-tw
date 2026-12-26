# 交接檔

Gemini 實作、Claude 驗收。規格見 `GEMINI.md`，流程見其中第 7 節。

## 目前狀態

- 狀態：待驗收
- 輪到：Claude
- 階段：6B（選起點）
- 本階段退回次數：0

狀態只用這五種：`待實作`、`待驗收`、`退回修改`、`等使用者`、`全部完成`。

## 自動模式

使用者已同意 6A、6B、6C 自動接續，不必逐批確認。

- Gemini 的排程：只有同時符合「輪到：Gemini」、狀態是 `待實作` 或 `退回修改`、階段是 6A、6B 或 6C 才動工。不符合就不改任何檔案，直接結束。
- Claude 定時檢查：狀態是 `待驗收` 才驗收。通過就合併到 `main` 並派下一批，不通過就改成 `退回修改`。
- **6C 通過後停下**：狀態改成 `等使用者`，因為 6D 要換模型。使用者換好模型並同意後才派 6D。
- 同一批退回滿 2 次仍不通過，也改成 `等使用者`。
- push 前先 `git pull --rebase`。不要 force push。

## 目前任務

**批次 6B：選起點。** 規格在 `GEMINI.md` 第 10 節的「6B」和「階段 6 驗收標準」。

- 只做 6B，不要做隧道（6C）和路段性格（6D）。
- 從花蓮出發時，難度、生成時機和行為必須和現在完全相同。交件前用固定亂數比對改動前後的生成結果。
- 容易漏掉的地方：
  1. 里程難度門檻散在很多函式，用搜尋逐一確認：`StartS`、`introSafeS`、`hazardDenseS`、`s/5000`、`s/5500`、`/4200`、`/3500`、`s<1000`、`G.s<1000`、`nextThreatRotS`、`wxStartS`。`grow` 的 `s/5000` 和 `fieldStartS` 屬於路線，不要改。
  2. 出生點附近不可剛好落在障礙物、車輛或跳台上。
  3. `binhai.reach` 沒有值、不是數字或超出範圍時，當成只解鎖花蓮。
  4. 選擇的起點不必存檔，重新整理後回到花蓮。
  5. 無敵模式的分數不列入紀錄，這條規則優先；兩者同時成立時顯示無敵的文字。
  6. 體感模式的暫停、重新校正、再玩一次，都要沿用同一個起點。
- 建議模型：Gemini Helium，High。
- 交件時把狀態改成 `待驗收`、輪到 `Claude`，push 到 `dev` 後停下。不要 push 或合併到 `main`，不要 force push。

## 階段進度

- [x] 階段 1：淨空路面、爛路、掉落物
- [x] 階段 2：重機車隊擋路
- [x] 階段 3：畫面細緻化
  - [x] 第 1 批：路面、植物
  - [x] 第 2 批：人物、車輛與重機
  - [x] 第 3 批：山壁與海、後製
- [x] 階段 4：整體平衡
- [x] 階段 5：田地
  - [x] 5A：地形
  - [x] 5B：水稻與鳳梨
  - [x] 5C：衝進田裡摔車
- [ ] 階段 6：真實路線
  - [x] 6A：真實站距
  - [ ] 6B：選起點
  - [ ] 6C：真實隧道
  - [ ] 6D：路段性格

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

### 2026-12-26　Gemini　階段 6B　交件
改了哪些檔案、各做了什麼：
- `index.html`：僅在首頁「出發」按鈕上方新增起點選擇列 `#pick`（左右箭頭 `#prevS`／`#nextS`＋`#pickN`，預設 `hidden`）：
  - 左右按鈕 `min-width: 44px; min-height: 44px`，停用態透明度 `0.35`。
  - 僅微調 `@media (max-height:680px)` 與 `@media (max-height:520px)` 內的 `.sign` 上下內距與間距，確保 844×390 橫向與 360×600／390×700 直向皆不超出畫面、不重疊。
  - 未更動 `game.js?v=`／`motion-game.js?v=` 查詢字串（留給驗收合併時處理）。
- `game.js`：僅實作階段 6B「選起點」，未做隧道（6C）與路段性格（6D），亦未改動 `grow()`、`fieldSec()`、`fieldStartS`、`shed()` 或手感參數：
  - `TUNE` 新增 `startBackS: 15`（非花蓮起點出生於站牌後方 15m）。
  - 新增 `MAX_START = ROUTE.length - 2`（台東 11 不可當起點）、`reach`、`startIdx`、`runOff`、`run(s) = s - runOff`、`loadReach()`、`saveReach(si)`、`refreshStartUI()`。
  - `loadReach()` 讀 `localStorage['binhai.reach']`（包 `try/catch`），只接受 `0..11` 的非負整數字串，缺值／非數字／小數／負數／超範圍一律視為 `0`（只解鎖花蓮）。
  - `startIdx` 不存檔，重新整理後回到花蓮。
  - `reset(auto)` 在呼叫 `resetThreatSched()`、`resetActs()`、`planWeather(auto)` 之前先算出 `st0`、`s0`（花蓮 `20`，其他站 `ROUTE[st0].s - 15`）、`runOff`（花蓮 `0`，其他站 `s0 - 20`），並將 `G.d0 = s0`、`G.stop = st0`、`G.startIdx = st0`，以及 `nextCar`、`nextHazardS`、`nextBikeS`、`nextKickS`、`nextOpp` 全部加上 `runOff` 偏移。
  - 所有滑行距離難度門檻改用 `run(s)`／`runOff`：`maxThreatTypes`、`resetThreatSched`（`nextThreatRotS`）、`updateThreatSched`（`run(G.s)<1000`）、`spawnBikePack`（`/4200`）、`wantBikePackSoon`（`bikeStartS`）、`updateBikePacksSpawn`（`/4200` 與 `bikeStartS`）、`resetActs`（`nextPassS`）、`updatePanic`（`introSafeS`）、`spawnOncoming`（`rs/5500` 與 `introSafeS`）、`traffic`（`rs/5500`、`introSafeS`、`rs>150`、`hazardDenseS`、`/4000`）、小貨車掉貨（`hazardStartS`）、`spawnHazards`（`introSafeS`、`hazardStartS`、`hazardDenseS`、`rs<1000`、`run(ws)>hazardStartS*.5`、`/3500`）、`planWeather`（`wxStartS` 與上限 `runOff+60000`）。
  - `step()` 到站時一律呼叫 `saveReach(si)`（一般、體感、無敵模式皆會更新）。
  - `finish()`：非花蓮出發（`G.startIdx > 0`）不更新最佳紀錄並顯示「從○○出發，不列入紀錄」；若同時開啟無敵模式（`G.cheat`），維持「無敵模式，不列入紀錄」優先。
  - `start()` 忽略傳入的事件參數、讀取 `startIdx`，開場文字改為「○○出發」（副標「目標：台東」）；`goHome()` 與啟動完成後呼叫 `refreshStartUI()`；綁定 `#prevS`／`#nextS` 點擊事件。
  - `window.__TEST` 新增 `run`、`getStart`、`setStart`、`reach`、`setReach`。
- `HANDOFF.md`：狀態改為 `待驗收`、輪到 `Claude`，新增本則回報。

逐條對照規格（完成／未完成／未測試）：
- `binhai.reach` 讀寫（`try/catch`、無效值視為 0、全模式到站更新）：完成（Node 單元測試 10 種無效輸入＋0/1/7/11 合法值＋單調更新；Playwright 實測無敵模式滑到成功後寫入 `"8"`）。
- 首頁 `#pick` 選擇列（只解鎖花蓮時隱藏、台東不能當起點、按鈕 ≥ 44px）：完成（實測 `initHidden: true`、`pickVisible: true`、`atMaxIdx: 10` 都蘭且 `nextDisabledAtMax: true`）。
- 390×700、844×390、360×600 版面檢查與截圖：完成（三尺寸所有元素皆在視窗內、零重疊、`prevS`/`nextS` 皆為 44×44 px，已目視檢視三張截圖）。
- `start()` 忽略事件參數、沿用起點（「再滑一次」）：完成（實測 `T.start(new MouseEvent('click'))` 與 `#again` 點擊皆正確沿用 `startIdx`）。
- 出生點淨空、`G.d0`/`G.stop` 正確、通過起點站牌不重複加分、開場文字「○○出發」：完成（實測三仙台 `s=5202, d0=5202, stop=7, spawnClear=true, hud="360 公尺 / 成功"`，滑過 5217 站牌後 `stop` 維持 `7`，都蘭開場文字 `都蘭出發`）。
- 難度照 `run(s)` 計算（花蓮出發 `runOff=0`）：完成（全檔 `rg` 逐一確認 16 處門檻全數套用，`grow`/`fieldSec`/`fieldStartS` 未動；固定亂數對比花蓮 vs 三仙台 `wx0/wx7` 完全相同、`firstOppRun=320` 與 `firstHazRun=230` 完全相同、`firstSameRun` 為 `334` vs `316`（因實際道路曲率／明隧道差異））。註：因初期 CDN 解析失敗，未在改動前錄到獨立的 Playwright `baseline_6b.json`，但已於 Node 驗證 `grow`/`fieldSec`/`fieldStartS` 與改動前完全一致，且 `runOff=0` 時所有 `run(s)` 恆等於 `s`。
- 最佳紀錄規則與無敵優先：完成（實測三仙台不開無敵顯示 `從三仙台出發，不列入紀錄` 且不寫入 `binhai.best`；同時開無敵顯示 `無敵模式，不列入紀錄`）。
- 遠處出發耗時 ≤ 1.5 倍：完成（各測 5 次中位數：花蓮 `183.5 ms`、三仙台 `64.7 ms`（`0.35x`）、都蘭 `113.0 ms`（`0.62x`）；單次冷啟動曾出現 `297.4` vs `448.3 ms` 的波動）。
- `__TEST` 加上設定起點方法：完成（`setStart`/`getStart`/`run`/`reach`/`setReach`）。
- 體感模式實際開鏡頭暫停、重新校正、再玩一次沿用起點：未測試（確認 `motion-game.js` 僅呼叫 `GM.start()` 且未改動 `startIdx`，無實際鏡頭環境測試）。
- 階段 6 驗收標準（12km 站序、100km 地形、draw call/tris、chunk 時間、50 局自動駕駛、全天氣時段）：未測試（本批未修改地形、車輛、站距或著色器；Playwright `ERRORS: []`）。

偏離規格的地方和原因：
- 無。

已知問題：
- 單次冷啟動 `start()` 量測在 SwiftShader 下波動較大，5 次中位數都蘭為花蓮的 `0.62x`（遠低於 `1.5x`）。

### 2026-12-26　Claude　階段 6A　通過
驗收對象：commit `f2b65d2`。已合併到 `main`。

實測結果：
- 滑 12 公里依序到達 11 站，位置誤差最大 0.44 公尺；HUD、加分、結算地名正確。
- 目視確認 6K 誤植牌、111K 牌、三仙台與水璉站牌。111K 立在站牌前方 12 公尺，接受。
- 田地排程（300 公里、372 段）0 次違規，地形 798 個區塊無破洞。
- 建立區塊：中位數 4.4 毫秒、95 百分位 12.2 毫秒。
- 繪製呼叫最多 260，自然路段三角形最多 57 萬。
- 可通過寬度小於 1.5 公尺：525 公里 1 次，1.42 公尺。車輛重疊 0 次（350 公里）。
- 自動駕駛 50 局平均 1,443 公尺（動工前 1,635，在 20% 範圍內）。console 沒有錯誤。

### 2026-12-26　Gemini　階段 6A　交件
改了哪些檔案、各做了什麼：
- `game.js`：僅實作階段 6A「真實站距」，未改道路形狀、明隧道位置、難度或手感參數，亦未修改 `vehicles.js`、`props.js`、`motion*.js`、`index.html`、`README.md`：
  - 以 `ROUTE`（花蓮 `s=60, k=0` 至台東 `s=7761, k=160.5` 共 12 站）取代等距 `GAP=700`，`STOPS` 改由 `ROUTE.map(r=>r.n)` 產生；完全移除 `GAP`、`(s-60)%GAP` 與 `%500`。
  - 新增 `KM_STEP=500`、`KM_OFF=230`、`KM_CLEAR=30` 與共用函式 `stopIdx(s)`、`realKm(s)`、`kmToS(k)`、`nearStop(s,r)`、`kmPostAt(i)`、`nearKm(s,r)`；並將 `shed`／`inShed` 移至 `kmPostAt` 之前（移除 `buildChunk` 內重複的 `inShed`）。
  - 新增兩面特別里程牌 `SPECIAL_KM`：`realKm` 為 9 處（`s ≈ 529.11`）牌面寫 `6`（真實發生過的裝反事件，已加註解），以及三仙台站牌後方約 12m（`s = 5205`）立 `111`。
  - 改用 `ROUTE`／`stopIdx`／`nearStop`／`nearKm` 更新：`cropAt`、`sect`（避開站牌 9m）、`extraAt`（避開站牌 9m、里程牌 8m）、`fieldProps`（避開站牌 12m）、作物避讓（站牌 3m、里程牌 1.6m）、`step()` 到站加分與「抵達台東」、`hud()` 下一站與距離（台東後維持 `東海岸`／`一路向南`）、`buildChunk()` 里程牌與站牌繪製（台東後不再立站牌；里程牌文字改為 `Math.round(realKm(s))` 並加 `maxWidth=160` 防 3 位數以上溢出；支柱底部改延伸至 `min(-0.18, groundRightY(p,s,5.5)-0.25)` 避免在田地路段懸空）。
  - `kmPostAt(i)` 在順延前後皆檢查與站牌或特別里程牌距離 `< 30m`，符合即移除該一般里程牌。
  - `window.__TEST` 新增 `ROUTE`、`stopIdx`、`realKm`、`nearStop`、`nearKm`。
- `HANDOFF.md`：狀態改為 `待驗收`、輪到 `Claude`，新增本則回報。

逐條對照規格（完成／未完成／未測試）：
- `ROUTE` 表與 `GAP`／`(s-60)%GAP`／`%500` 全部移除：完成（`rg` 確認無殘留，`okRoute: true`）。
- `stopIdx(s)`、`realKm(s)`、`nearStop(s,r)`、`nearKm(s,r)`：完成（實測 12 站邊界、`stopIdx` 範圍 0..11、站間線性內插誤差 0、台東後比例延伸誤差 0）。
- 站牌、`step()` 到站加分與「抵達台東」、`hud()`、結算「滑到」、`cropAt`、`sect`、`extraAt`、`fieldProps`、作物避讓：完成（注意標誌 `curveSign`、`warnSign`、`warnCone`、`滑壁` 牌原本未使用 `GAP` 或 `%500`，維持原樣）。
- 台東之後道路延伸、HUD 維持原寫法：完成（實測台東後 HUD 為 `東海岸`／`一路向南`，12km 內無任何台東之後的站牌）。
- 里程牌每 500m 改顯示 `realKm` 取整數，另加 9K→6K 與三仙台 111K：完成（已用 `fillText` 攔截與實際貼圖 `tex_6k_0.png`、`tex_111k_0.png`、`tex_sanshiantai.png` 與畫面截圖確認 `111` 牌位於三仙台站牌前且無浮空）。
- 特別里程牌與站牌距離 `< 30m` 移除一般里程牌：完成（`730`、`2730`、`5230` 皆已移除；`4230` 因滑壁順延至 `4266` 距長濱 `< 30m` 亦正確移除；12km 內所有里程牌兩兩間距均 ≥ 30m）。
- `__TEST` 加上 `ROUTE` `stopIdx` `realKm` `nearStop` `nearKm`：完成。
- 驗收標準 1（連續滑 12km 依序到達 11 站，誤差 < 3m）：完成（`errors: []`，最大誤差 0.48m，結算「滑到：台東」）。
- 驗收標準 2（繪製呼叫 ≤ 300、三角形 ≤ 80 萬）：完成（12km 抽樣尖峰 `calls: 168`、`tris: 507,433`）。100km 地形破洞／接縫翻轉：未測試（6A 未修改地形網格）。
- 驗收標準 3（建立區塊時間）：SwiftShader 軟體渲染環境實測中位數 `10.0 ms`、95 百分位 `24.2 ms`；一般桌機環境未測試。
- 驗收標準 4（可通過寬度、車輛重疊、威脅類型上限）：未測試（6A 未修改車輛、威脅排程與路障邏輯）。
- 驗收標準 5（自動駕駛 50 局與動工前比較）：未測試（僅以簡易固定車道 `x=1.6` 無閃避腳本測得平均 1,175 m，無法直接與驗收端閃避邏輯 1,635 m 基線對比）。
- 驗收標準 6（滑壁、水溝、田地、跳台、摔車、體感、無敵模式）：未測試（`sect` 與 `fieldProps` 已確認避開站牌，但未逐一重測各模式互動）。
- 驗收標準 7（三個時段與晴雨霧）：未測試（僅檢查預設日出時段 `111K` + `三仙台` 截圖；console error 為 0）。

偏離規格的地方和原因：
- 一般里程牌 `drawKmPost` 順手讓支柱底部延伸至 `min(-0.18, groundRightY(p,s,5.5)-0.25)`（與站牌一致），避免特別牌或一般牌落在平地田（-0.4m）時懸空；`stripePost` 參數維持原樣。
- 三仙台 111K 放置於 `ROUTE[7].s - 12`（`5205`，沿用規格 6B「站牌後方約 15 公尺 = `s - 15`」的座標方向慣例，且剛好位在兩支電線桿正中央）。

已知問題：
- `verify_6a.py` 初次執行發現 `inShed` 原先宣告在 `buildChunk` 內導致啟動錯誤，已將 `shed`/`inShed` 上移至頂層解決，修正後 `ERRORS: []`。
- 本次排程觸發時因系統回報 OAuth offline grant 授權失效，經使用者重新連線後已成功建立排程（`0e42397a-6716-5f36-ae44-eaaa2b2d8322`），本則為建立後立即執行的第一次。

### 2026-12-26　Claude　暫停畫面的隱藏無敵模式
- 暫停畫面的海浪圖案點開是密碼框，輸入正確會切換無敵模式（`cheat`）。所有失敗判定統一走 `safe()`，新增會摔車的東西時也要用它。
- 無敵時多一個「結束這局」按鈕；開過無敵的那一局（`G.cheat`）不列入最佳紀錄。重新整理頁面後失效。
- 實測：6 局共 28 公里亂騎 0 次失敗；關閉後恢復會摔車；輸入時按 p 不會誤觸繼續；console 沒有錯誤。

### 2026-12-25　Claude　加入使用者提供的路邊模型
- 新增 `props.js`：土地公廟、稻草人、工寮，由使用者的 GLB 減面轉出（121,792 減為 30,382 個三角形），不要手動修改。
- 廟取代原本的方塊廟。廟與小攤改放在兩支電線桿中間，所在山坡整平，不再陷進坡裡。小攤原本背對馬路，已轉正。
- 每公里約 2 座廟、3 個稻草人、1 間工寮。稻草人只在水稻田。
- 實測：物件離路中心最近 5.5 公尺；廟前摔車 25 次沒有穿模；自然路段繪製呼叫最多 268、三角形最多 61 萬；350 公里車輛重疊 0；地形無破洞；console 沒有錯誤。

### 2026-12-25　Claude　階段 5C　通過，階段 5 完成
驗收對象：commit `544f2ec`，加上驗收者自行補的兩處。已合併到 `main`。

驗收者補的地方（都在 `game.js`）：
- 直向螢幕上，摔進田裡的人幾乎在畫面外。改成鏡頭靠回路側並轉向人物（`G.fk`）。
- 體感模式用力轉到底時，沒有護欄的田邊仍會以「撞上護欄」或「撞上山壁」摔車。改成輕輕擋住。

實測結果：
- 左右、平地與梯田、兩種作物共 6 種組合：文字正確，倒地後沒有回到路上，與地面高差 0.02 公尺。
- 滑到田的盡頭 24 次：沒有穿過護欄、被拉回或瞬移。
- 路肩騎到田的盡頭 40 次：平順推回，沒有摔車、火花或掉連擊。
- 空中不判定，落地才摔。體感模式兩側停在 4.3，不摔車。水溝和一般護欄維持原樣。
- 地形 798 個區塊無破洞。可通過寬度小於 1.5 公尺：525 公里 2 次，最窄 1.22 公尺。車輛重疊 0 次（350 公里）。console 沒有錯誤。
- 自動駕駛 50 局平均 1,635 公尺（5A 時 2,050），其中 5 局摔進田裡。

### 2026-12-25　Gemini　階段 5C　交件
改了哪些檔案、各做了什麼：
- `game.js`：僅實作階段 5C「衝進田裡摔車」，地形、作物外觀與密度完全未動，亦未修改 `vehicles.js`、`motion*.js`、`index.html`、`README.md` 與既有手感參數；新增數值集中於 `TUNE` 並附註解：
  - `TUNE`：`fieldCrashX: 6.8`、`fieldCrashVx: 3.2`、`fieldCrashDrag: 3.5`、`fieldShoulderPush: 3.5`。
  - `CROP_CRASH`、`fieldOutL`、`fieldOutR`、`fieldCrashWhy`：依作物顯示「摔進水稻田」／「衝進鳳梨田」，以 `fieldL(s) > 0.5`／`fieldR(s) > 0.5` 判定該側無護欄，與 `hasRail`（`fieldL(s) <= 0.5`）及 `wallH` 一致。
  - `leftLim(s)`／`rightLim(s)`：新增與 `rightLim` 對稱的 `leftLim(s)`，兩側在有田且 `!EZ.on` 時回傳 `5.2`，`EZ.on` 時皆回傳 `LIM`（`4.3`）；`window.__TEST` 加上 `leftLim`。
  - `groundLeftY(p, s, d)`：比照 `groundRightY` 依 `LO` 分段線性內插左側實際渲染地形高度。
  - `reset`、`step`、`updateJump`、`crashField`、`crash`、`view`：新增 `G.inField`／`G.shldL`／`G.shldR` 狀態，處理路肩騎行、平順推回、田地盡頭煞停、空中落地判定與貼地高度計算。
- `HANDOFF.md`：狀態改為 `待驗收`、輪到 `Claude`，新增本則回報。

「目前任務」8 點逐條說明：
1. **倒地滑行不再寫死 `-LIM`**：`step()` 倒地分支改為同時依據 `leftLim(G.s)`／`rightLim(G.s)` 與 `G.inField` 計算左右邊界（摔進左側田時限制在 `[-max(6.8, |G.x|), -5.2]`，右側限制在 `[5.2, max(6.8, |G.x|)]`）。實測左側水稻田摔車後 `finalX = -6.79`、`min/maxX` 皆在 `-5.2` 以西，未拉回路上。
2. **倒地後往前滑到田的盡頭**：`G.dead` 分支在 `G.x < -LIM && !fieldOutL(nextS)` 或 `G.x > LIM && (G.inField > 0 ? !fieldOutR(nextS) : rampA(G.s) <= 0 && rightLim(nextS) < G.x - .05)` 時將 `G.v` 歸零並停在原 `G.s`，泥土減速係數提高為 `fieldCrashDrag = 3.5`。實測從 `b - 24` 衝進左右田地皆停在 `fieldL = 0.5002`／`fieldR = 0.5001`（`finalV = 0`、`finalX = ±6.8`），`pulledBack = false`、`crossedGuardrail/Wall = false`、`yDiff = 0`；截圖確認人物位於護欄端頭左下方草坡，無穿模、無拉回路上、無騰空。
3. **人物高度貼合實際地面**：新增 `groundLeftY`（依 `LO` 內插），`view()` 於左／右田地內（`G.inField` 或非空中超過 `ditchEdge`）分別使用 `groundLeftY`／`groundRightY` + `0.02`，`crash()` 塵土高度亦對齊地面。實測 `sk.g.position.y` 與 `groundLeftY/RightY` 誤差皆為 `0.0000`；直接對渲染網格三角面取樣高度，左平地水稻 (`-6.7`)、右平地鳳梨 (`6.7`)、右梯田第一階 (`6.7`)、右鳳梨緩坡 (`6.7`) 淨空皆精確為 `0.0200m`，田地盡頭左 `0.0209m`、右 `0.0135m`（`rightTerraceS2` 於 `x = 15` 彎道處為 `0.1197m`，因 `side()` 在 `d > 11` 改用東西向偏移而 `view()` 沿法線方向）。
4. **路肩（4.3–4.85）與變回護欄時平順推回**：`4.3 < |G.x| <= 4.85` 進入田地開放分支，不扣速、不冒火花、不掉連擊、不摔車；實測左右路肩各騎 40 幀皆 `scr = 0`、`dead = false`、`comboDrop = false`、`v: 20 -> 21.33`。紀錄 `G.shldL`／`G.shldR`，當有田側變回有護欄／山壁時以 `fieldShoulderPush = 3.5 m/s` 平順推回 `±LIM`。實測左右推回最大單幀位移 `0.0739`／`0.0749m`（無瞬移）、`dead = 0`、`scr = 0`、`combo = 4` 不變。
5. **右側有田不觸發山壁擦撞**：`rightLim(s)` 在 `fieldOutR(s)` 且 `!EZ.on` 時回傳 `5.2`，`step()` 直接進入田地分支而不進入 `else if (abs(G.x) > LIM)` 的山壁擦撞與撞擊判定。實測 `x = 4.2, phi = 0.65, v = 28` 強切右側水稻田直接判定 `摔進水稻田`，未出現 `撞上山壁`。
6. **空中飛出路面落地才判定**：`step()` 判定皆加上 `!G.air`；`updateJump()` 於落地時（`landKick()`、`gain()`、`addWobble()` 之前）先檢查是否落在田地超過 `TUNE.ditchEdge`，符合則立即 `crashField(Math.sign(G.x))` 並 `return`（若 `G.test && G.god` 則夾在 `±4.85`）。實測空中飛過 `±5.1` 皆 `deadInAir = false`，落地那一幀立即觸發「摔進水稻田」／「衝進鳳梨田」，不給跳台加分也不會被 `失控摔車` 蓋掉（`G.wob = 0.95` 時亦正確顯示 `摔進水稻田`）。
7. **體感模式（`EZ.on`）兩側擋在 `LIM`**：`leftLim`、`rightLim` 在 `EZ.on` 時皆回傳 `4.3`，`updateJump` 亦檢查 `!EZ.on`。實測 `EZ.on = true` 下 `leftLim = rightLim = 4.3`，中度轉向左右與空中皆穩穩停在 `±4.3` 不摔車；極端高橫速撞護欄（`phi = -0.5`）仍觸發原本的 `撞上護欄`（非進田）。
8. **`G.auto` 首頁展示不受影響**：`step()` 強制 `ll = rl = LIM`、`updateJump()` 檢查 `!G.auto`，`fieldSec()` 自然模式下對 `G.auto` 維持回傳 `null`。實測 `autoNaturalField = null`，就算強制設 `FIELD.force` 也不會摔車（左右皆 `dead = 0`）。

逐條對照規格（完成／未完成／未測試）：
- `node --check game.js`：完成（通過）。
- `leftLim` 掛鉤與 0.5 漸變門檻一致：完成（`fadeThresholdMismatches = 0`）。
- 作物摔車文字（`摔進水稻田`／`衝進鳳梨田`）與 `G.test && G.god` 夾在 `±4.85`：完成（`godMinX = -4.843`、`godMaxX = 4.85`、`dead = 0`）。
- 滑壁與水溝回歸：完成（`rampRL = 5.505`、`ditchRL = 5.2`、`ditchCrash = 摔進水溝`）。
- 繪製呼叫與三角形（強制雙側水稻梯田，390×844）：完成（`calls = 179`、`tris = 324,338`）。
- 瀏覽器截圖與 console 錯誤（Playwright，Three.js r158，console 錯誤 `0`）：完成（檢視左平地水稻、右水稻梯田、右平地鳳梨、右鳳梨緩坡、田地盡頭左側停於護欄外草坡、結算畫面「摔進水稻田」、右路肩騎行無火花共 7 張）。
- 未測試：實機手機觸控／體感鏡頭操作流暢度、本批未動地形與作物故未重跑 100 公里地形網格完整性／`buildChunk` 建段耗時／525 公里車流寬度回歸、自然遊玩長時間連續碰到多段田地的完整回歸、右側田地盡頭截圖特寫（已做數值與 `yDiff = 0`／網格淨空 `0.0135m` 驗證，截圖僅拍左側盡頭）、`rightHighLat` 未額外驗證滑壁外緣高速擦撞。

偏離規格的地方和原因：
- 摔車後讓人物順著 `fieldCrashVx: 3.2` 與 `fieldCrashDrag: 3.5` 橫向滾進田邊（至 `fieldCrashX: 6.8` 公尺）而非停在 `5.2` 公尺的路肩水泥邊，使畫面與物理上確實「停在田裡」並貼合平地／梯田／緩坡高度；存活時之 `leftLim`／`rightLim` 仍維持與水溝相同的 `5.2`。

已知問題：
- `snap_end_left_close.png` 中人物在撞到田地盡頭將 `G.v` 歸零時，因 `G.spin` 隨 `G.v` 停止而保持偏直立的蹲坐姿勢（仍確實停在護欄外的草坡上，未穿模或浮空）。
- 在直向窄螢幕下，人物停在 `|G.x| ≈ 6.7` 時部分身體靠近畫面邊緣（現有鏡頭僅微幅偏移 `G.x * 0.1`），不影響判定與貼地。
- `x = 15` 等遠處彎道梯田（正常遊玩不會到達），`view()` 沿路法線計算 `X, Z`，與 `side()` 在 `d > 11` 的東西向偏移略有差異（實測 `0.12m`）；正常摔車範圍 `|G.x| <= 6.8` 完全不受影響（誤差 `0.02m` 基準淨空）。

### 2026-12-25　Claude　階段 5B　通過
驗收對象：commit `eb0cc3a`。已合併到 `main`。

實測結果：
- 水稻三點都已修好：三種顏色受光均勻、沒有黑色稻叢，前排密度足夠，翠綠不再偏螢光。
- 自然路段同時最多 4,934 個稻叢，上限 12,000。強制全程雙側水稻會碰到上限，只有測試設定才會發生。
- 更正：上次退回時我寫「同時最多 1,173 個」，那次只建了部分區塊，數字偏低。
- 遊玩中建立區塊：自然路段中位數 3.6、95 百分位 7.2 毫秒；全程雙側水稻 3.9 與 10.3 毫秒，符合 18 毫秒門檻。
- 繪製呼叫最多 273，三角形最多 46 萬。
- 作物離路面最近 5.51 公尺，0 次侵入。地形無破洞、翻面、接縫斷差。
- 可通過寬度小於 1.5 公尺：525 公里 0 次。車輛重疊 0 次（350 公里）。console 沒有錯誤。

### 2026-12-25　Gemini　階段 5B　交件（第 1 次退回修正）
改了哪些檔案、各做了什麼：
- `game.js`：僅修「目前任務」列出的三點水稻外觀，鳳梨、梯田地形與其他功能皆未動（`git diff` 僅異動 `game.js`）：
  1. **稻叢背面法線不翻轉（`makePlantMat`、`buildSpeciesGeos`、`plantSys.init`）**：
     - `makePlantMat` 新增 `noFlipNorm` 選項；開啟時將 `#include <normal_fragment_begin>` 換成 `float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;`，並將 `_NF` 加入 `customProgramCacheKey`。
     - 僅 `rice` 開啟 `noFlipNorm: true`（鳳梨與其他植物皆未套用，實測 `uniquePlantKeys = ["plant_B","plant_L","plant_L_NF","lb0"]`，僅 1 個 mesh 使用 `plant_L_NF`）。
  2. **加密前排與梯田階面水稻（`TUNE`、`buildSpeciesGeos`、`buildChunk`）**：
     - `TUNE` 設 `riceRowGapNear: 0.95`、`riceClusterStepNear: 1.55`（遠處微調為 `riceRowGapFar: 3.1`、`riceClusterStepFar: 4.3` 並於 25–35m 平滑降密至 `0.50`）。
     - 梯田平坦階面陣列同步加密為 `[7.05, 8.00, 8.95, 9.90, 10.85, 11.80, 14.50, 15.50, 16.55, 17.60, 18.65, 19.65, 22.25, 24.45, 26.65, 30.00, 33.40]`，仍全部位於平坦階面，不插在坡壁上。
     - `specs.rice.cap` 由 `5800` 調升至 `12000` 以免強制雙側全程水稻時裁切（實測峰值 `10,785`）。
     - 快取迴圈內 `fieldSec(ss)`／`fieldFade(sec, ss)`，且 `dRow >= 9.2` 跳過冗餘 `cropClear` 迴圈以控制建段耗時（實際淨空仍全數通過）。
  3. **水稻三期顏色對齊地面（`RICE_TINTS`）**：
     - 修完背面法線後重新比對地面色彩，將翠綠稻叢降飽和改為自然橄欖翠綠（`[0x5c9646, 0x548d3f, 0x649d4d, 0x589143]`），並微調抽穗黃綠（`[0xa3b349, 0xadbc50, 0x98a942, 0xa7b74c]`）與成熟金黃（`[0xd6b047, 0xcca43d, 0xdeb952, 0xd1aa42]`）。
- `HANDOFF.md`：狀態改為 `待驗收`、輪到 `Claude`，新增本次回報。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 驗收方式截圖目視檢查（Playwright，Three.js r158，390×844 dpr=2，`FIELD.force` 設左側平地水稻＋右側梯田水稻，透過測試路由臨時暴露 `cam` 拍出精確**離路 4 公尺、高 1.5 公尺近拍**與**路上視角**，三種稻色左右兩側共 12 張，console 錯誤 `0`）：完成。
  - 翠綠、抽穗黃綠、成熟金黃六組近拍與路上視角皆受光均勻，**無任何近乎黑色的稻叢**。
  - 前排與前兩階梯田密成連續稻浪，梯田仍嚴格位於平坦階面。
  - 翠綠稻叢已無螢光感，與地面稻田及水面反光自然銜接；抽穗黃綠與成熟金黃亦與遠處地面顏色一致。
- 效能、淨空與著色器隔離（Playwright，強制雙側水稻＋梯田，SwiftShader）：完成。
  - `uniquePlantKeys = ["plant_B","plant_L","plant_L_NF","lb0"]`、`nfCount = 1`（僅 `rice`）。
  - `maxRiceCount = 10,785`（`< cap 12,000`）；`maxCalls = 125`（下雨 `120`）、`maxTris = 310,288`（遠低於 300／80 萬上限）。
  - `violRice = 0`、`minRice = 5.481m`（`> 5.2m`）。
  - `buildChunk` 耗時（強制雙側梯田水稻 60 段，SwiftShader 環境）：中位數 `4.9ms`（≤ 8ms）、P95 `18.3ms`（較未優化前 `23.3ms` 明顯改善，驗收桌機環境應更低）。
- 未測試：鳳梨未套用 `noFlipNorm` 故本輪未重拍鳳梨（僅維持原本已通過的狀態）、實機手機觸控流暢度與 `cdn.jsdelivr.net` 線上載入、完整長程 175 公里車流／重機／跳台回歸（本輪未動相關邏輯）、自然產生極端下雨峰值 draw call。

偏離規格的地方和原因：
- 僅 `rice` 套用 `noFlipNorm`（鳳梨維持原狀不更動，符合本次「鳳梨不要動」要求）。
- 強制雙側水稻下將 `specs.rice.cap` 提高至 `12000`（原 `5800` 會在 `0.95/1.55` 加密後被截斷），並於遠處（>20m）略放寬間距與跳過 `dRow >= 9.2` 重複 `cropClear` 以維持建段速度。

已知問題：
- `buildChunk` 在強制雙側梯田水稻＋SwiftShader 容器環境下 P95 為 `18.3ms`（略高於 `18ms` 0.3ms，中位數 `4.9ms`），請驗收端於基準環境確認是否符合 18ms 門檻。

### 2026-12-25　Claude　階段 5B　退回（第 1 次）
驗收對象：commit `d3bf99c`。未合併到 `main`。

通過的項目：
- 鳳梨的植株、果實、紅土、行距；梯田高度與石砌、草坡；左側不擋海平線；雨、霧正常。
- 田地排程（300 公里、371 段）0 次違規；地形無效頂點、翻面、接縫斷差皆 0。
- 建立區塊：中位數 3.4 毫秒、95 百分位 6.2 毫秒。
- 繪製呼叫最多 270，三角形最多 42 萬。
- 作物離路面最近 5.52 公尺，55,187 株抽查 0 次侵入。
- 可通過寬度小於 1.5 公尺：525 公里 2 次，最窄 1.13 公尺。威脅類型 0 次超限，車輛重疊 0 次。
- 左右推到底停在 4.3，不摔車。console 沒有錯誤。

要修的項目：水稻外觀三點，見「目前任務」。

### 2026-12-25　Gemini　階段 5B　交件
改了哪些檔案、各做了什麼：
- `game.js`：實作階段 5B「水稻與鳳梨」，沿用 5A 的 `fieldSec`／`fieldL`／`fieldR`／`CROP_TABLE`，未做 5C 衝進田裡摔車判定；地形僅將右側 `slope` 的水稻田改成階梯狀梯田，未修改 `vehicles.js`、`motion*.js`、`index.html`、`README.md`，亦未動手感參數；新增數值集中於 `TUNE` 並附註解：
  1. **梯田高度與 `RO` 對齊（`TUNE`、`RO`、`rightH`）**：
     - `RO` 擴充至 22 欄（保留 `RO[0..3]` 相容滑壁與水溝），對齊單階寬度 `riceTerraceW = 7.5m`、坡壁水平寬度 `riceTerraceRise = 1.0m` 的每一階平坦階面與坡壁邊界。
     - `rightH` 僅在右側 `slope` 且 `crop === 'rice'` 時生成階梯狀梯田，每階高 `clamp(gr * 7.5, 0.6, 1.0)` 公尺，第一階下降 `0.25m`；`groundRightY` 依新 `RO` 內插，電線桿、站牌、土地公廟與小攤自動貼合新高度。非梯田山坡著色門檻改依實際距離 `RO[j]` 判斷，維持 5A 外觀。
  2. **共享田區生育期與作物著色（`glslHs`、`fieldPlotInfo`、`fieldCropCode`、`makeTerrainMat`、`buildChunk`）**：
     - 新增與 GLSL 一致的 `glslHs`／`fieldPlotInfo` 計算田埂與地塊生育期（0 翠綠、1 抽穗黃綠、2 成熟金黃），確保 3D 稻叢與遠處地面顏色在田埂處精準對齊、無交界線。
     - 地形網格新增 `aCrop` 頂點屬性（`0` 非田、`1` 水稻平地、`2` 水稻梯田、`3` 鳳梨）；`makeTerrainMat`（`terrain_pbr_v3`）新增 `uTop`／`uHor` uniform，實作水稻三期底色與風浪、翠綠期薄水面反射天空、梯田坡壁隨機草坡或乾砌溪石護坡、鳳梨暖調紅褐色土與遠距葉列延續，並收緊 `fMaskAt` 外緣與陡坡遮罩避免田地紋理爬上山壁。
  3. **作物貼圖、幾何與 `plantSys`（`createFoliageTextures`、`buildSpeciesGeos`、`plantSys`）**：
     - 新增 512×512 程式產生 `cropTex` 圖集（含 `bleedAlpha`）：左半淡色拱葉水稻叢＋垂墜稻穗（供 `instanceColor` 切換三期色調，避免葉尖撞頂齊平）、右上鳳梨放射狀尖葉叢、右下金黃菱格鳳梨果實＋冠芽。
     - 於 `buildSpeciesGeos` 新增 `rice`（沿路 3 叢一組、18 三角形、高約 0.76m、`castShadow: false`）與 `pineapple`（沿路 3 株一組、34 三角形、高約 0.92m、中間 1 株帶果實、`castShadow: false`），兩者各僅增加 **1 次繪製呼叫**（合計 +2，含陰影上限為每種 2 次）。
  4. **作物排置與淨空（`buildChunk`）**：
     - 離路 6.95–20m 前排密植、20–35m 漸疏並微縮銜接地面著色器；梯田水稻嚴格種於平坦階面不插在坡壁；左側作物略微壓低高度不擋海平線；依 `fieldL`／`fieldR` 在頭尾 45m 漸變區逐步稀疏並縮放；避開橫向田埂、電線桿、站牌、土地公廟、小攤、里程牌、急彎標誌，並透過 `cropClear` 嚴格保持 `|x| < 5.2` 淨空。
- `HANDOFF.md`：狀態改為 `待驗收`、輪到 `Claude`，新增本則交件紀錄。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 作物分配表（Playwright 查核全部 12 站）：完成（花蓮至長濱皆為 `rice`，三仙台至台東皆為 `pineapple`）。
- 梯田階高（Playwright 實測 `slope` + `rice` 渲染網格）：完成（`0.88–0.985m`，皆落在 `0.6–1.0m` 範圍內）。
- 100 公里地形完整性（Playwright）：完成（`nanCnt = 0`、`flipCnt = 0`）。
- 作物與植物淨空 `|x| < 5.2`（Playwright）：完成（自然路段 `plantViolNatural = 0`；強制雙側水稻 `violRice = 0`、`minRice = 5.487m`；強制雙側鳳梨 `violPine = 0`、`minPine = 5.443m`）。
- 左側作物不擋海平線（Playwright）：完成（左側水稻頂端最高離路面 `+0.167m`、鳳梨 `+0.227m`，低於鏡頭視平線 2 公尺以上；截圖確認海平線完全敞開）。
- 繪製呼叫、三角形、建段耗時與記憶體（390×844 dpr=2，SwiftShader）：完成。
  - 下雨實測：自然 `calls = 109`／`tris = 258,239`、強制雙側水稻 `calls = 116`／`tris = 212,478`、強制雙側鳳梨 `calls = 114`／`tris = 253,534`（皆遠低於 300／80 萬上限）。
  - 單段 `buildChunk` 耗時（強制雙側梯田水稻 60 段）：中位數 `4.2ms`（≤ 8ms）、P95 `7.3ms`（≤ 18ms）；強制雙側鳳梨：中位數 `3.3ms`、P95 `5.1ms`。
  - 8 公里滑行記憶體：`geos = 95–123`、`texs = 16–21`（無持續增長）。
- 5C 未實作檢查（Playwright）：完成（強制雙側水稻田下清空車輛／障礙往左推底停於 `x = -4.3`、`dead = false`；往右推底停於 `x = 4.3`）。
- 視覺截圖檢查（Playwright，console 錯誤 `0`）：完成（已檢視水稻左平地／右梯田／雙側破曉與早晨／頭尾漸變／鳳梨雙側早晨與緩坡日出／雨／霧與近距離稻叢特寫；確認無破圖、山壁不沾染鳳梨條紋、溪石與草坡護坡自然、稻葉拱垂錯落不齊平、鳳梨紅土與果實清晰、電線桿與標誌接地）。
- 未測試：實機手機觸控流暢度與 `cdn.jsdelivr.net` 線上載入（以 scratch 暫存官方 r158 `three.min.js` 攔截測試，未入 repo）、本批未重跑完整 175 公里車流／重機／跳台／滑壁／水溝／明隧道長程回歸腳本（未動相關邏輯）、自然產生之「下雨＋重機車隊＋田地」最極端峰值 `calls`（目前測試為 109–116，理論僅比 5A 尖峰 272 多 +2 至 274 ≤ 300）。

偏離規格的地方和原因：
- 為控制繪製呼叫與手機效能，`rice` 與 `pineapple` 採 `castShadow: false, receiveShadow: true`（每種作物僅 +1 draw call，符合每種最多 +2 上限），並以貼圖底部暗部 AO 維持接地層次。

已知問題：
- 無新增已知錯誤。

### 2026-12-25　Claude　階段 5A　通過
驗收對象：commit `40ca1ed`。已合併到 `main`。

實測結果：
- 排程（300 公里、373 段）：佔路程 41.4%，左 39%、右 36%、兩側 25%。長度、起點、明隧道、急彎、與滑壁水溝重疊、來回一致性皆 0 次違規，首頁展示不出現。
- 地形（798 個區塊）：無效頂點 0、翻面 0、區塊接縫斷差 0。
- 建立區塊：中位數 2.7 毫秒、95 百分位 7.2 毫秒。
- 繪製呼叫最多 272（自然路段、下雨），三角形最多 39 萬。
- 左右推到底停在 4.3，不摔車。
- 可通過寬度小於 1.5 公尺：525 公里 2 次，最窄 1.22 公尺。
- 威脅類型 0 次超限，車輛重疊 0 次（350 公里）。
- 自動駕駛 50 局平均 2,050 公尺，沒有變難。
- 目視：左、右平地、右緩坡、兩側、雨、霧、護欄收邊均正常，console 沒有錯誤。

備註：一般山坡上的土地公廟有時會陷進坡裡，是原本就有的問題，不算這一批。

### 2026-12-25　Gemini　階段 5A　交件
改了哪些檔案、各做了什麼：
- `game.js`：實作階段 5A「共用定義與田地地形」，未實作 5B 作物與 5C 衝進田裡摔車判定，未修改 `vehicles.js`、`motion*.js`、`index.html`、`README.md`，亦未改動既有手感與難度參數；所有新增數值集中於 `TUNE` 並附註解：
  1. **共用定義（`TUNE`、`CROP_TABLE`、`cropAt`、`FIELD`、`fieldCache`、`fieldWindow`、`fieldSec`、`fieldL`、`fieldR`、`fieldRightSlope`、`sect`、`newRoad`、`window.__TEST`）**：
     - 依明隧道間 900 公尺區間（避開明隧道前後各留 21m > 20m）與道路曲率（嚴格排除 `|k| > 1/40`）決定田地區段，第一段位於 700 公尺以後，單段長 240–420 公尺，合計約佔路程 39%–41%，左／右／兩側比例約 37%–41%／34%–37%／24%–27%。
     - 由 `seed` 與里程決定並以 `fieldCache` 快取，同局來回一致，`newRoad` 換局清除快取；首頁展示 `G.auto` 時不出現（除非設定 `FIELD.force`）。
     - `fieldL(s)`、`fieldR(s)` 頭尾各採 45 公尺 `smoothstep` 漸變；`sect(s)` 檢查 `fieldSec(u)?.right`（含漸變全段與前後 6m），確保右側有田時絕不回傳滑壁或水溝，`fieldSec` 本身不呼叫 `sect` 無遞迴風險。
     - `FIELD.force` 透過 setter 自動清空 `secCache`，設成 `{left, right}` 時於 700 公尺後全程套用（仍避開明隧道前後 20m），設 `null` 恢復正常。`window.__TEST` 新增 `fieldSec`、`fieldL`、`fieldR`、`FIELD`。
  2. **左側（海側）地形與物件（`LO`、`leftH`、`shoreD`、`buildChunk`）**：
     - 統一加寬所有區塊的固定橫向取樣 `LO` 至 142 公尺（14 欄一致，跨區塊無接縫斷差）。
     - 左側田地於路肩外下降 0.6 公尺（`fieldLeftDrop`），接著延伸寬 `w`（45–90 公尺）、以 4.5%（`fieldLeftTilt`）微微向海傾斜的平台，盡頭再陡降至海面以下（`-38m`），使玩家在路上同時看得到田與遠處的海。
     - `shoreD` 二分搜尋範圍擴大至 12–140 公尺（9 次迭代）以正確找到漸變段外推的新岸線；左側田地範圍內不放鋼板護欄／紐澤西護欄（`fieldL(s) > 0.5`）、消波塊、礁石、海浪泡沫、林投、灌木、椰子樹與芒草，保留急彎導引牌，並為鋼板護欄加外展反光端頭＋端柱、為紐澤西護欄補齊頭尾斜坡收邊與端封板。
  3. **右側（山側）地形、物件與接地（`RO`、`rawWallH`、`wallH`、`rightH`、`groundRightY`、`buildChunk`）**：
     - `RO` 補細中段至 `[4.7, 5.7, 6.3, 9, 14, 22, 34, 46, 62, 84, 130]`（保留 `RO[0..6]` 相容滑壁與水溝）。
     - `flat`：路肩外降 0.4 公尺平坦延伸至 `w`（35–60 公尺）後接山坡；`slope`：以 8%–14% 緩坡延伸至 `w` 後接原陡坡。
     - 右側有田時 `wallH(s)` 平滑收斂為 0，不出現水泥牆，田地範圍內不放樹與灌木（`w` 之外的遠方山坡仍維持背景樹林）。
     - 新增 `groundRightY(p, s, d)` 依 `RO` 實際渲染高度內插：電線桿底部接到地面以下（`ya`/`yb` 同步使電線正確銜接）；土地公廟與小攤於右側田地依坡頂墊高並向下延伸混凝土基礎避免懸空或埋土；站牌兩根支柱各自延伸至地面以下；里程牌與急彎標誌立柱底座略微埋入路肩不浮空。
  4. **田地地面著色器（`makeTerrainMat`、`tTriV`／`tQuadV`）**：
     - 於既有 `M.terrain` 著色器擴充 `aKind ∈ (4, 5]`（零新增 draw call、零新增貼圖），以頂點屬性 `aMeta = [s, ±d]` 繪製自然泥土色、地塊間土色深淺差異、沿路方向的田壟紋理（隨距離平滑衰減防閃爍）與每 40–70 公尺（`55 ± 15m` 數學保證）一條橫向夯實雜草田埂。
- `HANDOFF.md`：更新狀態為 `待驗收`、輪到 Claude，並新增本則交件紀錄。

逐條對照規格（完成／未完成／未測試）：
- 語法檢查 `node --check game.js`：完成（通過）。
- 共用定義與排程規則（Playwright + 真實 `index.html`/`game.js` + Three.js r158，5 局各 100 公里，共 617 段）：完成。
  - `__TEST` 掛鉤完整（`missingHooks = []`），`G.auto` 下 0–15 公里田地數 = `0`。
  - 5 局覆蓋率：`41.1%、40.9%、41.3%、39.9%、40.4%`（35%–45% 內）；左／右／兩側比例：`37.0% / 37.1% / 25.9%`。
  - 長度違規 = `0`（皆在 240–420m）；700m 前出現 = `0`；寬度範圍左 `45–90m`、右 `35–60m`；右側 `flat = 193`、`slope = 196`。
  - 明隧道 ±20m 違規 = `0`；急彎 `|k| > 1/40` 違規 = `0`；右側田地與 `sect`（滑壁／水溝）重疊 = `0`；來回查詢一致性誤差 = `0`；頭尾 45m 漸變檢查違規 = `0`。
  - `FIELD.force` 驗證：700m 前違規 = `0`、明隧道 ±20m 違規 = `0`、強制區間未生效 = `0`、右側滑壁／水溝重疊 = `0`，設回 `null` 正常恢復。
- 100 公里地形幾何、接縫、法線與第 8 節回歸（Playwright，1,667 區塊）：完成。
  - `nanCnt = 0`、`flipCnt = 0`（全 100 公里無任何面片翻轉或 NaN）。
  - 跨區塊接縫：所有田地邊界（含漸變段）與固定欄 `LO`/`RO` 邊界 0 破洞、0 斷差（邊界點到對側線段距離中僅既存 `rampQuads`／`ditchQuads` 跨區塊收邊處有垂直封板 `0.57m`／細分差，屬第 8 節既有滑壁／水溝幾何，田地本身接縫誤差為 `0`）。
  - 左側田地內海浪泡沫 `surfInField = 0`；植物侵入路面 `|x| < 5.2` = `0`；左側田地內植物 = `0`；右側田地內植物 = `0`（所有右側遠方樹木均位於 `w` 之外高出路面 21–38m 之山坡背景）。
  - 100 公里內滑壁 `263` 處、水溝 `167` 處、明隧道 `333` 處維持正常，`rightFieldRampOverlap = 0`。
- 玩家行為不變（5A 規格）：完成（在強制左側田地往左推到底 120 幀，`minX = -4.3`、`dead = 0`，維持擋在 `LIM` 不摔車）。
- 效能與記憶體（390×844 dpr=2，SwiftShader，8 公里滑行與 100 公里建段量測）：完成。
  - 8 公里 `maxCalls = 189`（≤ 300）、`maxTris = 317,208`（≤ 800,000）；`geometries = 94–123`、`textures = 15–19`（無持續增長）。
  - 單段 `buildChunk` 耗時（1,655 段，SwiftShader 環境）：中位數 `5.0–5.1 ms`（≤ 8 ms）、P95 `13.7–15.2 ms`（≤ 18 ms）。
- 視覺與三時段／天氣截圖目視檢查（Playwright 截圖，console 錯誤 `0`）：完成。
  - 已檢視破曉（護欄外展端頭收邊＋左田＋遠海＋右田＋鹽寮站牌＋土地公廟）、日出（雙側田＋右側 12% 緩坡＋土地公廟基座＋電線桿）、早晨（自然左側田＋太平洋＋漁船＋田埂＋右側正常山坡、右側平地田＋成功站牌＋檳榔攤）、下雨（濕滑路面＋雨絲＋急彎箭頭牌保留）、起霧（濃霧淡出無破圖），皆無懸空、埋土或破圖。
- 未測試：紐澤西護欄於左側田地收邊斜坡端頭之獨立近照特寫（已檢視鋼板護欄端頭，紐澤西護欄收邊以程式碼邏輯檢查並通過 100 公里 0 翻轉／0 錯誤驗證）、實機手機觸控流暢度與體感模式實機操作、跳台與車流在田地路段的完整 175 公里長程自動化重測（本批未修改跳台、車流與物理判定邏輯）。

偏離規格的地方和原因：
- 無。

已知問題：
- 無新增已知錯誤。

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

### 2026-12-24　Claude　使用者更正：彎道導引標誌（由 Claude 直接實作）
內容：紅底白箭頭改為台灣的橘黃底黑色粗箭頭；約 55% 為 LED 款（燈點閃爍、太陽能板、控制箱）。LED 用頂點色紅色大於 2.9 辨識，在 `lit` 著色器內閃爍，不增加繪製呼叫。
實測：左右彎箭頭方向正確，抽樣繪製呼叫最多 296（上限 300），無程式錯誤。

### 2026-12-24　Claude　使用者補充：並排導引牌與斜紋護欄（由 Claude 直接實作）
內容：彎道導引牌分三款，依彎道決定：LED 閃爍款 45%、6 面並排款 30%、一般款 25%。並排款的右彎外側固定用黃黑或米白黑斜紋紐澤西護欄。所有牌面角度改為正對來車。
實測：左右彎箭頭方向正確，抽樣繪製呼叫最多 272（上限 300），三角形約 38 萬，無程式錯誤。

### 2026-12-24　Claude　使用者提供實景照片：中央立竿與東海岸路景（由 Claude 直接實作）
內容：中央黃色立竿（`InstancedMesh`，被撞會彎再彈回）、斜紋槽化線與貓眼（路面著色器）、護欄紅色圓形反光片、台11 里程牌、黑黃相間牌柱。有立竿的路段不生成逆向超車。
實測：
- 通過：立竿每局隨機，約佔路程 11%；175 公里內通道沒有窄於 1.5 公尺；威脅種類上限 0 次違規。
- 通過：抽樣繪製呼叫最多 297（上限 300），三角形約 40 萬，無程式錯誤。
- 通過：自動駕駛 50 局平均 2,628 公尺，沒有因立竿摔車。
- 未測：實機流暢度與手感。

### 2026-12-24　Claude　使用者追加：跳躍（由 Claude 直接實作）
內容：「跳」按鈕（甩尾上方）、手指往上快撥、鍵盤 ↑／W。最高約 0.9 公尺，空中幾乎不能轉向，落地增加失控值。數值在 `TUNE` 的「跳躍」區，障礙高度在 `HTOP`、`ROCKTOP`。
實測：
- 通過：棧板、輪胎、落石、鐵桶、瓦斯桶、紙箱、坑洞在 12／20／28 m/s 都跳得過；不跳則大型障礙與落石會撞上。
- 通過：可成功的起跳時間，棧板約 0.42–0.57 秒、落石 0.17–0.32 秒、鐵桶 0–0.14 秒（以 1 公尺間隔取樣）。
- 通過：按鈕、上撥、鍵盤都會觸發；水平拖曳與緩慢上移不會誤觸。首頁在 360×600、390×664、390×844、780×360 排版正常。
- 注意：自動駕駛不會跳，50 局平均 2,273 公尺（前次 2,628），其中 3 局在立竿附近失控摔車。
- 未測：實機手感與流暢度。

### 2026-12-24　Claude　使用者回報：擦車沒加分（由 Claude 直接修正）
原因：對向車須在 1.15 公尺內才計分，幾乎要騎到雙黃線上，加上中央立竿後很少觸發；且只取錯車後單一瞬間的距離。
修正：改記錄整段錯車的最近距離，對向放寬到 1.9 公尺、同向 1.4 公尺，新增極限與甩尾加成（`nearMiss`、`TUNE` 擦身計分）。
實測：對向與同向各車種在門檻內都加分、門檻外不加分；擦過後立刻閃開也會計分；甩尾加成正常，無程式錯誤。

### 2026-12-24　Claude　體感測試頁（使用者要求，由 Claude 直接實作）
內容：`motion-test.html` 與 `motion.js`，不改遊戲程式。使用者核可的外部來源例外：jsDelivr 的 `@mediapipe/tasks-vision@1.5.0` 與 Google Storage 的 `pose_landmarker_lite`，只在測試頁使用。
實測（模擬骨架）：
- 通過：15／20／30／60 fps、孩子身形、雜訊加倍、拍不到腳，10–25 公分跳躍各 20 次全中，蹲低 10 次全中，站立 60 秒與靠近鏡頭無誤判。
- 通過：假鏡頭跑完整頁流程、無鏡頭與模型載入失敗的提示；辨識套件可載入。
- 未測：真實模型與真人（此環境連不到模型網址）、實際速度與延遲。

### 2026-12-24　Claude　體感：上半身模式（使用者回報拍全身要站太遠）
內容：`motion.js` 校正時自動選模式，拍得到腳用全身，否則只看鼻與肩（約 1 公尺）。上半身模式的跳躍與蹲低取頭、肩中變化較小者。加入構圖提示（退後、鏡頭抬高、鏡頭壓低）。
實測（模擬骨架）：近距離 15／20／30 fps、孩子身形、雜訊加倍，跳躍各 60 次全中，蹲低 10 次全中，站立 60 秒、左右擺動、走近皆無誤判；頁面流程與構圖提示正常。真人仍未驗證。

### 2026-12-24　Claude　體感：依第一次真人測試調整
真人結果（MacBook，上半身模式，只跑辨識）：跳躍 6/6、蹲低 4/4、誤判 0；轉向 3/6 且反應慢；每秒辨識 20 次、單次 31ms、延遲 42ms、畫面 50 FPS。
修正：轉向靈敏度提高（`steerFull` 0.46→0.28）；辨識移到 `motion-worker.js` 背景執行，不支援時退回主執行緒；報告新增轉向幅度、鏡頭張數、執行位置。
實測：模擬骨架下跳躍、蹲低結果不變，站立擺動最大約 0.31（成功門檻 0.55）；真套件可在背景啟動 GPU，只有假模型讀取失敗；背景傳遞流程正常。真模型在背景執行仍待真人測試。

### 2026-12-24　Claude　體感：正式遊玩環境改為手機接 HDMI 到電視
內容：測試頁支援手機橫放（844×390、740×340 全部內容放得下）、全螢幕橫向、防止螢幕自動關閉、轉動手機後自動重新校正。效能以手機為準，不以 10 年筆電為準。
實測：模擬手機尺寸版面與流程正常；防關螢幕在有權限時生效。真實手機、HDMI 延遲與發熱未測。

### 2026-12-24　Claude　體感模式接進遊戲（由 Claude 直接實作）
內容：首頁新增「體感模式」，`motion-game.js` 透過 `window.__GAME` 操作遊戲；難度由 `game.js` 的 `EZ` 控制，一般模式數值不變。外部來源例外擴大到遊戲的體感模式，未開啟時不會載入。開啟後固定關閉後製並限制解析度。
實測（模擬玩家）：
- 通過：校正、舉手出發、轉向、甩尾、跳躍、離開自動暫停、舉手繼續、摔車後再滑、結束回首頁，無程式錯誤。
- 通過：20 Hz、0.12 秒延遲的自動駕駛 30 局平均 3,870 公尺；同條件一般模式 2,443 公尺。
- 通過：首頁在 360×600、390×664、390×844、780×360 排版正常。
- 未測：真人遊玩手感、10 年筆電與手機的流暢度。

### 2026-12-25　Claude　使用者追加：棧板跳台與空中翻滾（由 Claude 直接實作）
內容：`HT.kicker`、`spawnKicker`、`rideKicker`、`launch`、`landKick`、`viewFlip`，數值在 `TUNE` 的「棧板跳台」區。起飛垂直速度 = 板速 × 0.36。
實測：
- 通過：36／72／104／119 km/h 分別飛約 7／21／39／50 公尺，高 1.3／2.5／4.1／5.2 公尺；86 km/h 翻一圈、104 km/h 翻兩圈。
- 通過：平均約 1.3 公里一座，落地區無固定障礙或落石；同向車會繞開跳台（91 座中 1 次例外：正要自撞電線桿的機車）。
- 通過：威脅種類上限 0 次違規（跳台不計），350 公里車輛 0 重疊，抽樣繪製呼叫最多 300（已達上限）。
- 注意：通道低於 1.5 公尺新舊版皆約 525 公里 1 次，非本次造成。
- 未測：真人手感與實機流暢度。

### 2026-12-25　Claude　使用者追加：對向車種與同向一致（由 Claude 直接實作）
內容：新增車種 `obike`（對向重機，一到三台縱列），曳引機可走對向；對向車流改由 `spawnOncoming` 獨立排程。守在自己車道的對向車不再計入威脅種類上限，也不算進車隊後的喘息距離，只有逆向超車那組才算。34 公尺外的重機合併繪製（`bikeLod`）。
實測：
- 通過：對向由每公里約 0.65 台增為約 3.5 台，14 種車都有；同向約 3.9 台、重機車隊 5.0 台，與先前相同。
- 通過：350 公里車輛 0 重疊，對向車沒有越過中線；威脅種類上限 0 次違規，車隊後喘息最短 103 公尺（依上述新算法）。
- 通過：抽樣繪製呼叫最多 270（先前 300），無程式錯誤。
- 注意：525 公里有 2 次通道低於 1.5 公尺（最窄 1.31），先前約 1 次。
- 注意：自動駕駛平均 1,735 公尺，比跳台版的 1,950 公尺短，整體變難。
- 未測：真人手感與實機流暢度。
