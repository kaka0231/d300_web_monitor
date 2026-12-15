# LDROBOT D300 / LD19 智慧物件接近偵測雷達系統

專為 Windows Chrome / Edge 設計的 LDROBOT D300 (LD19) 360° LiDAR 網頁即時監控系統，透過 Web Serial API 直連 USB COM 埠（230400 bps）。

## 功能特色
- 360° 即時雷達點雲掃描（內建 LD19 47-byte 協議與 CRC8 校驗）
- 50 cm 黃色警戒 / 20 cm 紅色危險（全頁變紅 + 彈出視窗 + Windows 桌面通知 + 門鈴音效）
- 可調偵測角度範圍、靜態背景學習、防誤報聚類與延遲過濾
- 前方三區域即時監控、30 秒距離趨勢圖與接近速度計算
- 事件紀錄匯出 CSV / JSON、Discord / Telegram / Webhook 遠端推播

## 使用方式
- **線上版（HTTPS）**：直接使用已部署的 Vercel 網址（支援 Web Serial API 與桌面通知）
- **Windows 本機版**：雙擊執行 `start_windows.bat`，以 Chrome / Edge 開啟 `http://localhost:8080`
