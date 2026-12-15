<p align="right">
  <strong>繁體中文</strong> | <a href="README.en.md">English</a>
</p>

# LDROBOT D300 / LD19 智慧物件接近偵測雷達系統

專為 **Windows Chrome / Microsoft Edge** 設計的 **LDROBOT D300 (LD19)** 360° 雷射雷達網頁即時監控系統。透過瀏覽器內建的 **Web Serial API** 直連 USB 串列埠（CP2102，230400 bps），無需安裝 ROS、Python 或額外驅動程式即可在網頁即時偵測物件接近。

- **線上版（HTTPS，免安裝）**：https://d300-web-monitor.vercel.app

## ✨ 功能特色

- **360° 即時雷達掃描**：完整移植 LD19 47-byte 二進位通訊協議與 CRC8 校驗，即時繪製 360° 點雲與距離警戒圈。
- **三段式距離警報**：
  - `> 50 cm`：綠色安全狀態。
  - `≤ 50 cm`：黃色警戒狀態。
  - `≤ 20 cm`：紅色危險狀態 — **整個網站閃爍變紅**、彈出緊急警報視窗、發送 Windows 桌面通知並播放提示音。
- **多種提示音效**：內建「溫和叮咚（便利商店門鈴）」、「極簡輕提示」與「急促蜂鳴警報」，支援一鍵試聽與靜音。
- **防誤報與精準過濾**：
  - 一鍵開關「🛡️ 防誤報」過濾（連續點數聚類、持續觸發延遲 ms、最低置信度、過近雜訊忽略）。
  - **限定偵測角度範圍**：支援跨 0° 設定（例如 `300° → 60°` 代表正前方 ±60°）與快捷預設按鈕。
  - **靜態背景學習**：1.5 秒自動記錄固定牆壁與支架並扣除，只針對新靠近的移動物件報警。
- **視覺化監控與資料匯出**：
  - **前方三區域即時監控**：獨立顯示左前 (`270°~330°`)、正前 (`330°~30°`)、右前 (`30°~90°`) 最近距離。
  - **30 秒即時距離趨勢圖 + 接近速度 (`cm/s`)**。
  - **事件紀錄匯出**：支援下載 `CSV`（含 UTF-8 BOM，Windows Excel 開啟不亂碼）與 `JSON`。
- **遠端推播與自動記憶**：支援 **Discord Webhook / Telegram Bot / 通用 JSON Webhook** 遠端警報通知，所有設定自動記憶於瀏覽器 `localStorage`。
- **內建模擬測試模式**：未接上硬體時也可拖曳虛擬物件或按 `80 cm / 38 cm / 14 cm` 快捷按鈕完整測試。

## 🚀 使用方式

### 方法一：直接開啟線上版（推薦）
1. 將 LDROBOT D300 透過 CP2102 USB 轉串列埠模組連接至 Windows 電腦。
2. 使用 **Google Chrome** 或 **Microsoft Edge** 開啟：https://d300-web-monitor.vercel.app
3. 點擊 **「🔌 連接 D300 (COM 埠)」** 並選擇對應的 COM 埠即可開始偵測。

### 方法二：Windows 本機執行
1. 下載或 clone 本倉庫：
   ```powershell
   git clone https://github.com/kaka0231/d300_web_monitor.git
   ```
2. 進入資料夾，直接雙擊執行 `start_windows.bat`。
3. 系統會透過 Windows 內建 PowerShell 啟動 `http://localhost:8080` 並自動開啟瀏覽器。

## 📁 檔案結構

| 檔案 | 說明 |
| :--- | :--- |
| `index.html` | 雷達監控主網頁介面 |
| `style.css` | 響應式深色介面與黃／紅警報狀態主題 |
| `ld19_parser.js` | LD19 / D300 47-byte 串列埠封包與 CRC8 解析器 |
| `app.js` | Web Serial 連線、狀態機、Canvas 繪圖、音效與 Webhook 主程式 |
| `start_windows.bat` / `server.ps1` | Windows 免安裝本機伺服器一鍵啟動腳本 |
