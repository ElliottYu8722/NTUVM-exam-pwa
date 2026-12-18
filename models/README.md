# 3D 寵物 `.glb` 外部精雕模型製作與匯入規格（Phase 6）

本目錄用於存放可選的外部 `.glb` 精雕寵物模型。專案採用「混合漸進替換架構」：
- 載入中、離線缺檔、無網路或未啟用 `.glb` 的品種，系統會自動無縫顯示 Phase 4–5 程式化寫實模型，絕不白畫面或報錯。
- `service-worker.js` 已將 `models/*.glb` 分流至按需動態快取（`ntuvm-models-v1`，Cache-First + 上限 16 筆淘汰），不會塞爆 `CACHE_CORE` 拖慢首次載入。

---

## 1. Blender 匯出規格

| 項目 | 規格要求 | 說明 |
| :--- | :--- | :--- |
| **檔案格式** | Binary glTF 2.0 (`.glb`) | 單檔內嵌貼圖，避免外部 `.bin`/圖檔路徑遺失 |
| **單位與比例** | 公尺（Meters, `1 BU = 1 m`） | 執行前請 `Ctrl+A → Apply All Transforms`（Scale = `1, 1, 1`） |
| **座標系與朝向** | **Y-Up**、**+Z 朝前**（正面看鏡頭） | 若模型面向 `-Y` 或 `-Z`，匯出前旋轉對齊，或在 `GLB_REGISTRY` 設定 `yawOffset` |
| **接地高度** | 腳底最低點對齊 **`Y = 0`** | 載入器會自動執行 `Box3` 高度正規化與 `min.y === 0` 校正，但原檔接地可避免樞軸偏移 |
| **面數預算** | **3,000 – 8,000 Triangles** | 兼顧手機 GPU 60 FPS 與毛髮輪廓細緻度 |
| **貼圖格式** | **WebP**（BaseColor / Roughness / Normal，最大 `1024×1024`） | BaseColor 使用 sRGB；Roughness/Normal 使用 Linear |
| **壓縮與體積** | **Draco 幾何壓縮 + WebP 貼圖**，單檔目標 **300 – 800 KB** | 建議使用 `gltf-transform optimize in.glb out.glb --compress draco --texture-compress webp` |
| **材質與色調** | PBR `MeshStandardMaterial` | 避免過高 `emissive` 或 `metalness`；載入器會自動收斂 `envMapIntensity <= 0.72` 以配合 Phase 4B 曝光基準（`0.86`） |

---

## 2. 標準骨骼／節點命名（相容服飾與 Phase 5 生物動態）

`Pet3D.mapGlbSockets()` 會以不分大小寫方式自動對應下列節點名稱，讓既有衣服、飾品、對話框高度與互動動畫無縫相容。若缺少可選節點，系統會自動補建安全掛點群組（不會報錯）：

| 程式介面 | 建議節點／骨骼名稱（任一皆可） | 用途 |
| :--- | :--- | :--- |
| `U.upper` | `Upper` / `Torso` / `Spine` / `Chest` | 身體呼吸起伏、胸背帶／衣服掛載 |
| `U.head` | `Head` / `Socket_Head` / `Bone_Head` | 視線轉頭、項圈／帽子掛載、`headPos()` 定位 |
| `U.tail` | `Tail` / `Tail_01` / `Tail_Base` | 尾巴搖擺與速度跟隨 |
| `U.legs` | `Leg_FL`, `Leg_FR`, `Leg_BL`, `Leg_BR` | 四肢步態擺動（前左、前右、後左、後右） |
| `U.ears` | `Ear_L`, `Ear_R` | 情緒與互動耳部微動 |
| `U.eyes` | `Eye_L`, `Eye_R` | 不規則雙眨眼控制 |

---

## 3. 放入第一隻 `.glb` 模型的操作步驟

1. **準備並壓縮模型**
   將依上述規格製作完成的模型命名為對應品種 ID，例如美國短毛貓 `ash.glb` 或柴犬 `shiba.glb`，放入本目錄：
   ```text
   models/ash.glb
   ```
   （若使用 Draco 壓縮，請確認已設定 `Pet3D.setDracoDecoderPath(...)` 或於同目錄放入解碼器，並在該品種註冊項設定 `draco: true`。）

2. **在 `pet-3d.js` 啟用品種槽位**
   開啟 `pet-3d.js`，找到 `GLB_REGISTRY` 並將對應品種的 `enabled` 改為 `true`：
   ```js
   ash: { url: './models/ash.glb', enabled: true, targetHeight: null, yawOffset: 0, draco: false, label: '美國短毛貓' }
   ```
   *(若模型需要旋轉 180° 才朝向 +Z，將 `yawOffset` 設為 `Math.PI`；`targetHeight: null` 代表自動對齊原程式化模型身高。)*

3. **執行驗證測試**
   ```bash
   for f in tests/*.cjs; do node "$f" || exit 1; done
   ```
   確認所有單元與降級測試全數通過。

4. **本機實機檢視與離線測試**
   - 啟動本機伺服器開啟寵物房間，確認該品種會先顯示程式化模型再無縫切換為 `.glb`，且腳底貼地（無浮空／穿地）、陰影自然、穿脫衣服與互動動作正常。
   - 開啟瀏覽器 DevTools → Network 切換 **Offline** 重新整理，驗證已快取的 `.glb` 可從 `ntuvm-models-v1` 讀取，而未下載或移除了 `.glb` 的品種會自動回退至程式化寫實模型。
