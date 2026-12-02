(() => {
  "use strict";

  // 12-Color Palette Definition (IDs 1..12)
  const COLORS = [
    { id: 1,  code: "RED",    thai: "สีแดง",       swatch: "#ff3b4e", stroke: "#ff3b4e", bg: "rgba(255, 59, 78, 0.92)",  darkText: false, basic4: true,  chromatic: true },
    { id: 2,  code: "ORANGE", thai: "สีส้ม",       swatch: "#f97316", stroke: "#f97316", bg: "rgba(249, 115, 22, 0.92)", darkText: false, basic4: false, chromatic: true },
    { id: 3,  code: "YELLOW", thai: "สีเหลือง",    swatch: "#facc15", stroke: "#facc15", bg: "rgba(250, 204, 21, 0.95)", darkText: true,  basic4: true,  chromatic: true },
    { id: 4,  code: "LIME",   thai: "สีเขียวอ่อน", swatch: "#84cc16", stroke: "#84cc16", bg: "rgba(132, 204, 22, 0.94)", darkText: true,  basic4: false, chromatic: true },
    { id: 5,  code: "GREEN",  thai: "สีเขียว",     swatch: "#22c55e", stroke: "#22c55e", bg: "rgba(34, 197, 94, 0.92)",  darkText: false, basic4: true,  chromatic: true },
    { id: 6,  code: "CYAN",   thai: "สีฟ้า",       swatch: "#06b6d4", stroke: "#06b6d4", bg: "rgba(6, 182, 212, 0.94)",  darkText: true,  basic4: false, chromatic: true },
    { id: 7,  code: "BLUE",   thai: "สีน้ำเงิน",    swatch: "#3b82f6", stroke: "#3b82f6", bg: "rgba(59, 130, 246, 0.92)", darkText: false, basic4: true,  chromatic: true },
    { id: 8,  code: "PURPLE", thai: "สีม่วง",      swatch: "#a855f7", stroke: "#a855f7", bg: "rgba(168, 85, 247, 0.92)", darkText: false, basic4: false, chromatic: true },
    { id: 9,  code: "PINK",   thai: "สีชมพู",      swatch: "#ec4899", stroke: "#ec4899", bg: "rgba(236, 72, 153, 0.92)", darkText: false, basic4: false, chromatic: true },
    { id: 10, code: "BROWN",  thai: "สีน้ำตาล",    swatch: "#a16207", stroke: "#b45309", bg: "rgba(161, 98, 7, 0.94)",   darkText: false, basic4: false, chromatic: true },
    { id: 11, code: "WHITE",  thai: "สีขาว",       swatch: "#f8fafc", stroke: "#e2e8f0", bg: "rgba(248, 250, 252, 0.94)",darkText: true,  basic4: false, chromatic: false },
    { id: 12, code: "BLACK",  thai: "สีดำ",        swatch: "#334155", stroke: "#64748b", bg: "rgba(30, 41, 59, 0.95)",   darkText: false, basic4: false, chromatic: false }
  ];

  const COLOR_BY_ID = Object.fromEntries(COLORS.map((c) => [c.id, c]));

  // DOM Elements
  const video = document.getElementById("webcamVideo");
  const canvas = document.getElementById("outputCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const stageWrapper = document.getElementById("stageWrapper");

  const stageOverlay = document.getElementById("stageOverlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");

  const btnStartCam = document.getElementById("btnStartCam");
  const btnDemoMode = document.getElementById("btnDemoMode");
  const btnUploadImg = document.getElementById("btnUploadImg");
  const inputImageUpload = document.getElementById("inputImageUpload");
  const btnQuit = document.getElementById("btnQuit");
  const btnOverlayStart = document.getElementById("btnOverlayStart");
  const btnOverlayDemo = document.getElementById("btnOverlayDemo");
  const btnOverlayUpload = document.getElementById("btnOverlayUpload");

  const btnFlipCam = document.getElementById("btnFlipCam");
  const btnCrosshair = document.getElementById("btnCrosshair");
  const btnSnapshot = document.getElementById("btnSnapshot");

  const statusPill = document.getElementById("statusPill");
  const statusText = document.getElementById("statusText");
  const liveBadge = document.getElementById("liveBadge");
  const resolutionLabel = document.getElementById("resolutionLabel");
  const fpsBadge = document.getElementById("fpsBadge");
  const totalObjectsBadge = document.getElementById("totalObjectsBadge");

  const detectedHero = document.getElementById("detectedHero");
  const heroSwatch = document.getElementById("heroSwatch");
  const heroCode = document.getElementById("heroCode");
  const heroThai = document.getElementById("heroThai");
  const heroSub = document.getElementById("heroSub");

  const spotSwatch = document.getElementById("spotSwatch");
  const spotName = document.getElementById("spotName");
  const spotHex = document.getElementById("spotHex");
  const spotRgb = document.getElementById("spotRgb");
  const spotHsv = document.getElementById("spotHsv");
  const btnCopyHex = document.getElementById("btnCopyHex");

  const historyStrip = document.getElementById("historyStrip");
  const btnClearHistory = document.getElementById("btnClearHistory");

  const colorGrid = document.getElementById("colorGrid");
  const presetBtns = document.querySelectorAll(".preset-btn");
  const mobileTabs = document.querySelectorAll(".mobile-tab");
  const tabGroups = document.querySelectorAll(".tab-group");

  const chkMirror = document.getElementById("chkMirror");
  const chkMultiObject = document.getElementById("chkMultiObject");
  const chkDenoise = document.getElementById("chkDenoise");
  const rangeMinArea = document.getElementById("rangeMinArea");
  const minAreaVal = document.getElementById("minAreaVal");
  const rangeSat = document.getElementById("rangeSat");
  const satVal = document.getElementById("satVal");
  const toastEl = document.getElementById("toast");

  // Processing Canvas & Dynamic Buffers
  const procCanvas = document.createElement("canvas");
  const procCtx = procCanvas.getContext("2d", { willReadFrequently: true });
  let procW = 160;
  let procH = 90;
  let totalCells = procW * procH;
  let labelGrid = new Uint8Array(totalCells);
  let filteredGrid = new Uint8Array(totalCells);
  let visited = new Uint8Array(totalCells);
  let bfsQueue = new Int32Array(totalCells);

  // Runtime State
  let mode = "idle"; // "idle" | "camera" | "demo" | "image" | "closed"
  let facingMode = "environment";
  let stream = null;
  let rafId = null;
  let uploadedImage = null;
  let lastFpsTime = performance.now();
  let frameCounter = 0;
  let demoStartTime = performance.now();
  let toastTimer = null;

  // Color Filter State (Default: 10 vibrant chromatic colors)
  let enabledColors = new Set(COLORS.filter((c) => c.chromatic).map((c) => c.id));
  const countEls = {};
  const colorCardEls = {};

  // Spot Inspector State (normalized 0..1)
  let showSpotInspector = true;
  let spotPoint = { x: 0.5, y: 0.5 };
  let lastSpotHex = "#------";

  // Detection History
  const historyList = [];
  let lastRecordedColorCode = null;

  // Settings
  let minAreaPercent = parseFloat(rangeMinArea.value);
  let minSaturation = parseInt(rangeSat.value, 10);

  /**
   * Build the 12-color filter grid dynamically.
   */
  function buildColorMatrix() {
    colorGrid.innerHTML = "";
    for (const color of COLORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-card";
      btn.dataset.colorId = String(color.id);
      btn.dataset.color = color.code;
      btn.innerHTML = `
        <span class="color-card-swatch" style="background:${color.swatch}"></span>
        <span class="color-card-text">
          <strong>${color.code}</strong>
          <small>${color.thai}</small>
        </span>
        <span class="count-pill" id="count-${color.code}">0</span>
      `;
      btn.addEventListener("click", () => toggleColorFilter(color.id));
      colorGrid.appendChild(btn);

      colorCardEls[color.code] = btn;
      countEls[color.code] = btn.querySelector(".count-pill");
    }
    syncColorCardStates();
  }

  function syncColorCardStates() {
    for (const color of COLORS) {
      const el = colorCardEls[color.code];
      if (!el) continue;
      el.classList.toggle("is-disabled", !enabledColors.has(color.id));
    }
  }

  function applyPreset(presetName) {
    enabledColors.clear();
    for (const c of COLORS) {
      if (presetName === "all12") enabledColors.add(c.id);
      else if (presetName === "basic4" && c.basic4) enabledColors.add(c.id);
      else if (presetName === "chromatic" && c.chromatic) enabledColors.add(c.id);
    }

    presetBtns.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.preset === presetName);
    });
    syncColorCardStates();

    if (mode === "image") processStaticImage();
  }

  function toggleColorFilter(colorId) {
    if (enabledColors.has(colorId)) {
      if (enabledColors.size === 1) {
        showToast("ต้องเปิดไว้อย่างน้อย 1 สี");
        return;
      }
      enabledColors.delete(colorId);
    } else {
      enabledColors.add(colorId);
    }

    presetBtns.forEach((b) => b.classList.remove("is-active"));
    syncColorCardStates();
    if (mode === "image") processStaticImage();
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
  });

  // Mobile Tab Switching
  mobileTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      mobileTabs.forEach((t) => {
        const active = t.dataset.tab === target;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      tabGroups.forEach((g) => {
        g.classList.toggle("is-active", g.dataset.tabPanel === target);
      });
    });
  });

  // Sliders & Toggles
  rangeMinArea.addEventListener("input", () => {
    minAreaPercent = parseFloat(rangeMinArea.value);
    minAreaVal.textContent = `${minAreaPercent.toFixed(1)}%`;
    if (mode === "image") processStaticImage();
  });

  rangeSat.addEventListener("input", () => {
    minSaturation = parseInt(rangeSat.value, 10);
    satVal.textContent = String(minSaturation);
    if (mode === "image") processStaticImage();
  });

  chkMultiObject.addEventListener("change", () => {
    if (mode === "image") processStaticImage();
  });
  chkDenoise.addEventListener("change", () => {
    if (mode === "image") processStaticImage();
  });
  chkMirror.addEventListener("change", () => {
    if (mode === "image") processStaticImage();
  });

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  /**
   * Ensure processing grid matches canvas aspect ratio with max dimension 180px.
   */
  function ensureProcGrid(canvasW, canvasH) {
    const maxDim = 180;
    let nextW, nextH;
    if (canvasW >= canvasH) {
      nextW = maxDim;
      nextH = Math.max(48, Math.round((canvasH / canvasW) * maxDim));
    } else {
      nextH = maxDim;
      nextW = Math.max(48, Math.round((canvasW / canvasH) * maxDim));
    }

    if (nextW !== procW || nextH !== procH) {
      procW = nextW;
      procH = nextH;
      totalCells = procW * procH;
      procCanvas.width = procW;
      procCanvas.height = procH;
      labelGrid = new Uint8Array(totalCells);
      filteredGrid = new Uint8Array(totalCells);
      visited = new Uint8Array(totalCells);
      bfsQueue = new Int32Array(totalCells);
    }
  }

  /**
   * Convert RGB (0..255) to HSV and return { h (0..360), s (0..255), v (0..255) }.
   */
  function rgbToHsv(r, g, b) {
    const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const delta = max - min;
    const s = max === 0 ? 0 : (delta * 255) / max;

    let h = 0;
    if (delta > 0) {
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h *= 60;
      if (h < 0) h += 360;
    }

    return { h, s, v: max, delta };
  }

  /**
   * Classify an RGB pixel into one of the 12 color IDs (or 0 if unmatched / disabled).
   */
  function classifyRgb(r, g, b, satThreshold, respectEnabled = true) {
    const { h, s, v, delta } = rgbToHsv(r, g, b);

    let id = 0;

    // Achromatic / Neutral checks first
    if (v <= 38 && s < 75) {
      id = 12; // BLACK
    } else if (s < 32 && v >= 212) {
      id = 11; // WHITE
    } else if (v >= 42 && delta >= 14) {
      // Chromatic classification across the 10 vibrant hues
      if (h >= 345 || h < 12) {
        if (s >= satThreshold && v >= 55) id = 1; // RED
      } else if (h >= 12 && h < 40) {
        if (v < 118 && s >= 50) id = 10; // BROWN
        else if (v >= 118 && s >= satThreshold) id = 2; // ORANGE
      } else if (h >= 40 && h < 68) {
        if (s >= satThreshold && v >= 100) id = 3; // YELLOW
      } else if (h >= 68 && h < 95) {
        if (s >= satThreshold && v >= 85) id = 4; // LIME
      } else if (h >= 95 && h < 162) {
        if (s >= satThreshold && v >= 48) id = 5; // GREEN
      } else if (h >= 162 && h < 200) {
        if (s >= satThreshold && v >= 60) id = 6; // CYAN
      } else if (h >= 200 && h < 252) {
        if (s >= satThreshold && v >= 48) id = 7; // BLUE
      } else if (h >= 252 && h < 298) {
        if (s >= satThreshold && v >= 48) id = 8; // PURPLE
      } else if (h >= 298 && h < 345) {
        if (s >= Math.max(45, satThreshold * 0.65) && v >= 95) id = 9; // PINK
      }
    }

    if (id !== 0 && respectEnabled && !enabledColors.has(id)) {
      return 0;
    }
    return id;
  }

  /**
   * 3x3 cross/neighborhood majority filter to remove isolated speckle noise.
   */
  function denoiseGrid() {
    filteredGrid.set(labelGrid);
    for (let y = 1; y < procH - 1; y++) {
      const row = y * procW;
      for (let x = 1; x < procW - 1; x++) {
        const idx = row + x;
        const c = labelGrid[idx];
        if (c === 0) continue;

        let sameNeighbors = 0;
        if (labelGrid[idx - 1] === c) sameNeighbors++;
        if (labelGrid[idx + 1] === c) sameNeighbors++;
        if (labelGrid[idx - procW] === c) sameNeighbors++;
        if (labelGrid[idx + procW] === c) sameNeighbors++;

        if (sameNeighbors < 2) {
          filteredGrid[idx] = 0;
        }
      }
    }
    labelGrid.set(filteredGrid);
  }

  /**
   * Merge nearby bounding boxes of the same color within a small gap padding.
   */
  function mergeNearbyDetections(detections) {
    const pad = 4;
    const merged = [];
    const used = new Uint8Array(detections.length);

    for (let i = 0; i < detections.length; i++) {
      if (used[i]) continue;
      let cur = { ...detections[i] };
      used[i] = 1;

      let changed = true;
      while (changed) {
        changed = false;
        for (let j = 0; j < detections.length; j++) {
          if (used[j] || detections[j].colorId !== cur.colorId) continue;
          const other = detections[j];
          const overlapX = cur.minX - pad <= other.maxX && cur.maxX + pad >= other.minX;
          const overlapY = cur.minY - pad <= other.maxY && cur.maxY + pad >= other.minY;
          if (overlapX && overlapY) {
            const totalArea = cur.area + other.area;
            cur.sumR += other.sumR;
            cur.sumG += other.sumG;
            cur.sumB += other.sumB;
            cur.minX = Math.min(cur.minX, other.minX);
            cur.minY = Math.min(cur.minY, other.minY);
            cur.maxX = Math.max(cur.maxX, other.maxX);
            cur.maxY = Math.max(cur.maxY, other.maxY);
            cur.area = totalArea;
            used[j] = 1;
            changed = true;
          }
        }
      }

      cur.avgR = Math.round(cur.sumR / cur.area);
      cur.avgG = Math.round(cur.sumG / cur.area);
      cur.avgB = Math.round(cur.sumB / cur.area);
      cur.areaPercent = (cur.area / totalCells) * 100;
      merged.push(cur);
    }

    return merged;
  }

  /**
   * Run connected-component labeling and return sorted bounding-box detections.
   */
  function detectColorRegions(imageData) {
    const data = imageData.data;
    const minCells = Math.max(6, Math.round((minAreaPercent / 100) * totalCells));

    for (let i = 0, p = 0; i < totalCells; i++, p += 4) {
      labelGrid[i] = classifyRgb(data[p], data[p + 1], data[p + 2], minSaturation, true);
      visited[i] = 0;
    }

    if (chkDenoise.checked) {
      denoiseGrid();
    }

    const rawDetections = [];

    for (let idx = 0; idx < totalCells; idx++) {
      const colorId = labelGrid[idx];
      if (colorId === 0 || visited[idx]) continue;

      let head = 0;
      let tail = 0;
      bfsQueue[tail++] = idx;
      visited[idx] = 1;

      let minX = idx % procW;
      let maxX = minX;
      let minY = (idx / procW) | 0;
      let maxY = minY;
      let area = 0;
      let sumR = 0, sumG = 0, sumB = 0;

      while (head < tail) {
        const curr = bfsQueue[head++];
        const cx = curr % procW;
        const cy = (curr / procW) | 0;
        const p = curr * 4;
        sumR += data[p];
        sumG += data[p + 1];
        sumB += data[p + 2];
        area++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cy > 0) {
          const n = curr - procW;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
        if (cy < procH - 1) {
          const n = curr + procW;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
        if (cx > 0) {
          const n = curr - 1;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
        if (cx < procW - 1) {
          const n = curr + 1;
          if (!visited[n] && labelGrid[n] === colorId) {
            visited[n] = 1;
            bfsQueue[tail++] = n;
          }
        }
      }

      if (area >= Math.max(4, Math.floor(minCells * 0.6))) {
        rawDetections.push({ colorId, minX, minY, maxX, maxY, area, sumR, sumG, sumB });
      }
    }

    const merged = mergeNearbyDetections(rawDetections).filter((d) => d.area >= minCells);
    merged.sort((a, b) => b.area - a.area);

    if (!chkMultiObject.checked && merged.length > 1) {
      return [merged[0]];
    }
    return merged;
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [r, g, b]
        .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    );
  }

  /**
   * Draw sleek bounding boxes, corner accents, and auto-clamped labels.
   */
  function drawDetections(detections) {
    const scaleX = canvas.width / procW;
    const scaleY = canvas.height / procH;
    const fontSize = Math.max(13, Math.round(Math.min(canvas.width, canvas.height) * 0.028));

    for (const det of detections) {
      const color = COLOR_BY_ID[det.colorId];
      const x = Math.round(det.minX * scaleX);
      const y = Math.round(det.minY * scaleY);
      const w = Math.max(16, Math.round((det.maxX - det.minX + 1) * scaleX));
      const h = Math.max(16, Math.round((det.maxY - det.minY + 1) * scaleY));

      ctx.save();

      // Subtle translucent highlight inside box
      ctx.fillStyle = color.stroke;
      ctx.globalAlpha = 0.08;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Bounding box outline
      ctx.strokeStyle = color.stroke;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.stroke();

      // Corner brackets
      const corner = Math.min(18, Math.floor(Math.min(w, h) * 0.28));
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(x, y + corner); ctx.lineTo(x, y); ctx.lineTo(x + corner, y);
      ctx.moveTo(x + w - corner, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + corner);
      ctx.moveTo(x, y + h - corner); ctx.lineTo(x, y + h); ctx.lineTo(x + corner, y + h);
      ctx.moveTo(x + w - corner, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - corner);
      ctx.stroke();

      // Label pill clamped inside canvas
      const labelText = `${color.code} • ${color.thai}`;
      ctx.font = `700 ${fontSize}px Inter, "Noto Sans Thai", sans-serif`;
      const textW = ctx.measureText(labelText).width;
      const padX = 9;
      const pillW = textW + padX * 2;
      const pillH = fontSize + 12;

      const pillX = Math.max(4, Math.min(canvas.width - pillW - 4, x));
      const pillY = y >= pillH + 6 ? y - pillH - 5 : Math.min(canvas.height - pillH - 4, y + 6);

      ctx.fillStyle = color.bg;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 7);
      ctx.fill();

      ctx.fillStyle = color.darkText ? "#0f172a" : "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, pillX + padX, pillY + pillH / 2 + 1);

      ctx.restore();
    }
  }

  /**
   * Sample a 5x5 patch at normalized spotPoint on the clean frame (before boxes).
   */
  function sampleSpotColor() {
    if (!showSpotInspector || canvas.width < 10 || canvas.height < 10) return;

    const px = Math.max(2, Math.min(canvas.width - 3, Math.round(spotPoint.x * canvas.width)));
    const py = Math.max(2, Math.min(canvas.height - 3, Math.round(spotPoint.y * canvas.height)));

    const patch = ctx.getImageData(px - 2, py - 2, 5, 5).data;
    let rSum = 0, gSum = 0, bSum = 0;
    const count = 25;
    for (let i = 0; i < patch.length; i += 4) {
      rSum += patch[i];
      gSum += patch[i + 1];
      bSum += patch[i + 2];
    }

    const r = Math.round(rSum / count);
    const g = Math.round(gSum / count);
    const b = Math.round(bSum / count);
    const hex = rgbToHex(r, g, b);
    const { h, s, v } = rgbToHsv(r, g, b);

    const matchedId = classifyRgb(r, g, b, 38, false);
    const matched = matchedId ? COLOR_BY_ID[matchedId] : null;

    lastSpotHex = hex;
    spotSwatch.style.background = hex;
    spotHex.textContent = hex;
    spotRgb.textContent = `RGB(${r}, ${g}, ${b})`;
    spotHsv.textContent = `HSV(${Math.round(h)}°, ${Math.round((s / 255) * 100)}%, ${Math.round((v / 255) * 100)}%)`;
    spotName.textContent = matched ? `${matched.code} (${matched.thai})` : "โทนสีกลาง / ไม่ระบุเฉด";
  }

  function drawSpotReticle() {
    if (!showSpotInspector) return;
    const px = Math.round(spotPoint.x * canvas.width);
    const py = Math.round(spotPoint.y * canvas.height);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(15, 23, 42, 0.8)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Update sidebar hero card, 12-color counters, and detection history.
   */
  function updateSidebarHUD(detections) {
    const counts = {};
    for (const c of COLORS) counts[c.code] = 0;
    for (const det of detections) {
      counts[COLOR_BY_ID[det.colorId].code]++;
    }

    for (const c of COLORS) {
      countEls[c.code].textContent = String(counts[c.code]);
      colorCardEls[c.code].classList.toggle("is-detected", counts[c.code] > 0);
    }

    totalObjectsBadge.textContent = `${detections.length} วัตถุ`;

    if (detections.length > 0) {
      const top = detections[0];
      const primary = COLOR_BY_ID[top.colorId];
      const sampledHex = rgbToHex(top.avgR, top.avgG, top.avgB);

      detectedHero.dataset.color = primary.code;
      detectedHero.style.borderColor = primary.stroke;
      heroSwatch.style.background = primary.swatch;
      heroSwatch.style.boxShadow = `0 0 20px ${primary.stroke}66`;
      heroCode.textContent = primary.code;
      heroThai.textContent = `${primary.thai} (${top.areaPercent.toFixed(1)}% ของภาพ)`;
      heroSub.textContent = `ค่าสีเฉลี่ย ${sampledHex} • ตรวจพบรวม ${detections.length} วัตถุ`;

      if (lastRecordedColorCode !== primary.code) {
        lastRecordedColorCode = primary.code;
        pushHistory(primary, sampledHex);
      }
    } else {
      detectedHero.dataset.color = "none";
      detectedHero.style.borderColor = "";
      heroSwatch.style.background = "#334155";
      heroSwatch.style.boxShadow = "none";
      heroCode.textContent = "NO OBJECT";
      heroThai.textContent = "ไม่พบวัตถุในเฉดสีที่เลือก";
      heroSub.textContent = "ลองปรับความเข้มสีหรือเลือกชุดสีเพิ่มเติม";
      lastRecordedColorCode = null;
    }
  }

  function pushHistory(color, hex) {
    historyList.unshift({ code: color.code, thai: color.thai, swatch: color.swatch, hex });
    if (historyList.length > 8) historyList.pop();
    renderHistory();
  }

  function renderHistory() {
    if (historyList.length === 0) {
      historyStrip.innerHTML = `<span class="history-empty">ยังไม่มีประวัติการตรวจจับ</span>`;
      return;
    }
    historyStrip.innerHTML = historyList
      .map(
        (item) => `
        <span class="history-chip" title="${item.thai} (${item.hex})">
          <span class="history-dot" style="background:${item.swatch}"></span>
          <span>${item.code}</span>
        </span>
      `
      )
      .join("");
  }

  btnClearHistory.addEventListener("click", () => {
    historyList.length = 0;
    lastRecordedColorCode = null;
    renderHistory();
  });

  /**
   * Render 10 distinct colored studio objects in Demo Mode (5x2 grid).
   */
  function renderDemoScene(now) {
    const t = (now - demoStartTime) / 1000;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = "#141926";
    ctx.fillRect(0, 0, w, h);

    // Subtle studio grid
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 48) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 48) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    const demoShapes = [
      { cx: 115, cy: 145, w: 116, h: 92, color: "#e6192e", phase: 0.0, rot: 0.12 }, // RED
      { cx: 300, cy: 145, w: 112, h: 92, color: "#f97316", phase: 0.8, rot: -0.08 }, // ORANGE
      { cx: 480, cy: 145, w: 112, h: 92, color: "#facc15", phase: 1.6, rot: 0.06 }, // YELLOW
      { cx: 660, cy: 145, w: 112, h: 92, color: "#84cc16", phase: 2.4, rot: -0.1 }, // LIME
      { cx: 845, cy: 145, w: 112, h: 92, color: "#16a34a", phase: 3.1, rot: 0.09 }, // GREEN

      { cx: 115, cy: 385, w: 112, h: 92, color: "#06b6d4", phase: 0.5, rot: -0.09 }, // CYAN
      { cx: 300, cy: 385, w: 116, h: 92, color: "#2563eb", phase: 1.3, rot: 0.07 }, // BLUE
      { cx: 480, cy: 385, w: 112, h: 92, color: "#9333ea", phase: 2.1, rot: -0.06 }, // PURPLE
      { cx: 660, cy: 385, w: 112, h: 92, color: "#ec4899", phase: 2.9, rot: 0.1 }, // PINK
      { cx: 845, cy: 385, w: 112, h: 92, color: "#6d3b14", phase: 3.7, rot: -0.08 } // BROWN
    ];

    for (const s of demoShapes) {
      const dx = Math.sin(t * 1.1 + s.phase) * 14;
      const dy = Math.cos(t * 0.9 + s.phase) * 12;
      ctx.save();
      ctx.translate(s.cx + dx, s.cy + dy);
      ctx.rotate(Math.sin(t * 0.7 + s.phase) * s.rot);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, 14);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Run detection + spot sampling + drawing on the current canvas frame.
   */
  function analyzeAndRenderCurrentCanvas() {
    ensureProcGrid(canvas.width, canvas.height);

    // Sample spot color from raw clean frame first
    sampleSpotColor();

    // Downsample to processing grid & classify
    procCtx.drawImage(canvas, 0, 0, procW, procH);
    const frameData = procCtx.getImageData(0, 0, procW, procH);
    const detections = detectColorRegions(frameData);

    drawDetections(detections);
    drawSpotReticle();
    updateSidebarHUD(detections);
  }

  /**
   * Main animation loop for live webcam and demo mode.
   */
  function processFrame(now) {
    if (mode !== "camera" && mode !== "demo") return;

    if (mode === "camera") {
      if (video.readyState >= 2) {
        const vw = video.videoWidth || 960;
        const vh = video.videoHeight || 540;
        if (canvas.width !== vw || canvas.height !== vh) {
          canvas.width = vw;
          canvas.height = vh;
          resolutionLabel.textContent = `${vw} × ${vh}`;
        }

        ctx.save();
        if (chkMirror.checked) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        analyzeAndRenderCurrentCanvas();
      }
    } else if (mode === "demo") {
      renderDemoScene(now);
      analyzeAndRenderCurrentCanvas();
    }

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
   * Process uploaded static image.
   */
  function processStaticImage() {
    if (!uploadedImage) return;

    // Fit up to 1280px max dimension preserving aspect ratio
    const maxSide = 1280;
    let w = uploadedImage.naturalWidth || uploadedImage.width;
    let h = uploadedImage.naturalHeight || uploadedImage.height;
    if (w > maxSide || h > maxSide) {
      const ratio = Math.min(maxSide / w, maxSide / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }

    canvas.width = w;
    canvas.height = h;
    resolutionLabel.textContent = `${w} × ${h} (Image)`;

    ctx.save();
    if (chkMirror.checked) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(uploadedImage, 0, 0, w, h);
    ctx.restore();

    analyzeAndRenderCurrentCanvas();
  }

  /**
   * Start webcam capture with selected facingMode.
   */
  async function startCamera() {
    stopProgram(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showOverlay(
        "ไม่รองรับกล้องเว็บแคม",
        "เบราว์เซอร์นี้ไม่รองรับการเข้าถึงกล้อง กรุณาลองใช้โหมดจำลองหรืออัปโหลดรูปภาพแทน"
      );
      return;
    }

    try {
      statusPill.dataset.state = "idle";
      statusText.textContent = "กำลังเปิดกล้อง...";

      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      video.srcObject = stream;
      await video.play();

      // Auto-mirror front camera only
      chkMirror.checked = facingMode === "user";

      mode = "camera";
      stageOverlay.classList.add("hidden");
      btnQuit.disabled = false;
      btnSnapshot.disabled = false;
      btnFlipCam.hidden = false;

      liveBadge.textContent = "LIVE CAM";
      liveBadge.className = "live-badge is-live";
      statusPill.dataset.state = "active";
      statusText.textContent = facingMode === "user" ? "กำลังตรวจจับสี (กล้องหน้า)" : "กำลังตรวจจับสี (กล้องหลัง)";
      resolutionLabel.textContent = `${video.videoWidth || 960} × ${video.videoHeight || 540}`;

      lastFpsTime = performance.now();
      frameCounter = 0;
      rafId = requestAnimationFrame(processFrame);
    } catch (err) {
      statusPill.dataset.state = "closed";
      statusText.textContent = "ไม่สามารถเปิดกล้องได้";
      showOverlay(
        "ไม่สามารถเข้าถึงกล้องเว็บแคม",
        `กรุณาอนุญาตการใช้งานกล้องในเบราว์เซอร์ (${err.name || "Permission Error"}) หรือทดลองใช้โหมดจำลอง / อัปโหลดรูปภาพ`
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
    btnSnapshot.disabled = false;
    btnFlipCam.hidden = true;

    liveBadge.textContent = "DEMO";
    liveBadge.className = "live-badge is-demo";
    statusPill.dataset.state = "demo";
    statusText.textContent = "กำลังทำงาน (โหมดจำลอง)";

    lastFpsTime = performance.now();
    frameCounter = 0;
    rafId = requestAnimationFrame(processFrame);
  }

  /**
   * Handle uploaded image file.
   */
  function handleImageFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        stopProgram(false);
        uploadedImage = img;
        chkMirror.checked = false;
        mode = "image";
        stageOverlay.classList.add("hidden");
        btnQuit.disabled = false;
        btnSnapshot.disabled = false;
        btnFlipCam.hidden = true;
        fpsBadge.textContent = "STATIC";
        liveBadge.textContent = "IMAGE";
        liveBadge.className = "live-badge is-image";
        statusPill.dataset.state = "image";
        statusText.textContent = "ตรวจจับสีจากรูปภาพ";
        processStaticImage();
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function showOverlay(title, desc) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    stageOverlay.classList.remove("hidden");
  }

  /**
   * Stop camera & detection loop (triggered by Q key or Quit button).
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
    btnSnapshot.disabled = true;
    btnFlipCam.hidden = true;
    fpsBadge.textContent = "0 FPS";
    liveBadge.textContent = "OFFLINE";
    liveBadge.className = "live-badge";

    if (showClosedScreen) {
      mode = "closed";
      uploadedImage = null;
      ctx.fillStyle = "#050811";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      detectedHero.dataset.color = "none";
      detectedHero.style.borderColor = "";
      heroSwatch.style.background = "#334155";
      heroSwatch.style.boxShadow = "none";
      heroCode.textContent = "CLOSED";
      heroThai.textContent = "ปิดโปรแกรมแล้ว (กดเปิดกล้องเพื่อเริ่มใหม่)";
      heroSub.textContent = "ระบบหยุดการประมวลผลเรียบร้อยแล้ว";
      totalObjectsBadge.textContent = "0 วัตถุ";

      for (const c of COLORS) {
        countEls[c.code].textContent = "0";
        colorCardEls[c.code].classList.remove("is-detected");
      }

      statusPill.dataset.state = "closed";
      statusText.textContent = "ปิดโปรแกรมแล้ว (Q)";
      resolutionLabel.textContent = "—";

      showOverlay(
        "ปิดโปรแกรมเรียบร้อยแล้ว",
        "ระบบได้ปิดกล้องเว็บแคมและหยุดการตรวจจับสีตามคำสั่ง (ปุ่ม Q) คุณสามารถเลือกเปิดกล้อง โหมดจำลอง หรืออัปโหลดรูปเพื่อเริ่มใหม่ได้"
      );
    }
  }

  // Interactive Canvas Click / Tap for Spot Color Inspector
  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "camera" && mode !== "demo" && mode !== "image") return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Account for object-fit: contain letterboxing
    const canvasAspect = canvas.width / canvas.height;
    const rectAspect = rect.width / rect.height;
    let drawW = rect.width;
    let drawH = rect.height;
    let offsetX = 0;
    let offsetY = 0;

    if (rectAspect > canvasAspect) {
      drawW = rect.height * canvasAspect;
      offsetX = (rect.width - drawW) / 2;
    } else {
      drawH = rect.width / canvasAspect;
      offsetY = (rect.height - drawH) / 2;
    }

    const nx = (e.clientX - rect.left - offsetX) / drawW;
    const ny = (e.clientY - rect.top - offsetY) / drawH;

    if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
      spotPoint = { x: nx, y: ny };
      if (!showSpotInspector) {
        showSpotInspector = true;
        btnCrosshair.classList.add("is-active");
      }
      if (mode === "image") processStaticImage();
    }
  });

  // HUD & Utility Listeners
  btnCrosshair.addEventListener("click", () => {
    showSpotInspector = !showSpotInspector;
    btnCrosshair.classList.toggle("is-active", showSpotInspector);
    if (mode === "image") processStaticImage();
  });

  btnFlipCam.addEventListener("click", () => {
    facingMode = facingMode === "environment" ? "user" : "environment";
    if (mode === "camera") startCamera();
  });

  btnSnapshot.addEventListener("click", () => {
    if (mode !== "camera" && mode !== "demo" && mode !== "image") return;
    const link = document.createElement("a");
    link.download = `color-detection-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("บันทึกภาพเรียบร้อยแล้ว");
  });

  btnCopyHex.addEventListener("click", async () => {
    if (!lastSpotHex || lastSpotHex === "#------") return;
    try {
      await navigator.clipboard.writeText(lastSpotHex);
      showToast(`คัดลอก ${lastSpotHex} แล้ว`);
    } catch {
      showToast(`ค่าสี: ${lastSpotHex}`);
    }
  });

  // Primary Action Listeners
  btnStartCam.addEventListener("click", startCamera);
  btnOverlayStart.addEventListener("click", startCamera);
  btnDemoMode.addEventListener("click", startDemoMode);
  btnOverlayDemo.addEventListener("click", startDemoMode);

  btnUploadImg.addEventListener("click", () => inputImageUpload.click());
  btnOverlayUpload.addEventListener("click", () => inputImageUpload.click());
  inputImageUpload.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
    e.target.value = "";
  });

  btnQuit.addEventListener("click", () => stopProgram(true));

  // Keyboard shortcut: Press Q to quit/close the program
  window.addEventListener("keydown", (e) => {
    if (e.key === "q" || e.key === "Q" || e.code === "KeyQ") {
      if (mode === "camera" || mode === "demo" || mode === "image") {
        e.preventDefault();
        stopProgram(true);
      }
    }
  });

  // Initialize UI
  buildColorMatrix();
})();
