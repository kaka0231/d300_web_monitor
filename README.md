<a id="zh-tw"></a>

<p align="right">
  <strong>繁體中文</strong> | <a href="#english">English</a>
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

---

<a id="english"></a>

<p align="right">
  <a href="#zh-tw">↑ 繁體中文</a> | <strong>English</strong>
</p>

# LDROBOT D300 / LD19 Smart Proximity Detection Radar

A real-time web-based proximity detection monitor built for the **LDROBOT D300 (LD19)** 360° ToF LiDAR on **Windows (Google Chrome / Microsoft Edge)**. Powered by the browser's native **Web Serial API** (CP2102 USB-to-UART at `230400 bps`), it runs directly in the browser with no ROS, Python, or extra runtime required.

- **Live Demo (HTTPS, Zero Install)**: https://d300-web-monitor.vercel.app

## ✨ Features

- **360° Real-Time Radar Visualization**: Full JavaScript port of the LD19 47-byte binary packet protocol with CRC8 checksum validation, rendering live 360° point clouds and threshold rings.
- **3-Stage Proximity Alerts**:
  - `> 50 cm`: Green safe state.
  - `≤ 50 cm`: Yellow warning state.
  - `≤ 20 cm`: Red danger state — **entire website pulses red**, triggers an in-page alert modal, sends a Windows Desktop Notification, and plays an alarm chime.
- **Selectable Alert Sounds**: Includes a gentle convenience-store doorbell chime (`E5 → C5`), a minimal soft chime, and a sharp alarm beep, with instant preview and mute controls.
- **Anti-False-Alarm & Filtering Controls**:
  - One-click **Anti-False-Alarm toggle** (minimum cluster points, sustain hold delay in ms, minimum confidence, and near-noise cutoff).
  - **Custom Detection Angle Sector**: Supports wrap-around ranges across `0°` (e.g., `300° → 60°` for front ±60°) with quick presets and visual sector overlays.
  - **Static Background Learning**: Samples the static environment for 1.5s to subtract fixed walls/furniture so only newly approaching objects trigger alerts.
- **Analytics & Data Export**:
  - **3-Zone Front Monitor**: Independent live readouts for Front-Left (`270°–330°`), Front-Center (`330°–30°`), and Front-Right (`30°–90°`).
  - **30-Second Distance Trend Chart + Approach Speed (`cm/s`)**.
  - **Event Log Export**: Export alert logs to `CSV` (with UTF-8 BOM for Windows Excel) or `JSON`.
- **Remote Push Alerts & Persistent Settings**: Supports **Discord Webhook**, **Telegram Bot**, and **Generic JSON Webhook** notifications. All settings are automatically saved to `localStorage`.
- **Built-in Simulation Mode**: Test the entire UI without hardware by dragging a virtual obstacle on the radar canvas or using the `80 cm / 38 cm / 14 cm` quick buttons.

## 🚀 Getting Started

### Option 1: Use the Live Website (Recommended)
1. Plug your LDROBOT D300 into your Windows PC via its CP2102 USB-to-UART adapter.
2. Open https://d300-web-monitor.vercel.app in **Google Chrome** or **Microsoft Edge**.
3. Click **"🔌 連接 D300 (COM 埠)"** and select your CP2102 COM port to start scanning.

### Option 2: Run Locally on Windows
1. Clone this repository:
   ```powershell
   git clone https://github.com/kaka0231/d300_web_monitor.git
   ```
2. Double-click `start_windows.bat` inside the folder.
3. A zero-dependency PowerShell HTTP server will start on `http://localhost:8080` and open your browser automatically.

## 📁 Project Structure

| File | Description |
| :--- | :--- |
| `index.html` | Main radar dashboard markup |
| `style.css` | Responsive dark theme and yellow/red alert state styling |
| `ld19_parser.js` | LD19 / D300 47-byte serial frame parser with CRC8 verification |
| `app.js` | Web Serial controller, state machine, Canvas rendering, Web Audio & Webhook logic |
| `start_windows.bat` / `server.ps1` | One-click Windows local static server launcher |
