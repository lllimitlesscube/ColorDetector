(() => {
  "use strict";

  // Processing grid dimensions (16:9 aspect ratio for fast real-time CV)
  const PROC_W = 160;
  const PROC_H = 90;
  const TOTAL_CELLS = PROC_W * PROC_H;

  // Color definitions (IDs 1..4)
  const COLORS = {
    1: { code: "RED", thai: "สีแดง", stroke: "#ff3b4e", bg: "rgba(255, 59, 78, 0.9)" },
    2: { code: "GREEN", thai: "สีเขียว", stroke: "#22c55e", bg: "rgba(34, 197, 94, 0.9)" },
    3: { code: "BLUE", thai: "สีน้ำเงิน", stroke: "#3b82f6", bg: "rgba(59, 130, 246, 0.9)" },
    4: { code: "YELLOW", thai: "สีเหลือง", stroke: "#facc15", bg: "rgba(250, 204, 21, 0.95)", darkText: true }
  };

  // DOM Elements
  const video = document.getElementById("webcamVideo");
  const canvas = document.getElementById("outputCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });

  const stageOverlay = document.getElementById("stageOverlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const btnStartCam = document.getElementById("btnStartCam");
  const btnDemoMode = document.getElementById("btnDemoMode");
  const btnQuit = document.getElementById("btnQuit");
  const btnOverlayStart = document.getElementById("btnOverlayStart");
  const btnOverlayDemo = document.getElementById("btnOverlayDemo");

  const statusPill = document.getElementById("statusPill");
  const statusText = document.getElementById("statusText");
  const liveBadge = document.getElementById("liveBadge");
  const resolutionLabel = document.getElementById("resolutionLabel");
  const fpsBadge = document.getElementById("fpsBadge");

  const chkMirror = document.getElementById("chkMirror");
  const chkMultiObject = document.getElementById("chkMultiObject");
  const rangeMinArea = document.getElementById("rangeMinArea");
  const minAreaVal = document.getElementById("minAreaVal");
  const rangeSat = document.getElementById("rangeSat");
  const satVal = document.getElementById("satVal");

  const detectedHero = document.getElementById("detectedHero");
  const heroCode = document.getElementById("heroCode");
  const heroThai = document.getElementById("heroThai");

  const countEls = {
    RED: document.getElementById("count-RED"),
    GREEN: document.getElementById("count-GREEN"),
    BLUE: document.getElementById("count-BLUE"),
    YELLOW: document.getElementById("count-YELLOW")
  };
  const legendItems = document.querySelectorAll(".color-item");

  // Offscreen processing canvas
  const procCanvas = document.createElement("canvas");
  procCanvas.width = PROC_W;
  procCanvas.height = PROC_H;
  const procCtx = procCanvas.getContext("2d", { willReadFrequently: true });

  // Pre-allocated buffers for connected-component labeling
  const labelGrid = new Uint8Array(TOTAL_CELLS);
  const visited = new Uint8Array(TOTAL_CELLS);
  const bfsQueue = new Int32Array(TOTAL_CELLS);

  // Runtime state
  let mode = "idle"; // "idle" | "camera" | "demo" | "closed"
  let stream = null;
  let rafId = null;
  let lastFpsTime = performance.now();
  let frameCounter = 0;
  let demoStartTime = performance.now();

  // Settings
  let minAreaPercent = parseFloat(rangeMinArea.value);
  let minSaturation = parseInt(rangeSat.value, 10);

  rangeMinArea.addEventListener("input", () => {
    minAreaPercent = parseFloat(rangeMinArea.value);
    minAreaVal.textContent = `${minAreaPercent.toFixed(1)}%`;
  });

  rangeSat.addEventListener("input", () => {
    minSaturation = parseInt(rangeSat.value, 10);
    satVal.textContent = String(minSaturation);
  });

  /**
   * Convert RGB (0..255) to Hue (0..360), Saturation (0..255), Value (0..255)
   * and classify into RED(1), GREEN(2), BLUE(3), YELLOW(4), or 0 (none).
   */
  function classifyPixel(r, g, b, satThreshold) {
    const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const delta = max - min;

    // Ignore very dark pixels
    if (max < 50) return 0;

    // Saturation scaled 0..255
    const sat = max === 0 ? 0 : (delta * 255) / max;
    if (sat < satThreshold || delta < 18) return 0;

    // Hue in degrees (0..360)
    let hue = 0;
    if (max === r) {
      hue = ((g - b) / delta) % 6;
    } else if (max === g) {
      hue = (b - r) / delta + 2;
    } else {
      hue = (r - g) / delta + 4;
    }
    hue *= 60;
    if (hue < 0) hue += 360;

    // Classify the 4 basic colors
    if (hue >= 338 || hue <= 16) return 1; // RED
    if (hue >= 36 && hue <= 68) return 4;  // YELLOW
    if (hue >= 76 && hue <= 165) return 2; // GREEN
    if (hue >= 190 && hue <= 258) return 3; // BLUE

    return 0;
  }

  /**
   * Detect contiguous color regions on the PROC_W x PROC_H grid.
   * Returns sorted array of detections: { colorId, minX, minY, maxX, maxY, area }
   */
  function detectColorRegions(imageData) {
    const data = imageData.data;
    const minCells = Math.max(8, Math.round((minAreaPercent / 100) * TOTAL_CELLS));

    // 1. Classify all pixels into labelGrid
    for (let i = 0, p = 0; i < TOTAL_CELLS; i++, p += 4) {
      labelGrid[i] = classifyPixel(data[p], data[p + 1], data[p + 2], minSaturation);
      visited[i] = 0;
    }

    const detections = [];

    // 2. 4-connected BFS to group adjacent same-color pixels into bounding boxes
    for (let idx = 0; idx < TOTAL_CELLS; idx++) {
      const colorId = labelGrid[idx];
      if (colorId === 0 || visited[idx]) continue;

      let head = 0;
      let tail = 0;
      bfsQueue[tail++] = idx;
      visited[idx] = 1;

      let minX = idx % PROC_W;
      let maxX = minX;
      let minY = (idx / PROC_W) | 0;
      let maxY = minY;
      let area = 0;

      while (head < tail) {
        const curr = bfsQueue[head++];
        const cx = curr % PROC_W;
        const cy = (curr / PROC_W) | 0;
        area++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        // Up
        if (cy > 0) {
          const n = curr - PROC_W;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
        // Down
        if (cy < PROC_H - 1) {
          const n = curr + PROC_W;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
        // Left
        if (cx > 0) {
          const n = curr - 1;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
        // Right
        if (cx < PROC_W - 1) {
          const n = curr + 1;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
      }

      if (area >= minCells) {
        detections.push({ colorId, minX, minY, maxX, maxY, area });
      }
    }

    detections.sort((a, b) => b.area - a.area);
    if (!chkMultiObject.checked && detections.length > 1) {
      return [detections[0]];
    }
    return detections;
  }

  /**
   * Draw bounding boxes and real-time color names on the output canvas.
   */
  function drawDetections(detections) {
    const scaleX = canvas.width / PROC_W;
    const scaleY = canvas.height / PROC_H;

    for (const det of detections) {
      const color = COLORS[det.colorId];
      const x = Math.round(det.minX * scaleX);
      const y = Math.round(det.minY * scaleY);
      const w = Math.max(12, Math.round((det.maxX - det.minX + 1) * scaleX));
      const h = Math.max(12, Math.round((det.maxY - det.minY + 1) * scaleY));

      // Main bounding rectangle
      ctx.save();
      ctx.strokeStyle = color.stroke;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      // Corner accents
      const corner = Math.min(18, Math.floor(Math.min(w, h) * 0.25));
      ctx.lineWidth = 5;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x, y + corner); ctx.lineTo(x, y); ctx.lineTo(x + corner, y);
      // Top-right
      ctx.moveTo(x + w - corner, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + corner);
      // Bottom-left
      ctx.moveTo(x, y + h - corner); ctx.lineTo(x, y + h); ctx.lineTo(x + corner, y + h);
      // Bottom-right
      ctx.moveTo(x + w - corner, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - corner);
      ctx.stroke();

      // Label pill
      const labelText = `${color.code} (${color.thai})`;
      ctx.font = "700 16px Inter, 'Noto Sans Thai', sans-serif";
      const textMetrics = ctx.measureText(labelText);
      const padX = 10;
      const pillW = textMetrics.width + padX * 2;
      const pillH = 28;
      const pillY = y >= pillH + 4 ? y - pillH - 4 : y + 4;

      ctx.fillStyle = color.bg;
      ctx.beginPath();
      ctx.roundRect(x, pillY, pillW, pillH, 6);
      ctx.fill();

      ctx.fillStyle = color.darkText ? "#0f172a" : "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, x + padX, pillY + pillH / 2 + 1);
      ctx.restore();
    }
  }

  /**
   * Update sidebar HUD with current frame detections.
   */
  function updateSidebarHUD(detections) {
    const counts = { RED: 0, GREEN: 0, BLUE: 0, YELLOW: 0 };
    for (const det of detections) {
      counts[COLORS[det.colorId].code]++;
    }

    for (const key of Object.keys(counts)) {
      countEls[key].textContent = String(counts[key]);
    }

    legendItems.forEach((item) => {
      const code = item.dataset.color;
      item.classList.toggle("active", counts[code] > 0);
    });

    if (detections.length > 0) {
      const primary = COLORS[detections[0].colorId];
      detectedHero.dataset.color = primary.code;
      heroCode.textContent = primary.code;
      heroThai.textContent = `ตรวจพบ${primary.thai} (${detections.length} วัตถุ)`;
    } else {
      detectedHero.dataset.color = "none";
      heroCode.textContent = "NO OBJECT";
      heroThai.textContent = "ไม่พบวัตถุสี แดง เขียว น้ำเงิน หรือ เหลือง";
    }
  }

  /**
   * Render virtual colored objects in Demo Mode so users without a camera
   * can test real-time HSV detection & bounding boxes.
   */
  function renderDemoScene(now) {
    const t = (now - demoStartTime) / 1000;
    const w = canvas.width;
    const h = canvas.height;

    // Neutral studio background
    ctx.fillStyle = "#161b26";
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 48) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 48) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    // 1. Red Pen
    ctx.save();
    ctx.translate(210 + Math.sin(t * 1.1) * 55, 160 + Math.cos(t * 0.9) * 35);
    ctx.rotate(Math.sin(t * 0.7) * 0.25);
    ctx.fillStyle = "#e6192e";
    ctx.beginPath();
    ctx.roundRect(-85, -22, 170, 44, 12);
    ctx.fill();
    ctx.restore();

    // 2. Blue Book
    ctx.save();
    ctx.translate(690 + Math.cos(t * 0.8) * 50, 175 + Math.sin(t * 1.0) * 30);
    ctx.fillStyle = "#1d63ed";
    ctx.beginPath();
    ctx.roundRect(-75, -55, 150, 110, 10);
    ctx.fill();
    ctx.restore();

    // 3. Green Box
    ctx.save();
    ctx.translate(270 + Math.cos(t * 0.9) * 45, 390 + Math.sin(t * 1.2) * 30);
    ctx.fillStyle = "#16b84e";
    ctx.beginPath();
    ctx.roundRect(-65, -50, 130, 100, 12);
    ctx.fill();
    ctx.restore();

    // 4. Yellow Sticky Note
    ctx.save();
    ctx.translate(680 + Math.sin(t * 1.0) * 60, 395 + Math.cos(t * 0.85) * 28);
    ctx.rotate(-0.08 + Math.sin(t * 0.5) * 0.12);
    ctx.fillStyle = "#f5cf16";
    ctx.beginPath();
    ctx.roundRect(-60, -60, 120, 120, 8);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Main animation & CV processing loop.
   */
  function processFrame(now) {
    if (mode !== "camera" && mode !== "demo") return;

    if (mode === "camera") {
      if (video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth || 960;
          canvas.height = video.videoHeight || 540;
          resolutionLabel.textContent = `${canvas.width} × ${canvas.height}`;
        }

        ctx.save();
        if (chkMirror.checked) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      }
    } else if (mode === "demo") {
      renderDemoScene(now);
    }

    // Downsample current display frame to processing canvas & run CV
    procCtx.drawImage(canvas, 0, 0, PROC_W, PROC_H);
    const frameData = procCtx.getImageData(0, 0, PROC_W, PROC_H);
    const detections = detectColorRegions(frameData);

    drawDetections(detections);
    updateSidebarHUD(detections);

    // FPS counter
    frameCounter++;
    if (now - lastFpsTime >= 500) {
      const fps = Math.round((frameCounter * 1000) / (now - lastFpsTime));
      fpsBadge.textContent = `${fps} FPS`;
      frameCounter = 0;
      lastFpsTime = now;
    }

    rafId = requestAnimationFrame(processFrame);
  }

  /**
   * Start webcam capture.
   */
  async function startCamera() {
    stopProgram(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showOverlay(
        "ไม่รองรับกล้องเว็บแคม",
        "เบราว์เซอร์นี้ไม่รองรับการเข้าถึงกล้องผ่าน WebRTC กรุณาลองใช้โหมดจำลอง (Demo) แทน"
      );
      return;
    }

    try {
      statusPill.dataset.state = "idle";
      statusText.textContent = "กำลังเปิดกล้อง...";

      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });

      video.srcObject = stream;
      await video.play();

      mode = "camera";
      stageOverlay.classList.add("hidden");
      btnQuit.disabled = false;
      liveBadge.textContent = "LIVE CAM";
      liveBadge.className = "live-badge is-live";
      statusPill.dataset.state = "active";
      statusText.textContent = "กำลังตรวจจับสี (กล้องเว็บแคม)";
      resolutionLabel.textContent = `${video.videoWidth} × ${video.videoHeight}`;

      lastFpsTime = performance.now();
      frameCounter = 0;
      rafId = requestAnimationFrame(processFrame);
    } catch (err) {
      statusPill.dataset.state = "closed";
      statusText.textContent = "ไม่สามารถเปิดกล้องได้";
      showOverlay(
        "ไม่สามารถเข้าถึงกล้องเว็บแคม",
        `กรุณาอนุญาตการใช้งานกล้องในเบราว์เซอร์ (${err.name || "Permission Error"}) หรือทดลองใช้โหมดจำลอง (Demo)`
      );
    }
  }

  /**
   * Start Demo mode without physical webcam.
   */
  function startDemoMode() {
    stopProgram(false);
    canvas.width = 960;
    canvas.height = 540;
    resolutionLabel.textContent = "960 × 540 (Demo)";

    mode = "demo";
    demoStartTime = performance.now();
    stageOverlay.classList.add("hidden");
    btnQuit.disabled = false;
    liveBadge.textContent = "DEMO";
    liveBadge.className = "live-badge is-demo";
    statusPill.dataset.state = "demo";
    statusText.textContent = "กำลังทำงาน (โหมดจำลอง)";

    lastFpsTime = performance.now();
    frameCounter = 0;
    rafId = requestAnimationFrame(processFrame);
  }

  function showOverlay(title, desc) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    stageOverlay.classList.remove("hidden");
  }

  /**
   * Stop camera & detection loop (triggered by pressing Q or clicking Quit).
   */
  function stopProgram(showClosedScreen = true) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      stream = null;
    }

    video.srcObject = null;
    btnQuit.disabled = true;
    fpsBadge.textContent = "0 FPS";
    liveBadge.textContent = "OFFLINE";
    liveBadge.className = "live-badge";

    if (showClosedScreen) {
      mode = "closed";
      ctx.fillStyle = "#060911";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      detectedHero.dataset.color = "none";
      heroCode.textContent = "CLOSED";
      heroThai.textContent = "ปิดโปรแกรมแล้ว (กดเปิดกล้องเพื่อเริ่มใหม่)";
      for (const key of Object.keys(countEls)) {
        countEls[key].textContent = "0";
      }
      legendItems.forEach((item) => item.classList.remove("active"));

      statusPill.dataset.state = "closed";
      statusText.textContent = "ปิดโปรแกรมแล้ว (Q)";
      resolutionLabel.textContent = "—";

      showOverlay(
        "ปิดโปรแกรมเรียบร้อยแล้ว",
        "ระบบได้ปิดกล้องเว็บแคมและหยุดการตรวจจับสีตามคำสั่ง (ปุ่ม Q) คุณสามารถกดเปิดกล้องหรือโหมดจำลองเพื่อเริ่มใหม่ได้"
      );
    }
  }

  // Button listeners
  btnStartCam.addEventListener("click", startCamera);
  btnOverlayStart.addEventListener("click", startCamera);
  btnDemoMode.addEventListener("click", startDemoMode);
  btnOverlayDemo.addEventListener("click", startDemoMode);
  btnQuit.addEventListener("click", () => stopProgram(true));

  // Keyboard shortcut: Press Q to quit/close the program
  window.addEventListener("keydown", (e) => {
    if (e.key === "q" || e.key === "Q" || e.code === "KeyQ") {
      if (mode === "camera" || mode === "demo") {
        e.preventDefault();
        stopProgram(true);
      }
    }
  });
})();
