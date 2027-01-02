'use strict';
{
const $=i=>document.getElementById(i),T=THREE,{sin,cos,abs,min,max,PI,floor,sqrt,exp}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const h2=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
const noise=(x,y)=>{const i=floor(x),j=floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return lerp(lerp(h2(i,j),h2(i+1,j),a),lerp(h2(i,j+1),h2(i+1,j+1),a),b)};
const col=h=>{const c=new T.Color(h);return[c.r,c.g,c.b]},mul=(c,k)=>[c[0]*k,c[1]*k,c[2]*k],mix=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];

/* ---------- 路線：每 3 公尺一個取樣點 ---------- */
const DS=3,ROADW=4.8,LIM=4.3;

/* ---------- 階段 1 調整數值（集中管理） ---------- */
const TUNE={
  // 1A 植物淨空
  plantClearX:5.25,          // 路面淨空半寬（規格 5.2m，多留 0.05m 餘裕）
  plantClearYMin:0.2,        // 淨空高度下限（規格 0.25m，多留餘裕）
  plantClearYMax:4.55,       // 淨空高度上限（規格 4.5m，多留餘裕）
  plantMargin:0.25,          // 植物實際半徑外額外安全間距
  // 1B 失控值 G.wob
  wobDecayCalm:0.67,         // |轉向|<0.35 時每秒回復量（0.8 降回 0 約 1.2 秒）
  wobDecaySlide:1.34,        // 甩尾時每秒回復量（0.8 降回 0 約 0.6 秒）
  wobDecayMild:0.22,         // 輕微抖動且未大幅轉向時的緩慢回復速率
  wobSteerThresh:0.35,       // 判定為小幅轉向的門檻
  wobGrowThresh:0.4,         // 失控值超過此值時大幅轉向會繼續升高
  wobGrowSteer:0.5,          // 觸發失控升高的轉向幅度門檻
  wobGrowRate:0.9,           // 失控時大幅轉向每秒增加量
  wobVisualThresh:0.3,       // 開始顯示擺動／張臂／鏡頭晃動的失控門檻
  wobSteerAmp:0.32,          // 失控混入轉向的最大振幅（保持玩家輸入為主）
  wobFreq:19,                // 失控擺動頻率（rad/s）
  wobSingleCap:0.82,         // 正常狀態壓到單一爛路的失控上限（避免直接摔車）
  wobSavePeak:0.6,           // 觸發「穩住了」救回計分的最低峰值
  wobSaveLow:0.1,            // 認定已穩住的失控值門檻
  wobSaveScore:250,          // 成功救回加分
  wobSpeedRef:20,            // 失控增量速度倍率基準（m/s）
  // 1C 爛路
  debrisKeep:.4,              // 散落在路上的掉落物保留比例（其餘位置留空，不補爛路）
  hazardStartS:200,          // 爛路與掉落物開始生成的里程（m）
  hazardDenseS:1500,         // 稀疏過渡到密集的里程（m）
  sharpCurveRadius:45,       // 禁止放置坑洞與積水的急彎半徑上限（m）
  potholeWobMin:0.35,        // 坑洞最小基礎失控增量
  potholeWobMax:0.6,         // 坑洞最大基礎失控增量
  gravelGrip:0.6,            // 碎石路段抓地力倍率
  gravelWobRate:0.22,        // 碎石路段每秒失控上升量
  bumpWob:0.25,              // 龜裂隆起基礎失控增量
  bumpHopV:3.1,              // 壓過隆起時板子彈起初速（m/s）
  hopGravity:16,             // 彈起重力加速度（m/s^2）
  puddleGrip:0.5,            // 積水抓地力倍率
  puddleSlideBrake:0.52,     // 積水甩尾減速倍率（讓甩尾距離變長）
  plateWob:0.2,              // 施工鋼板基礎失控增量
  plateGrip:0.7,             // 施工鋼板抓地力倍率
  warnLeadMin:60,            // 連續爛路前方警告標誌最小距離（m）
  warnLeadMax:90,            // 連續爛路前方警告標誌最大距離（m）
  // 1D 掉落物
  smallDebrisWobMin:0.2,     // 小型掉落物最小基礎失控增量
  smallDebrisWobMax:0.4,     // 小型掉落物最大基礎失控增量
  tarpWob:0.3,               // 帆布基礎失控增量
  tarpGrip:0.65,             // 壓到帆布後的短暫抓地力倍率
  tarpGripDur:1.5,           // 帆布抓地力下降持續秒數
  truckDropMinDs:45,         // 小貨車當場掉落最小前方距離（m）
  truckDropMaxDs:80,         // 小貨車當場掉落最大前方距離（m）
  truckDropReactMin:1.3,     // 貨物落地後玩家最少反應時間（秒）
  truckDropChance:0.25,      // 符合條件的小貨車觸發掉落機率
  rockFreqMult:0.5,          // 原本落石出現頻率倍率（減半）
  // 1E 公平性
  minCorridor:1.5,           // 路面保證保留的最小連續可走寬度（m）
  corridorMargin:0.15,       // 生成檢查時的額外通道寬度餘裕（m）
  staggerGap:1.85,           // 車輛與阻擋障礙動態錯開時預留的最小通道寬度（m）
  staggerPadS:3.2,           // 車輛與阻擋障礙縱向錯開的安全緩衝（m）
  staggerRockDist:24,        // 同向車遇落石開始橫移避讓的距離（m）
  staggerLookahead:90,       // 偵測前方窄口並提早減速的預看距離（m）
  staggerMaxDecel:4.5,       // 車輛最大減速度上限（m/s²，保留餘裕低於 6）
  staggerPlanDecel:3.6,      // 規劃煞停距離用的預期減速度（m/s²）
  staggerMaxAccel:4.0,       // 車輛恢復車速時的最大加速度（m/s²）
  staggerCullMinDs:160,      // 真的無法平順錯開時，移除障礙物的最小前方距離（m）
  // 階段 2：重機車隊
  bikeLodDist:34,            // 超過此距離的重機合併成一塊繪製（m）
  bikeStartS:800,            // 重機車隊最早出現的里程（m）
  bikeGapMin:580,            // 車隊之間的最小間隔距離（m，預留延後空間）
  bikeGapMax:820,            // 車隊之間的最大間隔距離（m，預留彎道／明隧道延後空間）
  bikePackMinN:4,            // 單隊最少台數
  bikePackMaxN:8,            // 單隊最多台數
  bikeSpeedMin:9,            // 車隊最低速度（m/s）
  bikeSpeedMax:14,           // 車隊最高速度（m/s）
  bikeLenMin:15,             // 車隊前後最小總長度（m）
  bikeLenMax:40,             // 車隊前後最大總長度（m）
  bikeZoneMargin:80,         // 車隊前後禁止生成車輛／阻擋障礙的安全距離（m）
  bikeOncomingAhead:190,     // 生成車隊前須確認前方無對向車的額外距離（m）
  bikeSpawnMinDs:125,        // 自然生成時車隊尾部離玩家最小前方距離（m，>120m）
  bikeSpawnMaxDs:155,        // 自然生成時車隊尾部離玩家最大前方距離（m）
  bikeMinGap:1.68,           // 每排保證留出的最小縫隙寬度（m，高於規格 1.5m）
  bikeRowShiftMin:1.25,      // 並排牆相鄰兩排縫隙中心的最小橫向位移（m）
  bikeRowShiftMax:2.35,      // 並排牆相鄰兩排縫隙中心的最大橫向位移（m）
  bikeWallRowGap2:18,        // 兩排並排牆的排距（m）
  bikeWallRowGap3:15.5,      // 三排並排牆的排距（m）
  bikeDriftMaxSpeed:0.78,    // 散開閒晃重機橫向飄移速度上限（m/s，不高於 0.8）
  bikeFreezeDist:12,         // 玩家進入重機後方此距離內時停止飄移（m）
  bikeSlideTriggerDist:25,   // 玩家在車隊後方甩尾觸發讓路的距離（m）
  bikeYieldGap:2.28,         // 甩尾讓路後拉開的目標縫隙寬度（m）
  bikeYieldSpeed:2.3,        // 讓路時往旁邊移開的橫向速度（m/s）
  bikeYieldMaxCount:2,       // 每隊最多可觸發甩尾讓路的次數
  bikeYieldCooldown:1.15,    // 同隊連續觸發甩尾讓路的冷卻時間（秒）
  bikeNearScore:150,         // 貼身超過一台重機的基礎加分
  bikeClearScore:800,        // 無碰撞穿越整隊的額外加分
  bikeLeanMax:0.5,           // 重機過彎最大傾角（rad）
  bikeAudioMaxDist:120,      // 開始聽見重機引擎聲的距離（m）
  bikeAudioPeakGain:0.24,    // 重機引擎聲最大音量（不蓋過提示音）
  bikeLosMaxAngle:0.23,      // 生成車隊時視線相對鏡頭偏角上限（rad，嚴格在直向 17.9° 半視角內）
  bikeLosMaxRight:4.6,       // 視線檢查右側山壁遮擋界線（m）
  bikeLosMaxLeft:14,          // 視線檢查左側（面向大海，避免過度左彎出鏡）
  // 階段 3 第 1 批：路面 PBR 與非重複細節
  roadTileU:5,                // 柏油微顆粒貼圖橫向重複次數（9.6m/5 = 1.92m，顆粒更細）
  roadTileV:8.3333,           // 柏油微顆粒貼圖縱向重複次數（16m/8.3333 = 1.92m）
  roadNormalScale:0.28,       // 柏油顆粒法線強度（避免像皺紙）
  roadSheenAmt:0.11,          // 低角度陽光與天空掠射反光強度（柔和柏油光澤）
  roadPatchChance:0.38,       // 每個非重複區段出現補丁的機率
  roadCrackChance:0.46,       // 每個非重複區段出現不規則裂縫的機率
  roadWearAmt:0.22,           // 標線自然磨損強度（維持黃白線清晰）
  puddleWetRim:0.88,          // 積水外圍深色濕柏油環內徑比例（0.88~1.0 為淡出濕邊）
  puddleSkyRefl:0.78,         // 積水反射天空亮度倍率（保留水體深色對比，避免日出發白）
  // 階段 3 第 1 批：植物葉叢與風吹擺動
  plantWindCoconut:0.04,      // 椰子樹頂端風吹擺動比例（相對於樹高）
  plantWindBetel:0.046,       // 檳榔樹頂端風吹擺動比例
  plantWindPandanus:0.032,    // 林投葉叢風吹擺動比例
  plantWindGrass:0.125,       // 芒草風吹擺動比例
  plantWindMacaranga:0.028,   // 血桐樹冠風吹擺動比例
  plantWindShrub:0.038,       // 灌木葉叢風吹擺動比例
  plantFlutterLeaf:0.06,      // 葉片細微抖動最大水平位移（m）
  plantFlutterGrass:0.05,     // 芒草葉梢抖動最大水平位移（m）
  plantTransAmt:1.05,         // 逆光透光強度
  forestDark:.34,             // 山側樹林底下地面壓暗的程度（0 不壓暗、1 最暗）
  forestLitter:.62,           // 林下落葉與腐土斑塊的比例
  plantFarPow:1.8,            // 山坡血桐的遠近分布：越大越集中在近處（總數不變）
  plantNearShrub:34,          // 每 60m 山側路邊多種的灌木（嘗試次數）
  plantNearGrass:28,          // 每 60m 山側路邊多種的芒草
  plantSeaLow:8,              // 每 60m 海側多種的低矮芒草（刻意壓低，不擋海）
  vineGap:1.15,               // 擋土牆藤蔓的間距（m）
  vineCover:.62,              // 擋土牆有藤蔓的比例
  canopyBottomDark:.42,       // 樹冠下半部壓暗的程度
  leafAlphaDist:.75,          // 遠處葉片的不透明度補償，避免遠樹變薄
  plantPlumeTrans:0.62,       // 芒草羽狀花穗逆光透光加成
  plantClearScan:56,          // 植物淨空沿線檢查半寬（m，涵蓋急彎內側大型樹冠）
  // 階段 3 第 2 批：人物、車輛、重機細緻化與防穿模
  vehBrakeDecelThresh:0.42,   // 車輛煞車燈亮起的減速度門檻（m/s^2）
  vehBrakeSpeedDrop:0.45,     // 車輛低於巡航速度此值時亮煞車燈（m/s）
  bikeMinSepX:0.16,           // 同隊重機縱向重疊時保證的最小橫向淨間隙（m）
  // 階段 3 第 3 批：臀部貼合、深色玻璃、山壁與海、後製
  // 主角動作（只影響外觀，不影響碰撞與操控）
  riderLookMax:.62,           // 轉彎時頭部最多轉向彎內的角度（rad）
  riderLookCar:.8,            // 看對向來車時頭部最多轉動的角度（rad）
  riderGlanceYaw:-1.75,       // 被逼車時回頭看的角度（rad，由胸口那側轉過去）
  riderGlanceT:.8,            // 回頭看的時間（秒）
  riderShoulder:.18,          // 肩膀跟著頭轉的比例
  riderArmW:16,               // 手部跟隨的彈簧頻率（rad/s，越小越軟；阻尼比固定 1，不會來回擺）
  riderArmMax:.03,            // 手部落後的最大距離（m）
  riderRaceV:17.5,            // 車速達到這個值（m/s，約 63 km/h）就壓成競速姿勢
  riderRaceOut:15,            // 車速低於這個值才站起來（m/s）
  riderRaceWait:.35,          // 甩尾、跳躍或失控結束後，多久才重新壓低（秒）
  riderDeepSt:.75,            // 轉向量超過這個值才算壓彎
  riderDeepWait:.7,           // 持續壓彎多久後才壓成深彎姿勢（秒；快速左右閃不會觸發）
  mistAmt:.82,                // 起霧路段霧帶的濃度（晴天完全不出現）
  mistRoad:.2,                // 飄過路面那層薄霧相對於兩側霧帶的濃度（太濃會看不到來車）
  mistNear:[9,24],            // 霧帶離鏡頭多近開始淡出：[完全消失, 完全顯示]（m）
  mistFar:170,                // 霧帶最遠出現距離（m）
  beamAmt:.11,                // 隧道出口斜射光束的亮度
  aoCar:.84,                  // 車底路面暗影的濃度
  aoRider:.82,                // 滑板下路面暗影的濃度
  aoFar:95,                   // 超過這個距離不畫暗影（m）
  riderRim:.13,               // 主角輪廓光強度（背光時最明顯，雨霧自動減弱）
  riderRimTun:.12,            // 隧道內由燈帶打出的輪廓光強度
  riderSway:.013,             // 身體自然晃動的幅度（m）
  riderFlinchT:.5,            // 驚險閃過時縮身的時間（秒）
  glassBaseTint:0.78,         // 車窗天空反射強度倍率（保留深色玻璃質感不變灰米色）
  glassFresMin:0.09,          // 車窗正面基礎反射率
  glassFresRange:0.34,        // 車窗掠射角額外反射率上限（避免側面全變天空色）
  shadowHalf:45,              // 陰影方框半徑（公尺）
  shadowLead:28,              // 陰影方框中心在玩家前方的距離
  shadowMap:2048,             // 陰影貼圖邊長
  shadowDist:160,             // 太陽光源離方框中心的距離（低角度陽光時，遠處的樹才不會被切掉）
  shadowFade:.72,             // 由方框中心算起，超過這個比例開始淡出，避免樹影整條突然出現
  wallShadowBias:-0.0007,     // 修正地形法線後使用的陰影深度偏移（消除低角度與水泥牆平行條紋）
  wallShadowNormBias:0.048,   // 修正地形法線後使用的法線偏移（影子緊貼物體）
  surfFoamAmt:0.88,           // 消波塊、礁石與岸邊浪花泡沫強度
  bloomThresh:1.06,           // 泛光高亮門檻（線性 HDR，保留陽光與煞車燈柔光）
  bloomStrength:0.26,         // 泛光混合強度
  vignetteStrength:0.15,      // 畫面四角輕微暗角強度
  motionBlurStartV:17,        // 邊緣動態模糊開始浮現的速度（m/s）
  motionBlurFullV:32,         // 邊緣動態模糊達滿幅的速度（m/s）
  motionBlurStrength:0.016,   // 畫面外緣動態模糊最大取樣步長
  // 階段 4：整體平衡、車隊後喘息、音效限幅與近岸泡沫
  maxThreatsEarly:2,          // 前 1500m 玩家前方 0~120m 同時存在的威脅類型上限
  maxThreatsLate:3,           // 1500m 後玩家前方 0~120m 同時存在的威脅類型上限
  threatLookAhead:120,        // 威脅類型計算的前方範圍（m）
  threatRotMinS:180,          // 威脅組合輪替最小里程間隔（m）
  threatRotMaxS:260,          // 威脅組合輪替最大里程間隔（m）
  introSafeS:500,             // 新手熟悉轉向與甩尾的稀疏里程上限（m）
  introCarGapMin:148,         // 前 500m 車輛最小生成間隔（m）
  introCarGapMax:192,         // 前 500m 車輛最大生成間隔（m）
  introHazardGapMin:144,      // 前 500m 爛路／掉落物最小生成間隔（m）
  introHazardGapMax:188,      // 前 500m 爛路／掉落物最大生成間隔（m）
  bikeRestDist:104,           // 穿過重機車隊後保證無新障礙的喘息距離（m，規格 80m + 餘裕）
  bikeHazardLeadBuf:255,      // 生成車隊時清掉前方固定障礙的緩衝距離（m，涵蓋慢速追平距離）
  audioMasterGain:0.86,       // 主輸出音量（接在限幅器前）
  audioLimiterThresh:-3,      // 總輸出限幅門檻（dB，防止破音）
  audioLimiterRatio:20,       // 總輸出限幅壓縮比
  audioWindGain:0.16,         // 風聲最大音量（不蓋過提示音）
  audioRollBaseGain:0.07,     // 滾動胎噪基礎音量
  audioRollGain:0.15,         // 滾動胎噪隨速額外音量
  audioSlideGain:0.18,        // 甩尾輪胎聲最大音量
  audioScrapeGain:0.20,       // 擦撞摩擦聲最大音量
  audioOceanBaseGain:0.045,   // 海浪環境底噪基礎音量
  audioOceanAmpGain:0.025,    // 海浪環境底噪起伏幅度
  audioBellGain:0.38,         // 到站／穿越車隊提示音音量
  audioWhooshGain:0.56,       // 貼身超車／會車／閃石提示音音量
  audioScoreGain:0.30,        // 甩尾／穩住了得分提示音音量
  audioPackCueGain:0.28,      // 重機車隊接近提示音音量
  audioDuckLevel:0.60,        // 提示音播放時環境背景暫時壓低倍率
  seaNearFoamAmt:0.16,        // 近岸海面浪紋白沫強度（露出藍綠水面）
  seaCapFoamAmt:0.24,         // 海面浪尖碎沫強度
  surfShoreWidth:5.8,         // 岸線動態泡沫帶寬度（m，貼合岸邊）
  surfRingOuter:1.42,         // 消波塊／礁石周圍泡沫環外徑倍率
  surfRingAmt:0.62,           // 水平泡沫環最大透明度
  surfSprayAmt:0.82,          // 消波塊／礁石拍打飛沫透明度
  // 山側路段：滑壁與水溝
  rampChance:0.52,            // 每 240m 路段出現可滑山壁的機率
  ditchChance:0.42,           // 每 240m 路段出現水溝的機率
  rampReach:2.4,              // 滑壁時可超出路面右緣的距離（m）
  rampCurve:0.36,             // 滑壁曲面的彎度（高度 = 彎度 × 距離²）
  rampPull:1.5,               // 滑壁時重力把板子拉回路面的倍率
  ditchEdge:4.85,             // 水溝邊緣的橫向位置（m），超過就摔進去
  // 擦身計分（車身側面到玩家的距離，m）
  nearOppGap:1.9,             // 對向車多近算驚險會車
  nearSameGap:1.4,            // 同向車多近算貼身超車
  nearCloseGap:0.55,          // 多近算極限（加成 1.6 倍）
  // 跳躍
  jumpV:5.4,                  // 起跳初速（m/s，最高約 0.91m、滯空約 0.68 秒）
  jumpClear:0.12,             // 判定跳過障礙時的高度寬容值（m）
  jumpAirSteer:0.18,          // 空中轉向能力（地面的比例）
  jumpCool:0.3,               // 落地後到能再次起跳的時間（秒）
  jumpLandWob:0.27,           // 落地基礎失控增量
  jumpLandSteerWob:0.15,      // 落地時還在大幅轉向的額外失控增量
  jumpFlickPx:38,             // 手指往上撥多少像素算起跳
  // 棧板跳台
  kickStartS:600,             // 第一座跳台最早出現的里程（m）
  kickGapMin:300,             // 兩座跳台的最短間隔（m）
  kickGapMax:620,             // 兩座跳台的最長間隔（m）
  kickH:0.9,                  // 跳台高度（m）
  kickSlope:0.36,             // 起飛時垂直速度 = 板速 × 此值，所以越快飛越高越遠
  kickClear:58,               // 跳台後方保證淨空的落地區（m）
  kickFlipV:21.5,             // 空中翻滾一圈需要的速度（m/s，約 77 km/h）
  kickFlip2V:28.5,            // 空中翻滾兩圈需要的速度（m/s，約 103 km/h）
  kickLandWob:0.2,            // 落地基礎失控增量
  kickFlipWob:0.05,           // 每翻一圈增加的落地失控量
  // 中央槽化線與黃色立竿
  postChance:0.28,            // 每 150m 路段出現中央立竿的機率
  hatchChance:0.24,           // 每 150m 路段只畫斜紋槽化線的機率
  postGap:3,                  // 立竿間距（m）
  postWob:0.17,               // 撞到一支立竿增加的失控值
  postSlow:0.94,              // 撞到一支立竿後剩下的速度比例
  // 天氣
  wxStartS:450,               // 第一段天氣最早出現的里程（m）
  wxClearMin:650,             // 兩段天氣之間放晴的最短距離（m）
  wxClearMax:1600,            // 兩段天氣之間放晴的最長距離（m）
  wxLenMin:450,               // 單段天氣最短長度（m）
  wxLenMax:950,               // 單段天氣最長長度（m）
  wxFade:130,                 // 天氣漸強與漸弱的距離（m）
  fogDensity:0.0125,          // 濃霧時的霧密度（約 80m 外開始看不清）
  rainGrip:0.86,              // 大雨時的抓地力倍率
  rainSlideBrake:0.75,        // 大雨時甩尾減速的倍率（煞停距離變長）
  audioRainGain:0.13,         // 雨聲最大音量
  // 車輛行為
  oppPackWait:90,             // 重機車隊等待出場時，仍放行對向車的距離（m）
  oppGapMin:45,               // 對向車流最小間隔（m，以玩家前進距離計）
  oppGapMax:115,              // 對向車流最大間隔（m）
  overtakeStartS:900,         // 對向逆向超車最早出現里程（m）
  overtakeGapMin:400,         // 兩次逆向超車的最小間隔（m）
  overtakeGapMax:750,         // 兩次逆向超車的最大間隔（m）
  overtakeTrigDs:135,         // 對向車跨越雙黃線時與玩家的距離（m）
  wildChance:0.62,            // 同向機車是「三寶」的機率
  wildLatV:2.6,               // 三寶突然偏移的橫向速度（m/s）
  wildReactT:1.6,             // 偏移前保證留給玩家的反應時間（秒）
  poleChance:0.3,             // 三寶自撞電線桿的機率
  panicDecel:8,               // 汽車遇障礙急煞的減速度（m/s²）
  panicChance:0.45,           // 前方汽車遇到落石急煞事件的機率
  // 階段 5A：田地地形
  fieldStartS:700,            // 第一段田地最早出現的里程（m）
  fieldFade:45,               // 田地頭尾地形混合漸變距離（m）
  fieldLenMin:240,            // 單段田地最短長度（m）
  fieldLenMax:420,            // 單段田地最長長度（m）
  fieldShedMargin:20,         // 田地與明隧道之間額外保留的安全距離（m）
  fieldMaxK:1/40,             // 田地允許的最大道路曲率（避開半徑小於 40m 的急彎）
  fieldLeftWMin:45,           // 左側（海側）田地最小寬度（m）
  fieldLeftWMax:90,           // 左側（海側）田地最大寬度（m）
  fieldLeftDrop:0.6,          // 左側田地相較路肩下降的高度（m）
  fieldLeftTilt:0.045,        // 左側田地微微向海傾斜的坡度
  fieldRightWMin:35,          // 右側（山側）田地最小寬度（m）
  fieldRightWMax:60,          // 右側（山側）田地最大寬度（m）
  fieldRightDrop:0.4,         // 右側平地田相較路肩下降的高度（m）
  fieldSlopeMin:0.08,         // 右側緩坡田最小坡度（8%）
  fieldSlopeMax:0.14,         // 右側緩坡田最大坡度（14%）
  fieldFurrowPeriod:1.4,      // 田地沿路方向的田壟間距（m）
  fieldBundCell:55,           // 橫向田埂基準間距（m，搭配偏移落在 40~70m）
  fieldBundJitter:15,         // 橫向田埂位置隨機偏移上限（m，確保間距 40~70m）
  fieldBundWidth:1.35,        // 橫向田埂寬度（m）
  // 階段 5B：水稻與鳳梨作物
  riceTerraceW:7.5,           // 水稻梯田單階總寬度（含坡壁，對齊 RO）
  riceTerraceRise:1.0,        // 水稻梯田每階坡壁水平寬度（m）
  riceTerraceHMin:0.6,        // 水稻梯田每階最小高度（m）
  riceTerraceHMax:1.0,        // 水稻梯田每階最大高度（m）
  riceTerraceBaseDrop:0.25,   // 水稻梯田第一階相較路肩下降的高度（m）
  cropMaxD:35,                // 立體作物擺放最遠離路距離（m，之外由地面紋理接續）
  cropRowMinClear:6.95,       // 作物第一排最小中心離路距離（m，含半徑仍 > 5.25m）
  cropFadeStart:.6,         // 作物頭尾開始出現的 field 強度
  cropFadeFull:0.78,          // 作物頭尾達滿密度的 field 強度
  riceRowGapNear:0.95,        // 水稻近處行距（m）
  riceRowGapFar:3.1,          // 水稻遠處行距（m）
  riceClusterStepNear:1.55,   // 水稻近處沿路簇距（m）
  riceClusterStepFar:4.3,     // 水稻遠處沿路簇距（m）
  pineappleRowGapNear:1.95,   // 鳳梨近處行距（m，行間露出紅褐土）
  pineappleRowGapFar:3.0,     // 鳳梨遠處行距（m）
  pineappleClusterStepNear:2.6, // 鳳梨近處沿路簇距（m）
  pineappleClusterStepFar:3.9,  // 鳳梨遠處沿路簇距（m）
  cropWindRice:0.09,          // 水稻風吹擺動比例
  cropWindPineapple:0.025,    // 鳳梨風吹擺動比例
  cropFlutterRice:0.035,      // 水稻葉梢抖動位移（m）
  cropFlutterPineapple:0.02,  // 鳳梨葉梢抖動位移（m）
  cropRiceTrans:0.45,         // 水稻逆光透光加成（讓抽穗與金黃稻穗逆光發亮）
  cropPineTrans:0.12,         // 鳳梨逆光透光加成
  // 階段 5C：衝進田裡摔車
  fieldCrashX:6.8,            // 衝進田裡摔車後橫向滑進田地的最遠距離（m）
  fieldCrashVx:3.2,           // 衝進田裡摔車瞬間的橫向推力（m/s）
  fieldCrashDrag:3.5,         // 摔進田裡後的減速阻力係數（泥土比柏油快停下）
  hutChance:0.6,              // 每一側田地出現工寮的機率
  scareGap:62,                // 水稻田裡稻草人的最小間距（m，另加 0~24 隨機）
  fieldShoulderPush:3.5,      // 田地變回護欄或山壁時，把路肩上的玩家平順推回 LIM 的速度（m/s）
  startBackS:15,              // 從其他站出發時，出生在站牌後方的距離（m）
  tunnelCurvMargin:24,        // 隧道前後限制曲率在 1/70 內的距離（m）
  tunnelMaxK:1/70,            // 隧道附近最大曲率（半徑 70m）
  tunnelBermFade:12,          // 隧道靠海側土坡頭尾漸變長度（m）
  tunnelHemiBoost:0.72,       // 隧道內環境光倍率，確保進洞明顯變暗且最暗處路面亮度不低於洞外 35%
  tunnelSunDim:0.25,          // 隧道內直射光衰減倍率
  // 階段 6D：路段性格
  segFade:90,                 // 相鄰路段彎道與坡度性格漸變距離（m）
  seaFadeMin:240,             // 海平面高度（seaD）最小漸變距離（m）
  seaFadeStd:270,             // 一般相鄰路段海平面高度漸變距離（m）
  seaFadeLarge:320,           // 大幅落差（如高處遠海→貼海）海平面漸變距離（m）
  seaNear:12,                 // 「貼海」海面低於路面的高度（m）
  seaMid:24,                  // 「中」海面低於路面的高度（m）
  seaHigh:40,                 // 「高處遠海」海面低於路面的高度（m）
  seaVeryHigh:55,             // 「很高」海面低於路面的高度（m）
  seaFloorMargin:28,          // 左側海底地形比 seaD 多延伸的深度（m，防高處看到底部）
  seaFloorMin:84,             // 左側海底地形最低深度下限（m，防長漸變前瞻時懸空）
  seaLookAhead:45,            // 基準海面高度取用的玩家前方距離（m）
  maxCurvK:1/40,              // 全線彎道最大曲率上限（半徑不小於 40m）
  gradeGentle:0.018,          // 平緩路段平均下坡坡度（1.8%）
  gradeMid:0.028,             // 中等路段平均下坡坡度（2.8%）
  gradeSteep:0.042,           // 陡坡路段平均下坡坡度（4.2%）
  gradeWaveAmt:0.58,          // 坡度起伏振幅比例（保留起伏且絕不變成上坡）
  minDownGrade:0.004,         // 全線最小下坡坡度下限（確保全程無上坡）
  seg0FieldStartS:150,        // 花蓮→鹽寮第一段田地最早開始里程（m，避開出發點與站牌）
  fieldSegMinLen:96,          // 路段排程允許的單塊田最短長度（m，「少」路段可維持 10~20%）
  leftTerraceStepH:0.82,      // 左側靠海梯田每階下降高度（m）
  tetraMinD:18,               // 貼海時消波塊離路中心最小水平距離（m）
  reefMinD:24,                // 貼海時礁石離路中心最小水平距離（m）
  // 階段 7A：花蓮開場分向四車道
  divShift:8.5,               // 四車道路段左側景物外推距離（等於對向路面寬度，中間只有雙黃線、沒有分隔島）
  divOppW:8.5,                // 對向雙車道路面寬度（m）
  divDashLen:4,               // 分向路段白色虛線線長（m）
  divDashGap:6,               // 分向路段白色虛線間隔（m）
  divLampGap:42,              // 海側路燈間距（m，約每 40 公尺一支）
  divOppFastMult:1.18,        // 分向路段對向內側車道車速倍率（較快）
  divOppSlowMult:0.80,        // 分向路段對向外側靠海車道車速倍率（較慢）
  divWarnMergeLead:100,       // 漸變段開始前立「車道縮減」警告標誌的距離（m）
  // 階段 7B：花蓮開場同向兩車道車流
  divSameInnerChance:0.40,    // 分向路段同向車走內側車道的機率（約四成）
  divSameOuterX:2.3,          // 分向路段同向外側車道中心位置（m）
  divSameInnerX:-2.3,         // 分向路段同向內側車道中心位置（m）
  divSameFastMult:1.22,       // 分向路段同向內側車道車速倍率（比外側快一些）
  divLaneStagger:35,          // 分向路段不同車道同向車的前後最小間距（m，避免並排堵住兩車道）
  divMergeNoSpawn:140,        // 分向路段結束前不再於內側生成車輛的距離（m）
  divMergeLead:140,           // 內側車開始打右轉燈併回外側的距離（m）
  divMergeLatSpeed:2.8,       // 內側車併回外側的橫向移動速度（m/s）
  divMergePlayerGap:12,       // 玩家在此前後距離內時內側車先等待不切到面前（m）
  divMergeCarGap:6.5,         // 內側車併回外側時與外側車保留的縱向安全淨距（m）
  divRearFastStartS:110,      // 滑過此距離後才可能出現後方快車（m）
  rearFirst:[110,480,1700],   // 每局第一台後方快車的距離：[最短, 平均, 最長]（m，偏態隨機，抓不到規律）
  divRearFastGap:[80,170,420],// 分向路段後方快車的出現間隔：[最短, 平均, 最長]（m）
  tailGap:[110,400,1700],     // 一般路段逼車的出現間隔：[最短, 平均, 最長]（m）
  rearPair:.18,               // 前一台剛過，馬上又來一台的機率
  rearBig:.16,                // 一般路段逼車的是砂石車或貨車的機率
  rearPatience:[.9,4.6],      // 後方快車被擋住多久才發火（秒，每台不同）
  flowLen:[220,900],          // 車流狀態每段的長度（m）：空曠、正常、車多輪流隨機出現
  divRearFastSpawnBack:62,    // 後方快車生成於玩家後方的距離（m，進入 50m 時按喇叭閃大燈）
  divRearFastHornDist:50,     // 後方快車按喇叭並閃大燈的距離門檻（m）
  divRearFastSpeedAdd:14,     // 後方快車目標速度比玩家快的量（m/s）
  divRearFastMaxV:44,         // 後方快車最高速度上限（m/s）
  divRearFastBrake:16,        // 玩家擋在內側時後方快車減速上限（m/s²）
  divRearFastKeepGap:1.4,     // 後方快車跟在玩家後方時保留的淨距離（m，防止追撞）
  divRearFastWarnT:1.0,       // 最後警告到往前衝的時間（秒，留給玩家閃開）
  divRearFastBlockGap:16,     // 距離玩家多近才開始累計被擋時間（m）
  divRearFastChargeAdd:14,    // 往前衝時比玩家快的量（m/s）
  divRearFastChargeAcc:16,    // 往前衝時的加速度（m/s²）
  rbStartS:300,               // 滑過此距離後才會出現公路車隊（m，依難度起算）
  rbGapMin:340,               // 公路車隊最小出現間隔（m）
  rbGapMax:760,               // 公路車隊最大出現間隔（m）
  rbOppChance:.32,            // 公路車隊出現在對向的機率
  rbRowGap:2.7,               // 公路車隊前後排間距（m）
  rbV:9.6,                    // 公路車隊車速（m/s，約時速 35 公里）
  pileChance:.7,              // 後方快車超過玩家後，煞不住追撞前車、變成路障的機率
  pileWaitS:50,               // 準備追撞的快車最多等玩家再滑多遠，等不到合適前車就改成一般快車（m）
  pileSpeedAdd:14,            // 準備追撞的快車比玩家快的量（m/s）
  pileSeekS:190,              // 快車超前多遠以內還會找追撞對象（m）
  pileMinAhead:34,            // 撞擊點至少在玩家前方多遠（m）
  pileReactT:2.0,             // 撞擊後留給玩家的反應時間（秒，乘上玩家車速）
  pileLane:1.85,              // 事故車橫向佔用的半寬上限（m，另一條車道一定留得出來）
  pileBike:.35,               // 四車道路段同向機車換成單台重機的機率
  divRearFastClear:70,        // 後方快車超過玩家多遠後，才降回一般車速（m）
  divRearFastGiveUpV:9,       // 路段結束前仍沒超過去的快車，放棄後的車速（m/s）
  workStartS:420,             // 滑過此距離後才會出現道路施工（m，依難度起算）
  workGapMin:650,             // 道路施工最小出現間隔（m）
  workGapMax:1500,            // 道路施工最大出現間隔（m）
  workClear:80,               // 施工處前後多少距離內，不讓公路車隊跟玩家碰頭（m）
  workSignLead:62,            // 「道路施工」牌立在車子前方多遠（m）
  roadTextGap:135,            // 四車道內側「禁行機車」標字的間隔（m）
  innerMotoKeep:.12,          // 機車抽到內側車道時仍違規走內側的機率（其餘走外側）
  rearChance:.76,             // 輪到後方快車時真的出現的機率（總次數約等於 12/27 使用者定的量）
  tailMidX:2.1,               // 逼車跟在後面時的橫向位置（m）
  tailLeftX:1.15,             // 玩家靠右讓道時，從左邊超過去的橫向位置（m）
  tailSqueezeX:-.1,           // 逼車從慢車旁邊鑽過去的橫向位置（m）
  tailYieldR:2.7,             // 玩家靠右超過此位置算讓道（m）
  tailYieldL:.4,              // 玩家往左閃到此位置以內也算讓道（m）
  tailMaxT:16,                // 一直超不過去時，多久後放棄（秒）
  divRearFastOutX:-4.9,       // 玩家跨到雙黃線另一側（x 小於此值）時，不算擋住內側快車
  divRearFastInnerX:0.4,      // 判定玩家在內側車道的橫向位置門檻（x < 0.4）
  divCarGapMin:105,           // 花蓮開場同向車最小生成間隔（m，台東段用原本的難度公式）
  divCarGapMax:148,           // 分向路段內同向車最大生成間隔（m，680m 後維持原間隔）
  // 階段 8A／8B：台東結尾四車道與最高速限標誌
  divRearFastPackMargin:150,  // 重機車隊在玩家前後此距離內時，不生成後方快車（m）
  speedSignDia:0.75,          // 最高速限圓牌直徑（m）
  speedSignY:2.3,             // 最高速限圓牌中心離地高度（m）
  speedSignD:5.5              // 最高速限牌立於右側路肩外的距離（m）
};

// 台 11 線由北往南站點表：遊戲位置 s（m）與真實里程 k（km）
const ROUTE=[
 {n:'花蓮',s:60,k:0},      // 起點站
 {n:'鹽寮',s:735,k:12.95},  // 距離花蓮約 12.95K
 {n:'水璉',s:1308,k:22.3},  // 過跳浪／水璉路段
 {n:'磯崎',s:2016,k:36.6},  // 磯崎海灣
 {n:'豐濱',s:2709,k:50.3},  // 豐濱市區
 {n:'石梯坪',s:3390,k:63.5}, // 石梯坪風景區
 {n:'長濱',s:4293,k:86.63}, // 長濱水稻區南端
 {n:'三仙台',s:5217,k:111.0}, // 鳳梨區起點，前方立 111K
 {n:'成功',s:5559,k:114.32}, // 成功鎮
 {n:'東河',s:6357,k:132.5}, // 東河橋路段
 {n:'都蘭',s:7062,k:146.615}, // 都蘭村
 {n:'台東',s:7761,k:160.5}  // 終點站
];
const STOPS=ROUTE.map(r=>r.n);
const MAX_START=ROUTE.length-2; // 台東（11）不能當起點，最大起點站序為都蘭（10）
let reach=0,startIdx=0,runOff=0;
const run=s=>s-runOff; // 難度與生成排程改照滑過距離計算；花蓮出發時 runOff 為 0
function loadReach(){
 reach=0;
 try{
  const raw=localStorage.getItem('binhai.reach');
  if(raw!==null&&/^\d+$/.test(raw.trim())){
   const n=Number(raw.trim());
   if(n>=0&&n<=ROUTE.length-1)reach=n;
  }
 }catch(e){}
 return reach;
}
function saveReach(si){
 if(si>reach){reach=min(si,ROUTE.length-1);try{localStorage.setItem('binhai.reach',String(reach))}catch(e){}refreshStartUI()}
}
function refreshStartUI(){
 const box=$('pick');if(!box)return;
 const maxSt=min(reach,MAX_START);
 if(startIdx>maxSt)startIdx=maxSt;
 box.hidden=maxSt<=0;
 if(maxSt<=0)return;
 $('pickN').textContent='起點　'+ROUTE[startIdx].n;
 $('prevS').disabled=startIdx<=0;
 $('nextS').disabled=startIdx>=maxSt;
}
loadReach();
const KM_STEP=500;          // 一般里程牌間隔（m）
const KM_OFF=230;           // 一般里程牌起始偏移（m）
const KM_CLEAR=30;          // 特別里程牌與站牌周圍移除一般里程牌的距離（m）
function stopIdx(s){
 let i=0;
 for(let j=1;j<ROUTE.length;j++){if(s>=ROUTE[j].s)i=j;else break}
 return i;
}
function realKm(s){
 const n=ROUTE.length;
 if(s<=ROUTE[0].s)return ROUTE[0].k;
 for(let i=0;i<n-1;i++){
  const a=ROUTE[i],b=ROUTE[i+1];
  if(s<=b.s)return a.k+(s-a.s)*(b.k-a.k)/(b.s-a.s);
 }
 const a=ROUTE[n-2],b=ROUTE[n-1];
 return b.k+(s-b.s)*(b.k-a.k)/(b.s-a.s);
}
function kmToS(k){
 const n=ROUTE.length;
 if(k<=ROUTE[0].k)return ROUTE[0].s;
 for(let i=0;i<n-1;i++){
  const a=ROUTE[i],b=ROUTE[i+1];
  if(k<=b.k)return a.s+(k-a.k)*(b.s-a.s)/(b.k-a.k);
 }
 const a=ROUTE[n-2],b=ROUTE[n-1];
 return b.s+(k-b.k)*(b.s-a.s)/(b.k-a.k);
}
function nearStop(s,r){
 for(let i=0;i<ROUTE.length;i++)if(abs(s-ROUTE[i].s)<r)return true;
 return false;
}
// 特別里程牌：realKm 為 9 處牌面誤寫 6K（真實發生過的裝反事件，刻意保留）；三仙台站牌後方約 12m 立 111K
const SPECIAL_KM=[
 {s:kmToS(9),label:6},
 {s:ROUTE[7].s-12,label:111}
];
// 台 11 線五座真實隧道（起訖位置 s，公尺）；台東之後不再有隧道
const TUNNELS=[
 {n:'跳浪隧道',a:1110,b:1188}, // 19.200–20.630K
 {n:'水璉隧道',a:1215,b:1266}, // 20.830–21.654K
 {n:'芭崎隧道',a:1659,b:1704}, // 29.699–29.866K
 {n:'新豐隧道',a:2217,b:2262}, // 40.585–41.426K
 {n:'三仙隧道',a:5241,b:5286}  // 約 111K
];
function tunnelAt(s){
 for(let i=0;i<TUNNELS.length;i++){const q=TUNNELS[i];if(s>=q.a&&s<q.b)return q}
 return null;
}
const shed=s=>!!tunnelAt(s);
const inShed=s=>shed(s)||shed(s+4)||shed(s-4);
const nearTunnel=(s,m=TUNE.tunnelCurvMargin)=>TUNNELS.some(q=>s>=q.a-m&&s<=q.b+m);
// 隧道外側（海側）土坡墊高強度：頭尾 12m 漸變，跳浪／水璉間 27m 保持露天
function tunnelBerm(s){
 let m=0;const fade=TUNE.tunnelBermFade;
 for(let i=0;i<TUNNELS.length;i++){
  const q=TUNNELS[i];
  if(s>=q.a-fade&&s<=q.b+fade){
   const e=s<q.a?sm(q.a-fade,q.a,s):s>=q.b?sm(q.b+fade,q.b,s):1;
   if(e>m)m=e;
  }
 }
 return m;
}
// 階段 7／8：分向四車道路段表（a、b 為完整分向起訖，ta、tb 為頭尾漸變長度；支援多列與頭部漸變）
const DIVIDED=[
 {a:0,b:620,ta:0,tb:60},       // 花蓮開場分向四車道（0..620 完整分向，620..680 漸變收斂回雙線道）
 {a:7740,b:8439,ta:60,tb:60}   // 台東結尾四車道（7680..7740 頭部漸變，7740..8439 完整，8439..8499 尾部漸變）
];
// 階段 8B：台 11 線最高速限標誌表（位置以 kmToS(k) 換算；161.9K 位於台東之後直接指定 s=7832）
const SPEED_SIGNS=[
 {k:0.3,v:50},{k:5.0,v:60},{k:11.7,v:50},{k:13.4,v:60},{k:16.0,v:50},
 {k:17.7,v:60},{k:18.7,v:40},{k:23.4,v:50},{k:28.0,v:40},{k:79.4,v:60},
 {k:89.9,v:60},{k:97.2,v:50},{k:122.4,v:60},{k:125.0,v:50},{k:126.8,v:60},
 {k:132.9,v:50},{k:134.3,v:60},{k:138.7,v:50},{k:140.4,v:60},{k:143.9,v:50},
 {k:150.2,v:60},{k:158.1,v:50},{k:161.9,v:70,s:7832}
];
function divA(s){
 let m=0;
 for(let i=0;i<DIVIDED.length;i++){
  const d=DIVIDED[i];
  if(s>=d.a&&s<=d.b)return 1;
  if(d.ta>0&&s>d.a-d.ta&&s<d.a){const e=sm(d.a-d.ta,d.a,s);if(e>m)m=e}
  if(d.tb>0&&s>d.b&&s<d.b+d.tb){const e=sm(d.b+d.tb,d.b,s);if(e>m)m=e}
 }
 return m;
}
const leftShift=s=>TUNE.divShift*divA(s);
// 玩家可到達的左側邊界：四車道路段可以跨過雙黃線，一直到對向路面外側的護欄。體感模式與首頁展示維持原範圍
const leftWall=s=>EZ.on||G.auto?LIM:LIM+leftShift(s);
const overlapsDiv=(a,b)=>DIVIDED.some(d=>a<d.b+d.tb&&b>d.a-d.ta);
function divSegOf(s){
 for(let i=0;i<DIVIDED.length;i++){
  const d=DIVIDED[i];
  if(s>=d.a-d.ta&&s<=d.b+d.tb)return d;
 }
 return null;
}
function divFullSeg(s){
 for(let i=0;i<DIVIDED.length;i++){
  const d=DIVIDED[i];
  if(s>=d.a&&s<=d.b)return d;
 }
 return null;
}
const inDivTrans=s=>{const d=divSegOf(s);return!!d&&(s<d.a||s>d.b)};
const inDivInnerSpawn=s=>{const d=divFullSeg(s);return!!d&&s<=d.b-TUNE.divMergeNoSpawn};
function kmPostAt(i){
 if(i<0)return null;
 const base=i*KM_STEP+KM_OFF,lim=base+54;
 if(nearStop(base,KM_CLEAR)||SPECIAL_KM.some(q=>abs(base-q.s)<KM_CLEAR))return null;
 let s=base;
 while(s<lim&&(inShed(s)||ditchAt(s)||rampA(s)>0||s%30<4||s%30>26||nearStop(s,9)))s+=3;
 if(s>=lim||nearStop(s,KM_CLEAR)||SPECIAL_KM.some(q=>abs(s-q.s)<KM_CLEAR))return null;
 return{s,label:Math.round(realKm(s)),special:false};
}
function nearKm(s,r){
 for(let i=0;i<SPECIAL_KM.length;i++)if(abs(s-SPECIAL_KM[i].s)<r)return true;
 const i0=max(0,floor((s-r-KM_OFF-54)/KM_STEP)),i1=floor((s+r-KM_OFF)/KM_STEP);
 for(let i=i0;i<=i1;i++){const p=kmPostAt(i);if(p&&abs(s-p.s)<r)return true}
 return false;
}
// 依站名分配作物（花蓮到長濱為水稻、三仙台到台東為鳳梨，後續可擴充）
const CROP_TABLE=['rice','rice','rice','rice','rice','rice','rice','pineapple','pineapple','pineapple','pineapple','pineapple'];
const CROP_CRASH={rice:'摔進水稻田',pineapple:'衝進鳳梨田'};
const cropAt=s=>CROP_TABLE[stopIdx(s)]||'pineapple';
// 階段 6D：彎道性格預設表（弱、弱且有長直路、中、強）
const CURVE_PRESET={
 weak:{strP:.55,strMin:45,strMax:105,rMin:110,rMid:150,rMax:200,flipP:.72,lenMin:35,lenMax:85},      // 弱彎（半徑 110–200m、直路較長）
 weakLong:{strP:.70,strMin:90,strMax:185,rMin:125,rMid:165,rMax:200,flipP:.70,lenMin:35,lenMax:80},  // 弱彎＋長直路（石梯坪→長濱）
 mid:{strP:.35,strMin:22,strMax:65,rMin:44,rMid:76,rMax:145,flipP:.75,lenMin:30,lenMax:90},          // 中彎（接近原本平均，半徑 >= 44m）
 strong:{strP:.10,strMin:12,strMax:26,rMin:45,rMid:60,rMax:80,flipP:.88,lenMin:28,lenMax:72}         // 強彎（半徑 45–80m、連續左右彎）
};
const CURVE_KEYS=['strP','strMin','strMax','rMin','rMid','rMax','flipP','lenMin','lenMax'];
// 台 11 線 11 路段性格表（對應 ROUTE[i] → ROUTE[i+1]）
const SEGMENTS=[
 {name:'花蓮→鹽寮',a:ROUTE[0].s,b:ROUTE[1].s,curve:'weak',slope:TUNE.gradeGentle,sea:TUNE.seaMid,field:'many',fieldSide:'mix',crop:'rice'},                                                         // 0 新手段：弱彎、平緩、中海、多水稻田
 {name:'鹽寮→水璉',a:ROUTE[1].s,b:ROUTE[2].s,curve:'strong',slope:TUNE.gradeGentle,sea:TUNE.seaHigh,field:'none',fieldSide:'none',crop:null},                                                       // 1 強彎、平緩、高處遠海、無田（含跳浪／水璉隧道）
 {name:'水璉→磯崎',a:ROUTE[2].s,b:ROUTE[3].s,curve:'mid',slope:TUNE.gradeGentle,slope2:TUNE.gradeSteep,slopeAt:TUNNELS[2].b,sea:TUNE.seaVeryHigh,sea2:TUNE.seaMid,seaAt:1840,seaFade:360,field:'few',fieldSide:'mix',crop:'rice'}, // 2 芭崎隧道前平緩很高、後段陡降回中、少水稻田
 {name:'磯崎→豐濱',a:ROUTE[3].s,b:ROUTE[4].s,curve:'mid',slope:TUNE.gradeMid,sea:TUNE.seaMid,field:'many',fieldSide:'leftTerrace',crop:'rice'},                                                     // 3 中彎中坡中海、多田且以左側靠海梯田為主
 {name:'豐濱→石梯坪',a:ROUTE[4].s,b:ROUTE[5].s,curve:'strong',slope:TUNE.gradeMid,sea:TUNE.seaNear,field:'few',fieldSide:'mix',crop:'rice'},                                                        // 4 強彎、中坡、貼海、少水稻田
 {name:'石梯坪→長濱',a:ROUTE[5].s,b:ROUTE[6].s,curve:'weakLong',slope:TUNE.gradeGentle,sea:TUNE.seaMid,field:'many',fieldSide:'both',crop:'rice'},                                                  // 5 弱彎長直路、平緩、中海、兩側多水稻田
 {name:'長濱→三仙台',a:ROUTE[6].s,b:ROUTE[7].s,curve:'mid',slope:TUNE.gradeMid,sea:TUNE.seaNear,field:'mid',fieldSide:'mix',crop:'rice'},                                                           // 6 中彎、中坡、貼海、中量水稻田
 {name:'三仙台→成功',a:ROUTE[7].s,b:ROUTE[8].s,curve:'weak',slope:TUNE.gradeGentle,sea:TUNE.seaMid,field:'none',fieldSide:'none',crop:null},                                                        // 7 弱彎、平緩、中海、無田（含三仙隧道）
 {name:'成功→東河',a:ROUTE[8].s,b:ROUTE[9].s,curve:'mid',slope:TUNE.gradeMid,sea:TUNE.seaMid,field:'mid',fieldSide:'mix',crop:'pineapple'},                                                         // 8 中彎、中坡、中海、中量鳳梨田
 {name:'東河→都蘭',a:ROUTE[9].s,b:ROUTE[10].s,curve:'mid',slope:TUNE.gradeSteep,sea:TUNE.seaHigh,field:'many',fieldSide:'mix',crop:'pineapple'},                                                    // 9 中彎、陡坡、高處遠海、多鳳梨田
 {name:'都蘭→台東',a:ROUTE[10].s,b:ROUTE[11].s,curve:'weak',slope:TUNE.gradeGentle,sea:TUNE.seaNear,field:'few',fieldSide:'mix',crop:'pineapple'}                                                   // 10 弱彎、平緩、貼海、少鳳梨田
];
// 由 SEGMENTS 自動建立 C1 連續漸變階梯（彎道／坡度 90m，海平面 >=240m）
const SEG_SLOPE_STEPS=[],SEG_SEA_STEPS=[],SEG_CURVE_STEPS=[];
{
 let curSl=SEGMENTS[0].slope,curSe=SEGMENTS[0].sea,curCv=CURVE_PRESET[SEGMENTS[0].curve];
 for(let i=0;i<SEGMENTS.length;i++){
  const sg=SEGMENTS[i],cv=CURVE_PRESET[sg.curve];
  if(i>0){
   if(sg.slope!==curSl){SEG_SLOPE_STEPS.push({at:sg.a,d:sg.slope-curSl,w:TUNE.segFade});curSl=sg.slope}
   if(sg.sea!==curSe){
    const diff=abs(sg.sea-curSe);
    const w=sg.a===ROUTE[2].s?TUNE.seaFadeMin:diff>=25?TUNE.seaFadeLarge:TUNE.seaFadeStd;
    SEG_SEA_STEPS.push({at:sg.a,d:sg.sea-curSe,w});curSe=sg.sea;
   }
   if(cv!==curCv){SEG_CURVE_STEPS.push({at:sg.a,from:curCv,to:cv,w:TUNE.segFade});curCv=cv}
  }
  if(sg.slope2!=null&&sg.slope2!==curSl){SEG_SLOPE_STEPS.push({at:sg.slopeAt,d:sg.slope2-curSl,w:TUNE.segFade});curSl=sg.slope2}
  if(sg.sea2!=null&&sg.sea2!==curSe){SEG_SEA_STEPS.push({at:sg.seaAt,d:sg.sea2-curSe,w:sg.seaFade||TUNE.seaFadeLarge});curSe=sg.sea2}
 }
}
// 成功漁港：這一段的海面靠近路面，港口才不會被護欄與邊坡擋住（進入、離開各用 250m 漸變）
const HARBOR={s:5662,half:52,fade:14,sea:4.4,quay:1.3,in:5360,out:5890,w:250,turn:.56};
{
 const d=HARBOR.sea-TUNE.seaMid;
 SEG_SEA_STEPS.push({at:HARBOR.in,d,w:HARBOR.w},{at:HARBOR.out,d:-d,w:HARBOR.w});
 SEG_SEA_STEPS.sort((a,b)=>a.at-a.w/2-b.at+b.w/2);
}
const harbW=s=>{const u=abs(s-HARBOR.s);return u>=HARBOR.half+HARBOR.fade?0:1-sm(HARBOR.half,HARBOR.half+HARBOR.fade,u)}; // 1＝碼頭平地
function segCurveAt(s){
 const base=CURVE_PRESET[SEGMENTS[0].curve],out={};
 for(const k of CURVE_KEYS)out[k]=base[k];
 for(let i=0;i<SEG_CURVE_STEPS.length;i++){
  const st=SEG_CURVE_STEPS[i],hw=st.w*.5;
  if(s<=st.at-hw)break;
  const t=s>=st.at+hw?1:sm(st.at-hw,st.at+hw,s);
  for(const k of CURVE_KEYS)out[k]+=(st.to[k]-st.from[k])*t;
 }
 return out;
}
function segSlopeAt(s){
 let v=SEGMENTS[0].slope;
 for(let i=0;i<SEG_SLOPE_STEPS.length;i++){
  const st=SEG_SLOPE_STEPS[i],hw=st.w*.5;
  if(s<=st.at-hw)break;
  v+=st.d*(s>=st.at+hw?1:sm(st.at-hw,st.at+hw,s));
 }
 return v;
}
function seaD(s){
 let v=SEGMENTS[0].sea;
 for(let i=0;i<SEG_SEA_STEPS.length;i++){
  const st=SEG_SEA_STEPS[i],hw=st.w*.5;
  if(s<=st.at-hw)break;
  v+=st.d*(s>=st.at+hw?1:sm(st.at-hw,st.at+hw,s));
 }
 return v;
}
function segIdxAt(s){
 for(let i=SEGMENTS.length-1;i>=0;i--)if(s>=SEGMENTS[i].a)return i;
 return 0;
}
function seg(s){
 const idx=segIdxAt(s),g=SEGMENTS[idx];
 return{idx,name:g.name,a:g.a,b:g.b,curve:g.curve,slope:segSlopeAt(s),sea:seaD(s),field:g.field,fieldSide:g.fieldSide,crop:g.crop};
}
let R,rr,seed=7;
// 地標：s 為遊戲位置、km 為真實里程；half 為要整平或淨空的半長（m），side 1 山側、-1 海側
const LANDMARKS=[
 {k:'view',n:'芭崎眺望台',km:'31.5K',s:1790,side:-1,half:10,clear:26},             // 模型由 vilSys 擺放
 {k:'tropic',n:'北回歸線標',km:'70.5K',s:3663,side:-1,half:7,clear:26},
 {k:'road',n:'金剛大道',km:'85K',s:4140,side:0,half:0,clear:0},            // 長直路，沒有模型
 {k:'bridge',n:'三仙台八拱橋',km:'111K',s:5211,side:-1,half:0,clear:70,say:135},
 {k:'sugar',n:'都蘭糖廠',km:'147K',s:7095,side:1,half:12,clear:24}
];
const STRAIGHT=[4070,4262]; // 金剛大道：這一段道路打直
// 三仙台前：先把方向帶回正前方、拉直，再微微右彎，讓外海的八拱橋一路留在畫面左前方
const lmCurve=(s,h)=>s>=STRAIGHT[0]&&s<=STRAIGHT[1]?0:s>=4950&&s<5045?clamp(-h/30,-1/80,1/80):s>=5045&&s<5200?0:s>=5200&&s<5340?1/200:null;
// 聚落：沿山側排一列房子。k 依序是房型（tin 鐵皮加蓋、shop 店面、old 平房、iron 鐵皮屋、bun 包子店、banana 香蕉攤、stall 烤飛魚攤、rack 曬魚架、hwhite 白色民宿、hwood 木屋民宿），at 是第一間的起點
const VIL_W={tin:6.5,shop:8.4,old:10.5,iron:9.5,bun:10.2,banana:4.6,stall:4.8,rack:5.6,hwhite:11.2,hwood:9.4},VIL_GAP=1.7;
const VILLAGES=[
 {n:'鹽寮',at:752,k:['old','iron','tin']},
 {n:'水璉',at:1322,k:['shop','tin','old']},
 {n:'水璉香蕉攤',at:1394,k:['banana'],pre:22},
 {n:'磯崎',at:2040,k:['iron','tin','old']},
 {n:'豐濱',at:2724,k:['tin','shop','tin','iron']},
 {n:'石梯坪',at:3430,k:['old','iron','tin']},
 {n:'石梯坪飛魚',at:3485,k:['stall','rack','rack'],pre:10},
 {n:'長濱',at:4322,k:['shop','old','tin','iron']},
 {n:'長濱民宿',at:4398,k:['hwhite','hwood'],pre:10},
 {n:'成功',at:5606,k:['shop','tin','iron','tin','old']},
 {n:'東河',at:6396,k:['tin','bun','shop']},
 {n:'台東',at:7790,k:['tin','shop','iron','tin']}
].map(v=>{let a=v.at;const L=v.k.map(k=>{const w=VIL_W[k],o={k,s:a+w/2,w};a+=w+VIL_GAP;return o});a-=VIL_GAP;return{...v,L,b:a,s:(v.at-(v.pre||7)+a)/2,half:(a-v.at+(v.pre||7))/2+1}}) /* pre：第一間前面多整平一段，免得被擋土牆遮住 */;
const vilAt=(s,m)=>VILLAGES.some(v=>s>v.at-m&&s<v.b+m);
const VIEW_S=LANDMARKS[0].s; // 芭崎眺望台
// 聚落前後的彎道放緩，房子才能排成一列；港口前先朝海邊彎（港口出現在正前方），到港邊再轉回來並拉直
const vilCurve=(s,h,k)=>s>=HARBOR.s-215&&s<HARBOR.s-102?clamp((-HARBOR.turn-h)/24,-1/70,1/70):s>=HARBOR.s-102&&s<HARBOR.s-50?clamp(-h/20,-1/70,1/70):s>=HARBOR.s-50&&s<HARBOR.s+62?clamp(-h/20,-1/200,1/200):VILLAGES.some(v=>s>v.at-30&&s<v.b+8)||abs(s-VIEW_S)<28?clamp(k,-1/120,1/120):k;
// 樹冠框景：全線只有這一小段（新豐隧道出口後），兩側的樹彎到路面上方
const CANOPY={s:2332,half:36};
const lmClear=s=>vilAt(s,12)||abs(s-CANOPY.s)<CANOPY.half+14||abs(s-HARBOR.s)<HARBOR.half+22||LANDMARKS.some(o=>abs(s-o.s)<o.clear);              // 不排田地
const lmPad=(s,side)=>{let m=0;for(const o of LANDMARKS)if(o.side===side&&o.half){const u=abs(s-o.s);if(u<o.half+8)m=max(m,1-sm(o.half,o.half+8,u))}if(side>0)for(const o of VILLAGES){const u=abs(s-o.s);if(u<o.half+8)m=max(m,1-sm(o.half,o.half+8,u))}return m};
// 階段 5／6D：田地區段（依路段表、seed 與里程決定；避開隧道前後 20m 與急彎 |k|>1/40，不呼叫 sect）
const fieldCache=new Map();
const propCache=new Map(); // 路邊小物與田間物件的位置，換局清除
const FIELD={
 _force:null,
 get force(){return this._force},
 set force(v){this._force=v;secCache.clear();propCache.clear()}
};
const FIELD_RATIO={none:[0,0],few:[.13,.19],mid:[.37,.43],many:[.57,.63]};
function normFieldSide(spec,isLeft,a){
 if(!spec)return null;
 const w=spec.w!=null?spec.w:(isLeft?lerp(TUNE.fieldLeftWMin,TUNE.fieldLeftWMax,.5):lerp(TUNE.fieldRightWMin,TUNE.fieldRightWMax,.5));
 const out={type:spec.type==='slope'?'slope':'flat',w,crop:spec.crop||cropAt(a)};
 if(spec.slope!=null)out.slope=spec.slope;
 return out;
}
function openSpanAt(s,mrg){
 let a=TUNE.fieldStartS,b=20000; // 上限避免強制田地時長度無限大
 for(let i=0;i<TUNNELS.length;i++){
  const q=TUNNELS[i],qa=q.a-mrg,qb=q.b+mrg;
  if(s>=qa&&s<=qb)return null;
  if(qb<s&&qb>a)a=qb;
  if(qa>s&&qa<b)b=qa;
 }
 return b>=a?[a,b]:null;
}
function fieldSegIdx(s){
 if(s<TUNE.seg0FieldStartS)return -1;
 if(s<ROUTE[ROUTE.length-1].s){
  for(let i=SEGMENTS.length-1;i>=0;i--)if(s>=SEGMENTS[i].a)return i;
  return 0;
 }
 return SEGMENTS.length+floor((s-ROUTE[ROUTE.length-1].s)/700);
}
function fieldSegPlan(si){
 let segs=fieldCache.get(si);if(segs)return segs;
 segs=[];
 if(si<0){fieldCache.set(si,segs);return segs}
 const sg=si<SEGMENTS.length?SEGMENTS[si]:SEGMENTS[SEGMENTS.length-1];
 const [rLo,rHi]=FIELD_RATIO[sg.field]||[0,0];
 if(rHi<=0){fieldCache.set(si,segs);return segs}
 const segA=si<SEGMENTS.length?sg.a:ROUTE[ROUTE.length-1].s+(si-SEGMENTS.length)*700;
 const segB=si<SEGMENTS.length?sg.b:segA+700;
 const segLen=segB-segA;
 const wA=si===0?max(segA,TUNE.seg0FieldStartS):segA+6;
 const wB=segB-6;
 const mrg=TUNE.fieldShedMargin+1,minL=TUNE.fieldSegMinLen;
 const sStart=Math.ceil(wA/DS)*DS,sEnd=floor(wB/DS)*DS;
 if(sEnd-sStart<minL){fieldCache.set(si,segs);return segs}
 grow(Math.ceil(sEnd/DS)+2);
 const runs=[];let rs=-1;
 for(let s=sStart;s<=sEnd;s+=DS){
  const idx=s/DS,ok=!nearTunnel(s,mrg)&&!lmClear(s)&&abs(R.k[idx])<=TUNE.fieldMaxK&&abs(R.k[idx+1])<=TUNE.fieldMaxK;
  if(ok){if(rs<0)rs=s}
  else{if(rs>=0&&s-DS-rs>=minL)runs.push([rs,s-DS]);rs=-1}
 }
 if(rs>=0&&sEnd-rs>=minL)runs.push([rs,sEnd]);
 const mkSeg=(a,b,idx)=>{
  const v=h2(si*37+idx*13+seed,601);
  const crop=sg.crop||cropAt((a+b)*.5);
  let hasL=false,hasR=false,lType='flat',rType=h2(si*61+idx*11+seed,613)<.5?'flat':'slope';
  if(sg.fieldSide==='leftTerrace'){
   hasL=true;lType='slope';hasR=v<.25;
  }else if(sg.fieldSide==='both'){
   hasL=true;hasR=true;
  }else{
   hasL=v<.40||v>=.75;hasR=v>=.40;
  }
  if(overlapsDiv(a-3,b+3)){hasL=false;if(!hasR)hasR=true} // 分向路段與漸變段左側不排田地，右側照舊
  const lw=lType==='slope'
   ?(h2(si*53+idx*7+seed,612)<.5?45:52.5) // 靠海梯田寬度對齊 7.5m 階距與 LO 網格
   :Math.round(lerp(TUNE.fieldLeftWMin,TUNE.fieldLeftWMax,h2(si*53+idx*7+seed,612)));
  const left=hasL?{type:lType,w:lw,crop}:null;
  const right=hasR?{type:rType,w:Math.round(lerp(TUNE.fieldRightWMin,TUNE.fieldRightWMax,h2(si*67+idx*17+seed,614))),crop}:null;
  segs.push({a,b,left,right});
 };
 if(runs.length){
  const target=Math.round(lerp(rLo,rHi,h2(si*19+seed,602))*segLen/DS)*DS;
  const gap=54+floor(h2(si*31+seed,606)*10)*DS;
  if(runs.length>=2&&target>minL*2){
   const sorted=[...runs].sort((x,y)=>(y[1]-y[0])-(x[1]-x[0])).slice(0,2).sort((x,y)=>x[0]-y[0]);
   const l0=sorted[0][1]-sorted[0][0],l1=sorted[1][1]-sorted[1][0],tot=l0+l1;
   let a0=clamp(Math.round(target*(l0/tot)/DS)*DS,minL,l0);
   let a1=clamp(Math.round((target-a0)/DS)*DS,minL,l1);
   if(a0+a1<target&&a0<l0)a0=min(l0,Math.round((target-a1)/DS)*DS);
   const o0=floor(h2(si*29+seed,604)*((l0-a0)/DS+1))*DS;
   const o1=floor(h2(si*29+1+seed,604)*((l1-a1)/DS+1))*DS;
   mkSeg(sorted[0][0]+o0,sorted[0][0]+o0+a0,0);
   mkSeg(sorted[1][0]+o1,sorted[1][0]+o1+a1,1);
  }else{
   const best=runs.reduce((x,y)=>(y[1]-y[0]>x[1]-x[0]?y:x));
   const bl=best[1]-best[0];
   const wantSplit=(target>TUNE.fieldLenMax||(target>=280&&h2(si*19+seed,605)<.35))&&bl>=minL*2+gap;
   if(wantSplit){
    const tot=min(target,bl-gap);
    const l1=clamp(Math.round(tot*lerp(.42,.58,h2(si*41+seed,607))/DS)*DS,minL,min(TUNE.fieldLenMax,tot-minL));
    const l2=clamp(tot-l1,minL,min(TUNE.fieldLenMax,bl-gap-l1));
    const rem=bl-l1-l2-gap;
    const o1=rem>0?floor(h2(si*47+seed,609)*(rem/DS+1))*DS:0;
    mkSeg(best[0]+o1,best[0]+o1+l1,0);
    mkSeg(best[0]+o1+l1+gap,best[0]+o1+l1+gap+l2,1);
   }else{
    const len=clamp(target,minL,min(bl,TUNE.fieldLenMax));
    const off=floor(h2(si*59+seed,611)*((bl-len)/DS+1))*DS;
    mkSeg(best[0]+off,best[0]+off+len,0);
   }
  }
 }
 fieldCache.set(si,segs);return segs;
}
function fieldSec(s){
 const f=FIELD._force;
 if(!f&&G&&G.auto)return null;
 const mrg=TUNE.fieldShedMargin+1;
 if(f){
  if(s<TUNE.fieldStartS)return null;
  const sp=openSpanAt(s,mrg);if(!sp)return null;
  const [wA,wB]=sp;
  const left=divA(s)>0?null:normFieldSide(f.left,true,wA),right=normFieldSide(f.right,false,wA);
  return left||right?{a:wA,b:wB,left,right}:null;
 }
 const si=fieldSegIdx(s);if(si<0)return null;
 const segs=fieldSegPlan(si);
 for(let i=0;i<segs.length;i++){const q=segs[i];if(s>=q.a&&s<=q.b)return q}
 return null;
}
const fieldFade=(q,s)=>sm(q.a,q.a+TUNE.fieldFade,s)*sm(q.b,q.b-TUNE.fieldFade,s);
function fieldL(s){const q=fieldSec(s);return q&&q.left?fieldFade(q,s):0}
function fieldR(s){const q=fieldSec(s);return q&&q.right?fieldFade(q,s):0}
const fieldOutL=s=>fieldL(s)>.5;
const fieldOutR=s=>fieldR(s)>.5;
const fieldCrashWhy=(s,isLeft)=>{const q=fieldSec(s),side=q&&(isLeft?q.left:q.right);return CROP_CRASH[side&&side.crop||cropAt(s)]||'衝進田裡'};
function fieldRightSlope(q){
 if(!q||!q.right)return TUNE.fieldSlopeMin;
 return q.right.slope!=null?q.right.slope:lerp(TUNE.fieldSlopeMin,TUNE.fieldSlopeMax,h2(q.a*7+seed,615));
}
// 與地形著色器完全一致的雜湊與田埂／稻田生育期判定（讓 3D 植株與遠處地面無縫銜接）
function glslHs(x,y){
 const f=v=>v-floor(v);
 let a=f(x*.1031),b=f(y*.1031),c=f(x*.1031);
 const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);
 a+=d;b+=d;c+=d;
 return f((a+b)*c);
}
function fieldPlotInfo(s,isLeft){
 const fs=isLeft?-1:1,cell=TUNE.fieldBundCell,jit=TUNE.fieldBundJitter;
 const c0=floor(s/cell);
 const bP=(c0-1)*cell+20+glslHs(c0-1,fs*19+7.3)*jit;
 const b0=c0*cell+20+glslHs(c0,fs*19+7.3)*jit;
 const bN=(c0+1)*cell+20+glslHs(c0+1,fs*19+7.3)*jit;
 const plotId=s<b0?c0:c0+1;
 const bundDist=min(abs(s-bP),abs(s-b0),abs(s-bN));
 const tone=glslHs(plotId,fs*31+11.7);
 // 0=翠綠（含薄水反光）、1=抽穗黃綠、2=成熟金黃
 const stage=tone<.36?0:tone<.70?1:2;
 return{plotId,bundDist,stage,tone};
}
function fieldCropCode(sec,isLeft){
 const sideObj=sec&&(isLeft?sec.left:sec.right);
 if(!sideObj)return 0;
 if(sideObj.crop==='pineapple')return 3;
 return sideObj.type==='slope'?2:1;
}
// 山側特殊路段：每 240m 決定是可滑山壁、水溝或一般山壁；避開急彎、明隧道、站牌、右側田地（含漸變）
const SEC=240,secCache=new Map(),SEC_NONE={type:null,a:0,b:0};
function sect(s){
 const i=floor(s/SEC);if(i<1)return SEC_NONE;
 let q=secCache.get(i);if(q)return q;
 q=SEC_NONE;
 const t=h2(i*31+seed,901),type=t<TUNE.rampChance?'ramp':t<TUNE.rampChance+TUNE.ditchChance?'ditch':null;
 if(type){
  const len=type==='ramp'?66+floor(h2(i+seed,902)*8)*3:60+floor(h2(i+seed,902)*20)*3,kMax=type==='ramp'?1/48:1/52;
  for(let o=12;o+len<SEC-9&&q===SEC_NONE;o+=15){
   const a=i*SEC+o,b=a+len;let ok=true;
   for(let u=a-6;u<=b+6&&ok;u+=6){
    if(shed(u)||shed(u+6)||shed(u-6)||abs(at(u,SQ).k)>kMax||nearStop(u,9)||lmPad(u,1)>0||abs(u-CANOPY.s)<CANOPY.half+12||fieldSec(u)?.right||fieldSec(u-6)?.right||fieldSec(u+6)?.right)ok=false;
   }
   if(ok)q={type,a,b};
  }
 }
 secCache.set(i,q);return q;
}
// 中央分隔：部分路段是斜紋槽化線，其中一些再插上連續的黃色立竿
function centreSec(s){
 const i=floor(s/150);if(i<2)return null;const v=h2(i*17+seed,311);
 if(v>=TUNE.postChance+TUNE.hatchChance)return null;
 const a=i*150+6+floor(h2(i+seed,312)*8)*3,b=min(a+75+floor(h2(i+seed,313)*12)*3,i*150+147);
 if(overlapsDiv(a,b))return null; // 分向路段與漸變段整段不設中央槽化線與立竿
 return{post:v<TUNE.postChance,a,b};
}
const centreA=s=>{const q=centreSec(s);return q&&s>q.a&&s<q.b?sm(q.a,q.a+15,s)*sm(q.b,q.b-15,s):0};
const postAt=s=>{if(inShed(s)||divA(s)>0)return false;const q=centreSec(s);return!!q&&q.post&&s>=q.a+15&&s<=q.b-15};
const SQ={};
const ditchAt=s=>{const q=sect(s);return q.type==='ditch'&&s>=q.a&&s<=q.b};
const rampA=s=>{const q=sect(s);return q.type==='ramp'&&s>q.a&&s<q.b?sm(q.a,q.a+14,s)*(1-sm(q.b-27,q.b,s)):0};
// 山側表面高度：滑壁曲面與原本山壁依比例混合，畫面與物理共用
/* 霧帶：起霧路段在海側與山側各有一片片會飄的霧，路面只有薄薄一層。位置由里程決定，一次畫完。
   隧道光束：太陽在前方時，陽光從出口斜斜照進洞內。 */
const mistSys={m:null,b:null,MAX:52,o:new T.Object3D(),
 init(){
  const q=new T.PlaneGeometry(1,1),a=this.a=new T.InstancedBufferAttribute(new Float32Array(this.MAX*2),2).setUsage(T.DynamicDrawUsage);q.setAttribute('aM',a);
  const uB=this.uB={value:new T.Color()};
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uT:U.t,uC:uB},
   vertexShader:'attribute vec2 aM;varying vec2 vU,vM;void main(){vU=uv;vM=aM;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:NOI+`uniform float uT;uniform vec3 uC;varying vec2 vU,vM;void main(){vec2 p=vU*2.-1.;
    float e=(1.-smoothstep(.35,1.,abs(p.x)))*(1.-smoothstep(.1,1.,p.y))*smoothstep(-1.,-.45,p.y);
    float n=ns(vec2(vU.x*4.5+vM.y*17.+uT*.09,vU.y*2.6+vM.y*5.-uT*.03))*.62+ns(vec2(vU.x*11.+vM.y*9.-uT*.13,vU.y*6.+uT*.05))*.38;
    gl_FragColor=vec4(uC,vM.x*e*smoothstep(.22,.78,n+e*.25));}`});
  const m=this.m=new T.InstancedMesh(q,mat,this.MAX);m.frustumCulled=false;m.renderOrder=4;m.count=0;m.visible=false;scene.add(m);
  // 光束：洞內 7 層直立切片，形狀是洞口沿陽光方向往內平移，疊起來就有體積感
  const N=this.N=7,bg=new T.BufferGeometry(),ix=[],uv=[],l=[];for(let i=0;i<N;i++){uv.push(-1,0,1,0,1,1,-1,1);const k=i*4,q=i/(N-1);l.push(q,q,q,q);ix.push(k,k+1,k+2,k,k+2,k+3)}
  bg.setAttribute('position',new T.BufferAttribute(new Float32Array(N*12),3).setUsage(T.DynamicDrawUsage));bg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));bg.setAttribute('aL',new T.Float32BufferAttribute(l,1));bg.setIndex(ix);
  this.uK={value:0};
  const bm=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{uT:U.t,uC:U.sunC,uK:this.uK},
   vertexShader:'attribute float aL;varying vec2 vU;varying float vL,vD;void main(){vU=uv;vL=aL;vD=length(position-cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
   fragmentShader:NOI+`uniform float uT,uK;uniform vec3 uC;varying vec2 vU;varying float vL,vD;void main(){
    float x=vU.x,y=clamp(vU.y,0.,1.),m=(1.-smoothstep(.55,1.,abs(x)))*(1.-smoothstep(.62,1.,y+.18*x*x))*smoothstep(0.,.22,y);
    float s=smoothstep(.2,.85,ns(vec2(x*2.7+y*.9+uT*.03,3.7))*.72+ns(vec2(x*5.3+y*1.7-uT*.04,9.1))*.28); // 一道一道的光
    gl_FragColor=vec4(uC*(uK*m*(.55+.75*s)*(1.-vL*.8)*smoothstep(1.5,7.,vD)),1.);}`});
  const b=this.b=new T.Mesh(bg,bm);b.frustumCulled=false;b.renderOrder=5;b.visible=false;scene.add(b)},
 put(n,s,x,y,w,h,k,sd){
  const p=at(s,_mP),o=this.o,C=cos(p.h),N=sin(p.h);o.position.set(p.x+C*x,p.y+y,p.z+N*x);
  const dx=cam.position.x-o.position.x,dz=cam.position.z-o.position.z,d=Math.hypot(dx,dz);
  k*=sm(TUNE.mistNear[0],TUNE.mistNear[1],d-abs(w)*.12)*sm(-30,-6,s-G.s)*(1-sm(TUNE.mistFar*.6,TUNE.mistFar*.88,s-G.s))*(1-sm(TUNE.mistFar*.7,TUNE.mistFar,d));if(k<.012)return n;
  o.rotation.set(0,Math.atan2(dx,dz),0);o.scale.set(w,h,1);o.updateMatrix();this.m.setMatrixAt(n,o.matrix);this.a.setXY(n,k,sd);return n+1},
 draw(){
  if(!this.m)this.init();
  const f=WX.fog*(1-WX.shed);let n=0;
  if(f>.03){
   const D=postOn?15:22,A=TUNE.mistAmt*f; // 手機較慢時（後製已關）霧帶減量
   this.uB.value.copy(U.fogA.value).lerp(U.fogB.value,.35).multiplyScalar(1.12).addScalar(.05);
   for(let i=Math.floor((G.s+TUNE.mistFar)/D),e=Math.floor((G.s-48)/D);i>=e&&n<this.MAX-3;i--){ // 由遠畫到近
    const s=i*D+h2(i,811)*D*.8;if(s<4||nearTunnel(s,10))continue;const u=h2(i,812),v=h2(i,813),dr=sin(G.t*.11+i)*2.5;
    n=this.put(n,s,-(15+u*34)-(divA(s)>.1?8:0)+dr,-1.5+v*3,34+v*26,7+u*6,A,h2(i,814));
    if(h2(i,815)<.75)n=this.put(n,s+5,15+v*20+dr,3+u*7+v*4,26+u*20,6+v*5,A*.85,h2(i,816));
    if(h2(i,817)<.42)n=this.put(n,s+2,(u-.5)*5+dr,.55,15+v*9,2.3,A*TUNE.mistRoad,h2(i,818));
   }
  }
  this.m.count=n;this.m.visible=n>0;if(n){this.m.instanceMatrix.needsUpdate=true;this.a.needsUpdate=true}
  // 光束
  const tn=TUNNELS.find(q=>q.b>G.s-1&&q.b-G.s<70&&G.s>q.a-20);let k=0;
  if(tn){
   const p=at(tn.b,_mP),C=cos(p.h),N=sin(p.h),S=U.sun.value,fw=S.x*N-S.z*C; // 太陽在出口前方的程度
   k=TUNE.beamAmt*sm(.15,.6,fw)*(1-WX.rain*.85)*(1-WX.fog*.6)*(1-sm(50,70,tn.b-G.s))*sm(-1,3,tn.b-G.s);
   if(k>.003){const P_=this.b.geometry.attributes.position,sl=(S.x*C+S.z*N)/fw,sy=S.y/fw;for(let i=0;i<this.N;i++){ // 由內往外疊
     const l=.8+i*2.3,cx=-sl*l,y0=.15-sy*l*.5,y1=6.1-sy*l,c=(q,x_,y_)=>P_.setXYZ(i*4+q,p.x+C*x_-N*l,p.y+max(.06,y_),p.z+N*x_+C*l);
     const xa=clamp(cx-5,-5.15,5.15),xb=clamp(cx+5,-5.15,5.15);c(0,xa,y0);c(1,xb,y0);c(2,xb,y1);c(3,xa,y1)}
    P_.needsUpdate=true}else k=0;
  }
  this.uK.value=k;this.b.visible=k>0}};
/* 接觸暗影：車底與滑板下的路面鋪一塊柔邊深色，物體才不會像浮著。全部一次畫完。 */
const aoSys={m:null,n:0,MAX:72,o:new T.Object3D(),
 init(){
  const q=new T.PlaneGeometry(1,1);q.rotateX(-PI/2);
  const a=this.a=new T.InstancedBufferAttribute(new Float32Array(this.MAX*3),3).setUsage(T.DynamicDrawUsage);q.setAttribute('aA',a);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4,uniforms:{uDen:U.den},
   vertexShader:'attribute vec3 aA;varying vec2 vU;varying vec3 vA;varying float vL;void main(){vU=uv*2.-1.;vA=aA;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vL=length(w.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:'uniform float uDen;varying vec2 vU;varying vec3 vA;varying float vL;void main(){vec2 q=max(abs(vU)-(1.-vA.yz),0.)/vA.yz;float d=1.-clamp(length(q),0.,1.);d=d*d*(3.-2.*d);float f=exp(-pow(vL*uDen,1.7));gl_FragColor=vec4(.012,.014,.022,d*vA.x*f*(1.-smoothstep(70.,95.,vL)));}'});
  const m=this.m=new T.InstancedMesh(q,mat,this.MAX);m.frustumCulled=false;m.renderOrder=1;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m)},
 // w、l：物體半寬半長；e：往外暈開的寬度
 put(x,y,z,ry,rx,rz,w,l,e,k){if(this.n>=this.MAX||k<.02)return;const o=this.o,W=w+e,H=l+e;o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(W*2,1,H*2);o.updateMatrix();this.m.setMatrixAt(this.n,o.matrix);this.a.setXYZ(this.n++,k,min(1,e*1.35/W),min(1,e*1.35/H))},
 draw(X,Y,Z,hd,p,inF){
  if(!this.m)this.init();this.n=0;
  if(!inF){const h=max(0,G.hopY||0);this.put(X,Y-h+.004,Z,-hd-(G.dead?0:G.sl*1.15),Math.atan(p.g)*cos(G.sl*1.15),G.dead?0:-(G.bank||0),.15,.5,.15+h*.12,TUNE.aoRider*exp(-h*1.1)*(G.dead?.5:1))}
  for(const c of cars){const d=c.s-G.s;if(d<-12||d>TUNE.aoFar||!c.m||c.fall>0)continue;const v=VT[c.k],q=c.m.position,wy=c.wreck?c.wreck.y:0;
   const x=c.cx??c.x,two=c.hw<.6,cr=.05*(1-min(1,abs(x)/ROADW));
   this.put(q.x,q.y-wy+cr+.012,q.z,c.m.rotation.y,c.wreck?0:c.m.rotation.x,(c.v<0?-1:1)*.0104*Math.sign(-x),two?.13:c.hw*.86,c.hl*(two?.8:.93),two?.2:.34,TUNE.aoCar*(two?.75:1)*exp(-wy*1.4))}
  this.m.count=this.n;this.m.instanceMatrix.needsUpdate=true;this.a.needsUpdate=true}};
function rampH(s,x){
 const A=rampA(s);if(A<=0||x<=4.55)return 0;
 const u=x-4.55,wall=x<5.9?0:wallH(s)*min((x-5.9)/.4,1);
 return A*TUNE.rampCurve*u*u+(1-A)*wall;
}
const rampSlope=(s,x)=>(rampH(s,x+.05)-rampH(s,x-.05))/.1;
// 體感模式的難度調整；一般模式維持原值
const EZ={on:false,v:1,gap:1,curve:.62,wob:1,jumpV:0,clear:0};
function setMotion(on){Object.assign(EZ,on?{on:true,v:.74,gap:1.7,curve:.36,wob:.6,jumpV:.6,clear:.16}:{on:false,v:1,gap:1,curve:.62,wob:1,jumpV:0,clear:0})}
function leftLim(s){if(EZ.on&&fieldOutL(s))return LIM; // 體感模式不會衝進田裡
 return fieldOutL(s)?5.2:LIM}
function rightLim(s){if(EZ.on&&(ditchAt(s)||fieldOutR(s)))return LIM; // 體感模式不會摔進水溝或田裡
 const A=rampA(s);return A>0?LIM+TUNE.rampReach*A*A:ditchAt(s)||fieldOutR(s)?5.2:LIM}
const poleX=s=>rampA(s)>0||rampA(s-3)>0||rampA(s+3)>0?8.6:6.1;
const hasPole=s=>s>=30&&s%30===0&&![s,s+4,s-4,s+30,s+34,s+26].some(shed);
function newRoad(seed){secCache.clear();fieldCache.clear();propCache.clear();rr=rng(seed);R={x:[0],y:[0],z:[0],h:[0],k:[0],kt:0,left:70,last:1}}
function grow(n){
  while(R.x.length<=n){
    const i=R.x.length-1,s=i*DS;
    if(R.left<=0){
      const cp=segCurveAt(s);
      if(abs(R.kt)>1/300&&rr()<cp.strP){R.kt=0;R.left=lerp(cp.strMin,cp.strMax,rr())}
      else{
        const r=rr(),rad=max(1/TUNE.maxCurvK,r<.35?lerp(cp.rMax,cp.rMid,rr()):lerp(cp.rMid,cp.rMin,rr()));
        let sg=rr()<cp.flipP?-R.last:R.last,L=min(lerp(cp.lenMin,cp.lenMax,rr()),rad*1.35);
        if(abs(R.h[i]+sg*L/rad)>.92)sg=-sg;
        const room=.95-sg*R.h[i];L=min(L,max(12,room*rad));
        R.kt=sg/rad;R.left=L;R.last=sg}
    }
    R.left-=DS;
    const inTun=nearTunnel(s)||nearTunnel(s+DS);
    const kLim=inTun?TUNE.tunnelMaxK:TUNE.maxCurvK;
    const ktLim=nearTunnel(s,TUNE.tunnelCurvMargin+18)?TUNE.tunnelMaxK:TUNE.maxCurvK;
    const lk=lmCurve(s,R.h[i]),kt=clamp(vilCurve(s,R.h[i],lk===null?R.kt:lk),-ktLim,ktLim);
    const k=clamp(R.k[i]+(kt-R.k[i])*.2,-kLim,kLim),h=clamp(R.h[i]+k*DS,-1.1,1.1);
    const sl=segSlopeAt(s),wv=.625*sin(s/61)+.375*sin(s/23+1),g=min(-TUNE.minDownGrade,-sl*(1+TUNE.gradeWaveAmt*wv));
    R.k.push(k);R.h.push(h);R.x.push(R.x[i]+sin(h)*DS);R.z.push(R.z[i]-cos(h)*DS);R.y.push(R.y[i]+g*DS)}
}
function at(s,o={}){s=max(0,s);const i=floor(s/DS),t=s/DS-i;grow(i+2);
  for(const q of'xyzhk')o[q]=lerp(R[q][i],R[q][i+1],t);
  o.g=(R.y[i+1]-R.y[i])/DS;return o}

/* ---------- 光線、霧、天空（三個時段隨里程推進） ---------- */
const U={sun:{value:new T.Vector3()},sunC:{value:new T.Color()},fogA:{value:new T.Color()},fogB:{value:new T.Color()},top:{value:new T.Color()},hor:{value:new T.Color()},deep:{value:new T.Color()},turq:{value:new T.Color()},t:{value:0},sea:{value:-TUNE.seaMid},seaZ:{value:0},seaSlope:{value:0},den:{value:1/330},wet:{value:0},gray:{value:0}};
const KEY=[
 {top:'#2f4f94',hor:'#ff9d78',fogA:'#a88fae',fogB:'#ff9a62',sunC:'#ff9550',deep:'#23406e',turq:'#5f7ea0',gs:'#b3a6d8',gg:'#8a6a66',si:3.6,hi:2.9,el:8},
 {top:'#3f86cf',hor:'#ffd9a0',fogA:'#b9c3cf',fogB:'#ffd08a',sunC:'#ffc27a',deep:'#17568c',turq:'#3b9db0',gs:'#c3d4f0',gg:'#94866a',si:3.8,hi:2.6,el:15},
 {top:'#1f74cf',hor:'#cfeaf4',fogA:'#b4d5e6',fogB:'#f3efd9',sunC:'#fff0d4',deep:'#0d5a9c',turq:'#25b0b8',gs:'#cfe4ff',gg:'#a49c80',si:3.8,hi:2.2,el:32}];
const KC=KEY.map(k=>Object.fromEntries(Object.entries(k).map(([a,b])=>[a,typeof b==='string'?new T.Color(b):b])));
const FOG=`uniform vec3 uSun,uSunC,uFogA,uFogB;uniform float uDen,uSea,uSeaZ,uSeaSlope,uT;varying vec3 vWp;
vec3 haze(vec3 c,vec3 d,float l){float f=1.-exp(-pow(l*uDen,1.7));float s=max(dot(normalize(d*vec3(1.,.6,1.)),uSun),0.);return mix(c,mix(uFogA,uFogB,pow(s,3.)),f);}`;
const NOI=`float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
`;
const fu={uSun:U.sun,uSunC:U.sunC,uFogA:U.fogA,uFogB:U.fogB,uDen:U.den,uSea:U.sea,uSeaZ:U.seaZ,uSeaSlope:U.seaSlope,uT:U.t};
const SHORE_GLSL=`float shWave=sin(uT*1.65+ns(vWp.xz*.07)*7.5-vWp.x*.09);
float shSurge=ns(vWp.xz*.32+vec2(uT*.28,-uT*.16))*.95+shWave*.45+.22;
float shSea=uSea+uSeaSlope*clamp(uSeaZ-vWp.z,-120.,680.);
float shHh=vWp.y-shSea;
if(shHh<3.6){
 float wet=smoothstep(0.,3.2,shHh);
 outgoingLight*=mix(.5,1.,wet);
 float lace=ns(vWp.xz*1.6+vec2(uT*.42,uT*.25))*.58+ns(vWp.xz*4.2-uT*.55)*.42;
 float foamLine=smoothstep(shSurge+.62,shSurge-.1,shHh)*smoothstep(-.35,.5,shHh);
 float crest=smoothstep(.56,.86,lace+foamLine*.28)*foamLine;
 float splashBand=smoothstep(1.3,0.,abs(shHh-shSurge))*smoothstep(.66,.92,lace)*max(0.,shWave)*.55;
 vec3 fCol=mix(vec3(.78,.87,.92),uSunC*.72+vec3(.48),.42);
 outgoingLight=mix(outgoingLight,fCol,clamp((crest*.8+splashBand)*${TUNE.surfFoamAmt.toFixed(2)},0.,.88));
}`;
function lit(o,shore){const m=new T.MeshLambertMaterial(o);m.onBeforeCompile=s=>{Object.assign(s.uniforms,fu);
  s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 lp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlp_=instanceMatrix*lp_;\n#endif\nvWp=(modelMatrix*lp_).xyz;');
  s.fragmentShader=FOG+NOI+s.fragmentShader.replace('#include <opaque_fragment>',`vec3 dd=vWp-cameraPosition;float ll=length(dd);dd/=ll;
   float leaf=smoothstep(0.,.06,diffuseColor.g-max(diffuseColor.r*.92,diffuseColor.b));
   outgoingLight+=diffuseColor.rgb*uSunC*leaf*pow(max(dot(dd,uSun),0.),2.)*.9;
   ${shore?SHORE_GLSL:''}
   // 頂點色紅色超過 2.9 代表 LED 燈點：自行發光並閃爍，霧中也比較看得見
   if(diffuseColor.r>2.9){float on=step(.45,fract(uT*1.25));outgoingLight=mix(haze(vec3(.10,.035,.012),dd,ll),mix(vec3(2.1,.62,.02),haze(vec3(2.1,.62,.02),dd,ll),.45),on);}
   else outgoingLight=haze(outgoingLight,dd,ll);
   #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'lb'+(shore?2:0);return m}
// 山壁岩層、水泥擋土牆水痕青苔、泥土與草坡著色器（世界座標＋公路里程 meta，零 UV 拉伸）
function makeTerrainMat(){
 const m=new T.MeshLambertMaterial({vertexColors:true,side:T.FrontSide});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,fu,{uTop:U.top,uHor:U.hor});
  s.vertexShader='attribute float aKind;attribute vec2 aMeta;attribute float aCrop;varying vec3 vWp,vWn;varying float vKind,vCrop;varying vec2 vMeta;\n'+s.vertexShader
   .replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(modelMatrix)*normal);vKind=aKind;vMeta=aMeta;vCrop=aCrop;');
  s.fragmentShader=FOG+NOI+`uniform vec3 uTop,uHor;varying vec3 vWn;varying float vKind,vCrop;varying vec2 vMeta;\n`+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float _k=vKind;float _slope=1.-clamp(vWn.y,0.,1.);float _rw=0.;
    // 細緻世界空間顆粒雜訊，徹底打破大片三角形單色塊
    float _n1=ns(vWp.xz*.22),_n2=ns(vWp.xz*.85+7.),_n3=ns(vec2(vWp.x*1.7+vWp.z*1.7,vWp.y*1.9));
    // 1. 水泥擋土牆（aKind≈1）：分縫、模板孔、垂直雨水黑痕與底部青苔
    if(_k>.5&&_k<1.5){
     float _ms=vMeta.x,_vh=clamp(vMeta.y,0.,1.);
     float _cg=ns(vec2(_ms*2.8,vWp.y*3.2))*.55+ns(vec2(_ms*9.5,vWp.y*10.5))*.45;
     float _joint=1.-smoothstep(.02,.06,abs(fract(_ms/3.0)-.5)*3.0);
     float _tie=(1.-smoothstep(.04,.09,length(vec2(fract(_ms/1.5)-.5,fract(_vh*2.0)-.5)*vec2(1.5,.75))));
     // 雨水由牆頂向下流的深色水痕
     float _strN=ns(vec2(_ms*.9,3.1))*.55+ns(vec2(_ms*2.7,8.4))*.45;
     float _dripLen=mix(.12,.92,smoothstep(.35,.82,_strN));
     float _streak=smoothstep(.48,.78,_strN)*smoothstep(1.-_dripLen-.15,1.-_dripLen*.2,_vh)*(.55+.45*ns(vec2(_ms*4.5,_vh*2.2)));
     // 底部與水痕下方潮濕青苔
     float _mossMask=smoothstep(.42,.04,_vh)*smoothstep(.34,.68,ns(vec2(_ms*.55,_vh*3.2+5.)))+_streak*smoothstep(.65,.12,_vh)*smoothstep(.45,.75,ns(vec2(_ms*1.8,_vh*4.)));
     _mossMask=clamp(_mossMask,0.,.88);
     diffuseColor.rgb*=mix(.84,1.08,_cg);
     diffuseColor.rgb*=1.-_joint*.26-_tie*.18;
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.44,.42,.38),_streak*.72);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.145,.048),_mossMask*.78);
    }else if(_k<.5){
     // 0. 水泥路肩／水溝蓋：伸縮縫與砂塵風化
     float _gr=ns(vec2(vMeta.x*2.4,vMeta.y*3.6))*.6+ns(vec2(vMeta.x*8.,vMeta.y*9.))*.4;
     float _jn=1.-smoothstep(.018,.05,abs(fract(vMeta.x/3.0)-.5)*3.0);
     diffuseColor.rgb*=mix(.86,1.08,_gr)*(1.-_jn*.22);
    }else{
     // 2. 泥土坡、3. 岩層山壁、4. 草坡、4~5. 農田（土色＋水稻分期／鳳梨紅土＋梯田草坡或石砌＋橫向田埂）
     float _wField=clamp(_k-4.,0.,1.);
     float _wRock=clamp(smoothstep(2.35,2.95,_k)+smoothstep(.60,.86,_slope)*.85,0.,1.)*(1.-_wField);
     float _wDirt=clamp((1.-abs(_k-2.))*1.2,0.,1.)*(1.-_wRock*.55)*(1.-_wField);
     // 岩層紋理（模擬台灣東海岸變質岩／頁岩斜向不規則層理與節理裂隙）
     float _warp=ns(vWp.xz*.055)*5.2+ns(vWp.xy*.18)*1.8+ns(vWp.zy*.18)*1.4;
     float _str=vWp.y*.48+(vWp.x*.11-vWp.z*.09)+_warp;
     float _band=smoothstep(.15,.85,sin(_str*1.9+ns(vWp.xz*.28)*1.6)*.5+.5);
     float _band2=sin(_str*4.6+_n2*3.1)*.5+.5;
     float _crk=smoothstep(.76,.95,ns(vec2(_str*.85,vWp.x*.34-vWp.z*.29)));
     vec3 _rkA=vec3(.135,.135,.13),_rkB=vec3(.26,.225,.185),_rkC=vec3(.075,.075,.08);
     vec3 _rockCol=mix(_rkA,_rkB,_band*.62+_band2*.24);
     _rockCol=mix(_rockCol,_rkC,_crk*.68);
     _rockCol*=mix(.78,1.22,_n3);
     float _ledgeMoss=smoothstep(.46,.80,vWn.y)*smoothstep(.36,.68,_n1);
     _rockCol=mix(_rockCol,vec3(.085,.175,.042),_ledgeMoss*.68);
     // 泥土坡細節（細砂石＋沖刷雨溝＋零星草皮）
     float _rill=ns(vec2(vMeta.x*1.5+vWp.y*.2,vWp.y*.42));
     vec3 _soil=mix(vec3(.16,.115,.075),vec3(.29,.22,.14),_n2*.65+_rill*.35);
     _soil=mix(_soil,vec3(.085,.175,.042),smoothstep(.48,.80,_n1)*.62);
     // 草坡多層次色調（深淺蕨草、林下陰影與零星枯黃芒草，徹底消除三角形色塊）
     vec3 _grassCol=diffuseColor.rgb*mix(.68,1.24,_n1*.58+_n2*.42);
     _grassCol=mix(_grassCol,vec3(.06,.14,.035),smoothstep(.65,.92,ns(vWp.xz*.42+3.))*.42);
     _grassCol=mix(_grassCol,_grassCol*vec3(1.16,1.02,.74),smoothstep(.66,.92,_n2)*.34);
     vec3 _out=mix(_grassCol,_soil,_wDirt*.82);
     _out=mix(_out,_rockCol,_wRock*.90);
     // 樹林底下：整體壓暗，混入落葉腐土與蕨類斑塊
     float _fo=clamp(-vCrop,0.,1.)*(1.-_wField);
     if(_fo>.01){
      float _lt=ns(vWp.xz*.31+11.)*.6+ns(vWp.xz*1.3)*.4;
      vec3 _duff=mix(vec3(.034,.062,.022),vec3(.092,.082,.042),smoothstep(.35,.7,_n2*.6+_n3*.4));
      _out*=1.-_fo*${TUNE.forestDark.toFixed(2)};
      _out=mix(_out,_duff,_fo*smoothstep(.34,.62,_lt)*${TUNE.forestLitter.toFixed(2)}*(1.-_wRock*.45));
     }
     if(_wField>.001){
      float _fs=vMeta.x,_fd=abs(vMeta.y),_fSide=vMeta.y>=0.?1.:-1.;
      float _cell=${TUNE.fieldBundCell.toFixed(1)},_jit=${TUNE.fieldBundJitter.toFixed(1)},_bw=${(TUNE.fieldBundWidth*.5).toFixed(3)};
      float _c0=floor(_fs/_cell);
      float _bP=(_c0-1.)*_cell+20.+hs(vec2(_c0-1.,_fSide*19.+7.3))*_jit;
      float _b0=_c0*_cell+20.+hs(vec2(_c0,_fSide*19.+7.3))*_jit;
      float _bN=(_c0+1.)*_cell+20.+hs(vec2(_c0+1.,_fSide*19.+7.3))*_jit;
      float _plotId=_fs<_b0?_c0:_c0+1.;
      float _bdWob=(ns(vec2(_fd*.25,_fs*.12))-.5)*.22;
      float _bd=min(abs(_fs-_bP+_bdWob),min(abs(_fs-_b0+_bdWob),abs(_fs-_bN+_bdWob)));
      float _bund=1.-smoothstep(_bw*.68,_bw*1.28,_bd);
      float _bundEdge=smoothstep(_bw*2.3,_bw*1.15,_bd)*(1.-_bund);
      float _pTone=hs(vec2(_plotId,_fSide*31.+11.7));
      float _pWarm=hs(vec2(_plotId+13.,_fSide*47.+3.1));
      float _clod=ns(vWp.xz*2.3)*.55+ns(vWp.xz*6.2+4.)*.45;
      float _patch=ns(vec2(_fs*.045+_plotId*3.,_fd*.08));
      float _camD=length(vWp-cameraPosition);
      float _furVis=(1.-smoothstep(46.,150.,_camD))*(1.-_bund);
      float _isPine=step(2.5,vCrop);
      float _isTerr=step(1.5,vCrop)*(1.-_isPine);
      float _isRice=step(.5,vCrop)*(1.-_isPine);
      // 梯田坡壁（草坡或石砌）
      float _riser=_isTerr*smoothstep(.945,.86,vWn.y);
      vec3 _fSoil;
      if(_isRice>.5){
       float _st0=step(_pTone,.3599);
       float _st1=step(.3599,_pTone)*step(_pTone,.6999);
       float _st2=1.-_st0-_st1;
       // 翠綠／抽穗黃綠／成熟金黃 三期色彩（與 3D 稻叢顏色一致，遠處無接縫）
       vec3 _rBed=_st0*vec3(.045,.105,.040)+_st1*vec3(.110,.135,.045)+_st2*vec3(.195,.148,.058);
       vec3 _rTop=_st0*vec3(.078,.245,.042)+_st1*vec3(.240,.305,.064)+_st2*vec3(.440,.312,.058);
       float _rowPhase=(_fd-${TUNE.cropRowMinClear.toFixed(2)})*6.283185/${TUNE.riceRowGapNear.toFixed(2)};
       float _rRow=smoothstep(-.60,.70,sin(_rowPhase));
       float _farCov=smoothstep(18.,38.,_fd);
       float _farSoft=smoothstep(32.,72.,_fd);
       float _windWave=sin(_fs*.085+_fd*.15-uT*1.45+ns(vec2(_fs*.03,_fd*.03))*2.5)*.5+.5;
       float _cov=clamp(mix(_rRow*.72+.10,mix(.74,.94,_rRow),_farCov),0.,1.);
       _cov=mix(_cov,.88,_farSoft*.72);
       _fSoil=mix(_rBed,_rTop,_cov)*mix(.86,1.15,_clod*.32+_patch*.34+_windWave*.34);
       // 遠景保持極細微沿路行紋，不形成生硬條紋
       _fSoil*=mix(1.,mix(.92,1.06,_rRow),_furVis*(1.-_farSoft*.65)*.5);
       // 翠綠水稻田：薄薄水面反光（主要位於行間與近中景，避免變成死白鏡子）
       _rw=_wField*_st0*(1.-_bund)*(1.-_riser)*mix(.80,.26,_rRow)*(1.-smoothstep(24.,58.,_fd)*.65);
       if(_riser>.001){
        float _stoneBank=step(.48,hs(vec2(_plotId,73.1)));
        vec3 _gBank=mix(vec3(.058,.138,.036),vec3(.132,.218,.055),_n2*.65+_clod*.35);
        _gBank*=mix(.72,1.12,smoothstep(.0,.5,fract((_fd-6.3)/${TUNE.riceTerraceW.toFixed(2)})));
        // 乾砌溪石護坡（加入石塊寬度與高低不規則擾動、苔蘚縫隙）
        float _sy=vWp.y*2.8+(ns(vec2(_fs*.9,vWp.y*1.2))-.5)*.28;
        float _stRow=floor(_sy);
        float _sx=_fs*(1.15+hs(vec2(_stRow,19.))*.45)+mod(_stRow,2.)*.48+ns(vec2(_fs*.55,_stRow*1.7))*.35;
        vec2 _gv=fract(vec2(_sx,_sy));
        float _mort=smoothstep(.08,.19,_gv.x)*smoothstep(.08,.19,1.-_gv.x)*smoothstep(.10,.24,_gv.y)*smoothstep(.10,.24,1.-_gv.y);
        float _stH=hs(vec2(floor(_sx),_stRow+_plotId*7.));
        vec3 _stCol=mix(vec3(.155,.140,.118),vec3(.285,.245,.188),_stH)*mix(.82,1.16,_clod);
        vec3 _jCol=mix(vec3(.055,.058,.038),vec3(.078,.148,.042),smoothstep(.40,.78,_n1));
        vec3 _sBank=mix(_jCol,_stCol,_mort);
        _sBank=mix(_sBank,vec3(.068,.138,.038),smoothstep(.55,.88,ns(vec2(_fs*.35,vWp.y*1.8)))*.42);
        _fSoil=mix(_fSoil,mix(_gBank,_sBank,_stoneBank),_riser);
       }
      }else if(_isPine>.5){
       // 鳳梨田：行間露出暖調紅褐色土，遠處平順延續且絕不爬上陡峭山壁
       float _flatOk=smoothstep(.76,.92,vWn.y);
       vec3 _pSoil=mix(vec3(.235,.092,.042),vec3(.365,.148,.066),_clod*.55+_patch*.45);
       float _pRow=smoothstep(.16,.84,sin((_fd-7.05)*6.283185/${TUNE.pineappleRowGapNear.toFixed(2)}));
       float _farCov=smoothstep(22.,42.,_fd);
       float _farSoft=smoothstep(38.,62.,_fd);
       float _pLeafMask=clamp(mix(_pRow*.32,_pRow*.70+.14,_farCov),0.,1.);
       _pLeafMask=mix(_pLeafMask,.52,_farSoft*.55)*_flatOk;
       vec3 _pLeaf=mix(vec3(.078,.172,.075),vec3(.142,.232,.100),_n2*.55+_patch*.45);
       _fSoil=mix(_pSoil,_pLeaf,_pLeafMask);
       _fSoil*=mix(.84,1.14,_clod*.42+_patch*.30+mix(.90,1.08,_pRow)*(1.-_farSoft*.7)*.28);
       _wField*=_flatOk;
      }else{
       vec3 _sLoam=mix(vec3(.135,.095,.062),vec3(.245,.165,.100),_pTone);
       vec3 _sRed=mix(vec3(.225,.130,.078),vec3(.285,.215,.142),_pWarm);
       _fSoil=mix(_sLoam,_sRed,.48);
       _fSoil*=mix(.82,1.18,_clod*.55+_n2*.25+_patch*.20);
       float _fPer=${TUNE.fieldFurrowPeriod.toFixed(2)}*mix(.88,1.14,_pTone);
       float _fur=sin(_fd*6.283185/_fPer+_plotId*2.3+ns(vec2(_fs*.04,_fd*.09))*.55);
       float _ridge=smoothstep(-.88,.88,_fur);
       float _furDepth=mix(.68,1.0,_clod);
       _fSoil*=mix(1.,mix(.70,1.20,_ridge),_furVis*_furDepth);
      }
      // 橫向田埂（夯實土路＋雜草邊＋微暗水溝陰影）
      float _bGrass=smoothstep(.32,.72,ns(vec2(_fd*.72,_fs*1.25+3.)));
      vec3 _bundCol=mix(vec3(.23,.19,.12),vec3(.09,.185,.046),_bGrass*.78)*mix(.86,1.18,smoothstep(_bw,0.,_bd));
      _fSoil*=1.-_bundEdge*.32;
      _fSoil=mix(_fSoil,_bundCol,_bund);
      // 農田邊緣與草坡柔和銜接（微帶田邊草埂）
      float _edgeGrass=sin(_wField*3.14159)*smoothstep(.35,.75,_n1)*.52;
      vec3 _borderG=mix(vec3(.085,.17,.044),vec3(.14,.21,.065),_n2);
      _out=mix(_out,_fSoil,_wField);
      _out=mix(_out,_borderG,_edgeGrass);
     }
     diffuseColor.rgb=_out;
    }`)
   .replace('#include <opaque_fragment>',`vec3 dd=vWp-cameraPosition;float ll=length(dd);dd/=ll;
    float leaf=smoothstep(0.,.06,diffuseColor.g-max(diffuseColor.r*.92,diffuseColor.b));
    outgoingLight+=diffuseColor.rgb*uSunC*leaf*pow(max(dot(dd,uSun),0.),2.)*.6;
    if(_rw>.01){
     vec3 _rn=normalize(vec3((ns(vWp.xz*2.1+vec2(uT*.55,-uT*.3))-.5)*.055,1.,(ns(vWp.xz*2.3-vec2(uT*.42,uT*.28))-.5)*.055));
     vec3 _rf=reflect(dd,_rn);
     vec3 _skyR=mix(uHor,uTop,pow(clamp(_rf.y,0.,1.),.55))+uSunC*pow(max(dot(_rf,uSun),0.),22.)*.42;
     float _fres=.18+.52*pow(1.-max(-dd.y,0.),3.);
     float _wDist=1.-smoothstep(95.,260.,ll);
     outgoingLight=mix(outgoingLight,_skyR,clamp(_rw*_fres*_wDist*.74,0.,.62));
    }
    ${SHORE_GLSL}
    outgoingLight=haze(outgoingLight,dd,ll);
    #include <opaque_fragment>`)};
 m.customProgramCacheKey=()=>'terrain_pbr_v3';
 return m;
}
// 消波塊、礁石與岸邊動態浪花與飛沫材質
function makeSurfMat(){
 const u={uT:U.t,uSea:U.sea,uSeaZ:U.seaZ,uSeaSlope:U.seaSlope,uSun:U.sun,uSunC:U.sunC,uFogA:U.fogA,uFogB:U.fogB,uDen:U.den,uAmt:{value:TUNE.surfFoamAmt}};
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  uniforms:u,
  vertexShader:`attribute float aPhase;attribute float aKind;varying vec2 vUv;varying float vPh;varying float vKind;varying vec3 vWp;uniform float uT,uSea,uSeaZ,uSeaSlope;
   void main(){
    vUv=uv;vPh=aPhase;vKind=aKind;
    vec4 wp=modelMatrix*vec4(position,1.);
    float surge=.5+.5*sin(uT*1.65+aPhase);
    float locSea=uSea+uSeaSlope*clamp(uSeaZ-wp.z,-120.,680.);
    // 所有浪花裙邊與飛沫皆動態鎖定目前海平面 locSea，不沉底也不懸空
    if(aKind<.5){
     wp.y=locSea+.18+surge*.18;
    }else{
     float lift=pow(surge,1.4)*uv.y;
     wp.y=locSea+.12+position.y*mix(.35,1.35,lift);
    }
    vWp=wp.xyz;
    gl_Position=projectionMatrix*viewMatrix*wp;
   }`,
  fragmentShader:FOG+NOI+`varying vec2 vUv;varying float vPh;varying float vKind;uniform float uAmt;
   void main(){
    vec3 dd=vWp-cameraPosition;float ll=length(dd);dd/=max(ll,.0001);
    float surge=.5+.5*sin(uT*1.65+vPh);
    float n1=ns(vWp.xz*.55+vec2(uT*.42,-uT*.28)+vPh);
    float n2=ns(vWp.xz*1.65-vec2(uT*.65,uT*.35));
    float lace=n1*.58+n2*.42;
    float alpha=0.;
    if(vKind<.5){
     // 貼近岸線與礁石的蕾絲破浪環：內緣明顯、向外迅速消散露出藍綠水面
     float u=clamp(vUv.y,0.,1.);
     float edge=smoothstep(0.,.18,u)*pow(1.-u,1.65);
     float ring=smoothstep(.46,.84,lace+.24*sin(u*11.-uT*2.6+vPh));
     alpha=edge*ring*mix(.26,.82,surge)*uAmt*${TUNE.surfRingAmt.toFixed(2)};
    }else{
     // 消波塊與礁石飛濺浪花：浪湧拍上時拉高炸開成白沫霧氣
     float body=(1.-vUv.y)*sin(clamp(vUv.x,0.,1.)*3.14159);
     float spray=smoothstep(.34,.78,lace+body*.48);
     alpha=body*spray*pow(surge,1.3)*uAmt*${TUNE.surfSprayAmt.toFixed(2)};
    }
    if(alpha<.03)discard;
    vec3 c=mix(vec3(.80,.89,.95),uSunC*.55+vec3(.62),.38);
    c=haze(c,dd,ll);
    gl_FragColor=vec4(c,clamp(alpha,0.,.88));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}
function litStd(o){const m=new T.MeshStandardMaterial(o);m.onBeforeCompile=s=>{Object.assign(s.uniforms,fu);
  s.vertexShader='varying vec3 vWp;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=FOG+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',`vec3 dd=vWp-cameraPosition;float ll=length(dd);dd/=max(ll,.0001);
   outgoingLight=haze(outgoingLight,dd,ll);
   #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'lstd1';return m}
const V3=T.Vector3;
let ren,scene,cam,sunL,hemi,skyM,seaM,ridges,isle,boats=[],glow;
const M={};

/* ---------- 幾何產生器 ---------- */
const ICO=[0,1].map(d=>{const g=new T.IcosahedronGeometry(1,d);return g.attributes.position.array});
class Geo{constructor(){this.p=[];this.n=[];this.c=[]}
 tri(a,b,c,k){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=sqrt(x*x+y*y+z*z)||1;x/=l;y/=l;z/=l;this.p.push(...a,...b,...c);this.n.push(x,y,z,x,y,z,x,y,z);this.c.push(...k,...k,...k)}
 quadV(a,b,c,d,ka,kb,kc,kd){this.quad(a,b,c,d,ka);this.c.length-=18;this.c.push(...ka,...kb,...kc,...ka,...kc,...kd)} // 四角各自給色
 quad(a,b,c,d,k,k2){this.tri(a,b,c,k);this.tri(a,c,d,k2||k)}
 box(f,x,y,z,w,h,d,k,tw=1,td=1){w/=2;d/=2;const y1=y+h,W=w*tw,D=d*td,a=f(x-w,y,z+d),b=f(x+w,y,z+d),c=f(x+w,y,z-d),e=f(x-w,y,z-d),A=f(x-W,y1,z+D),B=f(x+W,y1,z+D),C=f(x+W,y1,z-D),E=f(x-W,y1,z-D);
  this.quad(a,b,B,A,k);this.quad(b,c,C,B,k);this.quad(c,e,E,C,k);this.quad(e,a,A,E,k);this.quad(A,B,C,E,k);if(y>.05)this.quad(e,c,b,a,k)}
 // 帶 45 度倒角的車體方塊（頂面與四周邊緣皆有倒角）
 chamferBox(f,x,y,z,w,h,d,k,bv=.06,tw=1,td=1){
  const b=min(bv,w*.24,h*.28,d*.24);
  const hw=w/2,hd=d/2,Hw=hw*tw,Hd=hd*td;
  const r0=(Y,rx,rz)=>{
   const ix=max(0,rx-b),iz=max(0,rz-b);
   return[f(x-ix,Y,z+rz),f(x+ix,Y,z+rz),f(x+rx,Y,z+iz),f(x+rx,Y,z-iz),f(x+ix,Y,z-rz),f(x-ix,Y,z-rz),f(x-rx,Y,z-iz),f(x-rx,Y,z+iz)];
  };
  const ring=[
   r0(y,hw-b*.6,hd-b*.6),
   r0(y+b*.7,hw,hd),
   r0(y+h-b,lerp(hw,Hw,1-b/max(h,.001)),lerp(hd,Hd,1-b/max(h,.001))),
   r0(y+h,Hw-b*.85,Hd-b*.85)
  ];
  for(let ri=0;ri<3;ri++){
   const A=ring[ri],B=ring[ri+1],m=ri===2?mul(k,1.04):(ri===0?mul(k,.92):k);
   for(let i=0;i<8;i++){const j=(i+1)%8;this.quad(A[i],A[j],B[j],B[i],m)}
  }
  const top=ring[3],tc=f(x,y+h,z),kt=mul(k,1.06);
  for(let i=0;i<8;i++)this.tri(top[i],top[(i+1)%8],tc,kt);
  if(y>.05){const bot=ring[0],bc=f(x,y,z),kb=mul(k,.82);for(let i=0;i<8;i++)this.tri(bot[(i+1)%8],bot[i],bc,kb)}
 }
 cyl(f,x,y,z,r0,r1,h,n,k,ox=0,oz=0){for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI;this.quad(f(x+cos(a)*r0,y,z+sin(a)*r0),f(x+cos(b)*r0,y,z+sin(b)*r0),f(x+ox+cos(b)*r1,y+h,z+oz+sin(b)*r1),f(x+ox+cos(a)*r1,y+h,z+oz+sin(a)*r1),k)}}
 wheel(f,x,y,z,r,w,k){const n=9;for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,p=(q,X)=>f(X,y+sin(q)*r,z+cos(q)*r);this.quad(p(a,x-w/2),p(b,x-w/2),p(b,x+w/2),p(a,x+w/2),k);this.tri(p(a,x-w/2),p(b,x-w/2),f(x-w/2,y,z),mul(k,1.6));this.tri(p(a,x+w/2),p(b,x+w/2),f(x+w/2,y,z),mul(k,1.6))}}
 blob(f,x,y,z,a,b,c,k,d=0,j=.28){const v=ICO[d],o=f(x,y,z);for(let i=0;i<v.length;i+=3){const X=v[i],Y=v[i+1],Z=v[i+2],r=1-j+2*j*h2(X*97+o[0]*3,Y*89+Z*53+o[2]*3);const q=f(x+X*a*r,y+Y*b*r,z+Z*c*r);this.p.push(...q);const n=[X/a,Y/b+.15,Z/c],l=Math.hypot(...n);const e=f(n[0]/l,n[1]/l,n[2]/l),g=f(0,0,0);this.n.push(e[0]-g[0],e[1]-g[1],e[2]-g[2]);const s=.72+.38*(Y*.5+.5);this.c.push(k[0]*s,k[1]*s,k[2]*s)}}
 make(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));return g}}
const idf=(x,y,z)=>[x,y,z];
const K={rail:col('#cfd3d4'),post:col('#8f9598'),conc:col('#aaa79c'),conc2:col('#8d8b82'),g1:col('#4c7a34'),g2:col('#2f5c30'),g3:col('#6f9440'),g4:col('#1f4a30'),rock:col('#77695c'),rock2:col('#5a5049'),dirt:col('#8a7a5a'),trunk:col('#9a8c74'),wood:col('#6b5038'),white:col('#f1efe8'),red:col('#c9281f'),yel:col('#f2b81c'),blk:col('#1c1d20'),org:col('#ee7420'),blue:col('#2563b8'),plume:col('#e6cdb4'),sign:col('#0b6b46'),glass:col('#2b3e4e'),tile:col('#c4472a')};

/* ---------- 階段 3 第 1 批：程式產生葉片貼圖、5 種東海岸植物、InstancedMesh ---------- */
function bleedAlpha(img,S,passes=5){
 const d=img.data,N=S*S,dist=new Int8Array(N).fill(-1),q=new Int32Array(N);
 let qh=0,qt=0;
 for(let i=0;i<N;i++){if(d[i*4+3]>16){dist[i]=0;q[qt++]=i}}
 // BFS 由不透明葉緣向外擴散 RGB，避免 mipmap 黑邊且時間為 O(N)
 while(qh<qt){
  const i=q[qh++],nd=dist[i]+1;
  if(nd>passes)continue;
  const x=i%S,y=(i/S)|0,o=i*4,r0=d[o],g0=d[o+1],b0=d[o+2];
  const tryN=ni=>{if(dist[ni]===-1){dist[ni]=nd;const p=ni*4;d[p]=r0;d[p+1]=g0;d[p+2]=b0;q[qt++]=ni}};
  if(x>0)tryN(i-1);if(x<S-1)tryN(i+1);if(y>0)tryN(i-S);if(y<S-1)tryN(i+S);
 }
}
function makeCanvasTex(c,srgb=true){
 const t=new T.CanvasTexture(c);
 t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
 t.anisotropy=min(4,ren.capabilities.getMaxAnisotropy());
 t.generateMipmaps=true;
 t.minFilter=T.LinearMipmapLinearFilter;
 t.magFilter=T.LinearFilter;
 t.needsUpdate=true;
 return t;
}
function createFoliageTextures(){
 const S=512;
 // 貼圖 A：左半羽狀椰子／檳榔複葉、右上林投劍葉簇、右下芒草與羽狀芒花
 const cA=document.createElement('canvas');cA.width=cA.height=S;
 const g=cA.getContext('2d'),r=rng(3101);
 g.clearRect(0,0,S,S);
 // 1. 左半 (x: 0..256, y: 0..512)：羽狀複葉（葉柄在底 y=504，葉尖在頂 y=10）
 {
  const cx=128;
  // 主葉軸
  const rg=g.createLinearGradient(0,504,0,12);
  rg.addColorStop(0,'#7b8444');rg.addColorStop(.5,'#89a043');rg.addColorStop(1,'#6f9937');
  g.strokeStyle=rg;g.lineCap='round';
  for(let i=0;i<30;i++){
   const t=i/29,y=lerp(494,20,t),y2=lerp(494,20,min(1,(i+1)/29));
   g.lineWidth=lerp(10.5,2.6,t);
   g.beginPath();g.moveTo(cx,y);g.lineTo(cx,y2);g.stroke();
  }
  // 26 對略厚羽狀小葉，遠景 alphaTest mipmap 仍保持茂密透光
  const pairs=26;
  for(let i=0;i<pairs;i++){
   const t=i/(pairs-1),y=lerp(472,30,t);
   const env=Math.sin(Math.pow(t,.72)*PI);
   const len=lerp(28,112,env)*(.9+r()*.18);
   const wid=lerp(7.2,12.2,env)*(.88+r()*.26);
   for(const sg of[-1,1]){
    const ang=lerp(-.22,-.82,t)+(r()-.5)*.14;
    const ex=clamp(cx+sg*cos(ang)*len,8,248),ey=clamp(y+sin(ang)*len-t*14,8,504);
    const mx=cx+sg*cos(ang)*len*.52,my=y+sin(ang)*len*.42-8;
    const shade=lerp(.68,1.12,r()*.45+t*.55);
    const rv=Math.round(clamp(74*shade,35,148)),gv=Math.round(clamp(124*shade,68,186)),bv=Math.round(clamp(46*shade,24,84));
    g.fillStyle=`rgb(${rv},${gv},${bv})`;
    g.beginPath();g.moveTo(cx,y+1);
    g.quadraticCurveTo(mx,my-wid*.72,ex,ey);
    g.quadraticCurveTo(mx,my+wid*.52,cx,y+wid*.5);
    g.closePath();g.fill();
    // 小葉中脈高光
    g.strokeStyle=`rgba(${min(255,rv+44)},${min(255,gv+48)},${min(255,bv+22)},.48)`;
    g.lineWidth=1.2;g.beginPath();g.moveTo(cx,y+2);g.quadraticCurveTo(mx,my-1,ex,ey);g.stroke();
   }
  }
 }
 // 2. 右上象限 (x: 256..512, y: 0..256 → UV u: 0.5..1, v: 0.5..1)：林投帶狀刺葉叢（嚴格限制於象限內）
 {
  const bx=384,by=242,blades=13;
  for(let i=0;i<blades;i++){
   const t=i/(blades-1)-.5;
   const ang=-PI/2+t*1.58+(r()-.5)*.1;
   const len=lerp(116,188,1-abs(t)*.7)*(.88+r()*.16);
   const mx=clamp(bx+cos(ang)*len*.55,268,500),my=clamp(by+sin(ang)*len*.55-8,16,240);
   const ex=clamp(bx+cos(ang+.06*Math.sign(t||1))*len,266,502),ey=clamp(by+sin(ang)*len+(abs(t)>.28?14:0),10,238);
   const nx=-sin(ang),ny=cos(ang),w=lerp(9.5,14.5,r());
   const sh=lerp(.62,1.16,r()*.55+(1-abs(t))*.45);
   const rv=Math.round(clamp(58*sh,28,128)),gv=Math.round(clamp(124*sh,66,184)),bv=Math.round(clamp(54*sh,28,92));
   g.fillStyle=`rgb(${rv},${gv},${bv})`;
   g.beginPath();g.moveTo(bx-nx*5,by-ny*5);
   g.quadraticCurveTo(mx-nx*w,my-ny*w,ex,ey);
   g.quadraticCurveTo(mx+nx*w,my+ny*w,bx+nx*5,by+ny*5);
   g.closePath();g.fill();
   // 淺色龍骨線
   g.strokeStyle=`rgba(${min(255,rv+52)},${min(255,gv+56)},${min(255,bv+34)},.58)`;
   g.lineWidth=1.5;g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(mx,my,ex,ey);g.stroke();
  }
 }
 // 3. 右下象限 (x: 256..512, y: 256..512 → UV u: 0.5..1, v: 0..0.5)：芒草葉與羽狀花穗
 {
  const bx=384,by=506;
  // 細長拱起芒草葉
  for(let i=0;i<24;i++){
   const ox=(r()-.5)*74,len=115+r()*112,lean=(ox*.85+(r()-.5)*86);
   const x0=clamp(bx+ox,272,496),y0=by,mx=clamp(x0+lean*.45,268,500),my=y0-len*.62,ex=clamp(x0+lean,266,502),ey=y0-len+abs(lean)*.22;
   const w=3.6+r()*3.4,sh=lerp(.68,1.18,r());
   const rv=Math.round(clamp(104*sh,52,170)),gv=Math.round(clamp(134*sh,72,188)),bv=Math.round(clamp(58*sh,30,96));
   g.fillStyle=`rgb(${rv},${gv},${bv})`;
   g.beginPath();g.moveTo(x0-w,y0);g.quadraticCurveTo(mx-w*.6,my,ex,ey);g.quadraticCurveTo(mx+w*.6,my,x0+w,y0);g.closePath();g.fill();
  }
  // 6 支蓬鬆乳金色芒花穗
  for(let i=0;i<6;i++){
   const sx=bx-54+i*22+(r()-.5)*12,topY=272+r()*42,lean=(i-2.5)*15+(r()-.5)*12;
   const tx=clamp(sx+lean,282,486);
   g.strokeStyle='#9ea056';g.lineWidth=2.8;
   g.beginPath();g.moveTo(bx+(i-2.5)*10,by);g.quadraticCurveTo((bx+tx)*.5,400,tx,topY+44);g.stroke();
   // 羽狀花絲（加密讓遠景 alphaTest 仍蓬鬆）
   for(let j=0;j<34;j++){
    const f=j/33,py=lerp(topY+60,topY,f),env=sin(f*PI);
    const pw=(10+26*env)*(.78+r()*.4),ang=-PI/2+(r()-.5)*1.25;
    const tone=lerp(.84,1.08,f*.6+r()*.4);
    g.strokeStyle=`rgba(${Math.round(min(255,236*tone))},${Math.round(min(255,216*tone))},${Math.round(min(255,178*tone))},.95)`;
    g.lineWidth=2.2+r()*2.0;
    g.beginPath();g.moveTo(tx+lean*.08*(1-f),py);
    g.quadraticCurveTo(tx+cos(ang)*pw*.55,py-6,tx+cos(ang)*pw,py-16+sin(ang)*6);
    g.stroke();
   }
  }
 }
 const idA=g.getImageData(0,0,S,S);bleedAlpha(idA,S,5);g.putImageData(idA,0,0);

 // 貼圖 B：512x512 血桐與東海岸闊葉樹冠葉簇（心形／盾形大葉＋明顯透光空隙）
 const cB=document.createElement('canvas');cB.width=cB.height=S;
 const gb=cB.getContext('2d'),rb=rng(4177);
 gb.clearRect(0,0,S,S);
 // 內層細枝
 gb.strokeStyle='#5a4b38';gb.lineCap='round';
 for(let i=0;i<9;i++){
  const a=-PI/2+(i/8-.5)*2.1,L=110+rb()*110;
  gb.lineWidth=5+rb()*4;
  gb.beginPath();gb.moveTo(256,420);gb.quadraticCurveTo(256+cos(a)*L*.45,420+sin(a)*L*.45,256+cos(a)*L,350+sin(a)*L*.9);gb.stroke();
 }
 // 依由暗到亮分層繪製 76 片血桐心盾形葉片
 const leafCount=76;
 for(let i=0;i<leafCount;i++){
  const layer=i/leafCount; // 0=內層暗葉, 1=外緣亮葉
  const rad=Math.pow(rb(),.62)*202;
  const ang=rb()*PI*2;
  const lx=256+cos(ang)*rad*.96,ly=258+sin(ang)*rad*.92;
  if(lx<36||lx>476||ly<36||ly>476)continue;
  const sz=lerp(36,64,rb()*.7+(1-layer)*.3);
  const rot=ang+PI/2+(rb()-.5)*1.2;
  const sunlit=clamp(layer*.65+(1-ly/512)*.42+(rb()-.5)*.22,0,1);
  const rv=Math.round(lerp(30,126,sunlit)),gv=Math.round(lerp(68,176,sunlit)),bv=Math.round(lerp(36,66,sunlit));
  gb.save();gb.translate(lx,ly);gb.rotate(rot);
  gb.fillStyle=`rgb(${rv},${gv},${bv})`;
  // 心形／盾形葉輪廓（血桐特徵）
  gb.beginPath();gb.moveTo(0,-sz*.95);
  gb.bezierCurveTo(sz*.55,-sz*.38,sz*.92,.05,sz*.62,sz*.58);
  gb.quadraticCurveTo(sz*.24,sz*.92,0,sz*.64);
  gb.quadraticCurveTo(-sz*.24,sz*.92,-sz*.62,sz*.58);
  gb.bezierCurveTo(-sz*.92,.05,-sz*.55,-sz*.38,0,-sz*.95);
  gb.closePath();gb.fill();
  // 血桐標誌性的淺色放射狀葉脈
  gb.strokeStyle=`rgba(${min(255,rv+56)},${min(255,gv+58)},${min(255,bv+34)},.48)`;
  gb.lineWidth=1.5;
  gb.beginPath();gb.moveTo(0,sz*.34);gb.lineTo(0,-sz*.78);
  for(const sg of[-1,1]){
   gb.moveTo(0,sz*.3);gb.lineTo(sg*sz*.48,-sz*.14);
   gb.moveTo(0,sz*.34);gb.lineTo(sg*sz*.52,sz*.24);
  }
  gb.stroke();
  gb.restore();
 }
 gb.fillStyle='#1e3d1e';gb.fillRect(0,0,9,9); // 左上角一小塊純深色，給樹冠內芯取色
 const idB=gb.getImageData(0,0,S,S);bleedAlpha(idB,S,5);gb.putImageData(idB,0,0);

 // 貼圖 B2：灌木專用的小葉叢（數百片小橢圓葉、深淺雜色、少量枯黃，輪廓不規則）
 const cS=document.createElement('canvas');cS.width=cS.height=S;
 const gs=cS.getContext('2d'),rs=rng(7331);
 const leaf=(x,y,l,w,a,c)=>{gs.save();gs.translate(x,y);gs.rotate(a);gs.fillStyle=c;gs.beginPath();gs.moveTo(0,-l);gs.quadraticCurveTo(w,-l*.1,0,l);gs.quadraticCurveTo(-w,-l*.1,0,-l);gs.fill();gs.restore()};
 gs.lineCap='round';
 const tips=[];
 for(let i=0;i<30;i++){ // 細枝由底部往外放射，葉子長在枝條上，邊緣自然參差
  const a=-PI/2+(i/29-.5)*3.5+(rs()-.5)*.2,L=(.62+rs()*.38)*(232-abs(a+PI/2)*26),x1=256+cos(a)*L*.96,y1=clamp(330+sin(a)*L*1.2,24,486);
  gs.strokeStyle='#4a3f2c';gs.lineWidth=2.5+rs()*2;gs.beginPath();gs.moveTo(256,420);gs.quadraticCurveTo(256+cos(a)*L*.4,360+sin(a)*L*.4,x1,y1);gs.stroke();
  tips.push([x1,y1]);
 }
 for(let i=0;i<620;i++){
  const t=i/620,[tx,ty]=tips[floor(rs()*tips.length)],q=Math.pow(rs(),.7),x=lerp(256,tx,q)+(rs()-.5)*64,y=lerp(390,ty,q)+(rs()-.5)*64;
  if(x<20||x>492||y<20||y>494)continue;
  const sun=clamp(t*.7+(1-y/512)*.38+(rs()-.5)*.34,0,1),dry=rs();
  const c=dry<.035?[132,108,52]:dry<.10?[lerp(84,150,sun),lerp(108,168,sun),44]:[lerp(36,122,sun),lerp(76,178,sun),lerp(34,62,sun)];
  leaf(x,y,lerp(13,21,rs()),lerp(7,12,rs()),rs()*PI*2,`rgb(${c.map(v=>v|0).join(',')})`);
 }
 gs.fillStyle='#32562a';gs.fillRect(0,0,9,9);
 const idS=gs.getImageData(0,0,S,S);bleedAlpha(idS,S,5);gs.putImageData(idS,0,0);

 // 貼圖 B3：擋土牆垂掛的藤蔓（上緣濃密，往下變成長短不一的藤條）
 const V=256,cV=document.createElement('canvas');cV.width=cV.height=V;
 const gv=cV.getContext('2d'),rv_=rng(8117);
 const vl=(x,y,z,a,c)=>{gv.save();gv.translate(x,y);gv.rotate(a);gv.fillStyle=c;gv.beginPath();gv.moveTo(0,-z);gv.quadraticCurveTo(z*.95,-z*.2,0,z);gv.quadraticCurveTo(-z*.95,-z*.2,0,-z);gv.fill();gv.restore()};
 for(let i=0;i<22;i++){
  const x0=16+i/21*224+(rv_()-.5)*10,L=lerp(95,246,Math.pow(rv_(),.8))*(1-Math.pow(abs(i/21-.5)*2,3)*.4),dr=(rv_()-.5)*26;
  gv.strokeStyle='#3c4026';gv.lineWidth=2.2;gv.beginPath();gv.moveTo(x0,0);gv.quadraticCurveTo(x0-dr*.4,L*.5,x0+dr,L);gv.stroke();
  for(let y=2;y<L;y+=6.2){
   const f=y/L,sun=clamp(.25+rv_()*.6-f*.12,0,1),dry=rv_()<.05;
   vl(clamp(x0+dr*f*f+(rv_()-.5)*17,7,249),y+5,lerp(9.5,5.5,f)*(.8+rv_()*.5),rv_()*PI*2,dry?'#8b7740':`rgb(${lerp(26,98,sun)|0},${lerp(60,146,sun)|0},${lerp(28,54,sun)|0})`);
  }
 }
 const idV=gv.getImageData(0,0,V,V);bleedAlpha(idV,V,4);gv.putImageData(idV,0,0);

 // 貼圖 C：128x256 樹幹與自然起伏環紋貼圖
 const cC=document.createElement('canvas');cC.width=128;cC.height=256;
 const gc=cC.getContext('2d'),rc=rng(5203);
 gc.fillStyle='#c4bcb0';gc.fillRect(0,0,128,256);
 for(let i=0;i<280;i++){
  const x=rc()*128,y=rc()*256,w=2+rc()*4,h=10+rc()*34;
  gc.fillStyle=`rgba(${rc()<.55?'74,62,50':'220,213,198'},${.08+rc()*.14})`;
  gc.fillRect(x,y,w,h);
 }
 for(let y=4;y<256;y+=9+rc()*4){
  gc.strokeStyle=`rgba(62,52,42,${.18+rc()*.2})`;gc.lineWidth=1.6+rc()*2;
  gc.beginPath();
  for(let x=0;x<=128;x+=8){const yy=y+sin(x/128*PI*2+y*.3)*1.6+(rc()-.5)*1.8;if(x===0)gc.moveTo(x,yy);else gc.lineTo(x,yy)}
  gc.stroke();
  gc.strokeStyle=`rgba(235,228,214,${.12+rc()*.15})`;gc.lineWidth=1;
  gc.beginPath();
  for(let x=0;x<=128;x+=8){const yy=y+2.5+sin(x/128*PI*2+y*.3)*1.4;if(x===0)gc.moveTo(x,yy);else gc.lineTo(x,yy)}
  gc.stroke();
 }
 const barkTex=makeCanvasTex(cC,true);barkTex.wrapS=barkTex.wrapT=T.RepeatWrapping;

 // 貼圖 D：512x512 農作物圖集（左半：淡色水稻叢供 instanceColor 切換翠綠／黃綠／金黃；右上：鳳梨尖葉；右下：鳳梨果實＋冠芽）
 const cD=document.createElement('canvas');cD.width=cD.height=S;
 const gd=cD.getContext('2d'),rd=rng(6143);
 gd.clearRect(0,0,S,S);
 // 1. 左半 (x: 0..256, y: 0..512)：水稻叢（中性淡綠白，搭配 instanceColor 呈現三期色彩）
 {
  const bx=128,by=506;
  // 細長彎曲稻葉（高低自然錯落、外葉低垂弧展、內葉高挺，絕不撞頂齊平）
  for(let i=0;i<36;i++){
   const t=i/35-.5;
   const env=max(0,1-abs(t)*1.55); // 中央挺高、兩側明顯低垂
   const x0=clamp(bx+t*46+(rd()-.5)*14,82,174);
   const h=(135+env*155+rd()*90);
   const lean=t*205+(rd()-.5)*65;
   const mx=clamp(x0+lean*.44,18,238),my=clamp(by-h*.82,75,455);
   const ex=clamp(x0+lean*1.06,12,244),ey=clamp(by-h+abs(lean)*(.44+rd()*.25),45,455);
   const w=3.5+rd()*2.6;
   const baseAO=lerp(.56,.84,rd());
   const lg=gd.createLinearGradient(x0,by,ex,ey);
   lg.addColorStop(0,`rgb(${Math.round(140*baseAO)},${Math.round(150*baseAO)},${Math.round(118*baseAO)})`);
   lg.addColorStop(.45,'rgb(218,228,196)');
   lg.addColorStop(1,'rgb(248,250,232)');
   gd.fillStyle=lg;
   gd.beginPath();gd.moveTo(x0-w,by);
   gd.quadraticCurveTo(mx-w*.55,my,ex,ey);
   gd.quadraticCurveTo(mx+w*.55,my,x0+w,by);
   gd.closePath();gd.fill();
  }
  // 8 支高低錯落的垂墜稻穗（從葉弓上方自然探出並低垂）
  for(let i=0;i<8;i++){
   const sx=bx-48+i*14+(rd()-.5)*10,lean=(i-3.5)*20+(rd()-.5)*16;
   const topY=55+rd()*105,ex=clamp(sx+lean*1.25,22,234),ey=topY+82+rd()*44;
   const mx=(sx+ex)*.5,my=topY;
   gd.strokeStyle='rgb(210,216,176)';gd.lineWidth=2.5;
   gd.beginPath();gd.moveTo(bx+(i-3.5)*6,by);gd.quadraticCurveTo(mx,topY+98,ex,ey);gd.stroke();
   for(let j=0;j<11;j++){
    const u=j/10,iu=1-u;
    const px=iu*iu*(bx+(i-3.5)*6)+2*iu*u*mx+u*u*ex;
    const py=iu*iu*by+2*iu*u*(topY+98)+u*u*ey;
    if(py>265)continue;
    gd.fillStyle=j%2?'rgb(252,250,224)':'rgb(236,232,196)';
    gd.beginPath();gd.ellipse(px+(rd()-.5)*5,py+(rd()-.5)*4,3.6+rd()*1.4,5.4+rd()*1.8,.28+(rd()-.5)*.45,0,PI*2);gd.fill();
   }
  }
 }
 // 2. 右上象限 (x: 256..512, y: 0..256 → UV u: 0.5..1, v: 0.5..1)：鳳梨放射狀尖葉叢
 {
  const bx=384,by=248,leaves=13;
  for(let i=0;i<leaves;i++){
   const t=i/(leaves-1)-.5;
   const ang=-PI/2+t*1.62+(rd()-.5)*.08;
   const len=lerp(132,208,1-abs(t)*.58)*(.92+rd()*.12);
   const mx=clamp(bx+cos(ang)*len*.56,266,502),my=clamp(by+sin(ang)*len*.56-6,14,242);
   const ex=clamp(bx+cos(ang+.07*Math.sign(t||1))*len,262,506),ey=clamp(by+sin(ang)*len+(abs(t)>.32?18:0),10,238);
   const nx=-sin(ang),ny=cos(ang),w=lerp(12.5,17.5,1-abs(t)*.35);
   const sh=lerp(.72,1.15,(1-abs(t)*.55)*.6+rd()*.4);
   const rv=Math.round(clamp(74*sh,38,142)),gv=Math.round(clamp(132*sh,72,188)),bv=Math.round(clamp(82*sh,46,124));
   const lg=gd.createLinearGradient(bx,by,ex,ey);
   lg.addColorStop(0,`rgb(${Math.round(rv*.62)},${Math.round(gv*.66)},${Math.round(bv*.64)})`);
   lg.addColorStop(.55,`rgb(${rv},${gv},${bv})`);
   lg.addColorStop(.92,`rgb(${min(255,rv+28)},${min(255,gv+24)},${min(255,bv+8)})`);
   lg.addColorStop(1,`rgb(${min(255,rv+48)},${min(255,gv+12)},${Math.round(bv*.65)})`);
   gd.fillStyle=lg;
   gd.beginPath();gd.moveTo(bx-nx*6,by-ny*6);
   gd.quadraticCurveTo(mx-nx*w,my-ny*w,ex,ey);
   gd.quadraticCurveTo(mx+nx*w,my+ny*w,bx+nx*6,by+ny*6);
   gd.closePath();gd.fill();
   // 鳳梨葉中央淺色溝槽高光
   gd.strokeStyle=`rgba(${min(255,rv+56)},${min(255,gv+58)},${min(255,bv+34)},.48)`;
   gd.lineWidth=1.8;gd.beginPath();gd.moveTo(bx,by);gd.quadraticCurveTo(mx,my,ex,ey);gd.stroke();
  }
 }
 // 3. 右下象限 (x: 256..512, y: 256..512 → UV u: 0.5..1, v: 0..0.5)：鳳梨金黃果實＋上方尖葉冠芽
 {
  const cx=384,cy=426,rx=52,ry=66;
  // 冠芽尖葉
  for(let i=0;i<9;i++){
   const t=i/8-.5,ang=-PI/2+t*1.25;
   const len=64+24*(1-abs(t)*1.4);
   const ex=cx+cos(ang)*len,ey=368+sin(ang)*len;
   const nx=-sin(ang),ny=cos(ang);
   gd.fillStyle=i%2?'#428640':'#569d4a';
   gd.beginPath();gd.moveTo(cx-nx*8,370);gd.quadraticCurveTo(cx+cos(ang)*len*.5-nx*10,368+sin(ang)*len*.5,ex,ey);gd.quadraticCurveTo(cx+cos(ang)*len*.5+nx*10,368+sin(ang)*len*.5,cx+nx*8,370);gd.closePath();gd.fill();
  }
  // 果實主體（斜交菱形果目鱗片）
  gd.save();
  gd.beginPath();gd.ellipse(cx,cy,rx,ry,0,0,PI*2);gd.clip();
  const fg=gd.createRadialGradient(cx-16,cy-18,8,cx,cy,ry*1.1);
  fg.addColorStop(0,'#ffe156');fg.addColorStop(.55,'#eb9d18');fg.addColorStop(1,'#a85d0b');
  gd.fillStyle=fg;gd.fillRect(cx-rx-4,cy-ry-4,rx*2+8,ry*2+8);
  gd.strokeStyle='rgba(128,62,6,.68)';gd.lineWidth=3.2;
  for(let k=-6;k<=6;k++){
   gd.beginPath();gd.moveTo(cx-rx*1.4,cy+k*20-rx);gd.lineTo(cx+rx*1.4,cy+k*20+rx);gd.stroke();
   gd.beginPath();gd.moveTo(cx-rx*1.4,cy+k*20+rx);gd.lineTo(cx+rx*1.4,cy+k*20-rx);gd.stroke();
  }
  gd.fillStyle='rgba(255,235,120,.38)';
  for(let r0=-3;r0<=3;r0++)for(let c0=-2;c0<=2;c0++){
   const sx=cx+c0*21+(r0%2)*10,sy=cy+r0*18;
   gd.beginPath();gd.arc(sx-2,sy-3,4.2,0,PI*2);gd.fill();
  }
  gd.restore();
 }
 const idD=gd.getImageData(0,0,S,S);bleedAlpha(idD,S,5);gd.putImageData(idD,0,0);
 return{palmAtlas:makeCanvasTex(cA,true),leafTex:makeCanvasTex(cB,true),shrubTex:makeCanvasTex(cS,true),vineTex:makeCanvasTex(cV,true),barkTex,cropTex:makeCanvasTex(cD,true)};
}

function makePlantMat(opts){
 const isLeaf=!!opts.alphaTest;
 const noFlip=!!opts.noFlipNorm;
 const m=new T.MeshLambertMaterial({
  color:opts.color||'#ffffff',
  map:opts.map||null,
  vertexColors:!!opts.vertexColors,
  alphaTest:opts.alphaTest||0,
  side:opts.side||T.DoubleSide
 });
 const normH=opts.normH||1,sway=opts.swayFrac||0,flut=opts.flutter||0,plume=opts.plumeTrans||0;
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,fu,{
   uNormH:{value:normH},
   uSwayFrac:{value:sway},
   uFlutter:{value:flut},
   uTransAmt:{value:TUNE.plantTransAmt},
   uPlumeTrans:{value:plume},
   uBot:{value:new T.Vector3(...(opts.bot||[0,0,1]))},
   uADist:{value:opts.aDist||0}
  });
  // 風吹擺動嚴格以 uSwayFrac * (uNormH * sy) + uFlutter 為水平最大上限
  sh.vertexShader='uniform float uT,uNormH,uSwayFrac,uFlutter;varying vec3 vWp;varying float vLeafH;\n'+sh.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    float _hf=clamp(transformed.y/uNormH,0.,1.);
    vLeafH=_hf;
    #ifdef USE_INSTANCING
     vec3 _io=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);
     float _sx=length(vec3(instanceMatrix[0][0],instanceMatrix[0][1],instanceMatrix[0][2]));
     float _sy=length(vec3(instanceMatrix[1][0],instanceMatrix[1][1],instanceMatrix[1][2]));
     float _sz=length(vec3(instanceMatrix[2][0],instanceMatrix[2][1],instanceMatrix[2][2]));
     float _ph=_io.x*.17+_io.z*.13;
     float _gst=sin(uT*1.35+_ph)*.65+sin(uT*2.65+_ph*1.7+transformed.x*.25)*.35;
     float _sw=uSwayFrac*(uNormH*_sy)*(_hf*_hf)*_gst;
     float _fl=uFlutter*_hf*sin(uT*4.4+_ph*2.1+transformed.x*2.8+transformed.z*2.5);
     vec3 _wd=vec3(.8*_sw+.7071*_fl,0.,.6*_sw+.7071*_fl);
     transformed.x+=dot(vec3(instanceMatrix[0][0],instanceMatrix[0][1],instanceMatrix[0][2]),_wd)/max(_sx*_sx,1e-4);
     transformed.z+=dot(vec3(instanceMatrix[2][0],instanceMatrix[2][1],instanceMatrix[2][2]),_wd)/max(_sz*_sz,1e-4);
    #endif`)
   .replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_INSTANCING\nvWp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
  sh.fragmentShader=FOG+`varying float vLeafH;uniform float uTransAmt,uPlumeTrans,uADist;uniform vec3 uBot;\n`+sh.fragmentShader;
  // 遠處 mipmap 會把葉片邊緣平均成半透明而被裁掉，依距離補回不透明度
  if(isLeaf)sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>','diffuseColor.a*=1.+uADist*smoothstep(16.,95.,length(vWp-cameraPosition));\n#include <alphatest_fragment>');
  if(noFlip){
   // DoubleSide 作物不翻轉背面法線，避免同一叢有一半葉片朝下未受光而近乎黑色
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  }
  sh.fragmentShader=sh.fragmentShader
   .replace('#include <opaque_fragment>',`vec3 dd=vWp-cameraPosition;float ll=length(dd);dd/=ll;
    ${isLeaf?`outgoingLight*=mix(1.-uBot.x,1.,smoothstep(uBot.y,uBot.z,vLeafH)); // 樹冠下半部光線衰減（逆光透光另外加，不受影響）
    float leaf=max(smoothstep(0.,.06,diffuseColor.g-max(diffuseColor.r*.92,diffuseColor.b)),uPlumeTrans*smoothstep(.3,.88,vLeafH));
    outgoingLight+=diffuseColor.rgb*uSunC*leaf*pow(max(dot(dd,uSun),0.),2.)*uTransAmt;`:''}
    outgoingLight=haze(outgoingLight,dd,ll);
    #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>'plant2_'+(isLeaf?'L':'B')+(noFlip?'_NF':'');
 return m;
}

// 幾何輔助：計算 BufferGeometry 的最大水平半徑與高度範圍，確保 plantBounds 與淨空嚴格精確
function measureGeo(geos){
 let maxR=0,minY=1e9,maxY=-1e9;
 for(const g of geos){
  if(!g)continue;
  const p=g.attributes.position.array;
  for(let i=0;i<p.length;i+=3){
   const d=Math.hypot(p[i],p[i+2]);if(d>maxR)maxR=d;
   if(p[i+1]<minY)minY=p[i+1];if(p[i+1]>maxY)maxY=p[i+1];
  }
 }
 return{maxR,minY,maxY};
}
function pushCard(P,N,UV,pts,uvs,normFn){
 // pts: 4 corners [a,b,c,d], uvs: [ua,ub,uc,ud]
 const pushV=(v,uv)=>{P.push(v[0],v[1],v[2]);UV.push(uv[0],uv[1]);const n=normFn(v);N.push(n[0],n[1],n[2])};
 pushV(pts[0],uvs[0]);pushV(pts[1],uvs[1]);pushV(pts[2],uvs[2]);
 pushV(pts[0],uvs[0]);pushV(pts[2],uvs[2]);pushV(pts[3],uvs[3]);
}
function pushBentFrond(P,N,UV,ox,oy,oz,yaw,len,wid,segs,archFn,u0,u1,v0,v1){
 const cx=cos(yaw),cz=sin(yaw);
 const pt=(t,w)=>{
  const[r,dy]=archFn(t);
  return[ox+cx*r-cz*w,oy+dy,oz+cz*r+cx*w];
 };
 const nf=v=>[cx*.15,0.92,cz*.15];
 for(let s=0;s<segs;s++){
  const t0=s/segs,t1=(s+1)/segs;
  const vv0=lerp(v0,v1,t0),vv1=lerp(v0,v1,t1);
  pushCard(P,N,UV,[pt(t0,-wid),pt(t0,wid),pt(t1,wid),pt(t1,-wid)],[[u0,vv0],[u1,vv0],[u1,vv1],[u0,vv1]],nf);
 }
}
function pushDomeCard(P,N,UV,cx,cy,cz,yaw,pitch,w,h,bend,u0,u1,v0,v1,cCtr){
 const cyw=cos(yaw),syw=sin(yaw),cp=cos(pitch),sp=sin(pitch);
 const xform=(lx,ly,lz)=>{
  const y1=ly*cp-lz*sp,z1=ly*sp+lz*cp;
  return[cx+cyw*lx-syw*z1,cy+y1,cz+syw*lx+cyw*z1];
 };
 const nf=v=>{const dx=v[0]-cCtr[0],dy=(v[1]-cCtr[1])*1.25+.35,dz=v[2]-cCtr[2];const l=Math.hypot(dx,dy,dz)||1;return[dx/l,dy/l,dz/l]};
 // 2x1 彎曲葉叢面片（4 個三角形，柔和立體球面法線避免硬邊接縫）
 const p00=xform(-w,-h,-bend),p10=xform(0,-h,bend*.35),p20=xform(w,-h,-bend);
 const p01=xform(-w,h,-bend*.6),p11=xform(0,h,bend*.7),p21=xform(w,h,-bend*.6);
 const um=(u0+u1)*.5;
 pushCard(P,N,UV,[p00,p10,p11,p01],[[u0,v0],[um,v0],[um,v1],[u0,v1]],nf);
 pushCard(P,N,UV,[p10,p20,p21,p11],[[um,v0],[u1,v0],[u1,v1],[um,v1]],nf);
}
function pushCurvedTrunk(g,segs,sides,r0,r1,h,curveFn,colA,colB){
 for(let i=0;i<segs;i++){
  const t0=i/segs,t1=(i+1)/segs;
  const[x0,z0]=curveFn(t0),[x1,z1]=curveFn(t1);
  const y0=lerp(-.35,h,t0),y1=lerp(-.35,h,t1);
  const rr0=lerp(r0,r1,t0),rr1=lerp(r0,r1,t1);
  const k=i%2?colA:colB;
  for(let j=0;j<sides;j++){
   const a=j/sides*2*PI,b=(j+1)/sides*2*PI;
   g.quad([x0+cos(a)*rr0,y0,z0+sin(a)*rr0],[x0+cos(b)*rr0,y0,z0+sin(b)*rr0],[x1+cos(b)*rr1,y1,z1+sin(b)*rr1],[x1+cos(a)*rr1,y1,z1+sin(a)*rr1],k);
  }
 }
}
function addGeoUV(g,uScale=1,vScale=1){
 const p=g.attributes.position.array,uv=new Float32Array((p.length/3)*2);
 for(let i=0;i<p.length/3;i++){uv[i*2]=Math.atan2(p[i*3+2],p[i*3])/(2*PI)*uScale+.5;uv[i*2+1]=p[i*3+1]*vScale}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 return g;
}
function makeLeafGeo(P,N,UV){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
 return g;
}

// 樹冠暗色內芯：低面數團塊，取貼圖左上角的純深色。併在葉叢幾何裡，不增加繪圖呼叫
function pushCore(P,N,UV,c,rad){
 const q=new T.IcosahedronGeometry(1,0),p=(q.index?q.toNonIndexed():q).attributes.position.array;
 for(let i=0;i<p.length;i+=3){P.push(c[0]+p[i]*rad[0],c[1]+p[i+1]*rad[1],c[2]+p[i+2]*rad[2]);N.push(p[i],p[i+1],p[i+2]);UV.push(4.5/512,1-4.5/512)}
 q.dispose();
}
function buildSpeciesGeos(){
 const specs={};
 // 1. 椰子樹（彎曲環紋樹幹＋11 片拱垂羽狀複葉＋3 顆椰子）
 {
  const H=7.2,tg=new Geo(),cv=t=>[t*t*.82,sin(t*PI)*.24];
  pushCurvedTrunk(tg,5,6,.23,.11,H,cv,col('#8d7c66'),col('#9f8e76'));
  const[tx,tz]=cv(1);
  // 樹頂小椰子果串
  for(let i=0;i<3;i++){const a=i/3*PI*2+.4;tg.blob(idf,tx+cos(a)*.2,H-.18,tz+sin(a)*.2,.13,.14,.13,col('#5d6e2d'),0,.08)}
  const trunkGeo=addGeoUV(tg.make(),1,.45);
  const P=[],N=[],UV=[];
  // 上層 5 片較昂揚，下層 6 片向外拱垂
  for(let i=0;i<5;i++){
   const a=i/5*PI*2+.25;
   pushBentFrond(P,N,UV,tx,H,tz,a,2.55,.72,3,t=>[t*2.55,sin(t*PI*.92)*.98-t*t*.62],.02,.48,.02,.98);
  }
  for(let i=0;i<6;i++){
   const a=i/6*PI*2;
   pushBentFrond(P,N,UV,tx,H-.08,tz,a,2.75,.78,3,t=>[t*2.75,sin(t*PI*.8)*.62-t*t*1.28],.02,.48,.02,.98);
  }
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.coconut={trunkGeo,leafGeo,normH:H,swayFrac:TUNE.plantWindCoconut,flutter:TUNE.plantFlutterLeaf,plumeTrans:0,cap:180,...measureGeo([trunkGeo,leafGeo])};
 }
 // 2. 檳榔（高細筆直微弧樹幹＋緊湊直立羽葉樹冠）
 {
  const H=8.8,tg=new Geo(),cv=t=>[sin(t*PI*.85)*.28,t*t*.18];
  pushCurvedTrunk(tg,5,5,.14,.075,H,cv,col('#9c9586'),col('#b2ab9c'));
  const[tx,tz]=cv(1);
  tg.blob(idf,tx,H-.2,tz,.14,.18,.14,col('#4b7a30'),0,.06);
  const trunkGeo=addGeoUV(tg.make(),1,.5);
  const P=[],N=[],UV=[];
  for(let i=0;i<4;i++){
   const a=i/4*PI*2+.3;
   pushBentFrond(P,N,UV,tx,H,tz,a,1.45,.48,2,t=>[t*1.45,t*.85-t*t*.28],.02,.48,.02,.98);
  }
  for(let i=0;i<5;i++){
   const a=i/5*PI*2;
   pushBentFrond(P,N,UV,tx,H-.05,tz,a,1.62,.52,2,t=>[t*1.62,sin(t*PI*.88)*.5-t*t*.58],.02,.48,.02,.98);
  }
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.betel={trunkGeo,leafGeo,normH:H,swayFrac:TUNE.plantWindBetel,flutter:TUNE.plantFlutterLeaf,plumeTrans:0,cap:180,...measureGeo([trunkGeo,leafGeo])};
 }
 // 3. 林投（支持根短分枝樹幹＋劍形葉輻射簇＋橘紅林投果）
 {
  const H=2.6,tg=new Geo();
  const tips=[[0,1.75,0],[-.52,1.52,.36],[.54,1.48,-.32],[.12,1.56,.54]];
  for(const[bx,by,bz]of tips){
   tg.cyl(idf,bx*.28,-.2,bz*.28,.085,.06,by+.2,5,col('#7d6c57'),bx*.72,bz*.72);
  }
  // 支持根
  for(let i=0;i<4;i++){const a=i/4*PI*2+.4;tg.cyl(idf,cos(a)*.45,-.25,sin(a)*.45,.04,.045,.95,4,col('#6e5e4b'),-cos(a)*.35,-sin(a)*.35)}
  // 橘紅果實
  tg.blob(idf,0,1.62,0,.17,.2,.17,col('#e06824'),0,.12);
  const trunkGeo=addGeoUV(tg.make(),1,.8);
  const P=[],N=[],UV=[];
  // 每個分枝頂端插 3 片十字輻射的林投劍葉面片（右上象限 u: 0.5..1, v: 0.5..1）
  for(let i=0;i<tips.length;i++){
   const[bx,by,bz]=tips[i],rBase=i*1.1;
   for(let j=0;j<3;j++){
    const a=rBase+j*PI/3;
    pushDomeCard(P,N,UV,bx,by+.55,bz,a,.18,.82,.72,.18,.52,.98,.52,.98,[bx,by,bz]);
   }
  }
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.pandanus={bot:[TUNE.canopyBottomDark*.7,.4,.9],trunkGeo,leafGeo,normH:H,swayFrac:TUNE.plantWindPandanus,flutter:TUNE.plantFlutterLeaf,plumeTrans:0,cap:320,...measureGeo([trunkGeo,leafGeo])};
 }
 // 4. 芒草（6 片彎曲葉簇＋蓬鬆花穗面片，右下象限 u: 0.5..1, v: 0..0.5）
 {
  const H=1.85,P=[],N=[],UV=[];
  for(let i=0;i<5;i++){
   const a=i/5*PI*2+.3;
   const ox=cos(a)*.14,oz=sin(a)*.14;
   pushDomeCard(P,N,UV,ox,.92,oz,a,.12,.76,.96,.22,.51,.99,.01,.49,[0,.1,0]);
  }
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.grass={bot:[TUNE.canopyBottomDark*.8,0,.5],trunkGeo:null,leafGeo,normH:H,swayFrac:TUNE.plantWindGrass,flutter:TUNE.plantFlutterGrass,plumeTrans:TUNE.plantPlumeTrans,cap:1000,...measureGeo([leafGeo])};
 }
 // 5. 血桐（分枝樹幹＋傘狀闊葉樹冠，球面法線呈現茂密立體樹林）
 {
  const H=5.8,tg=new Geo();
  pushCurvedTrunk(tg,3,5,.21,.11,3.3,t=>[t*.16,-t*.1],col('#78634c'),col('#695540'));
  const limbs=[[0,2.7,0,.95,4.15,.35],[-.05,2.6,0,-.92,4.0,.42],[.04,2.8,0,.15,4.25,-.98],[0,2.85,0,-.12,4.35,.22]];
  for(const[x0,y0,z0,x1,y1,z1]of limbs)tg.cyl(idf,x0,y0,z0,.09,.05,y1-y0,4,col('#695540'),x1-x0,z1-z0);
  const trunkGeo=addGeoUV(tg.make(),1,.45);
  const P=[],N=[],UV=[];
  const ctr=[0,3.85,0];
  // 10 片黃金角交錯的微彎闊葉面片（含頂部與側面角度，任何視角都很茂密）
  const cards=[
   [0,4.85,0,.3,-1.28,1.72,1.58,.32],
   [1.15,4.25,.55,1.2,-.52,1.55,1.38,.36],
   [-1.12,4.18,.62,3.4,-.48,1.52,1.35,.36],
   [.12,4.32,-1.18,4.9,-.5,1.55,1.35,.36],
   [-.72,4.05,-.95,2.2,-.36,1.4,1.28,.34],
   [.88,3.92,-.82,5.6,-.35,1.38,1.24,.34],
   [.05,3.82,1.18,.4,-.32,1.42,1.26,.34],
   [1.38,3.62,-.15,1.7,.08,1.22,1.15,.3],
   [-1.35,3.58,-.18,4.5,.12,1.22,1.15,.3],
   [.15,4.55,.25,2.6,.04,1.55,1.22,.3]
  ];
  for(const[cx,cy,cz,yw,pt,w,h,bd]of cards)pushDomeCard(P,N,UV,cx,cy,cz,yw,pt,w,h,bd,.02,.98,.02,.98,ctr);
  pushCore(P,N,UV,[0,4.0,0],[1.5,.85,1.4]);
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.macaranga={bot:[TUNE.canopyBottomDark,.44,.86],trunkGeo,leafGeo,normH:H,swayFrac:TUNE.plantWindMacaranga,flutter:TUNE.plantFlutterLeaf,plumeTrans:0,cap:960,...measureGeo([trunkGeo,leafGeo])};
 }
 // 6. 山坡與路邊闊葉灌木叢（取代舊多面體石塊灌木）
 {
  const H=2.0,P=[],N=[],UV=[],ctr=[0,.55,0];
  const cards=[
   [0,1.25,0,.2,-1.25,1.12,1.02,.28],
   [.62,.88,.35,1.1,-.35,1.05,.86,.26],
   [-.6,.86,.38,3.3,-.32,1.02,.84,.26],
   [.08,.92,-.64,4.8,-.36,1.02,.86,.26],
   [-.42,.82,-.48,2.1,.06,.92,.78,.24],
   [.48,.78,-.42,5.6,.08,.92,.78,.24],
   [0,.86,.58,.0,.1,.95,.76,.22]
  ];
  for(const[cx,cy,cz,yw,pt,w,h,bd]of cards)pushDomeCard(P,N,UV,cx,cy,cz,yw,pt,w,h,bd,.02,.98,.02,.98,ctr);
  pushCore(P,N,UV,[0,.72,0],[.74,.42,.7]);
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.shrub={texKey:'shrubTex',bot:[TUNE.canopyBottomDark,.02,.62],trunkGeo:null,leafGeo,normH:H,swayFrac:TUNE.plantWindShrub,flutter:TUNE.plantFlutterLeaf,plumeTrans:0,cap:1000,...measureGeo([leafGeo])};
 }
 // 6b. 擋土牆藤蔓：原點在牆頂，+Z 朝馬路；往上翻過牆頂一小段，再貼著牆面垂下
 {
  const P=[],N=[],UV=[],rows=[[-.6,.16,1],[.1,.1,.8],[.42,-.7,.4],[.67,-1.5,.0]];
  for(let i=0;i<3;i++){const[z0,y0,v0]=rows[i],[z1,y1,v1]=rows[i+1];
   for(let k=0;k<2;k++){const x0=-.9+k*.9,x1=x0+.9,b=q=>abs(q)<.1&&i>0?.07:0,u0=k*.5,u1=u0+.5;
    pushCard(P,N,UV,[[x0,y1,z1+b(x0)],[x1,y1,z1+b(x1)],[x1,y0,z0+b(x1)],[x0,y0,z0+b(x0)]],[[u0,v1],[u1,v1],[u1,v0],[u0,v0]],v=>[v[0]*.25,.5,.84])}}
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.vine={trunkGeo:null,leafGeo,normH:2,swayFrac:0,flutter:0,plumeTrans:0,castShadow:false,texKey:'vineTex',cap:620,...measureGeo([leafGeo])};
 }
 // 6c. 樹冠框景用的斜樹：樹幹從路邊彎向路面上方（+X 朝馬路），樹冠整個在淨空高度之上
 {
  const H=8.6,tg=new Geo(),cv=t=>{const u=max(0,(t*12.4-4)/8.4);return[4.1*Math.pow(u,2.3),.35*sin(u*3)]};
  for(let i=0;i<9;i++){const a=i/9,b=(i+1)/9,[xa,za]=cv(a),[xb,zb]=cv(b),ya=-4+a*11.4,yb=-4+b*11.4,ra=lerp(.3,.12,a),rb=lerp(.3,.12,b);
   for(let j=0;j<6;j++){const p=j/6*2*PI,q=(j+1)/6*2*PI,v=(x,y,z,r,t)=>[x+cos(t)*r,y,z+sin(t)*r];tg.quad(v(xa,ya,za,ra,p),v(xa,ya,za,ra,q),v(xb,yb,zb,rb,q),v(xb,yb,zb,rb,p),col(i%2?'#6f5c47':'#5f4f3d'))}}
  for(const[x,y,z]of[[1.9,7.5,1.9],[5.9,7.7,1.3],[5.6,7.5,-1.6],[2.2,7.8,-1.8]])tg.cyl(idf,2.7,6.1,.2,.1,.05,y-6.1,4,col('#5f4f3d'),x-2.7,z-.2);
  const trunkGeo=addGeoUV(tg.make(),1,.45),P=[],N=[],UV=[],ctr=[3.9,6.6,0];
  for(const[cx,cy,cz,yw,pt,w,h,bd]of[[3.9,8.5,0,.3,-1.3,2.1,2.0,.4],[6.2,7.6,.6,1.3,-1.02,1.9,1.7,.4],[5.6,7.5,-1.9,.5,-1.05,1.9,1.7,.4],[5.2,7.5,2.1,2.5,-1.02,1.9,1.6,.4],[2.2,7.7,2.2,3.6,-1.0,1.9,1.6,.4],[1.8,7.6,-2.0,5.2,-1.0,1.9,1.6,.4],[3.6,7.0,-.6,4.2,-1.25,2.0,1.8,.3],[4.6,7.1,.9,.9,-1.25,2.0,1.8,.3]])pushDomeCard(P,N,UV,cx,cy,cz,yw,pt,w,h,bd,.02,.98,.02,.98,ctr);
  pushCore(P,N,UV,[3.9,7.5,0],[1.9,.55,1.7]);
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.arch={trunkGeo,leafGeo,texKey:'leafTex',bot:[TUNE.canopyBottomDark*.8,.72,1],normH:H,swayFrac:.008,flutter:.03,plumeTrans:0,cap:36,...measureGeo([trunkGeo,leafGeo])};
 }
 // 7. 水稻叢列（單一 instance 為沿路排列的 3 叢稻，高約 0.72m，各角度飽滿且僅佔 18 個三角形）
 {
  const H=0.76,P=[],N=[],UV=[];
  const tufts=[[-.78,0.05,.88,.1],[0,-.04,1.10,.55],[.78,.04,.96,1.02]];
  for(const[dz,dx,hMul,rOff]of tufts){
   const hh=.74*hMul,wb=.24,wt=.44;
   for(let j=0;j<3;j++){
    const a=rOff+j*PI/3,ca=cos(a),sa=sin(a),nf=v=>[v[0]*.35,0.92,v[2]*.35];
    const p0=[dx-ca*wb,-.04,dz-sa*wb],p1=[dx+ca*wb,-.04,dz+sa*wb];
    const p2=[dx+ca*wt,hh,dz+sa*wt],p3=[dx-ca*wt,hh,dz-sa*wt];
    pushCard(P,N,UV,[p0,p1,p2,p3],[[.01,.01],[.49,.01],[.49,.99],[.01,.99]],nf);
   }
  }
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.rice={trunkGeo:null,leafGeo,normH:H,swayFrac:TUNE.cropWindRice,flutter:TUNE.cropFlutterRice,plumeTrans:TUNE.cropRiceTrans,castShadow:false,noFlipNorm:true,texKey:'cropTex',cap:12000,...measureGeo([leafGeo])};
 }
 // 8. 鳳梨叢列（單一 instance 為沿路排列的 3 株放射狀尖葉叢，高約 0.9m，中間一株長出金黃鳳梨果實與冠芽）
 {
  const H=0.92,P=[],N=[],UV=[];
  const plants=[[-.82,-.04,.82,false],[0,.04,.90,true],[.82,-.03,.85,false]];
  for(const[dz,dx,hh,hasFruit]of plants){
   // 5 片向外傾斜的輻射狀尖葉扇面（右上象限 u: 0.5..1, v: 0.5..1）
   for(let j=0;j<5;j++){
    const a=j/5*PI*2+(hasFruit?.35:.08),ca=cos(a),sa=sin(a),tx=-sa,tz=ca;
    const rb=.08,rt=.42,hw=.28,ht=hh*.86;
    const nf=()=>[ca*.45,.89,sa*.45];
    const p0=[dx+ca*rb-tx*.14,-.03,dz+sa*rb-tz*.14];
    const p1=[dx+ca*rb+tx*.14,-.03,dz+sa*rb+tz*.14];
    const p2=[dx+ca*rt+tx*hw,ht,dz+sa*rt+tz*hw];
    const p3=[dx+ca*rt-tx*hw,ht,dz+sa*rt-tz*hw];
    pushCard(P,N,UV,[p0,p1,p2,p3],[[.51,.52],[.99,.52],[.99,.99],[.51,.99]],nf);
   }
   // 部分植株（3 株中 1 株）中央露出金黃鳳梨果實與冠芽（右下象限 u: 0.5..1, v: 0..0.5）
   if(hasFruit){
    for(let j=0;j<2;j++){
     const a=j*PI/2+.38,ca=cos(a),sa=sin(a),fw=.22,y0=.18,y1=hh+0.02;
     const nf=()=>[-sa*.25,.92,ca*.25];
     const p0=[dx-ca*fw,y0,dz-sa*fw],p1=[dx+ca*fw,y0,dz+sa*fw];
     const p2=[dx+ca*fw,y1,dz+sa*fw],p3=[dx-ca*fw,y1,dz-sa*fw];
     pushCard(P,N,UV,[p0,p1,p2,p3],[[.51,.01],[.99,.01],[.99,.49],[.51,.49]],nf);
    }
   }
  }
  const leafGeo=makeLeafGeo(P,N,UV);
  specs.pineapple={trunkGeo:null,leafGeo,normH:H,swayFrac:TUNE.cropWindPineapple,flutter:TUNE.cropFlutterPineapple,plumeTrans:TUNE.cropPineTrans,castShadow:false,texKey:'cropTex',cap:4400,...measureGeo([leafGeo])};
 }
 return specs;
}

const plantSys={
 ready:false,
 tex:null,
 pools:{},
 chunkMap:new Map(),
 init(){
  if(this.ready)return;
  this.ready=true;
  this.tex=createFoliageTextures();
  const specs=buildSpeciesGeos();
  for(const[name,sp]of Object.entries(specs)){
   const map=sp.texKey?this.tex[sp.texKey]:(name==='macaranga'||name==='shrub'?this.tex.leafTex:this.tex.palmAtlas);
   const leafMat=makePlantMat({map,alphaTest:.42,side:T.DoubleSide,normH:sp.normH,swayFrac:sp.swayFrac,flutter:sp.flutter,plumeTrans:sp.plumeTrans,noFlipNorm:sp.noFlipNorm,bot:sp.bot,aDist:sp.texKey==='cropTex'?0:TUNE.leafAlphaDist});
   let trunkMat=null,trunkMesh=null;
   if(sp.trunkGeo){
    trunkMat=makePlantMat({map:this.tex.barkTex,vertexColors:true,normH:sp.normH,swayFrac:sp.swayFrac,flutter:0});
    trunkMesh=new T.InstancedMesh(sp.trunkGeo,trunkMat,sp.cap);
    trunkMesh.count=0;trunkMesh.castShadow=trunkMesh.receiveShadow=true;trunkMesh.frustumCulled=false;
    scene.add(trunkMesh);
   }
   const leafMesh=new T.InstancedMesh(sp.leafGeo,leafMat,sp.cap);
   leafMesh.count=0;leafMesh.castShadow=sp.castShadow!==false;leafMesh.receiveShadow=true;leafMesh.frustumCulled=false;
   // 預先建立 instanceColor 避免首次 setColorAt 時觸發 shader 重編譯
   leafMesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(sp.cap*3).fill(1),3);
   scene.add(leafMesh);
   this.pools[name]={name,sp,trunkMesh,leafMesh,trunkMat,leafMat,items:[],dirty:false,cap:sp.cap};
  }
 },
 _mat:new T.Matrix4(),_pos:new V3(),_quat:new T.Quaternion(),_scl:new V3(),_col:new T.Color(),_yAxis:new V3(0,1,0),_tmpM:new T.Matrix4(),
 calcBounds(name,sc){
  const sp=this.pools[name].sp;
  const maxSway=sp.swayFrac*(sp.normH*sc)+sp.flutter;
  return{r:sp.maxR*sc+maxSway,yLo:sp.minY*sc,yHi:sp.maxY*sc,h:(sp.maxY-sp.minY)*sc};
 },
 add(ci,name,wx,wy,wz,yaw,sc,tintHex){
  const p=this.pools[name];if(!p||p.items.length>=p.cap)return null;
  const idx=p.items.length;
  const b=this.calcBounds(name,sc);
  const rec={name,idx,x:wx,y:wy+b.yLo,z:wz,r:b.r,h:b.h};
  p.items.push(rec);
  this._pos.set(wx,wy,wz);
  this._quat.setFromAxisAngle(this._yAxis,yaw);
  this._scl.set(sc,sc,sc);
  this._mat.compose(this._pos,this._quat,this._scl);
  p.leafMesh.setMatrixAt(idx,this._mat);
  if(p.trunkMesh)p.trunkMesh.setMatrixAt(idx,this._mat);
  if(tintHex!==undefined){
   this._col.setHex(tintHex);
   p.leafMesh.setColorAt(idx,this._col);
  }else{
   this._col.setRGB(1,1,1);
   p.leafMesh.setColorAt(idx,this._col);
  }
  p.dirty=true;
  let arr=this.chunkMap.get(ci);if(!arr){arr=[];this.chunkMap.set(ci,arr)}
  arr.push(rec);
  return rec;
 },
 dropChunk(ci){
  const arr=this.chunkMap.get(ci);if(!arr)return;
  for(const rec of arr){
   const p=this.pools[rec.name],lastIdx=p.items.length-1,i=rec.idx;
   if(i<lastIdx){
    const last=p.items[lastIdx];
    p.leafMesh.getMatrixAt(lastIdx,this._tmpM);
    p.leafMesh.setMatrixAt(i,this._tmpM);
    const lc=p.leafMesh.instanceColor.array;
    lc[i*3]=lc[lastIdx*3];lc[i*3+1]=lc[lastIdx*3+1];lc[i*3+2]=lc[lastIdx*3+2];
    if(p.trunkMesh){p.trunkMesh.getMatrixAt(lastIdx,this._tmpM);p.trunkMesh.setMatrixAt(i,this._tmpM)}
    last.idx=i;p.items[i]=last;
   }
   p.items.pop();p.dirty=true;
  }
  this.chunkMap.delete(ci);
  this.flush();
 },
 clear(){
  for(const ci of[...this.chunkMap.keys()])this.dropChunk(ci);
 },
 flush(){
  for(const p of Object.values(this.pools)){
   if(!p.dirty)continue;
   p.leafMesh.count=p.items.length;
   p.leafMesh.instanceMatrix.needsUpdate=true;
   if(p.leafMesh.instanceColor)p.leafMesh.instanceColor.needsUpdate=true;
   if(p.trunkMesh){p.trunkMesh.count=p.items.length;p.trunkMesh.instanceMatrix.needsUpdate=true}
   p.dirty=false;
  }
 },
 bounds(){
  const out=[];
  for(const p of Object.values(this.pools)){
   for(const it of p.items)out.push({x:it.x,y:it.y,z:it.z,r:it.r,h:it.h});
  }
  return out;
 }
};

function tetra(g,f,r,s){const k=mul(K.conc,.8+r()*.3),q=new T.Quaternion(r()-.5,r()-.5,r()-.5,r()-.5).normalize(),v=new V3(),w=new V3(),u=new V3();
 for(const d of[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]]){v.set(...d).normalize().applyQuaternion(q);w.set(v.y,-v.x,.3).cross(v).normalize();u.crossVectors(v,w);const P=(a,rd,t)=>f(v.x*t+(w.x*cos(a)+u.x*sin(a))*rd,v.y*t+(w.y*cos(a)+u.y*sin(a))*rd,v.z*t+(w.z*cos(a)+u.z*sin(a))*rd);
  for(let i=0;i<5;i++){const a=i/5*2*PI,b=(i+1)/5*2*PI;g.quad(P(a,.5*s,0),P(b,.5*s,0),P(b,.34*s,1.35*s),P(a,.34*s,1.35*s),k);g.tri(P(a,.34*s,1.35*s),P(b,.34*s,1.35*s),P(0,0,1.35*s),k)}}}

/* ---------- 地形剖面 ---------- */
const RO=[4.7,5.7,6.3,9,12.8,13.8,20.3,21.3,27.8,28.8,35.3,36.3,42.8,43.8,50.3,51.3,57.8,58.8,65.3,66.3,84,130],LO=[4.7,4.73,4.76,4.95,5.7,6.3,6.8,9.5,12.8,13.8,20.3,21.3,27.8,28.8,35.3,36.3,42.8,43.8,50.3,51.3,62,76,94,114,142,170,200];
// 左側地形各欄在里程 s 的實際距離：分向路段由路肩外推 leftShift(s)，全線欄數固定不裂縫
function leftD(j,s){
 const a=divA(s);
 if(a<=0)return LO[j];
 if(j===0)return 4.7;
 if(j===1)return 4.73;
 return LO[j]+TUNE.divShift*a;
}
// 每個區塊最多一處路邊小物（土地公廟或小攤），放在兩支電線桿中間；避開站牌、里程牌、急彎標誌、滑壁、明隧道
function extraAt(ci){
 if(ci<2)return null;
 let q=propCache.get(ci);if(q!==undefined)return q;
 q=null;const e=h2(ci,77);
 if(e<.29){
  const s=ci*60+45;
  if(!nearStop(s,9)&&!nearKm(s,8)&&![-9,0,9].some(o=>lmPad(s+o,1)>0)&&![-8,-4,0,4,8].some(o=>shed(s+o))&&![-9,-4,0,4,9].some(o=>rampA(s+o)>0)&&at(s,{}).k>-1/62)q={k:e<.14?'shrine':'stall',s};
 }
 propCache.set(ci,q);return q;
}
const extraNear=(s,r)=>{const e=extraAt(floor(s/60));return!!e&&abs(e.s-s)<r};
// 分向路段結束前的右側警告標誌（車道縮減），避開電線桿、站牌、里程牌、滑壁、水溝與小物
function divWarnSigns(){
 let L=propCache.get('divWarn');if(L)return L;
 L=[];propCache.set('divWarn',L);
 const offs=[0,-3,3,-6,6,-9,9,-12,12,-15,15];
 const pickS=base=>{
  for(const o of offs){
   const s=base+o;
   if(s<20||inShed(s)||ditchAt(s)||ditchAt(s-3)||ditchAt(s+3)||rampA(s-3)>0||rampA(s+3)>0||s%30<5||s%30>25||nearStop(s,9)||nearKm(s,12)||extraNear(s,7)||lmPad(s,1)>0)continue;
   return s;
  }
  return base;
 };
 for(const d of DIVIDED){
  if(d.tb<=0)continue;
  L.push({k:'merge',s:pickS(d.b-TUNE.divWarnMergeLead)});
 }
 return L;
}
const nearDivWarn=(s,r)=>divWarnSigns().some(w=>abs(s-w.s)<r);
// 棕色觀光指示牌位置（與 buildChunk 共用，避免速限牌與指示牌重疊）
function lmSignS(o){
 let s=o.s-105;
 for(let i=0;i<14&&(inShed(s)||ditchAt(s)||rampA(s-3)>0||rampA(s+3)>0||s%30<4||s%30>26||nearStop(s,9)||nearKm(s,5)||extraNear(s,6));i++)s+=3;
 return s;
}
function lmSignList(){
 let L=propCache.get('lmSigns');if(L)return L;
 L=LANDMARKS.map(o=>lmSignS(o));propCache.set('lmSigns',L);return L;
}
const nearLmSign=(s,r)=>lmSignList().some(ls=>abs(s-ls)<r);
// 階段 8B：速限牌位置表（避開隧道、站牌、里程牌、電線桿、水溝、滑壁與入口牌、廟、小攤、地標、指示牌與車道縮減標誌；每 3m 位移最多 30m，找不到就不立）
function speedSignList(){
 let L=propCache.get('speedSigns');if(L)return L;
 L=[];propCache.set('speedSigns',L);
 const offs=[];for(let d=0;d<=30;d+=3){offs.push(d);if(d>0)offs.push(-d)}
 const pickS=base=>{
  for(const o of offs){
   const s=base+o;
   if(s<20||inShed(s)||ditchAt(s)||ditchAt(s-3)||ditchAt(s+3)||rampA(s)>0||rampA(s-3)>0||rampA(s+3)>0||s%30<5||s%30>25||nearStop(s,9)||nearKm(s,12)||extraNear(s,7)||lmPad(s,1)>0||nearLmSign(s,8)||nearDivWarn(s,10))continue;
   const sc=sect(s);if(sc.type==='ramp'&&abs(s-sc.a)<8)continue;
   if(L.some(q=>abs(s-q.s)<10))continue;
   return s;
  }
  return null;
 };
 for(const item of SPEED_SIGNS){
  const base=item.s!==undefined?item.s:kmToS(item.k);
  const s=pickS(base);
  if(s!==null)L.push({k:item.k,v:item.v,base,s});
 }
 return L;
}
const nearSpeedSign=(s,r)=>speedSignList().some(w=>abs(s-w.s)<r);
// 小物所在的山坡整平成一塊平地，才不會陷進坡裡
function padAt(s){
 const ci=floor(s/60),u=abs(s-(ci*60+45));
 return u<9&&extraAt(ci)?1-sm(4,9,u):0;
}
// 一段田地裡的工寮與稻草人
function fieldProps(sec){
 let L=propCache.get('f'+sec.a);if(L)return L;
 L=[];propCache.set('f'+sec.a,L);
 for(const sg of[-1,1]){
  const o=sg<0?sec.left:sec.right;if(!o)continue;
  const R_=n=>h2(sec.a*3+seed+n*17,sg<0?631:647);let hs=-99;
  if(R_(1)<TUNE.hutChance){
   const s=Math.round((lerp(sec.a+66,sec.b-66,R_(2))-15)/30)*30+15;
   const hd=sg<0?(o.type==='slope'?9.8:12.5):9.95;
   if(s>sec.a+52&&s<sec.b-52&&(sg<0||(!extraNear(s,16)&&!nearStop(s,12))))L.push({k:'hut',s:hs=s,sg,d:hd,yaw:sg*(PI/2-.2)});
  }
  if(o.crop==='rice')for(let i=0,s=sec.a+50+R_(3)*24;s<sec.b-48;i++,s+=TUNE.scareGap+R_(20+i)*24){
   if(abs(s-hs)<8||(sg>0&&extraNear(s,8)))continue;
   L.push({k:'scare',s,sg,d:o.type==='slope'?9.4+R_(40+i)*1.8:9.2+R_(40+i)*5.5,yaw:sg*(.35+R_(60+i)*.9),sc:.92+R_(80+i)*.16});
  }
 }
 return L;
}
const rawWallH=s=>noise(s/55,3)<.5?lerp(1.6,3.4,noise(s/18,9)):.35;
const wallH=s=>{const f=fieldR(s),w=rawWallH(s)*(1-padAt(s))*(1-lmPad(s,1));return f>0?w*(1-sm(0,.45,f)):w};
function side(p,d,sg,sh=0){ // 靠路用法線方向，遠處改用固定東西向，彎道內側才不會打結
  const a=min(d,11+sh),b=d-a;return[p.x+sg*(cos(p.h)*a+b),p.z+sg*sin(p.h)*a]}
const sideL=(p,s,d)=>side(p,d,-1,leftShift(s));
function rightH(p,s,d,q){
 if(d<6)return .02;
 const w=wallH(s),sl=.55+.75*noise(s/140,1);
 const mtn=e=>Math.pow(e,.96)*sl+(noise(q[0]/9,q[1]/9)-.4)*min(e*.42,5)+(noise(q[0]/34,q[1]/34)-.5)*min(e*.55,26);
 const pad=padAt(s);
 let base=lerp(d<6.5?w:w+mtn(d-6.3),.05,pad*(1-sm(9.2,12.8,d)));
 const lp=lmPad(s,1);if(lp>0)base=lerp(base,.05,lp*(1-sm(21.4,40,d))); // 糖廠的平地
 const tb=tunnelBerm(s);
 if(tb>0&&d>=6.3&&d<=20)base=max(base,(d<=13?8.5:lerp(8.5,0,(d-13)/7))*tb);
 const f=fieldR(s);if(f<=0)return base;
 const sec=fieldSec(s),rs=sec&&sec.right,fw=rs?rs.w:48,wEnd=6.3+fw;
 let fldY;
 if(rs&&rs.type==='slope'){
  const gr=fieldRightSlope(sec);
  if(rs.crop==='rice'){
   const stepW=TUNE.riceTerraceW,riseW=TUNE.riceTerraceRise,baseY=-TUNE.riceTerraceBaseDrop;
   const sh=clamp(gr*stepW,TUNE.riceTerraceHMin,TUNE.riceTerraceHMax);
   const terrAt=dd=>{
    if(dd<=6.3)return baseY;
    const u=dd-6.3,k=floor(u/stepW),rem=u-k*stepW;
    return baseY+(k+clamp((rem-(stepW-riseW))/riseW,0,1))*sh;
   };
   fldY=d<=wEnd?terrAt(d):terrAt(wEnd)+mtn(d-wEnd);
  }else{
   fldY=d<=wEnd?.02+(d-6.3)*gr+(noise(q[0]/18,q[1]/18)-.5)*.22*sm(6.3,14,d)*sm(wEnd,wEnd-6,d):.02+fw*gr+mtn(d-wEnd);
  }
 }else{
  const drop=TUNE.fieldRightDrop;
  fldY=d<=wEnd?-drop+(noise(q[0]/18,q[1]/18)-.5)*.16*sm(6.3,12,d)*sm(wEnd,wEnd-6,d):-drop+mtn(d-wEnd);
 }
 return lerp(base,fldY,f);
}
function leftH(p,s,d,q){
 const da=divA(s),sh=TUNE.divShift*da;
 // 對向路面底下的地形壓低 14cm，避免與路面閃爍；其餘為原地形外推 leftShift(s)
 if(da>0&&d<=4.82+sh)return -.14*clamp(da/.02,0,1);
 const de=d-sh;
 if(de<5.2)return 0;
 const c=lerp(.75,1.9,noise(s/80,7)),e=max(0,de-6);
 // 海底延伸深度隨 seaD(s) 下探，確保高處路段與長漸變前瞻時絕不露出地形底部
 const floorY=-max(seaD(s)+TUNE.seaFloorMargin,TUNE.seaFloorMin);
 let base=de<6?0:max(-.25-e*.12-Math.pow(e,1.18)*.5*c+(noise(q[0]/6,q[1]/6)-.5)*min(e*.4,5),floorY);
 const lp=lmPad(s,-1);if(lp>0&&de>=6)base=lerp(base,-.12,lp*(1-sm(16,26,de))); // 北回歸線標的平台
 const hb=harbW(s);if(hb>0&&de>=6){const Q=HARBOR.quay-seaD(s)-.3;base=lerp(base,de<=20.4?lerp(-.2,Q,sm(6.4,20.3,de)):de<=42.9?Q:min(base,Q-12),hb)} // 成功漁港：邊坡降到碼頭平地，碼頭外側直接入水
 const tb=tunnelBerm(s);
 if(tb>0&&de>=6.5&&de<=34){
  const bermY=de<=6.8?8.35:de<=9.5?lerp(8.35,7.8,(de-6.8)/2.7):de<=13?lerp(7.8,5.4,(de-9.5)/3.5):de<=18?lerp(5.4,1.8,(de-13)/5):lerp(1.8,base,sm(18,34,de));
  const bump=(noise(q[0]/7,q[1]/7)-.5)*.7*sm(6.8,10,de)*sm(26,14,de);
  return max(base,lerp(base,bermY+bump,tb));
 }
 if(de<6)return 0;
 const f=fieldL(s);if(f<=0)return base;
 const sec=fieldSec(s),ls=sec&&sec.left,fw=ls?ls.w:65,wEnd=6.3+fw,drop=TUNE.fieldLeftDrop,tilt=TUNE.fieldLeftTilt;
 let fldY;
 if(ls&&ls.type==='slope'&&ls.crop==='rice'){
  // 左側靠海梯田（磯崎→豐濱）：逐階向海下降，外緣續接至海底 floorY
  const stepW=TUNE.riceTerraceW,riseW=TUNE.riceTerraceRise,baseY=-drop,shT=TUNE.leftTerraceStepH;
  const terrAt=dd=>{
   if(dd<=6.3)return baseY;
   const u=dd-6.3,k=floor(u/stepW),rem=u-k*stepW;
   return baseY-(k+clamp((rem-(stepW-riseW))/riseW,0,1))*shT;
  };
  const endY=terrAt(wEnd);
  fldY=de<=wEnd
   ?terrAt(de)
   :max(endY-(de-wEnd)*.16-Math.pow(de-wEnd,1.25)*.65+(noise(q[0]/6,q[1]/6)-.5)*min((de-wEnd)*.4,4),floorY);
 }else{
  const endY=-drop-fw*tilt;
  fldY=de<=wEnd
   ?-drop-(de-6.3)*tilt+(noise(q[0]/18,q[1]/18)-.5)*.22*sm(6.3,12,de)*sm(wEnd,wEnd-6,de)
   :max(endY-(de-wEnd)*.16-Math.pow(de-wEnd,1.25)*.65+(noise(q[0]/6,q[1]/6)-.5)*min((de-wEnd)*.4,4),floorY);
 }
 return lerp(base,fldY,f);
}
// 依 RO 分段線性內插取得右側實際渲染地面高度（讓電線桿／廟／攤位／站牌不懸空也不埋土）
function groundRightY(p,s,d){
 if(d<=RO[0])return .02;
 for(let j=0;j<RO.length-1;j++){
  if(d<=RO[j+1]){
   const t=(d-RO[j])/(RO[j+1]-RO[j]);
   return lerp(rightH(p,s,RO[j],side(p,RO[j],1)),rightH(p,s,RO[j+1],side(p,RO[j+1],1)),t);
  }
 }
 return rightH(p,s,d,side(p,d,1));
}
// 依 LO 分段線性內插取得左側實際渲染地面高度（與 groundRightY 對稱，含分向外推）
function groundLeftY(p,s,d){
 if(d<=leftD(0,s))return leftH(p,s,leftD(0,s),sideL(p,s,leftD(0,s)));
 for(let j=0;j<LO.length-1;j++){
  const d0=leftD(j,s),d1=leftD(j+1,s);
  if(d<=d1){
   const t=(d-d0)/max(1e-4,d1-d0);
   return lerp(leftH(p,s,d0,sideL(p,s,d0)),leftH(p,s,d1,sideL(p,s,d1)),t);
  }
 }
 return leftH(p,s,d,sideL(p,s,d));
}
const CL=60;let chunks=new Map();
const STALL=['冰椰子','海產粥','檳榔'];
function board(txt,w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g,w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return new T.Mesh(new T.PlaneGeometry(1,1),lit({map:t,side:T.DoubleSide}))}
const FT='"PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif';
function stopSign(i){const n=i<STOPS.length?STOPS[i]:'終點之後',nx=STOPS[i+1];return board(n,512,300,(g,w,h)=>{g.fillStyle='#0b6b46';g.fillRect(0,0,w,h);g.strokeStyle='#fff';g.lineWidth=8;g.strokeRect(12,12,w-24,h-24);
  g.fillStyle='#fff';g.beginPath();g.moveTo(42,48);g.lineTo(142,48);g.quadraticCurveTo(146,112,92,140);g.quadraticCurveTo(38,112,42,48);g.fill();g.fillStyle='#1c4fa0';g.beginPath();g.moveTo(49,55);g.lineTo(135,55);g.quadraticCurveTo(138,108,92,132);g.quadraticCurveTo(46,108,49,55);g.fill();
  g.fillStyle='#fff';g.textAlign='center';g.font='800 50px '+FT;g.fillText('11',92,107);g.font=`800 ${n.length>3?76:92}px `+FT;g.fillText(n,318,132);g.font='600 46px '+FT;g.fillText(nx?`下一站　${nx}`:'東海岸',256,240)})}
// 路面標字：四車道內側車道的「禁行機車」，以及速限牌後方地上的速限數字。兩個方向都有，字的底部朝向來車
// 每列 {s,len,x,w,cell,dir}：s 為起點、len 沿路長度、x 車道中心、w 字寬、cell 貼圖格、dir 行車方向
function roadTexts(){
 let L=propCache.get('roadText');if(L)return L;
 L=[];propCache.set('roadText',L);
 const oppIn=-ROADW-TUNE.divOppW*.25,oppOut=-ROADW-TUNE.divOppW*.75,put=(s,x,cell,dir)=>{
  const ban=cell==='ban',len=ban?34:8.4;
  if(s<8||L.some(q=>abs(q.x-x)<1&&s<q.s+q.len+9&&s+len>q.s-9))return;
  L.push({s,len,x,w:ban?2.5:2.5,cell,dir})};
 for(const d of DIVIDED)for(let s=max(45,d.a+22);s<d.b-60;s+=TUNE.roadTextGap){put(s,TUNE.divSameInnerX,'ban',1);put(s+58,oppIn,'ban',-1)}
 const B=SPEED_SIGNS.map(o=>({v:o.v,s:o.s!==undefined?o.s:kmToS(o.k)})).sort((a,b)=>a.s-b.s);
 B.forEach((o,i)=>{
  const nx=i+1<B.length?B[i+1].s:1e9,n=nx-o.s>170&&nx-o.s<420?2:1; // 相鄰兩面牌之間較長時，中途再標一次
  for(let k=0;k<n;k++){
   const s=o.s+16+k*(nx-o.s)*.5,a=divA(s),b=divA(s+38);
   if(a>=1)for(const x of[TUNE.divSameOuterX,TUNE.divSameInnerX])put(s,x,o.v,1);else if(a<=0&&divA(s+9)<=0)put(s,2.35,o.v,1);
   if(b>=1)for(const x of[oppIn,oppOut])put(s+30,x,o.v,-1);else if(b<=0&&divA(s+28)<=0)put(s+30,-2.35,o.v,-1);
  }
 });
 return L;
}
let roadTextMat=null;
const RT_CELL={ban:[0,0,.5,1],40:[.5,.75,1,1],50:[.5,.5,1,.75],60:[.5,.25,1,.5],70:[.5,0,1,.25]}; // u0,v0,u1,v1
function getRoadTextMat(){
 if(roadTextMat)return roadTextMat;
 const c=document.createElement('canvas');c.width=512;c.height=1024;const x=c.getContext('2d'),q=rng(77);
 x.fillStyle='#ffcf52';x.strokeStyle='#ffcf52';x.lineWidth=5;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
 [...'禁行機車'].forEach((t,i)=>{x.save();x.translate(128,128+i*256);x.scale(1,.86);x.font='900 236px '+FT;x.fillText(t,0,8);x.strokeText(t,0,8);x.restore()});
 [40,50,60,70].forEach((n,i)=>{x.save();x.translate(384,128+i*256);x.font='800 214px '+FT;const w=x.measureText(n).width;x.scale(222/w,1.32);x.fillText(n,0,8);x.strokeText(n,0,8);x.restore()});
 // 輪胎磨損：細小剝落與淡痕
 x.globalCompositeOperation='destination-out';
 for(let i=0;i<2600;i++){x.globalAlpha=.25+q()*.6;const r=.6+q()*q()*3.4;x.beginPath();x.ellipse(q()*512,q()*1024,r,r*(.6+q()),0,0,2*PI);x.fill()}
 for(let i=0;i<34;i++){x.globalAlpha=.1+q()*.16;x.fillRect(q()*512,q()*1024,4+q()*22,50+q()*150)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 roadTextMat=lit({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 return roadTextMat;
}
// 階段 8B：同數字速限牌共用貼圖與材質，不可在 drop() 中釋放（mesh 不設定 userData.own）
const speedSignMats=new Map();
function getSpeedSignMat(v){
 let m=speedSignMats.get(v);if(m)return m;
 const c=document.createElement('canvas');c.width=256;c.height=256;
 const g=c.getContext('2d');
 g.clearRect(0,0,256,256);
 g.beginPath();g.arc(128,128,118,0,PI*2);g.fillStyle='#f8f7f2';g.fill();
 g.beginPath();g.arc(128,128,104,0,PI*2);g.lineWidth=28;g.strokeStyle='#cc1f1a';g.stroke();
 g.fillStyle='#111316';g.textAlign='center';g.textBaseline='middle';
 g.font='800 108px '+FT;g.fillText(String(v),128,134,158);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 m=lit({map:t,side:T.DoubleSide});m.alphaTest=.5;
 speedSignMats.set(v,m);
 return m;
}

function buildChunk(ci){
 const s0=ci*CL,r=rng(ci*7919+seed),O=at(s0+CL/2),g=new Geo(),grp=new T.Group(),n=CL/DS;grow((s0+CL)/DS+3);
 grp.position.set(O.x,O.y,O.z);
 const F=(p,x,y=0,yaw=0,sc=1,abs_)=>{const a=p.h+yaw,c=cos(a),q=sin(a),ox=(abs_?abs_[0]:p.x+cos(p.h)*x)-O.x,oz=(abs_?abs_[1]:p.z+sin(p.h)*x)-O.z,oy=p.y+y-O.y;return(X,Y,Z)=>[ox+(c*X-q*Z)*sc,oy+Y*sc,oz+(q*X+c*Z)*sc]};
 // 路面（分向路段對向路面併入同一個 BufferGeometry，不增加 mesh 與繪製呼叫）
 const rp=[],ru=[],rn=[],rc=[],rd=[],ix=[];
 let hasDiv=false;
 for(let i=0;i<=n;i++){
  const s=s0+i*DS,p=at(s),da=divA(s),ca=da>0?0:centreA(s);
  if(da>0)hasDiv=true;
  for(const x of[-ROADW,0,ROADW]){rp.push(p.x+cos(p.h)*x-O.x,p.y-O.y+(x?0:.05),p.z+sin(p.h)*x-O.z);ru.push(x/ROADW/2+.5,s/16);rn.push(0,1,0);rc.push(ca);rd.push(da)}
  if(i<n)for(const a of[0,1]){const b=i*3+a;ix.push(b,b+1,b+4,b,b+4,b+3)}
 }
 if(hasDiv){
  const base=(n+1)*3;
  for(let i=0;i<=n;i++){
   const s=s0+i*DS,p=at(s),da=divA(s);
   const xIn=-ROADW,xOut=-ROADW-TUNE.divShift*da,xMid=(xIn+xOut)*.5;
   const xs=[xOut,xMid,xIn];
   for(let k=0;k<3;k++){
    const x=xs[k];
    rp.push(p.x+cos(p.h)*x-O.x,p.y-O.y+(k===1?.05*da:0),p.z+sin(p.h)*x-O.z);
    ru.push(k*.5,s/16);rn.push(0,1,0);rc.push(0);rd.push(2+da);
   }
   if(i<n&&(da>0||divA(s+DS)>0))for(const a of[0,1]){const b=base+i*3+a;ix.push(b,b+1,b+4,b,b+4,b+3)}
  }
 }
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rp,3));rg.setAttribute('normal',new T.Float32BufferAttribute(rn,3));rg.setAttribute('uv',new T.Float32BufferAttribute(ru,2));rg.setAttribute('aC',new T.Float32BufferAttribute(rc,1));rg.setAttribute('aD',new T.Float32BufferAttribute(rd,1));rg.setIndex(ix);
 const rm=new T.Mesh(rg,M.road);rm.receiveShadow=true;grp.add(rm);
 // 兩側地形（修正為向外法線繞序，徹底消除水泥牆 shadow acne 平行條紋，並附岩層／青苔／泥土／農田屬性）
 const tPos=[],tNor=[],tCol=[],tKnd=[],tMet=[],tCrp=[];
 const tTriV=(a,b,c,k,kda,kdb,kdc,ma,mb,mc,cp=0)=>{
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=sqrt(x*x+y*y+z*z)||1;x/=l;y/=l;z/=l;
  tPos.push(...a,...b,...c);tNor.push(x,y,z,x,y,z,x,y,z);tCol.push(...k,...k,...k);
  tKnd.push(kda,kdb,kdc);tMet.push(...ma,...mb,...mc);tCrp.push(cp,cp,cp);
 };
 const tQuadV=(a,b,c,d,k,k2,kda,kdb,kdc,kdd,ma,mb,mc,md,cp=0)=>{tTriV(a,b,c,k,kda,kdb,kdc,ma,mb,mc,cp);tTriV(a,c,d,k2||k,kda,kdc,kdd,ma,mc,md,cp)};
 const tQuad=(a,b,c,d,k,k2,kd,ma,mb,mc,md,cp=0)=>{tQuadV(a,b,c,d,k,k2,kd,kd,kd,kd,ma,mb,mc,md,cp)};
 const sfP=[],sfU=[],sfPh=[],sfKd=[];
 const sfQuad=(a,b,c,d,ua,ub,uc,ud,ph,kd)=>{
  sfP.push(...a,...b,...c,...a,...c,...d);
  sfU.push(...ua,...ub,...uc,...ua,...uc,...ud);
  sfPh.push(ph,ph,ph,ph,ph,ph);sfKd.push(kd,kd,kd,kd,kd,kd);
 };
 // 可滑山壁：平滑曲面水泥坡，底緣黃白相間提示可以滑上去
 const RC=[4.7,5.1,5.5,5.9,6.3,6.7,7.1];
 const loc=(P,d,y)=>{const q=side(P,d,1);return[q[0]-O.x,P.y-O.y+y,q[1]-O.z]};
 const rampQuads=(sa,pa,ra,sb,pb,rb)=>{const na=ra[3],nb=rb[3];
  const col_=(ss,P,n9)=>{const y9=n9[1]+O.y-P.y,w=wallH(ss),A=rampA(ss);return[...RC.map(d=>{let y=rampH(ss,d);if(d>6.3)y+=(1-A)*(y9-w)*(d-6.3)/2.7;return loc(P,d,y+.02)}),n9]};
  const A=col_(sa,pa,na),B=col_(sb,pb,nb),odd=floor(sa/6)%2;
  for(let j=0;j<7;j++){
   const k=j===0?(odd?K.yel:K.white):j===6?K.dirt:mul(K.conc,1.12+.06*h2(floor(sa),j));
   tQuad(A[j],A[j+1],B[j+1],B[j],j===6?K.g1:k,j===6?K.g2:k,j===6?4:1,[sa,j/7],[sa,(j+1)/7],[sb,(j+1)/7],[sb,j/7],j===6?-.9:0);
  }
  // 頭尾封板：滑壁起點較低，和旁邊山壁斷面之間補一片，才不會露出後面的海
  for(const[ss,P,row,col]of[[sa,pa,ra,A],[sb,pb,rb,B]]){
   if(rampA(ss)>0)continue;
   const D=[...RC,9],ck=mul(K.conc,.8),top=D.map((d,i)=>{const j=d<=5.7?0:d<=6.3?1:2,t=(d-RO[j])/(RO[j+1]-RO[j]);return i===D.length-1?row[3]:loc(P,d,max(lerp(row[j][1],row[j+1][1],t)+O.y-P.y,col[i][1]+O.y-P.y))});
   for(let i=0;i<D.length-1;i++){
    if(top[i][1]-col[i][1]<.03&&top[i+1][1]-col[i+1][1]<.03)continue;
    tQuad(col[i],col[i+1],top[i+1],top[i],ck,ck,1,[ss,0],[ss,1],[ss,1],[ss,0]);tQuad(col[i],top[i],top[i+1],col[i+1],ck,ck,1,[ss,0],[ss,0],[ss,1],[ss,1]);
   }
  }
 };
 // 水溝：靠山側的凹槽，頭尾封板
 const DC=[[4.7,.02],[4.9,.02],[4.94,-.55],[5.5,-.55],[5.54,.04],[5.7,.02]];
 const ditchQuads=(sa,pa,sb,pb,k)=>{
  const A=DC.map(([d,y])=>loc(pa,d,y)),B=DC.map(([d,y])=>loc(pb,d,y)),dk=mul(K.conc2,.5),wet=mul(K.g4,.55);
  [mul(K.white,.92),dk,wet,dk,mul(K.conc,1.05)].forEach((c,j)=>tQuad(A[j],A[j+1],B[j+1],B[j],c,c,0,[sa,0],[sa,1],[sb,1],[sb,0]));
  for(const[P,ss,o]of[[pa,sa,-DS],[pb,sb,DS]])if(!ditchAt(ss+o)){
   const q=[loc(P,4.92,.02),loc(P,5.52,.02),loc(P,5.5,-.55),loc(P,4.94,-.55)];if(o>0)tQuad(q[3],q[2],q[1],q[0],dk,dk,0,[ss,0],[ss,1],[ss,1],[ss,0]);else tQuad(q[0],q[1],q[2],q[3],dk,dk,0,[ss,0],[ss,1],[ss,1],[ss,0])}
 };
 const fMaskAt=(ss,d,isLeft)=>{
  const f=isLeft?fieldL(ss):fieldR(ss);
  if(f<=.02)return 0;
  const sec=fieldSec(ss),sideObj=sec&&(isLeft?sec.left:sec.right);
  if(!sideObj)return 0;
  const wEnd=6.3+sideObj.w;
  return clamp(sm(.6,.96,f)*sm(5.9,6.6,d)*sm(wEnd+.5,wEnd-2.0,d),0,1);
 };
 const shoreD=(pp,ss)=>{const sh=leftShift(ss),sy=-seaD(ss);let lo=12+sh,hi=200+sh;for(let k=0;k<10;k++){const mid=(lo+hi)*.5,q=side(pp,mid,-1,sh);if(leftH(pp,ss,mid,q)>sy)lo=mid;else hi=mid}return lo};
 let pr=null,pl=null,psPrev=s0,pPrev=null,shS=-1,shV=0; // shS、shV：上一列的岸線距離，避免重算
 for(let i=0;i<=n;i++){const s=s0+i*DS,p=at(s);
  const a=RO.map(d=>{const q=side(p,d,1);return[q[0]-O.x,p.y+rightH(p,s,d,q)-O.y,q[1]-O.z]}),b=LO.map((_,j)=>{const d=leftD(j,s),q=sideL(p,s,d);return[q[0]-O.x,p.y+leftH(p,s,d,q)-O.y,q[1]-O.z]});
  if(pr){const w=wallH(s),rCell=rampA(s)>0||rampA(psPrev)>0,dCell=ditchAt(s)&&ditchAt(psPrev),frCell=fieldR(s)>0||fieldR(psPrev)>0,flCell=fieldL(s)>0||fieldL(psPrev)>0;
   const secR=frCell?(fieldSec(s)?.right?fieldSec(s):fieldSec(psPrev)):null,cpR=secR?fieldCropCode(secR,false):0;
   const secL=flCell?(fieldSec(s)?.left?fieldSec(s):fieldSec(psPrev)):null,cpL=secL?fieldCropCode(secL,true):0;
   let foF=1;for(let u=0;u<=36;u+=6)if(fieldR(s+u)>0||fieldR(s-u)>0){foF=sm(0,36,u);break} // 靠近田地時林下暗色漸淡，交界不留硬邊
   for(let j=0;j<RO.length-1;j++){let k,k2,kd=4;const e=h2(i+ci*40,j),nn=noise((s+j*31)/26,j*1.7+RO[j]/20);
    if(j===0){k=k2=mul(K.conc2,.88+e*.12);kd=0}
    else if(j===1){if(w>1&&fieldR(s)<.15&&fieldR(psPrev)<.15){k=k2=mul(K.conc,.84+.18*noise(s/5,2));kd=1}else{k=k2=K.dirt;kd=2}}
    else{const rk=nn>.66&&RO[j]<34;if(rk){k=mix(K.rock,K.rock2,e);kd=3}else{k=mix(RO[j]>20?K.g4:K.g2,RO[j]>20?K.g2:K.g1,clamp(nn*1.3+e*.25-.2,0,1));kd=4}k2=mul(k,.9+.16*e)}
    // 右側地形向外法線：pr[j] → pr[j+1] → a[j+1] → a[j]
    if(j<3&&rCell){if(j===0)rampQuads(psPrev,pPrev,pr,s,p,a);continue}
    if(j===0&&dCell){ditchQuads(psPrev,pPrev,s,p,k);continue}
    if(frCell&&j>=2){
     const m00=fMaskAt(psPrev,RO[j],false),m01=fMaskAt(psPrev,RO[j+1],false),m11=fMaskAt(s,RO[j+1],false),m10=fMaskAt(s,RO[j],false);
     if(m00>0||m01>0||m11>0||m10>0){
      tQuadV(pr[j],pr[j+1],a[j+1],a[j],k,k2,4+m00,4+m01,4+m11,4+m10,[psPrev,RO[j]],[psPrev,RO[j+1]],[s,RO[j+1]],[s,RO[j]],cpR);
      continue;
     }
    }
    // aCrop 為負值＝樹林底下（越負越暗）；房屋與地標的平地不壓暗
    tQuad(pr[j],pr[j+1],a[j+1],a[j],k,k2,kd,[psPrev,0],[psPrev,1],[s,1],[s,0],kd>=2?-foF*(j===1?.95:1)*(1-max(lmPad(s,1),padAt(s))*(RO[j]<21?1:.3)):0)}
   for(let j=0;j<LO.length-1;j++){const jn=max(0,j-3),e=h2(i+ci*40,jn+50),nn=noise((s+jn*17)/20,jn*1.3+40),dL=LO[j];
    let k,kd;if(tunnelBerm(s)>.2&&dL<25){k=mix(K.g2,K.g1,e*.7+nn*.3);kd=4}else if(dL<5.7){k=mul(K.conc2,.9);kd=0}else if(dL<9.5){k=mix(K.g1,K.g3,e);kd=4}else if(dL<18){if(nn>.48){k=mix(K.rock,K.rock2,e);kd=3}else{k=mix(K.g2,K.g1,e);kd=4}}else{k=mix(K.rock2,K.rock,e*.7);kd=3}
    // 左側地形向外法線：pl[j] → b[j] → b[j+1] → pl[j+1]
    if(flCell&&dL>=5.7){
     const m00=fMaskAt(psPrev,LO[j],true),m10=fMaskAt(s,LO[j],true),m11=fMaskAt(s,LO[j+1],true),m01=fMaskAt(psPrev,LO[j+1],true);
     if(m00>0||m10>0||m11>0||m01>0){
      tQuadV(pl[j],b[j],b[j+1],pl[j+1],k,mul(k,.9+.16*e),4+m00,4+m10,4+m11,4+m01,[psPrev,-LO[j]],[s,-LO[j]],[s,-LO[j+1]],[psPrev,-LO[j+1]],cpL);
      continue;
     }
    }
    tQuad(pl[j],b[j],b[j+1],pl[j+1],k,mul(k,.9+.16*e),kd,[psPrev,0],[s,0],[s,1],[psPrev,1])}
   // 沿左岸實際水線加入窄版動態破浪白沫帶（田地範圍內不放海浪泡沫，分向路段與漸變段 shoreD 搜尋外推後新岸線）
   if(fieldL(s)<=.5&&fieldL(psPrev)<=.5){
    const sd1=shS===psPrev?shV:shoreD(pPrev,psPrev),sd2=shoreD(p,s);shS=s;shV=sd2;
    const qIn=sideL(pPrev,psPrev,sd1-.8),qOut=sideL(pPrev,psPrev,sd1+TUNE.surfShoreWidth-.8),qIn2=sideL(p,s,sd2-.8),qOut2=sideL(p,s,sd2+TUNE.surfShoreWidth-.8);
    sfQuad([qIn[0]-O.x,0,qIn[1]-O.z],[qIn2[0]-O.x,0,qIn2[1]-O.z],[qOut2[0]-O.x,0,qOut2[1]-O.z],[qOut[0]-O.x,0,qOut[1]-O.z],[0,0],[1,0],[1,1],[0,1],ci*.7+i*.35,0);
   }
  }
  pr=a;pl=b;psPrev=s;pPrev=p}
 const tGeo=new T.BufferGeometry();
 tGeo.setAttribute('position',new T.Float32BufferAttribute(tPos,3));
 tGeo.setAttribute('normal',new T.Float32BufferAttribute(tNor,3));
 tGeo.setAttribute('color',new T.Float32BufferAttribute(tCol,3));
 tGeo.setAttribute('aKind',new T.Float32BufferAttribute(tKnd,1));
 tGeo.setAttribute('aMeta',new T.Float32BufferAttribute(tMet,2));
 tGeo.setAttribute('aCrop',new T.Float32BufferAttribute(tCrp,1));
 const tMesh=new T.Mesh(tGeo,M.terrain);tMesh.castShadow=tMesh.receiveShadow=true;grp.add(tMesh);
 // 護欄：鋼板或紐澤西護欄（左側田地強度 > 0.5 時不放護欄，頭尾加收邊；分向路段隨 leftShift 外移）
 // 密集導引牌的急彎外側固定用斜紋紐澤西護欄
 const signKind=s=>{const v=h2(floor(s/120)+seed,77);return v<.45?'led':v<.75?'row':'plain'};
 const njAt=s=>{const c=floor(s/CL);if(s>HARBOR.s-185&&s<HARBOR.s+70)return false; // 漁港旁用鋼板護欄，矮而通透
  return noise(c*.7,5)>.62||(signKind(s)==='row'&&[-6,0,6].some(o=>at(s+o).k>1/62))};
 const hasRail=s=>!shed(s)&&fieldL(s)<=.5;
 const cream=col('#ece2bd');
 // 斜紋：每 3 公尺 3 道，黑色平行四邊形裁切在本段內，段與段之間花紋相連
 const barStripes=(p,q,L,sh0,sh1)=>{
  const PF=[[-4.75,0,0],[-4.93,.32,.4],[-5,.82,1]],W=1/3,SH=.42;
  const pt=(u,t)=>{const j=t<=.4?0:1,a=PF[j],b=PF[j+1],w=(t-a[2])/(b[2]-a[2]),x=lerp(a[0],b[0],w)+.008,y=lerp(a[1],b[1],w)+.004,A=L(p,x-sh0,y),B=L(q,x-sh1,y);return[lerp(A[0],B[0],u),lerp(A[1],B[1],u),lerp(A[2],B[2],u)]};
  for(let k=-2;k<3;k++)for(const[t0,t1]of[[0,.4],[.4,1]]){
   let P=[[k*W+SH*t0,t0],[k*W+W/2+SH*t0,t0],[k*W+W/2+SH*t1,t1],[k*W+SH*t1,t1]];
   for(const[lim,sg]of[[0,1],[1,-1]]){const O2=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],da=(a[0]-lim)*sg,db=(b[0]-lim)*sg;if(da>=0)O2.push(a);if(da*db<0){const w=da/(da-db);O2.push([lim,lerp(a[1],b[1],w)])}}P=O2}
   for(let i=2;i<P.length;i++)g.tri(pt(...P[0]),pt(...P[i-1]),pt(...P[i]),K.blk);
  }
  g.quad(pt(0,0),pt(.008,0),pt(.008,.4),pt(0,.4),K.blk);g.quad(pt(0,.4),pt(.008,.4),pt(.008,1),pt(0,1),K.blk); // 塊與塊的接縫
 };
 // 鋼板護欄頭尾外展收邊（附端柱與黃黑警示反光端頭）
 const railEndCap=(P,dir,sh=0)=>{
  const f=F(P,-5.07-sh);
  g.box(f,0,-.3,0,.13,1.02,.13,K.post);
  const dz=-dir*.65; // -z 為道路前進方向，dir=1 朝前進端、dir=-1 朝後方端
  const p0=(x,y)=>f(x,y,0),p1=(x,y)=>f(x-.22,y,dz);
  for(const[x0,y0,x1,y1,m]of[[.09,.44,.15,.52,.8],[.15,.52,.09,.6,1],[.09,.6,.15,.68,.8],[.15,.68,.09,.78,1.05]]){
   if(dir>0)g.quad(p0(x0,y0),p1(x0,y0),p1(x1,y1),p0(x1,y1),mul(K.rail,m));
   else g.quad(p1(x0,y0),p0(x0,y0),p0(x1,y1),p1(x1,y1),mul(K.rail,m));
  }
  g.box(f,-.16,.44,dz,.14,.34,.14,K.yel);
  g.box(f,-.16,.56,dz,.145,.1,.145,K.blk);
 };
 // 紐澤西護欄頭尾收邊斜坡端頭
 const njEndRamp=(P,dir,PR,base,sh=0)=>{
  const f=F(P,-sh),dz=-dir*1.05;
  const A=PR.map(([x,y])=>f(x,y,0)),B=PR.map(([x,y])=>f(x,y*.18,dz));
  for(let j=0;j<4;j++){
   const k=j<2?base:K.white;
   if(dir>0)g.quad(A[j],B[j],B[j+1],A[j+1],k);
   else g.quad(B[j],A[j],A[j+1],B[j+1],k);
  }
  for(let j=1;j<4;j++){
   if(dir>0)g.tri(B[0],B[j+1],B[j],K.yel);
   else g.tri(B[0],B[j],B[j+1],K.yel);
  }
 };
 const L=(P,x,y)=>[P.x+cos(P.h)*x-O.x,P.y+y-O.y,P.z+sin(P.h)*x-O.z];
 for(let i=0;i<n;i++){const s=s0+i*DS,p=at(s),q=at(s+DS);if(!hasRail(s))continue;
  const sh0=leftShift(s),sh1=leftShift(s+DS);
  if(njAt(s)){
   const row=signKind(s)==='row'&&p.k>1/90,paint=row||noise(ci,2)>.5,base=paint?(h2(row?floor(s/120):ci,41)<.5?cream:K.yel):K.white,PR=[[-4.75,0],[-4.93,.32],[-5,.82],[-5.16,.82],[-5.4,0]];
   for(let j=0;j<4;j++){const[a,ya]=PR[j],[b,yb]=PR[j+1];g.quad(L(p,a-sh0,ya),L(q,a-sh1,ya),L(q,b-sh1,yb),L(p,b-sh0,yb),j<2?base:K.white)}
   if(paint)barStripes(p,q,L,sh0,sh1);
   if(!hasRail(s-DS)||!njAt(s-DS)){
    if(!shed(s-DS)&&fieldL(s-DS)>.5)njEndRamp(p,-1,PR,base,sh0);
    else{const c=PR.map(([x,y])=>L(p,x-sh0,y));for(let j=1;j<4;j++)g.tri(c[0],c[j],c[j+1],base)}
   }
   if(!hasRail(s+DS)||!njAt(s+DS)){
    if(!shed(s+DS)&&fieldL(s+DS)>.5)njEndRamp(q,1,PR,base,sh1);
    else{const c=PR.map(([x,y])=>L(q,x-sh1,y));for(let j=1;j<4;j++)g.tri(c[0],c[j+1],c[j],base)}
   }
  }
  else{
   for(const[a,ya,b,yb,m]of[[-4.98,.44,-4.92,.52,.8],[-4.92,.52,-4.98,.6,1],[-4.98,.6,-4.92,.68,.8],[-4.92,.68,-4.98,.78,1.05]])g.quad(L(p,a-sh0,ya),L(q,a-sh1,ya),L(q,b-sh1,yb),L(p,b-sh0,yb),mul(K.rail,m));
   g.box(F(p,-5.07-sh0),0,-.3,0,.12,1,.12,K.post);
   if(!hasRail(s-DS)||njAt(s-DS)){if(!shed(s-DS))railEndCap(p,-1,sh0)}
   if(!hasRail(s+DS)||njAt(s+DS)){if(!shed(s+DS))railEndCap(q,1,sh1)}
   if(i%2===0){const f=F(p,-4.98-sh0),kr=mul(K.red,1.9);g.box(f,0,.76,0,.03,.09,.03,K.rail);for(let u=0;u<8;u++){const a=u/8*2*PI,b=(u+1)/8*2*PI;g.tri(f(0,.91,.02),f(cos(a)*.075,.91+sin(a)*.075,.02),f(cos(b)*.075,.91+sin(b)*.075,.02),kr)}}
  }}
 // 四車道路段的海側路燈：立在護欄外側，單臂伸向路面（只有造型，沒有光源）
 if(hasDiv){
  const gap=TUNE.divLampGap;
  for(let s=max(21,Math.ceil((s0-21)/gap)*gap+21);s<s0+CL;s+=gap){
   if(divA(s)<.95||inShed(s))continue;
   const p=at(s),f=F(p,-ROADW-leftShift(s)-.75,0);
   g.cyl(f,0,-.9,0,.19,.15,1.2,6,K.conc2);
   g.cyl(f,0,.30,0,.105,.065,7.8,6,K.rail);
   g.cyl(f,0,7.95,0,.05,.04,.75,5,K.rail,1.6,0);
   g.box(f,1.95,8.70,0,.75,.12,.30,K.post);
   g.box(f,1.98,8.63,0,.55,.03,.22,mul(K.white,1.3));
  }
 }
 // 封閉隧道：兩側內牆（下半白、上半水泥）、拱形頂、兩側連續燈帶、外覆土坡、洞口門面牆＋黃黑警示邊＋隧道名稱牌
 const T_ARCH=[[-5.2,4.6],[-4.1,5.8],[-1.9,6.45],[1.9,6.45],[4.1,5.8],[5.2,4.6]];
 const T_ROOF=[[-6.8,7.6],[-4.8,8.7],[-2.0,9.15],[2.0,9.15],[4.8,8.7],[6.8,7.6]];
 const tLed=mul(K.white,2.2),tWhite=mul(K.white,.92),tBand=mul(K.conc2,.72);
 for(let i=0;i<n;i++){const s=s0+i*DS,tn=tunnelAt(s);if(!tn)continue;const p=at(s),q=at(s+DS),sh=.95+.08*h2(i,ci);
  const kc=mul(K.conc,.88*sh),kc2=mul(K.conc2,.86*sh),kw=mul(tWhite,sh),kwD=mul(kw,.52),cD=mul(K.conc,.5),cL=mul(K.conc,.95);
  // 兩側緣石（不侵入 ±4.8 路面）
  g.quad(L(p,-4.85,0),L(q,-4.85,0),L(q,-4.85,.28),L(p,-4.85,.28),mul(K.conc2,.8));
  g.quadV(L(p,-4.85,.28),L(q,-4.85,.28),L(q,-5.2,.28),L(p,-5.2,.28),cL,cL,cD,cD);
  g.quad(L(p,4.85,.28),L(q,4.85,.28),L(q,4.85,0),L(p,4.85,0),mul(K.conc2,.8));
  g.quadV(L(p,5.2,.28),L(q,5.2,.28),L(q,4.85,.28),L(p,4.85,.28),cD,cD,cL,cL);
  // 左內牆（法線朝 +x）與右內牆（法線朝 -x）：下半白色、上半水泥色
  // 牆角接觸暗部：貼地處較暗，往上漸亮
  g.quadV(L(p,-5.2,.28),L(q,-5.2,.28),L(q,-5.2,1.05),L(p,-5.2,1.05),kwD,kwD,kw,kw);g.quad(L(p,-5.2,1.05),L(q,-5.2,1.05),L(q,-5.2,2.0),L(p,-5.2,2.0),kw);
  g.quad(L(p,-5.2,2.0),L(q,-5.2,2.0),L(q,-5.2,2.1),L(p,-5.2,2.1),tBand);
  g.quad(L(p,-5.2,2.1),L(q,-5.2,2.1),L(q,-5.2,4.6),L(p,-5.2,4.6),kc);
  g.quadV(L(p,5.2,1.05),L(q,5.2,1.05),L(q,5.2,.28),L(p,5.2,.28),kw,kw,kwD,kwD);g.quad(L(p,5.2,2.0),L(q,5.2,2.0),L(q,5.2,1.05),L(p,5.2,1.05),kw);
  g.quad(L(p,5.2,2.1),L(q,5.2,2.1),L(q,5.2,2.0),L(p,5.2,2.0),tBand);
  g.quad(L(p,5.2,4.6),L(q,5.2,4.6),L(q,5.2,2.1),L(p,5.2,2.1),kc);
  // 兩側各一條連續燈帶（併入區塊幾何，零額外繪製呼叫）
  g.quad(L(p,-5.09,4.22),L(q,-5.09,4.22),L(q,-5.09,4.48),L(p,-5.09,4.48),tLed);
  g.quad(L(p,5.09,4.48),L(q,5.09,4.48),L(q,5.09,4.22),L(p,5.09,4.22),tLed);
  // 拱形內頂與覆土外頂
  for(let j=0;j<T_ARCH.length-1;j++){
   const [x0,y0]=T_ARCH[j],[x1,y1]=T_ARCH[j+1];
   g.quad(L(p,x0,y0),L(q,x0,y0),L(q,x1,y1),L(p,x1,y1),kc2);
   const [rx0,ry0]=T_ROOF[j],[rx1,ry1]=T_ROOF[j+1],kg=mix(K.g2,K.g1,h2(i+ci*7,j+11));
   g.quad(L(p,rx1,ry1),L(q,rx1,ry1),L(q,rx0,ry0),L(p,rx0,ry0),kg);
  }
  // 洞口門面牆、黃黑警示邊與隧道名稱牌
  const drawPortal=(P,isExit)=>{
   const f=F(P,0),z0=isExit?-.35:.35,zf=isExit?-.02:.02,zh=isExit?-.42:.42;
   // 左右翼牆與上方門面（包圍拱形洞口）
   const face=(a,b,c,d,k)=>{if(isExit)g.quad(a,d,c,b,k);else g.quad(a,b,c,d,k)};
   // 左右翼牆厚板（延伸至 ±6.8 與土坡銜接）
   g.box(f,-6.0,0,isExit?-.18:.18,1.6,7.6,.36,K.conc);
   g.box(f,6.0,0,isExit?-.18:.18,1.6,7.6,.36,K.conc);
   for(let j=0;j<T_ARCH.length-1;j++){
    const [x0,y0]=T_ARCH[j],[x1,y1]=T_ARCH[j+1],[rx0,ry0]=T_ROOF[j],[rx1,ry1]=T_ROOF[j+1];
    // 門面牆前／背面與洞口斜邊
    face(f(x0,y0,z0),f(x1,y1,z0),f(rx1,ry1,z0),f(rx0,ry0,z0),K.conc);
    face(f(rx0,ry0,zf),f(rx1,ry1,zf),f(x1,y1,zf),f(x0,y0,zf),mul(K.conc2,.9));
    g.quad(f(x0,y0,zf),f(x1,y1,zf),f(x1,y1,z0),f(x0,y0,z0),mul(K.conc2,.85));
    // 拱口上方黃黑警示邊（每段切 2 格）
    for(let u=0;u<2;u++){
     const t0=u/2,t1=(u+1)/2,ax=lerp(x0,x1,t0),ay=lerp(y0,y1,t0),bx=lerp(x0,x1,t1),by=lerp(y0,y1,t1);
     const dy=.42;
     face(f(ax,ay,zh),f(bx,by,zh),f(bx,by+dy,zh),f(ax,ay+dy,zh),(j*2+u)%2?K.blk:K.yel);
    }
   }
   // 兩側垂直黃黑警示柱
   for(const sg of[-1,1])for(let u=0;u<9;u++){
    g.box(f,sg*5.38,u*.51,zh,.34,.51,.05,(u+(sg>0?1:0))%2?K.blk:K.yel);
   }
   // 隧道名稱牌（每洞口一張貼圖）
   const b=board(tn.n,512,128,(c,w,h)=>{
    c.fillStyle='#0b6b46';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(8,8,w-16,h-16);
    c.fillStyle='#fff';c.textAlign='center';c.font='900 72px '+FT;c.fillText(tn.n,w/2,88);
   });
   const qb=f(0,7.45,isExit?-.46:.46);
   b.position.set(...qb);b.scale.set(4.2,1.05,1);b.rotation.y=-P.h+(isExit?PI:0);b.userData.own=1;grp.add(b);
  };
  if(!shed(s-DS))drawPortal(p,false);
  if(!shed(s+DS))drawPortal(q,true);
 }
 // 植物（改用 InstancedMesh 葉叢面片；預先快取路段取樣點以將建段時間壓在 12ms 內）
 const P_CHK={},scan=TUNE.plantClearScan;
 const rsA=max(0,floor((s0-scan)/1.5)*1.5),rsB=s0+CL+scan;
 const rCount=floor((rsB-rsA)/1.5)+1;
 grow(Math.ceil(rsB/DS)+3);
 const rX=new Float64Array(rCount),rY=new Float64Array(rCount),rZ=new Float64Array(rCount),rC=new Float64Array(rCount),rS=new Float64Array(rCount),rSh=new Float32Array(rCount);
 for(let i=0;i<rCount;i++){
  const ss=rsA+i*1.5,fi=ss/DS,idx=floor(fi),t=fi-idx;
  const h=lerp(R.h[idx],R.h[idx+1],t);
  rX[i]=lerp(R.x[idx],R.x[idx+1],t);
  rY[i]=lerp(R.y[idx],R.y[idx+1],t);
  rZ[i]=lerp(R.z[idx],R.z[idx+1],t);
  rC[i]=cos(h);rS[i]=sin(h);rSh[i]=leftShift(ss);
 }
 const plantClear=(wx,wz,yMin,yMax,rad,sHint)=>{
  const iA=max(0,floor((sHint-scan-rsA)/1.5)),iB=min(rCount-1,Math.ceil((sHint+scan-rsA)/1.5));
  const rLim=rad+2,cx=TUNE.plantClearX,y0=TUNE.plantClearYMin,y1=TUNE.plantClearYMax;
  for(let i=iA;i<=iB;i++){
   const dx=wx-rX[i],dz=wz-rZ[i],ch=rC[i],sh=rS[i];
   const along=dx*sh-dz*ch;
   if(along>rLim||along<-rLim)continue;
   const lat=dx*ch+dz*sh;
   if(lat>-(cx+rSh[i])-rad&&lat<cx+rad&&yMax>rY[i]+y0&&yMin<rY[i]+y1)return false;
  }
  return true;
 };
 const fSecs=[...new Map([0,15,30,45,CL-.1].map(o=>fieldSec(s0+o)).filter(Boolean).map(q=>[q.a,q])).values()],fProps=fSecs.flatMap(fieldProps),exP=extraAt(ci);
 const putInst=(s,d0,sg,name,sc,tintHex,sink=.18)=>{
  if(sg>0&&exP&&abs(s-exP.s)<5&&d0<11.5)return false; // 廟與小攤周圍淨空
  if(sg<0&&harbW(s)>.02&&d0>8)return false; // 漁港邊坡與碼頭不種樹
  if(sg<0&&d0<30&&(s>HARBOR.s-175&&s<HARBOR.s+70||s>VIEW_S-50&&s<VIEW_S+12))return false; // 進港前的海側留出視野
  if(lmPad(s,sg)>.02&&!(d0>25&&vilAt(s,9)))return false; // 地標周圍淨空（房子後方的山坡照常長樹）
  const b=plantSys.calcBounds(name,sc);
  const radChk=b.r+.04;
  const shM=sg<0?max(leftShift(s),leftShift(s-radChk),leftShift(s+radChk)):0;
  let d=max(d0+shM,TUNE.plantClearX+shM+radChk+TUNE.plantMargin);
  if(sg>0&&speedSignList().some(w=>s>=w.s-12-radChk&&s<=w.s+2.2+radChk&&d<7.8+radChk))return false; // 避開速限牌前方視線與牌面
  // 田地範圍內不放樹、灌木、林投、椰子樹（右側遠方山坡仍可放背景樹林）
  if(sg<0){
   if(fieldL(s)>.05||fieldL(s-b.r)>.05||fieldL(s+b.r)>.05)return false;
  }else{
   if(fieldR(s)>.05||fieldR(s-b.r)>.05||fieldR(s+b.r)>.05){
    const sec=fieldSec(s)||fieldSec(s-b.r)||fieldSec(s+b.r);
    const fw=sec&&sec.right?sec.right.w:60;
    if(d<6.3+fw+radChk+3)return false;
   }
  }
  if(sg>0&&(rampA(s)>0||rampA(s-b.r)>0||rampA(s+b.r)>0))d=max(d,8.4+radChk); // 滑壁上方淨空
  const p=at(s,P_CHK);
  for(let tries=0;tries<6;tries++){
   const q=sg>0?side(p,d,1):sideL(p,s,d),ty=sg>0?rightH(p,s,d,q):leftH(p,s,d,q),wy=p.y+ty-sink;
   if(plantClear(q[0],q[1],wy+b.yLo,wy+b.yHi,radChk,s)){
    plantSys.add(ci,name,q[0],wy,q[1],r()*PI*2,sc,tintHex);
    return true;
   }
   d+=radChk*.55+1.8;
  }
  return false;
 };
 const LEAF_TINTS=[0xc3d4ab,0xa9c092,0xb6c89a,0x96b184,0xa3b98a,0xd0d6a2,0x8aa67c,0xe6efcf,0xcdd9b4,0xd9c795]; // 深綠佔多數，黃綠與偏暖少數
 const PALM_TINTS=[0xe8efd6,0xcfdcb6,0xdde6c4,0xe6dcb8,0xbccda4];
 const GRASS_TINTS=[0xf3eedb,0xdfe3c2,0xcfd9b0,0xf0e4c4,0xc2cda2];
 const pickTint=arr=>arr[floor(r()*arr.length)];
 // 右側山坡：茂密血桐樹林（近到遠自然放大形成連續樹冠）
 for(let i=0;i<56;i++){
  const s=s0+r()*CL,d0=10+Math.pow(r(),TUNE.plantFarPow)*98;
  if(inShed(s)&&d0<17)continue;
  const sc=lerp(.92,2.6,clamp(d0/80,0,1))*(.84+.38*r());
  putInst(s,d0,1,'macaranga',sc,pickTint(LEAF_TINTS),.55);
 }
 // 右側坡腳與下層林下灌木叢
 for(let i=0;i<32;i++){
  const s=s0+r()*CL,d0=7.4+Math.pow(r(),1.55)*52;
  if(inShed(s)&&d0<14)continue;
  const sc=lerp(.85,1.85,clamp(d0/48,0,1))*(.8+.38*r());
  putInst(s,d0,1,'shrub',sc,pickTint(LEAF_TINTS),.3);
 }
 // 右側檳榔樹群（東海岸標誌性高細剪影）
 const bn=noise(ci*.52,17);
 for(let i=0;i<(bn>.42?8:2);i++){
  const s=s0+r()*CL,d0=9.5+r()*24;
  if(inShed(s)&&d0<16)continue;
  const sc=.82+r()*.52;
  putInst(s,d0,1,'betel',sc,pickTint(PALM_TINTS),.35);
 }
 // 林投（左海岸與右坡腳）
 for(let i=0;i<7;i++){
  const s=s0+r()*CL;if(inShed(s))continue;
  putInst(s,7.6+r()*8.5,-1,'pandanus',.85+r()*.5,pickTint(PALM_TINTS),.28);
 }
 for(let i=0;i<5;i++){
  const s=s0+r()*CL;if(inShed(s))continue;
  putInst(s,7.8+r()*5.5,1,'pandanus',.88+r()*.48,pickTint(PALM_TINTS),.25);
 }
 // 芒草（左護欄邊與右路邊）
 for(let i=0;i<14;i++){
  const s=s0+r()*CL;if(inShed(s))continue;
  putInst(s,6.6+r()*4.5,1,'grass',.82+r()*.36,pickTint(GRASS_TINTS),.15);
 }
 for(let i=0;i<22;i++){
  const s=s0+r()*CL;if(inShed(s))continue;
  putInst(s,6.0+r()*2.6,-1,'grass',.72+r()*.28,pickTint(GRASS_TINTS),.15);
 }
 // 山側路邊：沿路連續的灌木與芒草，高低錯落；分格取點再打散，不會等距排隊
 const inCan=s=>abs(s-CANOPY.s)<CANOPY.half;
 for(let i=0;i<TUNE.plantNearShrub;i++){
  const s=s0+(i+r())*CL/TUNE.plantNearShrub;if(inShed(s))continue;
  const k=r();putInst(s,6.3+k*k*5.5,1,'shrub',lerp(.42,1,r())*(inCan(s)?1.15:1),pickTint(LEAF_TINTS),.28);
 }
 for(let i=0;i<TUNE.plantNearGrass;i++){
  const s=s0+(i+r())*CL/TUNE.plantNearGrass;if(inShed(s))continue;
  const k=r();putInst(s,6.1+k*3.2,1,'grass',.38+k*.34+r()*.22,pickTint(GRASS_TINTS),.14);
 }
 for(let i=0;i<TUNE.plantSeaLow;i++){
  const s=s0+(i+r())*CL/TUNE.plantSeaLow;if(inShed(s))continue;
  putInst(s,6.2+r()*3.6,-1,'grass',.34+r()*.26,pickTint(GRASS_TINTS),.12);
 }
 // 擋土牆藤蔓：貼著牆面，自己檢查（不能走 putInst，會被推離牆面）
 for(let s=s0+r()*.6;s<s0+CL;s+=TUNE.vineGap*(.7+r()*.6)){
  const w=wallH(s),q=r(),sc0=r();
  if(w<1.35||noise(s/13,71)*.75+q*.25>TUNE.vineCover||inShed(s-1)||inShed(s+1)||rampA(s-1.5)>0||rampA(s+1.5)>0||fieldR(s)>.1||wallH(s-1)<1.2||wallH(s+1)<1.2||padAt(s)>.02||lmPad(s,1)>.02)continue;
  if(speedSignList().some(u=>abs(s-u)<2.5))continue;
  if(at(s,P_CHK).k<-1/70){const m=(s-s0)%9;if(signKind(s)==='row'||signKind(s-4)==='row'||signKind(s+4)==='row'||m<2.4||m>6.6)continue} // 不穿過彎道標誌
  if(abs(s-Math.round(s/30)*30)<1.15)continue; // 不蓋住電線桿的黃黑警示
  const sc=min(1.2,w*lerp(.3,.62,sc0)),p=at(s,P_CHK),c=side(p,6.24,1);
  plantSys.add(ci,'vine',c[0],p.y+w+.02,c[1],Math.atan2(-cos(p.h),-sin(p.h)),sc,pickTint(LEAF_TINTS));
 }
 // 樹冠框景：山側密、海側疏，樹冠高度固定在淨空之上，樹幹往下伸進地面
 for(const[sg,gap,d,o]of[[1,6.5,8.2,2],[-1,13,8.4,6]])for(let s=CANOPY.s-CANOPY.half+o;s<=CANOPY.s+CANOPY.half;s+=gap){
  if(s<s0||s>=s0+CL)continue;
  const u=h2(s,sg+83),p=at(s,P_CHK),c=side(p,d+u*.9,sg);
  plantSys.add(ci,'arch',c[0],p.y-.1+h2(s,sg+84)*.9,c[1],(sg>0?PI-p.h:-p.h)+(u-.5)*.5,.96+h2(s,sg+85)*.12,pickTint(LEAF_TINTS));
 }
 // 左側海岸灌木叢
 for(let i=0;i<6;i++){
  const s=s0+r()*CL;if(inShed(s))continue;
  putInst(s,8.4+r()*7.5,-1,'shrub',.72+r()*.48,pickTint(LEAF_TINTS),.3);
 }
 // 椰子樹（左海岸 framing 太平洋＋右坡邊）
 const pn=noise(ci*.45,11);
 for(let i=0;i<(pn>.4?8:2);i++){
  const s=s0+r()*CL;if(inShed(s))continue;
  const isLeft=r()<.38;
  const sc=isLeft?(.88+r()*.36):(.88+r()*.46);
  putInst(s,isLeft?8.4+r()*3.5:8.8+r()*10,isLeft?-1:1,'coconut',sc,pickTint(PALM_TINTS),.38);
 }
 // 階段 5B：田地作物（水稻與鳳梨；近處密、遠處疏並銜接地面著色器，避開田埂／電線桿／站牌／廟／小攤／標誌與路面淨空）
 {
  const RICE_TINTS=[
   [0x5c9646,0x548d3f,0x649d4d,0x589143], // 翠綠（降飽和，與地面稻田色調銜接）
   [0xa3b349,0xadbc50,0x98a942,0xa7b74c], // 抽穗黃綠
   [0xd6b047,0xcca43d,0xdeb952,0xd1aa42]  // 成熟金黃
  ];
  const PINE_TINTS=[0xffffff,0xf5f8ef,0xebf2e4,0xfbf6ea,0xe6eee0];
  const exC=extraAt(ci);
  const cScan=8,bndClear=TUNE.fieldBundWidth*.5+1.15;
  const cropClear=(wx,wz,yMin,yMax,rad,sHint)=>{
   const iA=max(0,floor((sHint-cScan-rsA)/1.5)),iB=min(rCount-1,Math.ceil((sHint+cScan-rsA)/1.5));
   const rLim=rad+2,cx=TUNE.plantClearX,y0=TUNE.plantClearYMin,y1=TUNE.plantClearYMax;
   for(let i=iA;i<=iB;i++){
    const dx=wx-rX[i],dz=wz-rZ[i],ch=rC[i],sh=rS[i];
    const along=dx*sh-dz*ch;
    if(along>rLim||along<-rLim)continue;
    const lat=dx*ch+dz*sh;
    if((lat<0?-lat:lat)-rad<cx&&yMax>rY[i]+y0&&yMin<rY[i]+y1)return false;
   }
   return true;
  };
  const placeCropSide=isLeft=>{
   const sg=isLeft?-1:1;
   // 快速跳過本段完全沒有田地的一側
   if(!(isLeft?(fieldL(s0)>0||fieldL(s0+20)>0||fieldL(s0+40)>0||fieldL(s0+CL)>0):(fieldR(s0)>0||fieldR(s0+20)>0||fieldR(s0+40)>0||fieldR(s0+CL)>0)))return;
   const secMid=fieldSec(s0+CL*.5)||fieldSec(s0+10)||fieldSec(s0+CL-10);
   const soMid=secMid&&(isLeft?secMid.left:secMid.right);
   if(!soMid)return;
   const crop=soMid.crop==='pineapple'?'pineapple':'rice';
   const isTerr=crop==='rice'&&soMid.type==='slope';
   const bBase=plantSys.calcBounds(crop,1);
   const maxD=min(TUNE.cropMaxD,6.3+soMid.w-.9);
   const rows=[];
   if(isTerr){
    // 梯田依平坦階面加密排置（近處兩階 0.95–1.05m 行距，遠處兩階略疏銜接地面），絕不插在草坡或石砌坡壁上
    for(const d of[7.05,8.00,8.95,9.90,10.85,11.80,14.50,15.50,16.55,17.60,18.65,19.65,22.25,24.45,26.65,30.00,33.40])if(d<=maxD)rows.push(d);
   }else{
    const gNear=crop==='rice'?TUNE.riceRowGapNear:TUNE.pineappleRowGapNear;
    const gFar=crop==='rice'?TUNE.riceRowGapFar:TUNE.pineappleRowGapFar;
    const d0=crop==='rice'?TUNE.cropRowMinClear:7.05;
    for(let d=d0;d<=maxD;){
     rows.push(d);
     d+=lerp(gNear,gFar,sm(18,33,d));
    }
   }
   const stNear=crop==='rice'?TUNE.riceClusterStepNear:TUNE.pineappleClusterStepNear;
   const stFar=crop==='rice'?TUNE.riceClusterStepFar:TUNE.pineappleClusterStepFar;
   for(let ri=0;ri<rows.length;ri++){
    const dRow=rows[ri],farT=sm(20,34,dRow);
    const step=lerp(stNear,stFar,farT);
    const phase=((ri*1.17)%1)*step;
    const keepFar=lerp(1,.50,sm(25,35,dRow));
    for(let s=s0+phase;s<s0+CL;s+=step){
     const ss=s+(r()-.5)*.28;
     if(ss<s0+.2||ss>s0+CL-.2)continue;
     const sec=fieldSec(ss);
     const sideObj=sec&&(isLeft?sec.left:sec.right);
     if(!sideObj)continue;
     const f=fieldFade(sec,ss);
     if(f<TUNE.cropFadeStart)continue;
     const fadeKeep=sm(TUNE.cropFadeStart,TUNE.cropFadeFull,f);
     if(r()>fadeKeep*keepFar)continue;
     const rowWEnd=6.3+sideObj.w-.9;
     if(dRow>rowWEnd)continue;
     const info=fieldPlotInfo(ss,isLeft);
     if(info.bundDist<bndClear)continue;
     const d=dRow+(r()-.5)*.14;
     // 避開右側電線桿、站牌、土地公廟／小攤、里程牌
     if(!isLeft){
      const nearPole=Math.round(ss/30)*30;
      if(nearPole>=30&&d<8.1&&abs(ss-nearPole)<1.9&&!inShed(nearPole))continue;
      if(d<8.6&&nearStop(ss,3.0))continue;
      if(exC&&d<10.6&&abs(ss-exC.s)<3.6)continue;
      if(d<7.1&&nearKm(ss,1.6))continue;
      if(d<7.2&&nearDivWarn(ss,1.8))continue;
      if(d<7.2&&nearSpeedSign(ss,1.8))continue;
     }
     if(fProps.some(o=>(o.sg<0)===isLeft&&(o.k==='hut'?abs(ss-o.s)<4.9&&abs(d-o.d)<3.3:abs(ss-o.s)<1.9&&abs(d-o.d)<.95)))continue;
     const p=at(ss,P_CHK);
     if(abs(p.k)>=1/62&&d<7.25)continue;
     const scBase=isLeft
      ?(crop==='rice'?.78+r()*.22:.78+r()*.18)
      :(crop==='rice'?.86+r()*.30:.84+r()*.26);
     const sc=scBase*lerp(.58,1,sm(TUNE.cropFadeStart,TUNE.cropFadeFull+.08,f))*lerp(1,.76,sm(26,35,d));
     const radChk=bBase.r*sc+.04;
     if(d<TUNE.plantClearX+radChk+TUNE.plantMargin)continue;
     const q=side(p,d,sg);
     const ty=sg>0?groundRightY(p,ss,d):leftH(p,ss,d,q);
     const wy=p.y+ty-(crop==='rice'?.02:.03);
     if(dRow<9.2&&!cropClear(q[0],q[1],wy+bBase.yLo*sc,wy+bBase.yHi*sc,radChk,ss))continue;
     const tint=crop==='rice'?pickTint(RICE_TINTS[info.stage]):pickTint(PINE_TINTS);
     const yaw=-p.h+(r()<.5?0:PI);
     plantSys.add(ci,crop,q[0],wy,q[1],yaw,sc,tint);
    }
   }
  };
  placeCropSide(true);
  placeCropSide(false);
 }
 plantSys.flush();
 // 消波塊與礁石（含周圍破浪白沫環與拍打飛沫扇面；依實際岸線 shoreD 與海面 seaD 放置，貼海時壓低高度不接近路面；左側有田時不放置；分向路段隨 leftShift 外移）
 const addSurf=(q,rad,hgt,ph)=>{
  const lx=q[0]-O.x,lz=q[1]-O.z,r0=rad*.65,r1=rad*TUNE.surfRingOuter;
  for(let k=0;k<6;k++){
   const a=k/6*PI*2,b=(k+1)/6*PI*2;
   sfQuad([lx+cos(a)*r0,0,lz+sin(a)*r0],[lx+cos(b)*r0,0,lz+sin(b)*r0],[lx+cos(b)*r1,0,lz+sin(b)*r1],[lx+cos(a)*r1,0,lz+sin(a)*r1],[0,0],[1,0],[1,1],[0,1],ph+k*.18,0);
  }
  for(let k=0;k<2;k++){
   const ang=-.6+k*1.25+ph*.3,dx=-sin(ang)*rad*.85,dz=cos(ang)*rad*.85;
   sfQuad([lx-dx,0,lz-dz],[lx+dx,0,lz+dz],[lx+dx*1.25,hgt,lz+dz*1.25],[lx-dx*1.25,hgt,lz-dz*1.25],[0,0],[1,0],[1,1],[0,1],ph+k*.9,1);
  }
 };
 const seaRise=s=>seaD(max(0,s-200))-seaD(s)>5; // 海面正在變近的路段：遠看時礁石會高過目前海面，不放
 if(noise(ci*.6,21)>.4)for(let i=0;i<16;i++){
  const s=s0+r()*CL;if(fieldL(s)>0||seaRise(s)||abs(s-HARBOR.s)<HARBOR.half+20)continue;
  const p=at(s),sd=seaD(s),sh=shoreD(p,s),low=sm(18,12,sd);
  const d=max(TUNE.tetraMinD+leftShift(s),sh+1+r()*12),q=sideL(p,s,d);
  tetra(g,F(p,0,-sd+lerp(.2+r()*2.4,.1+r()*1.0,low),0,1,q),r,lerp(1.7,1.4,low));
  if(i%2===0)addSurf(q,lerp(1.9,1.55,low),lerp(2.1+r()*1.5,1.4+r()*.8,low),r()*6.28);
 }
 for(let i=0;i<5;i++){
  const s=s0+r()*CL;if(fieldL(s)>0||seaRise(s)||abs(s-HARBOR.s)<HARBOR.half+20)continue;
  const p=at(s),sd=seaD(s),sh=shoreD(p,s),low=sm(18,12,sd);
  const d=max(TUNE.reefMinD+leftShift(s),sh+8+r()*42),q=sideL(p,s,d),z=lerp(1.5+r()*4,1.2+r()*2.1,low);
  g.blob(F(p,0,-sd-.5,r()*6,1,q),0,0,0,z,z*(.5+r()*lerp(.6,.32,low)),z,mix(K.rock2,K.rock,r()*.5),0,.35);
  addSurf(q,z*1.15,lerp(2.4+z*.55,1.5+z*.32,low),r()*6.28);
 }
 // 電線桿與電線（右側有田時底部接到地面，不懸空）
 const poleY=(P,ss,x)=>x>7?rightH(P,ss,x,side(P,x,1))-.3:(fieldR(ss)>0?groundRightY(P,ss,x)-.18:0);
 for(let s=Math.ceil(s0/30)*30;s<s0+CL;s+=30){if(inShed(s)||inShed(s+30)||s<30)continue;const p=at(s),q=at(s+30),xa=poleX(s),xb=poleX(s+30),ya=poleY(p,s,xa),yb=poleY(q,s+30,xb),f=F(p,xa,ya);g.cyl(f,0,0,0,.17,.11,8.6,6,K.conc);g.box(f,0,7.7,0,1.9,.12,.12,K.post);for(let u=0;u<4;u++)g.box(f,0,.6+u*.4,0,.36,.2,.36,u%2?K.blk:K.yel);if(h2(s,1)<.3)g.cyl(f,.42,6,0,.25,.25,.85,7,K.post);
  for(const x of[-.85,.85,0]){let a=null;for(let u=0;u<=6;u++){const t=u/6,X=lerp(p.x+cos(p.h)*(xa+x),q.x+cos(q.h)*(xb+x),t)-O.x,Y=lerp(p.y+ya,q.y+yb,t)+(x?7.85:6.9)-sin(t*PI)*.7-O.y,Z=lerp(p.z+sin(p.h)*(xa+x),q.z+sin(q.h)*(xb+x),t)-O.z;const b=[X,Y,Z];if(a)g.quad(a,b,[X,Y+.035,Z],[a[0],a[1]+.035,a[2]],K.blk);a=b}}}
 // 急彎標誌與反光鏡
 // 台灣的彎道導引標誌：橘黃底、單一黑色粗箭頭，LED 款另有會閃的燈點、太陽能板與控制箱
 const stripePost=(f,z,rr,h)=>{for(let u=0;u<h/.16;u++)g.cyl(f,0,u*.16,z,rr,rr,.16,8,u%2?K.blk:K.yel)};
 const curveSign=(f,d,led_)=>{
  const Y=1.78,z=.036,amb=col('#f59a0c'),led=[3.2,1,.1];
  g.cyl(f,0,-.16,-.06,.045,.045,2.61,8,K.post);stripePost(f,-.06,.05,1.12);
  g.box(f,0,Y-.5,0,.76,1,.05,K.post);
  g.quad(f(-.38,Y-.5,z-.006),f(.38,Y-.5,z-.006),f(.38,Y+.5,z-.006),f(-.38,Y+.5,z-.006),amb);
  for(const u of[-1,1])g.quad(f(-.31*d,Y+.45*u,z),f(.03*d,Y+.45*u,z),f(.33*d,Y,z),f(-.01*d,Y,z),K.blk);
  if(!led_)return; // 只有部分彎道是 LED 款
  for(let k=-4;k<=4;k++){const y=Y+k*.09,x=(.16-abs(k)*.0745)*d,q=.026;g.quad(f(x-q,y-q,z+.006),f(x+q,y-q,z+.006),f(x+q,y+q,z+.006),f(x-q,y+q,z+.006),led)}
  g.quad(f(-.27,2.4,.14),f(.27,2.4,.14),f(.27,2.56,-.2),f(-.27,2.56,-.2),K.blk);
  g.box(f,0,1.06,0,.44,.17,.12,K.blk);
 };
 for(let i=0;i<n;i+=3){const s=s0+i*DS,p=at(s);if(abs(p.k)<1/62||inShed(s)||(p.k<0&&(ditchAt(s)||rampA(s-2)>0||rampA(s+2)>0)))continue;const o=p.k>0?-5.35-leftShift(s):5.45,f=F(p,o,0,p.k>0?-.32:.32),d=p.k>0?1:-1;
  if(signKind(s)==='row'){ // 6 面並排，正對來車
   if(i%9===0)for(let j=0;j<6;j++){const u=s+j*1.6;if(!inShed(u)&&!(d<0&&(ditchAt(u)||rampA(u)>0)))curveSign(F(at(u),d>0?-5.5-leftShift(u):5.5,0,-d*.42),d,false)}
  }else curveSign(f,d,signKind(s)==='led');
  if(i%9===0&&signKind(s)!=='row'&&h2(s,3)<.5){const m=F(p,p.k>0?-5.5-leftShift(s):5.6,0,p.k>0?.7:-.7);g.cyl(m,0,-.16,-.15,.06,.06,3.06,6,K.org);const c=[];for(let u=0;u<14;u++)c.push([cos(u/14*2*PI),sin(u/14*2*PI)]);for(let u=0;u<14;u++){const a=c[u],b=c[(u+1)%14];g.tri(m(a[0]*.52,2.7+a[1]*.52,.02),m(b[0]*.52,2.7+b[1]*.52,.02),m(0,2.7,.02),K.org);g.tri(m(a[0]*.42,2.7+a[1]*.42,.06),m(b[0]*.42,2.7+b[1]*.42,.06),m(0,2.7,.14),col('#a9c4d8'))}}}
 // 路邊小物：土地公廟、小攤（基座依地形墊高並向下延伸，避免懸空或埋進土裡）
 const setProp=(k,s,x,y,yaw,sc=1)=>{const p=at(s,P_CHK),a=min(abs(x),11),b=abs(x)-a,q=x<0?-1:1;propSys.add(ci,k,p.x+q*(cos(p.h)*a+b),p.y+y,p.z+q*sin(p.h)*a,-(p.h+yaw),sc)};
 if(exP){
  const sx=exP.s,px=at(sx),ys=[5.8,7.3,8.8].map(d=>groundRightY(px,sx,d)),pySh=max(...ys)+.02,pySt=pySh,botSh=min(-.2,min(...ys)-pySh-.35),botSt=botSh;
  if(exP.k==='shrine'&&propSys.on){g.box(F(px,7.5,pySh,PI/2-.3),.3,botSh,0,4.1,.02-botSh,2.7,K.conc);setProp('shrine',sx,7.5,pySh,PI/2-.3)}
  else if(exP.k==='shrine'){const f=F(px,7.3,pySh,PI/2-.25);g.box(f,0,botSh,0,3.4,.15-botSh,2.8,K.conc);g.box(f,0,.15,-.3,2,1.5,1.5,K.red);g.box(f,0,.35,.46,.8,1,.05,K.blk);g.box(f,-.82,.15,.75,.16,1.5,.16,K.tile);g.box(f,.82,.15,.75,.16,1.5,.16,K.tile);g.box(f,0,1.65,0,3,.6,2.5,K.org,.72,.2);for(const e of[-1,1]){g.tri(f(e*1.05,2.2,0),f(e*1.75,2.75,0),f(e*1.05,2.4,.12),K.yel);g.blob(f,e*1.25,1.35,1.1,.2,.26,.2,mul(K.red,2.4),1,0)}g.box(f,0,2.24,0,2.1,.14,.18,K.yel)}
  else{const f=F(px,7.2,pySt,PI/2-.35);g.box(f,0,botSt,0,4,.1-botSt,3,K.conc);g.box(f,0,.1,.7,2.8,.95,.7,K.white);g.box(f,0,1.05,.7,3,.08,.9,K.blue);for(const a of[-1.6,1.6])for(const b of[-1,1.2])g.cyl(f,a,0,b,.05,.05,2.5,5,K.post);for(let u=0;u<8;u++)g.quad(f(-1.9+u*.475,2.75,-1.2),f(-1.425+u*.475,2.75,-1.2),f(-1.425+u*.475,2.35,1.6),f(-1.9+u*.475,2.35,1.6),u%2?K.white:K.blue);for(let u=0;u<7;u++)g.blob(f,-1.1+u*.36,1.25,.7,.17,.17,.17,mul(K.g3,1.1),1,0);
   const b=board('',256,96,(c,w,h)=>{c.fillStyle='#d3222a';c.fillRect(0,0,w,h);c.fillStyle='#fff6d0';c.textAlign='center';c.font='900 68px '+FT;c.fillText(STALL[ci%3],w/2,72)}),q=f(0,3.05,1.3);b.position.set(...q);b.scale.set(2.6,.95,1);b.rotation.y=-(px.h+PI/2-.35);b.userData.own=1;grp.add(b)}}
 // 地標與觀光指示牌
 for(const o of LANDMARKS){
  if(o.s>=s0&&o.s<s0+CL&&o.k!=='road'&&o.k!=='view'&&lmSys.on){
   if(o.k==='bridge')lmSys.placeBridge(ci,o);
   else{
    const p=at(o.s),d=(o.k==='tropic'?11.4:14.6)+(o.side<0?leftShift(o.s):0),yaw=o.side*(PI/2-(o.k==='tropic'?.38:.07)),hw=o.k==='tropic'?3.9:9.6,hd=o.k==='tropic'?3.4:6.7;
    const gy=(s,dd)=>{const P=at(s,{});return P.y-p.y+(o.side<0?groundLeftY(P,s,dd):groundRightY(P,s,dd))};
    const ys=[-hw,0,hw].flatMap(a=>[-hd,0,hd].map(b=>gy(o.s+a,max(6.4,d+b)))),y=max(...ys)+.02,bot=min(...ys)-y-.5,q=o.side<0?sideL(p,o.s,d):side(p,d,o.side);
    g.box(F(p,0,y,yaw,1,q),0,bot,0,hw*2,.03-bot,hd*2,K.conc2);
    lmSys.place(ci,o.k,q[0],p.y+y,q[1],-(p.h+yaw),1);
   }
  }
  // 棕色觀光指示牌：地標前約 105 公尺，避開電線桿、站牌、滑壁、水溝與隧道
  const s=lmSignS(o);
  if(s>=s0&&s<s0+CL){
   const p=at(s),f=F(p,6.4),b=board('',512,230,(c,w,h)=>{c.fillStyle='#6b3f1d';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(11,11,w-22,h-22);c.fillStyle='#fff';c.textAlign='center';c.font='800 74px '+FT;c.fillText(o.n,w/2,105,w-50);c.font='600 48px '+FT;c.fillText(`台11線 ${o.km}　前方`,w/2,186,w-50)});
   for(const ox of[-.9,.9]){const bot=min(0,groundRightY(p,s,6.4+ox)-.25);g.cyl(f,ox,bot,0,.06,.06,3.4-bot,6,K.post)}
   b.position.set(...f(0,2.95,.07));b.scale.set(2.9,1.3,1);b.rotation.y=-p.h;b.userData.own=1;grp.add(b);
  }
 }
 vilSys.build(ci,s0,g,grp,F,O);
 // 田間的工寮與稻草人
 for(const o of fProps){
  if(o.s<s0||o.s>=s0+CL)continue;
  const p=at(o.s),gy=(s,d)=>{const P=at(s,{});return P.y-p.y+(o.sg<0?groundLeftY(P,s,d):groundRightY(P,s,d))};
  if(o.k==='hut'){
   const ys=[-2.6,0,2.6].flatMap(a=>[-2,0,2].map(b=>gy(o.s+a,o.d+b))),y=max(...ys)+.03,bot=min(...ys)-y-.3;
   const a=min(o.d,11),b=o.d-a;g.box(F(p,0,y,o.yaw,1,[p.x+o.sg*(cos(p.h)*a+b),p.z+o.sg*sin(p.h)*a]),0,bot,0,5,.03-bot,4,K.conc2);
   setProp('hut',o.s,o.sg*o.d,y,o.yaw);
  }else setProp('scare',o.s,o.sg*o.d,gy(o.s,o.d)-.03,o.yaw,o.sc);
 }
 propSys.flush();
 // 滑壁入口牌
 {const q=sect(s0+1);for(const z of[q,sect(s0+CL-1)]){if(z.type!=='ramp'||z.a<s0||z.a>=s0+CL)continue;
  const f=F(at(z.a),5.35),b=board('',256,160,(c,w,h)=>{c.fillStyle='#1c4fa0';c.fillRect(0,0,w,h);c.strokeStyle='#fff';c.lineWidth=7;c.strokeRect(8,8,w-16,h-16);c.lineWidth=13;c.beginPath();c.moveTo(28,118);c.quadraticCurveTo(82,118,92,46);c.stroke();c.fillStyle='#fff';c.beginPath();c.moveTo(70,58);c.lineTo(114,58);c.lineTo(94,22);c.fill();c.textAlign='center';c.font='900 56px '+FT;c.fillText('滑壁',178,100)}),t=f(0,1.75,.05);
  g.cyl(f,0,0,0,.05,.05,1.5,6,K.post);b.position.set(...t);b.scale.set(1.25,.78,1);b.rotation.y=-at(z.a).h;b.userData.own=1;grp.add(b);if(z===q&&q===sect(s0+CL-1))break}}
 // 階段 7A：分向漸變前警告標誌（車道縮減；白底紅邊正三角形＋黑色箭頭／縮減圖樣）
 for(const ws of divWarnSigns()){
  if(ws.s<s0||ws.s>=s0+CL)continue;
  const p=at(ws.s),f=F(p,5.5);
  const b=board('',256,228,(c,w,h)=>{
   c.clearRect(0,0,w,h);
   c.beginPath();c.moveTo(128,16);c.lineTo(240,210);c.lineTo(16,210);c.closePath();
   c.fillStyle='#f6f5f0';c.fill();
   c.lineJoin='round';c.lineWidth=20;c.strokeStyle='#cc1f1a';c.stroke();
   c.fillStyle='#151618';c.strokeStyle='#151618';
    // 車道縮減（警 34）：左側車道併入右側車道
    c.lineCap='butt';c.lineJoin='miter';c.lineWidth=12;
    c.beginPath();c.moveTo(158,192);c.lineTo(158,92);c.stroke();
    c.beginPath();c.moveTo(96,192);c.lineTo(96,154);c.lineTo(122,124);c.lineTo(122,92);c.stroke();
    c.fillRect(123,174,7,18);c.fillRect(123,146,7,18);
  });
  b.material.alphaTest=.5;
  const bot=min(-.18,groundRightY(p,ws.s,5.5)-.25);
  g.cyl(f,0,bot,-.03,.045,.045,2.5-bot,8,K.post);stripePost(f,-.03,.05,.96);
  b.position.set(...f(0,2.38,.05));b.scale.set(1.18,1.05,1);b.rotation.y=-p.h;b.userData.own=1;grp.add(b);
 }
 // 路面標字：同一區塊併成一個 mesh，沿路面彎曲貼合；共用材質不標 userData.own
 {
  const P=[],N=[],U_=[],I=[],hY=(x,s)=>{if(x>=-ROADW)return .05*(1-abs(x)/ROADW);const w=TUNE.divShift*divA(s);return w>.1?.05*max(0,1-abs(x+ROADW+w/2)/(w/2)):0};
  for(const o of roadTexts()){
   if(o.s<s0||o.s>=s0+CL)continue;
   const n=max(2,Math.ceil(o.len/1.6)),[u0,v0,u1,v1]=RT_CELL[o.cell],b=P.length/3;
   for(let i=0;i<=n;i++){
    const t=i/n,s=o.s+t*o.len,p=at(s),v=lerp(v0,v1,o.dir>0?t:1-t);
    for(const e of[-1,0,1]){const x=o.x+e*o.w/2;P.push(p.x+cos(p.h)*x-O.x,p.y+hY(x,s)+.014-O.y,p.z+sin(p.h)*x-O.z);N.push(0,1,0);U_.push(lerp(u0,u1,o.dir>0?(e+1)/2:(1-e)/2),v)}
    if(i<n)for(const a of[0,1]){const k=b+i*3+a;I.push(k,k+1,k+4,k,k+4,k+3)}
   }
  }
  if(I.length){
   const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(P,3));q.setAttribute('normal',new T.Float32BufferAttribute(N,3));q.setAttribute('uv',new T.Float32BufferAttribute(U_,2));q.setIndex(I);
   const m=new T.Mesh(q,getRoadTextMat());m.receiveShadow=true;m.renderOrder=1;grp.add(m);
  }
 }
 // 階段 8B：最高速限標誌（白底紅邊黑字圓牌、單支灰桿；共用材質不標 userData.own）
 for(const ss of speedSignList()){
  if(ss.s<s0||ss.s>=s0+CL)continue;
  const p=at(ss.s),d=TUNE.speedSignD,f=F(p,d),dia=TUNE.speedSignDia,cy=TUNE.speedSignY;
  const bot=min(-.18,groundRightY(p,ss.s,d)-.25);
  g.cyl(f,0,bot,-.03,.042,.042,cy-bot,8,K.post);
  const b=new T.Mesh(new T.PlaneGeometry(dia,dia),getSpeedSignMat(ss.v));
  b.position.set(...f(0,cy,.04));b.rotation.y=-p.h;grp.add(b);
 }
 // 省道里程牌：盾形路線編號＋綠底真實里程，每 500 公尺一面（另含 9K 誤寫 6K 與三仙台 111K 特別牌）
 const drawKmPost=(s,label)=>{
  const p=at(s),f=F(p,5.5),b=board('',200,310,(c,w,h)=>{
   c.clearRect(0,0,w,h);const sh=(q,k)=>{c.fillStyle=k;c.beginPath();c.moveTo(38+q,14+q);c.quadraticCurveTo(100,4+q,162-q,14+q);c.quadraticCurveTo(184-q,96,100,150-q*1.3);c.quadraticCurveTo(16+q,96,38+q,14+q);c.fill()};
   sh(0,'#1c4fa0');sh(6,'#fff');sh(12,'#1c4fa0');c.fillStyle='#fff';c.textAlign='center';c.font='800 74px '+FT;c.fillText('11',100,100);
   c.fillStyle='#fff';c.fillRect(8,160,184,92);c.fillStyle='#0b7a4b';c.fillRect(13,165,174,82);c.fillStyle='#fff';c.font='800 74px '+FT;c.fillText(String(label),100,232,160);
   c.fillStyle='#1c4fa0';c.fillRect(8,258,184,46);c.fillStyle='#fff';c.font='700 28px '+FT;c.fillText('道路維修專線',100,291)}),q=f(0,2.25,.05);
  b.material.alphaTest=.5;const bot=min(-.18,groundRightY(p,s,5.5)-.25);g.cyl(f,0,bot,-.03,.045,.045,2.7-bot,8,K.post);stripePost(f,-.03,.05,.96);
  b.position.set(...q);b.scale.set(.72,1.12,1);b.rotation.y=-p.h;b.userData.own=1;grp.add(b);
 };
 for(let i=max(0,floor((s0-KM_OFF-54)/KM_STEP));i*KM_STEP+KM_OFF<s0+CL;i++){
  const kp=kmPostAt(i);if(!kp||kp.s<s0||kp.s>=s0+CL)continue;
  drawKmPost(kp.s,kp.label);
 }
 for(const sp of SPECIAL_KM)if(sp.s>=s0&&sp.s<s0+CL)drawKmPost(sp.s,sp.label);
 // 站牌（兩根支柱底部各自延伸至實際地面以下，平地田不懸空、緩坡田牌面不埋土）
 for(let i=0;i<ROUTE.length;i++){const s=ROUTE[i].s;if(s<s0||s>=s0+CL)continue;const p=at(s),f=F(p,6.5),b=stopSign(i),q=f(0,3.7,.08);
  for(const ox of[-1.1,1.1]){const bot=min(0,groundRightY(p,s,6.5+ox)-.25);g.cyl(f,ox,bot,0,.07,.07,4.6-bot,6,K.post)}
  b.position.set(...q);b.scale.set(3.4,2,1);b.rotation.y=-p.h;b.userData.own=1;grp.add(b)}
 if(sfP.length){
  const sfGeo=new T.BufferGeometry();
  sfGeo.setAttribute('position',new T.Float32BufferAttribute(sfP,3));
  sfGeo.setAttribute('uv',new T.Float32BufferAttribute(sfU,2));
  sfGeo.setAttribute('aPhase',new T.Float32BufferAttribute(sfPh,1));
  sfGeo.setAttribute('aKind',new T.Float32BufferAttribute(sfKd,1));
  const sfMesh=new T.Mesh(sfGeo,M.surf);sfMesh.renderOrder=3;sfMesh.frustumCulled=false;grp.add(sfMesh);
 }
 const m=new T.Mesh(g.make(),M.world);m.castShadow=m.receiveShadow=true;grp.add(m);scene.add(grp);chunks.set(ci,grp);
 grp.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false});
}
function drop(ci){const g=chunks.get(ci);if(g){scene.remove(g);g.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.userData.own){o.material.map.dispose();o.material.dispose()}}})}chunks.delete(ci);plantSys.dropChunk(ci);propSys.drop(ci);lmSys.drop(ci);vilSys.drop(ci)}
function stream(s,all){const c=floor(s/CL),a=max(0,c-1),b=c+10;for(const k of[...chunks.keys()])if(k<a||k>b)drop(k);for(let k=a;k<=b;k++)if(!chunks.has(k)){buildChunk(k);if(!all)return}}

/* ---------- 車輛 ---------- */
const BIKE_SPECS=[
 // 跑車型（3 種配色）
 {style:'sport',hw:.4,hl:1.08,body:'#d42c24',trim:'#f0eee8',seat:'#1d1f24',pipe:'#bfc5cb',jacket:'#222a38',jTrim:'#e03a2f',pant:'#1d2026',hel:'#f2f0ea',hTrim:'#d42c24'},
 {style:'sport',hw:.4,hl:1.08,body:'#1e64cc',trim:'#f0eee8',seat:'#1d1f24',pipe:'#d2a84a',jacket:'#2c313a',jTrim:'#3582f0',pant:'#1c2028',hel:'#1b222c',hTrim:'#3582f0'},
 {style:'sport',hw:.4,hl:1.08,body:'#1f8f54',trim:'#1e2024',seat:'#1d1f24',pipe:'#bfc5cb',jacket:'#ecebe6',jTrim:'#1f8f54',pant:'#1f2228',hel:'#f2c630',hTrim:'#1d2024'},
 // 美式嬉皮車型（3 種配色）
 {style:'cruiser',hw:.44,hl:1.18,body:'#24262b',trim:'#cfd4d8',seat:'#3a2519',pipe:'#d8dde2',jacket:'#694127',jTrim:'#3a2519',pant:'#2f476e',hel:'#f0ede6',hTrim:'#b52b22'},
 {style:'cruiser',hw:.44,hl:1.18,body:'#7d222c',trim:'#e8dfcc',seat:'#1f1c1a',pipe:'#d8dde2',jacket:'#222328',jTrim:'#7d222c',pant:'#2a374e',hel:'#26282c',hTrim:'#c9a252'},
 {style:'cruiser',hw:.44,hl:1.18,body:'#236a78',trim:'#d5dce0',seat:'#4c2e1c',pipe:'#d8dde2',jacket:'#8f7450',jTrim:'#4c2e1c',pant:'#2d4568',hel:'#e67a2e',hTrim:'#f0ede6'}
];
const BIKE_VARS=[];
const bikePool=[];
let bikePacks=[],nextBikeS=850,nextGroupId=1;

const wheelGeoCache=new Map();
function makeWheelGeo(r,w,rimCol){
 const key=`${r.toFixed(3)}_${w.toFixed(3)}_${rimCol[0].toFixed(2)}`;
 if(wheelGeoCache.has(key))return wheelGeoCache.get(key);
 const g=new Geo(),N=14,tire=col('#1b1d20'),sideK=col('#26282e'),hub=col('#3d424a');
 const hw=w*.5,rRim=r*.64,rHub=r*.24,bevel=min(w*.16,r*.12);
 const pt=(a,X,rad)=>[X,sin(a)*rad,cos(a)*rad];
 for(let i=0;i<N;i++){
  const a=i/N*2*PI,b=(i+1)/N*2*PI;
  // 胎面與胎肩倒角
  g.quad(pt(a,-hw+bevel,r),pt(b,-hw+bevel,r),pt(b,hw-bevel,r),pt(a,hw-bevel,r),tire);
  g.quad(pt(a,-hw,r-bevel*.6),pt(b,-hw,r-bevel*.6),pt(b,-hw+bevel,r),pt(a,-hw+bevel,r),sideK);
  g.quad(pt(a,hw-bevel,r),pt(b,hw-bevel,r),pt(b,hw,r-bevel*.6),pt(a,hw,r-bevel*.6),sideK);
  // 胎壁
  g.quad(pt(a,-hw,rRim),pt(b,-hw,rRim),pt(b,-hw,r-bevel*.6),pt(a,-hw,r-bevel*.6),sideK);
  g.quad(pt(a,hw,r-bevel*.6),pt(b,hw,r-bevel*.6),pt(b,hw,rRim),pt(a,hw,rRim),sideK);
  // 內凹輪框外環
  const rimInL=-hw+bevel*.7,rimInR=hw-bevel*.7;
  g.quad(pt(a,-hw,rRim),pt(b,-hw,rRim),pt(b,rimInL,rRim*.92),pt(a,rimInL,rRim*.92),rimCol);
  g.quad(pt(a,rimInR,rRim*.92),pt(b,rimInR,rRim*.92),pt(b,hw,rRim),pt(a,hw,rRim),rimCol);
  // 輪框背板（深色煞車碟底）
  g.tri([rimInL,0,0],pt(b,rimInL,rRim*.92),pt(a,rimInL,rRim*.92),hub);
  g.tri([rimInR,0,0],pt(a,rimInR,rRim*.92),pt(b,rimInR,rRim*.92),hub);
 }
 // 5 輻合金輪輻（兩側皆有，轉動時清晰可見）
 for(let s=0;s<5;s++){
  const a=s/5*2*PI,da=.16;
  const xL=-hw+bevel*.25,xR=hw-bevel*.25;
  g.quad(pt(a-da,xL,rHub),pt(a+da,xL,rHub),pt(a+da*.65,xL,rRim*.95),pt(a-da*.65,xL,rRim*.95),mul(rimCol,1.08));
  g.quad(pt(a+da,xR,rHub),pt(a-da,xR,rHub),pt(a-da*.65,xR,rRim*.95),pt(a+da*.65,xR,rRim*.95),mul(rimCol,1.08));
 }
 // 中心軸蓋
 for(let i=0;i<7;i++){
  const a=i/7*2*PI,b=(i+1)/7*2*PI;
  const xL=-hw+bevel*.12,xR=hw-bevel*.12;
  g.tri([xL,0,0],pt(b,xL,rHub),pt(a,xL,rHub),mul(rimCol,1.15));
  g.tri([xR,0,0],pt(a,xR,rHub),pt(b,xR,rHub),mul(rimCol,1.15));
 }
 const geo=g.make();
 wheelGeoCache.set(key,geo);
 return geo;
}

function makeGlassMat(){
 const u={uTop:U.top,uHor:U.hor,uSun:U.sun,uSunC:U.sunC,uFogA:U.fogA,uFogB:U.fogB,uDen:U.den,uReflK:{value:TUNE.glassBaseTint},uFMin:{value:TUNE.glassFresMin},uFRng:{value:TUNE.glassFresRange}};
 return new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:u,
  vertexShader:'varying vec3 vWp;varying vec3 vWn;void main(){vec4 wp=modelMatrix*vec4(position,1.);vWp=wp.xyz;vWn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*wp;}',
  fragmentShader:SKY+`\nuniform vec3 uFogA,uFogB;uniform float uDen,uReflK,uFMin,uFRng;varying vec3 vWp;varying vec3 vWn;
   vec3 hazeG(vec3 c,vec3 d,float l){float f=1.-exp(-pow(l*uDen,1.7));float s=max(dot(normalize(d*vec3(1.,.6,1.)),uSun),0.);return mix(c,mix(uFogA,uFogB,pow(s,3.)),f);}
   void main(){
    vec3 d=vWp-cameraPosition;float l=length(d);d/=max(l,.0001);
    vec3 n=normalize(gl_FrontFacing?vWn:-vWn);
    float ndv=max(dot(-d,n),0.);
    // 限制掠射角反射上限，讓側窗在三個時段都一眼看得出是深色玻璃而非灰米色牆
    float fres=uFMin+uFRng*pow(1.-ndv,2.8);
    vec3 r=reflect(d,n);
    vec3 rSky=normalize(vec3(r.x,max(r.y*1.2+.24,.22),r.z));
    vec3 rawSky=sky(rSky);
    vec3 refl=mix(rawSky,rawSky*vec3(.62,.78,1.05),.52)*uReflK;
    // 細長斜向玻璃光帶，強化曲面／平面玻璃辨識度
    float band=smoothstep(.42,.62,sin(vWp.x*3.2+vWp.y*5.4-vWp.z*1.7))*.10*pow(1.-ndv,.6);
    float s=max(dot(normalize(vec3(r.x,max(r.y,.05),r.z)),uSun),0.);
    refl+=uSunC*(pow(s,140.)*2.6+pow(s,26.)*.22);
    vec3 base=vec3(.008,.017,.034);
    vec3 c=mix(base,refl,clamp(fres,0.,.48))+vec3(.32,.46,.68)*band;
    c=hazeG(c,d,l);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}

function buildBikeVariant(sp){
 const isSport=sp.style==='sport';
 const bCol=col(sp.body),tCol=col(sp.trim),sCol=col(sp.seat),pCol=col(sp.pipe);
 const jCol=col(sp.jacket),jtCol=col(sp.jTrim),ptCol=col(sp.pant),hCol=col(sp.hel),htCol=col(sp.hTrim);
 const skin=col('#d99a72'),chrome=col('#d4dadf'),rimCol=col('#b6bec6'),head=[3,2.7,2];
 const g=new Geo(),gl=new Geo(),f=idf;
 let headPos,armLPos,tailGeo,wheels;
 if(isSport){
  // 跑車型：獨立旋轉前後輪（含合金輪框）、倒角整流罩、天空反射風鏡、後照鏡
  wheels=[[0,.29,-.76,.29,.13,rimCol],[0,.31,.74,.31,.19,rimCol]];
  for(const x of[-.11,.11])g.cyl(f,x,.29,-.74,.032,.034,.56,7,chrome,0,.24);
  g.chamferBox(f,0,.53,-.74,.2,.065,.36,bCol,.02,.85,.8);
  // 倒角主車架、雕塑油箱、全罩側殼
  g.chamferBox(f,0,.38,-.02,.34,.36,1.02,bCol,.05,.9,.92);
  g.chamferBox(f,0,.74,-.16,.4,.26,.54,bCol,.07,.78,.82);
  g.chamferBox(f,0,.52,-.22,.44,.22,.62,tCol,.045,.85,.78);
  // 引擎下擾流與上揚排氣管
  g.chamferBox(f,0,.23,-.02,.3,.18,.68,K.blk,.03);
  g.cyl(f,.22,.34,.22,.038,.056,.68,8,pCol,.02,0);
  // 整流罩車頭與天空反射氣泡風鏡
  g.chamferBox(f,0,.64,-.66,.46,.32,.4,bCol,.06,.8,.66);
  gl.chamferBox(f,0,.91,-.58,.32,.21,.34,K.glass,.04,.6,.45);
  // 雙頭燈
  g.box(f,-.11,.74,-.87,.14,.1,.04,head);g.box(f,.11,.74,-.87,.14,.1,.04,head);
  // 分離式把手與後照鏡（含鏡面）
  g.box(f,0,.9,-.44,.64,.042,.042,K.blk);
  for(const s of[-1,1]){
   g.cyl(f,s*.24,.92,-.55,.016,.016,.14,5,K.blk,s*.08,-.02);
   g.chamferBox(f,s*.33,1.04,-.58,.11,.06,.042,bCol,.012);
   gl.box(f,s*.33,1.05,-.558,.085,.042,.01,K.glass);
  }
  // 階梯座墊、倒角上揚尾殼、後土除、無字空白車牌
  g.chamferBox(f,0,.75,.36,.29,.09,.44,sCol,.02,.88,.9);
  g.chamferBox(f,0,.79,.76,.28,.16,.48,bCol,.04,.7,.52);
  g.box(f,0,.58,1.02,.18,.2,.05,K.blk);
  g.box(f,0,.55,1.05,.22,.11,.02,K.white);
  // 細緻騎士（圓潤肩背、腿部與護具）
  g.chamferBox(f,0,.83,.26,.4,.21,.34,ptCol,.05,.9,.9);
  for(const s of[-1,1]){
   g.chamferBox(f,s*.18,.67,.06,.14,.18,.44,ptCol,.035);
   g.blob(f,s*.19,.66,-.14,.08,.08,.08,K.blk,0,0);
   g.chamferBox(f,s*.2,.38,.26,.12,.38,.16,ptCol,.03);
   g.chamferBox(f,s*.2,.31,.34,.13,.1,.22,K.blk,.025);
  }
  g.chamferBox(f,0,.96,.04,.4,.52,.28,jCol,.07,.9,.86);
  g.chamferBox(f,0,1.02,.19,.24,.34,.08,jtCol,.025,.8,.65);
  for(const s of[-1,1])g.blob(f,s*.22,1.28,.02,.095,.085,.095,jCol,1,0);
  // 右手固定握把
  g.chamferBox(f,.26,1.06,-.18,.11,.12,.5,jCol,.03);
  g.blob(f,.29,.93,-.43,.06,.055,.06,K.blk,0,0);
  headPos=[0,1.43,-.14];
  armLPos=[-.24,1.22,.02];
  const tg=new Geo();tg.box(f,0,.85,1.01,.22,.085,.045,K.white);tailGeo=tg.make();
 }else{
  // 美式嬉皮車型：獨立旋轉前後輪、長傾角鍍鉻前叉、水滴油箱、馬鞍袋、雙排氣管
  wheels=[[0,.32,-.86,.32,.12,chrome],[0,.32,.78,.32,.21,chrome]];
  for(const x of[-.11,.11])g.cyl(f,x,.32,-.86,.032,.034,.74,8,chrome,0,.44);
  g.chamferBox(f,0,.58,-.84,.18,.08,.38,bCol,.025,.85,.8);
  // V 型雙缸引擎與鍍鉻空濾
  g.chamferBox(f,0,.28,-.14,.32,.36,.72,K.blk,.04);
  g.cyl(f,0,.42,-.2,.12,.11,.32,8,chrome,0,-.12);
  g.cyl(f,0,.42,-.06,.12,.11,.32,8,chrome,0,.14);
  g.cyl(f,.19,.46,-.12,.09,.09,.07,9,chrome);
  // 倒角水滴油箱、後土除、馬鞍袋
  g.chamferBox(f,0,.64,-.2,.42,.26,.58,bCol,.075,.76,.74);
  g.chamferBox(f,0,.68,-.22,.43,.09,.44,tCol,.025,.7,.7);
  g.chamferBox(f,0,.52,.78,.3,.2,.62,bCol,.05,.86,.86);
  for(const s of[-1,1]){
   g.chamferBox(f,s*.31,.42,.66,.18,.3,.48,sCol,.035,.9,.92);
   g.box(f,s*.31,.58,.66,.19,.04,.5,chrome);
   g.cyl(f,s*.24,.24,.04,.04,.042,.98,8,pCol,0,0);
   g.cyl(f,s*.24,.34,.12,.038,.04,.86,8,pCol,0,0);
  }
  // 圓形鍍鉻頭燈
  g.cyl(f,0,.78,-.74,.11,.12,.12,10,chrome);
  g.box(f,0,.78,-.8,.14,.14,.04,head);
  // 高寬把手與鍍鉻後照鏡
  g.cyl(f,-.14,.94,-.46,.02,.02,.24,6,chrome,-.18,.12);
  g.cyl(f,.14,.94,-.46,.02,.02,.24,6,chrome,.18,.12);
  g.box(f,0,1.16,-.32,.76,.042,.042,chrome);
  for(const s of[-1,1]){
   g.cyl(f,s*.34,1.18,-.33,.014,.014,.08,5,chrome,s*.04,-.02);
   g.chamferBox(f,s*.39,1.25,-.36,.09,.075,.03,chrome,.012);
   gl.box(f,s*.39,1.255,-.342,.072,.055,.01,K.glass);
  }
  // 低座墊、後座靠背、無字空白車牌
  g.chamferBox(f,0,.54,.24,.36,.1,.52,sCol,.025,.85,.88);
  g.chamferBox(f,0,.6,.7,.28,.12,.38,sCol,.025,.85,.85);
  for(const s of[-1,1])g.cyl(f,s*.1,.66,.88,.018,.018,.48,6,chrome,0,.04);
  g.chamferBox(f,0,1.02,.92,.22,.16,.07,sCol,.02);
  g.box(f,0,.54,1.11,.22,.12,.02,K.white);
  // 細緻騎士（後仰放鬆坐姿）
  g.chamferBox(f,0,.64,.24,.44,.22,.32,ptCol,.05,.9,.9);
  for(const s of[-1,1]){
   g.chamferBox(f,s*.2,.58,-.08,.15,.16,.52,ptCol,.035);
   g.chamferBox(f,s*.22,.3,-.36,.13,.38,.16,ptCol,.03);
   g.chamferBox(f,s*.22,.24,-.48,.14,.11,.24,sCol,.025);
  }
  g.chamferBox(f,0,.78,.28,.44,.58,.29,jCol,.075,.88,.85);
  g.chamferBox(f,0,.84,.42,.26,.34,.06,jtCol,.02,.8,.7);
  for(const s of[-1,1])g.blob(f,s*.24,1.26,.26,.1,.09,.1,jCol,1,0);
  // 右手固定握高把手
  g.chamferBox(f,.3,1.1,-.02,.11,.12,.56,jCol,.03);
  g.blob(f,.34,1.16,-.32,.06,.06,.06,K.blk,0,0);
  headPos=[0,1.4,.28];
  armLPos=[-.26,1.2,.24];
  const tg=new Geo();tg.box(f,0,.66,1.1,.2,.09,.05,K.white);tailGeo=tg.make();
 }
 // 獨立頭部幾何（含天空反射安全帽鏡片）
 const hg=new Geo(),hgl=new Geo();
 hg.blob(f,0,.1,0,.16,.17,.18,skin,1,0);
 if(isSport){
  hg.blob(f,0,.13,.02,.19,.185,.22,hCol,1,0);
  hg.chamferBox(f,0,.18,.12,.14,.09,.2,htCol,.02,.8,.6);
  hgl.chamferBox(f,0,.09,-.165,.25,.1,.07,K.glass,.02);
 }else{
  hg.blob(f,0,.18,.02,.195,.135,.21,hCol,1,0);
  hg.chamferBox(f,0,.22,.02,.21,.05,.24,htCol,.015);
  hgl.chamferBox(f,0,.09,-.16,.23,.065,.05,K.glass,.015);
 }
 // 獨立左臂幾何（揮手時繞肩旋轉）
 const ag=new Geo();
 if(isSport){
  ag.chamferBox(f,-.03,-.2,-.2,.11,.12,.48,jCol,.03);
  ag.blob(f,-.05,-.28,-.45,.058,.052,.058,K.blk,0,0);
 }else{
  ag.chamferBox(f,-.06,-.08,-.28,.11,.12,.56,jCol,.03);
  ag.blob(f,-.08,-.04,-.56,.06,.058,.06,K.blk,0,0);
 }
 return{style:sp.style,hw:sp.hw,hl:sp.hl,bodyGeo:g.make(),glassGeo:gl.p.length?gl.make():null,
  headGeo:hg.make(),headGlassGeo:hgl.make(),armLGeo:ag.make(),tailGeo,headPos,armLPos,wheels};
}

// 把同材質的幾何合成一塊（車身、安全帽、手臂、輪子），遠處與陰影共用，省繪製呼叫
function mergeParts(L){
 const P=[],N=[],C=[];
 for(const[g0,x,y,z]of L){const g=g0.index?g0.toNonIndexed():g0,p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;
  for(let i=0;i<p.count;i++){P.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(c.getX(i),c.getY(i),c.getZ(i))}}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(P,3));o.setAttribute('normal',new T.Float32BufferAttribute(N,3));o.setAttribute('color',new T.Float32BufferAttribute(C,3));return o;
}
let shadowOnly=null;
function bikeLod(c,a){
 const u=c.m.userData,far=a>TUNE.bikeLodDist||a<-9;if(u.far===far)return;u.far=far;
 for(const m of u.parts)m.visible=!far;u.lod.material=far?M.vehBody:shadowOnly;u.lod.receiveShadow=far;
}
function getBikeMesh(vi){
 const p=bikePool[vi]=bikePool[vi]||[];
 if(p.length)return p.pop();
 const v=BIKE_VARS[vi];
 const grp=new T.Group(),lean=new T.Group();
 grp.add(lean);
 const body=new T.Mesh(v.bodyGeo,M.vehBody);body.castShadow=body.receiveShadow=true;
 lean.add(body);
 if(v.glassGeo){const glM=new T.Mesh(v.glassGeo,M.vehGlass);lean.add(glM)}
 const headGrp=new T.Group();headGrp.position.set(...v.headPos);
 const headMesh=new T.Mesh(v.headGeo,M.vehBody);headMesh.castShadow=true;
 const visorMesh=new T.Mesh(v.headGlassGeo,M.vehGlass);
 headGrp.add(headMesh,visorMesh);
 const armL=new T.Mesh(v.armLGeo,M.vehBody);armL.castShadow=true;armL.position.set(...v.armLPos);
 const tail=new T.Mesh(v.tailGeo,M.tailDim);
 lean.add(headGrp,armL,tail);
 const wheels=[];
 for(const[wx,wy,wz,r,w,rc]of v.wheels){
  const wm=new T.Mesh(makeWheelGeo(r,w,rc),M.vehBody);
  wm.position.set(wx,wy,wz);wm.castShadow=true;wm.userData={r};
  lean.add(wm);wheels.push(wm);
 }
 // 近看用分件（可轉頭、揮手、轉輪），陰影一律由合併後的整塊投射
 if(!v.lodGeo)v.lodGeo=mergeParts([[v.bodyGeo,0,0,0],[v.headGeo,...v.headPos],[v.armLGeo,...v.armLPos],...v.wheels.map(([wx,wy,wz,r,w,rc])=>[makeWheelGeo(r,w,rc),wx,wy,wz])]);
 shadowOnly=shadowOnly||new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
 const lod=new T.Mesh(v.lodGeo,shadowOnly);lod.castShadow=true;lean.add(lod);
 for(const m of[body,headMesh,armL,...wheels])m.castShadow=false;
 grp.userData={lean,head:headGrp,armL,tail,wheels,variant:vi,lod,parts:[body,headGrp,armL,...wheels],far:false};
 return grp;
}

const VT={};
/* ---------- 外部車輛資料（vehicles.js，由 GLB 減面量化而來） ---------- */
const b64=(t,C)=>{const q=atob(t),u=new Uint8Array(q.length);for(let i=0;i<q.length;i++)u[i]=q.charCodeAt(i);return new C(u.buffer)};
function packGeo(d,q,pal,extra){
 const P=b64(d[0],Int16Array),N=b64(d[1],Int8Array),C=b64(d[2],Uint8Array),I=b64(d[3],Uint16Array),n=C.length,m=extra?extra.p.length/3:0;
 const p=new Float32Array((n+m)*3),nn=new Float32Array((n+m)*3),c=new Float32Array((n+m)*3);
 for(let i=0;i<n*3;i++){p[i]=P[i]*q;nn[i]=N[i]/127}
 for(let i=0;i<n;i++){const k=pal[C[i]][0]<0?K.glass:pal[C[i]];c[i*3]=k[0];c[i*3+1]=k[1];c[i*3+2]=k[2]}
 let ix=I;
 if(m){p.set(extra.p,n*3);nn.set(extra.n,n*3);c.set(extra.c,n*3);ix=new Uint32Array(I.length+m);ix.set(I);for(let i=0;i<m;i++)ix[I.length+i]=n+i}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nn,3));g.setAttribute('color',new T.BufferAttribute(c,3));
 g.setIndex(new T.BufferAttribute(ix,1));return g;
}
/* ---------- 路邊與田間物件（props.js，由使用者提供的 GLB 減面而來） ---------- */
const propSys={
 on:false,pools:{},m4:new T.Matrix4(),q4:new T.Quaternion(),up:new V3(0,1,0),
 init(){
  const D=window.PROPDATA;if(!D)return;this.on=true;
  for(const[k,cap]of[['shrine',6],['hut',10],['scare',40]]){
   const v=D.v[k],m=new T.InstancedMesh(packGeo(v.g,v.q,D.pal),M.obj,cap);
   m.count=0;m.visible=false;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);this.pools[k]={m,cap,it:[],dirty:false}}
 },
 add(ci,k,x,y,z,ry,sc){const p=this.pools[k];if(p&&p.it.length<p.cap){p.it.push({ci,x,y,z,ry,sc});p.dirty=true}},
 drop(ci){for(const p of Object.values(this.pools)){const n=p.it.length;p.it=p.it.filter(o=>o.ci!==ci);if(p.it.length!==n)p.dirty=true}this.flush()},
 flush(){for(const p of Object.values(this.pools)){if(!p.dirty)continue;p.dirty=false;
  p.it.forEach((o,i)=>p.m.setMatrixAt(i,this.m4.compose(new V3(o.x,o.y,o.z),this.q4.setFromAxisAngle(this.up,o.ry),new V3(o.sc,o.sc,o.sc))));
  p.m.count=p.it.length;p.m.visible=p.it.length>0;p.m.instanceMatrix.needsUpdate=true}}
};
/* ---------- 聚落：民房、包子店、香蕉攤、成功漁港（villages.js，由使用者提供的 GLB 轉出） ---------- */
// 招牌文字共用一張貼圖：[x,y,寬,高]（1024 見方）；店名都是虛構的
const VIL_SIGN={shop0:[0,0,800,128],shop1:[0,128,800,128],shop2:[0,256,800,128],shop3:[0,384,800,128],bunV:[850,0,120,480],bun:[0,520,900,128],market:[0,656,1024,64],banana:[0,730,150,207],ice:[170,730,200,72],ban2:[400,730,530,110],fish:[0,940,420,84],stay:[430,850,92,160],view:[560,850,251,160]};
const vilSys={
 on:false,harb:null,boat:null,mat:null,
 init(){
  const D=window.VILDATA;if(!D||!propSys.on)return;this.on=true;
  const pool=(k,geo,cap)=>{const m=new T.InstancedMesh(geo,M.obj,cap);m.count=0;m.visible=false;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m);propSys.pools[k]={m,cap,it:[],dirty:false}};
  const G_=k=>packGeo(D.v[k].g,D.v[k].q,D.pal);
  for(const[k,f,cap]of[['tin','house_tin',8],['shop','house_shop',5],['old','house_old',5],['iron','house_iron',5],['bun','bun_shop',1],['banana','banana_stand',1],['stall','fish_stall',1],['rack','fish_rack',2],['hwhite','homestay_white',1],['hwood','homestay_wood',1]])pool('v_'+k,G_(f),cap);
  // 排隊的人：五個人合成一排，一次畫完。排在店門前、沿著騎樓，面向櫃台
  const g=new Geo();
  [['queue_hat_oldman',-1.1,4.9,PI-.2],['queue_mom_kid',-.1,5.05,-PI/2-.5],['queue_phone',1.2,4.95,-PI/2+.15],['queue_bag',2.1,5.1,-PI/2-.3],['queue_pockets',3.1,4.9,-PI/2+.5],['queue_phone',4.05,5.2,-PI/2-.1]].forEach(([k,x,z,ry])=>this.add(g,G_(k),x,0,z,ry));
  pool('v_queue',g.make(),1);
  // 停著的機車：沿用 VEHDATA 的車身，不載騎士
  const S=window.VEHDATA;
  if(S)for(const[n,j]of[['vespa',0],['dax',1]]){const v=S.v[n];if(!v)continue;const h=new Geo(),e=k=>packGeo(v.g[k],v.q,S.pal);this.add(h,e('body'),0,0,0,0);this.add(h,e('tail'),0,0,0,0);for(const[q,y,z]of v.w)this.add(h,e(q),0,y,z,0);pool('v_moto'+j,h.make(),12)}
  // 芭崎眺望台：平台與遊客合成一個模型，原點在地面；+Z 朝海
  const w=new Geo();this.add(w,G_('viewpoint'),0,-.6,0,0);
  for(const[k,x,y,z,a]of[['tourist_leaning',-.2,.22,2.75,.1],['tourist_phone',4.75,.22,2.3,-.25],['tourist_couple',1.2,.22,.35,2.7],['tourist_cyclist',-7.6,0,-1.2,.9]])this.add(w,G_(k),x,y,z,a);
  pool('v_view',w.make(),1);
  this.harbor(G_);
  const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');
  const cell=(k,bg,fg,t,fs,vert)=>{const[a,b,w,h]=VIL_SIGN[k];x.fillStyle=bg;x.fillRect(a,b,w,h);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';x.font=`900 ${fs}px `+FT;const L=vert?[...t]:t.split('|');L.forEach((q,i)=>x.fillText(q,a+w/2,b+h*(i+.54)/L.length,w*.94))};
  cell('shop0','#f2ead2','#b3261e','海風雜貨店',104);cell('shop1','#1f5f9e','#fff','浪花早餐店',104);cell('shop2','#f6f3ea','#1c6b3a','山腳機車行',104);cell('shop3','#c8352a','#ffe9a8','阿滿姨小吃',104);
  cell('bun','#b91f1c','#fff3cf','東河口手工包子',112);cell('bunV','#b91f1c','#fff3cf','肉包菜包',104,true);
  cell('market','#f0ede2','#15507f','成功漁港　魚市場',58);cell('ice','#eef1f0','#15507f','製冰廠',60);
  cell('banana','#d9c49a','#3a2716','香蕉|一串50|自己投錢',46);
  cell('ban2','#f3e3a2','#7a2a12','水璉　良心香蕉',78);
  cell('fish','#15507f','#fff','現烤飛魚',66);cell('stay','#2f6ea6','#fff','看海民宿',34,true);cell('view','#2f5b46','#fff','芭崎|眺望台',58);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;this.mat=lit({map:t,side:T.DoubleSide});
  // 港口的兩面招牌
  const q=new SignGeo();q.put((X,Y,Z)=>[-31.5+Z,this.Q+Y,10-X],0,5.65,4.84,17,1.05,0,'market');q.put((X,Y,Z)=>[-31+Z,this.Q+Y,38-X],0,5.68,1.5,2.1,.76,0,'ice');
  const m=new T.Mesh(q.make(),this.mat);this.harb.add(m);
 },
 // 把一個 BufferGeometry 轉向、平移後併入 Geo
 add(g,b,x,y,z,ry,sc=1){const P=b.attributes.position.array,N=b.attributes.normal.array,C=b.attributes.color.array,I=b.index.array,c=cos(ry),s=sin(ry);
  for(let j=0;j<I.length;j++){const i=I[j]*3;g.p.push(x+(c*P[i]+s*P[i+2])*sc,y+P[i+1]*sc,z+(c*P[i+2]-s*P[i])*sc);g.n.push(c*N[i]+s*N[i+2],N[i+1],c*N[i+2]-s*N[i]);g.c.push(C[i],C[i+1],C[i+2])}},
 // 成功漁港：原點在道路中心線、海平面高度；-X 朝海、-Z 朝前進方向
 harbor(G_){
  const g=new Geo(),b=new Geo(),f=idf,Q=this.Q=HARBOR.quay,add=(k,x,y,z,ry,sc)=>this.add(g,G_(k),x,y,z,ry,sc),H=PI/2;
  g.box(f,-32,-6,0,23.2,6+Q,104,K.conc2);g.box(f,-43.35,Q,0,.5,.28,104,K.conc);          // 碼頭與邊緣的矮緣石
  for(let z=-46;z<=46;z+=5.75)g.box(f,-43.72,-.7,z,.24,1.5,.5,K.blk);                     // 防撞條
  add('fish_market',-31.5,Q,10,H);add('dock_ice_tower',-31,Q,38,H);                       // 正面朝向馬路
  for(const z of[-44,-33,-22,-11,0,11,22,33,44])add('dock_bollard',-42.4,Q,z,0,.8);
  for(const[k,x,z,a]of[['dock_net_pile',-39,-18,.4],['dock_net_pile',-25,-22,1.9],['dock_net_pile',-38.5,31,2.6],['dock_buoy_pile',-36.5,-21,.3],['dock_buoy_pile',-24.5,30,1.2],['dock_fish_boxes',-38,-9,.8],['dock_fish_boxes',-26,-26,H],['dock_fish_boxes',-39.5,25,2.2]])add(k,x,Q,z,a);
  // 防波堤：北側短堤接外堤，南側短堤，中間留出船道；胸牆一律朝外海（模型的 -Z）
  const BY=-2.4;
  for(let i=0;i<4;i++)add('breakwater',-49.5-i*12,BY,-48,0);
  for(let i=0;i<6;i++)add('breakwater',-94,BY,-44.5+i*12,H);
  for(let i=0;i<2;i++)add('breakwater',-49.5-i*12,BY,49,PI);
  add('harbor_light_red',-94,BY+3.2,19,-H);add('harbor_light_green',-65,BY+3.2,49,0);
  g.box(f,-94,BY+10.1,19,.5,.35,.5,[3.2,.12,.08]);                                         // 燈塔的紅光（頂點色 >2.9 會閃）
  const r=rng(5632);
  for(let i=0;i<44;i++){const z=-50+i*1.65+r()*1.2,x=-98.4-r()*3.4,y=-.9+r()*1.3;tetra(g,(X,Y,Z)=>[x+X,y+Y,z+Z],r,1.5)}
  for(let i=0;i<26;i++){const x=-50-i*1.9,z=-52.3-r()*3.2,y=-.9+r()*1.2;tetra(g,(X,Y,Z)=>[x+X,y+Y,z+Z],r,1.45)}
  // 船：靠碼頭停一排，港內再停幾艘；船頭朝 +Z 為模型正面
  const s=G_('boat_small'),l=G_('boat_big');
  for(const[z,a]of[[-37,0],[-26,PI],[-15,0],[17,PI],[28,0]])this.add(b,s,-45.9,0,z,a+.02);
  this.add(b,l,-46.6,0,1,PI);this.add(b,l,-88,0,-20,0);this.add(b,l,-70,0,18,.5);
  for(const[x,z,a]of[[-60,-41.5,H],[-72,-41.5,-H],[-88.5,2,0],[-63,-14,2.4],[-57,40,1.4]])this.add(b,s,x,0,z,a);
  const mk=(q,sh)=>{const m=new T.Mesh(q.make(),M.obj);m.castShadow=m.receiveShadow=sh;return m};
  this.harb=new T.Group();this.harb.add(mk(g,true));this.boat=new T.Group();this.boat.add(mk(b,true));
  for(const o of[this.harb,this.boat]){o.visible=false;scene.add(o)}
 },
 build(ci,s0,g,grp,F,O){
  if(!this.on)return;
  const q=new SignGeo();this.mi=ci;
  for(const v of VILLAGES)for(let i=0;i<v.L.length;i++){
   const o=v.L[i];if(o.s<s0||o.s>=s0+CL)continue;
   const ban=o.k==='banana',bun=o.k==='bun',home=o.k[0]==='h',sm_=ban||o.k==='stall'||o.k==='rack',p=at(o.s),d=ban?8.9:o.k==='stall'?10:o.k==='rack'?8.9:bun?14.3:home?12.9:12.3,yaw=PI/2,c=side(p,d,1),y=.16,hz=o.k==='rack'?.8:o.k==='stall'?2.3:ban?1.5:home?4.5:3.95,ap=sm_||home?0:bun?3:.9; // ap：門前多鋪的水泥地
   const f=F(p,0,y,yaw,1,c);
   g.box(f,0,-.9,ap/2,o.w+.5,.88,hz*2+ap,K.conc);
   propSys.add(ci,'v_'+o.k,c[0],p.y+y,c[1],-(p.h+yaw),1);
   const park=(x,z,a)=>{const t=f(x,0,z);propSys.add(ci,'v_moto'+(this.mi++&1),t[0]+O.x,p.y+y,t[2]+O.z,-(p.h+yaw)+a,1)};
   if(bun){propSys.add(ci,'v_queue',c[0],p.y+y,c[1],-(p.h+yaw),1);for(const[x,a]of[[-4.7,.1],[-3.8,-.12],[-2.9,.06]])park(x,5.7,a);
    q.put(f,0,4.32,3.69,8.8,1.25,0,'bun');q.put(f,4.52,3.3,3.12,.82,3.3,0,'bunV')}
   else if(o.k==='shop'){q.put(f,0,4.05,3.64,6.6,1.05,0,'shop'+(VILLAGES.indexOf(v)+i)%4);park(-3.5,4.1,.15)}
   else if(ban){q.put((X,Y,Z)=>f(X,Y,Z-(Y-.76)*.12),1.515,.76,.81,.7,1,-.245,'banana');for(const x of[-1,1])g.box(f,x,2.7,1.1,.07,.75,.07,K.trunk);g.box(f,0,2.98,1.13,2.7,.62,.05,K.trunk);q.put(f,0,3.29,1.17,2.6,.54,0,'ban2')}
   else if(o.k==='stall')q.put(f,0,2.32,1.6,2.9,.6,0,'fish');
   else if(o.k==='hwhite')q.put(f,-4.05,1.13,3.23,.9,1.58,0,'stay');
   else if(!sm_&&!home&&h2(ci,o.s*3)<.6)park(o.k==='iron'?-1.4:1.2,o.k==='old'?3.9:3.6,.2);
  }
  if(VIEW_S>=s0&&VIEW_S<s0+CL){
   const p=at(VIEW_S),c=side(p,11.9,-1),f=F(p,0,.02,PI/2,1,c),y=.02;
   propSys.add(ci,'v_view',c[0],p.y+y,c[1],-(p.h+PI/2),1);
   q.put(f,1.35,1.3,2.13,1.5,.95,PI,'view');
  }
  if(q.n){const m=new T.Mesh(q.make(),this.mat);m.receiveShadow=true;grp.add(m)} // 共用材質，不標 userData.own
  if(HARBOR.s>=s0&&HARBOR.s<s0+CL){const p=at(HARBOR.s);for(const o of[this.harb,this.boat]){o.position.set(p.x,p.y-seaD(HARBOR.s),p.z);o.rotation.set(Math.atan((at(HARBOR.s+45,{}).y-at(HARBOR.s-45,{}).y)/90),-p.h,0,'YXZ');o.visible=true;o.userData.ci=ci}}
 },
 drop(ci){for(const o of[this.harb,this.boat])if(o&&o.userData.ci===ci){o.visible=false;o.userData.ci=-1}},
 // 船跟著當下的海面起伏，碼頭固定在岸上
 view(seaAtZ){const b=this.boat;if(b&&b.visible)b.position.y=seaAtZ(b.position.z)+.1+sin(G.t*1.1)*.07}
};
class SignGeo{constructor(){this.P=[];this.N=[];this.U=[];this.I=[];this.n=0}
 // f：區域座標轉換；(x,y,z) 中心、w×h 大小、ry 在區域內再轉的角度、k 貼圖格
 put(f,x,y,z,w,h,ry,k){const[a,b,cw,ch]=VIL_SIGN[k],c=cos(ry),s=sin(ry),o=f(0,0,0),n=f(s,0,c),B=this.P.length/3;
  for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]]){this.P.push(...f(x+u*w/2*c,y+v*h/2,z-u*w/2*s));this.N.push(n[0]-o[0],n[1]-o[1],n[2]-o[2]);this.U.push((a+(u+1)/2*cw)/1024,1-(b+(1-v)/2*ch)/1024)}
  this.I.push(B,B+1,B+2,B,B+2,B+3);this.n++}
 make(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.N,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.U,2));g.setIndex(this.I);return g}}
/* ---------- 地標（landmarks.js，由使用者提供的 GLB 減面而來） ---------- */
const lmSys={
 on:false,m:{},
 init(){
  const D=window.LMDATA;if(!D)return;this.on=true;
  const plate=(txt,w,h,x,y,z,bg,fg)=>{const b=board('',512,Math.round(512*h/w),(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=`900 ${Math.round(H*.74)}px `+FT;c.fillText(txt,W/2,H*.54,W*.94)});b.position.set(x,y,z);b.scale.set(w,h,1);return b};
  for(const k of['tropic','bridge','sugar']){const v=D.v[k],o=new T.Mesh(packGeo(v.g,v.q,D.pal),M.obj);o.castShadow=k!=='bridge';o.receiveShadow=true;o.visible=false;scene.add(o);this.m[k]=o}
  this.m.tropic.add(plate('北回歸線',2.24,.66,0,2.86,1.17,'#5a0f0c','#ffd76a'));
  this.m.sugar.add(plate('新東糖廠',5.9,.62,.9,5.45,3.13,'#efe9d6','#8c1d14'));
  // 橋外側的三仙台島：三座大岩與草坡（與橋同一個座標，會一起縮放）
  const g=new Geo(),f=idf,rk=col('#5b554d'),rk2=col('#77706a'),gr=col('#4d6b34');
  g.blob(f,45,-1.2,0,19,4.6,13,rk,1,.22);g.blob(f,44,1.6,1,14,3,9,gr,1,.2);
  g.blob(f,37,5,-3,4.6,9.5,4.2,rk2,1,.26);g.blob(f,46,6,2,5.4,12.5,4.8,rk,1,.26);g.blob(f,55,4.6,-1,4.4,9,4,rk2,1,.26);
  for(const[x,z,a]of[[31,7,1.6],[63,4,2.1],[60,-8,1.5],[34,-9,1.3]])g.blob(f,x,-.2,z,a,a*.8,a,rk,0,.3);
  this.m.bridge.add(new T.Mesh(g.make(),M.obj));
 },
 place(ci,k,x,y,z,ry,sc){const o=this.m[k];o.position.set(x,y,z);o.rotation.y=ry;o.scale.setScalar(sc);o.visible=true;o.userData.ci=ci},
 // 八拱橋：橋頭貼近岸邊，往外海伸出；挑一個離所有路面最遠的角度，避免蓋到前後彎道的陸地
 placeBridge(ci,L){
  const p=at(L.s),sc=2.6,sy=-seaD(L.s);let d0=14;while(d0<60&&leftH(p,L.s,d0,side(p,d0,-1))>sy+1)d0+=1; // 橋頭接在岸線上
  const q=side(p,max(12,d0-8),-1),pts=[];grow((L.s+620)/DS+3);
  for(let s=max(0,L.s-420);s<=L.s+600;s+=12){const a=at(s,{});pts.push([a.x,a.z])}
  let best=null;
  for(let i=0;i<=20;i++){
   const th=-1.25+i*.125,dx=-cos(th),dz=-sin(th); // th=0 為正左方（-x），正值往前（-z）
   let m=1e9;for(const t of[30,60,90,120,150,180,215,245])for(const[a,b]of pts)m=min(m,Math.hypot(q[0]+dx*t-a,q[1]+dz*t-b)-(t<40?-20:t>170?34:0));
   const score=min(m,60)-abs(th-1.1)*40;if(!best||score>best.score)best={score,dx,dz,m};
  }
  // 橋的 +X 端朝外海
  const ry=Math.atan2(-best.dz,best.dx),c=28*sc;
  this.place(ci,'bridge',q[0]+best.dx*c,p.y-seaD(L.s),q[1]+best.dz*c,ry,sc);this.m.bridge.scale.y=3.3;this.m.bridge.userData.clear=best.m;
 },
 drop(ci){for(const o of Object.values(this.m))if(o.visible&&o.userData.ci===ci)o.visible=false},
 // 橋跟著當下的海面高度，遠看才不會浮起或沉下
 view(seaAtZ){const b=this.m.bridge;if(b&&b.visible)b.position.y=seaAtZ(b.position.z)-1.7}
};
// 機車騎士：坐在 (sy, sz) 的座墊上，雙手握住 (hx, hy, hz) 的把手
function scooterRider(g,gl,{sy,sz,hx,hy,hz,fy,fz,jacket,pants,helmet}){
 const f=idf,limb=(a,b,w,h,k)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d),F=d.map(v=>v/L);
  let R=[-F[2],0,F[0]];const rl=Math.hypot(...R)||1;R=R.map(v=>v/rl);const V=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]];
  const xf=(x,y,z)=>[a[0]+R[0]*x+V[0]*y-F[0]*z,a[1]+R[1]*x+V[1]*y-F[1]*z,a[2]+R[2]*x+V[2]*y-F[2]*z];
  g.chamferBox(xf,0,-h/2,-L/2,w,h,L+w*.5,k,w*.28)};
 g.chamferBox(f,0,sy-.02,sz,.34,.2,.3,pants,.06,.92,.9);
 g.chamferBox(f,0,sy+.1,sz-.02,.38,.5,.26,jacket,.07,.9,.9);
 for(const s of[-1,1]){
  const hip=[s*.12,sy+.06,sz-.04],knee=[s*.17,sy+.02,sz-.42],foot=[s*.16,fy+.06,fz],sh=[s*.2,sy+.52,sz-.03],el=[s*.27,sy+.3,(sz+hz)/2+.04],hd=[s*hx,hy,hz];
  limb(hip,knee,.14,.14,pants);limb(knee,foot,.11,.11,pants);g.chamferBox(f,s*.16,fy,fz-.05,.1,.08,.24,K.blk,.025);
  limb(sh,el,.1,.1,jacket);limb(el,hd,.085,.085,jacket);g.blob(f,...hd,.05,.05,.055,K.blk,1,0);
  g.blob(f,...sh,.08,.08,.08,jacket,1,0);
 }
 g.blob(f,0,sy+.79,sz-.04,.165,.175,.185,helmet,1,0);
 gl.chamferBox(f,0,sy+.71,sz-.19,.23,.12,.06,K.glass,.015);
}
const RIDERS={
 vespa:{sy:.86,sz:.24,hx:.37,hy:1.09,hz:-.29,fy:.3,fz:-.24,jacket:col('#d9a441'),pants:col('#39424f'),helmet:col('#f1efe8')},
 dax:{sy:.78,sz:.2,hx:.36,hy:.88,hz:-.23,fy:.24,fz:-.1,jacket:col('#4a6fa5'),pants:col('#4b4239'),helmet:col('#2c2f36')}};
function loadExtraVehicles(mk){
 const D=window.VEHDATA;if(!D)return;
 for(const k in D.v){
  const v=D.v[k];let rb=null,rg=null;
  if(RIDERS[k])[rb,rg]=mk((g,gl)=>scooterRider(g,gl,RIDERS[k]));
  const none=[ '','','','' ];
  VT[k]={hw:v.hw,hl:v.hl,bodyGeo:packGeo(v.g.body,v.q,D.pal,rb),glassGeo:v.g.glass||rg?packGeo(v.g.glass||none,v.q,D.pal,rg):null,tailGeo:packGeo(v.g.tail,v.q,D.pal),
   wheels:[],axles:v.w.map(([g,y,z,r])=>({geo:packGeo(v.g[g],v.q,D.pal),y,z,r}))};
 }
 const W=window.WORKDATA;if(!W)return; // 道路維護車輛：三台會開、三台停放
 for(const k in W.v){
  const v=W.v[k];
  VT[k]=v.w.length?{hw:v.hw,hl:v.hl,bodyGeo:packGeo(v.g.body,v.q,W.pal),glassGeo:null,tailGeo:packGeo(v.g.tail,v.q,W.pal),ledGeo:packGeo(v.g.led,v.q,W.pal),
   wheels:[],axles:v.w.map(([g,y,z,r])=>({geo:packGeo(v.g[g],v.q,W.pal),y,z,r}))}:{hw:v.hw,hl:v.hl,geo:packGeo(v.g.body,v.q,W.pal)};
 }
}
// 原本的車種抽中後，再依比例換成新車（[車種, 比例, 同向車速]）
const VEH_MIX={
 moto:[['moto',.4],['vespa',.32],['dax',.28]],
 car:[['car',.34],['suv',.36],['sports',.3]],
 taxi:[['taxi',.4],['taxi2',.6]],
 bus:[['bus',.4],['citybus',.6]],
 truck:[['truck',.42],['dump',.18],['tractor',.13,9],['water',.1,7],['sweeper',.09,6],['marking',.08,5.5]]};
const isWork=k=>k==='water'||k==='sweeper'||k==='marking';
function mixVehicle(kind,v){
 const L=VEH_MIX[kind];if(!L)return[kind,v];
 let r=Math.random();
 for(const[k,p,sp]of L){if((r-=p)<0){
  if(!VT[k])break; // 沒載入車輛資料
  return[k,sp?Math.sign(v)*sp:v]}}
 return[kind,v];
}
function vehicles(){
 VT.rbike={hw:.27,hl:.88}; // 公路自行車
 VT.obike={hw:.5,hl:1.12}; // 對向重機：模型共用車隊重機，走一般車流邏輯
 M.vehBody=litStd({vertexColors:true,roughness:.36,metalness:.14,side:T.DoubleSide});
 // 外部車輛弧面多，陰影改由背面投射，避免車身出現細條紋
 M.extBody=litStd({vertexColors:true,roughness:.36,metalness:.14,side:T.DoubleSide,shadowSide:T.BackSide});
 M.vehGlass=makeGlassMat();
 M.tailDim=lit({color:'#781210'});
 M.tailBright=new T.MeshBasicMaterial({color:new T.Color(1.75,.07,.04)});
 const head=[3,2.7,2],chrome=col('#cfd6dc'),rimCol=col('#b6bec6'),bumper=col('#2b2d32');
 const buildVeh=(hw,hl,fn)=>{
  const g=new Geo(),gl=new Geo(),tg=new Geo(),wheels=[];
  fn(g,gl,tg,wheels);
  return{hw,hl,bodyGeo:g.make(),glassGeo:gl.p.length?gl.make():null,tailGeo:tg.p.length?tg.make():null,wheels};
 };
 // 1. 藍色小貨車（保留 14 顆鳳梨與掉貨、倒角車頭、明確框線深色玻璃、後照鏡、獨立輪框與煞車燈）
 VT.truck=buildVeh(.88,2.35,(g,gl,tg,wh)=>{
  const f=idf,b=K.blue,trim=col('#22262c');
  g.chamferBox(f,0,.4,-1.35,1.62,.76,1.68,b,.07);
  g.chamferBox(f,0,1.15,-1.28,1.56,.78,1.48,b,.08,.91,.82);
  g.chamferBox(f,0,.38,-2.17,1.64,.2,.14,bumper,.03);
  g.box(f,0,.78,-2.19,.98,.16,.04,K.blk);
  // 駕駛室四面深色玻璃（外框貼合倒角斜度，不陷入車門）
  g.quad([-.69,1.24,-2.015],[.69,1.24,-2.015],[.63,1.74,-1.935],[-.63,1.74,-1.935],trim);
  gl.quad([-.65,1.27,-2.025],[.65,1.27,-2.025],[.59,1.71,-1.948],[-.59,1.71,-1.948],K.glass);
  for(const s of[-1,1]){
   g.quad([s*.788,1.24,-1.74],[s*.788,1.24,-.80],[s*.748,1.74,-.84],[s*.748,1.74,-1.68],trim);
   gl.quad([s*.796,1.28,-1.68],[s*.796,1.28,-.86],[s*.756,1.70,-.89],[s*.756,1.70,-1.62],K.glass);
   // 門把
   g.box(f,s*.825,.92,-1.04,.04,.045,.15,trim);
   // 兩側後照鏡（不超出 hw=0.88）
   g.box(f,s*.78,1.28,-1.84,.12,.035,.035,K.blk);
   g.chamferBox(f,s*.84,1.24,-1.86,.06,.18,.08,K.blk,.015);
   gl.box(f,s*.84,1.26,-1.815,.045,.14,.01,K.glass);
  }
  g.box(f,0,1.27,-.55,1.24,.46,.04,trim);
  gl.box(f,0,1.3,-.525,1.16,.4,.03,K.glass);
  // 倒角貨斗與護欄
  g.chamferBox(f,0,.55,.95,1.68,.12,2.76,b,.025);
  g.chamferBox(f,-.81,.66,.95,.06,.42,2.76,b,.015);
  g.chamferBox(f,.81,.66,.95,.06,.42,2.76,b,.015);
  g.chamferBox(f,0,.66,2.31,1.68,.42,.06,b,.015);
  g.box(f,0,.35,.9,.9,.2,2.65,bumper);
  // 保留 14 顆鳳梨
  for(let i=0;i<14;i++){const x=-.55+(i%4)*.37,z=0+floor(i/4)*.55;g.blob(f,x,.95+(i%3)*.12,z,.2,.27,.2,K.yel,0,.1);g.tri([x-.12,1.18,z],[x+.12,1.18,z],[x,1.55,z],K.g1)}
  for(const x of[-.7,.7]){
   wh.push([x,.33,-1.45,.33,.21,rimCol],[x,.33,1.35,.33,.24,rimCol]);
   tg.box(f,x*.94,.66,2.34,.22,.16,.04,K.white);
   g.box(f,x*.84,.72,-2.2,.24,.16,.04,head);
  }
  g.box(f,0,.44,2.34,.42,.15,.03,K.white);
 });
 // 2. 轎車與計程車（實心連續 A/B/C 柱銜接車身與車頂、深色玻璃內嵌、完整水平門把）
 const strut=(gg,p0,p1,dx,dz,k)=>{
  const q0=[[p0[0]-dx,p0[1],p0[2]-dz],[p0[0]+dx,p0[1],p0[2]-dz],[p0[0]+dx,p0[1],p0[2]+dz],[p0[0]-dx,p0[1],p0[2]+dz]];
  const q1=[[p1[0]-dx,p1[1],p1[2]-dz],[p1[0]+dx,p1[1],p1[2]-dz],[p1[0]+dx,p1[1],p1[2]+dz],[p1[0]-dx,p1[1],p1[2]+dz]];
  for(let i=0;i<4;i++){const j=(i+1)%4;gg.quad(q0[i],q0[j],q1[j],q1[i],k)}
 };
 const buildSedan=(bCol,hasSign)=>buildVeh(.88,2.1,(g,gl,tg,wh)=>{
  const f=idf,trim=col('#22262c');
  g.chamferBox(f,0,.34,0,1.7,.56,4.06,bCol,.09,.97,.97);
  g.chamferBox(f,0,.34,-2.01,1.68,.2,.12,bumper,.03);
  g.chamferBox(f,0,.34,2.01,1.68,.2,.12,bumper,.03);
  g.box(f,0,.58,-2.04,.82,.14,.04,K.blk);
  // 腰線窗框壓條與深色車廂內核（避免雙面玻璃空洞）
  const yb=.89,yt=1.41,xb=.755,xt=.605,zfb=-.90,zrb=1.28,zft=-.53,zrt=.94;
  g.box(f,0,yb-.01,.19,xb*2+.06,.045,zrb-zfb+.06,trim);
  // 倒角車頂完整蓋住所有柱頂
  g.chamferBox(f,0,yt-.01,(zft+zrt)*.5,xt*2+.08,.10,(zrt-zft)+.14,bCol,.035,.95,.95);
  // 精確對齊四面的深色玻璃（略內縮於 A/B/C 柱內，完全不互穿破面）
  const inx=.022,inz=.02;
  const LF0=[-xb+inx,yb,-(-.0)+zfb+inz],RF0=[xb-inx,yb,zfb+inz],LB0=[-xb+inx,yb,zrb-inz],RB0=[xb-inx,yb,zrb-inz];
  const LF1=[-xt+inx,yt,zft+inz],RF1=[xt-inx,yt,zft+inz],LB1=[-xt+inx,yt,zrt-inz],RB1=[xt-inx,yt,zrt-inz];
  gl.quad(LF0,RF0,RF1,LF1,K.glass);
  gl.quad(RB0,LB0,LB1,RB1,K.glass);
  gl.quad(LB0,LF0,LF1,LB1,K.glass);
  gl.quad(RF0,RB0,RB1,RF1,K.glass);
  for(const s of[-1,1]){
   // A 柱（實心車色，貼合前檔兩側連接車身與車頂）
   strut(g,[s*(xb-.025),yb-.02,zfb+.02],[s*(xt-.02),yt+.02,zft+.02],.042,.058,bCol);
   // B 柱（深色窗柱，嚴格落在側窗外側表面從底連到頂，絕不刺破玻璃）
   const zb=.19;
   const tb=(zb-zfb)/(zrb-zfb),tt=(zb-zft)/(zrt-zft);
   strut(g,[s*(xb+.008),yb-.01,lerp(zfb,zrb,tb)],[s*(xt+.008),yt+.01,lerp(zft,zrt,tt)],.028,.055,trim);
   // C 柱（寬實心車色，連接後葉子板與車頂）
   strut(g,[s*(xb-.03),yb-.02,zrb-.06],[s*(xt-.025),yt+.02,zrt-.05],.05,.115,bCol);
   // 車窗下緣黑色水平飾條與乾淨的前後門把手（裝在下門板上，完全不與玻璃接觸）
   g.box(f,s*(xb+.012),yb-.015,.19,.035,.035,zrb-zfb,trim);
   g.box(f,s*.855,.72,-.04,.04,.042,.15,trim);
   g.box(f,s*.855,.72,.76,.04,.042,.15,trim);
   // 後照鏡（裝於 A 柱根部前門，不超出 hw=0.88）
   g.box(f,s*.78,.91,-.58,.12,.032,.038,bCol);
   g.chamferBox(f,s*.84,.89,-.59,.075,.085,.075,bCol,.018);
   gl.box(f,s*.84,.90,-.548,.058,.06,.01,K.glass);
  }
  if(hasSign)g.chamferBox(f,0,1.49,.1,.48,.16,.2,[2,1.8,1],.03);
  for(const x of[-.74,.74]){
   wh.push([x,.32,-1.25,.32,.2,rimCol],[x,.32,1.3,.32,.2,rimCol]);
   tg.box(f,x*.86,.67,2.03,.32,.14,.04,K.white);
   g.box(f,x*.82,.62,-2.03,.3,.13,.04,head);
  }
  g.box(f,0,.52,2.04,.4,.14,.02,K.white);
 });
 VT.car=buildSedan(col('#e8e6df'),false);
 VT.taxi=buildSedan(K.yel,true);
 // 4. 遊覽車（倒角大車體、分段深色反射側窗與窗框柱、加長後照鏡、獨立大輪框與煞車燈）
 VT.bus=buildVeh(1.12,4.6,(g,gl,tg,wh)=>{
  const f=idf,b=K.white,trim=col('#22262c');
  g.chamferBox(f,0,.4,0,2.18,2.68,9.06,b,.12,.97,.99);
  g.chamferBox(f,0,3.06,-.2,1.36,.24,4.4,col('#dcdfe2'),.06,.92,.96);
  g.chamferBox(f,0,.4,-4.52,2.18,.32,.12,bumper,.04);
  g.chamferBox(f,0,.4,4.52,2.18,.32,.12,bumper,.04);
  for(const x of[-1.08,1.08]){
   const s=Math.sign(x);
   gl.box(f,x,1.56,0,.04,.94,8.2,K.glass);
   // 側窗上下深色膠條與 5 根垂直窗柱，讓遊覽車側窗不再像一整塊實心貼紙
   g.box(f,x+s*.015,1.53,0,.03,.05,8.26,trim);
   g.box(f,x+s*.015,2.49,0,.03,.05,8.26,trim);
   for(const mz of[-3.3,-1.65,0,1.65,3.3])g.box(f,x+s*.016,1.56,mz,.03,.94,.11,trim);
   g.box(f,x*1.002,.96,0,.04,.24,8.9,K.red);
   g.box(f,x*1.002,.73,0,.04,.14,8.9,K.org);
   // 遊覽車長臂後照鏡（不超出 hw=1.12）
   g.box(f,s*1.08,2.24,-4.34,.08,.04,.34,K.blk);
   g.chamferBox(f,s*1.09,1.98,-4.5,.06,.34,.1,K.blk,.015);
   gl.box(f,s*1.09,2.0,-4.445,.045,.28,.01,K.glass);
   for(const z of[-2.9,2.8])wh.push([x*.92,.48,z,.48,.28,rimCol]);
   tg.box(f,x*.79,.94,4.54,.24,.44,.05,K.white);
   g.box(f,x*.77,.78,-4.54,.36,.18,.05,head);
  }
  g.box(f,0,1.22,-4.53,2.02,1.44,.04,trim);
  gl.box(f,0,1.26,-4.55,1.94,1.34,.03,K.glass);
  g.box(f,0,1.72,4.53,1.76,.9,.04,trim);
  gl.box(f,0,1.76,4.55,1.68,.82,.03,K.glass);
  g.box(f,0,1.0,4.53,1.46,.46,.04,K.red);
  g.box(f,0,.56,4.55,.46,.16,.02,K.white);
 });
 // 5. 速克達機車（倒角車殼、小風鏡、後照鏡、獨立輪框、煞車燈與細緻騎士）
 VT.moto=buildVeh(.34,.95,(g,gl,tg,wh)=>{
  const f=idf,b=col('#3fae8e'),j=col('#e9742c'),pt=col('#2b3b52');
  g.chamferBox(f,0,.34,.35,.32,.4,.92,b,.045,.82,.9);
  g.chamferBox(f,0,.3,-.2,.34,.09,.55,b,.02);
  g.chamferBox(f,0,.35,-.54,.34,.62,.18,b,.04);
  g.chamferBox(f,0,.75,.35,.28,.1,.72,K.blk,.025);
  g.box(f,0,.98,-.52,.62,.05,.07,K.blk);
  gl.box(f,0,1.03,-.58,.24,.16,.03,K.glass);
  for(const s of[-1,1]){
   g.cyl(f,s*.24,1.0,-.52,.012,.012,.14,5,chrome,s*.06,0);
   g.chamferBox(f,s*.3,1.14,-.52,.075,.055,.025,K.blk,.01);
  }
  wh.push([0,.25,-.72,.25,.1,rimCol],[0,.25,.68,.25,.12,rimCol]);
  tg.box(f,0,.6,.83,.2,.1,.045,K.white);
  g.box(f,0,.82,-.65,.18,.14,.04,head);
  g.chamferBox(f,0,.86,.28,.38,.56,.26,j,.065,.88,.9);
  for(const s of[-1,1]){
   g.chamferBox(f,s*.14,.72,.08,.13,.15,.48,pt,.03);
   g.chamferBox(f,s*.14,.36,-.16,.11,.42,.13,pt,.025);
   g.chamferBox(f,s*.23,1.06,-.08,.1,.11,.56,j,.025);
   g.blob(f,s*.21,1.32,.22,.085,.08,.085,j,1,0);
  }
  g.blob(f,0,1.62,.22,.175,.175,.195,K.white,1,0);
  gl.chamferBox(f,0,1.53,.06,.23,.12,.05,K.glass,.015);
 });
 // 6. 使用者提供的 8 台車（vehicles.js；檔案沒載入時自動略過，沿用原有車種）
 loadExtraVehicles(j=>{const g=new Geo(),gl=new Geo();j(g,gl);return[g,gl]});
 // 7. 落石維持原狀
 {const g=new Geo();g.blob(idf,0,.25,0,.55,.45,.5,K.rock,0,.2);g.blob(idf,.62,.1,.25,.22,.2,.22,K.rock2,0,.2);g.blob(idf,-.5,.1,-.4,.26,.2,.2,K.rock,0,.2);VT.rock={hw:.5,hl:.45,geo:g.make()}}
 BIKE_VARS.length=0;
 for(const sp of BIKE_SPECS)BIKE_VARS.push(buildBikeVariant(sp));
 VT.bike={hw:.44,hl:1.18,geo:BIKE_VARS[0].bodyGeo};
}
function getVehMesh(k){
 const p=pool[k]=pool[k]||[];
 if(p.length)return p.pop();
 const t=VT[k];
 if(t.geo){const m=new T.Mesh(t.geo,M.obj);m.castShadow=m.receiveShadow=true;return m}
 const grp=new T.Group();
 const body=new T.Mesh(t.bodyGeo,t.axles?M.extBody:M.vehBody);body.castShadow=body.receiveShadow=true;grp.add(body);
 if(t.glassGeo){const glM=new T.Mesh(t.glassGeo,M.vehGlass);grp.add(glM)}
 let tail=null;
 if(t.tailGeo){tail=new T.Mesh(t.tailGeo,M.tailDim);grp.add(tail)}
 if(t.ledGeo)grp.add(new T.Mesh(t.ledGeo,M.obj)); // 警示燈與箭頭燈板
 const wheels=[];
 for(const[wx,wy,wz,r,w,rc]of t.wheels){
  const wm=new T.Mesh(makeWheelGeo(r,w,rc),M.vehBody);
  wm.position.set(wx,wy,wz);wm.castShadow=true;wm.userData={r};
  grp.add(wm);wheels.push(wm);
 }
 if(t.axles)for(const a of t.axles){ // 同軸左右輪合成一個網格，節省 draw call
  const wm=new T.Mesh(a.geo,M.extBody);
  wm.position.set(0,a.y,a.z);wm.castShadow=true;wm.userData={r:a.r};
  grp.add(wm);wheels.push(wm);
 }
 grp.userData={tail,wheels};
 return grp;
}
let cars=[],nextCar=0;const pool={};
function addCar(k,s,x,v,extra){
 if(k==='bike'){
  const vi=extra?.variant??floor(Math.random()*BIKE_VARS.length);
  const bv=BIKE_VARS[vi];
  const m=getBikeMesh(vi);
  scene.add(m);
  const c={k:'bike',s,x,cx:x,v,spd:v,m,hw:bv.hw,hl:bv.hl,seen:0,variant:vi,style:bv.style,
   group:extra?.group??0,formation:extra?.formation||'solo',relS:extra?.relS??0,row:extra?.row??0,
   baseX:extra?.baseX??x,rightSlotX:extra?.rightSlotX??clamp(x,.9,LIM-bv.hw-.2),
   driftAmp:extra?.driftAmp??0,driftFreq:extra?.driftFreq??0,driftPh:extra?.driftPh??0,
   driftFrozen:false,lean:0,latV:0,braking:false,
   yieldTargetX:null,yieldT:0,lookBackT:0,waveT:0,animT:Math.random()*12};
  cars.push(c);
  return c;
 }
 const m=k==='rbike'?new T.Object3D():k==='obike'?getBikeMesh(floor(Math.random()*BIKE_VARS.length)):getVehMesh(extra?.vk||k);scene.add(m);
 const vt=VT[extra?.vk||k],c={k,vk:extra?.vk,s,x,cx:x,v,spd:v,m,hw:vt.hw,hl:vt.hl,seen:0,braking:false,dx:0};
 if(v<0){
  const slowDef=k==='bus'||k==='citybus'||k==='truck'||k==='dump'||k==='tractor'||isWork(k)||isTwo(k);
  c.oppLane=extra?.oppLane!==undefined?extra.oppLane:(Math.random()<(slowDef?.68:.42)?1:0);
  const oppMid=-ROADW-TUNE.divOppW*.5,hlW=TUNE.divOppW*.25;
  const jit=(isTwo(k)||k==='obike'?.5:.25)*(Math.random()-.5);
  const loX=-ROADW-TUNE.divShift+c.hw+.45,hiX=-ROADW-c.hw-.45;
  c.divX=extra?.divX!==undefined?extra.divX:clamp(oppMid+(c.oppLane?-hlW:hlW)+jit,loX,hiX);
  c.cx=oppLateralAt(c,s);
 }else if(v>0){
  c.sameLane=extra?.sameLane!==undefined?extra.sameLane:(divFullSeg(s)&&x<0?1:0);
  if(extra?.rearFast){c.rearFast=true;c.honked=false;c.passed=false;c.doomed=!!extra.doomed}
  c.merging=false;c.blinkerR=false;
 }
 if(isTwo(k)&&v>0&&Math.random()<TUNE.wildChance)c.wild={n:0,wait:0,pole:Math.random()<TUNE.poleChance};
 cars.push(c);return c;
}
function rmCar(i){
 const c=cars[i];scene.remove(c.m);c.gone=true;if(c.k==='rbike'){cars.splice(i,1);return}
 if(c.k==='bike'||c.k==='obike'){
  const u=c.m.userData;
  u.lean.rotation.set(0,0,0);u.head.rotation.set(0,0,0);u.armL.rotation.set(0,0,0);
  u.tail.material=M.tailDim;
  (bikePool[u.variant]=bikePool[u.variant]||[]).push(c.m);
 }else{
  if(c.m.userData&&c.m.userData.tail)c.m.userData.tail.material=M.tailDim;
  const pk_=c.vk||c.k;(pool[pk_]=pool[pk_]||[]).push(c.m);
 }
 cars.splice(i,1);
}
const isTwo=k=>k==='moto'||k==='vespa'||k==='dax';
const Q={};
const OPP_FULL_MID=-ROADW-TUNE.divOppW*.5;
// 對向車橫向位置：一般路段維持原車道 c.x；進入漸變段後平順移至雙黃線左側的對向路面並分流內外兩車道
function oppLateralAt(c,s){
 const a=divA(s);
 if(a<=0)return c.x;
 const divX=c.divX!==undefined?c.divX:(OPP_FULL_MID+(c.oppLane?-TUNE.divOppW*.25:TUNE.divOppW*.25));
 const xCen=lerp(c.x,OPP_FULL_MID,a)-2.6*a*(1-a);
 return xCen+(divX-OPP_FULL_MID)*sm(.58,1,a);
}
function carLateralAt(c,s){
 if(c.v<0)return oppLateralAt(c,s)+(c.dx||0);
 let x=c.x;
 const two=isTwo(c.k);
 if(c.v>0&&c.k!=='bike'&&!c.merging){
  const inDiv=divA(s)>0,inner=inDiv&&c.sameLane===1;
  const loLane=inner?-LIM+c.hw+.15:(inDiv?c.hw+.2:-LIM+c.hw+.1);
  const hiLane=inner?-c.hw-.2:LIM-c.hw-.1;let wk=false;
  for(const o of cars){
   if(o.vk){ // 停在路上的施工車：提早往左讓，四車道可壓過分道虛線
    const tx=min(x,o.x-o.hw-c.hw-.3);
    x=lerp(x,tx,sm(o.hl+(two?14:24),o.hl+4,abs(o.s-s)));if(abs(o.s-s)<o.hl+24)wk=true;
   }else if(o.k==='rock'){
    const tx=max(loLane,min(x,o.x-c.hw-.75));
    x=lerp(x,tx,two?sm(15,4,abs(o.s-s)):sm(TUNE.staggerRockDist,8,abs(o.s-s)));
   }
  }
  // 閃避路上的大型掉落物與坑洞：機車晚而急，汽車早而緩；分向路段不越過分道虛線
  for(const h of hazards){
   if(!h.blocking||h.state==='flying'||(h.category!=='large'&&h.category!=='kicker'&&h.kind!=='pothole'))continue;
   const d=abs(h.s-s);if(d>22)continue;
   const need=h.hw+c.hw+.25;if(abs(h.x-x)>=need)continue;
   let tx=h.x-need;const tr=h.x+need,lo_=inDiv?loLane:c.hw-(h.kind==='kicker'?.6:.35); // 遇到跳台可稍微壓過中線
   if(tr<=hiLane&&(tr-x<x-tx||tx<lo_))tx=tr;else if(tx<lo_)continue; // 兩側都不夠就直接壓過
   x=lerp(x,tx,two?sm(13,3.2,d):sm(22,7,d));
  }
  if(inDiv)x=clamp(x,wk&&!inner?-1.6:loLane,hiLane);
  if(c.k==='rbike'){ // 雙排各走各的；遇到落石或大型障礙，整隊一起往左讓，不會擠成一團
   let sh=0;const f=(hx,hw,hs)=>{if(hx>1.5)sh=max(sh,(3.45-hx+hw)*sm(20,7,abs(hs-s)))};
   for(const o of cars)if(o.k==='rock')f(o.x,o.hw,o.s+(o.vk?clamp(s-o.s,-o.hl,o.hl):0));
   for(const h of hazards)if(h.blocking&&h.state!=='flying')f(h.x,h.hw,h.s);
   x=c.x-min(sh,2.6);
  }
 }
 return x+(c.dx||0);
}
function mergeZones(zones,gap){
 if(!zones.length)return[];
 zones.sort((a,b)=>a.lo-b.lo);
 const out=[zones[0]];
 for(let i=1;i<zones.length;i++){
  const prev=out[out.length-1],cur=zones[i];
  if(cur.lo<=prev.hi+gap){
   prev.hi=max(prev.hi,cur.hi);
   prev.items.push(...cur.items);
  }else out.push(cur);
 }
 return out;
}
function collectConflictZones(pad){
 const raw=[];
 for(let i=0;i<hazards.length;i++){
  const h=hazards[i];
  if(!h.blocking||h.state==='flying')continue;
  raw.push({lo:h.s-h.hl-pad,hi:h.s+h.hl+pad,items:[{s:h.s,x:h.x,hw:h.hw,hl:h.hl,isRock:false,ref:h,kind:'hazard'}]});
 }
 for(let i=0;i<cars.length;i++){
  const c=cars[i];
  if(c.k!=='rock')continue;
  raw.push({lo:c.s-TUNE.staggerRockDist,hi:c.s+TUNE.staggerRockDist,items:[{s:c.s,x:c.x,hw:c.hw,hl:c.hl,isRock:true,ref:c,kind:'rock'}]});
 }
 return mergeZones(raw,14);
}
function brakeLimit(dist){
 if(dist<=.15)return 0;
 return sqrt(2*TUNE.staggerPlanDecel*dist);
}

/* ---------- 階段 2：重機車隊擋路 ---------- */
const BIKE_FORMATIONS=['wall','stagger','loose'];
function shuffleArr(arr,r){for(let i=arr.length-1;i>0;i--){const j=floor(r()*(i+1));const t=arr[i];arr[i]=arr[j];arr[j]=t}return arr}

function wallRowXs(k,gapX,gapW,hw,r){
 const gL=gapX-gapW*.5,gR=gapX+gapW*.5,xMin=-LIM+hw,xMax=LIM-hw;
 if(k===2){
  return[clamp(gL-hw,xMin,xMax),clamp(gR+hw,xMin,xMax)];
 }
 const pickLeftPair=gapX>.08?true:gapX<-.08?false:r()<.5;
 const pairSep=1.3+r()*.55;
 if(pickLeftPair){
  const x1=clamp(gL-hw,xMin+1.15,xMax);
  const x0=clamp(x1-pairSep,xMin,x1-1.18);
  const x2=clamp(gR+hw,x1+gapW+hw*2,xMax);
  return[x0,x1,x2];
 }else{
  const x1=clamp(gR+hw,xMin,xMax-1.15);
  const x2=clamp(x1+pairSep,x1+1.18,xMax);
  const x0=clamp(gL-hw,xMin,x1-gapW-hw*2);
  return[x0,x1,x2];
 }
}

function buildFormationLayout(formation,n,r){
 n=clamp(Math.round(n),TUNE.bikePackMinN,TUNE.bikePackMaxN);
 const hwPlan=.44,hlPlan=1.18;
 const items=[];
 const assignVariant=(idx)=>{
  // 確保一隊同時混有跑車型與美式嬉皮車型，至少 3 種配色
  const sportIdx=[0,1,2],cruiserIdx=[3,4,5];
  if(idx===0)return sportIdx[floor(r()*3)];
  if(idx===1)return cruiserIdx[floor(r()*3)];
  if(idx===2)return(idx+floor(r()*6))%6;
  return floor(r()*BIKE_VARS.length);
 };
 if(formation==='wall'){
  let rowCounts;
  if(n<=4)rowCounts=[2,2];
  else if(n===5)rowCounts=r()<.5?[3,2]:[2,3];
  else if(n===6)rowCounts=r()<.5?[3,3]:[2,2,2];
  else if(n===7)rowCounts=shuffleArr([3,2,2],r);
  else rowCounts=shuffleArr([3,3,2],r);
  const rows=rowCounts.length;
  const rowGap=rows===2?lerp(TUNE.bikeWallRowGap2-1,TUNE.bikeWallRowGap2+3,r()):lerp(TUNE.bikeWallRowGap3-.5,TUNE.bikeWallRowGap3+2,r());
  const totalLen=clamp((rows-1)*rowGap+hlPlan*2,TUNE.bikeLenMin,TUNE.bikeLenMax);
  const effGap=(totalLen-hlPlan*2)/(rows-1);
  // 為每一排決定縫隙中心，並保證相鄰兩排偏移在可正常轉向切換範圍內
  const gaps=[];
  let g=lerp(-2.05,2.05,r());
  gaps.push(g);
  for(let ri=1;ri<rows;ri++){
   const shift=lerp(TUNE.bikeRowShiftMin,TUNE.bikeRowShiftMax,r());
   let dir=g>1.1?-1:g<-1.1?1:(r()<.5?1:-1);
   if(g+dir*shift>2.12||g+dir*shift<-2.12)dir=-dir;
   g=clamp(g+dir*shift,-2.12,2.12);
   gaps.push(g);
  }
  let idx=0;
  for(let ri=0;ri<rows;ri++){
   const k=rowCounts[ri],gapW=lerp(TUNE.bikeMinGap+.05,1.92,r());
   const xs=wallRowXs(k,gaps[ri],gapW,hwPlan,r);
   const rSlots=k===3?[.95,2.3,3.65]:[1.3,3.15];
   const relS=ri*effGap;
   for(let j=0;j<k;j++){
    const vi=assignVariant(idx++);
    const bv=BIKE_VARS[vi];
    items.push({relS,x:xs[j],baseX:xs[j],rightSlotX:rSlots[j],row:ri,variant:vi,hw:bv.hw,hl:bv.hl,
     driftAmp:0,driftFreq:0,driftPh:0});
   }
  }
  return{items,len:totalLen,gaps};
 }
 if(formation==='stagger'){
  const totalLen=clamp((n-1)*lerp(4.8,5.6,r())+hlPlan*2,TUNE.bikeLenMin,TUNE.bikeLenMax-2);
  const step=(totalLen-hlPlan*2)/max(1,n-1);
  let side=r()<.5?-1:1;
  for(let i=0;i<n;i++){
   const vi=assignVariant(i);
   const bv=BIKE_VARS[vi];
   const x=clamp(side*lerp(1.45,2.95,r()),-LIM+bv.hw+.2,LIM-bv.hw-.2);
   const rSlot=clamp(i%2===0?1.15+r()*.5:2.55+r()*.85,.95,LIM-bv.hw-.2);
   items.push({relS:i*step,x,baseX:x,rightSlotX:rSlot,row:i,variant:vi,hw:bv.hw,hl:bv.hl,
    driftAmp:0,driftFreq:0,driftPh:0});
   side=-side;
  }
  return{items,len:totalLen,gaps:[]};
 }
 // loose（散開閒晃）：個別緩慢左右飄移，速度嚴格 <= 0.78 m/s
 const totalLen=clamp((n-1)*lerp(4.5,5.3,r())+hlPlan*2,TUNE.bikeLenMin,TUNE.bikeLenMax-2);
 const step=(totalLen-hlPlan*2)/max(1,n-1);
 for(let i=0;i<n;i++){
  const vi=assignVariant(i);
  const bv=BIKE_VARS[vi];
  const relS=clamp(i*step+(r()-.5)*1.4,0,totalLen-hlPlan*2);
  const band=i%3;
  const base=band===0?lerp(-3.1,-1.5,r()):band===1?lerp(-.7,.7,r()):lerp(1.5,3.1,r());
  const x=clamp(base,-LIM+bv.hw+.25,LIM-bv.hw-.25);
  const freq=lerp(.42,.66,r());
  const amp=min(lerp(.55,1.05,r()),(TUNE.bikeDriftMaxSpeed-.06)/freq);
  const rSlot=clamp(1.05+(i%3)*1.25,.9,LIM-bv.hw-.2);
  items.push({relS,x,baseX:x,rightSlotX:rSlot,row:i,variant:vi,hw:bv.hw,hl:bv.hl,
   driftAmp:amp,driftFreq:freq,driftPh:r()*PI*2});
 }
 items.sort((a,b)=>a.relS-b.relS);
 for(let i=2;i<items.length;i++){
  if(items[i].relS-items[i-2].relS<4.2)items[i].relS=items[i-2].relS+4.2;
 }
 const minLoose=items[0].relS;
 for(const it of items)it.relS-=minLoose;
 let maxLoose=items[items.length-1].relS;
 const minSpan=TUNE.bikeLenMin-1.4,maxSpan=TUNE.bikeLenMax-hlPlan*2-.2;
 if(maxLoose>0&&(maxLoose<minSpan||maxLoose>maxSpan)){
  const sc=clamp(maxLoose,minSpan,maxSpan)/maxLoose;
  for(const it of items)it.relS*=sc;
  maxLoose=items[items.length-1].relS;
 }
 const adjLen=maxLoose+hlPlan*2;
 for(let i=0;i<items.length;i++){items[i].row=i}
 return{items,len:adjLen,gaps:[]};
}

function inAnyPackZone(s,margin=TUNE.bikeZoneMargin){
 for(const pk of bikePacks){
  if(s>=pk.sTail-margin&&s<=pk.sHead+margin)return true;
 }
 return false;
}
const THREAT_ALL=['same','opp','road','debris'];
const ROAD_HAZARD_SET=new Set(['pothole','gravel','bump','puddle','plate']);
let threatSlots=['same','road'],threatRetire=null,threatEnter=null,nextThreatRotS=460,threatRotCursor=0;
function maxThreatTypes(s){return run(s)<TUNE.hazardDenseS?TUNE.maxThreatsEarly:TUNE.maxThreatsLate}
/* ---------- 公路自行車隊（roadbikes.js，由使用者提供的 GLB 減面而來） ---------- */
const RB_KINDS=['aero','climb','tt','gravel','classic'];
const RB_LOOK={ // 車衣、袖口／下擺、安全帽；bh 為握把半寬、tt 為計時車趴姿
 aero:{a:'#e9e6df',b:'#c3252b',h:'#c3252b',bh:.205},climb:{a:'#2467c4',b:'#f2f2ee',h:'#f2f2ee',bh:.205},
 tt:{a:'#f2c21b',b:'#1d1f24',h:'#1d1f24',bh:.075,tt:1},gravel:{a:'#e2702a',b:'#39434d',h:'#4b5a3a',bh:.228},classic:{a:'#1f8a5a',b:'#f4efe0',h:'#f4efe0',bh:.205}};
function rbLimb(g,a,b,r0,r1,k,n=7){ // 兩端粗細不同的肢體
 const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d),F=d.map(v=>v/L);let R=[-F[2],0,F[0]];const l=Math.hypot(...R);R=l<.01?[1,0,0]:R.map(v=>v/l);
 const V=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]],p=(o,q,rr)=>[0,1,2].map(i=>o[i]+(R[i]*cos(q)+V[i]*sin(q))*rr);
 for(let i=0;i<n;i++){const q=i/n*2*PI,w=(i+1)/n*2*PI;g.quad(p(a,q,r0),p(a,w,r0),p(b,w,r1),p(b,q,r1),k)}
}
function rbRider(g,L){
 const f=idf,A=col(L.a),B=col(L.b),H=col(L.h),SK=col('#c98f68'),BK=col('#16181c'),t=L.tt?1:0;
 const hip=[0,.985,.225],sh=[0,t?1.24:1.36,t?-.24:-.17];
 g.blob(f,0,.97,.235,.165,.13,.17,BK,1,0); // 車褲
 rbLimb(g,[0,.99,.2],[0,(hip[1]+sh[1])/2+.035,(hip[2]+sh[2])/2],.145,.165,A,9);rbLimb(g,[0,(hip[1]+sh[1])/2+.035,(hip[2]+sh[2])/2],[0,sh[1]-.01,sh[2]-.02],.165,.14,A,9);
 g.blob(f,0,sh[1]-.02,sh[2]-.01,.2,.115,.13,A,1,0);
 g.chamferBox(f,0,1.13,.07,.2,.09,.09,B,.02); // 車衣後口袋
 for(const s of[-1,1]){
  const S=[s*.175,sh[1]-.02,sh[2]-.02],hd=t?[s*.075,1.02,-.78]:[s*L.bh,.985,-.545],el=t?[s*.13,.99,-.46]:[s*(L.bh+.035),1.125,-.36],m=[0,1,2].map(i=>lerp(S[i],el[i],.55));
  rbLimb(g,S,m,.056,.052,B);rbLimb(g,m,el,.047,.042,SK);rbLimb(g,el,hd,.042,.034,SK);g.blob(f,...hd,.042,.036,.055,BK,1,0);
 }
 const hy=sh[1]+(t?.1:.15),hz=sh[2]-(t?.17:.15);
 rbLimb(g,[0,sh[1]+.03,sh[2]-.06],[0,hy-.02,hz+.03],.058,.055,SK);
 g.blob(f,0,hy,hz,.082,.1,.095,SK,1,0);g.blob(f,0,hy+.055,hz+.02,.108,.088,t?.2:.145,H,1,0);
 g.chamferBox(f,0,hy-.005,hz-.085,.15,.045,.035,BK,.012); // 風鏡
}
function rbLegs(g,ph){ // 曲柄轉到 ph 角度時的兩腿、曲柄與踏板
 const f=idf,SK=col('#c98f68'),BK=col('#16181c'),CR=col('#2a2c31'),SO=col('#f1f1ee'),bb=[.282,.082],T=.445,C=.44;
 for(const s of[-1,1]){
  const q=ph+(s>0?0:PI),py=bb[0]-cos(q)*.158,pz=bb[1]-sin(q)*.158,x=s*.115;
  rbLimb(g,[s*.07,bb[0],bb[1]],[s*.088,py,pz],.016,.014,CR,5);g.box(f,s*.125,py-.012,pz,.09,.024,.08,BK);
  const ay=py+.085,az=pz+.075,hy=.955,hz=.215; // 腳踝、髖
  let dy=ay-hy,dz=az-hz,D=min(Math.hypot(dy,dz),T+C-.004);const a=Math.acos(clamp((T*T+D*D-C*C)/(2*T*D),-1,1)),b=Math.atan2(dz,dy),k1=[hy+cos(b+a)*T,hz+sin(b+a)*T],k2=[hy+cos(b-a)*T,hz+sin(b-a)*T],k=k1[1]<k2[1]?k1:k2;
  const Hp=[s*.095,hy,hz],K_=[x,k[0],k[1]],M_=[0,1,2].map(i=>lerp(Hp[i],K_[i],.62));
  rbLimb(g,Hp,M_,.092,.072,BK);rbLimb(g,M_,K_,.066,.05,SK);g.blob(f,...K_,.054,.056,.056,SK,1,0);
  const An=[x,ay,az],Cf=[0,1,2].map(i=>lerp(K_[i],An[i],.4));rbLimb(g,K_,Cf,.05,.056,SK);rbLimb(g,Cf,An,.056,.034,SK);rbLimb(g,[0,1,2].map(i=>lerp(K_[i],An[i],.78)),An,.04,.038,SO);
  g.chamferBox(f,x,py+.012,pz+.01,.085,.075,.25,SO,.022,.9,.8);
 }
}
const rbSys={
 on:false,body:[],legs:[],m4:new T.Matrix4(),
 init(){
  const D=window.RBDATA;if(!D)return;this.on=true;
  const inst=(geo,cap,sh)=>{const m=new T.InstancedMesh(geo,M.obj,cap);m.count=0;m.visible=false;m.castShadow=sh;m.receiveShadow=true;m.frustumCulled=false;scene.add(m);return m};
  for(const k of RB_KINDS){const v=D.v[k],g=new Geo();rbRider(g,RB_LOOK[k]);this.body.push(inst(packGeo(v.g,v.q,D.pal,g),24,true))}
  for(let i=0;i<8;i++){const g=new Geo();rbLegs(g,i/8*2*PI);this.legs.push(inst(g.make(),40,false))}
 },
 draw(dt){
  if(!this.on)return;const nb=this.body.map(()=>0),nl=this.legs.map(()=>0);
  for(const c of cars){
   if(c.k!=='rbike')continue;const d=c.s-G.s;if(d<-12||d>330)continue;
   c.ped=(c.ped+abs(c.spd)*dt*.92)%(2*PI);at(c.s,Q);
   c.m.rotation.z=clamp(-Q.k*c.spd*abs(c.spd)/9.81,-.35,.35)+sin(c.ped)*.03;c.m.updateMatrix();
   const b=this.body[c.rb];if(nb[c.rb]<24)b.setMatrixAt(nb[c.rb]++,c.m.matrix);
   const p=floor(c.ped/(2*PI)*8)%8;if(d<150&&nl[p]<40)this.legs[p].setMatrixAt(nl[p]++,c.m.matrix);
   else if(d>=150&&nl[0]<40)this.legs[0].setMatrixAt(nl[0]++,c.m.matrix);
  }
  this.body.forEach((m,i)=>{m.count=nb[i];m.visible=nb[i]>0;m.instanceMatrix.needsUpdate=true});
  this.legs.forEach((m,i)=>{m.count=nl[i];m.visible=nl[i]>0;m.instanceMatrix.needsUpdate=true});
 }
};
// 車隊：雙排並行佔住一條車道，同向或對向都有。整隊共用車速
const rbGroups=[];let nextRB=1e9,rbOpp=null,rbWait=0;
function resetRB(auto,s0){rbOpp=null;rbGroups.length=0;nextRB=auto?1e9:s0+TUNE.rbStartS*(.6+Math.random()*2.4)}
function trySpawnRB(){
 if(!rbSys.on||G.auto||G.dead||G.s<nextRB||run(G.s)<TUNE.rbStartS)return;
 if(rbOpp===null){rbOpp=Math.random()<TUNE.rbOppChance;rbWait=G.s+260}
 if(G.s>rbWait){rbOpp=!rbOpp;rbWait=G.s+260} // 等太久就換方向
 const opp=rbOpp,rows=EZ.on?3:3+floor(Math.random()*3),len=(rows-1)*TUNE.rbRowGap,s=G.s+325;
 const busy=cars.some(o=>o.k!=='rock'&&(o.v>0)!==opp&&o.v!==0&&o.s+o.hl>s-14&&o.s-o.hl<s+len+14)||rbGroups.length>1||passPair||workSys.zones.some(z=>rbMeetsWork(s,opp?-1:1,z.s-6,z.end)||rbMeetsWork(s+len,opp?-1:1,z.s-6,z.end))
  ||(opp?willOncomingHitPack(s,-TUNE.rbV,true)||cars.some(o=>o.rearFast&&!o.passed||o.gaveUp&&o.s>G.s-40):bikePacks.some(pk=>pk.sHead>s-190&&pk.sTail<s+len+190)||wantBikePackSoon()||reservedForUpcomingPack(s,false)||cars.some(o=>o.rearFast||o.pileT));
 if(busy){if(opp)nextOpp=max(nextOpp,s+len+20);else nextCar=max(nextCar,s+len+20);nextRB=G.s+3;return} // 先讓出空位
 rbOpp=null;
 const gp={v:TUNE.rbV+(Math.random()-.5)*1.6,spd:0,sg:opp?-1:1,list:[],scored:false};gp.spd=gp.v;
 const inner=opp&&Math.random()<.5,mid=opp?-2.15:2.2,dm=OPP_FULL_MID+(inner?1:-1)*TUNE.divOppW*.25,cols=EZ.on?[.7]:[-.8,.8];
 for(let i=0;i<rows;i++)for(const cx of cols){
  if(i===rows-1&&cols.length>1&&cx<0&&Math.random()<.4)continue; // 最後一排有時只有一個人
  const jx=(Math.random()-.5)*.24,js=(Math.random()-.5)*.6;
  const c=addCar('rbike',s+i*TUNE.rbRowGap+js,mid+cx+jx,gp.sg*gp.v,opp?{oppLane:inner?0:1,divX:dm+cx+jx}:{sameLane:0});
  c.rb=floor(Math.random()*RB_KINDS.length);c.ped=Math.random()*2*PI;c.grp=gp;c.col=cx<0?-1:1;gp.list.push(c);
 }
 rbGroups.push(gp);nextRB=G.s+lerp(TUNE.rbGapMin*.6,TUNE.rbGapMax*1.35,Math.random()**1.25)*EZ.gap;
 if(opp)nextOpp=max(nextOpp,s+len+30);else nextCar=max(nextCar,s+len+30);
}
// 整隊一起減速；後面的車跟在車隊後面，不會穿過去
function limitRB(tMag,dt){
 for(let gi=rbGroups.length-1;gi>=0;gi--){
  const gp=rbGroups[gi],sg=gp.sg;gp.list=gp.list.filter(c=>!c.gone);if(!gp.list.length){rbGroups.splice(gi,1);continue}
  let hd=-1e9,tl=1e9,x0=1e9,x1=-1e9;for(const c of gp.list){const u=c.s*sg,x=c.cx??c.x;hd=max(hd,u);tl=min(tl,u);const xn=sg>0?c.x:x;x0=min(x0,x,xn);x1=max(x1,x,xn)}
  let m=gp.v;
  for(let i=0;i<cars.length;i++){
   const o=cars[i];if(o.grp===gp||o.k==='bike'||o.k==='rock'||o.v*sg<0)continue;const ox=o.cx??o.x;if(ox+o.hw<x0-.45||ox-o.hw>x1+.45)continue;
   const u=o.s*sg,ov=abs(o.spd);
   if(u>hd){const q=u-o.hl-hd-4.5;if(q<70)m=min(m,q<=0?ov:sqrt(ov*ov+2*2.5*q))}
   else if(u<tl&&o.v!==0){const q=tl-1-u-o.hl-3.5;if(q<150)tMag[i]=min(tMag[i],q<=0?max(0,gp.spd-1):sqrt(gp.spd*gp.spd+2*TUNE.staggerPlanDecel*q))}
  }
  if(sg>0)for(const pk of bikePacks)if(pk.sTail>hd){const q=pk.sTail-hd-8;if(q<60)m=min(m,q<=0?pk.spd:sqrt(pk.spd*pk.spd+5*q))}
  gp.spd=max(0,gp.spd+clamp(m-gp.spd,-6*dt,2*dt));
  for(let i=0;i<cars.length;i++)if(cars[i].grp===gp){tMag[i]=gp.spd;cars[i].spd=sg*gp.spd}
 }
}
/* ---------- 道路施工（workvehicles.js）：停在路上的工程車、緩衝車、高空作業車 ---------- */
const workSys={
 on:false,zones:[],next:1e9,cone:null,signs:[],OB:new T.Object3D(),
 init(){
  if(!VT.patrol||!VT.cushion)return;this.on=true;
  const g=new Geo(),f=idf,O_=col('#e8590c'),W=col('#f3f1ea');
  g.box(f,0,.02,0,.4,.04,.4,O_);g.cyl(f,0,.04,0,.165,.115,.24,10,O_);g.cyl(f,0,.28,0,.115,.075,.18,10,W);g.cyl(f,0,.46,0,.075,.03,.24,10,O_);
  this.cone=new T.InstancedMesh(g.make(),M.obj,48);this.cone.count=0;this.cone.castShadow=true;this.cone.frustumCulled=false;scene.add(this.cone);
  for(let i=0;i<2;i++){
   const b=board('',512,512,(c,w,h)=>{c.fillStyle='#e8590c';c.fillRect(0,0,w,h);c.strokeStyle='#141414';c.lineWidth=16;c.strokeRect(20,20,w-40,h-40);c.fillStyle='#141414';c.textAlign='center';c.textBaseline='middle';c.font='900 176px '+FT;c.fillText('道路',w/2,170);c.fillText('施工',w/2,354)});
   const G_=new T.Group(),q=new Geo(),PO=col('#8f9498');for(const x of[-.42,.42]){q.cyl(f,x,0,0,.03,.03,1.15,6,PO);q.box(f,x,.02,0,.06,.04,.7,PO)}
   const m=new T.Mesh(q.make(),M.obj);b.position.set(0,1.22,.05);b.scale.set(1.15,1.15,1);G_.add(m,b);G_.visible=false;scene.add(G_);this.signs.push(G_);
  }
 },
 reset(auto,s0){this.zones.length=0;this.next=auto?1e9:s0+TUNE.workStartS*(.7+Math.random()*2.2);for(const g of this.signs)g.visible=false;if(this.cone)this.cone.count=0},
 trySpawn(){
  if(!this.on||G.auto||G.dead||G.s<this.next||run(G.s)<TUNE.workStartS||this.zones.length>1)return;
  let s=G.s+335;const r=Math.random(),type=r<.3?'patrol':r<.56?'cushion':r<.84?'both':'bucket';
  if(type==='bucket')s=Math.ceil(s/30)*30-2.4; // 吊臂對準電線桿
  const L={patrol:[['patrol',0,2.55]],cushion:[['cushion',0,2.4]],both:[['cushion',0,2.4],['patrol',22,2.5]],bucket:[['bucket',0,2.95]]}[type];
  const a=s-TUNE.workSignLead-4,b=s+L[L.length-1][1]+12;
  const bad=()=>{
   for(let u=a;u<b;u+=3)if(inShed(u)||divA(u)>0&&divA(u)<1||u>s-34&&postAt(u))return 1; // 也避開中央立竿，左邊要留得出路
   if(rbGroups.some(gp=>gp.list.some(c=>!c.gone&&rbMeetsWork(c.s,gp.sg,s-6,b))))return 1;
   if(EZ.on&&type==='both')return 1;
   if(inKickZone(s)||hazardBlockedByPack(s)||nearLandmark(s))return 1;
   if(bikePacks.some(pk=>pk.sHead>G.s-40&&pk.sTail<b+60)||cars.some(o=>o.s+o.hl>s-16&&o.s-o.hl<b&&(o.v>=0||o.k==='bike')))return 1;
   if(hazards.some(h=>h.s>s-20&&h.s<b&&(h.blocking||h.category==='kicker')))return 1;
   return L.some(([k,d,x])=>!hasPassableLane(s+d,x,VT[k].hw,VT[k].hl,null,0,true));
  };
  if(bad()){this.next=G.s+9;nextCar=max(nextCar,b+22);return}
  const z={s,list:L.map(([k,d,x])=>addCar('rock',s+d,x,0,{vk:k})),cones:[],sign:-1,end:b};
  const f=z.list[0],e=z.list[z.list.length-1],lx=f.x-f.hw-.38,s0=f.s-f.hl;
  for(let i=0;i<5;i++)z.cones.push({s:s0-3-i*3.1,x:min(4.25,lx+.15+i*((4.2-lx)/4.4))}); // 斜斜排出去的三角錐
  for(let u=s0+1;u<e.s+e.hl+1;u+=5)z.cones.push({s:u,x:lx});
  z.signS=s-TUNE.workSignLead;for(let i=0;i<9&&(rampA(z.signS)>0||ditchAt(z.signS)||nearStop(z.signS,5)||nearKm(z.signS,4));i++)z.signS-=3;
  z.sign=this.signs.findIndex(g=>!g.visible);if(z.sign>=0)this.signs[z.sign].visible=true;
  this.zones.push(z);this.next=G.s+lerp(TUNE.workGapMin,TUNE.workGapMax,Math.random())*EZ.gap;nextCar=max(nextCar,b+22);
 },
 draw(dt){
  if(!this.on)return;let n=0;const B=this.OB;
  for(let i=this.zones.length-1;i>=0;i--){
   const z=this.zones[i],gone=z.list.every(c=>c.gone);
   if(gone||G.s>z.end+14){if(z.sign>=0)this.signs[z.sign].visible=false;this.zones.splice(i,1);continue}
   if(z.sign>=0){const p=at(z.signS,Q),x=4.2,g=this.signs[z.sign];g.position.set(p.x+cos(p.h)*x,p.y+.01,p.z+sin(p.h)*x);g.rotation.y=-p.h}
   for(const c of z.cones){
    if(!c.fly){
     let hit=!G.auto&&!G.dead&&!G.air&&abs(G.s-c.s)<.45&&abs(G.x-c.x)<.42,v=G.v;
     if(hit){G.v*=.97;sfx.hit(900,120,.14,.5,'bandpass');G.shake=max(G.shake||0,.12)}
     else for(const o of cars)if(o.v!==0&&abs(o.s-c.s)<o.hl+.15&&abs((o.cx??o.x)-c.x)<o.hw+.1){hit=true;v=o.spd;break}
     if(hit){c.fly=1;c.vs=v*(.7+Math.random()*.3);c.vx=(Math.random()-.5)*5;c.vy=2.4+Math.random()*2;c.y=0;c.r=0;c.rv=(Math.random()-.5)*16}
    }else if(dt&&c.fly<2){
     c.vy-=9.8*dt;c.y+=c.vy*dt;c.s+=c.vs*dt;c.x+=c.vx*dt;c.r+=c.rv*dt;
     if(c.y<=.16&&c.vy<0){c.y=.16;c.vy*=-.35;c.vs*=.6;c.vx*=.6;c.rv*=.6;if(abs(c.vs)<.8){c.fly=2;c.r=PI/2}}
    }
    if(n>=48||c.s<G.s-10||abs(c.x)>6.5)continue;
    const p=at(c.s,Q);B.position.set(p.x+cos(p.h)*c.x,p.y+(c.fly?c.y:.03),p.z+sin(p.h)*c.x);B.rotation.set(c.r||0,-p.h,0);B.updateMatrix();this.cone.setMatrixAt(n++,B.matrix);
   }
  }
  this.cone.count=n;this.cone.visible=n>0;this.cone.instanceMatrix.needsUpdate=true;
  if(!dt||G.auto)return;
  for(const c of cars){ // 灑水車噴水、掃街車揚塵
   if(c.k!=='water'&&c.k!=='sweeper')continue;const d=c.s-G.s;if(d<-6||d>85)continue;
   if(c.k==='water'){if(Math.random()<dt*34)puff(carWorld({s:c.s-Math.sign(c.v)*(c.hl+.15)},(c.cx??c.x)+(Math.random()-.5)*2.4,.32),[(Math.random()-.5)*2.4,.5+Math.random()*.8,(Math.random()-.5)*2.4],[.78,.88,.95,.5],.22,.55)}
   else if(Math.random()<dt*9)puff(carWorld(c,(c.cx??c.x)+(Math.random()<.5?-1.5:1.5),.12),[(Math.random()-.5)*1.4,.4,(Math.random()-.5)*1.4],[.72,.66,.56,.3],.3,.8);
  }
 }
};
// 公路車隊會不會跟玩家在施工處碰頭：用目前車速推算相遇或追上的位置，前後留寬一點
function rbMeetsWork(sRB,sg,za,zb){
 const d=sRB-G.s;if(d<-5)return false;const v=clamp(G.v,12,27);
 if(sg<0){const lo=G.s+d*12/(12+TUNE.rbV),hi=G.s+d*27/(27+TUNE.rbV);return hi>za-TUNE.workClear&&lo<zb+TUNE.workClear*.6}
 const m=G.s+(v>TUNE.rbV+2?d*v/(v-TUNE.rbV):1e4);return sRB<zb+25&&m>za-TUNE.workClear; // 同向：還沒追上車隊，車隊就先到施工處
}
const nearLandmark=s=>LANDMARKS.some(o=>o.half&&abs(s-o.s)<20);
function threatKindOfCar(c){return c.k==='bike'?'pack':c.k==='rock'?'debris':c.v<0?'opp':'same'}
function threatKindOfHazard(h){return ROAD_HAZARD_SET.has(h.kind)?'road':'debris'}
function getThreatsAhead(lo=G.s,hi=1e9){
 const st=new Set();
 for(const c of cars){
  if(c.s+c.hl<lo||c.s-c.hl>hi||(c.v<0&&!c.pair))continue; // 守在自己車道的對向車不算威脅，只有逆向超車那組才算
  st.add(threatKindOfCar(c));
 }
 for(const h of hazards){
  if(h.state==='flying')continue;
  if(h.s+h.hl<lo||h.s-h.hl>hi||h.kind==='kicker')continue; // 跳台是機會，不算威脅
  st.add(threatKindOfHazard(h));
 }
 return st;
}
function resetThreatSched(){
 threatSlots=['same','road'];
 threatRetire=null;
 threatEnter=null;
 nextThreatRotS=runOff+460;
 threatRotCursor=0;
}
function updateThreatSched(){
 if(G.auto||G.dead)return;
 const cap=maxThreatTypes(G.s);
 const present=getThreatsAhead(G.s-2);
 if(threatSlots.length<cap&&!threatEnter){
  const cand=THREAT_ALL.filter(t=>!threatSlots.includes(t)&&t!==threatRetire);
  if(cand.length){
   const pick=cand.includes('opp')?'opp':cand[floor(Math.random()*cand.length)];
   threatSlots.push(pick);
  }
 }
 if(threatRetire&&!present.has(threatRetire)){
  const idx=threatSlots.indexOf(threatRetire);
  if(idx>=0)threatSlots.splice(idx,1);
  threatRetire=null;
  if(threatEnter&&threatSlots.length<cap&&!threatSlots.includes(threatEnter)){
   threatSlots.push(threatEnter);
  }
  threatEnter=null;
 }
 if(!threatRetire&&!bikePacks.length&&G.s>=nextThreatRotS){
  const rotCand=threatSlots.filter(t=>t!=='pack');
  const unused=THREAT_ALL.filter(t=>!threatSlots.includes(t));
  if(rotCand.length&&unused.length){
   // 輪流退場最久的一項，避免特定類型（如對向車）永遠被餓死
   threatRetire=rotCand[0];
   if(run(G.s)<1000&&unused.includes('opp'))threatEnter='opp';
   else threatEnter=unused[threatRotCursor++%unused.length];
  }
  nextThreatRotS=G.s+lerp(TUNE.threatRotMinS,TUNE.threatRotMaxS,Math.random());
 }
}
function canSpawnThreat(type){
 if(G.auto||G.dead)return false;
 if(type===threatRetire)return false;
 const cap=maxThreatTypes(G.s);
 const present=getThreatsAhead(G.s-2);
 if(present.has(type))return true;
 if(!threatSlots.includes(type))return false;
 if(present.size>=cap)return false;
 return true;
}
function willOncomingHitPack(s,v,ownLane){ // ownLane：守在自己車道，只需避免真的撞上車隊
 for(const pk of bikePacks){
  const relV=pk.v-v;
  if(relV<=.1)continue;
  const tEnter=(s-TUNE.bikeZoneMargin-pk.sHead)/relV;
  const tExit=(s+TUNE.bikeZoneMargin-pk.sTail)/relV;
  const tHi=max(tEnter,tExit);
  if(tHi>=0){
   const tailAtMeet=pk.sTail+pk.v*max(0,min(tEnter,tExit));
   if(tailAtMeet>G.s-25&&s>pk.sTail-TUNE.bikeZoneMargin)return true;
  }
  // 確保對向車不會在玩家剛穿過車隊時位於 80m 喘息段內
  if(!ownLane&&pk.sHead>G.s){
   const pRel=max(4,G.v-pk.v);
   const tPass=(pk.sHead-G.s)/pRel;
   const headPass=pk.sHead+pk.v*tPass;
   const oppPass=s+v*tPass;
   if(oppPass>=headPass-20&&oppPass<=headPass+TUNE.bikeRestDist+18)return true;
  }
 }
 if(!ownLane&&(G.restUntilS||0)>G.s&&s>=G.s&&s<=G.restUntilS+90)return true;
 return false;
}
function canSeePack(sTail,sHead){
 for(let ss=max(0,floor(G.s/3)*3);ss<=sTail+6;ss+=3){
  if(shed(ss))return false;
 }
 const p0=at(G.s,{});
 const pLook=at(G.s+9,{});
 const pT=at(sTail,{});
 const dx=pT.x-p0.x,dz=pT.z-p0.z,dist=Math.hypot(dx,dz);
 if(dist<1)return false;
 const camAng=Math.atan2(pLook.x-p0.x,-(pLook.z-p0.z));
 const angToPack=Math.atan2(dx,-dz);
 let dAng=angToPack-camAng;
 while(dAng>PI)dAng-=2*PI;
 while(dAng<-PI)dAng+=2*PI;
 if(abs(dAng)>TUNE.bikeLosMaxAngle)return false;
 let dh=pT.h-p0.h;
 while(dh>PI)dh-=2*PI;
 while(dh<-PI)dh+=2*PI;
 if(abs(dh)>.85)return false;
 // 檢查玩家到車隊之間的視線是否被右側山壁遮擋（左側為太平洋無遮蔽）
 const x0=p0.x+cos(p0.h)*G.x,z0=p0.z+sin(p0.h)*G.x;
 const x1=pT.x,z1=pT.z;
 const steps=max(4,floor((sTail-G.s)/8));
 for(let i=1;i<steps;i++){
  const t=i/steps,ss=lerp(G.s,sTail,t);
  const pm=at(ss,Q2);
  const rx=lerp(x0,x1,t)-pm.x,rz=lerp(z0,z1,t)-pm.z;
  const lat=rx*cos(pm.h)+rz*sin(pm.h);
  if(lat>TUNE.bikeLosMaxRight||lat<-TUNE.bikeLosMaxLeft)return false;
 }
 return true;
}
function hasConflictForPack(sTail,sHead,skipOpp){
 const m=TUNE.bikeZoneMargin+6;
 const other=getThreatsAhead(G.s-2,G.s+144);other.delete('pack');
 if(other.size>=maxThreatTypes(G.s))return true;
 for(const c of cars){
  if(c.v<0){
   if(!skipOpp&&c.s>=sTail-m&&c.s<=sHead+TUNE.bikeOncomingAhead)return true;
  }else if(c.k==='rock'){
   if(c.s>=sTail-m&&c.s<=min(sHead+TUNE.bikeHazardLeadBuf,G.s+150))return true;
  }else if(c.s>=sTail-m&&c.s<=sHead+135){
   return true;
  }
 }
 for(const h of hazards){
  if(!h.blocking||h.state==='flying')continue;
  if(h.s>=sTail-m&&h.s<=min(sHead+m,G.s+155))return true;
 }
 return false;
}
function spawnBikePack(sTail,opts={}){
 const r=opts.rng||Math.random;
 const d=clamp((run(sTail)-TUNE.bikeStartS)/4200,0,1);
 const formation=opts.formation||BIKE_FORMATIONS[floor(r()*BIKE_FORMATIONS.length)];
 const nDefault=clamp(Math.round(lerp(4,8,d)+(r()-.4)*1.6),TUNE.bikePackMinN,TUNE.bikePackMaxN);
 const n=clamp(Math.round(opts.n??nDefault),TUNE.bikePackMinN,TUNE.bikePackMaxN);
 const v=clamp(opts.v??lerp(TUNE.bikeSpeedMin,TUNE.bikeSpeedMax,r()),TUNE.bikeSpeedMin,TUNE.bikeSpeedMax);
 const lay=buildFormationLayout(formation,n,r);
 // 若遠端視線外有任何障礙或落石，先清掉，保證車隊前後 80m 與喘息段乾淨
 if(!opts.keepHazards){
  const m=TUNE.bikeZoneMargin+6;
  for(let i=hazards.length-1;i>=0;i--){
   const h=hazards[i];
   if(h.state!=='flying'&&h.s>=sTail-m&&h.s<=sTail+lay.len+TUNE.bikeHazardLeadBuf&&(opts.force||h.s-G.s>=145)){
    rmHazard(i);
   }
  }
  for(let i=cars.length-1;i>=0;i--){
   const c=cars[i];
   if(c.k==='rock'&&c.s>=sTail-m&&c.s<=sTail+lay.len+TUNE.bikeHazardLeadBuf&&(opts.force||c.s-G.s>=145)){
    rmCar(i);
   }
  }
 }
 const group=nextGroupId++;
 const maxRelS=lay.items.reduce((a,b)=>max(a,b.relS),0);
 const sHeadBase=sTail+maxRelS;
 let spawnCompact=false;
 for(let ss=sTail;ss<=sHeadBase+25;ss+=6){if(isSharpCurve(ss)){spawnCompact=true;break}}
 const bikes=[];
 for(const it of lay.items){
  const relToHead=it.relS-maxRelS;
  const initX=spawnCompact?clamp(it.rightSlotX,.48,LIM-it.hw):it.x;
  const c=addCar('bike',sHeadBase+relToHead,initX,v,{
   group,formation,relS:relToHead,row:it.row,variant:it.variant,
   baseX:it.baseX,rightSlotX:it.rightSlotX,
   driftAmp:it.driftAmp,driftFreq:it.driftFreq,driftPh:it.driftPh
  });
  at(c.s,Q);
  c.m.position.set(Q.x+cos(Q.h)*c.x,Q.y+.02,Q.z+sin(Q.h)*c.x);
  c.m.rotation.set(0,0,0);c.m.rotation.order='YXZ';
  c.m.rotation.y=-Q.h;c.m.rotation.x=Math.atan(Q.g);
  bikes.push(c);
 }
 const pk={
  group,formation,v,spd:v,s:sHeadBase,sTail,sHead:sHeadBase,len:lay.len,
  bikes,hit:false,cleared:false,yieldsUsed:0,yieldCooldown:0,braking:false,
  yieldedRows:new Set(),lastYieldInfo:null,gaps:lay.gaps
 };
 separatePackBikes(pk,0);
 for(const c of bikes){
  at(c.s,Q);
  c.m.position.set(Q.x+cos(Q.h)*c.x,Q.y+.02,Q.z+sin(Q.h)*c.x);
 }
 bikePacks.push(pk);
 return pk;
}
function triggerPackYield(pk){
 // 優先找玩家前方 25m 內尚未讓過路的最近一排
 let ahead=pk.bikes.filter(b=>b.s>G.s-.5&&b.s-G.s<=TUNE.bikeSlideTriggerDist+4&&!pk.yieldedRows.has(b.row)).sort((a,b)=>a.s-b.s);
 if(!ahead.length)return false;
 const b0=ahead[0];
 const rowBikes=ahead.filter(b=>abs(b.s-b0.s)<3.5).sort((a,b)=>a.x-b.x);
 const targetGap=TUNE.bikeYieldGap;
 const compact=pk.bikes.some(b=>isSharpCurve(b.s)||isSharpCurve(b.s+18));
 const minBound=compact?.48:-LIM;
 const maxBound=LIM;
 // 找出最接近玩家且尚未夠寬的雙車縫隙
 let bestPair=null,bestScore=1e9;
 for(let i=0;i<rowBikes.length-1;i++){
  const L=rowBikes[i],Rt=rowBikes[i+1];
  const gap=(Rt.x-Rt.hw)-(L.x+L.hw);
  const mid=(L.x+Rt.x)*.5;
  if(gap>=targetGap-.05)continue;
  const sc=abs(mid-G.x)+max(0,gap-1.9)*2;
  if(sc<bestScore){bestScore=sc;bestPair=[L,Rt,i]}
 }
 if(bestPair){
  const[L,Rt,idx]=bestPair;
  const curGap=(Rt.x-Rt.hw)-(L.x+L.hw);
  let need=max(0,targetGap-curGap);
  const leftLim=idx>0?rowBikes[idx-1].x+rowBikes[idx-1].hw+.25+L.hw:minBound+L.hw;
  const rightLim=idx+2<rowBikes.length?rowBikes[idx+2].x-rowBikes[idx+2].hw-.25-Rt.hw:maxBound-Rt.hw;
  const roomL=max(0,L.x-leftLim),roomR=max(0,rightLim-Rt.x);
  let pushL=min(roomL,need*.5),pushR=min(roomR,need*.5);
  const rem=need-(pushL+pushR);
  if(rem>0){
   const extraL=min(roomL-pushL,rem);pushL+=extraL;
   const extraR=min(roomR-pushR,rem-extraL);pushR+=extraR;
  }
  if(pushL+pushR<.12)return false;
  L.yieldTargetX=clamp(L.x-pushL,leftLim,LIM-L.hw);L.baseX=L.yieldTargetX;
  Rt.yieldTargetX=clamp(Rt.x+pushR,minBound+Rt.hw,rightLim);Rt.baseX=Rt.yieldTargetX;
  L.yieldT=Rt.yieldT=2.8;L.lookBackT=Rt.lookBackT=1.5;L.waveT=.9;
  for(const rb of rowBikes)pk.yieldedRows.add(rb.row);
  pk.lastYieldInfo={mode:'pair',bikes:[L,Rt],expectedGap:(Rt.yieldTargetX-Rt.hw)-(L.yieldTargetX+L.hw)};
 }else{
  // 單台重機往玩家相反側讓開
  const b=rowBikes.reduce((p,c)=>abs(c.x-G.x)<abs(p.x-G.x)?c:p,rowBikes[0]);
  let dir=b.x>=G.x?1:-1;
  const bi=rowBikes.indexOf(b);
  const leftLim=bi>0?rowBikes[bi-1].x+rowBikes[bi-1].hw+.25+b.hw:minBound+b.hw;
  const rightLim=bi+1<rowBikes.length?rowBikes[bi+1].x-rowBikes[bi+1].hw-.25-b.hw:maxBound-b.hw;
  if(dir>0&&rightLim-b.x<.5&&b.x-leftLim>.5)dir=-1;
  else if(dir<0&&b.x-leftLim<.5&&rightLim-b.x>.5)dir=1;
  const shift=max(.85,targetGap*.5+b.hw-abs(b.x-G.x)+.25);
  const nx=clamp(b.x+dir*shift,leftLim,rightLim);
  if(abs(nx-b.x)<.15)return false;
  b.yieldTargetX=nx;b.baseX=nx;b.yieldT=2.8;b.lookBackT=1.5;b.waveT=.9;
  for(const rb of rowBikes)pk.yieldedRows.add(rb.row);
  pk.lastYieldInfo={mode:'single',bikes:[b],expectedGap:abs(nx-G.x)};
 }
 pk.yieldsUsed++;
 pk.yieldCooldown=TUNE.bikeYieldCooldown;
 return true;
}
function spawnBikePackTest(opts={}){
 const ds=opts.ds??120;
 const sTail=max(20,G.s+ds);
 const pk=spawnBikePack(sTail,{
  formation:opts.formation,
  n:opts.n??6,
  v:opts.v,
  force:true,
  keepHazards:!!opts.keepHazards
 });
 return pk;
}
function wantBikePackSoon(){
 if(G.auto||G.dead)return false;
 const sTail=G.s+TUNE.bikeSpawnMinDs;
 if(run(sTail)<TUNE.bikeStartS||sTail<nextBikeS)return false;
 if(bikePacks.some(pk=>pk.sHead>G.s-10&&pk.sTail-G.s<240))return false;
 return true;
}
function reservedForUpcomingPack(s,isOncoming){
 if(G.auto||G.dead)return false;
 if(s>=nextBikeS-TUNE.bikeZoneMargin&&s<=nextBikeS+(isOncoming?340:200))return true;
 return false;
}
function updateBikePacksSpawn(){
 if(!wantBikePackSoon())return;
 const d=clamp((run(G.s+TUNE.bikeSpawnMinDs)-TUNE.bikeStartS)/4200,0,1);
 const estLen=lerp(22,36,d);
 for(const ds of[TUNE.bikeSpawnMinDs,138,150]){
  const sTail=G.s+ds,sHead=sTail+estLen;
  if(run(sTail)<TUNE.bikeStartS||sTail<nextBikeS)continue;
  if(!canSeePack(sTail,sHead))continue;
  if(hasConflictForPack(sTail,sHead)){if(!hasConflictForPack(sTail,sHead,true))oppHoldT=G.t+9;continue} // 只差對向車還沒清空：先暫停對向來車
  spawnBikePack(sTail);
  nextBikeS=sTail+lerp(TUNE.bikeGapMin,TUNE.bikeGapMax,Math.random())*EZ.gap;
  return;
 }
}
function separatePackBikes(pk,dt){
 const bikes=pk.bikes;
 if(bikes.length<2)return;
 for(let pass=0;pass<4;pass++){
  let moved=false;
  for(let i=0;i<bikes.length;i++){
   const a=bikes[i];
   for(let j=i+1;j<bikes.length;j++){
    const b=bikes[j];
    if(abs(a.s-b.s)>=a.hl+b.hl+.18)continue;
    const minSep=a.hw+b.hw+TUNE.bikeMinSepX;
    const dx=b.x-a.x;
    if(abs(dx)>=minSep)continue;
    moved=true;
    const dir=dx>1e-4?1:(dx<-1e-4?-1:(b.baseX>=a.baseX?1:-1));
    const need=minSep-abs(dx);
    const aMin=-LIM+a.hw,aMax=LIM-a.hw,bMin=-LIM+b.hw,bMax=LIM-b.hw;
    if(a.driftFrozen&&!b.driftFrozen){
     const nb=clamp(b.x+dir*need,bMin,bMax);
     const rem=need-abs(nb-b.x);
     b.x=nb;
     if(rem>1e-4)a.x=clamp(a.x-dir*rem,aMin,aMax);
    }else if(b.driftFrozen&&!a.driftFrozen){
     const na=clamp(a.x-dir*need,aMin,aMax);
     const rem=need-abs(na-a.x);
     a.x=na;
     if(rem>1e-4)b.x=clamp(b.x+dir*rem,bMin,bMax);
    }else{
     const half=need*.5;
     const na=clamp(a.x-dir*half,aMin,aMax);
     const nb=clamp(b.x+dir*half,bMin,bMax);
     const got=abs(na-a.x)+abs(nb-b.x);
     a.x=na;b.x=nb;
     if(got<need-1e-4){
      const rem=need-got;
      if(dir>0){b.x=clamp(b.x+rem,bMin,bMax);a.x=clamp(a.x-max(0,minSep-(b.x-a.x)),aMin,aMax)}
      else{a.x=clamp(a.x+rem,aMin,aMax);b.x=clamp(b.x-max(0,minSep-(a.x-b.x)),bMin,bMax)}
     }
    }
   }
  }
  if(!moved)break;
 }
 for(const b of bikes){
  b.x=clamp(b.x,-LIM+b.hw,LIM-b.hw);
  b.cx=b.x;
  if(dt>1e-4&&b._prevX!==undefined)b.latV=(b.x-b._prevX)/dt;
 }
}
function updateBikePacks(dt){
 for(let pi=bikePacks.length-1;pi>=0;pi--){
  const pk=bikePacks[pi];
  pk.bikes=pk.bikes.filter(b=>cars.includes(b));
  if(!pk.bikes.length){bikePacks.splice(pi,1);continue}
  if(pk.yieldCooldown>0)pk.yieldCooldown=max(0,pk.yieldCooldown-dt);
  let minS=1e9,maxS=-1e9;
  for(const b of pk.bikes){if(b.s-b.hl<minS)minS=b.s-b.hl;if(b.s+b.hl>maxS)maxS=b.s+b.hl}
  pk.sTail=minS;pk.sHead=maxS;
  // 甩尾讓路：玩家在車隊後方 25m 內甩尾時觸發，每隊最多兩次
  if(!G.dead&&!G.auto&&G.on&&pk.yieldsUsed<TUNE.bikeYieldMaxCount&&pk.yieldCooldown<=0){
   if(pk.sTail-G.s<=TUNE.bikeSlideTriggerDist&&pk.sHead-G.s>=-1){
    triggerPackYield(pk);
   }
  }
  // 判斷是否接近或進入半徑 < 45m 急彎（提早 50m 切回同向車道），或極端狀況有對向車迫近
  let compactRight=false;
  for(let ss=pk.sTail;ss<=pk.sHead+50;ss+=6){if(isSharpCurve(ss)){compactRight=true;break}}
  if(!compactRight){
   for(const o of cars){
    if(o.v<0&&o.s>=pk.sTail-15&&o.s<=pk.sHead+65){compactRight=true;break}
   }
  }
  // 整隊共用速度（絕不被單台跟車邏輯拆散或停滯）
  let wantV=pk.v;
  for(const o of cars){
   if(o.v>0&&o.k!=='bike'&&o.s>pk.sHead&&o.s-o.hl-(pk.sHead)<24){
    const gap=o.s-o.hl-pk.sHead-6;
    const lim=gap<=0?max(0,o.spd):sqrt(max(0,o.spd)*max(0,o.spd)+2*TUNE.staggerPlanDecel*gap);
    wantV=min(wantV,lim);
   }
  }
  const prevSpd=pk.spd;
  pk.spd=max(0,pk.spd+clamp(wantV-pk.spd,-TUNE.staggerMaxDecel*dt,TUNE.staggerMaxAccel*dt));
  const decel=(prevSpd-pk.spd)/max(dt,1e-4);
  pk.braking=(pk.spd<pk.v-.35)||(decel>.45);
  const headOff=pk.sHead-pk.s,prevSHead=pk.sHead;
  pk.s+=pk.spd*dt;
  for(const o of cars){
   if(o.v>0&&o.k!=='bike'&&o.s-o.hl>=prevSHead-.5){
    const maxHead=o.s-o.hl-1.5;
    if(pk.s+headOff>maxHead){pk.s=maxHead-headOff;pk.spd=min(pk.spd,max(0,o.spd));pk.braking=true}
   }
  }
  // 更新每台重機的縱向鎖定位置、橫向飄移／讓路／急彎閃避、傾角與騎士動作
  const maxDriftStep=TUNE.bikeDriftMaxSpeed*dt;
  const maxYieldStep=TUNE.bikeYieldSpeed*dt;
  for(const b of pk.bikes){
   b.animT+=dt;
   b.v=pk.v;b.spd=pk.spd;
   b.s=pk.s+b.relS;
   b.driftFrozen=!G.auto&&b.s-G.s<=TUNE.bikeFreezeDist&&b.s-G.s>=-b.hl-1;
   if(b.yieldT>0)b.yieldT=max(0,b.yieldT-dt);
   if(b.lookBackT>0)b.lookBackT=max(0,b.lookBackT-dt);
   if(b.waveT>0)b.waveT=max(0,b.waveT-dt);
   b._prevX=b.x;
   if(b.yieldT>0&&b.yieldTargetX!==null){
    const tgt=compactRight?clamp(b.yieldTargetX,.48,LIM-b.hw):clamp(b.yieldTargetX,-LIM+b.hw,LIM-b.hw);
    b.x+=clamp(tgt-b.x,-maxYieldStep,maxYieldStep);
   }else if(compactRight){
    if(!b.driftFrozen){
     const tgt=clamp(b.rightSlotX,.48,LIM-b.hw);
     b.x+=clamp(tgt-b.x,-2.2*dt,2.2*dt);
    }
   }else if(!b.driftFrozen){
    let tgt=b.baseX;
    if(b.formation==='loose'){
     tgt=clamp(b.baseX+sin(b.animT*b.driftFreq+b.driftPh)*b.driftAmp,-LIM+b.hw+.15,LIM-b.hw-.15);
     // 避免與鄰近重機重疊或把縫隙擠小到 1.5m 以下
     for(const o of pk.bikes){
      if(o===b||abs(o.s-b.s)>3.6)continue;
      const minSep=b.hw+o.hw+.35;
      if(abs(tgt-o.x)<minSep)tgt=clamp(o.x+(b.x>=o.x?1:-1)*minSep,-LIM+b.hw+.15,LIM-b.hw-.15);
     }
    }
    b.x+=clamp(tgt-b.x,-maxDriftStep,maxDriftStep);
   }
   b.x=clamp(b.x,-LIM+b.hw,LIM-b.hw);
   b.braking=pk.braking||b.yieldT>2.2;
   // 偶爾轉頭看後面或揮手
   const dsP=b.s-G.s;
   if(b.lookBackT<=0&&dsP>4&&dsP<45&&Math.random()<dt*.06)b.lookBackT=1.2+Math.random()*.8;
   if(b.waveT<=0&&dsP>-2&&dsP<24&&Math.random()<dt*.04)b.waveT=1.1;
  }
  // 強制保證同隊任何兩台重機絕不穿模重疊
  separatePackBikes(pk,dt);
  // 再次刷新隊首隊尾範圍並檢查是否無碰撞穿越整隊
  minS=1e9;maxS=-1e9;
  for(const b of pk.bikes){if(b.s-b.hl<minS)minS=b.s-b.hl;if(b.s+b.hl>maxS)maxS=b.s+b.hl}
  pk.sTail=minS;pk.sHead=maxS;
  if(!pk.cleared&&!G.dead&&!G.auto&&G.s>pk.sHead+1.2){
   pk.cleared=true;
   G.restUntilS=max(G.restUntilS||0,pk.sHead+TUNE.bikeRestDist);
   if(!pk.hit){gain(TUNE.bikeClearScore,'穿越車隊');sfx.bell()}
  }
 }
}
function applyBikeVisual(c,dt){
 at(c.s,Q);
 c.m.position.set(Q.x+cos(Q.h)*c.x,Q.y+.02,Q.z+sin(Q.h)*c.x);
 c.m.rotation.set(0,0,0);c.m.rotation.order='YXZ';
 c.m.rotation.y=-Q.h;c.m.rotation.x=Math.atan(Q.g);
 const u=c.m.userData;
 const wantLean=clamp(-Math.atan(Q.k*c.spd*c.spd/9.81)-(c.latV||0)*.14,-TUNE.bikeLeanMax,TUNE.bikeLeanMax);
 c.lean=(c.lean||0)+(wantLean-(c.lean||0))*(dt?min(1,dt*6):1);
 u.lean.rotation.z=c.lean;
 u.tail.material=c.braking?M.tailBright:M.tailDim;
 if(dt&&u.wheels)for(const w of u.wheels)w.rotation.x-=abs(c.spd)*dt/w.userData.r;
 // 騎士動作：轉頭看後面、並行聊天、揮手
 let headY=0,headX=0;
 if(c.lookBackT>0){
  headY=c.x>=G.x?-1.75:1.75;
 }else{
  let mate=null;
  for(const o of cars){
   if(o!==c&&o.k==='bike'&&o.group===c.group&&abs(o.s-c.s)<2.4&&abs(o.x-c.x)<2.8){mate=o;break}
  }
  if(mate&&sin(c.animT*.85+c.group)>.15){
   headY=mate.x>c.x?-.78:.78;
   headX=sin(c.animT*4.5)*.08;
  }
 }
 u.head.rotation.y+=((headY)-u.head.rotation.y)*(dt?min(1,dt*6):1);
 u.head.rotation.x+=((headX)-u.head.rotation.x)*(dt?min(1,dt*6):1);
 if(c.waveT>0){
  u.armL.rotation.x=lerp(u.armL.rotation.x,-2.05,dt?min(1,dt*9):1);
  u.armL.rotation.z=lerp(u.armL.rotation.z,.85+sin(c.animT*11)*.32,dt?min(1,dt*10):1);
 }else{
  u.armL.rotation.x=lerp(u.armL.rotation.x,0,dt?min(1,dt*7):1);
  u.armL.rotation.z=lerp(u.armL.rotation.z,0,dt?min(1,dt*7):1);
 }
}

/* ---------- 車輛突發行為：逆向超車、三寶機車、急煞 ---------- */
let passPair=null,nextPassS=0,flashM=null;
function resetActs(){passPair=null;nextPassS=runOff+TUNE.overtakeStartS*.6+Math.random()*1000;if(flashM)flashM.visible=false}
const carWorld=(c,x,y)=>{at(c.s,Q);return{x:Q.x+cos(Q.h)*x,y:Q.y+y,z:Q.z+sin(Q.h)*x}};
const near01=c=>clamp(1-abs(c.s-G.s)/110,0,1);
// 對向兩台一組：前車慢、後車跨越雙黃線逆向超車
function trySpawnPass(){
 if(G.auto||G.dead||passPair||G.s+330<nextPassS)return;
 const s=G.s+330;
 if(wantBikePackSoon()||!canSpawnThreat('opp')||reservedForUpcomingPack(s,true)||willOncomingHitPack(s,-9)||willOncomingHitPack(s,-18))return;
 if(cars.some(c=>c.v<0&&c.s>s-90))return;
 // 推算會車地點，那一段不能有同向車
 const tm=330/(G.v+9.5),meet=G.s+G.v*tm,lo=meet-75,hi=meet+85;
 if(cars.some(c=>c.v>0&&c.s+c.v*tm>meet-32&&c.s+c.v*(tm-3.5)<meet+75))return;
 if(shed(meet)||abs(at(meet,Q).k)>1/50||overlapsDiv(lo,hi+70)||overlapsDiv(s-10,s+30))return;
 for(let u=lo;u<hi+70;u+=9)if(postAt(u))return; // 有立竿的路段不能跨線超車
 if([...hazards.filter(h=>h.blocking),...cars.filter(c=>c.k==='rock')].some(o=>o.s>lo&&o.s<hi&&o.s-G.s<TUNE.staggerCullMinDs))return;
 for(let i=hazards.length-1;i>=0;i--)if(hazards[i].blocking&&hazards[i].s>lo&&hazards[i].s<hi)rmHazard(i);
 for(let i=cars.length-1;i>=0;i--)if(cars[i].k==='rock'&&cars[i].s>lo&&cars[i].s<hi)rmCar(i);
 const pick=a=>a[floor(Math.random()*a.length)],has=a=>a.filter(k=>VT[k]);
 const slow=addCar(pick(has(['truck','bus','citybus','dump'])),s,-2.55,-8.5);
 const fast=addCar(pick(has(['car','taxi','suv','sports','taxi2'])),s+17,-2.3,-18);
 fast.spd=-8.5;slow.pair=fast.pair=true;nextOpp=max(nextOpp,s+120);passPair={slow,fast,lo,hi,st:0};
 nextCar=max(nextCar,s+70);nextPassS=s+lerp(TUNE.overtakeGapMin*.7,TUNE.overtakeGapMax*1.6,Math.random()**1.4);
}
function updatePass(dt){
 const P=passPair;if(!P)return;
 const{slow,fast}=P,d=fast.s-G.s;
 if(fast.gone||slow.gone||d<-26){if(!fast.gone){fast.passing=false}passPair=null;if(flashM)flashM.visible=false;return}
 if(P.st===0&&d<TUNE.overtakeTrigDs){
  const busy=cars.some(c=>c!==slow&&c!==fast&&c.s>G.s-2&&c.s<fast.s+12&&(c.cx??c.x)>-1)||hazards.some(h=>h.blocking&&h.state!=='flying'&&h.s>G.s&&h.s<fast.s+12);
  if(busy||d<95){P.st=3}
  else{P.st=1;fast.passing=true;fast.illegal=true;sfx.horn(.5);pop('小心','對向逆向超車')}
 }
 const tx=P.st===1?4.35:0;
 fast.dx+=clamp(tx-fast.dx,-4.2*dt,4.2*dt);
 if(P.st===1&&fast.s+fast.hl<slow.s-slow.hl-3&&(d>85||d<-fast.hl-1))P.st=2; // 太接近玩家就維持直線，錯車後才切回
 if(P.st===2&&abs(fast.dx)<.1){fast.dx=0;fast.passing=false;P.st=3}
 // 閃大燈
 if(P.st===1||P.st===2){
  if(!flashM){const g=new T.BufferGeometry(),v=[];for(const x of[-.62,.62])v.push(x-.24,.52,0,x+.24,.52,0,x+.24,.86,0,x-.24,.52,0,x+.24,.86,0,x-.24,.86,0);g.setAttribute('position',new T.Float32BufferAttribute(v,3));flashM=new T.Mesh(g,new T.MeshBasicMaterial({color:'#fffbe2',side:T.DoubleSide,fog:false,toneMapped:false}));flashM.frustumCulled=false;scene.add(flashM)}
  flashM.visible=(G.t*5)%1<.6;
  const x=carLateralAt(fast,fast.s);at(fast.s-fast.hl-.06,Q);flashM.position.set(Q.x+cos(Q.h)*x,Q.y+.02,Q.z+sin(Q.h)*x);flashM.rotation.set(0,-Q.h,0);
 }else if(flashM)flashM.visible=false;
}
function updateWild(c,dt){
 const w=c.wild,d=c.s-G.s,rel=max(3,G.v-c.v);
 c.tell=max(0,(c.tell||0)-dt);
 if(w.crash){ // 往電線桿（或水溝）衝
  const u=clamp((c.s-w.s0)/(w.s1-w.s0),0,1);c.dx=(w.x1-c.x)*u*u*(3-2*u);
  if(u>=1){
   const ditch=w.ditch;c.v=0;c.spd=0;c.x=w.x1;c.dx=0;c.wild=null;c.braking=true;
   c.wreck=ditch?{y:-.42,rx:.22,ry:.5,rz:-.5}:{y:.12,rx:.3,ry:.3,rz:-.34};
   sfx.hit(1100,80,.4,.6*near01(c));const o=carWorld(c,w.x1,.6);
   for(let i=0;i<16;i++)puff(o,[(Math.random()-.5)*5,Math.random()*4,(Math.random()-.5)*5],[.72,.68,.6,.55],.4,.8);
   if(d>0)pop('三寶',ditch?'自己摔進水溝':'自撞電線桿');
  }
  return;
 }
 if(d<10||d>85||G.dead||G.auto||c.merging||inDivTrans(c.s))return;
 const inDiv=divA(c.s)>0;
 // 自撞：挑前方 14–40m 內的電線桿（分向內側車道不跨線去撞右側電線桿）
 if(w.pole&&d>26&&d<75&&(!inDiv||c.sameLane!==1)){
  for(let q=Math.ceil((c.s+14)/30)*30;q<c.s+40;q+=30){
   if(!hasPole(q)||poleX(q)>7||[0,.33,.66].some(t=>rampA(lerp(c.s,q,t))>0))continue;
   if((q-c.s)/c.v+.7>d/rel)continue; // 玩家追上前就要撞完
   const ditch=ditchAt(q-1);
   Object.assign(w,{crash:true,ditch,s0:c.s,s1:q-c.hl-.15,x1:ditch?5.22:5.75});c.x+=c.dx;c.dx=0;c.tell=.5;sfx.squeal(near01(c));return;
  }
 }
 // 突然左右偏移；快追上時停手，不會貼臉封路；分向路段維持在原車道內
 w.wait-=dt;
 if(w.tx!==undefined){
  if(c.tell<=0){c.dx+=clamp(w.tx-c.dx,-TUNE.wildLatV*dt,TUNE.wildLatV*dt);if(abs(c.dx-w.tx)<.02){w.tx=undefined;w.wait=.7+Math.random()*1.1}}
  return;
 }
 if(w.wait>0||w.n>=4||d>60||d/rel<TUNE.wildReactT)return;
 const opp=cars.some(o=>o.v<0&&o.s>c.s-20&&o.s<c.s+190);
 const lo=inDiv?(c.sameLane===1?-LIM+c.hw+.15:c.hw+.25):(opp?.5:-1.3);
 const hi=inDiv?(c.sameLane===1?-c.hw-.25:LIM-c.hw-.15):(LIM-c.hw-.15);
 const cur=c.x+c.dx,step=lerp(1.3,2.5,Math.random()),dir=cur>2.6?-1:cur<.8?1:Math.random()<.5?-1:1;
 const nx=clamp(cur+dir*step,lo,hi);if(abs(nx-cur)<.7)return;
 // 偏移掃過的範圍加上附近車輛、障礙，仍要留得出通道
 const iv=[[min(cur,nx)-c.hw,max(cur,nx)+c.hw]],span=c.v*2.2;
 for(const o of cars)if(o!==c&&abs(o.s-c.s)<o.hl+c.hl+16)iv.push([(o.cx??o.x)-o.hw,(o.cx??o.x)+o.hw]);
 for(const h of hazards)if(h.blocking&&h.state!=='flying'&&h.s>c.s-9&&h.s<c.s+span+16)iv.push([h.x-h.hw,h.x+h.hw]);
 if(iv.length>1&&(maxClearGap(iv)<1.9||cars.some(o=>o!==c&&abs(o.s-c.s)<o.hl+c.hl+16&&o.v>0)))return;
 w.tx=nx-c.x;w.n++;c.tell=.3;
}
// 前方汽車急煞：遇到已存在的障礙，或山上剛好滾下一顆落石
function updatePanic(c,dt){
 if(c.panic>0){
  c.panic-=dt;
  if(abs(c.spd)>4&&dt&&Math.random()<dt*30)for(const o of[-.7,.7])puff(carWorld({s:c.s-c.hl*.6},(c.cx??c.x)+o,.12),[(Math.random()-.5),.6,(Math.random()-.5)],[.9,.88,.86,.3],.45,.7);
  return;
 }
 const d=c.s-G.s;
 if(c.panicked||G.dead||G.auto||d<max(32,(G.v-3)*1.7)||d>95||c.spd<7||isTwo(c.k)||c.k==='tractor'||isWork(c.k))return;
 if(bikePacks.length||wantBikePackSoon()||cars.some(o=>o!==c&&o.v>0&&o.s<c.s&&c.s-o.s<42&&o.s>G.s-6))return;
 const front=c.s+c.hl,x=c.cx??c.x;
 let hit=null;
 for(const o of cars)if(o.k==='rock'&&o.s>front+9&&o.s<front+22&&abs(o.x-x)<o.hw+c.hw+.6)hit=o;
 for(const h of hazards)if(h.blocking&&h.category==='large'&&h.state!=='flying'&&h.s>front+9&&h.s<front+22&&abs(h.x-x)<h.hw+c.hw+.4)hit=h;
 if(!hit&&!c.rolled&&d>48){
  c.rolled=true;
  const rs=front+17,rx=2.2+Math.random()*1.1,t=VT.rock;
  if(Math.random()<TUNE.panicChance&&run(G.s)>TUNE.introSafeS&&!shed(rs)&&!inKickZone(rs)&&canSpawnThreat('debris')&&rs>(G.restUntilS||0)+12&&!reservedForUpcomingPack(rs,false)&&!passPair&&!cars.some(o=>o.v<0&&o.s>rs-30&&o.s<rs+150)&&hasPassableLane(rs,rx,t.hw,t.hl,null,0,true)){
   hit=addCar('rock',rs,rx,0);hit.fall=1;
  }
 }
 if(hit){c.panicked=true;c.panic=1.25;sfx.squeal(near01(c)*.9);if(Math.random()<.5)sfx.horn(.25*near01(c))}
}
// 追撞事故：快車超過玩家後鎖定前方第一台同向車，煞車不及撞上去，兩台滑行後停成路障
function pickPile(c){
 if(G.dead||G.auto||c.s-G.s<8)return;
 let o=null;
 for(const q of cars){if(q===c||q.v<=0||q.k==='bike')continue;if(q.k==='rbike'&&q.s>c.s&&q.s<c.s+190){c.doomed=false;return} // 前面有自行車隊，不追撞
  if(q.s>G.s+2&&q.s<c.s)return; // 玩家和快車之間還有別的車，會一起堵住
  if(q.s>c.s&&(!o||q.s<o.s))o=q}
 if(!o)return;
 const gap=o.s-c.s-o.hl-c.hl,vf=max(28,c.spd),rel=vf-abs(o.spd);
 if(gap<48){c.doomed=false;return} // 太近了還沒鎖定：放棄追撞，改回正常跟車，留足煞車距離
 if(o.merging||o.passing||o.wild?.crash||o.panic>0||gap>170||rel<8)return;
 const t=gap/rel,hs=o.s+o.spd*t,ahead=hs-G.s-G.v*t,seg=divFullSeg(hs);
 if(ahead<max(TUNE.pileMinAhead,G.v*TUNE.pileReactT)||ahead>150||(seg?hs>seg.b-35||hs<seg.a+5:overlapsDiv(hs-30,hs+50)))return;
 if(bikePacks.some(pk=>pk.sHead>G.s-60&&pk.sTail<hs+80))return;
 const bx=o.cx??o.x,mid=bx<0?TUNE.divSameInnerX:TUNE.divSameOuterX;
 c.pileT=o;c.sameLane=o.sameLane||0;c.x=clamp(bx,mid-.5,mid+.5);o.wild=null;o.dx=0;o.panicked=true;o.dropped=true;o.pileBy=c;
}
function makePile(q,v,dec,sgn,side,mid){
  const two=isTwo(q.k)||q.k==='obike',ymax=two?1.15:Math.asin(clamp((TUNE.pileLane-q.hw*.94)/q.hl,.06,.6));
  q.x=q.cx??q.x;q.dx=0;q.v=0;q.spd=0;q.braking=true;q.hazard=!two;q.blinkerR=false;q.merging=false;q.wild=null;q.panic=0;q.rearFast=false;q.pileT=null;
  const yaw=ymax*(.75+Math.random()*.25)*sgn;
  q.pile={v,dec,v0:v,yaw,two,x0:q.x,x1:mid+(two?side*.5:side*.12),hw0:q.hw,hl0:q.hl,t:0};q.wreck={y:0,rx:0,ry:0,rz:0};
}
function startPile(c,o){
 const vm=isTwo(o.k)||o.k==='obike'?.25:o.hl>3?1.6:1,vc=(c.spd+vm*o.spd)/(1+vm);
 const mid=(o.cx??o.x)<0?TUNE.divSameInnerX:TUNE.divSameOuterX; // 兩台都停在被撞車那條車道，另一條一定留空
 const sg=Math.random()<.5?-1:1;
 makePile(o,min(vc*1.05+1,24),isTwo(o.k)||o.k==='obike'?9:11,-sg,-sg,mid);makePile(c,vc*.82,14,sg,sg,mid);
 pileFx(c);
 if(!G.dead)pop('前方追撞事故','快閃開！');
}
function joinPile(c,o){
 const sg=Math.random()<.5?-1:1;makePile(c,min(max(1,o.pile.v*.8),c.spd*.5),14,sg,sg,o.pile.x1<0?TUNE.divSameInnerX:TUNE.divSameOuterX);
 o.pile.v=max(o.pile.v,.1);pileFx(c);
}
function pileFx(c){
 const p=carWorld(c,c.x,.7);sfx.hit(700,60,.5,.75*max(.35,near01(c)));sfx.thud(.9*max(.3,near01(c)));
 for(let i=0;i<22;i++)puff(p,[(Math.random()-.5)*8,Math.random()*5,(Math.random()-.5)*8],[.75,.72,.68,.6],.4,.9);
}
// 連環追撞：後面的同向車煞不住，也撞進事故裡
function chainPile(){
 for(let i=cars.length-1;i>=0;i--){
  const c=cars[i];if(c.v<=0||c.k==='bike'||c.k==='rbike')continue;
  for(const o of cars){
   if(o.vk&&(c.hot||c.rearFast)&&!c.pile&&abs(o.s-c.s)<o.hl+c.hl&&abs(o.x-(c.cx??c.x))<o.hw+c.hw-.15){makePile(c,2,14,-1,-1,c.cx??c.x);pileFx(c);break}
   if(o===c||o.k==='bike'||o.k==='rbike'||o.k==='rock'||o.s<c.s||!(o.pile||(c.hot||o.hot)&&o.v>0))continue;
   if(o.s-c.s<o.hl+c.hl+.05&&abs((o.cx??o.x)-(c.cx??c.x))<o.hw+c.hw-.1){const q=o.s-o.hl-c.hl-.05;if(c.s-q<1.2)c.s=min(c.s,q);if(o.pile)joinPile(c,o);else startPile(c,o);break}
  }
 }
}
function updatePile(c,dt){
 const w=c.pile;w.t+=dt;
 w.v=max(0,w.v-w.dec*dt);c.s+=w.v*dt;
 const u=1-w.v/w.v0,e=u*u*(3-2*u),y=abs(w.yaw)*e;
 c.x=lerp(w.x0,w.x1,sm(0,.6,u));
 c.wreck.ry=w.yaw*e;c.wreck.rz=w.two?Math.sign(w.yaw)*1.38*sm(0,.35,u):0;c.wreck.y=w.two?.24*sm(0,.35,u):0;
 c.hw=w.two?max(w.hw0,w.hl0*sin(y)+.3):w.hw0*cos(y)+w.hl0*sin(y);c.hl=w.hl0*cos(y)+w.hw0*sin(y); // 打橫後佔用的範圍
 const d=c.s-G.s;if(d<-8||d>130||!dt)return;
 if(w.v>2&&Math.random()<dt*26)puff(carWorld(c,c.x,.15),[(Math.random()-.5)*2,1,(Math.random()-.5)*2],[.88,.88,.86,.5],.5,.9);
 else if(!w.two&&w.v<=2&&Math.random()<dt*6)puff(carWorld(c,c.x+(Math.random()-.5)*.5,.95),[(Math.random()-.5)*.5,1.5+Math.random(),(Math.random()-.5)*.5],[.62,.62,.62,.42],.55,1.7); // 引擎蓋冒煙
}
function animRockFall(c,dt){ // 從右側山壁滾落到定點
 c.fall=max(0,c.fall-dt/.75);const f=c.fall,x=c.x+f*4.2,y=f>0?abs(sin((1-f)*PI*1.5))*1.1*f+f*f*3.4:0;
 at(c.s,Q);c.m.position.set(Q.x+cos(Q.h)*x,Q.y+.02+y,Q.z+sin(Q.h)*x);c.m.rotation.z=f*7;
 if(f<=0){sfx.hit(700,60,.4,.55*near01(c));const o=carWorld(c,c.x,.3);for(let i=0;i<12;i++)puff(o,[(Math.random()-.5)*5,Math.random()*3,(Math.random()-.5)*5],[.7,.63,.52,.5],.5,.9)}
}
function updateActs(dt){
 if(G.auto)return;
 trySpawnPass();updatePass(dt);
 for(let i=cars.length-1;i>=0;i--){const c=cars[i];if(c.v<=0||c.k==='bike'||c.k==='rbike')continue;if(c.wild)updateWild(c,dt);else updatePanic(c,dt)}
}
// 對向車流：獨立排程，車種與同向相同；只避開會撞上重機車隊的時機
let nextOpp=1e9,oppHoldT=0,packWaitS=0;
/* ---------- 車流的隨機性 ----------
   間隔用偏態分布（有時連著來、有時很久沒車）；同向與對向各自有一段一段的車流狀態與車種偏好。 */
const rndGap=([a,m,b])=>min(b,a-Math.log(1-Math.random()*.9999)*(m-a));
const FLOW_BIAS=[{},{},{truck:3.2},{moto:2.8,obike:2.4},{bus:3.4,taxi:1.6},{car:2.8,taxi:1.8}]; // 一般、一般、貨車多、機車多、遊覽車多、小客車多
const flow={same:null,opp:null};
function flowAt(d,s){
 let f=flow[d];
 if(!f||s>=f.b||s<f.a-400){const u=Math.random();f=flow[d]={a:s,b:s+lerp(TUNE.flowLen[0],TUNE.flowLen[1],Math.random()),k:u<.26?1.95:u<.7?1:.6,w:FLOW_BIAS[floor(Math.random()*FLOW_BIAS.length)]}}
 return f;
}
// 間隔倍率：平均約為 1，但變化很大
const flowGap=(d,s)=>flowAt(d,s).k*min(3.2,.34+-Math.log(1-Math.random()*.9999)*.62);
function pickKind(d,s,base){
 const w=flowAt(d,s).w;let t=0;for(const k in base)t+=base[k]*(w[k]||1);
 t*=Math.random();for(const k in base)if((t-=base[k]*(w[k]||1))<0)return k;
 return'car';
}
function spawnOncoming(){
 if(G.auto||G.dead)return;
 if(G.s+330>nextPassS-40&&G.s+330<nextPassS+260&&!passPair&&!EZ.on)nextOpp=max(nextOpp,nextPassS+30); // 讓逆向超車有空檔
 // 車隊等待出場：只在前一小段放行對向車，之後讓車隊優先
 if(!wantBikePackSoon())packWaitS=G.s;else if(G.s-packWaitS>TUNE.oppPackWait)oppHoldT=max(oppHoldT,G.t+.5);
 while(G.s+330>nextOpp){
  const s=max(nextOpp,G.s+(G.t<.2?95:300)),rs=run(s),d=min(rs/5500,1),intro=rs<TUNE.introSafeS;
  nextOpp=s+max(16,(TUNE.oppGapMin+TUNE.oppGapMax)/2*flowGap('opp',s)*(intro?1.5:1)*EZ.gap);
  let kind=pickKind('opp',s,{truck:.27,car:intro?.3:.18,taxi:.11,moto:.18,obike:.14,bus:intro?0:.12}),v=(-11-3*d)*lerp(.84,1.2,Math.random());
  const x=kind==='moto'?-2.5-Math.random()*.7:kind==='obike'?-2-Math.random()*.4:-2.2;
  if(kind!=='obike')[kind,v]=mixVehicle(kind,v);
  const slowDef=kind==='bus'||kind==='citybus'||kind==='truck'||kind==='dump'||kind==='tractor'||isWork(kind)||isTwo(kind);
  const oppLane=Math.random()<(slowDef?.68:.42)?1:0;
  const oppDiv=divA(s)>=.55;
  const oppOverlap=oppDiv&&cars.some(c=>c.v<0&&c.oppLane===oppLane&&abs(c.s-s)<c.hl+VT[kind].hl+6);
  if(willOncomingHitPack(s,v,true)||G.t<oppHoldT||(!wantBikePackSoon()&&reservedForUpcomingPack(s,true))||(passPair&&s<passPair.hi+60)||oppOverlap||(!oppDiv&&!hasPassableLane(s,x,VT[kind].hw,VT[kind].hl,null,v,false))){nextOpp=s+12;continue}
  addCar(kind,s,x,v,{oppLane});
  if(kind==='obike'){let q=s;for(let i=floor(Math.random()*3);i>0;i--){q+=7.5+Math.random()*4;addCar('obike',q,-1.9-Math.random()*.7,v,{oppLane})}nextOpp=max(nextOpp,q+40)} // 一到三台縱列（同隊共享內外側車道）
 }
}
// 階段 7B：後方快車排程與視覺效果（右轉方向燈、閃大燈與地面投射光暈）
let rfPile=null; // 下一台後方快車是否要追撞前車（null 為還沒決定）
let rearBack=62; // 下一台後方快車從玩家後方多遠出現（每台不同）
let nextRearFastS=1e9,lastRearFastS=-1e9,rearFlashM=null,rearGlowM=null,blinkerM=null;
const BLINK_OBJ=new T.Object3D();
function resetDivTraffic(auto){
 nextRearFastS=auto?1e9:runOff+rndGap(TUNE.rearFirst);flow.same=flow.opp=null;rearBack=62+Math.random()*40;
 lastRearFastS=-1e9;rfPile=null;
 if(rearFlashM)rearFlashM.visible=false;
 if(rearGlowM)rearGlowM.visible=false;
 if(blinkerM){blinkerM.count=0;blinkerM.visible=false}
}
// 出場前先算：以目前速度，快車會在哪裡追上前方第一台車；位置和距離都合適才出場
function canPlanPile(s,seg){
 let o=null;
 for(const q of cars){if(q.k==='rbike'&&q.v>0&&q.s>s)return false;if(q.v<=0||q.k==='bike'||q.s<s-20||(q.s<G.s-4&&!q.sameLane&&!q.merging))continue; // 玩家剛超過的外側慢車不影響
  if(q.s<=G.s+30)return false;if(!o||q.s<o.s)o=q}
 if(!o||o.passing)return false;
 const vf=clamp(G.v+TUNE.pileSpeedAdd,30,40),vo=abs(o.spd),t=(o.s-s-o.hl-2.2)/max(4,vf-vo),hs=o.s+vo*t,ahead=hs-G.s-G.v*t;
 return ahead>max(TUNE.pileMinAhead,G.v*TUNE.pileReactT)+6&&ahead<125&&(seg?hs<seg.b-45:!overlapsDiv(hs-40,hs+60));
}
// 玩家是否擋住後方快車。四車道看內側車道，一般路段看是否佔住車道中間
// 前方很快會遇到對向公路車隊或施工處時，不安排逼車：玩家沒有地方可以讓
const noRoomToYield=()=>rbGroups.some(gp=>gp.sg<0&&gp.list.some(c=>!c.gone&&c.s>G.s-15))||workSys.zones.some(z=>z.end>G.s-5&&z.s-G.s<max(160,G.v*10));
const rfBlocks=c=>c.road?G.x<TUNE.tailYieldR&&G.x>TUNE.tailYieldL:G.x<TUNE.divRearFastInnerX&&G.x>TUNE.divRearFastOutX;
// 一般路段的逼車：全程隨機出現
function trySpawnTail(){
 const s=G.s-rearBack;
 if(s<5||run(G.s)<TUNE.divRearFastStartS||G.s<nextRearFastS||passPair||overlapsDiv(s-20,G.s+260))return;
 if(rfPile===null)rfPile=Math.random()<TUNE.pileChance;
 const doomed=rfPile&&canPlanPile(s,null);
 if(!doomed&&cars.some(o=>o.v>0&&o.k!=='bike'&&o.s>s-20&&o.s<G.s+45))return; // 前後太擠就等一下
 if(Math.random()<TUNE.rearChance)spawnRear(s,TUNE.tailMidX,doomed,{road:true,sameLane:0});
 nextRearFastS=G.s+(Math.random()<TUNE.rearPair?30+Math.random()*50:rndGap(TUNE.tailGap));rearBack=62+Math.random()*40;
}
// 一般路段逼車的走位：讓道就從空出來的那一側過去
function steerTail(c,dt){
 const a=c.s-G.s;let tx=TUNE.tailMidX;
 if(!c.passed||a<c.hl+3)tx=c.charge&&!c.passed&&rfBlocks(c)?clamp(G.x,TUNE.tailLeftX,2.6):G.x>=TUNE.tailYieldR?TUNE.tailLeftX:a>-c.hl-2?c.x:TUNE.tailMidX;
 // 前面有慢車擋路：壓著雙黃線從中間鑽過去
 if(!c.gaveUp&&!postAt(c.s+12)&&a<TUNE.divRearFastClear)for(let k=0;k<2;k++)for(const o of cars){
  if(o===c||o.v<=0||o.k==='bike'||o.s<=c.s-o.hl-c.hl-1||o.s-c.s>=46)continue;
  const ox=o.cx??o.x;if(abs(ox-tx)>=o.hw+c.hw+.15)continue;
  tx=ox>1.2||abs(a)<14&&G.x>1.5?min(TUNE.tailSqueezeX,ox-o.hw-c.hw-.1):2.75; // 不往剛讓道的玩家那邊擠
  if(tx<-1.2)tx=TUNE.tailSqueezeX;
 }
 c.x+=clamp(tx-c.x,-3.6*dt,3.6*dt);
}
function spawnRear(s,x,doomed,ex){
 const cands=(ex.road&&!doomed&&Math.random()<TUNE.rearBig?['dump','truck']:['car','taxi','suv','sports','taxi2']).filter(k=>VT[k]),kind=cands.length?cands[floor(Math.random()*cands.length)]:'car';
 const big=kind==='dump'||kind==='truck',sa=TUNE.divRearFastSpeedAdd*(big?.75:lerp(.6,1.4,Math.random())),v=doomed?clamp(G.v+TUNE.pileSpeedAdd,30,40):clamp(G.v+sa,big?26:28,TUNE.divRearFastMaxV);
 const c=addCar(kind,s,x,v,{rearFast:true,doomed,sa,pat:lerp(TUNE.rearPatience[0],TUNE.rearPatience[1],Math.random()**1.5),hornD:lerp(26,56,Math.random()),...ex});c.road=!!ex.road;rfPile=null;lastRearFastS=G.s;return c;
}
function trySpawnRearFast(){
 if(G.auto||G.dead||EZ.on)return;
 const seg=divFullSeg(G.s);
 if(seg&&G.s>seg.b-TUNE.divMergeNoSpawn-15)return;
 if(noRoomToYield())return;
 if(G.s-G.d0<TUNE.divRearFastStartS||G.s<nextRearFastS)return;
 if(cars.some(c=>c.rearFast&&!c.passed||c.k==='rbike'&&c.v>0&&c.s>G.s-70&&c.s<G.s+170||c.pile&&c.s>G.s-TUNE.divRearFastSpawnBack-20&&c.s<G.s+220||c.pileT))return; // 前面有事故時不再來一台
 if(bikePacks.some(pk=>pk.sHead>=G.s-TUNE.divRearFastPackMargin&&pk.sTail<=G.s+TUNE.divRearFastPackMargin))return; // 車隊在玩家前後 150m 內時，不生成後方快車
 if(!seg){trySpawnTail();return}
 const s=G.s-rearBack;
 if(s<seg.a+5||!inDivInnerSpawn(s))return;
 if(rfPile===null)rfPile=Math.random()<TUNE.pileChance;
 let doomed=false;
 if(rfPile){
  doomed=canPlanPile(s,seg);
  if(!doomed){if(G.s-max(nextRearFastS,seg.a+TUNE.divRearFastSpawnBack+5)<TUNE.pileWaitS&&G.s<seg.b-250)return;rfPile=false} // 等前方出現合適的車
 }
 // 確認內側無其他車阻擋且外側車道前後錯開，避免兩車道同時被堵
 for(const o of cars){
  if(o.v<=0||o.k==='bike'||o.k==='rock')continue;
  if(doomed)break; // 追撞用的快車已在 canPlanPile 檢查過
  if((o.sameLane||0)===1&&o.s>s-20&&o.s<G.s+130)return;
  if((o.sameLane||0)===0&&o.s>s-TUNE.divLaneStagger&&o.s<G.s+55)return;
 }
 if(Math.random()<TUNE.rearChance)spawnRear(s,TUNE.divSameInnerX,doomed,{sameLane:1});
 else rfPile=null;
 nextRearFastS=G.s+(Math.random()<TUNE.rearPair?30+Math.random()*50:rndGap(TUNE.divRearFastGap));rearBack=62+Math.random()*40;
}
function updateRearFlash(){
 const rf=cars.find(c=>c.rearFast&&!c.passed&&!c.gone);
 if(!rf||G.dead){if(rearFlashM)rearFlashM.visible=false;if(rearGlowM)rearGlowM.visible=false;return}
 const d=rf.s-G.s;
 if(!rf.honked&&d>=-(rf.hornD||TUNE.divRearFastHornDist)&&d<0){
  rf.honked=true;
  sfx.horn(.65);
  pop('後方快車','靠右讓道');
 }
 const on=rf.honked&&d>-65&&d<2&&(G.t*(rf.warned?12:6))%1<.58;
 if(on){
  if(!rearFlashM){
   const g=new T.BufferGeometry(),v=[];
   for(const x of[-.62,.62])v.push(x-.24,.52,0,x+.24,.52,0,x+.24,.86,0,x-.24,.52,0,x+.24,.86,0,x-.24,.86,0);
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));
   rearFlashM=new T.Mesh(g,new T.MeshBasicMaterial({color:'#fffbe2',side:T.DoubleSide,fog:false,toneMapped:false}));
   rearFlashM.frustumCulled=false;scene.add(rearFlashM);
  }
  const rx=rf.cx??rf.x;
  at(rf.s+rf.hl+.06,Q);
  rearFlashM.visible=true;
  rearFlashM.position.set(Q.x+cos(Q.h)*rx,Q.y+.02,Q.z+sin(Q.h)*rx);
  rearFlashM.rotation.set(0,-Q.h,0);
  if(d<0.5){
   if(!rearGlowM){
    const W=64,H=128,cv=document.createElement('canvas');cv.width=W;cv.height=H;
    const gx=cv.getContext('2d'),im=gx.createImageData(W,H),d_=im.data;
    for(let y=0;y<H;y++){
     const v=y/(H-1); // 0=遠端（玩家前方）, 1=近端（車頭）
     const ly=Math.pow(Math.sin(v*PI),.95)*Math.pow(v,.55);
     for(let x=0;x<W;x++){
      const u=x/(W-1),spread=lerp(.24,.15,v),dxL=u-(.5-spread),dxR=u-(.5+spread);
      const sx=lerp(.17,.085,v);
      const g=exp(-dxL*dxL/(sx*sx))+exp(-dxR*dxR/(sx*sx));
      const edge=sm(0,.14,u)*sm(1,.86,u);
      const a=clamp(g*ly*edge*.78,0,1);
      const o=(y*W+x)*4;
      d_[o]=255;d_[o+1]=244;d_[o+2]=205;d_[o+3]=Math.round(a*255);
     }
    }
    gx.putImageData(im,0,0);
    const bTex=new T.CanvasTexture(cv);
    const gg=new T.PlaneGeometry(3.8,16);gg.rotateX(-PI/2);
    rearGlowM=new T.Mesh(gg,new T.MeshBasicMaterial({map:bTex,transparent:true,opacity:.45,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false}));
    rearGlowM.frustumCulled=false;scene.add(rearGlowM);
   }
   const f=clamp(1-(-d)/TUNE.divRearFastHornDist,.18,1);
   rearGlowM.material.opacity=.22+.42*f;
   const span=clamp(-d+10,12,28),beamS=min(G.s+1.5,rf.s+rf.hl+span*.5);
   rearGlowM.scale.set(1,1,span/16);
   at(beamS,Q);
   rearGlowM.visible=true;
   rearGlowM.position.set(Q.x+cos(Q.h)*rx,Q.y+.07,Q.z+sin(Q.h)*rx);
   rearGlowM.rotation.set(0,-Q.h,0);
  }else if(rearGlowM)rearGlowM.visible=false;
 }else{
  if(rearFlashM)rearFlashM.visible=false;
  if(rearGlowM)rearGlowM.visible=false;
 }
}
function updateBlinkers(){
 const blinkOn=(G.t*4.5)%1<.55;
 let n=0;
 if(blinkOn){
  for(let i=0;i<cars.length&&n<12;i++){
   const c=cars[i];if(!c.blinkerR&&!c.hazard)continue;
   if(!blinkerM){
    const g=new T.BoxGeometry(.15,.11,.08);
    blinkerM=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:new T.Color(2.0,.98,.08),fog:false,toneMapped:false}),12);
    blinkerM.frustumCulled=false;scene.add(blinkerM);
   }
   const W=c.pile?c.pile.hw0:c.hw,H=c.pile?c.pile.hl0:c.hl,yw=c.pile?c.wreck.ry:0;
   for(const e of c.hazard?[-1,1]:[1]){ // 事故車左右一起閃
    if(n>=12)break;
    const lx=e*W*.68,lz=H+.03; // 車身座標：右、後
    at(c.s,Q);const a=-Q.h+yw,ca=cos(a),sa=sin(a),x0=(c.cx??c.x);
    BLINK_OBJ.position.set(Q.x+cos(Q.h)*x0+lx*ca+lz*sa,Q.y+.68+(c.wreck?0:-Q.g*lz),Q.z+sin(Q.h)*x0-lx*sa+lz*ca);
    BLINK_OBJ.rotation.set(0,a,0);
    BLINK_OBJ.scale.set(1,1,1);
    BLINK_OBJ.updateMatrix();
    blinkerM.setMatrixAt(n++,BLINK_OBJ.matrix);
   }
  }
 }
 if(blinkerM){blinkerM.count=n;blinkerM.visible=n>0;if(n>0)blinkerM.instanceMatrix.needsUpdate=true}
}
function divSameCanSpawn(s,lane,hw,hl){
 for(const o of cars){
  if(o.v<=0||o.k==='bike'||o.k==='rock')continue;
  const oLane=o.sameLane||0;
  if(oLane===lane){
   if(abs(o.s-s)<o.hl+hl+8)return false;
  }else{
   if(abs(o.s-s)<TUNE.divLaneStagger+2)return false;
  }
 }
 return true;
}
function traffic(dt){
 updateThreatSched();spawnOncoming();trySpawnRearFast();trySpawnRB();workSys.trySpawn();
 updateBikePacksSpawn();
 const packPending=wantBikePackSoon();
 if(packPending)nextCar=max(nextCar,G.s+330);
 if(!packPending&&G.s+330>nextCar){const s=nextCar,rs=run(s),d=min(rs/5500,1),r=Math.random();
  const isIntro=rs<TUNE.introSafeS;
  const inRest=s<=(G.restUntilS||0)+12;
  const inDivSpawn=overlapsDiv(s-30,s+30);
  if(rs>70&&!inRest&&!inAnyPackZone(s,TUNE.bikeZoneMargin)){
   const rockProb=(.13+.05*d)*TUNE.rockFreqMult*(isIntro?0:1);
   let tType=r<rockProb?'debris':'same';
   if(!canSpawnThreat(tType)){
    const alt=tType==='same'?'debris':'same';
    tType=(!isIntro||alt!=='debris')&&canSpawnThreat(alt)?alt:null;
   }
   let kind=null,x=0,v=0,sameLane=0;
   if(tType==='debris'){kind='rock';x=2.1+Math.random()*1.7;v=0}
   else if(tType==='same'){kind=pickKind('same',s,isIntro?{moto:.46,truck:.26,car:.2,taxi:.08}:{moto:.34,truck:.29,car:.16,taxi:.08,bus:.13});
    if(kind==='moto'){x=3+Math.random()*.6;v=11.5}else if(kind==='truck'){x=2.15;v=11}else if(kind==='bus'){x=2.25;v=10}else{x=2.1;v=13}
    v*=lerp(.86,1.18,Math.random())}
   if(kind&&kind!=='rock')[kind,v]=mixVehicle(kind,v);
   if(kind&&v>0&&inDivSpawn){
    if(isTwo(kind)&&Math.random()<TUNE.pileBike){kind='obike';v=14}
    const canInner=inDivInnerSpawn(s);
    const wantInner=canInner&&Math.random()<TUNE.divSameInnerChance*(isTwo(kind)||kind==='obike'?TUNE.innerMotoKeep:1); // 內側禁行機車，只有少數會違規
    const hw=VT[kind].hw,hl=VT[kind].hl;
    if(wantInner&&divSameCanSpawn(s,1,hw,hl)){sameLane=1}
    else if(!wantInner&&divSameCanSpawn(s,0,hw,hl)){sameLane=0}
    else if(canInner&&!wantInner&&!isTwo(kind)&&kind!=='obike'&&divSameCanSpawn(s,1,hw,hl)){sameLane=1}
    else if(wantInner&&divSameCanSpawn(s,0,hw,hl)){sameLane=0}
    else kind=null;
    if(kind){
     const jit=isTwo(kind)?(Math.random()-.5)*.5:(Math.random()-.5)*.16;
     if(sameLane===1){x=clamp(TUNE.divSameInnerX+jit,-LIM+hw+.15,-hw-.25);v*=TUNE.divSameFastMult}
     else{x=clamp((isTwo(kind)?2.75:TUNE.divSameOuterX)+jit,hw+.25,LIM-hw-.15)}
    }
   }
   const samePackBlocked=kind&&v>0&&bikePacks.some(pk=>s>=pk.sTail-TUNE.bikeZoneMargin&&s<=pk.sHead+(v<pk.v?215:TUNE.bikeRestDist+35));
   const rockBlocked=kind==='rock'&&(hazardBlockedByPack(s)||reservedForUpcomingPack(s,false));
   const carBlocked=kind&&kind!=='rock'&&(samePackBlocked||reservedForUpcomingPack(s,v<0));
   if(kind&&!rockBlocked&&!carBlocked&&!(v<0&&willOncomingHitPack(s,v))&&!(kind==='rock'&&(inKickZone(s)||inShed(s)))&&hasPassableLane(s,x,VT[kind].hw,VT[kind].hl,null,v,kind==='rock')&&!(v>0&&cars.some(o=>o.v>0&&o.k!=='bike'&&abs(o.s-s)<o.hl+VT[kind].hl+6&&abs((o.cx??o.x)-x)<o.hw+VT[kind].hw+.2)))addCar(kind,s,x,v,v>0?{sameLane}:undefined); // 玩家滑很慢時，前一台可能還沒開遠，不要生在它身上
  }
  const gap=inDivSpawn&&(isIntro||s<DIVIDED[0].b+DIVIDED[0].tb+30)?lerp(TUNE.divCarGapMin,TUNE.divCarGapMax,Math.random()):isIntro?lerp(TUNE.introCarGapMin,TUNE.introCarGapMax,Math.random()):(rs<TUNE.hazardDenseS?lerp(140,104,sm(TUNE.introSafeS,TUNE.hazardDenseS,rs)):lerp(60,42,clamp((rs-TUNE.hazardDenseS)/4000,0,1)))*(.68+Math.random()*.64);
  nextCar+=max(14,gap*flowGap('same',s)*EZ.gap)}

 // 更新車隊（整隊共用速度、隊形鎖定、讓路與急彎縮排）
 updateBikePacks(dt);
 updateActs(dt);

 // 更新一般車輛基準巡航速度上限（重機車隊不參與單台跟車限速以免隊形散掉）
 for(let i=0;i<cars.length;i++){
  const c=cars[i];
  if(c.k==='bike'||c.k==='rbike')continue;
  if(c.spd===undefined)c.spd=c.v;
  if(c.v>0&&!c.rearFast)for(const o of cars)if(o!==c&&o.k!=='bike'&&o.k!=='rbike'&&(o.v>0||(o.k==='rock'&&c.k==='rock'))&&o.s>c.s&&o.s-c.s<c.hl+o.hl+10&&!(divA(c.s)>0&&(c.sameLane||0)!==(o.sameLane||0)))c.v=min(c.v,o.v);
  c.cx=c.px??carLateralAt(c,c.s);
 }

 // 檢查阻擋型障礙／落石避讓區的會車衝突；若在玩家視線外無法平順錯開，先移除障礙物
 const zones=collectConflictZones(TUNE.staggerPadS);
 const rmHazSet=new Set(),rmRockSet=new Set();
 const n=cars.length,targetMag=new Float32Array(n);
 const carBaseMag=c=>{
  if(c.rearFast&&c.charge&&!c.passed)return max(32,G.v+TUNE.divRearFastChargeAdd);
  if(c.rearFast&&c.doomed)return clamp(G.v+TUNE.pileSpeedAdd,30,40);
  if(c.rearFast)return max(abs(c.v),clamp(G.v+(c.sa||TUNE.divRearFastSpeedAdd),26,TUNE.divRearFastMaxV));
  return abs(c.v)*(c.v<0&&divA(c.s)>.55?(c.oppLane?TUNE.divOppSlowMult:TUNE.divOppFastMult):1);
 };
 for(let i=0;i<n;i++)targetMag[i]=carBaseMag(cars[i]);

 for(const z of zones){
  const zItems=z.items;
  for(let ai=0;ai<n;ai++){
   const a=cars[ai];if(a.v<=0||a.k==='bike'||a.k==='rbike'||a.rearFast)continue;
   const aLo=z.lo-a.hl,aHi=z.hi+a.hl;
   if(a.s>aHi||a.s<aLo-TUNE.staggerLookahead)continue;
   for(let bi=0;bi<n;bi++){
    const b=cars[bi];if(b.v>=0||b.k==='rbike')continue;
    const bLo=z.lo-b.hl,bHi=z.hi+b.hl;
    if(b.s<bLo||b.s>bHi+TUNE.staggerLookahead)continue;
    let narrow=false;
    for(const it of zItems){
     const ax=carLateralAt(a,it.s),bx=carLateralAt(b,it.s);
     const iv=[[ax-a.hw,ax+a.hw],[bx-b.hw,bx+b.hw]];
     for(const o of zItems){
      if(o.isRock){
       if(o===it||abs(o.s-it.s)<=o.hl+it.hl+TUNE.staggerPadS)iv.push([o.x-o.hw,o.x+o.hw]);
      }else if(abs(o.s-it.s)<=o.hl+it.hl+TUNE.staggerPadS){
       iv.push([o.x-o.hw,o.x+o.hw]);
      }
     }
     if(maxClearGap(iv)<TUNE.staggerGap){narrow=true;break}
     if(it.isRock&&maxClearGap([[ax-a.hw,ax+a.hw],[bx-b.hw,bx+b.hw]])<TUNE.staggerGap){narrow=true;break}
    }
    if(!narrow)continue;
    const aIn=a.s>=aLo,bIn=b.s<=bHi;
    const distA=aLo-a.s,distB=b.s-bHi;
    const needA=(a.spd*a.spd)/(2*TUNE.staggerMaxDecel);
    const needB=(b.spd*b.spd)/(2*TUNE.staggerMaxDecel);
    const canStopA=!aIn&&distA>=needA;
    const canStopB=!bIn&&distB>=needB;
    if(aIn&&bIn){
     let farEnough=false;
     for(const it of zItems)if(it.s-G.s>=TUNE.staggerCullMinDs){
      if(it.kind==='hazard')rmHazSet.add(it.ref);else rmRockSet.add(it.ref);
      farEnough=true;
     }
     if(!farEnough)continue;
    }else if(aIn&&!bIn){
     if(canStopB)targetMag[bi]=min(targetMag[bi],brakeLimit(distB));
     else{
      let removed=false;
      for(const it of zItems)if(it.s-G.s>=TUNE.staggerCullMinDs){
       if(it.kind==='hazard')rmHazSet.add(it.ref);else rmRockSet.add(it.ref);
       removed=true;
      }
      if(!removed)targetMag[bi]=min(targetMag[bi],brakeLimit(distB));
     }
    }else if(bIn&&!aIn){
     if(canStopA)targetMag[ai]=min(targetMag[ai],brakeLimit(distA));
     else{
      let removed=false;
      for(const it of zItems)if(it.s-G.s>=TUNE.staggerCullMinDs){
       if(it.kind==='hazard')rmHazSet.add(it.ref);else rmRockSet.add(it.ref);
       removed=true;
      }
      if(!removed)targetMag[ai]=min(targetMag[ai],brakeLimit(distA));
     }
    }else{
     const etaA=distA/max(1,abs(a.spd)),etaB=distB/max(1,abs(b.spd));
     if(etaA<=etaB+.35){
      if(canStopB)targetMag[bi]=min(targetMag[bi],brakeLimit(distB));
      else if(canStopA)targetMag[ai]=min(targetMag[ai],brakeLimit(distA));
      else{
       for(const it of zItems)if(it.s-G.s>=TUNE.staggerCullMinDs){
        if(it.kind==='hazard')rmHazSet.add(it.ref);else rmRockSet.add(it.ref);
       }
      }
     }else{
      if(canStopA)targetMag[ai]=min(targetMag[ai],brakeLimit(distA));
      else if(canStopB)targetMag[bi]=min(targetMag[bi],brakeLimit(distB));
      else{
       for(const it of zItems)if(it.s-G.s>=TUNE.staggerCullMinDs){
        if(it.kind==='hazard')rmHazSet.add(it.ref);else rmRockSet.add(it.ref);
       }
      }
     }
    }
   }
  }
 }

 // 移除玩家看不到且無法平順錯開的遠端障礙物
 const magMap=new Map();
 for(let i=0;i<n;i++)magMap.set(cars[i],targetMag[i]);
 if(rmHazSet.size){
  for(let i=hazards.length-1;i>=0;i--)if(rmHazSet.has(hazards[i]))rmHazard(i);
 }
 if(rmRockSet.size){
  for(let i=cars.length-1;i>=0;i--)if(rmRockSet.has(cars[i]))rmCar(i);
 }

 // 平順跟車減速（一般同向車也會禮讓前方重機車隊，絕不撞進車隊）
 const m=cars.length;
 const tMag=new Float32Array(m);
 for(let i=0;i<m;i++){
  tMag[i]=magMap.has(cars[i])?magMap.get(cars[i]):carBaseMag(cars[i]);
 }
 const sameIdx=[],oppIdx=[];
 for(let i=0;i<m;i++){
  const c=cars[i];
  if(c.k==='bike'||c.k==='rbike')continue;
  if(c.v>0){
   sameIdx.push(i);
   for(const pk of bikePacks){
    if(c.s<pk.sTail){
     const gap=pk.sTail-(c.s+c.hl)-8;
     const pv=max(0,pk.spd);
     const lim=gap<=0?pv:sqrt(pv*pv+2*TUNE.staggerPlanDecel*gap);
     tMag[i]=min(tMag[i],lim);
    }
   }
  }else if(c.v<0)oppIdx.push(i);
 }
 sameIdx.sort((a,b)=>cars[b].s-cars[a].s);
 for(let k=1;k<sameIdx.length;k++){
  const cur=sameIdx[k],cc=cars[cur];
  const curDiv=divA(cc.s)>0;
  if(!curDiv&&cc.rearFast&&cc.road){ // 逼車只看真的擋在正前方的車
   for(let j=k-1;j>=0;j--){const cp=cars[sameIdx[j]];if(abs((cp.cx??cp.x)-(cc.cx??cc.x))>cp.hw+cc.hw+.05)continue;
    const gap=cp.s-cp.hl-(cc.s+cc.hl)-4.5,pv=max(0,cp.spd);if(gap<40)tMag[cur]=min(tMag[cur],gap<=0?pv:sqrt(pv*pv+2*11*gap));break} // 快到了才煞車
   continue;
  }
  if(!curDiv){
   const prev=sameIdx[k-1],cp=cars[prev];
   const gap=cp.s-cp.hl-(cc.s+cc.hl)-4.5;
   const pv=max(0,cp.spd);
   const lim=gap<=0?pv:sqrt(pv*pv+2*TUNE.staggerPlanDecel*gap);
   tMag[cur]=min(tMag[cur],lim);
   continue;
  }
  const cLane=cc.sameLane||0;
  let gotSame=false;
  for(let j=k-1;j>=0;j--){
   const prev=sameIdx[j],cp=cars[prev];
   const pLane=cp.sameLane||0;
   if(pLane===cLane||(cc.merging&&pLane===0)){
    if(!gotSame){
     const gap=cp.s-cp.hl-(cc.s+cc.hl)-4.5;
     const pv=max(0,cp.spd);
     const lim=gap<=0?pv:sqrt(pv*pv+2*TUNE.staggerPlanDecel*gap);
     tMag[cur]=min(tMag[cur],lim);
     if(pLane===cLane)gotSame=true;
    }
   }else if(divA(cp.s)>0&&!cc.merging&&!cp.merging&&!cc.rearFast){ // 後方快車直接從旁邊超過慢車
    // 分向路段不同車道保持 >=35m 前後錯開，避免兩台車並排堵住兩條車道
    const gap=(cp.s-cc.s)-(TUNE.divLaneStagger+1.5);
    const pv=max(0,cp.spd);
    const lim=gap<=0?pv:sqrt(pv*pv+2*TUNE.staggerPlanDecel*gap);
    tMag[cur]=min(tMag[cur],lim);
   }
  }
 }
 // 分向路段內側車併回外側（先檢查外側車與玩家前後 12m，有車就減速讓車）
 for(let i=0;i<m;i++){
  const c=cars[i];if(c.v<=0||c.k==='bike'||c.k==='rbike')continue;
  const seg=divFullSeg(c.s);
  const needMerge=!(c.rearFast&&!c.passed)&&!!seg&&c.s>=seg.b-(c.rearFast?80:TUNE.divMergeLead)&&(c.sameLane===1||c.x<0||(c.px!==undefined&&c.px<0));
  if(needMerge){
   c.merging=true;c.blinkerR=true;
   let blockCar=null;
   for(let j=0;j<m;j++){
    const o=cars[j];if(o===c||o.v<=0||o.k==='bike'||o.k==='rock'||(o.sameLane||0)!==0)continue;
    if(abs(o.s-c.s)<c.hl+o.hl+TUNE.divMergeCarGap){blockCar=o;break}
   }
   const blockPlayer=!G.dead&&abs(c.s-G.s)<=TUNE.divMergePlayerGap;
   c._mergeBlock=!!blockCar||(blockPlayer&&c.s<seg.b-10);
   c._mergeSegEnd=seg.b;
   if(c.rearFast){ // 剛超過玩家的快車保持高速離開，不在玩家面前煞車等併道
    c._mergeBlock=false;
   }else if(blockCar){
    tMag[i]=min(tMag[i],max(0,abs(blockCar.spd)-4.5));
   }else if(blockPlayer&&c.s>=seg.b-48&&c.s<seg.b-10){
    tMag[i]=min(tMag[i],max(3.5,G.v-7));
   }
  }else{
   c._mergeBlock=false;
   if(!seg&&c.merging){c.merging=false;c.blinkerR=false}
  }
 }
 oppIdx.sort((a,b)=>cars[a].s-cars[b].s);
 for(let k=1;k<oppIdx.length;k++){
  const cur=oppIdx[k],cc=cars[cur];
  if(cc.passing)continue; // 正在逆向超車
  const curDiv=divA(cc.s)>=.58;
  for(let j=k-1;j>=0;j--){
   const prev=oppIdx[j],cp=cars[prev];
   if(cp.passing)continue;
   if(curDiv&&divA(cp.s)>=.58&&cc.oppLane!==cp.oppLane)continue; // 分向兩車道各自跟車，內側快車可順暢超越外側慢車
   const gap=cc.s-cc.hl-(cp.s+cp.hl)-4.5;
   const pv=max(0,-cp.spd);
   const lim=gap<=0?pv:sqrt(pv*pv+2*TUNE.staggerPlanDecel*gap);
   tMag[cur]=min(tMag[cur],lim);
   break;
  }
 }

 const maxDec=TUNE.staggerMaxDecel*dt,maxAcc=TUNE.staggerMaxAccel*dt;
 for(let i=0;i<m;i++)if(cars[i].panic>0)tMag[i]=min(tMag[i],2.5);
 limitRB(tMag,dt);
 for(let i=m-1;i>=0;i--){
  const c=cars[i];
  const a=c.s-G.s;
  const backLim=(c.rearFast&&!c.passed)?-95:-30;
  if(a<backLim||a>480||c.s<2){rmCar(i);continue}
  if(c.k==='bike'){
   applyBikeVisual(c,dt);bikeLod(c,a);
   continue;
  }
  if(c.rearFast){
   if(!c.passed&&a>c.hl*.6)c.passed=true;
   if(c.passed)c.hot=true; // 衝過頭的快車：併道或追上別的車時會真的撞上
   if(c.passed&&c.doomed&&!c.pileT)pickPile(c);
   if(c.pileT){if(c.pileT.gone||c.pileT.pile||c.pileT.v<=0){c.pileT=null;c.doomed=false}}
   else if(c.passed&&a>(c.doomed?TUNE.pileSeekS:TUNE.divRearFastClear)){c.rearFast=false;c.doomed=false;c.v=min(c.v,16)} // 拉開距離後才變回一般車，不會卡在玩家旁邊
   else if(!c.passed&&c.road){c.rT=(c.rT||0)+dt;if(c.rT>TUNE.tailMaxT||overlapsDiv(c.s-5,c.s+45)){c.rearFast=false;c.charge=false;c.gaveUp=true;c.v=min(c.v,TUNE.divRearFastGiveUpV)}}
   else if(!c.passed){const q=divFullSeg(c.s);if(!q||c.s>q.b-(c.warned||G.x>=TUNE.divRearFastInnerX||G.x<=TUNE.divRearFastOutX?45:TUNE.divMergeLead)){c.rearFast=false;c.charge=false;c.gaveUp=true;c.v=min(c.v,TUNE.divRearFastGiveUpV)}} // 路段快結束還沒超過去就放棄，退到後面
  }
  if(c.road&&(c.rearFast||c.gaveUp)&&!c.pileT&&!c.pile)steerTail(c,dt);
  const prevS=c.s;
  if(c.pile)updatePile(c,dt);
  if(c.v!==0){
   const sg=Math.sign(c.v);
   // 後方快車被擋太久：先長按喇叭警告，再不讓就往前衝，這時真的會撞上
   if(c.rearFast&&!c.passed&&!G.dead&&!c.charge){
    const held=rfBlocks(c)&&c.s<G.s&&G.s-c.hl-c.s<TUNE.divRearFastBlockGap;
    c.blockT=held?(c.blockT||0)+dt:max(0,(c.blockT||0)-dt*2);
    if(!c.warned&&c.blockT>(c.pat||2.2)){c.warned=true;c.warnT=0;sfx.horn(1);pop('要撞上來了',c.road?'快閃開！':'快往右閃！')}
    if(c.warned){c.warnT+=dt;if(c.warnT>TUNE.divRearFastWarnT){c.charge=true;sfx.horn(1)}}
   }
   if(c.rearFast&&!c.passed&&!G.dead&&!rfBlocks(c)&&G.s-c.s<26){if(!c.sprint){c.sprint=true;sfx.whoosh()}}else c.sprint=false; // 玩家讓開了：立刻加速衝過去
   const isRF=!!(c.rearFast&&!c.passed&&!c.charge);
   const maxMag=carBaseMag(c);
   const curMag=max(0,c.spd*sg);
   let want=c.rearFast&&c.doomed?maxMag:clamp(tMag[i],0,maxMag); // 準備追撞的快車不保持車距
   let forceBrake=false;
   if(isRF&&!G.dead&&rfBlocks(c)&&prevS<G.s+c.hl+.45){
    const safeMaxS=G.s-c.hl-TUNE.divRearFastKeepGap;
    const gap=safeMaxS-prevS;
    if(gap<28){
     const safeV=gap<=0?max(0,G.v-2.5):min(maxMag,sqrt(max(0,G.v*G.v+2*(TUNE.divRearFastBrake*.7)*gap)));
     want=min(want,safeV);
     forceBrake=true;
    }
   }
   // 後方快車接近前方慢車時加強減速，避免超車後追撞
   if((c.rearFast||c.gaveUp||c.hot)&&want<curMag-1)forceBrake=true;
   if(c.pileT){ // 煞車不及：最後幾公尺才踩煞車
    const o=c.pileT,gp=o.s-o.hl-c.s-c.hl;want=gp<9?0:max(28,maxMag);forceBrake=gp<9;
    if(gp<16&&!c.skid){c.skid=true;sfx.squeal(max(.35,near01(c)))}
   }
   const decStep=forceBrake?TUNE.divRearFastBrake*dt:(c.panic>0?TUNE.panicDecel*dt:maxDec);
   const accStep=(c.charge&&!c.passed||c.sprint)?TUNE.divRearFastChargeAcc*dt:(c.passing||isRF)?maxAcc*1.7:maxAcc;
   const nextMag=max(0,curMag+clamp(want-curMag,-decStep,accStep));
   const decel=(curMag-nextMag)/max(dt,1e-4);
   c.braking=(decel>TUNE.vehBrakeDecelThresh)||(nextMag<maxMag-TUNE.vehBrakeSpeedDrop);
   c.spd=sg*nextMag;
   c.s+=c.spd*dt;
   if(c.pileT){const o=c.pileT;if(o.s-o.hl-c.s-c.hl<=.05){c.s=o.s-o.hl-c.hl-.05;startPile(c,o)}}
   // 硬性安全下界：玩家待在內側時後方快車絕對不會從後面追撞
   if((isRF||c.gaveUp)&&!G.dead&&(rfBlocks(c)&&isRF||abs((c.cx??c.x)-G.x)<c.hw+.7)&&prevS<G.s-c.hl*.3){
    const hardMax=G.s-c.hl-1.15;
    if(c.s>hardMax){c.s=hardMax;c.spd=min(c.spd,max(0,G.v));c.braking=true}
   }
   // 硬性安全下界：內側車與後方快車不可穿過或重疊重機車隊
   if(sg>0&&c.k!=='rock'){
    for(const pk of bikePacks){
     if(prevS+c.hl<=pk.sTail+.3&&c.s+c.hl>pk.sTail-1.5){
      c.s=pk.sTail-c.hl-1.5;c.spd=min(c.spd,max(0,pk.spd));c.braking=true;
     }
    }
   }
  }
  const a2=c.s-G.s;if(a2<backLim||a2>480||c.s<2){rmCar(i);continue}
  // 併回外側車道（平順橫移並於漸變段開始前完成，漸變段起 x 不可小於 0）
  if(c.merging&&c.v>0&&c.k!=='bike'){
   const segEnd=c._mergeSegEnd??620;
   const forceFin=c.s>=segEnd-14;
   if(!c._mergeBlock||forceFin){
    const sp=forceFin?max(TUNE.divMergeLatSpeed*2.2,abs(TUNE.divSameOuterX-c.x)/max(.05,(segEnd-c.s)/max(4,c.spd))):TUNE.divMergeLatSpeed;
    c.x=min(TUNE.divSameOuterX,c.x+sp*dt);
   }
   if(c.x>=TUNE.divSameOuterX-.12){c.x=TUNE.divSameOuterX;c.sameLane=0;c.merging=false;c.blinkerR=false}
  }
  if(c.v>0&&c.k!=='bike'&&inDivTrans(c.s)&&c.x<c.hw+.15){
   c.x=max(c.hw+.2,TUNE.divSameOuterX);c.sameLane=0;c.merging=false;c.blinkerR=false;
   if(c.px!==undefined&&c.px<0)c.px=c.x;
  }
  // 側移有速度上限，不會因為障礙突然出現而瞬移；對向車採平滑曲線 oppLateralAt 並隨之轉向車頭
  const xt=carLateralAt(c,c.s);
  let x=c.px===undefined||c.v<=0?xt:c.px+clamp(xt-c.px,-4.6*dt,4.6*dt);
  if(c.v>0&&c.k!=='bike'&&c.k!=='rbike'&&inDivTrans(c.s)&&x<0)x=max(0,c.hw+.15);
  const latV=dt>0&&c.px!==undefined?clamp((x-c.px)/dt,-4,4):0;c.px=x;c.leanZ=(c.leanZ||0)+(latV-(c.leanZ||0))*min(1,dt*9);
  c.cx=x;
  at(c.s,Q);c.m.position.set(Q.x+cos(Q.h)*x,Q.y+.02,Q.z+sin(Q.h)*x);
  c.m.rotation.set(0,0,0);c.m.rotation.order='YXZ';
  let yawOpp=0;
  if(c.v<0&&divA(c.s)>0&&divA(c.s)<1)yawOpp=clamp(Math.atan(carLateralAt(c,max(0,c.s-.5))-carLateralAt(c,c.s+.5)),-.42,.42);
  c.m.rotation.y=-Q.h+(c.v<0?PI+yawOpp:0);c.m.rotation.x=Math.atan(Q.g)*(c.v<0?-1:1);
  if(c.wreck){c.m.position.y+=c.wreck.y;c.m.rotation.x+=c.wreck.rx;c.m.rotation.y+=c.wreck.ry;c.m.rotation.z=c.wreck.rz}
  else if(c.v>0){
   c.m.rotation.y-=c.leanZ/max(8,abs(c.spd))*.9;
   c.m.rotation.z=isTwo(c.k)?-c.leanZ*.13+(c.tell>0?sin(G.t*26)*.07:0):c.leanZ*.018;
   if(c.panic>0&&abs(c.spd)>3)c.m.rotation.x-=.03;
  }else if(c.v<0&&(c.k==='obike'||isTwo(c.k))){ // 對向機車與重機過彎壓車
   const lz=clamp(Math.atan(Q.k*c.spd*c.spd/9.81),-TUNE.bikeLeanMax,TUNE.bikeLeanMax);if(c.k==='obike')c.m.userData.lean.rotation.z=lz;else c.m.rotation.z=lz*.8;
  }
  if(c.k==='obike')bikeLod(c,a2);
  if(c.fall>0)animRockFall(c,dt);
  const u=c.m.userData;
  if(u){
   if(u.tail)u.tail.material=c.braking?M.tailBright:M.tailDim;
   if(u.wheels){const nearW=a2<95&&a2>-9;for(const w of u.wheels){if(!u.lod)w.visible=nearW;if(dt)w.rotation.x-=abs(c.spd)*dt/w.userData.r}} // 遠處看不清輪子，省繪製
  }
  // 1D：前方同向小貨車當場掉落貨物（車隊前後 80m 內不掉貨）
  if(!G.auto&&!G.dead&&c.k==='truck'&&c.v>0&&!c.dropped&&run(G.s)>TUNE.hazardStartS&&!inAnyPackZone(c.s,TUNE.bikeZoneMargin)){
   const fallTime=0.46;
   const minDs=max(TUNE.truckDropMinDs,G.v*TUNE.truckDropReactMin+max(0,G.v-c.v)*fallTime+4);
   if(a2>=minDs&&a2<=TUNE.truckDropMaxDs){
    c.dropped=true;
    if(Math.random()<TUNE.truckDropChance)tryTruckDrop(c);
   }
  }
 }
 chainPile();
 rbSys.draw(dt);workSys.draw(dt);
 updateRearFlash();
 updateBlinkers();
}

/* ---------- 階段 1：爛路、掉落物、公平性檢查 ---------- */
const VEHICLE_KINDS=['truck','car','taxi','bus','moto','suv','sports','taxi2','citybus','dump','tractor','water','sweeper','marking','vespa','dax','bike','bikes','obike','rock'];
const ROAD_HAZARD_KINDS=['pothole','gravel','bump','puddle','plate'];
const SMALL_DEBRIS_KINDS=['pineapple','box','bottle','coconut'];
const LARGE_DEBRIS_KINDS=['tire','pallet','drum','gas'];
const DEBRIS_KINDS=[...SMALL_DEBRIS_KINDS,'tarp',...LARGE_DEBRIS_KINDS];
const ALL_KINDS=[...VEHICLE_KINDS,...ROAD_HAZARD_KINDS,...DEBRIS_KINDS];
const DEBRIS_CRASH={tire:'撞上輪胎',pallet:'撞上木棧板',drum:'撞上鐵桶',gas:'撞上瓦斯桶'};

const HT={};
const hPool={};
const hazards=[];
const warnProps=[];
const warnPool={};
let nextHazardS=240;

function roadY(p,x){
 return p.y+.05*max(0,1-abs(x)/ROADW);
}

function makeWaterMat(){
 const u={uTop:U.top,uHor:U.hor,uSun:U.sun,uSunC:U.sunC,uT:U.t,uFogA:U.fogA,uFogB:U.fogB,uDen:U.den,uWetRim:{value:TUNE.puddleWetRim},uSkyRefl:{value:TUNE.puddleSkyRefl}};
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  uniforms:u,
  vertexShader:'varying vec3 vWp;varying vec2 vUv;void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWp=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
  fragmentShader:SKY+NOI+FOG.replace('uniform vec3 uSun,uSunC,uFogA,uFogB;','uniform vec3 uFogA,uFogB;')+`varying vec2 vUv;uniform float uWetRim,uSkyRefl;
   void main(){
    vec3 d=vWp-cameraPosition;float l=length(d);d/=l;
    vec2 wp1=vWp.xz*2.8+vec2(uT*.55,uT*.32),wp2=vWp.xz*7.5-uT*.85;
    float e=.08;
    float h0=ns(wp1)*.65+ns(wp2)*.35;
    float hx=ns(wp1+vec2(e,0.))*.65+ns(wp2+vec2(e,0.))*.35;
    float hz=ns(wp1+vec2(0.,e))*.65+ns(wp2+vec2(0.,e))*.35;
    vec3 n=normalize(vec3((h0-hx)*.82,1.,(h0-hz)*.82));
    vec3 r=reflect(d,n);r.y=abs(r.y);
    float f=.18+.52*pow(1.-max(dot(-d,n),0.),2.8);
    vec3 wc=mix(vec3(.014,.038,.072),sky(r)*uSkyRefl,f);
    float s=max(dot(r,uSun),0.);
    wc+=uSunC*(pow(s,180.)*4.2+pow(s,32.)*.30);
    float uvR=length(vUv*2.-1.);
    float rimN=(ns(vWp.xz*4.2)-.5)*.055;
    float rEdge=uvR+rimN;
    float outerFade=smoothstep(1.,.86,uvR);
    float waterCore=smoothstep(uWetRim+.04,uWetRim-.10,rEdge);
    // 外圈柔化深色濕柏油暈開，內層保持透出深度與天空反光的積水質感
    vec3 wetCol=vec3(.018,.022,.028)+sky(r)*.04;
    vec3 c=mix(wetCol,wc,waterCore);
    c=haze(c,d,l);
    float alpha=mix(.52,.87,waterCore)*outerFade;
    gl_FragColor=vec4(c,clamp(alpha,0.,.88));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}

function initHazards(){
 M.water=makeWaterMat();
 const asphaltDark=col('#2b2a2d');
 const asphaltRim=col('#6f6c68');
 const crackCol=col('#1b1a1d');
 const gravelCol=col('#8d8476');
 const sandCol=col('#a59882');
 const steelCol=col('#5f656b');
 const steelRust=col('#7a5b45');
 const cardCol=col('#b68652');
 const cardDark=col('#8c6339');
 const bottleCol=col('#78c8e2');
 const cocoCol=col('#6e5332');
 const gasGray=col('#8a9198');
 const tarpBlue=col('#2b6cb0');
 const tarpOrg=col('#e67a2e');

 // 1. 坑洞：真實 3D 不規則碎裂邊緣與凹陷盆地 + 底部積水反光
 {
  const g=new Geo(),N=12,rrH=rng(101);
  const rads=[];
  for(let i=0;i<N;i++)rads.push(.78+rrH()*.32);
  for(let i=0;i<N;i++){
   const a=i/N*2*PI,b=(i+1)/N*2*PI,ra=rads[i],rb=rads[(i+1)%N];
   const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
   const oA=[ca*ra*.66,0,sa*ra*.66],oB=[cb*rb*.66,0,sb*rb*.66];
   const rA=[ca*ra*.52,.042,sa*ra*.52],rB=[cb*rb*.52,.042,sb*rb*.52];
   const iA=[ca*ra*.38,.006,sa*ra*.38],iB=[cb*rb*.38,.006,sb*rb*.38];
   g.quad(oA,oB,rB,rA,asphaltRim,mul(asphaltRim,.88));
   g.quad(rA,rB,iB,iA,asphaltDark,crackCol);
   g.tri([0,.005,0],iA,iB,crackCol);
   if(i%2===0)g.blob(idf,ca*ra*.54,.032,sa*ra*.54,.065,.028,.055,mul(asphaltRim,.85),0,.25);
  }
  const wg=new T.CircleGeometry(.36,12);wg.rotateX(-PI/2);
  HT.pothole={hw:.5,hl:.5,blocking:true,geo:g.make(),waterGeo:wg};
 }

 // 2. 碎石路段：散落碎石與沙土
 {
  const g=new Geo(),rrH=rng(202);
  const seg=8;
  for(let i=0;i<seg;i++){
   const z0=-1+i*2/seg,z1=-1+(i+1)*2/seg;
   const w0=.82+rrH()*.25,w1=.82+rrH()*.25;
   g.quad([-w0,.016,z0],[w0,.016,z0],[w1,.016,z1],[-w1,.016,z1],mix(sandCol,gravelCol,rrH()),mix(gravelCol,sandCol,rrH()));
  }
  for(let i=0;i<75;i++){
   const px=(rrH()-.5)*1.75,pz=(rrH()-.5)*1.9,sz=.035+rrH()*.055;
   g.blob(idf,px,.02+sz*.45,pz,sz*1.2,sz*.55,sz,mix(K.rock,gravelCol,rrH()),0,.3);
  }
  HT.gravel={hw:1.35,hl:6,blocking:false,geo:g.make()};
 }

 // 3. 龜裂隆起：真實 3D 路面鼓起與裂縫
 {
  const g=new Geo(),nx=6,nz=10,pts=[];
  for(let iz=0;iz<=nz;iz++){
   const row=[],v=iz/nz*2-1;
   for(let ix=0;ix<=nx;ix++){
    const u=ix/nx*2-1;
    const h=max(0,cos(u*PI*.5)*cos(v*PI*.5))*.14*(1+.12*sin(v*7+u*5));
    row.push([u,h,v]);
   }
   pts.push(row);
  }
  for(let iz=0;iz<nz;iz++){
   for(let ix=0;ix<nx;ix++){
    const k=mix(asphaltRim,asphaltDark,.35+.25*h2(ix,iz));
    g.quad(pts[iz][ix],pts[iz][ix+1],pts[iz+1][ix+1],pts[iz+1][ix],k,mul(k,.92));
   }
  }
  // 頂部裂縫條紋
  for(let i=0;i<5;i++){
   const z0=-.65+i*.28,z1=z0+.32,x0=(h2(i,9)-.5)*.45,x1=(h2(i+1,9)-.5)*.45;
   const y0=max(0,cos(x0*PI*.5)*cos(z0*PI*.5))*.14+.012;
   const y1=max(0,cos(x1*PI*.5)*cos(z1*PI*.5))*.14+.012;
   g.quad([x0-.035,y0,z0],[x0+.035,y0,z0],[x1+.035,y1,z1],[x1-.035,y1,z1],crackCol);
  }
  HT.bump={hw:1.1,hl:2,blocking:true,geo:g.make()};
 }

 // 4. 積水：薄水面反射天空
 {
  const wg=new T.CircleGeometry(1,16);wg.rotateX(-PI/2);
  const pos=wg.attributes.position;
  for(let i=1;i<pos.count;i++){
   const vx=pos.getX(i),vz=pos.getZ(i),ang=Math.atan2(vz,vx);
   const s=.82+.18*sin(ang*3+1.1)+.1*cos(ang*5-.4);
   pos.setX(i,vx*s);pos.setZ(i,vz*s);
  }
  wg.computeVertexNormals();
  HT.puddle={hw:1.3,hl:2.6,blocking:false,waterOnly:true,waterGeo:wg};
 }

 // 5. 施工鋼板：金屬板與邊緣高低差
 {
  const g=new Geo();
  g.box(idf,0,0,0,2.5,.055,3.5,steelCol,.94,.95);
  g.box(idf,0,.056,0,2.2,.006,3.1,mix(steelCol,steelRust,.35));
  for(const z of[-1.62,1.62]){
   for(let i=0;i<6;i++)g.box(idf,-1+i*.4,.056,z,.2,.008,.12,i%2?K.yel:K.blk);
  }
  for(const x of[-1.02,1.02])for(const z of[-1.4,1.4])g.cyl(idf,x,.055,z,.05,.05,.018,6,K.post);
  HT.plate={hw:1.25,hl:1.75,blocking:false,geo:g.make()};
 }

 // 6. 小型掉落物：鳳梨、紙箱、寶特瓶、椰子
 {
  const g=new Geo();
  g.blob(idf,0,.22,0,.18,.24,.18,K.yel,1,.12);
  for(let i=0;i<6;i++){
   const a=i/6*2*PI;
   g.tri([cos(a)*.06,.42,sin(a)*.06],[cos(a+.7)*.06,.42,sin(a+.7)*.06],[cos(a+.35)*.16,.66,sin(a+.35)*.16],K.g1);
  }
  HT.pineapple={hw:.25,hl:.25,blocking:false,category:'small',geo:g.make()};
 }
 {
  const g=new Geo();
  g.box(idf,0,0,0,.6,.46,.54,cardCol);
  g.box(idf,0,.46,0,.62,.025,.1,cardDark);
  g.quad([-.3,.46,-.27],[0,.46,-.27],[0,.54,-.27],[-.34,.53,-.27],cardCol);
  g.quad([0,.46,.27],[.3,.46,.27],[.34,.53,.27],[0,.54,.27],cardCol);
  HT.box={hw:.34,hl:.34,blocking:false,category:'small',geo:g.make()};
 }
 {
  const g=new Geo();
  g.cyl(idf,0,0,0,.085,.085,.28,8,bottleCol);
  g.cyl(idf,0,.28,0,.085,.032,.08,8,bottleCol);
  g.cyl(idf,0,.36,0,.034,.034,.04,8,K.blue);
  g.cyl(idf,0,.1,0,.09,.09,.1,8,K.white);
  HT.bottle={hw:.18,hl:.22,blocking:false,category:'small',geo:g.make()};
 }
 {
  const g=new Geo();
  g.blob(idf,0,.18,0,.19,.17,.21,cocoCol,1,.14);
  g.blob(idf,.06,.24,.04,.1,.08,.1,K.g2,0,.15);
  HT.coconut={hw:.22,hl:.22,blocking:false,category:'small',geo:g.make()};
 }

 // 7. 帆布
 {
  const g=new Geo(),nx=5,nz=6,pts=[];
  for(let iz=0;iz<=nz;iz++){
   const row=[],v=(iz/nz*2-1)*1.1;
   for(let ix=0;ix<=nx;ix++){
    const u=(ix/nx*2-1)*.92;
    const y=.022+.035*abs(sin(u*3.2+v*2.1))+.02*h2(ix,iz);
    row.push([u,y,v]);
   }
   pts.push(row);
  }
  for(let iz=0;iz<nz;iz++){
   for(let ix=0;ix<nx;ix++){
    const k=(ix+iz)%3===0?tarpOrg:(ix%2===0?tarpBlue:K.white);
    g.quad(pts[iz][ix],pts[iz][ix+1],pts[iz+1][ix+1],pts[iz+1][ix],k,mul(k,.92));
   }
  }
  HT.tarp={hw:.92,hl:1.1,blocking:false,category:'tarp',geo:g.make()};
 }

 // 8. 大型掉落物：輪胎、木棧板、鐵桶、瓦斯桶
 {
  const g=new Geo(),N=12,rOut=.43,rIn=.22,h=.24;
  for(let i=0;i<N;i++){
   const a=i/N*2*PI,b=(i+1)/N*2*PI;
   const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
   const o0=[ca*rOut,0,sa*rOut],o1=[cb*rOut,0,sb*rOut],o2=[cb*rOut,h,sb*rOut],o3=[ca*rOut,h,sa*rOut];
   const i0=[ca*rIn,0,sa*rIn],i1=[cb*rIn,0,sb*rIn],i2=[cb*rIn,h,sb*rIn],i3=[ca*rIn,h,sa*rIn];
   g.quad(o0,o1,o2,o3,K.blk);
   g.quad(i1,i0,i3,i2,mul(K.blk,1.3));
   g.quad(o3,o2,i2,i3,mul(K.blk,1.2));
  }
  HT.tire={hw:.44,hl:.44,blocking:true,category:'large',geo:g.make()};
 }
 {
  const g=new Geo();
  for(const x of[-.5,0,.5])g.box(idf,x,0,0,.1,.11,1.25,K.wood);
  for(let i=0;i<5;i++)g.box(idf,0,.11,-.52+i*.26,1.2,.04,.16,mix(K.wood,cardCol,.35));
  HT.pallet={hw:.62,hl:.65,blocking:true,category:'large',geo:g.make()};
 }
 { // 跳台：疊起來的棧板鋪上合板，出口黃黑邊、斜面白箭頭、兩側橘旗
  const g=new Geo(),H=TUNE.kickH,L=1.3,W=.95,ply=mix(K.wood,cardCol,.55),top=(x,t,o=0)=>[x,.03+t*H+o,L-2*L*t],amb=col('#f59a0c');
  for(let k=0;k<5;k++){const y=k*.165,z0=L-2*L*((y+.2)/H),d=z0+L;if(d<.25)break;const zc=-L+d/2;
   for(const x of[-.82,-.41,0,.41,.82])g.box(idf,x,y,zc,.1,.11,d-.04,mul(K.wood,.8));
   for(let q=0;q<Math.max(2,floor(d/.3));q++)g.box(idf,0,y+.11,-L+.1+q*.3,1.86,.035,.17,mix(K.wood,cardCol,.25+.2*(q%2)))}
  g.quad(top(-W,0),top(W,0),top(W,1),top(-W,1),ply);
  g.quad([-W,.0,L],[W,.0,L],top(W,0),top(-W,0),ply);
  g.quad([-W,H-.06,-L-.01],[-W,H+.03,-L-.01],[W,H+.03,-L-.01],[W,H-.06,-L-.01],ply);
  for(let q=0;q<10;q++){const x0=-W+q*W*.2,x1=x0+W*.2;g.quad(top(x0,.92,.008),top(x1,.92,.008),top(x1,1,.008),top(x0,1,.008),q%2?K.blk:amb)}
  for(const u of[-1,1])g.quad(top(u*W,0,.008),top(u*(W-.07),0,.008),top(u*(W-.07),.92,.008),top(u*W,.92,.008),amb);
  for(const t of[.18,.5]){for(const u of[-1,1])g.quad(top(u*.55,t,.01),top(u*.55,t+.13,.01),top(0,t+.33,.01),top(0,t+.2,.01),mul(K.white,1.1))}
  for(const u of[-1,1]){g.cyl(idf,u*(W+.06),0,-L+.05,.02,.02,1.9,6,K.post);g.quad([u*(W+.06),1.5,-L+.05],[u*(W+.5),1.6,-L+.05],[u*(W+.5),1.8,-L+.05],[u*(W+.06),1.9,-L+.05],mul(K.org,1.5))}
  HT.kicker={hw:W,hl:L,blocking:true,category:'kicker',geo:g.make()};
 }
 {
  const g=new Geo();
  g.cyl(idf,0,0,0,.32,.32,.88,10,K.blue);
  g.cyl(idf,0,.26,0,.34,.34,.04,10,mul(K.blue,.75));
  g.cyl(idf,0,.58,0,.34,.34,.04,10,mul(K.blue,.75));
  g.cyl(idf,0,.86,0,.33,.33,.03,10,K.post);
  HT.drum={hw:.36,hl:.42,blocking:true,category:'large',geo:g.make()};
 }
 {
  const g=new Geo();
  g.cyl(idf,0,0,0,.23,.23,.56,10,gasGray);
  g.cyl(idf,0,.56,0,.23,.14,.14,10,K.org);
  g.cyl(idf,0,.68,0,.14,.15,.13,10,gasGray);
  g.cyl(idf,0,.7,0,.04,.04,.12,6,K.yel);
  HT.gas={hw:.28,hl:.3,blocking:true,category:'large',geo:g.make()};
 }

 // 路邊警告標誌與施工交通錐（連續爛路前 60~90m）
 {
  const g=new Geo();
  g.box(idf,0,0,0,.06,1.35,.06,K.post);
  g.box(idf,0,0,0,.65,.06,.45,K.post);
  const z=.04;
  g.tri([-.45,1.15,z],[.45,1.15,z],[0,1.92,z],K.red);
  g.tri([-.33,1.23,z+.01],[.33,1.23,z+.01],[0,1.8,z+.01],K.yel);
  g.box(idf,0,1.4,z+.02,.07,.28,.02,K.blk);
  g.box(idf,0,1.28,z+.02,.07,.07,.02,K.blk);
  HT.warnSign={geo:g.make()};
 }
 {
  const g=new Geo();
  for(const dz of[-1.2,0,1.2]){
   g.box(idf,0,0,dz,.38,.05,.38,K.blk);
   g.cyl(idf,0,.05,dz,.14,.05,.62,8,K.org);
   g.cyl(idf,0,.32,dz,.095,.075,.14,8,K.white);
  }
  HT.warnCone={geo:g.make()};
 }
}

function getHazardMesh(kind){
 const p=hPool[kind]=hPool[kind]||[];
 if(p.length)return p.pop();
 const t=HT[kind];
 if(t.waterOnly){
  const m=new T.Mesh(t.waterGeo,M.water);
  m.renderOrder=2;
  return m;
 }
 if(t.waterGeo){
  const grp=new T.Group();
  const base=new T.Mesh(t.geo,M.obj);
  base.receiveShadow=true;
  const wat=new T.Mesh(t.waterGeo,M.water);
  wat.position.y=.014;
  wat.renderOrder=2;
  grp.add(base,wat);
  return grp;
 }
 const m=new T.Mesh(t.geo,M.obj);
 m.castShadow=t.category==='small'||t.category==='large';
 m.receiveShadow=true;
 return m;
}

const Q2={};
const GRAVEL_COL=col('#8d8476'),SAND_COL=col('#a59882'),ASPHALT_EDGE=col('#87827c');
const TARP_BLUE=col('#2b6cb0'),TARP_ORG=col('#e67a2e');

// 修正 1：積水頂點逐點依 at(s) 與 roadY 貼合路面，輪廓做不規則變化而不旋轉整片
function buildPuddleMesh(s,x,hw,hl,sd){
 const rrP=rng((sd|0)*7919+131);
 const ph1=rrP()*6.28,ph2=rrP()*6.28;
 const O=at(s,{});
 const N=24,rings=[0,.35,.7,1];
 const rawX=[],rawS=[];
 let minX=1e9,maxX=-1e9,minS=1e9,maxS=-1e9;
 for(let i=0;i<N;i++){
  const a=i/N*2*PI;
  const r=.86+.09*sin(a*3+ph1)+.05*cos(a*5+ph2);
  const dx=cos(a)*r,ds=sin(a)*r;
  rawX.push(dx);rawS.push(ds);
  minX=min(minX,dx);maxX=max(maxX,dx);
  minS=min(minS,ds);maxS=max(maxS,ds);
 }
 const midX=(minX+maxX)*.5,spanX=(maxX-minX)*.5||1;
 const midS=(minS+maxS)*.5,spanS=(maxS-minS)*.5||1;
 const pos=[],uv=[],idx=[];
 // 中心點
 {
  const wy=roadY(O,x)+.02-O.y;
  pos.push(cos(O.h)*x,wy,sin(O.h)*x);
  uv.push(.5,.5);
 }
 // 3 層同心環貼合路面彎曲與路拱
 for(let ri=1;ri<rings.length;ri++){
  const rf=rings[ri];
  for(let i=0;i<N;i++){
   const dx=(rawX[i]-midX)/spanX*hw*rf;
   const ds=(rawS[i]-midS)/spanS*hl*rf;
   const p=at(s+ds,Q2),xv=x+dx;
   const wx=p.x+cos(p.h)*xv-O.x;
   const wz=p.z+sin(p.h)*xv-O.z;
   const wy=roadY(p,xv)+.02-O.y;
   pos.push(wx,wy,wz);
   uv.push(.5+.5*rf*cos(i/N*2*PI),.5+.5*rf*sin(i/N*2*PI));
  }
 }
 // 內圈扇形
 for(let i=0;i<N;i++){
  const ni=(i+1)%N;
  idx.push(0,1+ni,1+i);
 }
 // 外圈環帶
 for(let ri=1;ri<rings.length-1;ri++){
  const b0=1+(ri-1)*N,b1=1+ri*N;
  for(let i=0;i<N;i++){
   const ni=(i+1)%N;
   idx.push(b0+i,b0+ni,b1+ni,b0+i,b1+ni,b1+i);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);
 geo.computeVertexNormals();
 const m=new T.Mesh(geo,M.water);
 m.position.set(O.x,O.y,O.z);
 m.renderOrder=2;
 return m;
}

// 修正 2：帆布逐點貼合路面與路拱，不套用任意旋轉，確保可見範圍與 hw/hl 一致
function buildTarpMesh(s,x,hw,hl,sd){
 const rrT=rng((sd|0)*6271+277);
 const ph1=rrT()*6.28,ph2=rrT()*6.28;
 const O=at(s,{});
 const nx=6,nz=7,raw=[];
 let maxX=0,maxS=0;
 for(let iz=0;iz<=nz;iz++){
  const row=[],v=iz/nz*2-1;
  for(let ix=0;ix<=nx;ix++){
   const u=ix/nx*2-1;
   const dx=u*(.93+.07*sin(v*3.1+ph1));
   const ds=v*(.93+.07*cos(u*2.7+ph2));
   maxX=max(maxX,abs(dx));maxS=max(maxS,abs(ds));
   row.push([dx,ds,u,v]);
  }
  raw.push(row);
 }
 const pts=[];
 for(let iz=0;iz<=nz;iz++){
  const row=[];
  for(let ix=0;ix<=nx;ix++){
   const[rdx,rds,u,v]=raw[iz][ix];
   const dx=rdx/maxX*hw,ds=rds/maxS*hl;
   const p=at(s+ds,Q2),xv=x+dx;
   const wx=p.x+cos(p.h)*xv-O.x;
   const wz=p.z+sin(p.h)*xv-O.z;
   const fold=.022+.036*abs(sin(u*3.3+v*2.4+ph1))+.014*h2(ix,iz);
   const wy=roadY(p,xv)+fold-O.y;
   row.push([wx,wy,wz]);
  }
  pts.push(row);
 }
 const g=new Geo();
 for(let iz=0;iz<nz;iz++){
  for(let ix=0;ix<nx;ix++){
   const k=(ix+iz)%3===0?TARP_ORG:(ix%2===0?TARP_BLUE:K.white);
   g.quad(pts[iz][ix],pts[iz][ix+1],pts[iz+1][ix+1],pts[iz+1][ix],k,mul(k,.92));
  }
 }
 const m=new T.Mesh(g.make(),M.obj);
 m.position.set(O.x,O.y,O.z);
 m.receiveShadow=true;
 return m;
}

// 修正 3：碎石路段沿路面彎曲、邊緣不規則且漸稀，石頭維持正常比例（長寬比<=2）以數量填滿
function buildGravelMesh(s,x,hw,hl,sd){
 const rrG=rng((sd|0)*9137+509);
 const ph1=rrG()*6.28,ph2=rrG()*6.28;
 const O=at(s,{});
 const g=new Geo();
 const nz=max(8,Math.ceil(hl*2/1.1)),nx=4;
 const wLs=[],wRs=[];
 let maxW=0;
 for(let iz=0;iz<=nz;iz++){
  const v=iz/nz*2-1;
  const endTaper=.76+.24*Math.pow(max(0,1-v*v),.45);
  const wl=endTaper*(.84+.16*sin(v*5.1+ph1));
  const wr=endTaper*(.84+.16*cos(v*4.6+ph2));
  wLs.push(wl);wRs.push(wr);
  maxW=max(maxW,wl,wr);
 }
 const pts=[];
 for(let iz=0;iz<=nz;iz++){
  const v=iz/nz*2-1,ds=v*hl;
  const wl=wLs[iz]/maxW*hw,wr=wRs[iz]/maxW*hw;
  const p=at(s+ds,Q2),ch=cos(p.h),sh=sin(p.h);
  const row=[];
  for(let ix=0;ix<=nx;ix++){
   const dx=lerp(-wl,wr,ix/nx),xv=x+dx;
   row.push([p.x+ch*xv-O.x,roadY(p,xv)+.016-O.y,p.z+sh*xv-O.z]);
  }
  pts.push(row);
 }
 for(let iz=0;iz<nz;iz++){
  for(let ix=0;ix<nx;ix++){
   const isEdge=ix===0||ix===nx-1||iz===0||iz===nz-1;
   const baseK=mix(SAND_COL,GRAVEL_COL,rrG());
   const k=isEdge?mix(baseK,ASPHALT_EDGE,.5):baseK;
   g.quad(pts[iz][ix],pts[iz][ix+1],pts[iz+1][ix+1],pts[iz+1][ix],k,mul(k,.94));
  }
 }
 // 以數量填滿長度，每顆石頭維持正常比例（不拉長）且靠近邊緣逐漸變稀
 const count=clamp(Math.round(hw*hl*11),50,140);
 for(let i=0;i<count;i++){
  const v=rrG()*2-1;
  const uRaw=rrG()*2-1;
  // 向內微集中，使外緣石頭逐漸變稀
  const u=Math.sign(uRaw)*Math.pow(abs(uRaw),.82);
  const ds=v*hl*.96,dx=u*hw*.94;
  const p=at(s+ds,Q2),xv=x+dx;
  const bx=p.x+cos(p.h)*xv-O.x;
  const bz=p.z+sin(p.h)*xv-O.z;
  const sz=.04+rrG()*.055;
  const ax=sz*(.88+rrG()*.32),az=sz*(.88+rrG()*.32),ay=sz*(.42+rrG()*.26);
  const by=roadY(p,xv)+.018+ay*1.2-O.y;
  g.blob((X,Y,Z)=>[bx+X,by+Y,bz+Z],0,0,0,ax,ay,az,mix(K.rock,GRAVEL_COL,rrG()),0,.18);
 }
 const m=new T.Mesh(g.make(),M.obj);
 m.position.set(O.x,O.y,O.z);
 m.receiveShadow=true;
 return m;
}

function positionHazard(h){
 if(h.roadAligned)return;
 at(h.s,Q);
 const ry=roadY(Q,h.x);
 h.m.position.set(Q.x+cos(Q.h)*h.x,ry+h.y,Q.z+sin(Q.h)*h.x);
 h.m.rotation.order='YXZ';
 h.m.rotation.y=-Q.h+h.yaw;
 h.m.rotation.x=Math.atan(Q.g)+h.rx;
 h.m.rotation.z=h.rz;
}

function addHazard(kind,s,x,opts={}){
 const t=HT[kind];
 if(!t)return null;
 let sx=1,sz=1,hw=t.hw,hl=t.hl,sev=.5,customGeo=false,roadAligned=false;
 const state=opts.state||'rest';
 let m;
 if(kind==='puddle'){
  hw=opts.sx??lerp(1.0,1.9,Math.random());
  hl=opts.sz??lerp(2.0,4.2,Math.random());
  m=buildPuddleMesh(s,x,hw,hl,s*13+x*7+Math.random()*999);
  customGeo=true;roadAligned=true;
 }else if(kind==='tarp'&&state==='rest'){
  m=buildTarpMesh(s,x,hw,hl,s*17+x*11+Math.random()*999);
  customGeo=true;roadAligned=true;
 }else if(kind==='gravel'){
  const len=opts.len??lerp(8,20,Math.random());
  hw=opts.sx??lerp(.95,1.45,Math.random());
  hl=len/2;
  m=buildGravelMesh(s,x,hw,hl,s*19+x*5+Math.random()*999);
  customGeo=true;roadAligned=true;
 }else{
  if(kind==='pothole'){
   const diam=opts.diam??lerp(.6,1.4,Math.random());
   sx=diam;sz=diam*(.85+Math.random()*.3);
   hw=.5*sx;hl=.5*sz;
   sev=clamp((diam-.6)/.8,0,1);
  }else if(kind==='bump'){
   const len=opts.len??lerp(3,6,Math.random());
   sx=opts.sx??lerp(.85,1.4,Math.random());
   sz=len/2;
   hw=sx;hl=len/2;
  }else if(kind==='plate'){
   sx=opts.sx??lerp(.95,1.25,Math.random());
   sz=opts.sz??lerp(.9,1.25,Math.random());
   hw=t.hw*sx;hl=t.hl*sz;
  }
  m=getHazardMesh(kind);
  m.scale.set(sx,1,sz);
 }
 scene.add(m);
 const h={
  kind,s,x,hw,hl,
  blocking:t.blocking,
  category:t.category||'road',
  sev,
  m,
  customGeo,
  roadAligned,
  hit:false,
  state,
  y:opts.y||0,
  vs:opts.vs||0,
  vx:opts.vx||0,
  vy:opts.vy||0,
  yaw:roadAligned?0:(opts.yaw||(kind==='plate'||kind==='bump'||kind==='tarp'||kind==='kicker'?0:(Math.random()-.5)*6.28)),
  rx:opts.rx||0,
  rz:opts.rz||0,
  rvx:0,rvy:0,rvz:0,
  flyT:0
 };
 positionHazard(h);
 hazards.push(h);
 return h;
}

function rmHazard(i){
 const h=hazards[i];
 scene.remove(h.m);
 if(h.customGeo){
  h.m.geometry.dispose();
 }else{
  h.m.scale.set(1,1,1);
  (hPool[h.kind]=hPool[h.kind]||[]).push(h.m);
 }
 hazards.splice(i,1);
}

function addWarnProp(kind,s){
 for(let i=0;i<12&&(ditchAt(s)||rampA(s)>0);i++)s-=6;
 if(ditchAt(s)||rampA(s)>0||s<G.s+60)return; // 不放在水溝或滑壁上
 const p=warnPool[kind]=warnPool[kind]||[];
 const m=p.length?p.pop():new T.Mesh(HT[kind].geo,M.obj);
 m.castShadow=m.receiveShadow=true;
 at(s,Q);
 const x=5.15;
 m.position.set(Q.x+cos(Q.h)*x,Q.y,Q.z+sin(Q.h)*x);
 m.rotation.set(0,-Q.h,0);
 scene.add(m);
 warnProps.push({kind,s,m});
}

function rmWarnProp(i){
 const w=warnProps[i];
 scene.remove(w.m);
 (warnPool[w.kind]=warnPool[w.kind]||[]).push(w.m);
 warnProps.splice(i,1);
}

function maxClearGap(intervals){
 if(!intervals.length)return LIM*2;
 const clamped=[];
 for(const[a,b]of intervals){
  const lo=clamp(a,-LIM,LIM),hi=clamp(b,-LIM,LIM);
  if(hi>lo)clamped.push([lo,hi]);
 }
 if(!clamped.length)return LIM*2;
 clamped.sort((a,b)=>a[0]-b[0]);
 let bestGap=clamped[0][0]-(-LIM);
 let curEnd=clamped[0][1];
 for(let i=1;i<clamped.length;i++){
  if(clamped[i][0]>curEnd){
   bestGap=max(bestGap,clamped[i][0]-curEnd);
   curEnd=clamped[i][1];
  }else{
   curEnd=max(curEnd,clamped[i][1]);
  }
 }
 bestGap=max(bestGap,LIM-curEnd);
 return bestGap;
}

function staticBusClear(ivBase,s,candX,candHw,isRockCand,req){
 const busHw=VT.bus.hw;
 let sameX=2.25;
 for(const o of cars){
  if(o.k==='rock'&&abs(o.s-s)<=TUNE.staggerRockDist){
   sameX=lerp(sameX,min(sameX,o.x-busHw-.75),sm(TUNE.staggerRockDist,8,abs(o.s-s)));
  }
 }
 if(isRockCand)sameX=min(sameX,candX-busHw-.75);
 if(maxClearGap([...ivBase,[sameX-busHw,sameX+busHw]])<req)return false;
 if(maxClearGap([...ivBase,[-2.2-busHw,-2.2+busHw]])<req)return false;
 return true;
}

function hasPassableLane(s,x,hw,hl,ignoreObj,candV=0,isRockCand=false){
 const req=TUNE.minCorridor+TUNE.corridorMargin;
 const pad=TUNE.staggerPadS;
 const slices=[s-hl,s,s+hl];
 for(const sc of slices){
  const iv=[[x-hw,x+hw]],staticIv=[[x-hw,x+hw]];
  for(const c of cars){
   if(c===ignoreObj)continue;
   if(abs(c.s-sc)<=c.hl+pad){
    const cx=carLateralAt(c,c.s);
    iv.push([cx-c.hw,cx+c.hw]);
    if(c.k==='rock')staticIv.push([c.x-c.hw,c.x+c.hw]);
   }
  }
  for(const h of hazards){
   if(h===ignoreObj||!h.blocking||h.state==='flying')continue;
   if(abs(h.s-sc)<=h.hl+pad){
    iv.push([h.x-h.hw,h.x+h.hw]);
    staticIv.push([h.x-h.hw,h.x+h.hw]);
   }
  }
  if(maxClearGap(iv)<req)return false;
  if(candV===0&&!staticBusClear(staticIv,sc,x,hw,isRockCand,req))return false;
 }
 const winIv=[[x-hw,x+hw]],winStatic=[[x-hw,x+hw]];
 for(const c of cars){
  if(c===ignoreObj)continue;
  if(abs(c.s-s)<=c.hl+hl+3.5){
   const cx=carLateralAt(c,c.s);
   winIv.push([cx-c.hw,cx+c.hw]);
   if(c.k==='rock')winStatic.push([c.x-c.hw,c.x+c.hw]);
  }
 }
 for(const h of hazards){
  if(h===ignoreObj||!h.blocking||h.state==='flying')continue;
  if(abs(h.s-s)<=h.hl+hl+3.5){
   winIv.push([h.x-h.hw,h.x+h.hw]);
   winStatic.push([h.x-h.hw,h.x+h.hw]);
  }
 }
 if(maxClearGap(winIv)<TUNE.minCorridor)return false;
 if(candV===0&&!staticBusClear(winStatic,s,x,hw,isRockCand,TUNE.minCorridor))return false;

 // 推算未來 28 秒移動車輛的交會位置，避免生成需要急煞的窄口組合
 if(candV===0){
  for(let i=0;i<cars.length;i++){
   const c=cars[i];
   if(c===ignoreObj||c.v===0)continue;
   const tHit=(s-c.s)/c.v;
   if(tHit<0||tHit>28)continue;
   for(let j=i+1;j<cars.length;j++){
    const o=cars[j];
    if(o===ignoreObj||o.v===0||Math.sign(o.v)===Math.sign(c.v))continue;
    const os=o.s+o.v*tHit;
    if(abs(os-s)<=o.hl+hl+pad){
     const cx=carLateralAt(c,s);
     const ox=carLateralAt(o,os);
     if(maxClearGap([...winStatic,[cx-c.hw,cx+c.hw],[ox-o.hw,ox+o.hw]])<TUNE.staggerGap)return false;
    }
   }
  }
 }else{
  for(const o of cars){
   if(o===ignoreObj||o.v===0||Math.sign(o.v)===Math.sign(candV))continue;
   const tMeet=(o.s-s)/(candV-o.v);
   if(tMeet<0||tMeet>28)continue;
   const sMeet=s+candV*tMeet;
   const cx=candV<0?oppLateralAt({x,hw},sMeet):x;
   const ox=carLateralAt(o,sMeet);
   const iv=[[cx-hw,cx+hw],[ox-o.hw,ox+o.hw]];
   let hasBlocker=false;
   for(const h of hazards){
    if(h===ignoreObj||!h.blocking||h.state==='flying')continue;
    if(abs(h.s-sMeet)<=h.hl+hl+pad){iv.push([h.x-h.hw,h.x+h.hw]);hasBlocker=true}
   }
   for(const r of cars){
    if(r===ignoreObj||r.k!=='rock')continue;
    if(abs(r.s-sMeet)<=r.hl+hl+pad){iv.push([r.x-r.hw,r.x+r.hw]);hasBlocker=true}
   }
   if(hasBlocker&&maxClearGap(iv)<req)return false;
  }
 }
 return true;
}

function isSharpCurve(s){
 const maxK=1/TUNE.sharpCurveRadius;
 for(let ds=-6;ds<=6;ds+=3){
  if(abs(at(s+ds,Q).k)>maxK)return true;
 }
 return false;
}

function simDropRange(s0,x0,y0,vs0,vx0,vy0,hw){
 let s=s0,x=x0,y=y0,vs=vs0,vx=vx0,vy=vy0,minS=s0,maxS=s0;
 const dt=.05;
 for(let i=0;i<140;i++){
  s+=vs*dt;x=clamp(x+vx*dt,-LIM+hw,LIM-hw);
  vy-=11*dt;y+=vy*dt;
  if(y<=0){
   y=0;
   if(abs(vy)>1.1){vy=-vy*.42;vs*=.65;vx*=.68}
   else{vy=0;vs*=exp(-dt*3.5);vx*=exp(-dt*3.5);if(abs(vs)<.3&&abs(vx)<.2)break}
  }
  if(s<minS)minS=s;if(s>maxS)maxS=s;
 }
 return{minS,maxS,s,x};
}

function tryTruckDrop(c){
 if(!canSpawnThreat('debris'))return;
 if(c.s<=(G.restUntilS||0)+12||inAnyPackZone(c.s,TUNE.bikeZoneMargin))return;
 if(bikePacks.some(pk=>c.s>=pk.sTail-TUNE.bikeZoneMargin-6&&c.s<=pk.sHead+TUNE.bikeRestDist+18))return;
 const poolKinds=['pineapple','pineapple','box','coconut','bottle','tarp','tire','pallet','drum','gas'];
 const kind=poolKinds[floor(Math.random()*poolKinds.length)];
 const t=HT[kind];
 const cx=c.cx??c.x;
 const dropS=c.s-c.hl-.4;
 const vx=(Math.random()-.5)*2.2;
 const vy=1.1+Math.random()*.7;
 const sim=simDropRange(dropS,cx,1.05,c.v*.62,vx,vy,t.hw);
 if(inKickZone(sim.s)||inKickZone(sim.maxS)||inShed(c.s)||shed(sim.s)||shed(sim.minS)||shed(sim.maxS)||sim.minS<=(G.restUntilS||0)+10||inAnyPackZone(sim.s,TUNE.bikeZoneMargin)||inAnyPackZone(sim.minS,TUNE.bikeZoneMargin)||inAnyPackZone(sim.maxS,TUNE.bikeZoneMargin))return;
 if(bikePacks.some(pk=>sim.maxS>=pk.sTail-TUNE.bikeZoneMargin-6&&sim.minS<=pk.sHead+TUNE.bikeRestDist+18))return;
 if(t.blocking){
  if(!hasPassableLane(sim.s,sim.x,t.hw,t.hl+1.5,c,0))return;
  if(!hasPassableLane((sim.minS+sim.maxS)/2,sim.x,t.hw,(sim.maxS-sim.minS)/2+t.hl,c,0))return;
  // 確保掉落處附近不會讓已進入煞車距離的車輛無法平順錯開
  const zLo=sim.minS-t.hl-TUNE.staggerPadS,zHi=sim.maxS+t.hl+TUNE.staggerPadS;
  for(const o of cars){
   if(o.v>=0)continue;
   const sp=abs(o.spd??o.v);
   const stopD=(sp*sp)/(2*TUNE.staggerPlanDecel)+12;
   if(o.s+o.hl>=zLo&&o.s-o.hl<=zHi+stopD)return;
  }
 }
 addHazard(kind,dropS,cx,{
  state:'drop',
  y:1.05,
  vs:c.v*.62,
  vx,
  vy
 });
}

function rollHazardOpts(kind){
 const t=HT[kind];
 if(kind==='pothole'){
  const diam=lerp(.6,1.4,Math.random());
  return{diam,hw:.5*diam,hl:.5*diam*1.15};
 }
 if(kind==='bump'){
  const len=lerp(3,6,Math.random()),sx=lerp(.85,1.4,Math.random());
  return{len,sx,hw:sx,hl:len/2};
 }
 if(kind==='gravel'){
  const len=lerp(8,20,Math.random()),sx=lerp(.85,1.4,Math.random());
  return{len,sx,hw:sx,hl:len/2};
 }
 if(kind==='puddle'){
  const sx=lerp(1.0,1.9,Math.random()),sz=lerp(2.0,4.2,Math.random());
  return{sx,sz,hw:sx*.92,hl:sz*.92};
 }
 if(kind==='plate'){
  const sx=lerp(.95,1.25,Math.random()),sz=lerp(.9,1.25,Math.random());
  return{sx,sz,hw:t.hw*sx,hl:t.hl*sz};
 }
 return{hw:t.hw,hl:t.hl};
}

function projectedRestEnd(pk){
 if(pk.sHead<=G.s)return pk.sHead+TUNE.bikeRestDist;
 const pv=max(18,(G.v||24)-2.5);
 const tPass=(pk.sHead-G.s)/max(5,pv-pk.spd);
 return pk.sHead+pk.spd*tPass+TUNE.bikeRestDist+18;
}
function hazardBlockedByPack(s){
 if(s<=(G.restUntilS||0)+4)return true;
 if(wantBikePackSoon()&&s>=G.s+90)return true;
 for(const pk of bikePacks){
  // 涵蓋車隊後方 80m 至玩家預計穿過車隊後再 +96m 的喘息段
  if(s>=pk.sTail-TUNE.bikeZoneMargin-6&&s<=projectedRestEnd(pk))return true;
 }
 return false;
}

/* ---------- 棧板跳台：速度決定高度、距離與翻滾圈數 ---------- */
let nextKickS=1e9;
const inKickZone=s=>hazards.some(h=>h.kind==='kicker'&&s>h.s-14&&s<h.s+TUNE.kickClear);
function spawnKicker(){
 while(G.s+275>nextKickS){
  const s=max(nextKickS,G.s+230);nextKickS=s+9; // 條件不合就往前挪 9 公尺再試
  let ok=s>(G.restUntilS||0)+20&&!overlapsDiv(s-24,s+TUNE.kickClear)&&!wantBikePackSoon()&&!hazardBlockedByPack(s)&&!hazardBlockedByPack(s+TUNE.kickClear)&&!reservedForUpcomingPack(s,false)&&!reservedForUpcomingPack(s+TUNE.kickClear,false)&&!(passPair&&s+TUNE.kickClear>passPair.lo&&s<passPair.hi);
  for(let o=-24;o<=TUNE.kickClear&&ok;o+=6)if(abs(at(s+o,Q).k)>(o<-6||o>36?1/42:1/60)||shed(s+o)||(o<42&&(rampA(s+o)>0||ditchAt(s+o))))ok=false;
  if(!ok||cars.some(c=>c.k==='rock'&&c.s>s-16&&c.s<s+TUNE.kickClear))continue;
  const x=2.95+Math.random()*.3,t=HT.kicker;
  for(let i=hazards.length-1;i>=0;i--){const h=hazards[i];if(h.kind!=='kicker'&&h.s>s-16&&h.s<s+TUNE.kickClear)rmHazard(i)} // 都在 200 公尺外，看不到消失
  if(!hasPassableLane(s,x,t.hw,t.hl,null,0))continue;
  addHazard('kicker',s,x);nextHazardS=max(nextHazardS,s+TUNE.kickClear+4);
  nextKickS=s+lerp(TUNE.kickGapMin*.7,TUNE.kickGapMax*1.5,Math.random()**1.3);
 }
}
// 玩家壓上跳台：沿斜面上升，離開出口就起飛
function rideKicker(h){
 const t=clamp((G.s-h.s+h.hl)/(2*h.hl),0,1),y=t*TUNE.kickH;
 if(G.kick!==h){
  if(G.air&&G.hopY>y+.05)return; // 從上方飛過
  if(t>.45&&G.hopY<y-.2){ // 從側面擦到
   G.x=h.x+(G.x<h.x?-1:1)*(h.hw+.16);G.phi=0;
   if(!h.hit){h.hit=true;addWobble(.3,false);G.shake=max(G.shake,.4);sfx.thud(.8)}
   return;
  }
  G.kick=h;G.air=false;G.jc=G.jp=0;G.jn='';sfx.hit(420,130,.22,.6);
 }
 G.hopY=y;G.hopV=G.v*TUNE.kickSlope*max(t,.35);
}
function launch(){
 const h=G.kick,v=G.v,g=TUNE.hopGravity;G.kick=null;if(G.hopY<.25)return;
 G.hopV=max(G.hopV,v*TUNE.kickSlope*clamp(G.hopY/TUNE.kickH,.4,1));
 const T_=(G.hopV+sqrt(G.hopV*G.hopV+2*g*G.hopY))/g,f=v>=TUNE.kickFlip2V*EZ.v?2:v>=TUNE.kickFlipV*EZ.v?1:0;
 G.air=true;G.fl={s0:G.s,t:0,T:T_,n:f,top:0,h};sfx.whoosh();
}
function landKick(){
 const f=G.fl,d=G.s-f.s0;G.fl=null;
 const pts=round10(80+d*12+f.n*450+G.jp);
 gain(pts,(f.n>1?'連續空翻 ×'+f.n:f.n?'空中翻滾':'飛躍')+' '+Math.round(d)+' 公尺'+(G.jc?'　飛越 '+G.jc:''));sfx.score();
 G.shake=max(G.shake,clamp(f.top*.22,.3,.8));sfx.thud(clamp(.5+f.top*.15,.6,1.1));
 addWobble((TUNE.kickLandWob+f.n*TUNE.kickFlipWob)*(1+WX.rain*.25)+TUNE.jumpLandSteerWob*max(0,abs(G.st)-TUNE.wobSteerThresh),false);
}
const round10=v=>Math.round(v/10)*10;
function spawnHazards(){
 if(G.auto)return;
 spawnKicker();
 while(G.s+280>nextHazardS){
  const s=nextHazardS;
  if(passPair&&s>passPair.lo&&s<passPair.hi){nextHazardS=passPair.hi+4;continue}
  const rs=run(s),isIntro=rs<TUNE.introSafeS;
  // 等待車隊視線／對向車淨空時，仍允許非阻擋型爛路或小型掉落物維持節奏（避免 200m 空窗）
  const pkWaitNonBlock=wantBikePackSoon()&&s>=G.s+90&&!bikePacks.some(pk=>s>=pk.sTail-TUNE.bikeZoneMargin-6&&s<=projectedRestEnd(pk))&&s>(G.restUntilS||0)+4;
  if(rs>=TUNE.hazardStartS&&(!hazardBlockedByPack(s)||pkWaitNonBlock)){
   const d=clamp((rs-TUNE.hazardStartS)/(TUNE.hazardDenseS-TUNE.hazardStartS),0,1);
   const r=Math.random();
   let wantRoad=r<.6,isFallback=false;
   if(wantRoad&&!canSpawnThreat('road')){
    if(canSpawnThreat('debris')){wantRoad=false;isFallback=true}
    else wantRoad=null;
   }else if(!wantRoad&&!canSpawnThreat('debris')){
    if(canSpawnThreat('road')){wantRoad=true;isFallback=true}
    else wantRoad=null;
   }
   if(wantRoad===true){
    // 爛路（前 1000m 單一、1000~1500m 最多 2 連，1500m 後逐漸出現連續爛路群組）
    const maxCl=rs<1000?1:(rs<TUNE.hazardDenseS?2:3);
    const cluster=(!isIntro&&!isFallback&&!pkWaitNonBlock&&maxCl>1&&r<.22+d*.14)?min(maxCl,2+(Math.random()<.4?1:0)):1;
    let placed=0;
    for(let ci=0;ci<cluster;ci++){
     const hs=s+ci*lerp(11,18,Math.random());
     if(hazardBlockedByPack(hs)&&!pkWaitNonBlock)continue;
     if(shed(hs)||shed(hs-4)||shed(hs+4))continue;
     const sharp=isSharpCurve(hs);
     let candidates=sharp?['gravel','bump','plate']:ROAD_HAZARD_KINDS;
     if(pkWaitNonBlock)candidates=candidates.filter(k=>!HT[k].blocking);
     if(!candidates.length)continue;
     const kind=candidates[floor(Math.random()*candidates.length)];
     const t=HT[kind];
     const opts=rollHazardOpts(kind);
     if(shed(hs-opts.hl)||shed(hs+opts.hl))continue;
     let ok=false,hx=0;
     for(let tries=0;tries<(t.blocking?4:1);tries++){
      hx=clamp((Math.random()*2-1)*(LIM-opts.hw-.4),-LIM+opts.hw+.2,LIM-opts.hw-.2);
      if(!t.blocking||hasPassableLane(hs,hx,opts.hw,opts.hl,null,0)){ok=true;break}
     }
     if(ok){
      addHazard(kind,hs,hx,opts);
      placed++;
     }
    }
    // 連續爛路前 60~90m 在右側立三角警告標誌或施工交通錐
    if(placed>=2){
     const ws=s-lerp(TUNE.warnLeadMin,TUNE.warnLeadMax,Math.random());
     if(run(ws)>TUNE.hazardStartS*.5&&!shed(ws))addWarnProp(Math.random()<.55?'warnSign':'warnCone',ws);
    }
   }else if(wantRoad===false){
    // 事先散在路上的掉落物（已於外側避開車隊與喘息段、隧道）
    const poolK=(isIntro||pkWaitNonBlock)?DEBRIS_KINDS.filter(k=>!HT[k].blocking):DEBRIS_KINDS;
    if(Math.random()<TUNE.debrisKeep&&poolK.length&&!inShed(s)){
     const kind=poolK[floor(Math.random()*poolK.length)];
     const t=HT[kind];
     let ok=false,hx=0;
     for(let tries=0;tries<(t.blocking?4:1);tries++){
      hx=clamp((Math.random()*2-1)*(LIM-t.hw-.35),-LIM+t.hw+.2,LIM-t.hw+.2);
      if(!t.blocking||hasPassableLane(s,hx,t.hw,t.hl,null,0)){ok=true;break}
     }
     if(ok&&!shed(s-t.hl)&&!shed(s+t.hl))addHazard(kind,s,hx);
    }
   }
  }
  const gap=isIntro?lerp(TUNE.introHazardGapMin,TUNE.introHazardGapMax,Math.random()):(rs<TUNE.hazardDenseS?lerp(134,94,sm(TUNE.introSafeS,TUNE.hazardDenseS,rs)):lerp(42,29,clamp((rs-TUNE.hazardDenseS)/3500,0,1)))*(.68+Math.random()*.64);
  nextHazardS+=gap*EZ.gap;
 }
}

function addWobble(baseAmt,isSingleRoad){
 const speedMult=clamp(G.v/TUNE.wobSpeedRef,.55,1.35)*EZ.wob;
 const wasCalm=G.wob<.1;
 let next=G.wob+baseAmt*speedMult;
 if(isSingleRoad&&wasCalm)next=min(next,TUNE.wobSingleCap);
 G.wob=clamp(next,0,1);
 if(G.wob>=TUNE.wobSavePeak)G.wobHigh=true;
 if(G.wob>=1&&!G.dead&&!G.auto){
  if(!safe())crash('失控摔車',(Math.random()-.5)*4||2);
  else G.wob=.99;
 }
}

// 障礙物頂端高度（m）；小型掉落物只要離地就踢不到
const HTOP={pothole:.06,gravel:.11,bump:.15,puddle:.03,plate:.07,tarp:.08,pineapple:.4,box:.4,bottle:.35,coconut:.34,tire:.24,pallet:.15,drum:.89,gas:.82},ROCKTOP=.67;
const vehTops={};
function vehTop(k){if(vehTops[k])return vehTops[k];const g=k!=='bike'&&VT[k]&&(VT[k].bodyGeo||VT[k].geo);if(!g)return vehTops[k]=1.75;g.computeBoundingBox();return vehTops[k]=g.boundingBox.max.y}
const overJump=top=>G.air&&G.hopY>max(.04,top-TUNE.jumpClear-EZ.clear);
function jumped(o,name,pts){if(o.jumped)return;o.jumped=1;if(!pts)return;G.jc++;G.jp+=pts;if(pts>=200||!G.jn)G.jn=name}
function jump(){if(mode==='play'&&!G.dead&&!G.auto)G.jq=.16}
function updateJump(dt){
 G.jq=max(0,G.jq-dt);G.land=max(0,G.land-dt);
 if(G.kick&&abs(G.s-G.kick.s)>G.kick.hl+.32)launch();
 if(G.kick&&abs(G.x-G.kick.x)>G.kick.hw+.14)launch();
 if(G.fl){G.fl.t+=dt;G.fl.top=max(G.fl.top,G.hopY)}
 if(G.jq>0&&!G.kick&&!G.air&&G.land<=0&&G.hopY<.05&&rampH(G.s,G.x)<.15){
  G.jq=0;G.air=true;G.hopV=TUNE.jumpV+EZ.jumpV;G.jc=G.jp=0;G.jn='';sfx.hit(1500,240,.1,.5,'bandpass');
 }
 if(G.air&&G.hopY<=0&&G.hopV<=0){ // 落地：板子會晃，轉向越大越不穩
  G.air=false;G.land=TUNE.jumpCool;G.sq=1;G.shake=max(G.shake,.3);sfx.thud(.6);
  const p=at(G.s,P1);for(let i=0;i<6;i++)puff({x:p.x+cos(p.h)*G.x,y:p.y+.08,z:p.z+sin(p.h)*G.x},[(Math.random()-.5)*3+sin(p.h)*G.v*.4,.5+Math.random(),(Math.random()-.5)*3-cos(p.h)*G.v*.4],[.8,.76,.7,.35],.25,.45);
  if(!G.auto&&!EZ.on&&((G.x<-TUNE.ditchEdge&&fieldOutL(G.s))||(G.x>TUNE.ditchEdge&&fieldOutR(G.s)))){
   if(safe())G.x=Math.sign(G.x)*TUNE.ditchEdge;
   else{crashField(Math.sign(G.x));return}
  }
  if(G.fl){landKick();return}
  if(G.jc>0){gain(G.jp,G.jc>1?'連續飛越 ×'+G.jc:G.jn);sfx.score()}
  addWobble(TUNE.jumpLandWob*(1+WX.rain*.25)+TUNE.jumpLandSteerWob*max(0,abs(G.st)-TUNE.wobSteerThresh),false);
 }
}
function updateHazards(dt){
 spawnHazards();
 for(let i=warnProps.length-1;i>=0;i--){
  if(warnProps[i].s-G.s<-30)rmWarnProp(i);
 }
 updateWeather(dt);
 G.grip=lerp(1,TUNE.rainGrip,WX.rain); // 雨天濕滑
 G.slBrake=lerp(1,TUNE.rainSlideBrake,WX.rain);
 G.onGravel=false;
 if(G.tarpT>0){
  G.tarpT=max(0,G.tarpT-dt);
  G.grip=min(G.grip,TUNE.tarpGrip);
 }
 for(let i=hazards.length-1;i>=0;i--){
  const h=hazards[i];
  const ds=h.s-G.s;
  if(ds<-30||ds>450||abs(h.x)>20||(h.state==='flying'&&h.flyT>4)){
   rmHazard(i);continue;
  }
  // 動態物理：掉落彈跳或撞飛滾動
  if(h.state==='drop'){
   h.s+=h.vs*dt;
   h.x=clamp(h.x+h.vx*dt,-LIM+h.hw,LIM-h.hw);
   h.vy-=11*dt;
   h.y+=h.vy*dt;
   h.rx+=h.vs*dt*1.8;
   h.rz-=h.vx*dt*1.8;
   if(h.y<=0){
    h.y=0;
    if(abs(h.vy)>1.1){
     h.vy=-h.vy*.42;
     h.vs*=.65;
     h.vx*=.68;
    }else{
     h.vy=0;
     h.vs*=exp(-dt*3.5);
     h.vx*=exp(-dt*3.5);
     if(abs(h.vs)<.3&&abs(h.vx)<.2){
      h.vs=h.vx=0;h.state='rest';
      if(h.kind==='tarp'&&!h.roadAligned){
       scene.remove(h.m);
       h.m.scale.set(1,1,1);
       (hPool.tarp=hPool.tarp||[]).push(h.m);
       h.m=buildTarpMesh(h.s,h.x,h.hw,h.hl,h.s*17+h.x*11);
       h.customGeo=true;h.roadAligned=true;h.yaw=0;h.rx=0;h.rz=0;
       scene.add(h.m);
      }
     }
    }
   }
   positionHazard(h);
  }else if(h.state==='flying'){
   h.flyT+=dt;
   h.s+=h.vs*dt;
   h.x+=h.vx*dt;
   h.vy-=12*dt;
   h.y+=h.vy*dt;
   h.rx+=h.rvx*dt;
   h.yaw+=h.rvy*dt;
   h.rz+=h.rvz*dt;
   if(h.y<=0){
    h.y=0;
    if(abs(h.vy)>1.2){h.vy=-h.vy*.45;h.vs*=.75;h.vx*=.8}
    else{h.vy=0;h.vs*=exp(-dt*2.2);h.vx*=exp(-dt*2.2)}
   }
   positionHazard(h);
   continue;
  }

  // 玩家判定（只在板子實際壓到時觸發）
  if(G.dead||G.auto)continue;
  if(abs(h.s-G.s)<=h.hl+.32&&abs(h.x-G.x)<=h.hw+.14){
   if(h.kind==='kicker'){rideKicker(h);continue}
   if(overJump(HTOP[h.kind]??.3)){jumped(h,h.category==='large'?'飛越障礙':'跳過路面障礙',h.category==='large'?200:h.kind==='gravel'||h.kind==='puddle'?0:60);continue}
   if(h.kind==='pothole'){
    if(!h.hit){
     h.hit=true;
     addWobble(lerp(TUNE.potholeWobMin,TUNE.potholeWobMax,h.sev),true);
     G.shake=max(G.shake,.38);
     sfx.thud(.75);
     at(G.s,Q);
     const wx=Q.x+cos(Q.h)*G.x,wy=roadY(Q,G.x)+.08,wz=Q.z+sin(Q.h)*G.x;
     for(let k=0;k<6;k++)puff({x:wx,y:wy,z:wz},[(Math.random()-.5)*3,1.5+Math.random()*2,(Math.random()-.5)*3],[.7,.82,.9,.55],.16,.45,8);
    }
   }else if(h.kind==='gravel'){
    G.onGravel=true;
    G.grip=min(G.grip,TUNE.gravelGrip);
    const speedMult=clamp(G.v/TUNE.wobSpeedRef,.55,1.35)*EZ.wob;
    G.wob=min(TUNE.wobSingleCap,G.wob+TUNE.gravelWobRate*speedMult*dt);
    if(G.wob>=TUNE.wobSavePeak)G.wobHigh=true;
    if(Math.random()<dt*26){
     at(G.s,Q);
     puff({x:Q.x+cos(Q.h)*G.x,y:roadY(Q,G.x)+.06,z:Q.z+sin(Q.h)*G.x},[(Math.random()-.5)*2,.6+Math.random(),(Math.random()-.5)*2],[.76,.7,.58,.45],.32,.55);
    }
   }else if(h.kind==='bump'){
    if(!h.hit){
     h.hit=true;
     addWobble(TUNE.bumpWob,true);
     G.hopV=max(G.hopV,TUNE.bumpHopV);
     G.shake=max(G.shake,.25);
     sfx.thud(.55);
    }
   }else if(h.kind==='puddle'){
    G.grip=min(G.grip,TUNE.puddleGrip);
    G.slBrake=min(G.slBrake,TUNE.puddleSlideBrake);
    if(Math.random()<dt*32){
     at(G.s,Q);
     puff({x:Q.x+cos(Q.h)*G.x,y:roadY(Q,G.x)+.06,z:Q.z+sin(Q.h)*G.x},[(Math.random()-.5)*3,1.2+Math.random()*1.8,(Math.random()-.5)*3],[.82,.92,1,.6],.14,.42,9);
    }
   }else if(h.kind==='plate'){
    G.grip=min(G.grip,TUNE.plateGrip);
    if(!h.hit){
     h.hit=true;
     addWobble(TUNE.plateWob,true);
     sfx.clang();
    }
   }else if(h.category==='small'){
    if(!h.hit){
     h.hit=true;
     h.state='flying';
     h.vs=G.v*1.15+6+Math.random()*4;
     h.vx=(h.x>=G.x?1:-1)*(2.5+Math.random()*3.5);
     h.vy=3.8+Math.random()*2.8;
     h.rvx=(Math.random()-.5)*14;
     h.rvy=(Math.random()-.5)*12;
     h.rvz=(Math.random()-.5)*14;
     addWobble(lerp(TUNE.smallDebrisWobMin,TUNE.smallDebrisWobMax,Math.random()),false);
     sfx.thud(.5);
    }
   }else if(h.category==='tarp'){
    if(!h.hit){
     h.hit=true;
     addWobble(TUNE.tarpWob,false);
     G.tarpT=max(G.tarpT,TUNE.tarpGripDur);
     sfx.thud(.4);
    }
   }else if(h.category==='large'){
    if(!safe()){
     crash(DEBRIS_CRASH[h.kind]||'撞上障礙物',(G.x-h.x)*3||2);
    }else if(!h.hit){
     h.hit=true;G.hits=(G.hits||0)+1;
    }
   }
  }
 }
}

function spawnTestObj(kind,opts={}){
 if(kind==='bikes'){
  return spawnBikePackTest(opts);
 }
 const ds=opts.ds??30;
 const s=max(2,G.s+ds);
 const x=opts.x??0;
 if(kind==='bike'){
  const v=opts.v!==undefined?opts.v:11;
  const c=addCar('bike',s,x,v,{variant:opts.variant,group:opts.group??nextGroupId++,formation:'solo',baseX:x});
  applyBikeVisual(c,0);
  return c;
 }
 if(VT[kind]){
  const v=opts.v!==undefined?opts.v:(kind==='rock'?0:(x<0?-12:11));
  addCar(kind,s,x,v,opts);
  const c=cars[cars.length-1];
  const sx=carLateralAt(c,c.s);
  c.cx=sx;
  at(c.s,Q);
  c.m.position.set(Q.x+cos(Q.h)*sx,Q.y+.02,Q.z+sin(Q.h)*sx);
  c.m.rotation.set(0,0,0);c.m.rotation.order='YXZ';
  let yawOpp=0;
  if(c.v<0&&divA(c.s)>0&&divA(c.s)<1)yawOpp=clamp(Math.atan(carLateralAt(c,max(0,c.s-.5))-carLateralAt(c,c.s+.5)),-.42,.42);
  c.m.rotation.y=-Q.h+(c.v<0?PI+yawOpp:0);
  c.m.rotation.x=Math.atan(Q.g)*(c.v<0?-1:1);
  return c;
 }
 if(HT[kind]&&kind!=='warnSign'&&kind!=='warnCone'){
  return addHazard(kind,s,x,opts);
 }
 return null;
}

/* ---------- 滑手：平滑連續曲面、衣物皺褶與風吹、細節裝備與滑板 ---------- */
const JN=['fF','fB','kF','kB','hip','ch','hd','sF','sB','eF','eB','hF','hB'];
// 肘（eF、eB）只是占位，實際位置由 riderLife 依人體手肘的彎曲方向推算
const POSE={
 carve:[0,.17,-.27,0,.17,.27,.2,.5,-.27,.19,.47,.22,-.16,.62,.03,.02,1.0,-.07,.1,1.29,-.18,.04,1.08,-.27,.02,1.07,.12,.2,.96,-.52,.02,.88,.38,.42,.83,-.63,.22,.75,.52],
 tuck:[0,.17,-.3,0,.17,.24,.24,.47,-.32,.22,.38,.14,-.2,.52,.13,.08,.76,-.2,.14,.88,-.52,.08,.84,-.36,.05,.83,-.02,.24,.66,-.575,.03,.64,.24,.46,.57,-.7,.27,.53,.37],
 // 競速：背放平、臉朝前、膝蓋收到胸口、雙手背在腰後
 race:[0,.17,-.3,.03,.2,.22,.02,.54,-.38,.15,.35,-.08,-.02,.66,.1,0,.78,-.2,.01,1.04,-.55,-.18,.86,-.34,.2,.86,-.35,0,0,0,0,0,0,-.08,.83,.2,.09,.83,.2],
 // 腳尖側煞車：前手抓板、後手撐地、後膝收在前小腿後面、後腳跟抬起
 toe:[0,.17,-.3,.03,.2,.22,.16,.5,-.36,.22,.3,-.06,.12,.55,.12,.22,.62,-.16,.31,.91,-.44,.13,.745,-.343,.47,.575,-.257,0,0,0,0,0,0,-.12,.2,-.42,.62,.08,-.36],
 // 長彎深壓：向右（胸口側）內側手貼近地面；向左（背側）坐低、前手往彎內伸
 deepR:[0,.17,-.3,.03,.2,.22,.12,.52,-.36,.2,.33,-.06,.06,.58,.12,.16,.68,-.16,.22,.98,-.45,.05,.8,-.33,.4,.66,-.27,0,0,0,0,0,0,-.2,.42,-.56,.6,.2,-.36],
 deepL:[0,.17,-.29,0,.17,.28,.13,.5,-.27,.12,.48,.24,-.24,.5,.06,-.16,.7,-.03,-.03,1.1,-.22,-.06,.88,-.31,-.1,.88,.07,0,0,0,0,0,0,-.32,.44,-.62,.0,.7,.6],
 heel:[0,.17,-.3,0,.17,.3,.08,.5,-.27,.06,.48,.26,-.38,.36,.05,-.6,.64,0,-.66,1.0,-.04,-.58,.84,-.15,-.74,.62,.17,-.24,.94,-.5,-.86,.48,.26,-.12,1.0,-.42,-1.0,.08,.26]};
let sk;

function makeClothTextures(){
 // 1. 紅上衣織紋與自然皺褶貼圖（柔和布料明暗）
 const cS=document.createElement('canvas');cS.width=cS.height=256;
 const gs=cS.getContext('2d'),rs=rng(4101);
 gs.fillStyle='#f0563a';gs.fillRect(0,0,256,256);
 for(let y=0;y<256;y+=2){
  for(let x=0;x<256;x+=4){
   const n=noise(x/34,y/26),f=sin(y*.12+n*3.8)*.5+.5;
   const a=lerp(.015,.065,f);
   gs.fillStyle=f>.5?`rgba(255,225,205,${a*.55})`:`rgba(125,24,14,${a})`;
   gs.fillRect(x,y,4,2);
  }
 }
 // 領口深紅滾邊與下襬車縫線
 gs.fillStyle='rgba(125,24,15,.38)';gs.fillRect(0,0,256,12);
 gs.fillStyle='rgba(95,18,12,.25)';gs.fillRect(0,242,256,4);
 for(let i=0;i<1800;i++){gs.fillStyle=`rgba(255,255,255,${rs()*.035})`;gs.fillRect(rs()*256,rs()*256,1,2)}
 // 2. 藍褲丹寧斜紋與膝部皺褶貼圖
 const cP=document.createElement('canvas');cP.width=cP.height=256;
 const gp=cP.getContext('2d'),rp=rng(4102);
 gp.fillStyle='#3d5688';gp.fillRect(0,0,256,256);
 for(let i=0;i<256;i+=3){
  gp.strokeStyle='rgba(255,255,255,.04)';gp.lineWidth=1;
  gp.beginPath();gp.moveTo(i,0);gp.lineTo(i-128,256);gp.stroke();
 }
 for(let y=0;y<256;y+=2){
  const crease=exp(-Math.pow((y-128)/38,2));
  const w=sin(y*.16+noise(y*.08,3)*3)*.5+.5;
  gp.fillStyle=w>.5?`rgba(170,195,235,${.02+crease*.045})`:`rgba(20,30,55,${.025+crease*.055})`;
  gp.fillRect(0,y,256,2);
 }
 gp.fillStyle='rgba(18,28,50,.28)';gp.fillRect(124,0,5,256);
 for(let i=0;i<1400;i++){gp.fillStyle=`rgba(220,232,255,${rp()*.04})`;gp.fillRect(rp()*256,rp()*256,1,2)}
 // 3. 滑板砂紙面貼圖（細微黑砂粒＋中央暖木色條紋鏤空）
 const cG=document.createElement('canvas');cG.width=256;cG.height=512;
 const gg=cG.getContext('2d'),rg=rng(4103);
 gg.fillStyle='#1d1f23';gg.fillRect(0,0,256,512);
 for(let i=0;i<14000;i++){
  const v=rg();
  gg.fillStyle=v<.6?`rgba(10,11,13,${.25+rg()*.3})`:`rgba(175,182,190,${.08+rg()*.18})`;
  gg.fillRect(rg()*256,rg()*512,1.5,1.5);
 }
 // 中央鏤空木紋賽道線與踩踏痕
 gg.fillStyle='#c48947';gg.fillRect(118,26,20,460);
 gg.fillStyle='#f0563a';gg.fillRect(125,26,6,460);
 gg.fillStyle='rgba(205,198,185,.12)';
 gg.beginPath();gg.ellipse(128,145,56,42,0,0,PI*2);gg.fill();
 gg.beginPath();gg.ellipse(128,370,56,42,0,0,PI*2);gg.fill();
 // 4. 滑板側邊層壓楓木紋貼圖
 const cW=document.createElement('canvas');cW.width=cW.height=256;
 const gw=cW.getContext('2d');
 gw.fillStyle='#c88a45';gw.fillRect(0,0,256,256);
 const plies=['#d9a566','#8e5729','#d39a58','#6f3f1d','#d9a566','#9a5f2e','#c88a45'];
 for(let i=0;i<plies.length;i++){
  gw.fillStyle=plies[i];gw.fillRect(0,i*36,256,36);
 }
 for(let y=0;y<256;y+=2){
  gw.fillStyle=`rgba(65,34,12,${.05+.08*noise(y*.15,7)})`;
  gw.fillRect(0,y,256,2);
 }
 const tS=makeCanvasTex(cS,true),tP=makeCanvasTex(cP,true),tG=makeCanvasTex(cG,true),tW=makeCanvasTex(cW,true);
 tS.wrapS=tS.wrapT=tP.wrapS=tP.wrapT=tW.wrapS=tW.wrapT=T.RepeatWrapping;
 return{shirt:tS,pant:tP,grip:tG,wood:tW};
}

function makeSkateWheelGeo(){
 const g=new Geo(),N=12,r=.045,hw=.028,rHub=.021,bv=.007;
 const cy=col('#29c2b5'),cyD=col('#1b9187'),core=col('#262a32'),sp=col('#dbe2e8');
 const pt=(a,X,rad)=>[X,sin(a)*rad,cos(a)*rad];
 for(let i=0;i<N;i++){
  const a=i/N*2*PI,b=(i+1)/N*2*PI;
  g.quad(pt(a,-hw+bv,r),pt(b,-hw+bv,r),pt(b,hw-bv,r),pt(a,hw-bv,r),cy);
  g.quad(pt(a,-hw,r-bv),pt(b,-hw,r-bv),pt(b,-hw+bv,r),pt(a,-hw+bv,r),cyD);
  g.quad(pt(a,hw-bv,r),pt(b,hw-bv,r),pt(b,hw,r-bv),pt(a,hw,r-bv),cyD);
  g.quad(pt(a,-hw,rHub),pt(b,-hw,rHub),pt(b,-hw,r-bv),pt(a,-hw,r-bv),cy);
  g.quad(pt(a,hw,r-bv),pt(b,hw,r-bv),pt(b,hw,rHub),pt(a,hw,rHub),cy);
  g.tri([-hw+.004,0,0],pt(b,-hw+.004,rHub),pt(a,-hw+.004,rHub),core);
  g.tri([hw-.004,0,0],pt(a,hw-.004,rHub),pt(b,hw-.004,rHub),core);
 }
 for(let s=0;s<5;s++){
  const a=s/5*2*PI,da=.2;
  g.quad(pt(a-da,-hw+.002,.005),pt(a+da,-hw+.002,.005),pt(a+da*.7,-hw+.002,rHub*.95),pt(a-da*.7,-hw+.002,rHub*.95),sp);
  g.quad(pt(a+da,hw-.002,.005),pt(a-da,hw-.002,.005),pt(a-da*.7,hw-.002,rHub*.95),pt(a+da*.7,hw-.002,rHub*.95),sp);
 }
 return g.make();
}

function makeLoftMesh(rings,segs,mat,capStart=true,capEnd=true){
 const vCount=rings*segs+(capStart?1:0)+(capEnd?1:0);
 const pos=new Float32Array(vCount*3),nor=new Float32Array(vCount*3),uv=new Float32Array(vCount*2);
 for(let ri=0;ri<rings;ri++){
  const v=1-ri/max(1,rings-1);
  for(let si=0;si<segs;si++){
   const idx=(ri*segs+si)*2;
   uv[idx]=si/segs;uv[idx+1]=v;
  }
 }
 let capS=-1,capE=-1,cur=rings*segs;
 if(capStart){capS=cur++;uv[capS*2]=.5;uv[capS*2+1]=1}
 if(capEnd){capE=cur++;uv[capE*2]=.5;uv[capE*2+1]=0}
 const ix=[];
 for(let ri=0;ri<rings-1;ri++){
  for(let si=0;si<segs;si++){
   const nsi=(si+1)%segs;
   const a0=ri*segs+si,a1=ri*segs+nsi,b0=(ri+1)*segs+si,b1=(ri+1)*segs+nsi;
   ix.push(a0,a1,b1,a0,b1,b0);
  }
 }
 if(capStart){
  for(let si=0;si<segs;si++)ix.push(capS,(si+1)%segs,si);
 }
 if(capEnd){
  const base=(rings-1)*segs;
  for(let si=0;si<segs;si++)ix.push(capE,base+si,base+(si+1)%segs);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('normal',new T.BufferAttribute(nor,3).setUsage(T.DynamicDrawUsage));
 geo.setAttribute('uv',new T.BufferAttribute(uv,2));
 geo.setIndex(ix);
 const mesh=new T.Mesh(geo,mat);
 mesh.castShadow=true;mesh.receiveShadow=true;
 mesh.userData={rings,segs,capS,capE};
 return mesh;
}

const _pA=new V3(),_pB=new V3(),_pC=new V3(),_p0=new V3(),_p1=new V3(),_p2=new V3();
const _tV=new V3(),_uV=new V3(),_vV=new V3(),_nV=new V3();

function evalQuadSpline(out,p0,p1,p2,t){
 const it=1-t;
 out.set(
  it*it*p0.x+2*it*t*p1.x+t*t*p2.x,
  it*it*p0.y+2*it*t*p1.y+t*t*p2.y,
  it*it*p0.z+2*it*t*p1.z+t*t*p2.z
 );
}
function evalQuadTang(out,p0,p1,p2,t){
 const it=1-t;
 out.set(
  2*it*(p1.x-p0.x)+2*t*(p2.x-p1.x),
  2*it*(p1.y-p0.y)+2*t*(p2.y-p1.y),
  2*it*(p1.z-p0.z)+2*t*(p2.z-p1.z)
 );
 const l=out.length();
 if(l>1e-5)out.divideScalar(l);else out.set(0,1,0);
}

// 更新平滑連續管狀曲面（平行傳輸座標系，任何彎折都不會扭轉或分段）
function updateSplineLoft(mesh,p0,p1,p2,rFn,refAxis,t0=0,t1=1,flutterFn=null){
 const{rings,segs,capS,capE}=mesh.userData;
 const pos=mesh.geometry.attributes.position.array;
 let hasU=false;
 for(let ri=0;ri<rings;ri++){
  const f=ri/max(1,rings-1),t=lerp(t0,t1,f);
  evalQuadSpline(_pA,p0,p1,p2,t);
  evalQuadTang(_tV,p0,p1,p2,t);
  if(!hasU){
   _uV.copy(refAxis).addScaledVector(_tV,-refAxis.dot(_tV));
   if(_uV.lengthSq()<1e-5)_uV.set(1,0,0).addScaledVector(_tV,-_tV.x);
   if(_uV.lengthSq()<1e-5)_uV.set(0,0,1).addScaledVector(_tV,-_tV.z);
   _uV.normalize();
   hasU=true;
  }else{
   _uV.addScaledVector(_tV,-_uV.dot(_tV));
   if(_uV.lengthSq()<1e-5)_uV.set(1,0,0);
   _uV.normalize();
  }
  _vV.crossVectors(_tV,_uV).normalize();
  const rad=rFn(f),rx=Array.isArray(rad)?rad[0]:rad,rz=Array.isArray(rad)?rad[1]:rad;
  for(let si=0;si<segs;si++){
   const ang=si/segs*2*PI,ca=cos(ang),sa=sin(ang);
   let ox=_uV.x*rx*ca+_vV.x*rz*sa;
   let oy=_uV.y*rx*ca+_vV.y*rz*sa;
   let oz=_uV.z*rx*ca+_vV.z*rz*sa;
   if(flutterFn){
    const fl=flutterFn(f,ang,_uV,_vV);
    ox+=fl[0];oy+=fl[1];oz+=fl[2];
   }
   const o=(ri*segs+si)*3;
   pos[o]=_pA.x+ox;pos[o+1]=_pA.y+oy;pos[o+2]=_pA.z+oz;
  }
  if(ri===0&&capS>=0){pos[capS*3]=_pA.x;pos[capS*3+1]=_pA.y;pos[capS*3+2]=_pA.z}
  if(ri===rings-1&&capE>=0){pos[capE*3]=_pA.x;pos[capE*3+1]=_pA.y;pos[capE*3+2]=_pA.z}
 }
 mesh.geometry.attributes.position.needsUpdate=true;
 mesh.geometry.computeVertexNormals();
}

function makeSkateShoe(ma){
 const grp=new T.Group();
 const addM=(geo,m)=>{const o=new T.Mesh(geo,m);o.castShadow=true;grp.add(o);return o};
 // 深色橡膠鞋底＋白色硫化中底
 const sole=new T.Mesh(new T.BoxGeometry(.105,.022,.23),ma.blk);sole.position.set(0,-.024,-.01);grp.add(sole);
 const fox=addM(new T.BoxGeometry(.11,.028,.238),ma.shoe);fox.position.set(0,-.006,-.01);
 // 圓潤帆布鞋面與護頭
 const upper=addM(new T.SphereGeometry(1,12,9),ma.shoe);upper.scale.set(.056,.042,.115);upper.position.set(0,.022,-.01);
 const toe=addM(new T.SphereGeometry(1,10,8),ma.shoe);toe.scale.set(.052,.032,.058);toe.position.set(0,.014,-.088);
 // 深藍鞋側飾條與鞋帶條紋
 const side=addM(new T.BoxGeometry(.113,.024,.09),ma.pant);side.position.set(0,.02,.015);
 for(let i=0;i<3;i++){
  const lc=addM(new T.BoxGeometry(.056,.008,.012),ma.shoe);lc.position.set(0,.052-i*.004,-.055+i*.024);
 }
 return grp;
}

function makeSlideGlove(ma){
 const grp=new T.Group();
 // 手套主體＋護腕
 const palm=new T.Mesh(new T.SphereGeometry(.048,10,8),ma.blk);palm.scale.set(1.05,.72,1.25);palm.castShadow=true;grp.add(palm);
 const cuff=new T.Mesh(new T.CylinderGeometry(.042,.045,.045,10),ma.shirt);cuff.rotation.x=PI/2;cuff.position.z=.045;cuff.castShadow=true;grp.add(cuff);
 // 下坡專用白色圓形磨塊（slide puck）
 const puck=new T.Mesh(new T.CylinderGeometry(.032,.032,.014,12),ma.shoe);puck.position.set(0,-.034,-.005);puck.castShadow=true;grp.add(puck);
 return grp;
}

/* ---------- 主角身體：上衣（連袖）、褲子（連骨盆與雙腿）、手臂各是一整片連續曲面 ----------
   開機時用距離場捏出立體形狀（肩背、腰身、膝蓋、褲管堆疊與衣摺），再由骨骼帶動變形。
   身體座標：X 指向前腳側肩膀、Y 沿背脊往上、Z 指向胸口；原點在髖部中心。 */
const RB_BIND=(()=>{const n=(x,y,z)=>new V3(x,y,z).normalize(),B={sh:[],el:[],ha:[],th:[],kn:[],an:[],dU:[],dF:[],dT:[],dS:[]};
 for(const s of[1,-1]){
  const sh=new V3(.185*s,.49,-.005),dU=n(.66*s,-.75,.05),dF=n(.6*s,-.72,.34),el=sh.clone().addScaledVector(dU,.31),ha=el.clone().addScaledVector(dF,.285);
  const th=new V3(.082*s,-.03,0),dT=n(.2*s,-.76,.62),dS=n(.04*s,-.92,-.38),kn=th.clone().addScaledVector(dT,.44),an=kn.clone().addScaledVector(dS,.385);
  B.sh.push(sh);B.el.push(el);B.ha.push(ha);B.th.push(th);B.kn.push(kn);B.an.push(an);B.dU.push(dU);B.dF.push(dF);B.dT.push(dT);B.dS.push(dS)}
 return B})();
function bodyGeos(){
 const B=RB_BIND,smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k);
 const crv=(T_,x)=>{let i=1;while(i<T_.length-1&&x>T_[i][0])i++;const a=T_[i-1],b=T_[i],t=sm(a[0],b[0],x);return a.map((v,q)=>lerp(v,b[q],t))};
 const o={t:0,d:0,x:0,y:0,z:0};
 const seg=(x,y,z,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=dx*dx+dy*dy+dz*dz,u=((x-a.x)*dx+(y-a.y)*dy+(z-a.z)*dz)/L,t=clamp(u,0,1);o.u=u;o.t=t;o.x=x-a.x-dx*t;o.y=y-a.y-dy*t;o.z=z-a.z-dz*t;return o.d=Math.hypot(o.x,o.y,o.z)};
 const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{const a=(x-cx)/rx,b=(y-cy)/ry,c=(z-cz)/rz;return(sqrt(a*a+b*b+c*c)-1)*min(rx,ry,rz)};
 const fold=v=>{const s=1-abs(sin(v));return s*s}; // 尖谷圓峰，像布料的摺
 // 蒙皮權重：骨頭 0 骨盆 1 胸 2,3 上臂 4,5 前臂 6,7 大腿 8,9 小腿
 const pr=(x,y,z,a,d)=>(x-a.x)*d.x+(y-a.y)*d.y+(z-a.z)*d.z;
 const wPants=(x,y,z)=>{const T_=[0,1].map(i=>min(seg(x,y,z,B.th[i],B.kn[i])-.1,seg(x,y,z,B.kn[i],B.an[i])-.08)),f=sm(-.03,.03,T_[1]-T_[0]),W=[];let s=0;
  for(const i of[0,1]){const q=(i?1-f:f)*sm(-.05,.13,pr(x,y,z,B.th[i],B.dT[i])+.02),k=sm(-.065,.065,(pr(x,y,z,B.kn[i],B.dS[i])+pr(x,y,z,B.kn[i],B.dT[i]))*.5);W.push([6+i,q*(1-k)],[8+i,q*k]);s+=q}
  W.push([0,1-s]);return W};
 const wArm=(x,y,z)=>{const i=x>0?0:1,k=sm(-.035,.035,(pr(x,y,z,B.el[i],B.dU[i])+pr(x,y,z,B.el[i],B.dF[i]))*.5);return[[2+i,1-k],[4+i,k]]};
 // 距離場 → 網格（每格一個頂點，再貼回表面）
 const mesh=(f,lo,hi,h,wf,tint)=>{
  const n=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h)+1),X=n[0],Y=n[1],Z=n[2],D=new Float32Array(X*Y*Z),id=(i,j,k)=>i+X*(j+Y*k);
  for(let k=0;k<Z;k++)for(let j=0;j<Y;j++){let skip=0;for(let i=0;i<X;i++){if(skip>0){skip--;D[id(i,j,k)]=1;continue}const d=f(lo[0]+i*h,lo[1]+j*h,lo[2]+k*h);D[id(i,j,k)]=d;if(d>h*5)skip=floor(d/h*.5)-1}}
  const V=new Int32Array(X*Y*Z).fill(-1),P=[],I=[];
  for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
   let c=0,x=0,y=0,z=0;const e=(a,b)=>{const p=D[id(i+(a&1),j+(a>>1&1),k+(a>>2))],q=D[id(i+(b&1),j+(b>>1&1),k+(b>>2))];if(p<0===q<0)return;const t=p/(p-q);x+=lerp(a&1,b&1,t);y+=lerp(a>>1&1,b>>1&1,t);z+=lerp(a>>2,b>>2,t);c++};
   for(let a=0;a<8;a++)for(const m of[1,2,4])if(!(a&m))e(a,a|m);
   if(c){V[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+x/c)*h,lo[1]+(j+y/c)*h,lo[2]+(k+z/c)*h)}}
  const q=(a,b,c,d,s)=>{if(a<0||b<0||c<0||d<0)return;s?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c)};
  for(let k=1;k<Z-1;k++)for(let j=1;j<Y-1;j++)for(let i=1;i<X-1;i++){const s=D[id(i,j,k)]<0;
   if(s!==D[id(i+1,j,k)]<0)q(V[id(i,j-1,k-1)],V[id(i,j,k-1)],V[id(i,j,k)],V[id(i,j-1,k)],s);
   if(s!==D[id(i,j+1,k)]<0)q(V[id(i-1,j,k-1)],V[id(i-1,j,k)],V[id(i,j,k)],V[id(i,j,k-1)],s);
   if(s!==D[id(i,j,k+1)]<0)q(V[id(i-1,j-1,k)],V[id(i,j-1,k)],V[id(i,j,k)],V[id(i-1,j,k)],s)}
  const N=[],C=[],SI=[],SW=[],g=[0,0,0],e=.004;
  const grad=(x,y,z)=>{g[0]=f(x+e,y,z)-f(x-e,y,z);g[1]=f(x,y+e,z)-f(x,y-e,z);g[2]=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(...g)||1;g[0]/=l;g[1]/=l;g[2]/=l;return l/(2*e)};
  for(let v=0;v<P.length;v+=3){
   let x=P[v],y=P[v+1],z=P[v+2],l=grad(x,y,z);const d=clamp(f(x,y,z)/max(l,.5),-h*.6,h*.6);x-=g[0]*d;y-=g[1]*d;z-=g[2]*d;P[v]=x;P[v+1]=y;P[v+2]=z;grad(x,y,z);N.push(...g);
   const ao=clamp(f(x+g[0]*.03,y+g[1]*.03,z+g[2]*.03)/.03,0,1)*.6+clamp(f(x+g[0]*.09,y+g[1]*.09,z+g[2]*.09)/.09,0,1)*.4;C.push(...tint(x,y,z,g,lerp(.42,1,clamp(ao*1.15-.1,0,1))));
   const W=wf(x,y,z).sort((a,b)=>b[1]-a[1]).slice(0,4),s=W.reduce((a,b)=>a+b[1],0)||1;for(let i=0;i<4;i++){SI.push(W[i]?W[i][0]:0);SW.push(W[i]?W[i][1]/s:0)}}
  const G_=new T.BufferGeometry(),A=(k,a,s,U)=>G_.setAttribute(k,U?new T.Uint16BufferAttribute(a,s):new T.Float32BufferAttribute(a,s));
  A('position',P,3);A('normal',N,3);A('color',C,3);A('skinIndex',SI,4,1);A('skinWeight',SW,4);G_.setIndex(I);return G_};
 // ---- 競速連身皮衣：軀幹、兩臂、兩腿一整片；配色由材質依身體座標上色 ----
 const TS=[[-.12,.158,.128,.14],[-.02,.158,.126,.136],[.1,.146,.118,.108],[.22,.17,.136,.118],[.34,.196,.144,.132],[.43,.192,.122,.13],[.5,.146,.1,.114],[.555,.096,.09,.096],[.62,.08,.082,.084]];
 const torsoS=(x,y,z)=>{const q0=crv(TS,y),zz=z>0?z/q0[2]:z/q0[3],e=z>0?2.2:2.6,q=(abs(x/q0[1])**e+abs(zz)**e)**(1/e);let d=(q-1)*min(q0[1],q0[2],q0[3])*.92;
  for(const s of[1,-1])d=smin(d,ell(x,y,z,.088*s,.385,-.08,.074,.1,.06),.05);
  d+=.0045*sm(.0,.08,y)*sm(.26,.16,y)*(fold(y*34+abs(x)*8+(z>0?1:0))-.4);return d};
 const AU=[[0,.084],[.25,.075],[.6,.065],[.9,.058],[1,.056]],AF=[[0,.056],[.28,.06],[.6,.051],[.9,.042],[1,.042]],LT=[[0,.113],[.3,.106],[.7,.086],[.92,.075],[1,.073]],LS=[[0,.073],[.12,.069],[.36,.075],[.68,.058],[.9,.05],[1,.053]];
 const armS=(x,y,z,i)=>{const a=seg(x,y,z,B.sh[i],B.el[i])-crv(AU,o.t)[1]+.0045*sm(.7,.95,o.t)*(fold(o.t*30)-.4),b=seg(x,y,z,B.el[i],B.ha[i])-crv(AF,o.t)[1]+.0045*sm(.3,.08,o.t)*(fold(o.t*30)-.4);
  return smax(smin(a,b,.03),pr(x,y,z,B.ha[i],B.dF[i])+.012,.008)};
 const legL=(x,y,z,i)=>{const a=seg(x,y,z,B.th[i],B.kn[i])-crv(LT,o.t)[1]+.005*sm(.75,.95,o.t)*(o.z<0?1:0)*(fold(o.t*34)-.4),b=seg(x,y,z,B.kn[i],B.an[i])-crv(LS,o.t)[1]+.005*(sm(.3,.08,o.t)*(o.z<0?1:0)+sm(.84,.95,o.t))*(fold(o.t*34)-.4);
  const K=B.kn[i];return smax(smin(smin(a,b,.035),ell(x,y,z,K.x,K.y+.006,K.z+.03,.054,.075,.062),.02),pr(x,y,z,B.an[i],B.dS[i])-.006,.01)};
 const suit=(x,y,z)=>{const i=x>0?0:1;let d=ell(x,y,z,0,-.01,-.004,.158,.14,.128);for(const s of[1,-1])d=smin(d,ell(x,y,z,.074*s,-.055,-.062,.09,.1,.086),.045);
  d=smin(d,smin(legL(x,y,z,0),legL(x,y,z,1),.02),.055);d=smin(d,smax(torsoS(x,y,z),-.06-y,.03),.06);return smax(smin(d,armS(x,y,z,i),.055),y-.6,.012)};
 const wSuit=(x,y,z)=>{const i=x>0?0:1,A=sm(-.03,.03,torsoS(x,y,z)-armS(x,y,z,i))*sm(-.09,.09,pr(x,y,z,B.sh[i],B.dU[i])),c=sm(.04,.36,y),k=wArm(x,y,z),W=wPants(x,y,z).map(([n,v])=>[n,v*(1-A)*(1-c)]);
  return[...W,[1,(1-A)*c],[k[0][0],A*k[0][1]],[k[1][0],A*k[1][1]]]};
 // 流線型全罩安全帽（頭部座標：臉朝 -Z、尾翼朝 +Z）與鏡片
 const helm=(x,y,z)=>{let d=ell(x,y,z,0,.014,.0,.129,.143,.152);d=smin(d,ell(x,y,z,0,.03,.11,.092,.086,.17),.07);d=smin(d,ell(x,y,z,0,-.075,-.058,.098,.066,.108),.05);
  d+=.006*sm(.03,.008,abs(abs(x)-.062))*sm(-.02,.06,z)*sm(.05,.09,y);return smax(d,-.135-y+max(0,z)*.45,.012)};
 const visr=(x,y,z)=>smax(helm(x,y,z)-.0045,ell(x,y,z,0,.006,-.12,.152,.06,.135),.01);
 const wt=()=>[[0,1]],tw=(x,y,z,g_,k)=>[k,k,k];
 return{suit:mesh(suit,[-.68,-.8,-.22],[.68,.64,.42],.0165,wSuit,tw),helm:mesh(helm,[-.16,-.16,-.19],[.16,.19,.34],.0105,wt,tw),visr:mesh(visr,[-.16,-.08,-.19],[.16,.09,.06],.0085,wt,tw)};
}
// 皮衣／安全帽配色：a 主色、b 深色、c 點綴、d 淺色線
const SUITS=[
 {a:'#c62a20',b:'#17191d',c:'#f2f0ea',d:'#ffc62e'},
 {a:'#1d4fa8',b:'#141a26',c:'#f0b323',d:'#e9ecef'},
 {a:'#1b1d21',b:'#33373e',c:'#ff7a1a',d:'#e9e6de'},
 {a:'#e8e6df',b:'#1b2026',c:'#12908a',d:'#ff6a2b'}];
// 每次開始隨機換一款，不連續兩次相同；四款共用同一份網格，只換顏色
const suitU={uRim:{value:new T.Color()},uSa:{value:new T.Color()},uSb:{value:new T.Color()},uSc:{value:new T.Color()},uSd:{value:new T.Color()}},suitM={};let suitI=-1;
function pickSuit(i){if(i===undefined){i=floor(Math.random()*(SUITS.length-(suitI<0?0:1)));if(suitI>=0&&i>=suitI)i++}suitI=i;const S=SUITS[i];for(const k of'abcd')suitU['uS'+k].value.set(S[k]);if(suitM.band){suitM.band.color.set(S.b);suitM.trim.color.set(S.c)}}
function suitMat(helm,rough){
 const B=RB_BIND,v=q=>`vec3(${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)})`,m=litStd({vertexColors:true,roughness:rough,metalness:.04}),base=m.onBeforeCompile;
 m.onBeforeCompile=s=>{base(s);Object.assign(s.uniforms,suitU);
  s.vertexShader='varying vec3 vB;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=position;');
  s.fragmentShader='varying vec3 vB;uniform vec3 uSa,uSb,uSc,uSd,uRim;float st_(float v){float w=max(fwidth(v),1e-5);return clamp(.5-v/w,0.,1.);}\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{vec3 p=vec3(abs(vB.x),vB.yz),q=vB,C=uSa;'+(helm?`
   float lo=p.y+.045-.1375*max(p.z,0.);
   C=mix(C,uSb,st_(lo));C=mix(C,uSd,st_(abs(lo-.006)-.004));
   float w=.02+.022*smoothstep(-.1,.28,p.z);C=mix(C,uSc,st_(max(p.x-w,-p.y)));C=mix(C,uSb,st_(max(abs(p.x-w-.005)-.0035,-p.y)));
   
  `:`
   vec3 sh=${v(B.sh[0])},dU=${v(B.dU[0])},el=${v(B.el[0])},dF=${v(B.dF[0])},ha=${v(B.ha[0])},th=${v(B.th[0])},dT=${v(B.dT[0])},kn=${v(B.kn[0])},dS=${v(B.dS[0])},an=${v(B.an[0])};
   float u=dot(p-sh,dU),f=dot(p-el,dF),t=dot(p-th,dT),n=dot(p-kn,dS);
   bool arm=u>.035&&p.x>.19&&p.y>.0,leg=!arm&&p.y<-.1;
   if(arm){vec3 r=f>0.?p-el-dF*f:p-sh-dU*u;float up=dot(r,vec3(.75,.66,0.));
    C=mix(C,uSb,st_(max(up+.026,.24-u)));                                              // 手臂內側深色彈性布
    if(up>0.){float z=abs(r.z+.006);C=mix(C,uSc,st_(z-.017));C=mix(C,uSb,st_(abs(z-.021)-.003));}
    C=mix(C,uSb,st_(length(p-el-vec3(.03,.02,-.03))-.056));                   // 手肘護墊
    float cu=dot(p-ha,dF);C=mix(C,uSb,st_(-cu-.055));C=mix(C,uSd,st_(abs(cu+.06)-.004));
   }else if(leg){vec3 r=n>0.?p-kn-dS*n:p-th-dT*t;
    if(n<=0.||n<.02){float z=abs(r.z+r.y*.2);if(r.x>.02){C=mix(C,uSc,st_(z-.022));C=mix(C,uSb,st_(abs(z-.027)-.0035));}}
    C=mix(C,uSb,st_(r.x+.03));                                               // 腿內側
    if(n>.03){C=mix(uSa,uSb,st_(.115-n));C=mix(C,uSd,st_(abs(n-.115)-.005));}
    vec3 kc=p-kn-vec3(0.,.0,.055);float kd=length(kc*vec3(1.,.72,1.))-.066;C=mix(C,uSb,st_(kd));C=mix(C,uSd,st_(abs(kd)-.0035));
    C=mix(C,uSb,st_(max(p.z-kn.z+.03,length(p-kn+vec3(0.,0.,.05))-.075)));     // 膝後彈性布
   }else{
    float sd=p.x-.118-.05*smoothstep(.12,.42,p.y)+.03*(1.-smoothstep(-.1,.0,p.y))-.2*smoothstep(.15,.26,p.y);
    C=mix(C,uSb,st_(-sd));C=mix(C,uSd,st_(abs(sd)-.0035));                     // 身側深色
    float yk=.405+p.x*.22-p.y;C=mix(C,uSc,st_(yk));C=mix(C,uSb,st_(abs(yk)-.0045)); // 肩部色塊
    if(q.z>0.)C=mix(C,uSb,st_(p.x-.005));
    else{float bx=abs(p.x-.034)-.0135,by=abs(q.y-.245)-.066;C=mix(C,uSd,st_(max(bx,by)));
     }
    C=mix(C,uSb,st_(abs(p.y-.055)-.006));C=mix(C,uSb,st_(max(.545-p.y,length(p.xz)-.125)));           // 腰線與領口
   }`)+'diffuseColor.rgb*=C;}')
   // 輪廓光：背光時太陽色沿輪廓包過來，讓主角從路面跳出來
   .replace('outgoingLight=haze(outgoingLight,dd,ll);','{float e_=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);outgoingLight+=uRim*(e_*e_*e_*e_)*(.15+.85*max(dot(dd,uSun),0.))*(.45+.55*clamp(normal.y+.35,0.,1.));}\noutgoingLight=haze(outgoingLight,dd,ll);')};
 m.customProgramCacheKey=()=>'suit2'+helm;return m}
function makeBody(fig,ma){
 const g=bodyGeos(),bones=[];for(let i=0;i<10;i++){const b=new T.Bone();b.matrixAutoUpdate=false;fig.add(b);bones.push(b)}
 const sk_=new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),out={bones};
 for(const k of['suit']){const m=new T.SkinnedMesh(g[k],ma[k]);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;fig.add(m);m.bind(sk_,new T.Matrix4());out[k]=m}
 out.geo=g;return out;
}
const _bq=[0,1,2,3,4,5].map(()=>new T.Quaternion()),_bM=new T.Matrix4(),_bS=new T.Matrix4(),_bX=new V3(),_bY=new V3(),_bZ=new V3(),_bA=new V3(),_bB=new V3(),_bC=new V3(),_bD=new V3(),_bE=new V3(),_bW=new V3(),_bQ=new T.Quaternion();
// 骨頭 b：由身體座標的 o0（方向 d0、長 L0）對到目前的 o1→e1；骨長不同時只沿骨頭方向伸縮。qp 是上一節的旋轉，結果寫回 q
function setLimb(b,o0,d0,L0,o1,e1,qp,q){
 _bC.subVectors(e1,o1);const L=_bC.length()||1;_bC.divideScalar(L);_bD.copy(d0).applyQuaternion(qp);_bQ.setFromUnitVectors(_bD,_bC);q.copy(_bQ).multiply(qp);
 const s=L/L0-1,{x,y,z}=d0,m=b.matrix;
 _bS.set(1+s*x*x,s*x*y,s*x*z,0,s*x*y,1+s*y*y,s*y*z,0,s*x*z,s*y*z,1+s*z*z,0,0,0,0,1);
 m.makeRotationFromQuaternion(q).multiply(_bS);_bE.copy(o0).negate().applyMatrix4(m);m.setPosition(_bE.x+o1.x,_bE.y+o1.y,_bE.z+o1.z);
}
function setRigid(b,q,o0,o1){const m=b.matrix;m.makeRotationFromQuaternion(q);_bE.copy(o0).negate().applyMatrix4(m);m.setPosition(_bE.x+o1.x,_bE.y+o1.y,_bE.z+o1.z)}
const _bO=new V3(),_bCh=new V3(0,.5,0);
function poseBody(J,shMid,ax){
 const B=RB_BIND,b=sk.body.bones,[fF,fB,kF,kB,hip,,,sF,sB,eF,eB,hF,hB]=J,qC=_bq[0],qP=_bq[1],qA=_bq[2],qB=_bq[3];
 // 胸：肩線與背脊；骨盆：肩線與兩腳連線的平均，背脊與垂直的平均
 _bY.subVectors(shMid,hip).normalize();_bX.copy(ax).addScaledVector(_bY,-ax.dot(_bY)).normalize();_bZ.crossVectors(_bX,_bY);qC.setFromRotationMatrix(_bM.makeBasis(_bX,_bY,_bZ));
 _bW.subVectors(fF,fB).normalize().add(ax);_bY.lerp(UP,.45-.3*sk.mo.hz).normalize();_bX.copy(_bW).addScaledVector(_bY,-_bW.dot(_bY)).normalize();_bZ.crossVectors(_bX,_bY);qP.setFromRotationMatrix(_bM.makeBasis(_bX,_bY,_bZ));
 setRigid(b[0],qP,_bO,hip);setRigid(b[1],qC,_bCh,shMid);
 for(let i=0;i<2;i++){
  const S=i?sB:sF,E=i?eB:eF,H=i?hB:hF,K=i?kB:kF,F=i?fB:fF;
  setLimb(b[2+i],B.sh[i],B.dU[i],.31,S,E,qC,qA);setLimb(b[4+i],B.el[i],B.dF[i],.285,E,H,qA,qB);
  _bA.copy(B.th[i]).applyQuaternion(qP).add(hip);_bW.copy(F).addScaledVector(UP,.022);
  setLimb(b[6+i],B.th[i],B.dT[i],.44,_bA,K,qP,qA);setLimb(b[8+i],B.kn[i],B.dS[i],.385,K,_bW,qA,qB);
 }
}
/* 主角的「活人感」：看彎道、看來車、回頭看逼車、閃過時縮身、手和頭慢半拍。
   只改關節位置，腳固定在板上；手肘依原本的上下臂長度重新推算，手臂不會忽長忽短。 */
const _mP={};
const newMo=()=>({r:0,rt:0,d:0,ds:1,dt:0,hz:0,yaw:0,yv:0,gT:0,gId:null,gW:false,fl:0,fs:0,hop:0,tm:0,h:[0,1].map(()=>({p:new V3(),v:new V3(),ok:false})),hd:{p:new V3(),v:new V3(),ok:false}});
function riderSense(dt,p){
 const m=sk.mo;if(!dt)return;const h=min(dt,.05);m.tm+=h;
 // 競速姿勢：夠快就壓低，轉向時維持；甩尾、騰空、快失控時張手
 const calm=!G.dead&&!G.air&&!G.on&&abs(G.sl)<.06&&G.wob<.3;m.rt=calm?m.rt+h:0;
 if(!calm)m.rOn=false;else if(m.rt>TUNE.riderRaceWait)m.rOn=G.v>(m.rOn?TUNE.riderRaceOut:TUNE.riderRaceV);
 m.r=clamp(m.r+(m.rOn?1.3:-2.8)*h,0,1);
 // 深彎：同一方向持續壓彎才進入；換邊時先回到原姿勢
 const q0=calm&&abs(G.st)>TUNE.riderDeepSt?Math.sign(G.st):0;if(q0&&q0===m.dq)m.dt+=h;else m.dt=0;m.dq=q0;
 const dg=m.dt>TUNE.riderDeepWait;if(dg&&m.d<=0)m.ds=q0;m.d=clamp(m.d+(dg&&m.ds===q0?1.4:-1.8)*h,0,1);
 let t=0;
 if(!G.dead&&!(G.fl&&G.fl.n)){
  const q=at(G.s+12+G.v*.55,_mP);t=clamp(-(q.h-p.h)*1.25-G.st*.2,-TUNE.riderLookMax,TUNE.riderLookMax);
  let best=26,rear=null;
  for(const c of cars){
   const d=c.s-G.s;
   if(c.v<0&&d>2&&d<best&&abs((c.cx??c.x)-G.x)<5.5){best=d;t=clamp(-Math.atan2((c.cx??c.x)-G.x,d),-TUNE.riderLookCar,TUNE.riderLookCar)}
   if(c.rearFast&&!c.passed&&c.honked&&d<-1)rear=c;
  }
  if(rear&&m.gId!==rear){m.gId=rear;m.gW=false;m.gT=TUNE.riderGlanceT}
  else if(rear&&rear.warned&&!m.gW){m.gW=true;m.gT=TUNE.riderGlanceT}
  if(m.gT>0){m.gT-=h;if(rear&&best>14&&abs(G.sl)<.3)t=lerp(TUNE.riderGlanceYaw,-1.25,m.r)}
 }
 for(let i=0,n=Math.ceil(h/.012),e=h/n;i<n;i++){
  m.yv+=((t-m.yaw)*110-m.yv*20)*e;m.yaw+=m.yv*e;
 }
 m.fl=max(0,m.fl-h/TUNE.riderFlinchT);
}
function springTo(o,t,w,z,lim,h){
 if(!o.ok||o.p.distanceToSquared(t)>.5){o.p.copy(t);o.v.set(0,0,0);o.ok=true;return}
 for(let i=0,n=max(1,Math.ceil(h/.012)),e=h/n;i<n&&h>0;i++){
  o.v.x+=((t.x-o.p.x)*w*w-2*z*w*o.v.x)*e;o.v.y+=((t.y-o.p.y)*w*w-2*z*w*o.v.y)*e;o.v.z+=((t.z-o.p.z)*w*w-2*z*w*o.v.z)*e;
  o.p.addScaledVector(o.v,e);
 }
 const d=o.p.distanceTo(t);if(d>lim)o.p.sub(t).multiplyScalar(lim/d).add(t);
}
const _aP=new V3(),_aX=new V3(),_aY=new V3(),_aZ=new V3(),_mE=new V3(),_mT=new V3(),_mD=new V3();
// 手的位置改記成「相對胸口」：X 前肩側、Y 背脊往上、Z 胸前。姿勢之間過渡時手會繞過身側，不會穿過身體
const HAND_C={};for(const k in POSE){const p=POSE[k],v=i=>new V3(p[i*3],p[i*3+1],p[i*3+2]),F=v(7),B=v(8),X=F.clone().sub(B).normalize(),Y=F.clone().add(B).multiplyScalar(.5).sub(v(4)).normalize(),Z=X.clone().cross(Y).normalize();HAND_C[k]=[0,1].map(q=>{const d=v(11+q).sub(q?B:F);return new V3(d.dot(X),d.dot(Y),d.dot(Z))})}
const ARM_1=.31,ARM_2=.285; // 上臂、前臂長度（m），任何姿勢都不變
function riderLife(j,tk,a,wobAmt,dt,rc,HS,dp,HD){
 const m=sk.mo,h=min(dt,.05),calm=(1-a)*(1-wobAmt)*(1-rc*.65)*(1-dp*.6),k=TUNE.riderSway*calm*(1-tk*.45),t=m.tm;
 // 自然晃動：重心左右慢慢移，胸口與頭反向補回來
 const w1=sin(t*2.3)*.6+sin(t*1.37+1)*.4,w2=sin(t*1.9+2)*.6+sin(t*3.1)*.4;
 const mv=(i,x,y,z)=>{j[i*3]+=x;j[i*3+1]+=y;j[i*3+2]+=z};
 mv(4,w1*k*.7,w2*k*.3,0);for(const i of[5,7,8])mv(i,-w1*k*.5,w2*k*.35,w2*k*.4);mv(6,-w1*k*.8,w2*k*.4,w2*k*.6);
 mv(7,0,w1*k*.55,0);mv(8,0,-w1*k*.55,0);
 for(const i of[9,11])mv(i,-w1*k*.5,w1*k*.7,w2*k*.5);for(const i of[10,12])mv(i,-w1*k*.5,-w1*k*.7,w2*k*.5);
 // 過彎時手臂一高一低維持平衡
 const st=G?clamp(G.st,-1,1)*calm:0;mv(9,0,st*.015,0);mv(11,0,st*.04,0);mv(10,0,-st*.015,0);mv(12,0,-st*.04,0);
 // 驚險閃過：縮身、聳肩、往另一側讓
 if(m.fl>0){const f=sin(m.fl*PI)*(1-a*.6),x=-m.fs*.07*f;for(const i of[5,6,7,8])mv(i,x,-.05*f,0);mv(6,x*.4,-.03*f,0);for(const i of[7,8])mv(i,0,.022*f,0);for(const i of[11,12])mv(i,-m.fs*.04*f*(1-rc),.05*f*(1-rc),0)}
 // 肩膀跟著頭轉（以髖部為軸）
 const yw=clamp(m.yaw*TUNE.riderShoulder,-.3,.3)*(1-a)*(1-rc*.6),c=cos(yw),s=sin(yw),hx=j[12],hz=j[14];
 for(const i of[5,6,7,8]){const q=i===5||i===6?.6:1,x=j[i*3]-hx,z=j[i*3+2]-hz,dx=(x*c+z*s-x)*q,dz=(-x*s+z*c-z)*q;j[i*3]+=dx;j[i*3+2]+=dz}
 // 頭：小幅落後
 _mT.set(j[18],j[19],j[20]);springTo(m.hd,_mT,17,.6,.035,h);j[18]=m.hd.p.x;j[19]=m.hd.p.y;j[20]=m.hd.p.z;
 // 手臂：手只慢一點點跟上；手肘照人體的方向彎（肘尖朝背後、前臂往胸前），上臂與前臂長度固定
 _aX.set(j[21]-j[24],j[22]-j[25],j[23]-j[26]).normalize();_aY.set((j[21]+j[24])/2-j[12],(j[22]+j[25])/2-j[13],(j[23]+j[26])/2-j[14]).normalize();_aZ.crossVectors(_aX,_aY).normalize();
 for(let q=0;q<2;q++){
  const iS=(7+q)*3,iE=(9+q)*3,iH=(11+q)*3,o=m.h[q];
  _aP.copy(HAND_C.carve[q]).lerp(HAND_C.tuck[q],tk).lerp(HAND_C.race[q],rc).lerp(HD[q],dp).lerp(HS[q],a);
  _mT.set(j[iS]+j[iH],j[iS+1]+j[iH+1],j[iS+2]+j[iH+2]).addScaledVector(_aX,_aP.x).addScaledVector(_aY,_aP.y).addScaledVector(_aZ,_aP.z);_mT.y=max(_mT.y,.08);
  springTo(o,_mT,TUNE.riderArmW*(1+a),1,TUNE.riderArmMax*(1-a*.6),h);if(_mT.y<.15)o.p.y=max(o.p.y,_mT.y);
  _mE.set(j[iS],j[iS+1],j[iS+2]);_mD.subVectors(o.p,_mE);const D=clamp(_mD.length(),.3,(ARM_1+ARM_2)*.985);_mD.normalize();
  const u=(ARM_1*ARM_1-ARM_2*ARM_2+D*D)/(2*D),hh=sqrt(max(0,ARM_1*ARM_1-u*u));
  const rb=rc*(1-a)*(1-dp);_aP.copy(_aZ).multiplyScalar(-1+rb*.3).addScaledVector(_aY,.3*(1-rb)).addScaledVector(_aX,(q?-1:1)*(.25+rb*.65));_aP.addScaledVector(_mD,-_aP.dot(_mD)).normalize();
  for(let n=0;n<3;n++){const S=_mE.getComponent(n),d=_mD.getComponent(n);j[iE+n]=S+d*u+_aP.getComponent(n)*hh;j[iH+n]=S+d*D}
 }
}
function skater(){
 const g=new T.Group(),tilt=new T.Group(),lean=new T.Group(),fig=new T.Group();g.add(tilt);tilt.add(lean);lean.add(fig);
 const tex=makeClothTextures();
 const ma={
  pant:litStd({map:tex.pant,roughness:.85,metalness:0}),
  shirt:litStd({map:tex.shirt,roughness:.82,metalness:0}),
  skin:litStd({color:'#d99a72',roughness:.68,metalness:0}),
  shoe:litStd({color:'#f3f0e6',roughness:.7,metalness:0}),
  hel:litStd({color:'#ffd23e',roughness:.24,metalness:.08}),
  blk:litStd({color:'#22252b',roughness:.55,metalness:.1}),
  metal:litStd({color:'#bcc4cc',roughness:.28,metalness:.75}),
  grip:litStd({map:tex.grip,roughness:.95,metalness:0}),
  wood:litStd({map:tex.wood,roughness:.52,metalness:.04})
 };
 const mg={...ma,shirt:suitM.band=litStd({color:'#222',roughness:.6}),shoe:litStd({color:'#23262b',roughness:.65}),pant:suitM.trim=litStd({color:'#eee',roughness:.6})}; // 手套束帶與鞋側條跟著皮衣配色
 // 詳細長板（砂紙面、層壓楓木側邊、鋁合金輪架＋紅培林、4 顆旋轉滑板輪）
 const deck=new T.Group();fig.add(deck);
 const sh=new T.Shape();sh.moveTo(-.07,-.5);sh.quadraticCurveTo(-.13,-.3,-.125,0);sh.quadraticCurveTo(-.13,.3,-.07,.5);sh.quadraticCurveTo(0,.56,.07,.5);sh.quadraticCurveTo(.13,.3,.125,0);sh.quadraticCurveTo(.13,-.3,.07,-.5);sh.quadraticCurveTo(0,-.56,-.07,-.5);
 const dg=new T.ExtrudeGeometry(sh,{depth:.018,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2,curveSegments:10});
 dg.rotateX(-PI/2);
 const deckMesh=new T.Mesh(dg,ma.wood);deckMesh.position.y=.115;deckMesh.castShadow=deckMesh.receiveShadow=true;deck.add(deckMesh);
 // 頂部砂紙面（正規化 UV 使砂粒與中線清晰對齊）
 const gpGeo=new T.ShapeGeometry(sh,10);gpGeo.rotateX(-PI/2);
 const gPos=gpGeo.attributes.position,gUv=gpGeo.attributes.uv;
 for(let i=0;i<gPos.count;i++){gUv.setXY(i,gPos.getX(i)/.26+.5,gPos.getZ(i)/1.12+.5)}
 const gripMesh=new T.Mesh(gpGeo,ma.grip);gripMesh.position.y=.138;gripMesh.receiveShadow=true;deck.add(gripMesh);
 // 輪架（底板、金屬輪軸、紅色 PU 緩衝墊）與 4 顆會轉的滑板輪
 const swGeo=makeSkateWheelGeo(),wheels=[];
 for(const z of[-.34,.34]){
  const base=new T.Mesh(new T.BoxGeometry(.07,.014,.085),ma.blk);base.position.set(0,.108,z);deck.add(base);
  const bush=new T.Mesh(new T.CylinderGeometry(.016,.018,.024,8),ma.shirt);bush.position.set(0,.088,z);deck.add(bush);
  const hang=new T.Mesh(new T.CylinderGeometry(.012,.012,.22,8),ma.metal);hang.rotation.z=PI/2;hang.position.set(0,.046,z);hang.castShadow=true;deck.add(hang);
  for(const x of[-.122,.122]){
   const w=new T.Mesh(swGeo,M.vehBody);w.position.set(x,.046,z);w.castShadow=true;deck.add(w);wheels.push(w);
  }
 }
 // 連續平滑人體曲面（完全取代舊分段圓柱與球體）
 const body=makeBody(fig,{suit:suitMat(0,.42)});
 const neck=makeLoftMesh(5,10,ma.blk,true,true);
 fig.add(neck);
 // 滑板鞋與下坡磨塊手套
 const shoes=[makeSkateShoe(mg),makeSkateShoe(mg)];
 shoes[0].userData={a:0};shoes[1].userData={a:1};
 const gloves=[makeSlideGlove(mg),makeSlideGlove(mg)];
 fig.add(shoes[0],shoes[1],gloves[0],gloves[1]);
 // 流線型全罩安全帽與深色鏡片
 const head=new T.Group();fig.add(head);
 {const h=new T.Mesh(body.geo.helm,suitMat(1,.2)),v=new T.Mesh(body.geo.visr,litStd({color:'#141b26',roughness:.08,metalness:.55}));h.castShadow=h.receiveShadow=true;head.add(h,v)}
 pickSuit();
 scene.add(g);
 sk={g,tilt,lean,fig,deck,wheels,body,neck,shoes,gloves,head,mo:newMo(),j:POSE.carve.slice()};
}
const va=new V3(),vb=new V3(),vc=new V3(),vd=new V3(),UP=new V3(0,1,0);
const _lD1=new V3(),_lD2=new V3(),_lBnd=new V3(),_lA=new V3(),_lB=new V3();
// 肩線在各姿勢間等速轉動（直接插值位置會在中途突然急轉，手臂跟著甩）
const SH_X={};for(const k in POSE){const p=POSE[k];SH_X[k]=new V3(p[21]-p[24],p[22]-p[25],p[23]-p[26]).normalize()}
const _sX=new V3(),slerpV=(v,b,t)=>{const c=clamp(v.dot(b),-1,1),w=Math.acos(c);if(t<=0||w<1e-3)return v;const s=sin(w);return v.multiplyScalar(sin((1-t)*w)/s).addScaledVector(b,sin(t*w)/s).normalize()};
function pose(tk,sl,wob,wobAmt=0,dt=0){
 const j=sk.j,S=sl>0?POSE.toe:POSE.heel,a=abs(sl);
 const m=sk.mo,rc=sm(0,1,m.r),dp=sm(0,1,m.d),DK=m.ds>0?'deepR':'deepL',DP=POSE[DK];
 m.hz=lerp(lerp(rc,m.ds>0?1:0,dp),sl>0?1:0,a);
 for(let i=0;i<j.length;i++)j[i]=i>32?0:lerp(lerp(lerp(lerp(POSE.carve[i],POSE.tuck[i],tk),POSE.race[i],rc),DP[i],dp),S[i],a); // 手（33 以後）先放相對位移，由 riderLife 推算
 slerpV(slerpV(slerpV(slerpV(_sX.copy(SH_X.carve),SH_X.tuck,tk),SH_X.race,rc),SH_X[DK],dp),sl>0?SH_X.toe:SH_X.heel,a);
 for(let n=0;n<3;n++){const c=(j[21+n]+j[24+n])/2,d=_sX.getComponent(n)*.195;j[21+n]=c+d;j[24+n]=c-d}
 for(const i of[4,5,6,7,8,9,10])j[i*3+1]+=wob;
 if(wobAmt>0){
  const sw=sin((G?G.t:0)*TUNE.wobFreq)*.14*wobAmt;
  // 張開雙臂保持平衡（eF=9, eB=10, hF=11, hB=12）
  j[9*3]+=.22*wobAmt;j[9*3+1]+=.12*wobAmt+sw;j[9*3+2]-=.18*wobAmt;
  j[11*3]+=.44*wobAmt;j[11*3+1]+=.22*wobAmt+sw*1.4;j[11*3+2]-=.28*wobAmt;
  j[10*3]-=.22*wobAmt;j[10*3+1]+=.12*wobAmt-sw;j[10*3+2]+=.18*wobAmt;
  j[12*3]-=.44*wobAmt;j[12*3+1]+=.22*wobAmt-sw*1.4;j[12*3+2]+=.28*wobAmt;
 }
 riderLife(j,tk,a,wobAmt,dt,rc,sl>0?HAND_C.toe:HAND_C.heel,dp,HAND_C[DK]);
 const J=(idx,out)=>out.set(j[idx*3],j[idx*3+1],j[idx*3+2]);
 
 // 讀取各關節
 const pFF=J(0,new V3()),pFB=J(1,new V3()),pKF=J(2,new V3()),pKB=J(3,new V3());
 const pHip=J(4,new V3()),pCh=J(5,new V3()),pHd=J(6,new V3());
 const pSF=J(7,new V3()),pSB=J(8,new V3()),pEF=J(9,new V3()),pEB=J(10,new V3()),pHF=J(11,new V3()),pHB=J(12,new V3());
 // 肩膀軸線（作為軀幹橫向參考）
 const shAxis=va.subVectors(pSF,pSB);
 if(shAxis.lengthSq()<1e-5)shAxis.set(0,0,-1);else shAxis.normalize();
 const shMid=vb.addVectors(pSF,pSB).multiplyScalar(.5);
 // 1–4. 上衣、褲子與手臂：整片曲面跟著骨骼變形
 poseBody([pFF,pFB,pKF,pKB,pHip,pCh,pHd,pSF,pSB,pEF,pEB,pHF,pHB],shMid,shAxis);
 // 5. 平滑短頸部（自然人體比例）
 const nkBot=_p0.copy(shMid).lerp(pHd,.36);
 const nkMid=_p1.copy(nkBot).lerp(pHd,.55);
 updateSplineLoft(sk.neck,nkBot,nkMid,pHd,f=>lerp(.088,.074,f),shAxis,0,1);
 // 6. 滑板鞋定位與方向（貼合板面）
 const rs=m.hz;
 sk.shoes[0].position.set(pFF.x,pFF.y-.005,pFF.z);sk.shoes[0].rotation.set(0,-PI*lerp(.38,.2,rs),0,'YXZ');
 sk.shoes[1].position.set(pFB.x,pFB.y-.005,pFB.z);sk.shoes[1].rotation.set(-.45*rs,-PI*lerp(.46,.26,rs),0,'YXZ'); // 競速時後腳跟抬起
 // 7. 下坡手套沿前臂方向定位
 const orientGlove=(glv,pE,pH)=>{
  glv.position.copy(pH);
  vd.subVectors(pH,pE);
  if(vd.lengthSq()>1e-5){
   vd.normalize();
   glv.quaternion.setFromUnitVectors(new V3(0,0,-1),vd);
  }
 };
 orientGlove(sk.gloves[0],pEF,pHF);
 orientGlove(sk.gloves[1],pEB,pHB);
 // 8. 頭部與安全帽
 sk.head.position.set(pHd.x,pHd.y+.012,pHd.z);sk.head.position.lerp(shMid,.1);
}

/* ---------- 粒子與胎痕 ---------- */
const PN=160;let pt,pi=0,mk,mi=0,mPrev=[null,null];const PP=[];
function fxInit(){const g=new T.BufferGeometry();for(const[n,k]of[['position',3],['c',4],['z',1]])g.setAttribute(n,new T.BufferAttribute(new Float32Array(PN*k),k).setUsage(T.DynamicDrawUsage));
 pt=new T.Points(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:800}},vertexShader:'attribute vec4 c;attribute float z;uniform float h;varying vec4 v;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(z*h/-p.z,160.);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d)*v.a;if(a<.01)discard;gl_FragColor=vec4(v.rgb,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
 pt.frustumCulled=false;scene.add(pt);for(let i=0;i<PN;i++)PP.push({l:0});
 const m=new T.BufferGeometry(),N=260,ix=[];m.setAttribute('position',new T.BufferAttribute(new Float32Array(N*12),3).setUsage(T.DynamicDrawUsage));for(let i=0;i<N;i++)ix.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2);m.setIndex(ix);mk=new T.Mesh(m,new T.MeshBasicMaterial({color:'#17161a',transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));mk.frustumCulled=false;mk.N=N;mk.renderOrder=1;scene.add(mk)}
function puff(p,v,c,z,l,gr=0){const o=PP[pi=(pi+1)%PN];Object.assign(o,{x:p.x,y:p.y,z:p.z,vx:v[0],vy:v[1],vz:v[2],c,s:z,l,L:l,gr})}
function fx(dt){const g=pt.geometry.attributes;PP.forEach((o,i)=>{if(o.l>0){o.l-=dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;o.vy-=o.gr*dt;const t=max(o.l/o.L,0);g.position.setXYZ(i,o.x,o.y,o.z);g.c.setXYZW(i,o.c[0],o.c[1],o.c[2],o.c[3]*t);g.z.setX(i,o.gr?o.s:o.s*(2.4-1.4*t))}else g.c.setW(i,0)});g.position.needsUpdate=g.c.needsUpdate=g.z.needsUpdate=true}
function mark(w,p,rx,rz){const a=[p.x-rx*.04,p.y+.025,p.z-rz*.04,p.x+rx*.04,p.y+.025,p.z+rz*.04],o=mPrev[w];if(o){const q=mk.geometry.attributes.position;q.array.set([...o,...a],mi*12);q.needsUpdate=true;mi=(mi+1)%mk.N}mPrev[w]=a}

/* ---------- 場景 ---------- */
function roadTextures(){
 const S=512,N=S*S,r=rng(2026);
 const ht=new Float32Array(N);
 const albedo=new Uint8Array(N*4),norm=new Uint8Array(N*4),rough=new Uint8Array(N*4);
 // 可無縫平鋪的週期性雜訊，讓 1.92m 細微柏油顆粒完全無接縫
 const pNoise=(x,y,p)=>{const fx=x/S*p,fy=y/S*p,ix=floor(fx),iy=floor(fy),u=fx-ix,v=fy-iy;
  const su=u*u*(3-2*u),sv=v*v*(3-2*v),x0=((ix%p)+p)%p,x1=(x0+1)%p,y0=((iy%p)+p)%p,y1=(y0+1)%p;
  return lerp(lerp(h2(x0,y0),h2(x1,y0),su),lerp(h2(x0,y1),h2(x1,y1),su),sv)};
 for(let y=0;y<S;y++){
  for(let x=0;x<S;x++){
   const i=y*S+x;
   // 降低低頻起伏權重，避免路面看起來像皺掉的紙；以高頻細顆粒為主
   const n1=pNoise(x,y,16),n2=pNoise(x,y,32),n3=pNoise(x,y,64),n4=pNoise(x,y,128),g=h2(x,y);
   ht[i]=n1*.04+n2*.07+n3*.17+n4*.28+g*.44;
  }
 }
 // 撒上更細緻均勻的骨材石粒（深玄武岩與微亮石英砂）
 for(let k=0;k<34000;k++){
  const cx=r()*S,cy=r()*S,rad=.32+r()*.68,rx=rad*(.8+r()*.4),ry=rad*(.8+r()*.4);
  const dark=r()<.52,dv=dark?-(.08+r()*.12):(.07+r()*.11);
  const x0=floor(cx-rx),x1=floor(cx+rx),y0=floor(cy-ry),y1=floor(cy+ry);
  for(let yy=y0;yy<=y1;yy++){
   const wy=((yy%S)+S)%S,dy=(yy-cy)/ry;
   for(let xx=x0;xx<=x1;xx++){
    const dx=(xx-cx)/rx,d2=dx*dx+dy*dy;
    if(d2>1)continue;
    const wx=((xx%S)+S)%S,idx=wy*S+wx;
    ht[idx]=clamp(ht[idx]+dv*(1-d2)*.42,0,1);
   }
  }
 }
 // 由高度場寫入中深灰柏油色彩、平緩細法線與粗糙度
 for(let y=0;y<S;y++){
  const ym=(y-1+S)%S,yp=(y+1)%S;
  for(let x=0;x<S;x++){
   const xm=(x-1+S)%S,xp=(x+1)%S,i=y*S+x,p=i*4;
   const h=ht[i],grain=h2(x+317,y+911)-.5;
   // 中深灰柏油基準色（早晨不發白，且保持明顯亮於人物影子）
   const lum=clamp(96+(h-.5)*34+grain*10,62,134);
   const warm=(pNoise(x,y,24)-.5)*5+(h-.5)*4;
   albedo[p]=clamp(lum+warm*.4+1,0,255);
   albedo[p+1]=clamp(lum+warm*.15+.5,0,255);
   albedo[p+2]=clamp(lum-warm*.35+1,0,255);
   albedo[p+3]=255;
   // 柔和切線空間法線，避免低角度陽光下呈現粗糙皺紙感
   const dx=(ht[y*S+xm]-ht[y*S+xp])*1.35;
   const dy=(ht[ym*S+x]-ht[yp*S+x])*1.35;
   const il=1/sqrt(dx*dx+dy*dy+1);
   norm[p]=clamp((dx*il*.5+.5)*255,0,255);
   norm[p+1]=clamp((dy*il*.5+.5)*255,0,255);
   norm[p+2]=clamp((il*.5+.5)*255,0,255);
   norm[p+3]=255;
   // 粗糙度：突出的礦物顆粒略微光滑（~0.68），膠結縫隙粗糙霧面（~0.96）
   const rg=clamp((.93-(h-.35)*.22+grain*.05)*255,175,246);
   rough[p]=rough[p+1]=rough[p+2]=rg;rough[p+3]=255;
  }
 }
 const mkTex=(data,srgb)=>{
  const t=new T.DataTexture(data,S,S,T.RGBAFormat);
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(TUNE.roadTileU,TUNE.roadTileV);
  t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;
  t.anisotropy=min(8,ren.capabilities.getMaxAnisotropy());
  t.needsUpdate=true;
  return t;
 };
 return{map:mkTex(albedo,true),normalMap:mkTex(norm,false),roughnessMap:mkTex(rough,false)};
}
function makeRoadMat(){
 const tx=roadTextures();
 const m=new T.MeshStandardMaterial({
  color:'#ffffff',
  map:tx.map,
  normalMap:tx.normalMap,
  normalScale:new T.Vector2(TUNE.roadNormalScale,TUNE.roadNormalScale),
  roughnessMap:tx.roughnessMap,
  roughness:1,
  metalness:0
 });
 m.userData.textures=tx;
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,fu,{uHor:U.hor,uTop:U.top,uWet:U.wet,uSheen:{value:TUNE.roadSheenAmt},uPatchCh:{value:TUNE.roadPatchChance},uCrackCh:{value:TUNE.roadCrackChance},uWear:{value:TUNE.roadWearAmt}});
  sh.vertexShader='attribute float aC;attribute float aD;varying float vC;varying float vD;varying vec3 vWp;varying vec2 vRoadUv;\n'+sh.vertexShader
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvRoadUv=uv;vC=aC;vD=aD;')
   .replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
  const roadFn=`varying float vC;varying float vD;uniform vec3 uHor,uTop;uniform float uWet,uSheen,uPatchCh,uCrackCh,uWear;varying vec2 vRoadUv;
   float rSegD(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.);return length(pa-ba*h);}
   void evalPatch(float u,float s,float cellLen,float seedOff,inout float pAmt,inout float pTone,inout float pSeam){
    float cid=floor(s/cellLen);
    if(hs(vec2(cid,seedOff))>uPatchCh)return;
    float cs=s-cid*cellLen;
    float u0=lerp(.12,.86,hs(vec2(cid,seedOff+3.1)));
    float hw=lerp(.07,.22,hs(vec2(cid,seedOff+7.3)));
    float hl=lerp(1.5,min(4.8,cellLen*.32),hs(vec2(cid,seedOff+17.9)));
    float s0=lerp(hl+.6,cellLen-hl-.6,hs(vec2(cid,seedOff+11.7)));
    float warp=(ns(vec2(s*.65+seedOff,u*9.5))-.5)*.004;
    float du=abs(u-u0+warp)-hw;
    float ds=(abs(cs-s0)-hl)*.104;
    float d=max(du,ds);
    float inside=1.-smoothstep(-.005,.003,d);
    float seam=(1.-smoothstep(0.,.0065,abs(d)))*step(-.012,d);
    pAmt=max(pAmt,inside);
    pTone=mix(pTone,lerp(.68,.84,hs(vec2(cid,seedOff+23.3))),inside);
    pSeam=max(pSeam,seam);
   }
   void evalCrack(float u,float s,float cellLen,float seedOff,float dist,inout float cCore,inout float cHalo){
    float cid=floor(s/cellLen);
    if(hs(vec2(cid,seedOff))>uCrackCh)return;
    float cs=s-cid*cellLen;
    float uw=u*9.6;
    float x0=lerp(.8,8.8,hs(vec2(cid,seedOff+2.3)));
    float y0=lerp(1.2,cellLen*.45,hs(vec2(cid,seedOff+5.7)));
    float x1=clamp(x0+lerp(-2.2,2.2,hs(vec2(cid,seedOff+13.1))),.6,9.);
    float y1=min(cellLen-1.,y0+lerp(1.8,5.8,hs(vec2(cid,seedOff+19.4))));
    vec2 wp=vec2(uw+(ns(vec2(cs*1.1+seedOff,uw*1.4))-.5)*.28+(ns(vec2(cs*3.4,uw*4.2+seedOff))-.5)*.04,cs);
    float d=rSegD(wp,vec2(x0,y0),vec2(x1,y1));
    float w=lerp(.024,.052,clamp(dist/45.,0.,1.));
    float fade=1.-smoothstep(34.,78.,dist);
    cCore=max(cCore,(1.-smoothstep(w*.5,w*1.35,d))*fade);
    cHalo=max(cHalo,(1.-smoothstep(w,w*3.2,d))*fade);
   }`;
  const helper=FOG+NOI+roadFn.replace(/lerp/g,'mix')+'\n';
  sh.fragmentShader=helper+sh.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float _rU=vRoadUv.x;float _rS=vRoadUv.y*16.;
    float _isOpp=step(1.5,vD),_oppA=clamp(vD-2.,0.,1.),_pS=_rS+_isOpp*137.;
    float _rDist=length(vWp-cameraPosition);
    // 胎壓拋光輪跡（雙車道微幅擺動，低角度陽光會呈現柔和反光帶）
    float _wShift=sin(_pS*.045)*.012;
    float _tk=exp(-pow((_rU-_wShift-.21)/.058,2.))+exp(-pow((_rU-_wShift-.37)/.058,2.))+exp(-pow((_rU+_wShift-.63)/.058,2.))+exp(-pow((_rU+_wShift-.80)/.058,2.));
    _tk=clamp(_tk,0.,1.);
    // 非重複柏油補丁與不規則裂縫（兩種不相干的週期避免 16 公尺重複）
    float _pAmt=0.,_pTone=.78,_pSeam=0.;
    evalPatch(_rU,_pS,19.3,41.,_pAmt,_pTone,_pSeam);
    evalPatch(_rU,_pS,31.7,97.,_pAmt,_pTone,_pSeam);
    float _cCore=0.,_cHalo=0.;
    evalCrack(_rU,_pS,14.7,63.,_rDist,_cCore,_cHalo);
    evalCrack(_rU,_pS,25.1,131.,_rDist,_cCore,_cHalo);
    // 道路大尺度自然風化變化
    float _macro=ns(vec2(_rU*2.7,_pS*.042))*.62+ns(vec2(_rU*6.4,_pS*.14+13.))*.38;
    float _aa=clamp(.0011+_rDist*.00013,.0011,.0065);
    // 雙黃線、分向白虛線（線長 4m、間隔 6m）、漸變連續白線與兩側白邊線
    // 槽化路段雙黃線往外張開，中間填斜紋，線上嵌貓眼；黃白線嚴格分段絕不重疊
    // 四車道路段：雙黃線在兩條路面的交界（x=-4.8），漸變段斜斜移回路中央
    float _da=mix(vD,_oppA,_isOpp),_yx=_isOpp>.5?.5-.5*_da+(1.-_rU)*_da*${(TUNE.divShift/9.6).toFixed(4)}:abs(_rU-.5+.5*_da);
    float _cx=abs(_rU-.5),_c0=mix(.0127,.037,vC);
    float _yMask=smoothstep(_c0-.0071-_aa,_c0-.0071+_aa,_yx)-smoothstep(_c0+.0071-_aa,_c0+.0071+_aa,_yx);
    float _hb=abs(fract(_rS/.75+(_rU-.5)*9.)-.5)*2.,_ha=clamp(fwidth(_rS)/.75*2.,.02,1.);
    float _hat=smoothstep(.62-_ha,.62+_ha,_hb)*step(_cx,_c0)*smoothstep(.45,.75,vC);
    _yMask=clamp(max(_yMask,_hat),0.,1.);
    float _wL=(smoothstep(.0455-_aa,.0455+_aa,_rU)-smoothstep(.0625-_aa,.0625+_aa,_rU));
    float _wR=(smoothstep(.9375-_aa,.9375+_aa,_rU)-smoothstep(.9545-_aa,.9545+_aa,_rU));
    float _dPer=${(TUNE.divDashLen+TUNE.divDashGap).toFixed(1)},_dLen=${TUNE.divDashLen.toFixed(1)};
    float _dMod=mod(_rS,_dPer),_dAA=clamp(fwidth(_rS)*.75,.03,.32);
    float _dash=smoothstep(0.,_dAA,_dMod)*(1.-smoothstep(_dLen-_dAA,_dLen,_dMod));
    float _wC=1.-smoothstep(.0078-_aa,.0078+_aa,_cx);
    float _useYellow=mix(1.,smoothstep(.01,.05,_oppA),_isOpp);
    _yMask*=_useYellow;
    float _wMask,_wLVis=1.;
    if(_isOpp>.5){
     float _edgeL=smoothstep(.04,.14,_oppA);
     float _cVis=smoothstep(.64,.82,_oppA);
     _wMask=clamp(_wL*_edgeL+_wC*_dash*_cVis,0.,1.);
    }else{
     _wLVis=1.-smoothstep(.02,.14,vD);
     float _isSolid=step(.50,vD)*(1.-step(.80,vD));
     float _isDash=step(.80,vD);
     float _wCenter=_wC*max(_isSolid,_isDash*_dash);
     _wMask=clamp(_wL*_wLVis+_wR+_wCenter,0.,1.);
    }
    float _chip=ns(vec2(_pS*1.85,_rU*68.))*.58+ns(vec2(_pS*6.8,_rU*155.))*.42;
    float _fade=mix(.82,1.,ns(vec2(_pS*.09,_rU*4.)));
    float _paintKeep=clamp(smoothstep(.12*_fade,.42,mix(1.,_chip,uWear))*.86+.14,0.,1.);
    // 路肩砂塵帶（漸變段對向路面併入處不畫內部砂塵接縫）
    float _uEdge=_isOpp>.5?_rU:min(mix(_rU,1.,1.-_wLVis),1.-_rU);
    float _edgeGrit=(1.-smoothstep(.022,.052,_uEdge))*mix(1.,smoothstep(.05,.25,_oppA),_isOpp);
    // 套用色彩到線性空間 diffuseColor.rgb
    diffuseColor.rgb*=mix(.90,1.08,_macro);
    diffuseColor.rgb*=mix(1.,.82,_tk);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*_pTone,_pAmt*.9);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.012,.015),max(_pSeam*.76,_cCore*.92));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.105,.085),_edgeGrit*.45);
    diffuseColor.rgb*=1.+_cHalo*.07*(1.-_cCore);
    // 黃白線線性色（#eeb21e 與 #ebe8df 轉線性）
    vec3 _yCol=vec3(.86,.46,.016);
    vec3 _wCol=vec3(.82,.80,.74);
    diffuseColor.rgb=mix(diffuseColor.rgb,_yCol,_yMask*_paintKeep*.96);
    float _cat=(1.-smoothstep(.0045,.0065,abs(_cx-_c0)))*(1.-smoothstep(.045,.07,abs(fract(_rS/3.)-.5)*3.))*(1.-smoothstep(25.,45.,_rDist))*_useYellow;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.03,.028),_cat*vC*.85);
    diffuseColor.rgb=mix(diffuseColor.rgb,_wCol,_wMask*_paintKeep*.94);
    // 粗糙度調製：保留柔和緞面反光，避免日出時段死白過曝
    roughnessFactor=clamp(roughnessFactor+(_macro-.5)*.10,0.62,0.96);
    roughnessFactor=mix(roughnessFactor,.66,_tk*.68);
    roughnessFactor=mix(roughnessFactor,.58,_pAmt*.7);
    roughnessFactor=mix(roughnessFactor,.38,max(_pSeam*.8,_cCore*.9));
    roughnessFactor=mix(roughnessFactor,.58,max(_yMask,_wMask)*_paintKeep*.65);
    roughnessFactor=mix(roughnessFactor,.95,_edgeGrit*.85);
    // 雨天：路面變深、變亮滑，低窪處積出水膜
    float _pool=smoothstep(.46,.8,ns(vec2(_rU*7.,_pS*.33))*.7+ns(vec2(_rU*19.,_pS*1.1))*.3+_tk*.1)*uWet;
    diffuseColor.rgb*=1.-uWet*.42-_pool*.18;
    roughnessFactor=mix(roughnessFactor,.46,uWet*.75);
    roughnessFactor=mix(roughnessFactor,.12,_pool*.8);`)
   .replace('#include <opaque_fragment>',`vec3 dd=vWp-cameraPosition;float ll=length(dd);dd/=ll;
    // 低角度陽光與天空柔和掠射反光（搭配 PBR 漫反射與 GGX，不致整片發白）
    float _ndv=clamp(-dd.y,0.,1.);
    float _fres=pow(1.-_ndv,4.);
    float _smK=clamp(1.-roughnessFactor,0.,1.);
    vec3 _ref=normalize(vec3(dd.x,max(-dd.y,.045),dd.z));
    float _sunA=max(dot(_ref,uSun),0.);
    vec3 _sheenC=mix(uHor,uSunC,pow(_sunA,5.)*.75+.15);
    float _glint=pow(_sunA,34.)*(.12+_smK*.58)+pow(_sunA,110.)*_smK*.75;
    outgoingLight+=_sheenC*_fres*(.022+_smK*uSheen)+uSunC*_glint*.055;
    if(uWet>.01){
     float _rip=(ns(vWp.xz*9.+vec2(0.,uT*7.))-.5)*(1.-smoothstep(8.,40.,ll));
     vec3 _wr=mix(uHor,uTop,clamp(-dd.y*1.6+_rip*.5,0.,1.));
     outgoingLight+=_wr*(pow(1.-_ndv,3.)*(.16+_pool*.5)+_pool*(.03+max(_rip,0.)*.2))*uWet;
    }
    outgoingLight=haze(outgoingLight,dd,ll);
    #include <opaque_fragment>`);
 };
 m.customProgramCacheKey=()=>'road_pbr_v5';
 return m;
}
const SKY=`uniform vec3 uTop,uHor,uSun,uSunC;vec3 sky(vec3 d){float y=max(d.y,0.);float s=max(dot(d,uSun),0.);vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.62,y),.62));c=mix(c,uSunC*1.15,pow(s,6.)*.42*(1.-y));c+=uSunC*(pow(s,48.)*.5);return c;}`;
// 陰影方框邊緣淡出：three 預設在框邊一刀切，樹影會整條突然冒出來
function softShadowEdge(){
 const k='shadowmap_pars_fragment',a='return shadow;',c=T.ShaderChunk[k],i=c.indexOf(a);
 if(i<0||c.includes('dhEdge'))return;
 T.ShaderChunk[k]=c.slice(0,i)+`vec3 dhEdge=abs(shadowCoord.xyz*2.-1.);return mix(shadow,1.,smoothstep(${TUNE.shadowFade.toFixed(3)},.98,max(dhEdge.x,max(dhEdge.y,dhEdge.z))));`+c.slice(i+a.length);
}
function world(){softShadowEdge();
 scene=new T.Scene();cam=new T.PerspectiveCamera(68,1,.12,6000);
 M.world=lit({vertexColors:true,side:T.DoubleSide},true);M.terrain=makeTerrainMat();M.surf=makeSurfMat();M.obj=lit({vertexColors:true,side:T.DoubleSide});M.road=makeRoadMat();
 sunL=new T.DirectionalLight('#fff',3);sunL.castShadow=true;sunL.shadow.mapSize.set(TUNE.shadowMap,TUNE.shadowMap);const c=sunL.shadow.camera;c.left=c.bottom=-TUNE.shadowHalf;c.right=c.top=TUNE.shadowHalf;c.near=1;c.far=TUNE.shadowDist*2;sunL.shadow.bias=TUNE.wallShadowBias*189/(c.far-c.near);sunL.shadow.normalBias=TUNE.wallShadowNormBias;scene.add(sunL,sunL.target);
 hemi=new T.HemisphereLight('#fff','#888',2);scene.add(hemi);
 const u={uTop:U.top,uHor:U.hor,uSun:U.sun,uSunC:U.sunC,uT:U.t,uFogA:U.fogA,uFogB:U.fogB,uDen:U.den,uDeep:U.deep,uTurq:U.turq,uGray:U.gray,uSea:U.sea,uSeaZ:U.seaZ,uSeaSlope:U.seaSlope};
 skyM=new T.Mesh(new T.SphereGeometry(4500,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:SKY+NOI+`varying vec3 d;uniform float uT,uGray;uniform vec3 uFogA,uFogB;
  void main(){vec3 v=normalize(d);vec3 c=sky(v);if(v.y>.01){vec2 p=v.xz/(v.y+.16)*vec2(1.1,2.);p.x+=uT*.006;float n=ns(p*1.3)*.5+ns(p*2.9+7.)*.27+ns(p*6.1)*.15+ns(p*13.)*.08;float m=smoothstep(.5,.78,n)*smoothstep(.01,.14,v.y);float s=max(dot(v,uSun),0.);vec3 k=mix(mix(uFogA,vec3(1.),.35),uSunC*1.5,.25+.65*pow(s,3.));k=mix(k,uFogA*.8,smoothstep(.68,.95,n)*.5);c=mix(c,k,m*.8);}
  float s=dot(v,uSun);c+=uSunC*smoothstep(.99905,.9994,s)*5.*(1.-uGray);
  // 陰雨與濃霧：整片天空往霧色收斂，地平線與遠景才接得起來
  float ov=ns(v.xz/(max(v.y,0.)+.3)*2.2+uT*.01);
  c=mix(c,mix(mix(uFogA,uFogB,pow(max(dot(normalize(v*vec3(1.,.6,1.)),uSun),0.),3.)),uTop*(.75+.5*ov),smoothstep(.02,.7,v.y)*.75),uGray);gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`}));skyM.renderOrder=-2;skyM.frustumCulled=false;scene.add(skyM);
 // 同心圓海面網格：讓遠方海面沿下坡柔和貼合，貼海路段不會淹過前方路面與田地
 const sg=new T.BufferGeometry();
 {
  const rads=[0,60,140,260,420,640,950,1600,4400],N=64,pos=[0,0,0],idx=[];
  for(let ri=1;ri<rads.length;ri++){const rad=rads[ri];for(let j=0;j<N;j++){const a=j/N*PI*2;pos.push(cos(a)*rad,0,sin(a)*rad)}}
  for(let j=0;j<N;j++){const b=1+j,c=1+(j+1)%N;idx.push(0,c,b)}
  for(let ri=1;ri<rads.length-1;ri++){const r0=1+(ri-1)*N,r1=1+ri*N;for(let j=0;j<N;j++){const j2=(j+1)%N;idx.push(r0+j,r0+j2,r1+j2,r0+j,r1+j2,r1+j)}}
  sg.setAttribute('position',new T.Float32BufferAttribute(pos,3));sg.setIndex(idx);
 }
 seaM=new T.Mesh(sg,new T.ShaderMaterial({uniforms:u,vertexShader:'varying vec3 w;uniform float uSea,uSeaZ,uSeaSlope;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y=uSea+uSeaSlope*clamp(uSeaZ-p.z,-120.,680.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:SKY+NOI+`varying vec3 w;uniform float uT,uDen;uniform vec3 uDeep,uTurq,uFogA,uFogB;uniform float uGray;
  float hgt(vec2 p){return ns(p*.09+vec2(uT*.22,uT*.1))*2.2+ns(p*.31-vec2(uT*.3,-uT*.2))*.8+ns(p*1.1+uT*.7)*.24;}
  void main(){vec3 d=w-cameraPosition;float l=length(d);d/=l;vec2 p=w.xz;float e=.35+l*.006;float h=hgt(p);float a=1./(1.+l*.0045);vec3 n=normalize(vec3((h-hgt(p+vec2(e,0.)))/e*a,1.6,(h-hgt(p+vec2(0.,e)))/e*a));
  float f=.03+.97*pow(1.-max(dot(-d,n),0.),5.);f=min(f,.72);vec3 r=reflect(d,n);r.y=abs(r.y);vec3 b=mix(uTurq,uDeep,smoothstep(30.,330.,l+ns(p*.02)*120.-40.));b*=.75+.25*h/3.;vec3 c=mix(b,sky(r)*.95,f);
  float s=max(dot(r,uSun),0.);c+=uSunC*(pow(s,260.)*7.+pow(s,30.)*.38);
  // 稀疏海面浪紋與浪尖碎沫（泡沫集中在岸線、礁石與消波塊，讓近岸藍綠水面清楚可見）
  float swell=sin(dot(p,vec2(.16,-.06))-uT*1.65+ns(p*.06)*5.5)*.5+.5;
  float lacy=ns(p*.48+vec2(uT*.30,-uT*.18))*.6+ns(p*1.35-uT*.40)*.4;
  float nearS=exp(-l*.009)*smoothstep(.82,.98,swell*.62+lacy*.45);
  float cap=smoothstep(2.6,3.05,h+ns(p*.72)*.34)*exp(-l*.005);
  vec3 foamC=mix(vec3(.82,.90,.94),uSunC*.62+vec3(.55),.38);
  c=mix(c,foamC,clamp(cap*${TUNE.seaCapFoamAmt.toFixed(2)}+nearS*${TUNE.seaNearFoamAmt.toFixed(2)},0.,.52));
  float g=1.-exp(-pow(l*uDen*.22,1.6));vec3 hz=normalize(vec3(d.x,.012,d.z));c=mix(c,mix(sky(hz),uFogB,pow(max(dot(hz,uSun),0.),6.)*.3),g*.8);c=mix(c,mix(uFogA,uFogB,pow(max(dot(normalize(d*vec3(1.,.6,1.)),uSun),0.),3.)),uGray*(1.-exp(-pow(l*uDen,1.7))));gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`}));seaM.frustumCulled=false;scene.add(seaM);
 // 遠方海岸山脈層層剪影
 ridges=[0,1,2].map(q=>{const D=[1100,1700,2600][q],p=[],ix=[],N=90,r=q*31;for(let i=0;i<=N;i++){const a=lerp(-.02-.05*q,2.6,i/N),e=sm(0,.35+.1*q,i/N),y=(noise(i*.16+r,q)*.6+noise(i*.45+r,q+5)*.28+noise(i*1.3,q+9)*.12)*[250,430,760][q]*e;p.push(sin(a)*D,-60,-cos(a)*D,sin(a)*D,y+(e>0?4:0),-cos(a)*D);if(i<N){const b=i*2;ix.push(b,b+1,b+3,b,b+3,b+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));m.frustumCulled=false;scene.add(m);return m});
 {const p=[],ix=[],N=30;for(let i=0;i<=N;i++){const t=i/N,x=(t-.5)*620,y=sm(0,.25,t)*sm(1,.65,t)*(62+45*noise(t*5,3)+40*exp(-Math.pow((t-.42)*7,2)));p.push(x,-60,0,x,y,0);if(i<N){const b=i*2;ix.push(b,b+1,b+3,b,b+3,b+2)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);isle=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));isle.frustumCulled=false;scene.add(isle)}
 for(let i=0;i<4;i++){const g=new Geo();g.box(idf,0,-.6,0,3,2.2,12,K.white,1.25,1.12);g.box(idf,0,1.6,0,3.7,.3,13.2,K.blue);g.box(idf,0,1.8,2,2.6,2.6,3.4,K.white);g.box(idf,0,2.8,.28,2.3,.9,.1,K.glass);g.cyl(idf,0,4,3,.1,.06,4.5,5,K.post);for(let u=-3;u<4;u++)g.blob(idf,u%2?1.4:-1.4,2.6,-u*1.4-1,.32,.4,.32,[2.6,2.2,1.4],0,0);const m=new T.Mesh(g.make(),M.obj);m.userData={dx:-150-i*95,dz:i*260,v:2+i*.7,r:i};m.scale.setScalar(1.5);scene.add(m);boats.push(m)}
 const gc=document.createElement('canvas');gc.width=gc.height=128;const q=gc.getContext('2d'),gr=q.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'#fff');gr.addColorStop(.18,'#fff8');gr.addColorStop(.5,'#fff2');gr.addColorStop(1,'#fff0');q.fillStyle=gr;q.fillRect(0,0,128,128);glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(gc),blending:T.AdditiveBlending,depthTest:false,depthWrite:false,transparent:true}));glow.scale.setScalar(70);glow.renderOrder=9;scene.add(glow);
 vehicles();initHazards();plantSys.init();propSys.init();lmSys.init();vilSys.init();rbSys.init();workSys.init();skater();fxInit();initRain();initPosts()}
const tc=new T.Color();
/* ---------- 隨機天氣：每局重新安排下雨、起霧、雨霧路段 ---------- */
const WX={rain:0,fog:0,segs:[],force:null,said:null,shed:0},WXC={rTop:new T.Color('#5d6b78'),rHor:new T.Color('#9ba7ae'),rFog:new T.Color('#8f9ca4'),fTop:new T.Color('#aab6bd'),fFog:new T.Color('#c3ccd0'),deep:new T.Color('#34515f'),turq:new T.Color('#55757c')};
let rainM=null,lampP=null;
function planWeather(auto){
 WX.segs=[];WX.rain=WX.fog=WX.shed=0;WX.said=null;if(auto)return;
 let s=runOff+TUNE.wxStartS+Math.random()*500;
 while(s<runOff+60000){
  const r=Math.random(),k=lerp(.65,1,Math.random()),b=s+lerp(TUNE.wxLenMin,TUNE.wxLenMax,Math.random());
  WX.segs.push({a:s,b,rain:r<.42||r>.8?k:0,fog:r>=.42?(r>.8?k*.6:k):0});
  s=b+lerp(TUNE.wxClearMin,TUNE.wxClearMax,Math.random());
 }
}
function weatherAt(s){
 let rain=0,fog=0;
 for(const w of WX.segs){if(w.a>s)break;if(w.b<s)continue;const e=sm(w.a,w.a+TUNE.wxFade,s)*sm(w.b,w.b-TUNE.wxFade,s);rain=w.rain*e;fog=w.fog*e}
 return{rain,fog};
}
function updateWeather(dt){
 const w=WX.force||weatherAt(G.s);WX.rain=w.rain;WX.fog=w.fog;
 const kind=w.rain>.3?(w.fog>.25?'雨霧':'下雨了'):w.fog>.3?'起霧了':null;
 if(kind!==WX.said&&popT<=0&&!G.auto&&!G.dead){
  if(kind)pop(kind,w.rain>.3?'路面濕滑':'視線變差');else if(w.rain<.05&&w.fog<.05)pop('放晴了','');else return;
  WX.said=kind;
 }
}
function applyWeather(){
 const r=WX.rain,f=WX.fog,V=U,g=max(r*.9,f);
 V.den.value=lerp(lerp(1/330,1/190,r),TUNE.fogDensity,f*f*.6+f*.4);
 V.gray.value=clamp(g*1.05,0,1);
 V.top.value.lerp(WXC.rTop,r*.85).lerp(WXC.fTop,f*.8);
 V.hor.value.lerp(WXC.rHor,r*.85).lerp(WXC.fFog,f*.85);
 V.fogA.value.lerp(WXC.rFog,r*.85).lerp(WXC.fFog,f*.75);
 V.fogB.value.lerp(tc.copy(V.fogA.value),g*.85);
 V.sunC.value.lerp(WXC.rHor,g*.7).multiplyScalar(1-g*.72);
 V.deep.value.lerp(WXC.deep,g*.8);V.turq.value.lerp(WXC.turq,g*.75);
 sunL.intensity*=(1-r*.86)*(1-f*.65)*lerp(1,TUNE.tunnelSunDim,WX.shed);
 hemi.color.lerp(WXC.fFog,g*.6);hemi.groundColor.lerp(WXC.rFog,g*.5);hemi.intensity*=(1+g*.12)*lerp(1,TUNE.tunnelHemiBoost,WX.shed);
 const far=g<.72;ridges.forEach(m=>m.visible=far);isle.visible=far;for(const b of boats)b.visible=far;
}
// 雨絲：固定在鏡頭周圍的方塊內循環，一次繪製；隨板速往後斜
function initRain(){
 const N=1700,p=[],o=[],ix=[];
 for(let i=0;i<N;i++){const a=Math.random(),b=Math.random(),c=Math.random(),k=Math.random();for(const[x,y]of[[-1,0],[1,0],[1,1],[-1,1]]){p.push(a,b,c);o.push(x,y,k)}ix.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aO',new T.Float32BufferAttribute(o,3));g.setIndex(ix);
 rainM=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uOff:{value:new V3()},uVel:{value:new V3()},uAmt:{value:0},uC:{value:new T.Color()}},
  vertexShader:`attribute vec3 aO;uniform vec3 uOff,uVel;uniform float uAmt;varying float vA;
  void main(){vec3 B=vec3(18.,12.,24.);vec3 q=(fract(position-uOff/B)-.5)*B;vec3 a=cameraPosition+q,b=a-uVel*(.016+.012*aO.z);
   vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.);vec2 d=vb.xy/max(-vb.z,.1)-va.xy/max(-va.z,.1);d=length(d)>1e-5?normalize(d):vec2(0.,1.);
   vec4 v=mix(va,vb,aO.y);v.xy+=vec2(-d.y,d.x)*aO.x*(.0022+.00075*-va.z);
   vA=step(aO.z,uAmt*.9+.1)*smoothstep(1.1,2.6,-va.z)*smoothstep(1.,1.6,-vb.z)*(1.-smoothstep(8.,12.,length(q)))*(.35+.65*aO.y);
   gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform vec3 uC;uniform float uAmt;varying float vA;void main(){if(vA<.01)discard;gl_FragColor=vec4(uC,vA*.5*min(1.,uAmt*2.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`}));
 rainM.frustumCulled=false;rainM.visible=false;rainM.renderOrder=6;scene.add(rainM);
 // 雨霧中的車燈光暈：對向白、同向紅
 const LN=64,lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(new Float32Array(LN*3),3).setUsage(T.DynamicDrawUsage));lg.setAttribute('color',new T.BufferAttribute(new Float32Array(LN*3),3).setUsage(T.DynamicDrawUsage));
 lampP=new T.Points(lg,new T.PointsMaterial({map:glow.material.map,size:1.5,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:true,fog:false}));
 lampP.frustumCulled=false;lampP.visible=false;lampP.renderOrder=5;scene.add(lampP);
}
/* ---------- 中央黃色立竿：可彎曲，被撞會倒再彈回 ---------- */
let postM=null;const postBend=new Map(),PO=new T.Object3D();
function initPosts(){
 const g=new Geo(),yl=col('#f2a20f');
 g.cyl(idf,0,0,0,.12,.1,.05,10,K.blk);g.cyl(idf,0,.05,0,.052,.052,.7,10,yl);g.cyl(idf,0,.75,0,.052,.03,.03,10,yl);
 for(const y of[.42,.58])g.cyl(idf,0,y,0,.055,.055,.055,10,mul(yl,1.45));
 g.cyl(idf,0,.24,0,.054,.054,.018,10,mul(yl,.55));
 postM=new T.InstancedMesh(g.make(),M.obj,110);postM.count=0;postM.castShadow=postM.receiveShadow=true;postM.frustumCulled=false;scene.add(postM);
}
function bendPost(s,dir,amt=1){const o=postBend.get(s)||{a:0,v:0};o.dir=dir;o.hold=.12;o.amt=amt;postBend.set(s,o)}
function hitPosts(s0){ // 玩家撞到立竿：減速並晃動，連撞會摔
 const P=TUNE.postGap;
 for(let s=Math.ceil(s0/P)*P;s<=G.s;s+=P){
  if(!postAt(s)||abs(G.x)>.2||(G.air&&G.hopY>.45))continue;
  bendPost(s,1);sfx.hit(900,160,.12,.4);G.shake=max(G.shake,.35);
  if(!safe()){G.v=max(4,G.v*TUNE.postSlow);addWobble(TUNE.postWob,false)}
  if(G.dead)return;
 }
}
function viewPosts(dt){
 const P=TUNE.postGap,a0=Math.ceil((G.s-9)/P)*P;let n=0;
 for(const c of cars){if(c.v===0||c.s-G.s>120||c.s<G.s-9||abs(c.cx??c.x)>c.hw+.06)continue;for(let s=Math.ceil((c.s-c.hl)/P)*P;s<c.s+c.hl;s+=P)if(postAt(s))bendPost(s,Math.sign(c.v))}
 for(let s=a0;s<G.s+230&&n<110;s+=P){
  if(!postAt(s))continue;
  const o=postBend.get(s);let t=0;
  if(o){if(o.hold>0){o.hold-=dt;o.a+=(1.4-o.a)*min(1,dt*30);o.v=0}else{o.v+=(-o.a*95-o.v*7)*min(dt,.03);o.a+=o.v*min(dt,.03);if(abs(o.a)<.01&&abs(o.v)<.05)postBend.delete(s)}t=o.a*o.dir}
  at(s,Q);PO.position.set(Q.x,Q.y+.04,Q.z);PO.rotation.set(-t,-Q.h,0,'YXZ');PO.updateMatrix();postM.setMatrixAt(n++,PO.matrix);
 }
 for(const k of postBend.keys())if(k<G.s-12)postBend.delete(k);
 postM.count=n;postM.visible=n>0;postM.instanceMatrix.needsUpdate=true;
}
function viewWeather(dt,p){
 WX.shed+=((shed(G.s)?1:0)-WX.shed)*(dt?min(1,dt*7):1);
 const r=WX.rain*(1-WX.shed),g=max(WX.rain*.8,WX.fog);
 U.wet.value=clamp(WX.rain*1.4,0,1)*(1-WX.shed*.8);
 rainM.visible=r>.03;
 if(rainM.visible){
  const u=rainM.material.uniforms,vx=sin(p.h)*G.v,vz=-cos(p.h)*G.v;
  u.uVel.value.set(-3.2-vx*.55,-15,1.5-vz*.55);
  WX.fall=((WX.fall||0)+dt)%600;
  u.uOff.value.set(cam.position.x+3.2*WX.fall,cam.position.y+15*WX.fall,cam.position.z-1.5*WX.fall);
  u.uAmt.value=r;u.uC.value.copy(U.hor.value).multiplyScalar(1.25);
  // 板輪與車輪帶起水花
  if(dt&&!G.dead&&G.v>8&&Math.random()<dt*22*r)puff({x:p.x+cos(p.h)*G.x+(Math.random()-.5)*.3,y:p.y+.06+rampH(G.s,G.x),z:p.z+sin(p.h)*G.x},[vx*.45+(Math.random()-.5)*2,.9+Math.random(),vz*.45+(Math.random()-.5)*2],[.75,.82,.88,.32],.16,.4,7);
  if(dt)for(const c of cars){const d=c.s-G.s;if(d<2||d>60||abs(c.spd||0)<4||Math.random()>dt*9*r)continue;at(c.s-Math.sign(c.v)*c.hl,Q);const x=(c.cx??c.x)+(Math.random()-.5)*c.hw*1.6;puff({x:Q.x+cos(Q.h)*x,y:Q.y+.25,z:Q.z+sin(Q.h)*x},[(Math.random()-.5)*1.5,.8+Math.random(),(Math.random()-.5)*1.5],[.72,.78,.83,.2],.7,.7)}
 }
 lampP.visible=g>.12;
 if(lampP.visible){
  const P=lampP.geometry.attributes.position,C=lampP.geometry.attributes.color;let n=0;
  for(const c of cars){
   if(c.k==='rock'||c.k==='rbike'||c.wreck||n>62)continue;const d=c.s-G.s;if(d<-4||d>260)continue;
   const opp=c.v<0,two=c.k==='bike'||c.k==='obike'||isTwo(c.k),I=g*(opp?1:c.braking?1.1:.6)*lerp(1,.35,clamp((d-90)/150,0,1));
   at(c.s-c.hl-.1,Q);
   for(const o of two?[0]:[-c.hw*.68,c.hw*.68]){const x=(c.cx??c.x)+o;P.setXYZ(n,Q.x+cos(Q.h)*x,Q.y+(two?.8:.78),Q.z+sin(Q.h)*x);if(opp)C.setXYZ(n,I,I*.95,I*.8);else C.setXYZ(n,I,I*.1,I*.06);n++}
  }
  lampP.geometry.setDrawRange(0,n);P.needsUpdate=C.needsUpdate=true;
 }
}
function light(s){const t=clamp(s/3000,0,1)+clamp((s-3000)/4200,0,1),i=min(floor(t),1),f=t-i,a=KC[i],b=KC[i+1];
 for(const k of['top','hor','fogA','fogB','sunC','deep','turq'])U[k].value.copy(a[k]).lerp(b[k],f);
 const el=lerp(a.el,b.el,f)*PI/180,az=-.5;U.sun.value.set(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
 sunL.color.copy(U.sunC.value);sunL.intensity=lerp(a.si,b.si,f);hemi.color.copy(a.gs).lerp(b.gs,f);hemi.groundColor.copy(a.gg).lerp(b.gg,f);hemi.intensity=lerp(a.hi,b.hi,f);
 applyWeather();
 ridges.forEach((m,q)=>m.material.color.copy(U.fogA.value).lerp(tc.copy(U.top.value),.32-.1*q).multiplyScalar(.78+.1*q));isle.material.color.copy(U.hor.value).lerp(tc.copy(U.top.value),.38).multiplyScalar(.72);
 glow.material.color.copy(U.sunC.value).multiplyScalar(.5)}

/* ---------- 遊戲狀態 ---------- */
let cheat=false; // 暫停畫面輸入密碼開啟的無敵模式，重新整理頁面後失效
const safe=()=>cheat||(G.test&&G.god);
let G,mode='home',best=0;try{best=+localStorage.getItem('binhai.best')||0}catch(e){}
const inp={t:0,key:0,slide:0},cp=new V3(),cl=new V3();
function reset(auto){for(let i=cars.length-1;i>=0;i--)rmCar(i);
 const st0=auto?0:clamp(startIdx,0,MAX_START);
 const s0=auto?90:(st0===0?20:ROUTE[st0].s-TUNE.startBackS);
 runOff=auto||st0===0?0:s0-20;
 bikePacks.length=0;nextGroupId=1;resetThreatSched();resetActs();resetDivTraffic(auto);resetRB(auto,s0);workSys.reset(auto,s0);postBend.clear();planWeather(auto);
 for(let i=hazards.length-1;i>=0;i--)rmHazard(i);
 for(let i=warnProps.length-1;i>=0;i--)rmWarnProp(i);
 newRoad(seed=auto?11:1+floor(Math.random()*1e6));for(const k of[...chunks.keys()])drop(k);plantSys.clear();
 G={s:s0,x:1.6,phi:0,v:auto?17:9,st:0,sl:0,dir:1,on:false,slT:0,slP:0,score:0,combo:1,ct:0,tk:0,top:0,long:0,near:0,shake:0,dead:0,stop:st0,auto,cheat,roll:0,t:0,d0:s0,spin:0,hit:0,fovv:0,boost:0,wob:0,wobHigh:false,grip:1,slBrake:1,tarpT:0,hopY:0,hopV:0,restUntilS:0,wr:0,wrN:0,wrLast:null,air:false,jq:0,jc:0,jp:0,jn:'',land:0,kick:null,fl:null,inField:0,shldL:false,shldR:false,startIdx:st0};
 nextCar=auto?1e9:runOff+45+Math.random()*190;nextHazardS=auto?1e9:runOff+TUNE.hazardStartS+Math.random()*260;nextBikeS=auto?1e9:runOff+TUNE.bikeStartS*EZ.gap+Math.random()*900;nextKickS=auto?1e9:runOff+TUNE.kickStartS*.5+Math.random()*900;nextOpp=auto?1e9:runOff+100+Math.random()*420;oppHoldT=0;
 sfx.setBike?.(0,200,0,0);
 mPrev=[null,null];mk.geometry.attributes.position.array.fill(0);mk.geometry.attributes.position.needsUpdate=true;PP.forEach(o=>o.l=0);
 stream(G.s,true);G.snap=true;pose(0,0,0)}
let popT=0;function pop(a,b){const e=$('pop');e.textContent=a;if(b){const m=document.createElement('small');m.textContent=b;e.append(m)}e.style.transition='none';e.style.opacity=1;e.style.transform='scale(1.12)';void e.offsetWidth;e.style.transition='opacity .35s,transform .18s';e.style.transform='none';popT=1.3}
function gain(n,t,up=1){const p=Math.round(n*G.combo/10)*10;G.score+=p;pop(t,'+'+p.toLocaleString()+(G.combo>1?`　×${G.combo}`:''));if(up)G.combo=min(9,G.combo+1);G.ct=6}
const P0={},P1={},wp=new V3();
function pilot(p){const wg=min(1.25,11/max(G.v,1));at(G.s+G.v*.55,P1);const need=P1.k*G.v*.62/wg;let tx=clamp(P1.k*70,-1.5,1.5);
  if(!G.auto||G.test){tx=0;for(const c of cars){const d=c.s-G.s;if(d>-4&&d<38){if(c.k==='rock')tx=min(tx,c.x-1.9);else tx=0}}}
  if([0,14,30,48].some(o=>postAt(G.s+o)))tx=max(tx,1.3); // 中央有立竿時靠右
  inp.t=clamp((tx-G.x)*.42-G.phi*3+need,-1,1);inp.slide=abs(P1.k)*G.v>.47&&G.v>15?1:0}
// 擦身計分：依最近距離分級，甩尾飄過再加成
function nearMiss(c){
 if(c.k==='rbike'){if(!c.grp.scored&&(c.mg??9)<1.1){c.grp.scored=true;G.near++;gain(260,'閃過公路車隊');sfx.whoosh()}return}
 const opp=c.v<0,rock=c.k==='rock',bike=c.k==='bike',gap=c.mg??9;
 if(c.wreck||gap>(opp?TUNE.nearOppGap:rock||bike?1.15:TUNE.nearSameGap))return;
 const close=!rock&&!bike&&gap<TUNE.nearCloseGap,drift=!rock&&!!c.mgS;
 const base=opp?(c.k==='obike'?220:350):rock?120:bike?TUNE.bikeNearScore:220;
 sk.mo.fl=1;sk.mo.fs=Math.sign((c.cx??c.x)-G.x)||1;
 G.near++;gain(base*(close?1.6:1)*(drift?1.5:1),(drift?'甩尾':close?'極限':'')+(opp?(drift||close?'會車':'驚險會車'):c.vk?'閃過施工車':rock?'閃過落石':drift||close?'超車':'貼身超車'));sfx.whoosh();
}
function step(dt){
 G.t+=dt;const p=at(G.s,P0);if(G.auto||G.test)pilot(p);
 updateHazards(dt);
 if(G.dead){
  G.dead+=dt;G.v*=exp(-dt*(G.inField?TUNE.fieldCrashDrag:1.7));
  const nextS=G.s+G.v*dt;
  const hitEndL=G.x<-leftWall(nextS)-.05&&!fieldOutL(nextS);
  const hitEndR=G.x>LIM&&(G.inField>0?!fieldOutR(nextS):rampA(G.s)<=0&&rightLim(nextS)<G.x-.05)||(G.inField>0&&G.x>5.6&&extraNear(nextS,3.6)); // 不穿過廟與小攤
  if(hitEndL||hitEndR){G.v=0}else{G.s=nextS}
  const loX=G.inField<0?-max(TUNE.fieldCrashX,abs(G.x)):G.inField>0?5.2:-max(leftWall(G.s),leftLim(G.s));
  const hiX=G.inField>0?max(extraNear(G.s,3.8)?5.4:TUNE.fieldCrashX,abs(G.x)):G.inField<0?-5.2:max(LIM,rightLim(G.s));
  G.x=clamp(G.x+G.vx*dt,loX,hiX);G.vx*=exp(-dt*2);G.spin+=dt*G.v*.55;
 }
 else{
  const tg=clamp(inp.key||inp.t,-1,1);G.st+=(tg-G.st)*min(1,dt*10);
  const want=inp.slide&&G.v>6&&!G.air&&!G.kick; // 空中不能甩尾
  if(want&&!G.on){G.on=true;G.dir=abs(tg)>.12?Math.sign(tg):Math.sign(at(G.s+8,P1).k)||1;G.slT=G.slP=0}
  if(!want&&G.on){G.on=false;if(G.slT>.45){G.long=max(G.long,G.slT);if(!G.auto){gain(G.slP,G.slT>1.6?'超長甩尾':'甩尾');sfx.score()}G.boost=.7}}
  if(G.on&&abs(tg)>.35)G.dir=Math.sign(tg);
  const sg=G.on?G.dir:0;G.sl+=(sg-G.sl)*min(1,dt*(G.on?7:6));const a=abs(G.sl),v=G.v;
  // 1B 失控值回復與加劇
  if(G.wob>0){
   const steerAbs=abs(tg);
   if(G.on){
    G.wob=max(0,G.wob-TUNE.wobDecaySlide*dt);
   }else if(!G.onGravel&&steerAbs<TUNE.wobSteerThresh){
    G.wob=max(0,G.wob-TUNE.wobDecayCalm*dt);
   }else if(G.wob>TUNE.wobGrowThresh&&steerAbs>TUNE.wobGrowSteer){
    G.wob=min(1,G.wob+TUNE.wobGrowRate*(steerAbs-TUNE.wobSteerThresh)*dt);
    if(G.wob>=TUNE.wobSavePeak)G.wobHigh=true;
    if(G.wob>=1&&!G.auto){
     if(!safe())crash('失控摔車',(Math.random()-.5)*4||2);
     else G.wob=.99;
    }
   }else if(!G.onGravel){
    G.wob=max(0,G.wob-TUNE.wobDecayMild*dt);
   }
   if(G.wobHigh&&G.wob<=TUNE.wobSaveLow&&!G.dead&&!G.auto){
    G.wobHigh=false;
    gain(TUNE.wobSaveScore,'穩住了');sfx.score();
   }
  }
  const wobVis=G.wob>TUNE.wobVisualThresh?(G.wob-TUNE.wobVisualThresh)/(1-TUNE.wobVisualThresh):0;
  const wobSteer=wobVis>0?sin(G.t*TUNE.wobFreq)*TUNE.wobSteerAmp*wobVis:0;
  const grip=G.grip??1,slBrake=G.slBrake??1;
  const w=clamp(G.st+(G.on?G.dir*.22:0)+wobSteer,-1,1)*lerp(min(1.25,11/max(v,1)),min(1.75,20/max(v,1)),a)*grip*(G.air?TUNE.jumpAirSteer:1);
  G.phi+=(w-p.k*v*EZ.curve*(G.fl?.25:1))*dt;G.phi-=G.phi*(1-min(abs(G.st),1))*2.2*grip*(G.air?.3:1)*dt;G.phi=clamp(G.phi,-.72,.72);
  // 滑壁：重力把板子往路面拉，爬高減速、滑下加速
  const wy0=rampH(G.s,G.x);
  if(wy0>.01){const m=rampSlope(G.s,G.x);G.phi=max(-.72,G.phi-9.8*m/(1+m*m)*TUNE.rampPull/max(v,8)*dt)}
  G.tk+=((abs(G.st)<.3&&!G.on&&v>13?1:0)-G.tk)*min(1,dt*3.5);
  const vm=lerp(27,33,min((G.s-G.d0)/6000,1))*EZ.v;G.boost=max(0,G.boost-dt);
  G.v+=((3.6+G.tk*1.3+(G.boost>0?5:0))*(1-(v/vm)**2)-a*(3.5+v*.2)*slBrake-abs(G.st)*v*.035)*dt;G.v=max(G.v,4);
  if(G.on){G.slT+=dt;G.slP+=v*dt*9}
  if(!G.kick&&(G.hopY>0||G.hopV>0)){G.hopV-=TUNE.hopGravity*dt;G.hopY+=G.hopV*dt;if(G.hopY<=0){G.hopY=0;G.hopV=0}}
  updateJump(dt);if(G.dead){traffic(dt);return}
  const prevX=G.x,lat=v*sin(G.phi);G.x+=lat*dt;G.s+=v*cos(G.phi)*dt/max(.6,1-p.k*G.x);
  const ll=G.auto?LIM:leftLim(G.s),rl=G.auto?LIM:rightLim(G.s),wy=rampH(G.s,G.x);
  G.v=max(4,G.v-9.8*(wy-wy0)/max(G.v,6)*.6);
  wallRide(dt,wy);
  if(!G.auto)hitPosts(G.s-G.v*dt);
  const wl=leftWall(G.s);
  if(G.x<-LIM&&G.x>=-wl)G.shldL=false; // 四車道路段：跨過雙黃線，滑在對向車道上
  else if(G.x<-LIM&&ll>LIM){
   G.shldL=true;
   if(fieldOutL(G.s)&&G.x<-TUNE.ditchEdge&&!G.air){if(safe())G.x=-TUNE.ditchEdge;else crashField(-1)}
   else if(G.x<-ll){G.x=-ll;G.phi=max(G.phi,.03)}
  }else if(G.x>LIM&&rl>LIM){
   if(rampA(G.s)<=0)G.shldR=true;
   if((ditchAt(G.s)||fieldOutR(G.s))&&G.x>TUNE.ditchEdge&&!G.air){
    if(safe())G.x=TUNE.ditchEdge;
    else if(fieldOutR(G.s))crashField(1);
    else{G.x=5.2;crash('摔進水溝',0)}
   }else if(G.x>rl){G.x=rl;G.phi=min(G.phi,-.03)}
  }else if(G.x<-LIM&&G.shldL){
   G.x=min(-LIM,max(G.x,prevX)+TUNE.fieldShoulderPush*dt);
   if(G.phi<0)G.phi=max(G.phi,.04);
  }else if(G.x>LIM&&G.shldR){
   G.x=max(LIM,min(G.x,prevX)-TUNE.fieldShoulderPush*dt);
   if(G.phi>0)G.phi=min(G.phi,-.04);
  }else if(EZ.on&&!G.auto&&(G.x<-LIM?fieldOutL(G.s)||divA(G.s)>0:G.x>LIM&&fieldOutR(G.s))){ // 體感模式的田邊沒有護欄：輕輕擋住，不摔車
   const q=Math.sign(G.x);G.x=q*LIM;if(G.phi*q>0)G.phi=-q*.04;
  }else if(abs(G.x)>LIM){const q=Math.sign(G.x),im=max(0,lat*q);G.x=q<0?-wl:LIM;
   if(q<0&&wl>LIM&&im<1.2&&divA(G.s)<1){G.phi=max(G.phi,.17);G.scr=.15} // 漸變段的護欄往內收：順勢帶回右側，不當成撞擊
   else if(im>8.5&&!G.auto&&!safe()){crash('撞上'+(q<0?'護欄':'山壁'),-q*3)}
   else{if(im>1.2){G.shake=max(G.shake,.25+im*.06);if(!G.auto)G.combo=1;sfx.thud(.3+im*.08)}G.v*=1-min(.5,im*.05);G.phi=-q*.05*min(1,im);G.v=max(4,G.v-7*dt);G.scr=.15}}
  if(G.x>=-LIM)G.shldL=false;
  if(G.x<=LIM)G.shldR=false;
  G.scr=max(0,(G.scr||0)-dt);G.top=max(G.top,G.v);
  if(!G.auto){G.score+=v*dt;if(G.ct>0){G.ct-=dt;if(G.ct<=0)G.combo=1}
   const si=stopIdx(G.s);if(si>G.stop&&si>0){G.stop=si;saveReach(si);if(si===ROUTE.length-1){gain(5000,'抵達台東！');sfx.bell()}else{gain(300,ROUTE[si].n||'繼續往南',0);sfx.bell()}}
  }}
 if(!G.auto&&!G.dead)for(const o of LANDMARKS){const t=o.s-(o.k==='road'?0:o.say||62);if(G.s>=t&&G.s<t+58&&G.lm!==o.k&&popT<=.4){G.lm=o.k;pop(o.n,`台 11 線 ${o.km}`);break}} // 地標：只報名稱與真實里程，不加分
 traffic(dt);
 if(!G.dead&&!G.auto)for(const c of cars){
  const d=c.s-G.s,e=abs((c.cx??c.x)-G.x);if(abs(d)<c.hl+.42&&e<c.hw+.24){
   if(c.k==='rock'&&!c.vk&&overJump(ROCKTOP)){jumped(c,'跳過落石',250);c.seen=1;continue}
   if((c.k!=='rock'||c.vk)&&overJump(vehTop(c.vk||c.k))){jumped(c,'飛越車輛',400);c.seen=1;continue} // 從跳台飛得夠高才過得去
   if(c.k==='bike'&&c.group){const pk=bikePacks.find(p=>p.group===c.group);if(pk)pk.hit=true}
   if(!safe()){crash(c.vk?{patrol:'撞上工程車',cushion:'撞上緩衝車',bucket:'撞上高空作業車'}[c.vk]:c.k==='rbike'?'撞進公路車隊':c.pile?'撞上追撞事故':c.charge&&!c.passed?'被後方快車撞上':c.k==='obike'&&c.v>0?'追撞重機':c.illegal&&c.passing?'被逆向超車的車撞上':{omoto:'撞上對向機車',rock:'撞上落石',moto:'追撞機車',bike:'撞進重機車隊',truck:'撞上小貨車',bus:'撞上遊覽車',taxi:'撞上計程車',car:'撞上轎車',suv:'撞上休旅車',sports:'撞上跑車',taxi2:'撞上計程車',citybus:'撞上公車',dump:'撞上砂石車',tractor:'撞上曳引機',water:'撞上灑水車',sweeper:'撞上掃街車',marking:'撞上標線車',vespa:'追撞機車',dax:'追撞機車',obike:'撞上對向重機'}[c.v<0&&isTwo(c.k)?'omoto':c.k],(G.x-c.x)*3||2);break}else if(!c.seen){c.seen=1;G.hits=(G.hits||0)+1}}
  if(!c.seen&&abs(d)<c.hl+1){c.mg=min(c.mg??9,e-c.hw);if(G.on||abs(G.sl)>.4)c.mgS=1} // 記錄整段錯車過程的最近距離
  if(c.rearFast){
   if(d>c.hl*.6){c.passed=true;if(!c.seen){c.seen=1;nearMiss(c)}}}
  else if(!c.seen&&d<-c.hl*.6){c.seen=1;nearMiss(c)}}
 stream(G.s);if(popT>0&&(popT-=dt)<=0)$('pop').style.opacity=0;
}
// 滑壁計分：回到路面時結算，途中繞過的車或障礙另外加分
function wallRide(dt,y){
 if(G.auto)return;
 if(y>.22){
  G.wr+=dt;G.scr=max(G.scr||0,.04);
  for(const o of[...cars,...hazards]){const d=o.s-G.s;if(d<=0&&d>-1.6&&!o.wallSeen&&(o.k?o.v>=0:o.blocking)&&(o.cx??o.x)>-.5&&(o.cx??o.x)<4.4){o.wallSeen=1;G.wrN++}}
 }else if(G.wr>0&&y<.06){
  if(G.wr>.35){gain(120+G.wr*180+G.wrN*220,G.wrN?'滑壁閃避':'滑壁');sfx.score();G.boost=max(G.boost,.5)}
  G.wr=0;G.wrN=0;
 }
}
function crashField(q){const isLeft=q<0,why=fieldCrashWhy(G.s,isLeft);G.x=q*max(abs(G.x),5.2);G.inField=q;G.shldL=G.shldR=false;crash(why,q*TUNE.fieldCrashVx)}
function crash(why,vx){G.dead=.001;G.why=why;G.wr=0;G.wrN=0;G.vx=vx;G.shake=1;G.on=false;G.wobHigh=false;G.hopY=0;G.hopV=0;G.air=false;G.kick=G.fl=null;G.v=min(G.v*.55,13);sfx.thud(1.3);sfx.set(0,0,0);sfx.setBike(0,200,0,0);const p=at(G.s,P1),gy=G.inField<0?groundLeftY(p,G.s,abs(G.x)):G.inField>0?groundRightY(p,G.s,G.x):0;for(let i=0;i<16;i++)puff({x:p.x+cos(p.h)*G.x,y:p.y+gy+.5,z:p.z+sin(p.h)*G.x},[(Math.random()-.5)*6,Math.random()*4,(Math.random()-.5)*6],[.75,.68,.6,.5],.5,.9)}
let bestM=0;try{bestM=+localStorage.getItem('binhai.best.motion')||0}catch(e){}
function finish(){mode='over';popT=0;$('pop').style.opacity=0;document.body.classList.remove('play');const sc=Math.round(G.score),fromOther=G.startIdx>0,nb=!G.cheat&&!fromOther&&sc>(EZ.on?bestM:best);if(nb){if(EZ.on)bestM=sc;else best=sc;try{localStorage.setItem(EZ.on?'binhai.best.motion':'binhai.best',sc)}catch(e){}}
 $('ot').textContent=G.why;$('res').textContent=sc.toLocaleString();$('ob').textContent=G.cheat?'無敵模式，不列入紀錄':fromOther?`從${ROUTE[G.startIdx].n}出發，不列入紀錄`:nb?'新紀錄！':`${EZ.on?'體感':''}最佳紀錄 ${(EZ.on?bestM:best).toLocaleString()}`;
 $('od').replaceChildren(...[['滑到',STOPS[min(G.stop,STOPS.length-1)]],['距離',((G.s-G.d0)/1000).toFixed(2)+' 公里'],['極速',Math.round(G.top*3.6)+' km/h'],['最長甩尾',G.long.toFixed(1)+' 秒']].map(([a,b])=>{const d=document.createElement('div'),t=document.createElement('dt'),e=document.createElement('dd');t.textContent=a;e.textContent=b;d.append(t,e);return d}));$('toHome').hidden=reach<1;$('over').hidden=false}

// 跳台空翻：繞身體中心往後翻，圈數由起飛速度決定
function viewFlip(){
 const f=G.fl,P=.85;
 if(G.dead||!f||!f.n){sk.lean.position.set(0,0,0);if(G.kick&&!G.dead)sk.lean.rotation.x=Math.atan(TUNE.kickH/(2*G.kick.hl));return}
 const u=clamp((f.t/f.T-.06)/.82,0,1),e=u*u*(3-2*u)*.6+u*.4,a=e*f.n*2*PI;
 sk.lean.rotation.x=u>=1?0:a;sk.lean.position.set(0,P-P*cos(a),-P*sin(a));
}
function view(dt){
 const p=at(G.s,P0),rx=cos(p.h),rz=sin(p.h),X=p.x+rx*G.x,Z=p.z+rz*G.x;
 const inFL=G.x<-TUNE.ditchEdge&&(G.inField<0||(!G.air&&fieldOutL(G.s)));
 const inFR=G.x>TUNE.ditchEdge&&(G.inField>0||(!G.air&&fieldOutR(G.s)));
 const Y=inFL?p.y+groundLeftY(p,G.s,abs(G.x))+.02+(G.hopY||0):inFR?p.y+groundRightY(p,G.s,G.x)+.02+(G.hopY||0):p.y+.05*(1-abs(G.x)/ROADW)+.02+(G.hopY||0)+(ditchAt(G.s)&&G.x>TUNE.ditchEdge?-.5:rampH(G.s,G.x)),a=abs(G.sl),hd=p.h+G.phi;
 sk.g.position.set(X,Y,Z);sk.g.rotation.y=-hd;sk.tilt.rotation.x=Math.atan(p.g);
 G.sq=max(0,(G.sq||0)-dt*4.5);G.airP=(G.airP||0)+((G.air?.85:0)-(G.airP||0))*min(1,dt*13); // 空中收腿、落地屈膝
 sk.lean.rotation.x=G.dead?0:(sk.lean.rotation.x||0)+((G.air?clamp(G.hopV*.045,-.13,.24):0)-(sk.lean.rotation.x||0))*min(1,dt*16);
 viewFlip();
 const k=(G.v/28);sk.lean.rotation.z=G.dead?0:-G.st*.42*min(k,1)*(1-a*.75);sk.g.rotation.z=0;G.bank=(G.bank||0)+(Math.atan(rampSlope(G.s,G.x))-(G.bank||0))*(dt?min(1,dt*14):1);if(!G.dead)sk.lean.rotation.z+=G.bank*.92;sk.fig.rotation.y=-G.sl*1.15-G.st*.12;
 const wobVis=!G.dead&&G.wob>TUNE.wobVisualThresh?(G.wob-TUNE.wobVisualThresh)/(1-TUNE.wobVisualThresh):0;
 const wobOsc=wobVis>0?sin(G.t*TUNE.wobFreq)*wobVis:0;
 riderSense(dt,p);
 if(G.dead){const q=min(1,G.dead*3);sk.fig.rotation.x=-G.spin;sk.fig.position.y=.35*q+abs(sin(G.spin))*.35*min(1,G.v/4);sk.deck.position.set(.6*q*2,.25*sin(min(G.dead*2.5,PI)),-G.dead*1.2);sk.deck.rotation.y=0;pose(.8,0,0,0,dt)}
 else{sk.fig.rotation.x=0;sk.fig.position.y=0;sk.deck.position.set(0,0,0);sk.deck.rotation.y=wobOsc*.28;sk.deck.rotation.z=G.st*.12+wobOsc*.18;pose(clamp(max(G.tk*(1-a),G.airP,(G.sq||0)*.9),0,1),G.sl,sin(G.t*21)*.006*k+sin(G.t*2.1)*.008,wobVis,dt)}
 sk.head.rotation.y=G.sl*1.0+(sk.mo.yaw+G.st*.12)*(1-a*.6);sk.head.rotation.x=G.tk*.15*(1-sk.mo.r);
 if(dt&&sk.wheels)for(const w of sk.wheels)w.rotation.x-=G.v*dt/.045;
 // 甩尾煙、胎痕
 if(!G.dead&&a>.45&&G.v>5){const yw=hd+G.sl*1.15,fx_=sin(yw),fz=-cos(yw);[-.34,.34].forEach((o,i)=>{wp.set(X+fx_*o,Y,Z+fz*o);mark(i,wp,rx,rz);if(dt&&Math.random()<dt*34)puff({x:wp.x,y:wp.y+.08,z:wp.z},[sin(hd)*G.v*.35+(Math.random()-.5),.5+Math.random()*.6,-cos(hd)*G.v*.35],[.95,.9,.86,.3],.5,.75)})}else mPrev=[null,null];
 if(!G.dead&&!G.air&&a>.7&&G.v>9&&dt&&Math.random()<dt*75*(1-WX.rain*.8)){sk.gloves[1].getWorldPosition(wp);if(wp.y-Y<.2)puff({x:wp.x,y:wp.y-.03,z:wp.z},[sin(hd)*G.v*.55+(Math.random()-.5)*2,.4+Math.random()*1.3,-cos(hd)*G.v*.55+(Math.random()-.5)*2],[5,2.6,.7,1],.085,.34,9)} // 磨塊撐地的火花
 if(G.scr>0&&dt)for(let i=0;i<2;i++)puff({x:X+rx*Math.sign(G.x)*.4,y:Y+.5,z:Z+rz*Math.sign(G.x)*.4},[(Math.random()-.5)*4+sin(hd)*G.v*.6,Math.random()*3,(Math.random()-.5)*4-cos(hd)*G.v*.6],[4,2,.6,1],.07,.4,9);
 fx(dt);
 aoSys.draw(X,Y,Z,hd,p,inFL||inFR);
 {const g=max(WX.rain,WX.fog);suitU.uRim.value.copy(U.sunC.value).multiplyScalar(TUNE.riderRim*5*(1-g*.7)*(1-WX.shed)).add(tc.setRGB(1,.96,.88).multiplyScalar(TUNE.riderRimTun*WX.shed))}
 // 鏡頭
 const por=cam.aspect<1,hc=p.h+G.phi*.45,D=(por?4.3:3.7)+k*.5+(G.kz=(G.kz||0)+((G.fl?1.1:0)-(G.kz||0))*min(1,dt*4)),H=(por?1.95:1.65)+(1-k)*.15;at(G.s+9,P1);
 const wx=leftShift(G.s)>0?min(0,G.x+LIM):0; // 跨到對向車道時，鏡頭跟著人物移過去
 const q=at(max(0,G.s-D),{}),cy=max(Y+H,q.y+1.2);wp.set(X-sin(hc)*D-rx*(G.x-wx)*.1,cy,Z+cos(hc)*D-rz*(G.x-wx)*.1);
 const fk=G.fk=(G.fk||0)+((G.inField?1:0)-(G.fk||0))*min(1,dt*3.5);if(fk>.001){wp.x-=rx*G.x*.15*fk;wp.z-=rz*G.x*.15*fk} // 摔進田裡時鏡頭靠路側、轉向人物
 const lx=lerp(X+sin(hc)*8,P1.x+cos(P1.h)*(G.x+wx)*.5,.65),lz=lerp(Z-cos(hc)*8,P1.z+sin(P1.h)*(G.x+wx)*.5,.65);va.set(lx,Y+.95+(P1.y-p.y)*.8,lz);if(fk>.001){va.x=lerp(va.x,X+sin(hc)*2,fk);va.z=lerp(va.z,Z-cos(hc)*2,fk)}
 if(G.snap||!dt){cp.copy(wp);cl.copy(va);G.snap=false}else{const f=1-exp(-dt*14);cp.lerp(wp,f);cl.lerp(va,1-exp(-dt*11));/* 補上前進位移，鏡頭才不會被甩遠 */const lag=wp.distanceTo(cp);if(lag>1.2)cp.lerp(wp,(lag-1.2)/lag);const l2=va.distanceTo(cl);if(l2>1.2)cl.lerp(va,(l2-1.2)/l2)}
 // 隧道內限制攝影機不穿出頂部或牆面（跳躍與空翻時亦然）
 const sCam=max(0,G.s-D);
 if(shed(sCam)||shed(G.s)){
  const pc=at(sCam,P1),dx=cp.x-pc.x,dz=cp.z-pc.z,lx=dx*cos(pc.h)+dz*sin(pc.h),maxW=4.6;
  if(abs(lx)>maxW){const ox=Math.sign(lx)*maxW-lx;cp.x+=cos(pc.h)*ox;cp.z+=sin(pc.h)*ox}
  const ax=min(abs(lx),maxW),roofY=ax<1.9?6.45:ax<4.1?lerp(6.45,5.8,(ax-1.9)/2.2):lerp(5.8,4.6,(ax-4.1)/1.1);
  cp.y=min(cp.y,pc.y+roofY-.55);
 }
 G.shake*=exp(-dt*5);const sh=G.shake*.22+k*k*.006+wobVis*.055;cam.position.set(cp.x+(Math.random()-.5)*sh,cp.y+(Math.random()-.5)*sh,cp.z);cam.up.set(0,1,0);cam.lookAt(cl);G.roll+=((G.dead?0:-G.st*.05-G.sl*.045)-G.roll)*min(1,dt*6);cam.rotateZ(G.roll);
 const fv=(por?70:56)+k*k*(por?9:12)+(G.boost>0?4:0);G.fovv+=(fv-G.fovv)*(dt?min(1,dt*4):1);cam.fov=G.fovv;cam.updateProjectionMatrix();
 // 天空、海、光
 if(!dt)WX.shed=shed(G.s)?1:0;
 light(G.s-G.d0);viewWeather(dt,p);viewPosts(dt);
 const sp0=at(G.s+TUNE.seaLookAhead,{}),sp1=at(G.s+540,{}),baseSea=sp0.y-seaD(G.s+TUNE.seaLookAhead);
 let sSlope=(sp1.y-sp0.y)/max(sp0.z-sp1.z,180);
 for(const ds of[180,320,460,600]){const pk=at(G.s+ds,{}),dz=sp0.z-pk.z;if(dz>40)sSlope=min(sSlope,(pk.y-6.5-baseSea)/dz)}
 U.sea.value=baseSea;U.seaZ.value=sp0.z;U.seaSlope.value=clamp(sSlope,-.06,0);
 mistSys.draw();
 seaM.position.set(cam.position.x,U.sea.value,cam.position.z);skyM.position.copy(cam.position);
 const seaFarY=U.sea.value+U.seaSlope.value*680;
 ridges.forEach(m=>m.position.set(cam.position.x,seaFarY,cam.position.z));isle.position.set(cam.position.x-1900,seaFarY,cam.position.z-2300);isle.rotation.y=.69;
 const seaAtZ=z=>U.sea.value+U.seaSlope.value*clamp(U.seaZ.value-z,-120,680);
 lmSys.view(seaAtZ);vilSys.view(seaAtZ);
 for(const b of boats){const u=b.userData;let dz=((u.dz-cam.position.z*-1*.8+G.t*u.v)%1300+1300)%1300,bz=cam.position.z+180-dz;b.position.set(cam.position.x+u.dx-60*sin(u.r+cam.position.z*.002),seaAtZ(bz)+.3+sin(G.t+u.r)*.35,bz);b.rotation.set(sin(G.t*.9+u.r)*.04,.3+u.r*.7,sin(G.t*1.1+u.r)*.06)}
 const f=va.set(X+sin(p.h)*TUNE.shadowLead,Y,Z-cos(p.h)*TUNE.shadowLead),tx=TUNE.shadowHalf*4/TUNE.shadowMap;f.x=Math.round(f.x/tx)*tx;f.z=Math.round(f.z/tx)*tx;sunL.target.position.copy(f);sunL.position.copy(f).addScaledVector(U.sun.value,TUNE.shadowDist);
 glow.position.copy(cam.position).addScaledVector(U.sun.value,100);glow.material.opacity=lerp(glow.material.opacity,shed(G.s)?.15:.8*(1-max(WX.rain,WX.fog)*.85),dt?min(1,dt*3):1);
 pt.material.uniforms.h.value=ren.domElement.height/2/Math.tan(cam.fov*PI/360)}
let hs='';
function hud(){if(mode!=='play')return;$('scn').textContent=Math.round(G.score).toLocaleString();$('cb').textContent=G.combo>1?`×${G.combo}`:'';$('spn').textContent=Math.round(G.v*3.6);
 const n=G.stop+1;$('nxd').textContent=n<ROUTE.length?`${max(0,Math.round((ROUTE[n].s-G.s)/10)*10)} 公尺`:'東海岸';$('nxn').textContent=ROUTE[n]?.n||'一路向南';
 let w=0;for(let d=22;d<max(45,G.v*2.3);d+=6){const k=at(G.s+d,P1).k;if(abs(k)>1/52){w=Math.sign(k);break}}if(abs(at(G.s,P1).k)>1/60||G.v<13)w=0;const c='hud'+(w?' on':'')+(w<0?' l':'');if(c!==hs)$('warn').className=hs=c;$('sl').classList.toggle('on',!!inp.slide)}

/* ---------- 聲音：全部即時合成（三匯流排＋限幅器＋提示音壓低背景） ---------- */
const sfx={on:true,duckUntil:0,init(){if(this.c){this.c.resume();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;try{const c=this.c=new A(),b=c.createBuffer(1,c.sampleRate*3,c.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=l*.6+(Math.random()*2-1)*.4;d[i]=l*1.4}this.b=b;
  this.m=c.createGain();this.m.gain.value=this.on?TUNE.audioMasterGain:0;
  // 總輸出限幅器：防止引擎、風聲、輪胎聲與碰撞／提示音同時疊加破音
  if(c.createDynamicsCompressor){
   const lim=this.lim=c.createDynamicsCompressor();
   lim.threshold.value=TUNE.audioLimiterThresh;lim.knee.value=2;lim.ratio.value=TUNE.audioLimiterRatio;
   lim.attack.value=.003;lim.release.value=.12;
   this.m.connect(lim);lim.connect(c.destination);
  }else{this.lim=null;this.m.connect(c.destination)}
  this.amb=c.createGain();this.amb.gain.value=1;this.amb.connect(this.m);
  this.cue=c.createGain();this.cue.gain.value=1;this.cue.connect(this.m);
  const ch=(ty,f,q)=>{const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();s.buffer=b;s.loop=true;fl.type=ty;fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;s.connect(fl).connect(g).connect(this.amb);s.start(0,Math.random()*2);return{s,f:fl.frequency,g:g.gain}};
  this.w=ch('bandpass',500,.5);this.r=ch('lowpass',170,1);this.q=ch('bandpass',1500,5);this.o=ch('lowpass',420,.4);this.n=ch('highpass',1500,.3);this.o.g.value=TUNE.audioOceanBaseGain;
  // 階段 2：重機車隊低沉雙缸引擎聲＋左右聲道定位＋超過降音調（微抬諧波使手機喇叭清楚可辨）
  const bo1=c.createOscillator(),bo2=c.createOscillator(),lfo=c.createOscillator(),lg=c.createGain(),bf=c.createBiquadFilter(),bg=c.createGain();
  bo1.type='sawtooth';bo1.frequency.value=68;bo2.type='triangle';bo2.frequency.value=136;
  lfo.type='sine';lfo.frequency.value=12.5;lg.gain.value=9;lfo.connect(lg);lg.connect(bo1.frequency);
  bf.type='lowpass';bf.frequency.value=260;bf.Q.value=1.4;bg.gain.value=0;
  const bp=c.createStereoPanner?c.createStereoPanner():null;
  bo1.connect(bf);bo2.connect(bf);bf.connect(bg);
  if(bp){bg.connect(bp);bp.connect(this.m)}else bg.connect(this.m);
  bo1.start();bo2.start();lfo.start();
  this.bk={o1:bo1,o2:bo2,lfo,f:bf.frequency,g:bg.gain,p:bp};}catch(e){this.c=null}},
 duck(dur=.5,lvl=TUNE.audioDuckLevel){if(!this.c||!this.amb)return;const t=this.c.currentTime;this.duckUntil=max(this.duckUntil,t+dur);this.amb.gain.cancelScheduledValues(t);this.amb.gain.setTargetAtTime(lvl,t,.025);this.amb.gain.setTargetAtTime(1,this.duckUntil,.18)},
 set(v,sl,scr){if(!this.c)return;const t=this.c.currentTime,k=clamp(v/30,0,1.25);
  this.w.g.setTargetAtTime(min(TUNE.audioWindGain,k*k*TUNE.audioWindGain),t,.1);
  this.w.f.setTargetAtTime(300+k*900,t,.1);
  this.r.g.setTargetAtTime(v>1?TUNE.audioRollBaseGain+min(1,k)*TUNE.audioRollGain:0,t,.08);
  this.r.s.playbackRate.setTargetAtTime(.5+k,t,.1);
  this.q.g.setTargetAtTime(min(.26,sl*TUNE.audioSlideGain+scr*TUNE.audioScrapeGain),t,.04);
  this.q.f.setTargetAtTime(scr?2600:850+k*700,t,.05);
  this.n.g.setTargetAtTime(v>1?WX.rain*(1-WX.shed)*TUNE.audioRainGain:0,t,.25);
  this.o.g.setTargetAtTime(TUNE.audioOceanBaseGain+TUNE.audioOceanAmpGain*sin(t*.7),t,.3)},
 setBike(active,dist,lat,ds){if(!this.c||!this.bk)return;const t=this.c.currentTime;if(!active||dist>TUNE.bikeAudioMaxDist){this.bk.g.setTargetAtTime(0,t,.18);return}
  const prox=Math.pow(clamp(1-dist/TUNE.bikeAudioMaxDist,0,1),1.45);
  const behindFade=ds<0?clamp(1+ds/35,0,1):1;
  const gainV=prox*behindFade*TUNE.bikeAudioPeakGain;
  const doppler=lerp(1.07,.86,sm(7,-7,ds));
  this.bk.g.setTargetAtTime(gainV,t,.08);
  this.bk.o1.frequency.setTargetAtTime(68*doppler,t,.08);
  this.bk.o2.frequency.setTargetAtTime(136*doppler,t,.08);
  this.bk.f.setTargetAtTime(220+prox*280,t,.08);
  if(this.bk.p)this.bk.p.pan.setTargetAtTime(clamp(lat/4.2,-1,1),t,.06)},
 hit(f0,f1,l,g,ty='lowpass'){if(!this.c)return;const c=this.c,t=c.currentTime,s=c.createBufferSource(),fl=c.createBiquadFilter(),v=c.createGain();s.buffer=this.b;fl.type=ty;fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(f1,t+l);v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.001,t+l);s.connect(fl).connect(v).connect(this.cue||this.m);s.start(t,Math.random());s.stop(t+l)},
 thud(g){this.hit(900,70,.35,min(.62,g*.48))},
 whoosh(){this.duck(.32,.68);this.hit(600,2600,.38,TUNE.audioWhooshGain,'bandpass')},
 horn(g){if(!this.c||g<.02)return;const c=this.c,t=c.currentTime;for(const u of[0,.24])for(const f of[392,494]){const o=c.createOscillator(),v=c.createGain();o.type='square';o.frequency.value=f;v.gain.setValueAtTime(0,t+u);v.gain.linearRampToValueAtTime(.11*g*2,t+u+.015);v.gain.setValueAtTime(.11*g*2,t+u+.14);v.gain.linearRampToValueAtTime(0,t+u+.18);o.connect(v);v.connect(this.cue||this.m);o.start(t+u);o.stop(t+u+.2)}},
 squeal(g){if(g>.02)this.hit(2300,1300,.6,.34*g,'bandpass')},
 score(){if(!this.c)return;const c=this.c,t=c.currentTime;this.duck(.26,.72);[659,988].forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.06);g.gain.linearRampToValueAtTime(TUNE.audioScoreGain*(i?.82:1),t+i*.06+.01);g.gain.exponentialRampToValueAtTime(.001,t+i*.06+.32);o.connect(g).connect(this.cue||this.m);o.start(t+i*.06);o.stop(t+i*.06+.36)})},
 packCue(lat=0){if(!this.c)return;const c=this.c,t=c.currentTime;this.duck(.45,.66);const dest=this.cue||this.m;const p=c.createStereoPanner?c.createStereoPanner():null;if(p){p.pan.value=clamp(lat/4.2,-1,1);p.connect(dest)}[294,294].forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(f*(i?1.12:1),t+i*.16);g.gain.setValueAtTime(0,t+i*.16);g.gain.linearRampToValueAtTime(TUNE.audioPackCueGain,t+i*.16+.015);g.gain.exponentialRampToValueAtTime(.001,t+i*.16+.14);o.connect(g).connect(p||dest);o.start(t+i*.16);o.stop(t+i*.16+.17)})},
 clang(){if(!this.c)return;const c=this.c,t=c.currentTime;[310,470,740].forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.type=i===0?'triangle':'square';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.86,t+.24);g.gain.setValueAtTime(.11/(i+1),t);g.gain.exponentialRampToValueAtTime(.001,t+.25);o.connect(g).connect(this.cue||this.m);o.start(t);o.stop(t+.26)});this.hit(1800,500,.14,.32,'bandpass')},
 bell(){if(!this.c)return;const c=this.c,t=c.currentTime;this.duck(.68,TUNE.audioDuckLevel);[784,1175].forEach((f,i)=>{const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.12);g.gain.linearRampToValueAtTime(TUNE.audioBellGain,t+i*.12+.01);g.gain.exponentialRampToValueAtTime(.001,t+i*.12+.7);o.connect(g).connect(this.cue||this.m);o.start(t+i*.12);o.stop(t+i*.12+.8)})}};

/* ---------- 操作 ---------- */
let sp=null,ox=0,fl=null;const hold=new Set(),keys={};
const knob=(x,y)=>{const e=$('st');e.style.left=x+'px';e.style.top=y+'px';e.firstElementChild.style.transform=`translateX(${inp.t*42}px)`};
function down(e,btn){if(mode!=='play')return;e.preventDefault();sfx.init();try{e.currentTarget.setPointerCapture(e.pointerId)}catch(x){}
 if(btn||sp!==null){hold.add(e.pointerId);inp.slide=1}
 if(sp===null){sp=e.pointerId;ox=e.clientX;inp.t=0;if(!btn){$('st').classList.add('on');knob(ox,e.clientY)}}}
// 往上快撥＝跳躍：短時間內以垂直方向為主的移動才算，拖曳轉向不會誤觸
function flick(e){
 const n=e.timeStamp;
 if(!fl||fl.id!==e.pointerId||n-fl.t>150||e.clientY>fl.y){fl={id:e.pointerId,x:e.clientX,y:e.clientY,t:n,off:fl&&fl.id===e.pointerId&&n<fl.off?fl.off:0};return}
 const up_=fl.y-e.clientY;
 if(n>=fl.off&&up_>TUNE.jumpFlickPx&&up_>abs(e.clientX-fl.x)*1.6){jump();fl={id:e.pointerId,x:e.clientX,y:e.clientY,t:n,off:n+350}}
}
function move(e){if(mode==='play'&&(e.pointerId===sp||hold.has(e.pointerId)))flick(e);if(e.pointerId===sp)steer(e)}
function steer(e){const R_=clamp(innerWidth*.17,54,84);let d=e.clientX-ox;if(d>R_){ox=e.clientX-R_;d=R_}if(d<-R_){ox=e.clientX+R_;d=-R_}const v=d/R_;inp.t=Math.sign(v)*Math.pow(abs(v),1.25);if($('st').classList.contains('on'))knob(ox,e.clientY)}
function up(e){hold.delete(e.pointerId);if(!hold.size&&!keys.sl)inp.slide=0;if(e.pointerId===sp){sp=null;inp.t=0;$('st').classList.remove('on')}}
for(const[id,b]of[['c',0],['sl',1]]){const el=$(id);el.addEventListener('pointerdown',e=>down(e,b));el.addEventListener('pointermove',move);for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up)}
{const j=$('jp');j.addEventListener('pointerdown',e=>{if(mode!=='play')return;e.preventDefault();sfx.init();jump();j.classList.add('on');try{j.setPointerCapture(e.pointerId)}catch(x){}
  if(sp===null){sp=e.pointerId;ox=e.clientX;inp.t=0}});
 j.addEventListener('pointermove',e=>{if(e.pointerId===sp)steer(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])j.addEventListener(n,e=>{j.classList.remove('on');up(e)})}
for(const n of['touchmove','gesturestart','contextmenu'])document.addEventListener(n,e=>e.preventDefault(),{passive:false});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();if(mode==='play'){if(k==='arrowleft'||k==='a')keys.l=1;else if(k==='arrowright'||k==='d')keys.r=1;else if(k===' '){keys.sl=1;inp.slide=1}else if(k==='arrowup'||k==='w'){if(!e.repeat)jump()}else if(k==='p'||k==='escape')pause();else return;inp.key=(keys.r||0)-(keys.l||0);e.preventDefault()}else if(mode==='pause'&&(k==='p'||k==='escape'))resume()});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')keys.l=0;if(k==='arrowright'||k==='d')keys.r=0;if(k===' '){keys.sl=0;if(!hold.size)inp.slide=0}inp.key=(keys.r||0)-(keys.l||0)});
function clearInp(){sp=null;hold.clear();keys.l=keys.r=keys.sl=0;inp.t=inp.key=inp.slide=0;$('st').classList.remove('on')}
function start(){sfx.init();clearInp();reset(false);pickSuit();mode='play';$('home').hidden=$('over').hidden=true;document.body.classList.add('play');$('pop').style.opacity=0;document.activeElement?.blur();pop(ROUTE[G.startIdx].n+'出發','目標：台東')}
function pause(){if(mode!=='play'||G.dead)return;mode='pause';clearInp();sfx.set(0,0,0);sfx.setBike(0,200,0,0);$('hold').hidden=false}
function resume(){$('egf').hidden=true;mode='play';$('hold').hidden=true;document.activeElement?.blur()}
function goHome(){clearInp();reset(true);refreshStartUI();mode='home';$('over').hidden=$('hold').hidden=true;$('home').hidden=false;document.body.classList.remove('play');sfx.set(0,0,0);sfx.setBike(0,200,0,0)}
// 給體感模式（motion-game.js）用的介面
window.__GAME={start,pause,resume,goHome,jump,clearInp,setMotion,inp,mode:()=>mode,dead:()=>!!(G&&G.dead),audio:()=>sfx.init(),beep:(f,g)=>sfx.hit(f,f,.09,g||.25,'bandpass'),
 light(){postForced=true;postOn=false;pr=min(pr,1.25);size()}};
$('go').onclick=$('again').onclick=start;$('res2').onclick=resume;$('pa').onclick=pause;
$('toHome').onclick=goHome; // 解鎖過其他站才顯示
$('prevS').onclick=()=>{if(startIdx>0){startIdx--;refreshStartUI()}};
$('nextS').onclick=()=>{const m=min(reach,MAX_START);if(startIdx<m){startIdx++;refreshStartUI()}};
// 暫停畫面的隱藏圖案：點海浪出現輸入框，密碼正確就切換無敵模式
$('egg').onclick=()=>{const f=$('egf');f.hidden=!f.hidden;$('egm').textContent='';$('egi').value='';if(!f.hidden)$('egi').focus()};
$('egi').oninput=()=>{$('egm').textContent=''};
$('egf').onsubmit=e=>{e.preventDefault();
 if($('egi').value.trim().toLowerCase()!=='iamtheone'){$('egm').textContent='沒有反應…';$('egi').select();return}
 cheat=!cheat;if(cheat)G.cheat=true;document.body.classList.toggle('god',cheat);$('egi').value='';$('egi').blur();$('egm').textContent=cheat?'無敵模式：開':'無敵模式：關';sfx.bell()};
$('eend').onclick=()=>{if(mode!=='pause')return;$('hold').hidden=$('egf').hidden=true;G.why='到此為止';finish()};
$('mu').onclick=()=>{sfx.on=!sfx.on;$('mu').classList.toggle('off',!sfx.on);if(sfx.c)sfx.m.gain.value=sfx.on?TUNE.audioMasterGain:0};
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();sfx.c?.suspend()}else sfx.c?.resume()});

/* ---------- 主迴圈、後製與自動降畫質 ---------- */
let pr=min(devicePixelRatio||1,2),last=0,acc=0,cnt=0,skip=40;
let post=null,postSupported=false,postOn=true,postForced=false;
const _mqRed=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
let reducedMotion=_mqRed?_mqRed.matches:false;
if(_mqRed&&_mqRed.addEventListener)_mqRed.addEventListener('change',e=>{reducedMotion=e.matches});
const _bufSz=new T.Vector2();

function initPost(){
 try{
  if(!ren.capabilities.isWebGL2)return;
  const gl=ren.getContext();
  if(!gl.getExtension('EXT_color_buffer_float'))return;
  ren.getDrawingBufferSize(_bufSz);
  const rw=max(2,_bufSz.x),rh=max(2,_bufSz.y);
  const bw=max(2,rw>>2),bh=max(2,rh>>2);
  const maxSmp=ren.capabilities.maxSamples||0;
  const wantSmp=maxSmp>=4?4:0;
  const mkSceneRT=smp=>new T.WebGLRenderTarget(rw,rh,{type:T.HalfFloatType,samples:smp,depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const checkRT=rt=>{ren.setRenderTarget(rt);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;ren.setRenderTarget(null);return ok};
  let sceneRT=mkSceneRT(wantSmp);
  if(!checkRT(sceneRT)){
   sceneRT.dispose();
   if(wantSmp>0){sceneRT=mkSceneRT(0);if(!checkRT(sceneRT)){sceneRT.dispose();return}}
   else return;
  }
  const rtOpts={type:T.HalfFloatType,samples:0,depthBuffer:false,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
  const bloomA=new T.WebGLRenderTarget(bw,bh,rtOpts);
  const bloomB=new T.WebGLRenderTarget(bw,bh,rtOpts);
  if(!checkRT(bloomA)||!checkRT(bloomB)){sceneRT.dispose();bloomA.dispose();bloomB.dispose();return}
  // 單一全螢幕三角形（每次後製 pass 僅 1 個三角形、無對角接縫）
  const pGeo=new T.BufferGeometry();
  pGeo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  pGeo.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  const vShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const brightMat=new T.ShaderMaterial({
   toneMapped:false,depthTest:false,depthWrite:false,
   uniforms:{tScene:{value:null},uThresh:{value:TUNE.bloomThresh}},
   vertexShader:vShader,
   fragmentShader:`uniform sampler2D tScene;uniform float uThresh;varying vec2 vUv;
    void main(){
     vec3 c=clamp(max(texture2D(tScene,vUv).rgb,vec3(0.)),vec3(0.),vec3(12.));
     float lum=dot(c,vec3(.2126,.7152,.0722));
     float knee=uThresh*.35;
     float soft=clamp(lum-uThresh+knee,0.,2.*knee);
     soft=soft*soft/(4.*max(knee,1e-4));
     float contrib=max(soft,lum-uThresh)/max(lum,1e-4);
     gl_FragColor=vec4(c*contrib,1.);
    }`
  });
  const blurMat=new T.ShaderMaterial({
   toneMapped:false,depthTest:false,depthWrite:false,
   uniforms:{tTex:{value:null},uDir:{value:new T.Vector2(1/bw,0)}},
   vertexShader:vShader,
   fragmentShader:`uniform sampler2D tTex;uniform vec2 uDir;varying vec2 vUv;
    void main(){
     vec3 c=texture2D(tTex,vUv).rgb*.227027;
     vec2 o1=uDir*1.384615;vec2 o2=uDir*3.230769;
     c+=texture2D(tTex,clamp(vUv+o1,0.,1.)).rgb*.316216;
     c+=texture2D(tTex,clamp(vUv-o1,0.,1.)).rgb*.316216;
     c+=texture2D(tTex,clamp(vUv+o2,0.,1.)).rgb*.070270;
     c+=texture2D(tTex,clamp(vUv-o2,0.,1.)).rgb*.070270;
     gl_FragColor=vec4(c,1.);
    }`
  });
  // 最終合成 pass：泛光＋輕微暗角＋高速邊緣動態模糊＋與 r158 完全一致的 ACESFilmicToneMapping 與 sRGB 轉換
  const compMat=new T.ShaderMaterial({
   toneMapped:false,depthTest:false,depthWrite:false,
   uniforms:{
    tScene:{value:null},tBloom:{value:null},
    uBloomStr:{value:TUNE.bloomStrength},uVigStr:{value:TUNE.vignetteStrength},
    uMotionBlur:{value:0},uExposure:{value:ren.toneMappingExposure}
   },
   vertexShader:vShader,
   fragmentShader:`uniform sampler2D tScene,tBloom;uniform float uBloomStr,uVigStr,uMotionBlur,uExposure;varying vec2 vUv;
    vec3 RRTAndODTFit(vec3 v){vec3 a=v*(v+.0245786)-.000090537;vec3 b=v*(.983729*v+.4329510)+.238081;return a/b;}
    vec3 acesFilm(vec3 c){
     const mat3 inM=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777));
     const mat3 outM=mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602));
     c*=uExposure/.6;c=inM*c;c=RRTAndODTFit(c);c=outM*c;return clamp(c,0.,1.);
    }
    vec3 linToSrgb(vec3 c){
     return mix(pow(c,vec3(.41666))*1.055-vec3(.055),c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));
    }
    void main(){
     vec2 d=vUv-vec2(.5,.5);
     float r=length(d*vec2(1.,.86))*2.;
     // 中央與人物／前方障礙保持 100% 銳利，僅於最外緣施加速度感徑向動態模糊
     float mb=uMotionBlur*smoothstep(.58,1.08,r);
     vec3 hdr;
     if(mb>.0005){
      hdr=vec3(0.);
      for(int i=0;i<6;i++){
       float fi=float(i)/5.-.5;
       hdr+=texture2D(tScene,clamp(vUv-d*(mb*fi*2.),.001,.999)).rgb;
      }
      hdr/=6.;
     }else{
      hdr=texture2D(tScene,vUv).rgb;
     }
     hdr=max(hdr,vec3(0.));
     vec3 bl=max(texture2D(tBloom,vUv).rgb,vec3(0.));
     hdr+=bl*uBloomStr;
     float vig=1.-smoothstep(.64,1.52,r)*uVigStr;
     hdr*=vig;
     vec3 outC=linToSrgb(acesFilm(hdr));
     gl_FragColor=vec4(outC,1.);
    }`
  });
  const pScene=new T.Scene(),pCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(pGeo,compMat);quad.frustumCulled=false;pScene.add(quad);
  post={sceneRT,bloomA,bloomB,bw,bh,scene:pScene,cam:pCam,quad,brightMat,blurMat,compMat};
  postSupported=true;
 }catch(e){postSupported=false;post=null}
}
function resizePost(){
 if(!post)return;
 ren.getDrawingBufferSize(_bufSz);
 const rw=max(2,_bufSz.x),rh=max(2,_bufSz.y);
 const bw=max(2,rw>>2),bh=max(2,rh>>2);
 post.sceneRT.setSize(rw,rh);
 post.bloomA.setSize(bw,bh);
 post.bloomB.setSize(bw,bh);
 post.bw=bw;post.bh=bh;
}
function renderGame(){
 if(!postOn||!postSupported||!post){
  ren.setRenderTarget(null);
  ren.render(scene,cam);
  return;
 }
 // 多個 pass 累加統計，確保 ren.info.render 反映整個畫面總 draw call 與三角形數
 const prevAuto=ren.info.autoReset;
 ren.info.autoReset=false;
 ren.info.reset();
 ren.setRenderTarget(post.sceneRT);
 ren.render(scene,cam);
 post.brightMat.uniforms.tScene.value=post.sceneRT.texture;
 post.quad.material=post.brightMat;
 ren.setRenderTarget(post.bloomA);
 ren.render(post.scene,post.cam);
 post.blurMat.uniforms.tTex.value=post.bloomA.texture;
 post.blurMat.uniforms.uDir.value.set(1/post.bw,0);
 post.quad.material=post.blurMat;
 ren.setRenderTarget(post.bloomB);
 ren.render(post.scene,post.cam);
 post.blurMat.uniforms.tTex.value=post.bloomB.texture;
 post.blurMat.uniforms.uDir.value.set(0,1/post.bh);
 post.quad.material=post.blurMat;
 ren.setRenderTarget(post.bloomA);
 ren.render(post.scene,post.cam);
 const spd=G&&!G.dead?G.v:0;
 const mb=reducedMotion?0:sm(TUNE.motionBlurStartV,TUNE.motionBlurFullV,spd)*TUNE.motionBlurStrength;
 post.compMat.uniforms.tScene.value=post.sceneRT.texture;
 post.compMat.uniforms.tBloom.value=post.bloomA.texture;
 post.compMat.uniforms.uMotionBlur.value=mb;
 post.compMat.uniforms.uExposure.value=ren.toneMappingExposure;
 post.quad.material=post.compMat;
 ren.setRenderTarget(null);
 ren.render(post.scene,post.cam);
 ren.info.autoReset=prevAuto;
}
function size(){const w=innerWidth,h=innerHeight;ren.setPixelRatio(pr);ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();resizePost()}
function quality(raw){if(skip>0){skip--;return}acc+=raw;if(++cnt<50)return;const ms=acc/cnt*1000;acc=cnt=0;
 if(ms>21&&postOn&&postSupported&&!postForced){postOn=false;skip=25}
 else if(ms>21&&pr>1){pr=max(1,pr*.84);size();skip=20}
 else if(ms>27&&sunL.shadow.mapSize.x>1100){sunL.shadow.mapSize.set(1024,1024);sunL.shadow.map?.dispose();sunL.shadow.map=null;skip=30}}
function updateBikeAudio(){
 let best=null,bestD=1e9,bestDs=0,bestLat=0;
 for(const c of cars){
  if(c.k!=='bike'&&c.k!=='obike')continue;
  const ds=c.s-G.s,lat=(c.cx??c.x)-G.x,d=Math.hypot(ds,lat);
  if(d<bestD){bestD=d;best=c;bestDs=ds;bestLat=lat}
 }
 if(best&&!G.dead&&mode==='play'){
  sfx.setBike(1,bestD,bestLat,bestDs);
  if(bestDs>0&&bestD<95&&best.group){
   const pk=bikePacks.find(p=>p.group===best.group);
   if(pk&&!pk.alerted){pk.alerted=true;sfx.packCue(bestLat)}
  }
 }
 else sfx.setBike(0,200,0,0);
}
function frame(now){requestAnimationFrame(frame);const raw=min((now-last)/1000,.25);last=now;const dt=min(raw,.05);
 if(mode==='pause'){return}
 U.t.value+=dt;if(mode!=='over'||G.v>.3){const n=dt>.02?2:1;for(let i=0;i<n;i++)step(dt/n)}
 view(dt);if(mode==='play'){hud();if(!G.dead){sfx.set(G.v,abs(G.sl),G.scr>0?1:0);updateBikeAudio()}else if(G.dead>1.5)finish()}
 renderGame();quality(raw)}
try{ren=new T.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'})}catch(e){$('err').hidden=false}
if(ren){ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=.95;ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFShadowMap;world();size();initPost();addEventListener('resize',size);reset(true);refreshStartUI();
 $('c').addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});requestAnimationFrame(t=>{last=t;frame(t)});
 if(window.__TEST)Object.defineProperty(window.__TEST,'G',{get:()=>G}),Object.assign(window.__TEST,{start,step,view,hud,finish,reset,cars,chunks,hazards,WX,vehTop,jump,centreSec,postAt,sect,rampA,rampH,ditchAt,rightLim,leftLim,fieldSec,fieldL,fieldR,FIELD,extraAt,fieldProps,propSys,LANDMARKS,lmSys,lmPad,ROUTE,stopIdx,realKm,nearStop,nearKm,TUNNELS,tunnelAt,tunnelBerm,shed,DIVIDED,divA,leftShift,leftWall,divWarnSigns,lmSignList,SPEED_SIGNS,workSys,speedSignList,roadTexts,nearSpeedSign,speedSignMats,SEGMENTS,seg,seaD,run,getStart:()=>startIdx,setStart:i=>{const n=Number(i);startIdx=Number.isFinite(n)?clamp(floor(n),0,MAX_START):0;refreshStartUI();return startIdx},reach:()=>reach,setReach:i=>{reach=clamp(floor(Number(i)||0),0,ROUTE.length-1);try{localStorage.setItem('binhai.reach',String(reach))}catch(e){}refreshStartUI();return reach},pass:()=>passPair,packs:bikePacks,spawn:spawnTestObj,kinds:ALL_KINDS,plantBounds:()=>plantSys.bounds(),U,cam,ren,render:renderGame,setPost:v=>{postForced=true;postOn=!!v&&postSupported},stream,at,setMode:m=>mode=m,inp,sfx})}
}
