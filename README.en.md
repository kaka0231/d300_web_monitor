<p align="right">
  <a href="README.md">繁體中文</a> | <strong>English</strong>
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
