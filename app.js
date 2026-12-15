/**
 * LDROBOT D300 / LD19 Windows 智慧網頁監控主程式
 * 功能包含：
 * 1. 50cm 黃色警戒 / 20cm 紅色危險（全頁變紅 + 彈窗 + Windows 桌面通知 + 蜂鳴聲）
 * 2. 可自訂偵測角度範圍（支援跨 0° 與扇形視覺化）
 * 3. 背景學習（一鍵扣除固定牆壁／支架）
 * 4. 防單點雜訊（連續點數聚類 + 持續時間過濾）
 * 5. 中文語音播報警報（Web Speech API）
 * 6. 警報紀錄匯出 CSV / JSON
 * 7. 即時距離變化曲線圖（30 秒）+ 接近速度計算 (cm/s)
 * 8. 前方三區域即時監控（左前 / 正前 / 右前）
 * 9. 設定自動記憶（localStorage）
 * 10. 遠端推播通知（Discord / Telegram / 通用 Webhook）
 */

const STORAGE_KEY = "d300_monitor_settings_v2";

const DEFAULT_SETTINGS = {
  warnThreshold: 50,
  dangerThreshold: 20,
  minValidDist: 3,
  minConfidence: 50,
  minClusterPoints: 3,
  minHoldMs: 200,
  antiFalseEnable: true,
  maxRangeDisplay: "150",
  angleEnable: false,
  angleStart: 300,
  angleEnd: 60,
  bgSubtractEnable: false,
  bgMarginCm: 8,
  soundEnabled: true,
  soundType: "doorbell",
  desktopNotifEnabled: false,
  popupAlertEnable: false,
  webhookEnable: false,
  webhookType: "discord",
  webhookUrl: "",
  tgBotToken: "",
  tgChatId: ""
};

const ui = {
  body: document.body,
  btnConnect: document.getElementById("btnConnect"),
  btnDisconnect: document.getElementById("btnDisconnect"),
  btnSimToggle: document.getElementById("btnSimToggle"),
  btnNotifPerm: document.getElementById("btnNotifPerm"),
  btnSoundToggle: document.getElementById("btnSoundToggle"),
  btnAntiFalseToggle: document.getElementById("btnAntiFalseToggle"),
  btnTestSound: document.getElementById("btnTestSound"),
  btnMuteTemp: document.getElementById("btnMuteTemp"),
  btnCloseModal: document.getElementById("btnCloseModal"),
  btnClearLog: document.getElementById("btnClearLog"),
  btnExportCsv: document.getElementById("btnExportCsv"),
  btnExportJson: document.getElementById("btnExportJson"),
  btnResetSettings: document.getElementById("btnResetSettings"),
  btnLearnBg: document.getElementById("btnLearnBg"),
  btnClearBg: document.getElementById("btnClearBg"),
  btnTestWebhook: document.getElementById("btnTestWebhook"),

  serialWarning: document.getElementById("serialWarning"),
  dangerBanner: document.getElementById("dangerBanner"),
  dangerBannerText: document.getElementById("dangerBannerText"),
  dangerModal: document.getElementById("dangerModal"),
  modalDangerThresh: document.getElementById("modalDangerThresh"),
  modalDistance: document.getElementById("modalDistance"),
  modalAngle: document.getElementById("modalAngle"),

  statusBadge: document.getElementById("statusBadge"),
  minDistanceVal: document.getElementById("minDistanceVal"),
  minAngleVal: document.getElementById("minAngleVal"),
  lidarSpeedVal: document.getElementById("lidarSpeedVal"),
  pointCountVal: document.getElementById("pointCountVal"),

  warnThreshold: document.getElementById("warnThreshold"),
  dangerThreshold: document.getElementById("dangerThreshold"),
  minValidDist: document.getElementById("minValidDist"),
  minConfidence: document.getElementById("minConfidence"),
  minClusterPoints: document.getElementById("minClusterPoints"),
  minHoldMs: document.getElementById("minHoldMs"),
  antiFalseEnable: document.getElementById("antiFalseEnable"),
  antiFalseBox: document.getElementById("antiFalseBox"),
  maxRangeDisplay: document.getElementById("maxRangeDisplay"),
  soundType: document.getElementById("soundType"),
  popupAlertEnable: document.getElementById("popupAlertEnable"),

  angleEnable: document.getElementById("angleEnable"),
  angleSettingsBox: document.getElementById("angleSettingsBox"),
  angleStart: document.getElementById("angleStart"),
  angleEnd: document.getElementById("angleEnd"),

  bgSubtractEnable: document.getElementById("bgSubtractEnable"),
  bgMarginCm: document.getElementById("bgMarginCm"),
  bgStatusText: document.getElementById("bgStatusText"),

  webhookEnable: document.getElementById("webhookEnable"),
  webhookType: document.getElementById("webhookType"),
  webhookUrlRow: document.getElementById("webhookUrlRow"),
  webhookUrl: document.getElementById("webhookUrl"),
  telegramRows: document.getElementById("telegramRows"),
  tgBotToken: document.getElementById("tgBotToken"),
  tgChatId: document.getElementById("tgChatId"),

  zoneLeft: document.getElementById("zoneLeft"),
  zoneLeftVal: document.getElementById("zoneLeftVal"),
  zoneLeftAng: document.getElementById("zoneLeftAng"),
  zoneFront: document.getElementById("zoneFront"),
  zoneFrontVal: document.getElementById("zoneFrontVal"),
  zoneFrontAng: document.getElementById("zoneFrontAng"),
  zoneRight: document.getElementById("zoneRight"),
  zoneRightVal: document.getElementById("zoneRightVal"),
  zoneRightAng: document.getElementById("zoneRightAng"),

  approachSpeedBadge: document.getElementById("approachSpeedBadge"),
  eventLog: document.getElementById("eventLog"),
  canvas: document.getElementById("radarCanvas"),
  trendCanvas: document.getElementById("trendCanvas"),

  simControls: document.getElementById("simControls"),
  simHint: document.getElementById("simHint"),
  simDistSlider: document.getElementById("simDistSlider"),
  simDistLabel: document.getElementById("simDistLabel")
};

const ctx = ui.canvas.getContext("2d");
const trendCtx = ui.trendCanvas.getContext("2d");

// ==================== 系統狀態 ====================
let serialPort = null;
let serialReader = null;
let isConnected = false;
let isSimulating = false;
let simTimer = null;
let simTarget = { distCm: 75, angleDeg: 35 };

let currentState = "idle"; // "idle" | "safe" | "warning" | "danger"
let pendingState = null;
let pendingStateSince = 0;

let latestPoints = [];
let closestPoint = null;
let lastApproachSpeed = 0; // cm/s，正數代表接近中

// 歷史距離曲線（保留最近 30 秒）
const TREND_WINDOW_MS = 30000;
let trendHistory = []; // [{ t: ms, distCm: number | null }]

// 結構化事件紀錄（供 CSV / JSON 匯出）
let eventRecords = [];

// 背景學習狀態（360 度各 1° 一格）
let bgMap = null; // Float32Array(360) 或 null
let isLearningBg = false;
let bgLearnBuffer = null;
let bgLearnTimer = null;

// 通知、音效、Webhook 防洗版控制
let soundEnabled = true;
let desktopNotifEnabled = false;
let audioCtx = null;
let lastBeepTime = 0;
let lastNotifTime = 0;
let lastWebhookTime = 0;
let modalDismissedDuringDanger = false;
let lastModalDismissTime = 0;

const parser = new LD19Parser(handleScanFrame);

// ==================== 初始化 ====================
function init() {
  if (!("serial" in navigator)) {
    ui.serialWarning.classList.remove("hidden");
    ui.btnConnect.disabled = true;
  }

  loadSettings();
  updateNotifButtonLabel();
  updateSoundButton();
  updateAntiFalseUI();
  updateWebhookFieldVisibility();
  bindEvents();
  drawRadar([], null);
  drawTrendChart();
}

// ==================== localStorage 設定自動記憶 ====================
function loadSettings() {
  let saved = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (_) {
    saved = {};
  }
  const s = { ...DEFAULT_SETTINGS, ...saved };

  ui.warnThreshold.value = s.warnThreshold;
  ui.dangerThreshold.value = s.dangerThreshold;
  ui.minValidDist.value = s.minValidDist;
  ui.minConfidence.value = s.minConfidence;
  ui.minClusterPoints.value = s.minClusterPoints;
  ui.minHoldMs.value = s.minHoldMs;
  ui.antiFalseEnable.checked = Boolean(s.antiFalseEnable);
  ui.maxRangeDisplay.value = String(s.maxRangeDisplay);

  ui.angleEnable.checked = Boolean(s.angleEnable);
  ui.angleStart.value = s.angleStart;
  ui.angleEnd.value = s.angleEnd;
  ui.angleSettingsBox.classList.toggle("disabled-box", !ui.angleEnable.checked);

  ui.bgSubtractEnable.checked = Boolean(s.bgSubtractEnable);
  ui.bgMarginCm.value = s.bgMarginCm;

  soundEnabled = Boolean(s.soundEnabled);
  desktopNotifEnabled = Boolean(s.desktopNotifEnabled);
  ui.soundType.value = s.soundType || "doorbell";
  ui.popupAlertEnable.checked = Boolean(s.popupAlertEnable);

  ui.webhookEnable.checked = Boolean(s.webhookEnable);
  ui.webhookType.value = s.webhookType;
  ui.webhookUrl.value = s.webhookUrl;
  ui.tgBotToken.value = s.tgBotToken;
  ui.tgChatId.value = s.tgChatId;
}

function saveSettings() {
  const s = {
    warnThreshold: Number(ui.warnThreshold.value) || 50,
    dangerThreshold: Number(ui.dangerThreshold.value) || 20,
    minValidDist: Number(ui.minValidDist.value) || 3,
    minConfidence: Number(ui.minConfidence.value) || 50,
    minClusterPoints: Number(ui.minClusterPoints.value) || 3,
    minHoldMs: Number(ui.minHoldMs.value) || 0,
    antiFalseEnable: ui.antiFalseEnable.checked,
    maxRangeDisplay: ui.maxRangeDisplay.value,
    angleEnable: ui.angleEnable.checked,
    angleStart: Number(ui.angleStart.value) || 0,
    angleEnd: Number(ui.angleEnd.value) || 360,
    bgSubtractEnable: ui.bgSubtractEnable.checked,
    bgMarginCm: Number(ui.bgMarginCm.value) || 8,
    soundEnabled,
    soundType: ui.soundType.value || "doorbell",
    desktopNotifEnabled,
    popupAlertEnable: ui.popupAlertEnable.checked,
    webhookEnable: ui.webhookEnable.checked,
    webhookType: ui.webhookType.value,
    webhookUrl: ui.webhookUrl.value.trim(),
    tgBotToken: ui.tgBotToken.value.trim(),
    tgChatId: ui.tgChatId.value.trim()
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch (_) {
    // ignore storage quota errors
  }
}

function resetSettings() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}
  loadSettings();
  updateNotifButtonLabel();
  updateSoundButton();
  updateAntiFalseUI();
  updateWebhookFieldVisibility();
  drawRadar(latestPoints, closestPoint);
  drawTrendChart();
  addLog("已恢復所有設定為預設值。", "info");
}

function updateAntiFalseUI() {
  const enabled = ui.antiFalseEnable.checked;
  ui.antiFalseBox.classList.toggle("disabled-box", !enabled);
  ui.btnAntiFalseToggle.textContent = enabled ? "🛡️ 防誤報：開" : "⚡ 防誤報：關 (即時)";
  ui.btnAntiFalseToggle.classList.toggle("active", enabled);
}

// ==================== 事件綁定 ====================
function bindEvents() {
  ui.btnConnect.addEventListener("click", connectSerial);
  ui.btnDisconnect.addEventListener("click", disconnectSerial);
  ui.btnSimToggle.addEventListener("click", toggleSimulation);
  ui.btnNotifPerm.addEventListener("click", requestNotificationPermission);
  ui.btnSoundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundButton();
    saveSettings();
  });
  ui.btnTestSound.addEventListener("click", () => {
    playAlarmSound(true);
  });
  ui.soundType.addEventListener("change", () => {
    saveSettings();
    playAlarmSound(true);
  });
  ui.btnAntiFalseToggle.addEventListener("click", () => {
    ui.antiFalseEnable.checked = !ui.antiFalseEnable.checked;
    updateAntiFalseUI();
    saveSettings();
    addLog(
      ui.antiFalseEnable.checked
        ? "已開啟防誤報過濾（點數聚類、延遲確認與置信度過濾）。"
        : "已關閉防誤報過濾（進入即時無延遲靈敏模式）。",
      "info"
    );
  });
  ui.antiFalseEnable.addEventListener("change", () => {
    updateAntiFalseUI();
    saveSettings();
    addLog(
      ui.antiFalseEnable.checked
        ? "已開啟防誤報過濾（點數聚類、延遲確認與置信度過濾）。"
        : "已關閉防誤報過濾（進入即時無延遲靈敏模式）。",
      "info"
    );
  });
  ui.btnMuteTemp.addEventListener("click", () => {
    soundEnabled = false;
    updateSoundButton();
    saveSettings();
  });

  ui.btnCloseModal.addEventListener("click", () => {
    ui.dangerModal.classList.add("hidden");
    modalDismissedDuringDanger = true;
    lastModalDismissTime = Date.now();
  });

  ui.popupAlertEnable.addEventListener("change", () => {
    if (!ui.popupAlertEnable.checked) {
      ui.dangerModal.classList.add("hidden");
    }
    saveSettings();
  });

  ui.btnResetSettings.addEventListener("click", resetSettings);
  ui.btnClearLog.addEventListener("click", () => {
    ui.eventLog.innerHTML = "";
    eventRecords = [];
  });
  ui.btnExportCsv.addEventListener("click", exportCsv);
  ui.btnExportJson.addEventListener("click", exportJson);

  // 一般設定欄位變更自動儲存 + 重繪
  const autoSaveInputs = [
    ui.warnThreshold,
    ui.dangerThreshold,
    ui.minValidDist,
    ui.minConfidence,
    ui.minClusterPoints,
    ui.minHoldMs,
    ui.maxRangeDisplay,
    ui.bgSubtractEnable,
    ui.bgMarginCm,
    ui.webhookEnable,
    ui.webhookType,
    ui.webhookUrl,
    ui.tgBotToken,
    ui.tgChatId
  ];
  autoSaveInputs.forEach((el) => {
    el.addEventListener("change", () => {
      saveSettings();
      updateWebhookFieldVisibility();
      drawRadar(latestPoints, closestPoint);
      drawTrendChart();
    });
    if (el.tagName === "INPUT" && el.type === "number") {
      el.addEventListener("input", () => {
        saveSettings();
        drawRadar(latestPoints, closestPoint);
        drawTrendChart();
      });
    }
  });

  // 偵測角度範圍設定
  const onAngleSettingChange = () => {
    ui.angleSettingsBox.classList.toggle("disabled-box", !ui.angleEnable.checked);
    saveSettings();
    drawRadar(latestPoints, closestPoint);
  };
  ui.angleEnable.addEventListener("change", () => {
    onAngleSettingChange();
    addLog(
      ui.angleEnable.checked
        ? `已啟用限定角度偵測：${ui.angleStart.value}° → ${ui.angleEnd.value}°`
        : "已切換為 360° 全向偵測。",
      "info"
    );
  });
  ui.angleStart.addEventListener("input", onAngleSettingChange);
  ui.angleEnd.addEventListener("input", onAngleSettingChange);

  document.querySelectorAll(".angle-presets button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.full === "true") {
        ui.angleEnable.checked = false;
        onAngleSettingChange();
        addLog("已切換為 360° 全向偵測。", "info");
      } else {
        ui.angleEnable.checked = true;
        ui.angleStart.value = btn.dataset.start;
        ui.angleEnd.value = btn.dataset.end;
        onAngleSettingChange();
        addLog(`已套用偵測角度：${btn.dataset.start}° → ${btn.dataset.end}°`, "info");
      }
    });
  });

  // 背景學習按鈕
  ui.btnLearnBg.addEventListener("click", startLearnBackground);
  ui.btnClearBg.addEventListener("click", clearBackground);

  // Webhook 測試按鈕
  ui.btnTestWebhook.addEventListener("click", () => {
    sendRemoteWebhook({ distanceCm: 15.0, angle: 0 }, true);
  });

  // 模擬模式滑桿與快捷按鈕
  ui.simDistSlider.addEventListener("input", (e) => {
    simTarget.distCm = Number(e.target.value);
    ui.simDistLabel.textContent = `${simTarget.distCm} cm`;
    if (isSimulating) emitSimulatedFrame();
  });

  document.querySelectorAll(".sim-quick-btns button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = Number(btn.dataset.dist);
      simTarget.distCm = d;
      ui.simDistSlider.value = d;
      ui.simDistLabel.textContent = `${d} cm`;

      // 若目前啟用了限定偵測角度，且虛擬物件不在該角度內，自動將物件移至偵測扇形中央
      if (ui.angleEnable.checked && !isAngleInSector(simTarget.angleDeg)) {
        const start = ((Number(ui.angleStart.value) || 0) % 360 + 360) % 360;
        const end = ((Number(ui.angleEnd.value) || 0) % 360 + 360) % 360;
        const span = start <= end ? end - start : 360 - start + end;
        simTarget.angleDeg = (start + span / 2) % 360;
      }

      // 立即送出兩幀模擬資料（確保即使開著防誤報也能快速反應）
      if (isSimulating) {
        modalDismissedDuringDanger = false;
        emitSimulatedFrame();
      }
    });
  });

  // 模擬模式下可用滑鼠在雷達圖上拖曳虛擬物件
  let dragging = false;
  const updateSimFromMouse = (evt) => {
    if (!isSimulating) return;
    const rect = ui.canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * ui.canvas.width;
    const y = ((evt.clientY - rect.top) / rect.height) * ui.canvas.height;
    const cx = ui.canvas.width / 2;
    const cy = ui.canvas.height / 2;
    const maxRadiusPx = ui.canvas.width * 0.44;
    const maxRangeCm = Number(ui.maxRangeDisplay.value);

    const dx = x - cx;
    const dy = y - cy;
    const distPx = Math.hypot(dx, dy);
    const distCm = Math.max(5, Math.min(maxRangeCm, Math.round((distPx / maxRadiusPx) * maxRangeCm)));

    let angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (angleDeg < 0) angleDeg += 360;

    simTarget.distCm = distCm;
    simTarget.angleDeg = angleDeg;
    ui.simDistSlider.value = Math.min(150, distCm);
    ui.simDistLabel.textContent = `${distCm} cm`;
  };

  ui.canvas.addEventListener("mousedown", (e) => {
    if (!isSimulating) return;
    dragging = true;
    updateSimFromMouse(e);
  });
  window.addEventListener("mousemove", (e) => {
    if (dragging) updateSimFromMouse(e);
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
  });
}

// ==================== Web Serial 連線 (Windows COM 埠) ====================
async function connectSerial() {
  if (isSimulating) stopSimulation();

  try {
    serialPort = await navigator.serial.requestPort();
    await serialPort.open({
      baudRate: 230400,
      dataBits: 8,
      stopBits: 1,
      parity: "none"
    });

    isConnected = true;
    parser.reset();
    trendHistory = [];
    ui.btnConnect.classList.add("hidden");
    ui.btnDisconnect.classList.remove("hidden");
    addLog("已成功連接 D300 雷達 (230400 bps)，開始接收掃描資料。", "safe");

    readSerialLoop();
  } catch (err) {
    addLog(`連接失敗或已取消：${err.message}`, "warn");
  }
}

async function readSerialLoop() {
  while (serialPort && serialPort.readable && isConnected) {
    serialReader = serialPort.readable.getReader();
    try {
      while (true) {
        const { value, done } = await serialReader.read();
        if (done) break;
        if (value) parser.feed(value);
      }
    } catch (err) {
      if (isConnected) addLog(`串列埠讀取錯誤：${err.message}`, "danger");
    } finally {
      serialReader.releaseLock();
    }
  }
}

async function disconnectSerial() {
  isConnected = false;
  try {
    if (serialReader) {
      await serialReader.cancel();
      serialReader = null;
    }
    if (serialPort) {
      await serialPort.close();
      serialPort = null;
    }
  } catch (_) {}

  ui.btnConnect.classList.remove("hidden");
  ui.btnDisconnect.classList.add("hidden");
  setSystemState("idle", null);
  updateZonesDisplay(null, null, null);
  drawRadar([], null);
  addLog("已中斷 D300 雷達連線。", "info");
}

// ==================== 模擬測試模式 ====================
function toggleSimulation() {
  if (isSimulating) stopSimulation();
  else startSimulation();
}

function emitSimulatedFrame() {
  const points = [];
  // 背景牆壁約 120~140 cm
  for (let deg = 0; deg < 360; deg += 2) {
    const noise = (Math.random() - 0.5) * 3;
    points.push({
      angle: deg,
      distanceCm: 130 + Math.sin((deg * Math.PI) / 90) * 8 + noise,
      confidence: 210
    });
  }
  // 模擬接近中的物件（佔約 16° 寬度）
  for (let offset = -8; offset <= 8; offset += 1.5) {
    const a = (simTarget.angleDeg + offset + 360) % 360;
    const noise = (Math.random() - 0.5) * 0.6;
    points.push({
      angle: a,
      distanceCm: Math.max(4, simTarget.distCm + Math.abs(offset) * 0.25 + noise),
      confidence: 235
    });
  }
  handleScanFrame({ points, speedHz: 10.0 });
}

function startSimulation() {
  if (isConnected) disconnectSerial();
  isSimulating = true;
  trendHistory = [];
  ui.btnSimToggle.classList.add("active");
  ui.btnSimToggle.textContent = "⏹️ 停止模擬測試";
  ui.simControls.classList.remove("hidden");
  ui.simHint.classList.remove("hidden");
  addLog("已啟動模擬模式：可拖曳虛擬物件測試 50cm / 20cm 警報、角度與背景扣除。", "info");

  emitSimulatedFrame();
  simTimer = setInterval(emitSimulatedFrame, 100);
}

function stopSimulation() {
  isSimulating = false;
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
  ui.btnSimToggle.classList.remove("active");
  ui.btnSimToggle.textContent = "🧪 啟動模擬測試";
  ui.simControls.classList.add("hidden");
  ui.simHint.classList.add("hidden");
  setSystemState("idle", null);
  updateZonesDisplay(null, null, null);
  drawRadar([], null);
  addLog("已停止模擬測試。", "info");
}

// ==================== 背景學習（扣除靜態牆壁） ====================
function startLearnBackground() {
  if (!isConnected && !isSimulating) {
    addLog("請先連接 D300 或啟動模擬模式，再進行背景學習。", "warn");
    return;
  }
  isLearningBg = true;
  bgLearnBuffer = new Float32Array(360).fill(9999);
  ui.btnLearnBg.disabled = true;
  ui.btnLearnBg.textContent = "⏳ 學習環境背景中...";
  ui.bgStatusText.textContent = "正在掃描並記錄目前靜態環境（請保持人員暫時離開）...";

  if (bgLearnTimer) clearTimeout(bgLearnTimer);
  bgLearnTimer = setTimeout(() => {
    isLearningBg = false;
    bgMap = bgLearnBuffer;
    ui.bgSubtractEnable.checked = true;
    ui.btnLearnBg.disabled = false;
    ui.btnLearnBg.textContent = "📸 重新學習背景";
    ui.bgStatusText.textContent = "✅ 已完成背景學習並自動啟用！固定牆壁將不再觸發警報。";
    saveSettings();
    addLog("已完成環境背景學習，已啟用靜態背景扣除。", "safe");
  }, 1500);
}

function clearBackground() {
  bgMap = null;
  isLearningBg = false;
  if (bgLearnTimer) clearTimeout(bgLearnTimer);
  ui.bgSubtractEnable.checked = false;
  ui.btnLearnBg.disabled = false;
  ui.btnLearnBg.textContent = "📸 學習環境背景 (1.5秒)";
  ui.bgStatusText.textContent = "已清除背景資料。";
  saveSettings();
  addLog("已清除靜態背景模型。", "info");
}

function isStaticBackgroundPoint(pt) {
  if (!ui.bgSubtractEnable.checked || !bgMap) return false;
  const margin = Number(ui.bgMarginCm.value) || 8;
  const bin = Math.floor(((pt.angle % 360) + 360) % 360);
  const bgDist = bgMap[bin];
  if (bgDist >= 9000) return false;
  return pt.distanceCm >= bgDist - margin;
}

// ==================== 角度範圍判斷 ====================
function isAngleInRange(angleDeg, startDeg, endDeg) {
  const start = ((startDeg % 360) + 360) % 360;
  const end = ((endDeg % 360) + 360) % 360;
  const a = ((angleDeg % 360) + 360) % 360;
  if (start <= end) return a >= start && a <= end;
  return a >= start || a <= end;
}

function isAngleInSector(angleDeg) {
  if (!ui.angleEnable.checked) return true;
  const start = Number(ui.angleStart.value) || 0;
  const end = Number(ui.angleEnd.value);
  if (isNaN(end) || (start === 0 && end >= 360)) return true;
  return isAngleInRange(angleDeg, start, end);
}

// ==================== 防單點雜訊：連續點數聚類過濾 ====================
function filterClusterPoints(foregroundPts, minCluster) {
  if (minCluster <= 1 || foregroundPts.length === 0) return foregroundPts;

  const sorted = [...foregroundPts].sort((a, b) => a.angle - b.angle);
  const clusters = [];
  let current = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const angleGap = curr.angle - prev.angle;
    const distGap = Math.abs(curr.distanceCm - prev.distanceCm);
    if (angleGap <= 6.0 && distGap <= 15.0) {
      current.push(curr);
    } else {
      clusters.push(current);
      current = [curr];
    }
  }
  clusters.push(current);

  // 處理 360° 跨 0° 頭尾相連的聚類
  if (clusters.length > 1) {
    const first = clusters[0][0];
    const lastCluster = clusters[clusters.length - 1];
    const last = lastCluster[lastCluster.length - 1];
    const wrapGap = 360 - last.angle + first.angle;
    if (wrapGap <= 6.0 && Math.abs(first.distanceCm - last.distanceCm) <= 15.0) {
      clusters[0] = [...lastCluster, ...clusters[0]];
      clusters.pop();
    }
  }

  const kept = [];
  for (const c of clusters) {
    if (c.length >= minCluster) {
      for (const p of c) kept.push(p);
    }
  }
  return kept;
}

// ==================== 核心偵測與狀態機 ====================
function handleScanFrame({ points, speedHz }) {
  const antiFalseOn = ui.antiFalseEnable.checked;
  const minValidCm = antiFalseOn ? Number(ui.minValidDist.value) || 3 : 0.1;
  const minConf = antiFalseOn ? Number(ui.minConfidence.value) || 0 : 0;
  const warnCm = Number(ui.warnThreshold.value) || 50;
  const dangerCm = Number(ui.dangerThreshold.value) || 20;
  const minCluster = antiFalseOn ? Math.max(1, Number(ui.minClusterPoints.value) || 1) : 1;
  const holdMs = antiFalseOn ? Math.max(0, Number(ui.minHoldMs.value) || 0) : 0;

  const validPoints = [];
  const activeForeground = [];

  for (const pt of points) {
    if (pt.distanceCm < minValidCm || pt.distanceCm > 1200 || pt.confidence < minConf) {
      continue;
    }

    // 若正在學習環境背景，記錄每個 1° 方向的最近距離
    if (isLearningBg && bgLearnBuffer) {
      const bin = Math.floor(((pt.angle % 360) + 360) % 360);
      if (pt.distanceCm < bgLearnBuffer[bin]) {
        bgLearnBuffer[bin] = pt.distanceCm;
      }
    }

    const inSector = isAngleInSector(pt.angle);
    const isBg = isStaticBackgroundPoint(pt);
    const enriched = { ...pt, inSector, isBg, isNoise: false };
    validPoints.push(enriched);

    if (inSector && !isBg) {
      activeForeground.push(enriched);
    }
  }

  // 防單點雜訊聚類過濾
  const clustered = filterClusterPoints(activeForeground, minCluster);
  const keptSet = new Set(clustered);
  for (const p of activeForeground) {
    if (!keptSet.has(p)) p.isNoise = true;
  }

  // 找最近物件 & 前方三區域最近距離
  let minPt = null;
  let zLeft = null;
  let zFront = null;
  let zRight = null;

  for (const pt of clustered) {
    if (!minPt || pt.distanceCm < minPt.distanceCm) minPt = pt;
    if (isAngleInRange(pt.angle, 270, 330)) {
      if (!zLeft || pt.distanceCm < zLeft.distanceCm) zLeft = pt;
    } else if (isAngleInRange(pt.angle, 330, 30)) {
      if (!zFront || pt.distanceCm < zFront.distanceCm) zFront = pt;
    } else if (isAngleInRange(pt.angle, 30, 90)) {
      if (!zRight || pt.distanceCm < zRight.distanceCm) zRight = pt;
    }
  }

  latestPoints = validPoints;
  closestPoint = minPt;

  // 更新趨勢歷史與接近速度
  updateTrendAndSpeed(minPt ? minPt.distanceCm : null);

  // 更新儀表板與三區域
  ui.lidarSpeedVal.textContent = `${speedHz.toFixed(1)} Hz`;
  ui.pointCountVal.textContent = String(clustered.length);
  updateZonesDisplay(zLeft, zFront, zRight, warnCm, dangerCm);

  // 決定目標狀態並套用「持續時間過濾 (minHoldMs)」
  let rawState = "safe";
  if (minPt) {
    ui.minDistanceVal.textContent = minPt.distanceCm.toFixed(1);
    ui.minAngleVal.textContent = `${minPt.angle.toFixed(1)}°`;
    if (minPt.distanceCm <= dangerCm) rawState = "danger";
    else if (minPt.distanceCm <= warnCm) rawState = "warning";
  } else {
    ui.minDistanceVal.textContent = "--";
    ui.minAngleVal.textContent = "--°";
  }

  const now = Date.now();
  if (rawState === "safe") {
    pendingState = null;
    setSystemState("safe", minPt, warnCm, dangerCm);
  } else if (rawState === currentState) {
    pendingState = null;
    setSystemState(rawState, minPt, warnCm, dangerCm);
  } else {
    // 升級為 warning / danger 需持續滿 holdMs
    if (pendingState !== rawState) {
      pendingState = rawState;
      pendingStateSince = now;
    }
    if (now - pendingStateSince >= holdMs) {
      pendingState = null;
      setSystemState(rawState, minPt, warnCm, dangerCm);
    }
  }

  drawRadar(validPoints, minPt);
  drawTrendChart();
}

function updateZonesDisplay(zLeft, zFront, zRight, warnCm = 50, dangerCm = 20) {
  const applyZone = (box, valEl, angEl, pt) => {
    box.classList.remove("zone-safe", "zone-warning", "zone-danger");
    if (!pt) {
      box.classList.add("zone-safe");
      valEl.textContent = "-- cm";
      angEl.textContent = "--°";
      return;
    }
    valEl.textContent = `${pt.distanceCm.toFixed(1)} cm`;
    angEl.textContent = `${pt.angle.toFixed(0)}°`;
    if (pt.distanceCm <= dangerCm) box.classList.add("zone-danger");
    else if (pt.distanceCm <= warnCm) box.classList.add("zone-warning");
    else box.classList.add("zone-safe");
  };

  applyZone(ui.zoneLeft, ui.zoneLeftVal, ui.zoneLeftAng, zLeft);
  applyZone(ui.zoneFront, ui.zoneFrontVal, ui.zoneFrontAng, zFront);
  applyZone(ui.zoneRight, ui.zoneRightVal, ui.zoneRightAng, zRight);
}

function setSystemState(newState, minPt, warnCm = 50, dangerCm = 20) {
  const prevState = currentState;
  currentState = newState;

  ui.body.classList.remove("state-safe", "state-warning", "state-danger");

  if (newState === "idle") {
    ui.body.classList.add("state-safe");
    ui.statusBadge.textContent = "等待連線";
    ui.dangerBanner.classList.add("hidden");
    ui.dangerModal.classList.add("hidden");
    modalDismissedDuringDanger = false;
    return;
  }

  if (newState === "safe") {
    ui.body.classList.add("state-safe");
    ui.statusBadge.textContent = "🟢 安全範圍";
    ui.dangerBanner.classList.add("hidden");
    ui.dangerModal.classList.add("hidden");
    modalDismissedDuringDanger = false;

    if (prevState === "warning" || prevState === "danger") {
      addLog("物件已遠離，恢復安全狀態。", "safe", minPt);
    }
    return;
  }

  if (newState === "warning") {
    ui.body.classList.add("state-warning");
    ui.statusBadge.textContent = `🟡 接近警戒 (≤ ${warnCm} cm)`;
    ui.dangerBanner.classList.add("hidden");
    ui.dangerModal.classList.add("hidden");
    modalDismissedDuringDanger = false;

    if (prevState !== "warning") {
      addLog(
        `黃色警戒：偵測到物件接近至 ${minPt.distanceCm.toFixed(1)} cm（方位 ${minPt.angle.toFixed(0)}°）`,
        "warn",
        minPt
      );
    }
    return;
  }

  if (newState === "danger") {
    ui.body.classList.add("state-danger");
    ui.statusBadge.textContent = `🔴 危險警報！(≤ ${dangerCm} cm)`;

    ui.dangerBanner.classList.remove("hidden");
    ui.dangerBannerText.textContent = `危險警報！物件已接近至 ${minPt.distanceCm.toFixed(1)} cm（方位 ${minPt.angle.toFixed(0)}°）！`;

    ui.modalDangerThresh.textContent = String(dangerCm);
    ui.modalDistance.textContent = `${minPt.distanceCm.toFixed(1)} cm`;
    ui.modalAngle.textContent = `${minPt.angle.toFixed(1)}°`;
    const isEditingField =
      document.activeElement &&
      ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName);
    const inDismissCooldown = Date.now() - lastModalDismissTime < 15000;
    if (
      ui.popupAlertEnable.checked &&
      !modalDismissedDuringDanger &&
      !inDismissCooldown &&
      !isEditingField
    ) {
      ui.dangerModal.classList.remove("hidden");
    } else if (!ui.popupAlertEnable.checked) {
      ui.dangerModal.classList.add("hidden");
    }

    if (prevState !== "danger") {
      addLog(
        `🚨 紅色危險警報！物件距離僅 ${minPt.distanceCm.toFixed(1)} cm（方位 ${minPt.angle.toFixed(0)}°）`,
        "danger",
        minPt
      );
      triggerDesktopNotification(minPt);
      sendRemoteWebhook(minPt, false);
    }

    playAlarmSound(false);
  }
}

// ==================== 即時距離趨勢與接近速度 ====================
function updateTrendAndSpeed(distCm) {
  const now = Date.now();
  trendHistory.push({ t: now, distCm });

  // 清除 30 秒前的舊資料
  const cutoff = now - TREND_WINDOW_MS;
  while (trendHistory.length > 0 && trendHistory[0].t < cutoff) {
    trendHistory.shift();
  }

  // 取約 0.5 秒前的點估算接近速度 (cm/s)
  let speed = 0;
  if (distCm !== null && trendHistory.length >= 2) {
    const targetTime = now - 500;
    let ref = null;
    for (let i = trendHistory.length - 2; i >= 0; i--) {
      if (trendHistory[i].distCm !== null) {
        ref = trendHistory[i];
        if (trendHistory[i].t <= targetTime) break;
      }
    }
    if (ref && now - ref.t >= 120) {
      const dtSec = (now - ref.t) / 1000;
      // 距離變小 -> 正值（接近中）
      speed = (ref.distCm - distCm) / dtSec;
    }
  }
  lastApproachSpeed = lastApproachSpeed * 0.65 + speed * 0.35;

  const rounded = lastApproachSpeed.toFixed(1);
  if (lastApproachSpeed > 3) {
    ui.approachSpeedBadge.textContent = `⚡ 接近中：+${rounded} cm/s`;
    ui.approachSpeedBadge.classList.add("approaching");
  } else if (lastApproachSpeed < -3) {
    ui.approachSpeedBadge.textContent = `遠離中：${rounded} cm/s`;
    ui.approachSpeedBadge.classList.remove("approaching");
  } else {
    ui.approachSpeedBadge.textContent = `接近速度：0.0 cm/s`;
    ui.approachSpeedBadge.classList.remove("approaching");
  }
}

function drawTrendChart() {
  const w = ui.trendCanvas.width;
  const h = ui.trendCanvas.height;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxY = Number(ui.maxRangeDisplay.value) || 150;
  const warnCm = Number(ui.warnThreshold.value) || 50;
  const dangerCm = Number(ui.dangerThreshold.value) || 20;

  trendCtx.fillStyle = currentState === "danger" ? "#260505" : "#060b16";
  trendCtx.fillRect(0, 0, w, h);

  const yOf = (cm) => padT + plotH * (1 - Math.min(maxY, Math.max(0, cm)) / maxY);

  // Y 軸網格線
  trendCtx.font = "11px Segoe UI, sans-serif";
  trendCtx.strokeStyle = "rgba(148, 163, 184, 0.14)";
  trendCtx.fillStyle = "#94a3b8";
  trendCtx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    const val = Math.round((maxY * i) / 3);
    const y = yOf(val);
    trendCtx.beginPath();
    trendCtx.moveTo(padL, y);
    trendCtx.lineTo(w - padR, y);
    trendCtx.stroke();
    trendCtx.fillText(`${val}`, 8, y + 4);
  }

  // 50 cm 黃線 & 20 cm 紅線
  if (warnCm <= maxY) {
    const wy = yOf(warnCm);
    trendCtx.save();
    trendCtx.setLineDash([5, 4]);
    trendCtx.strokeStyle = "rgba(250, 204, 21, 0.75)";
    trendCtx.beginPath();
    trendCtx.moveTo(padL, wy);
    trendCtx.lineTo(w - padR, wy);
    trendCtx.stroke();
    trendCtx.restore();
  }
  if (dangerCm <= maxY) {
    const dy = yOf(dangerCm);
    trendCtx.save();
    trendCtx.setLineDash([4, 3]);
    trendCtx.strokeStyle = "rgba(239, 68, 68, 0.85)";
    trendCtx.beginPath();
    trendCtx.moveTo(padL, dy);
    trendCtx.lineTo(w - padR, dy);
    trendCtx.stroke();
    trendCtx.restore();
  }

  // 繪製距離折線
  const now = Date.now();
  if (trendHistory.length > 1) {
    trendCtx.beginPath();
    let started = false;
    for (const item of trendHistory) {
      if (item.distCm === null) {
        started = false;
        continue;
      }
      const x = padL + plotW * (1 - (now - item.t) / TREND_WINDOW_MS);
      const y = yOf(item.distCm);
      if (!started) {
        trendCtx.moveTo(x, y);
        started = true;
      } else {
        trendCtx.lineTo(x, y);
      }
    }
    trendCtx.strokeStyle =
      currentState === "danger" ? "#f87171" : currentState === "warning" ? "#facc15" : "#38bdf8";
    trendCtx.lineWidth = 2.2;
    trendCtx.stroke();
  }

  // X 軸文字
  trendCtx.fillStyle = "#64748b";
  trendCtx.fillText("-30s", padL, h - 6);
  trendCtx.fillText("-15s", padL + plotW / 2 - 12, h - 6);
  trendCtx.fillText("現在", w - padR - 24, h - 6);
}

// ==================== Windows 桌面通知、音效 & 中文語音 ====================
async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    addLog("此瀏覽器不支援桌面通知功能。", "warn");
    return;
  }

  // 若目前已開啟，點擊即可關閉
  if (desktopNotifEnabled) {
    desktopNotifEnabled = false;
    saveSettings();
    updateNotifButtonLabel();
    addLog("已關閉 Windows 桌面彈出通知。", "info");
    return;
  }

  // 若瀏覽器先前已授權，直接切換為開啟
  if (Notification.permission === "granted") {
    desktopNotifEnabled = true;
    saveSettings();
    updateNotifButtonLabel();
    addLog("已開啟 Windows 桌面彈出通知！", "safe");
    return;
  }

  // 若瀏覽器已明確封鎖，提示使用者至網址列設定解除
  if (Notification.permission === "denied") {
    desktopNotifEnabled = false;
    saveSettings();
    updateNotifButtonLabel();
    addLog("瀏覽器已封鎖通知權限，請點擊網址列左側圖示將「通知」改為允許後再開啟。", "warn");
    return;
  }

  // 尚未詢問過權限時才跳出授權請求
  const result = await Notification.requestPermission();
  if (result === "granted") {
    desktopNotifEnabled = true;
    saveSettings();
    updateNotifButtonLabel();
    addLog("已啟用 Windows 桌面彈出通知！", "safe");
    new Notification("LD300 雷達系統", {
      body: "桌面通知已就緒，當物件進入危險距離時會立即彈出警報。"
    });
  } else {
    desktopNotifEnabled = false;
    saveSettings();
    updateNotifButtonLabel();
    addLog("未授予桌面通知權限，桌面通知保持關閉。", "warn");
  }
}

function updateNotifButtonLabel() {
  if (!("Notification" in window)) {
    ui.btnNotifPerm.textContent = "🔔 通知不支援";
    ui.btnNotifPerm.classList.remove("active");
    return;
  }
  if (desktopNotifEnabled && Notification.permission === "granted") {
    ui.btnNotifPerm.textContent = "🔔 桌面通知：開";
    ui.btnNotifPerm.classList.add("active");
  } else {
    ui.btnNotifPerm.textContent = "🔕 桌面通知：關";
    ui.btnNotifPerm.classList.remove("active");
  }
}

function triggerDesktopNotification(minPt) {
  if (!desktopNotifEnabled) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const now = Date.now();
  if (now - lastNotifTime < 4000) return;
  lastNotifTime = now;

  new Notification("🚨 LD300 危險接近警報！", {
    body: `偵測到物件距離僅 ${minPt.distanceCm.toFixed(1)} cm（方位 ${minPt.angle.toFixed(0)}°）！`,
    requireInteraction: true
  });
}

function updateSoundButton() {
  ui.btnSoundToggle.textContent = soundEnabled ? "🔔 音效：開" : "🔇 音效：關";
}

function playAlarmSound(forcePreview = false) {
  if (!forcePreview && !soundEnabled) return;

  const type = ui.soundType.value || "doorbell";
  const cooldownMs = type === "doorbell" ? 2200 : type === "soft" ? 1600 : 900;
  const now = Date.now();
  if (!forcePreview && now - lastBeepTime < cooldownMs) return;
  lastBeepTime = now;

  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t = audioCtx.currentTime;

    if (type === "doorbell") {
      // 溫和叮咚聲（類似便利商店門鈴：柔和雙音 E5 -> C5，帶自然餘韻）
      const playChimeNote = (freq, startOffset, duration) => {
        const osc = audioCtx.createOscillator();
        const overtone = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const overtoneGain = audioCtx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t + startOffset);

        // 輕微泛音讓音色更像真實電子門鈴
        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(freq * 2, t + startOffset);
        overtoneGain.gain.setValueAtTime(0.03, t + startOffset);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0005, t + startOffset + duration * 0.7);

        gain.gain.setValueAtTime(0.001, t + startOffset);
        gain.gain.linearRampToValueAtTime(0.22, t + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + startOffset + duration);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(t + startOffset);
        overtone.start(t + startOffset);
        osc.stop(t + startOffset + duration);
        overtone.stop(t + startOffset + duration);
      };

      playChimeNote(659.25, 0.0, 0.55);   // 叮 (E5)
      playChimeNote(523.25, 0.28, 0.85);  // 咚 (C5)
    } else if (type === "soft") {
      // 極簡輕提示音（單音柔和滴聲，適合戴耳機）
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(784, t); // G5
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    } else {
      // 原本的急促蜂鳴警報
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.18);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  } catch (_) {}
}

function getDirectionLabel(angleDeg) {
  const a = ((angleDeg % 360) + 360) % 360;
  if (a >= 315 || a < 45) return "正前方";
  if (a >= 45 && a < 135) return "右側";
  if (a >= 135 && a < 225) return "後方";
  return "左側";
}

// ==================== 遠端通知（Discord / Telegram / Webhook） ====================
function updateWebhookFieldVisibility() {
  const isTg = ui.webhookType.value === "telegram";
  ui.webhookUrlRow.classList.toggle("hidden", isTg);
  ui.telegramRows.classList.toggle("hidden", !isTg);
}

async function sendRemoteWebhook(minPt, isTest = false) {
  if (!isTest && !ui.webhookEnable.checked) return;

  const now = Date.now();
  if (!isTest && now - lastWebhookTime < 10000) return; // 10 秒冷卻
  lastWebhookTime = now;

  const type = ui.webhookType.value;
  const timeStr = new Date().toLocaleString("zh-TW", { hour12: false });
  const text = isTest
    ? `🧪 [LD300 測試推播] 遠端通知連線成功！（${timeStr}）`
    : `🚨 [LD300 危險警報] 偵測到物件距離僅 ${minPt.distanceCm.toFixed(1)} cm（${getDirectionLabel(minPt.angle)} ${minPt.angle.toFixed(0)}°）！時間：${timeStr}`;

  try {
    if (type === "telegram") {
      const token = ui.tgBotToken.value.trim();
      const chatId = ui.tgChatId.value.trim();
      if (!token || !chatId) {
        addLog("Telegram 推播失敗：請填寫 Bot Token 與 Chat ID。", "warn");
        return;
      }
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      addLog(isTest ? "Telegram 測試推播成功！" : "已發送 Telegram 危險警報推播。", "safe");
    } else {
      const url = ui.webhookUrl.value.trim();
      if (!url) {
        addLog("Webhook 推播失敗：請先填寫 Webhook URL。", "warn");
        return;
      }
      const payload =
        type === "discord"
          ? { content: text }
          : {
              event: isTest ? "test" : "danger",
              message: text,
              distanceCm: Number(minPt.distanceCm.toFixed(1)),
              angleDeg: Number(minPt.angle.toFixed(1)),
              timestamp: new Date().toISOString()
            };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      addLog(isTest ? "Webhook 測試推播成功！" : "已發送遠端 Webhook 危險警報。", "safe");
    }
  } catch (err) {
    addLog(`遠端推播發送失敗：${err.message}`, "warn");
  }
}

// ==================== 繪製 360° 雷達圖 ====================
function drawRadar(points, minPt) {
  const w = ui.canvas.width;
  const h = ui.canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const maxRadiusPx = w * 0.44;
  const maxRangeCm = Number(ui.maxRangeDisplay.value) || 150;
  const warnCm = Number(ui.warnThreshold.value) || 50;
  const dangerCm = Number(ui.dangerThreshold.value) || 20;

  ctx.fillStyle = currentState === "danger" ? "#260505" : "#060b16";
  ctx.fillRect(0, 0, w, h);

  // 同心圓
  ctx.lineWidth = 1;
  ctx.font = "12px Segoe UI, sans-serif";
  for (const ratio of [0.25, 0.5, 0.75, 1.0]) {
    const r = maxRadiusPx * ratio;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.stroke();

    const labelCm = Math.round(maxRangeCm * ratio);
    ctx.fillStyle = "rgba(148, 163, 184, 0.65)";
    ctx.fillText(`${labelCm} cm`, cx + 6, cy - r + 14);
  }

  // 十字方位線
  ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
  ctx.beginPath();
  ctx.moveTo(cx - maxRadiusPx, cy);
  ctx.lineTo(cx + maxRadiusPx, cy);
  ctx.moveTo(cx, cy - maxRadiusPx);
  ctx.lineTo(cx, cy + maxRadiusPx);
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.fillText("0° (前)", cx - 18, cy - maxRadiusPx - 8);
  ctx.fillText("90°", cx + maxRadiusPx + 6, cy + 4);
  ctx.fillText("180°", cx - 14, cy + maxRadiusPx + 16);
  ctx.fillText("270°", cx - maxRadiusPx - 32, cy + 4);

  // 50 cm 黃色警戒圈
  if (warnCm <= maxRangeCm) {
    const warnR = (warnCm / maxRangeCm) * maxRadiusPx;
    ctx.beginPath();
    ctx.arc(cx, cy, warnR, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(250, 204, 21, 0.06)";
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 20 cm 紅色危險圈
  if (dangerCm <= maxRangeCm) {
    const dangerR = (dangerCm / maxRangeCm) * maxRadiusPx;
    ctx.beginPath();
    ctx.arc(cx, cy, dangerR, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(239, 68, 68, 0.16)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(239, 68, 68, 0.95)";
    ctx.stroke();
  }

  // 限定角度偵測扇形
  if (ui.angleEnable.checked) {
    const startDeg = ((Number(ui.angleStart.value) || 0) % 360 + 360) % 360;
    const endDeg = ((Number(ui.angleEnd.value) || 0) % 360 + 360) % 360;
    const startRad = ((startDeg - 90) * Math.PI) / 180;
    const endRad = ((endDeg - 90) * Math.PI) / 180;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, maxRadiusPx, startRad, endRad, false);
    ctx.closePath();
    ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
    ctx.fill();

    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(startRad) * maxRadiusPx, cy + Math.sin(startRad) * maxRadiusPx);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(endRad) * maxRadiusPx, cy + Math.sin(endRad) * maxRadiusPx);
    ctx.stroke();
    ctx.restore();
  }

  // 繪製雷達點
  for (const pt of points) {
    if (pt.distanceCm > maxRangeCm) continue;
    const rad = (pt.angle * Math.PI) / 180;
    const r = (pt.distanceCm / maxRangeCm) * maxRadiusPx;
    const px = cx + Math.sin(rad) * r;
    const py = cy - Math.cos(rad) * r;

    const dimmed = pt.inSector === false || pt.isBg === true || pt.isNoise === true;
    if (dimmed) {
      ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
    } else if (pt.distanceCm <= dangerCm) {
      ctx.fillStyle = "#ff4d4f";
    } else if (pt.distanceCm <= warnCm) {
      ctx.fillStyle = "#facc15";
    } else {
      ctx.fillStyle = "#22c55e";
    }

    ctx.beginPath();
    ctx.arc(px, py, dimmed ? 2 : 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 標記最近物件
  if (minPt && minPt.distanceCm <= maxRangeCm) {
    const rad = (minPt.angle * Math.PI) / 180;
    const r = (minPt.distanceCm / maxRangeCm) * maxRadiusPx;
    const tx = cx + Math.sin(rad) * r;
    const ty = cy - Math.cos(rad) * r;

    const color =
      minPt.distanceCm <= dangerCm
        ? "#ef4444"
        : minPt.distanceCm <= warnCm
        ? "#facc15"
        : "#38bdf8";

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tx, ty, 8, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 中心雷達本體
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = "#38bdf8";
  ctx.fill();
}

// ==================== 事件紀錄 & CSV / JSON 匯出 ====================
function addLog(message, type = "info", pt = null) {
  const nowDate = new Date();
  const timeStr = nowDate.toLocaleTimeString("zh-TW", { hour12: false });

  eventRecords.push({
    timestamp: nowDate.toISOString(),
    localTime: nowDate.toLocaleString("zh-TW", { hour12: false }),
    level: type,
    distanceCm: pt ? Number(pt.distanceCm.toFixed(1)) : "",
    angleDeg: pt ? Number(pt.angle.toFixed(1)) : "",
    approachSpeedCmPerSec: Number(lastApproachSpeed.toFixed(1)),
    message
  });
  if (eventRecords.length > 500) eventRecords.shift();

  const li = document.createElement("li");
  li.textContent = `[${timeStr}] ${message}`;
  li.className = `log-${type}`;
  ui.eventLog.prepend(li);

  while (ui.eventLog.children.length > 40) {
    ui.eventLog.removeChild(ui.eventLog.lastChild);
  }
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportCsv() {
  if (eventRecords.length === 0) {
    addLog("目前沒有可匯出的事件紀錄。", "warn");
    return;
  }
  const header = "時間,等級,距離(cm),角度(deg),接近速度(cm/s),訊息";
  const rows = eventRecords.map((r) => {
    const safeMsg = `"${String(r.message).replace(/"/g, '""')}"`;
    return `${r.localTime},${r.level},${r.distanceCm},${r.angleDeg},${r.approachSpeedCmPerSec},${safeMsg}`;
  });
  // 加上 UTF-8 BOM (\uFEFF)，確保 Windows Excel 開啟中文不亂碼
  const csv = "\uFEFF" + [header, ...rows].join("\r\n");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  downloadFile(`ld300_events_${stamp}.csv`, csv, "text/csv;charset=utf-8");
}

function exportJson() {
  if (eventRecords.length === 0) {
    addLog("目前沒有可匯出的事件紀錄。", "warn");
    return;
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  downloadFile(
    `ld300_events_${stamp}.json`,
    JSON.stringify(eventRecords, null, 2),
    "application/json;charset=utf-8"
  );
}

init();
