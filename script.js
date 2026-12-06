(() => {
  const MAX_WORK_DIM = 1920;
  const DENSITY_LABELS = ["Minimal", "Light", "Medium", "Rich", "Ultra"];
  // Lower spacing factor = tighter, higher-detail dot grid
  const DENSITY_SPACING_SCALES = [1.48, 1.22, 1.0, 0.82, 0.68];
  const PAPER_COLORS = {
    light: "#fdfcf9",
    dark: "#15171b",
  };
  const INK_PRESETS = {
    auto: { light: "22,24,28", dark: "244,242,236" },
    sepia: { light: "92,53,30", dark: "232,184,138" },
    cobalt: { light: "29,78,216", dark: "103,166,255" },
    crimson: { light: "153,38,34", dark: "255,122,112" },
  };
  const THEME_STORAGE_KEY = "dotwork-theme";

  // DOM Elements
  const studioShell = document.getElementById("studioShell");
  const controlRail = document.getElementById("controlRail");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const dropZone = document.getElementById("dropZone");
  const fileInput = document.getElementById("fileInput");
  const uploadTitle = document.getElementById("uploadTitle");
  const uploadHint = document.getElementById("uploadHint");
  const sampleBtn = document.getElementById("sampleBtn");
  const emptyUploadBtn = document.getElementById("emptyUploadBtn");
  const emptySampleBtn = document.getElementById("emptySampleBtn");

  const styleButtons = document.querySelectorAll("[data-style]");
  const styleHint = document.getElementById("styleHint");
  const paperButtons = document.querySelectorAll("[data-paper]");
  const fitButtons = document.querySelectorAll("[data-fit]");
  const inkButtons = document.querySelectorAll("[data-ink]");
  const customInkInput = document.getElementById("customInkInput");
  const customSwatchLabel = customInkInput.closest(".swatch-custom");
  const grainToggleBtn = document.getElementById("grainToggleBtn");
  const opticalToggleBtn = document.getElementById("opticalToggleBtn");
  const invertToggleBtn = document.getElementById("invertToggleBtn");

  const speedSlider = document.getElementById("speedSlider");
  const speedValue = document.getElementById("speedValue");
  const sizeSlider = document.getElementById("sizeSlider");
  const sizeValue = document.getElementById("sizeValue");
  const densitySlider = document.getElementById("densitySlider");
  const densityValue = document.getElementById("densityValue");
  const claritySlider = document.getElementById("claritySlider");
  const clarityValue = document.getElementById("clarityValue");

  const togglePlayBtn = document.getElementById("togglePlayBtn");
  const restartBtn = document.getElementById("restartBtn");
  const compareBtn = document.getElementById("compareBtn");
  const zoomBtn = document.getElementById("zoomBtn");
  const finishBtn = document.getElementById("finishBtn");
  const downloadBtn = document.getElementById("downloadBtn");
  const downloadSvgBtn = document.getElementById("downloadSvgBtn");
  const recordVideoBtn = document.getElementById("recordVideoBtn");

  const statusText = document.getElementById("statusText");
  const dotCounter = document.getElementById("dotCounter");
  const progressBar = document.getElementById("progressBar");
  const progressFill = document.getElementById("progressFill");

  const artboardStage = document.getElementById("artboardStage");
  const canvasViewport = document.getElementById("canvasViewport");
  const canvasFrame = document.getElementById("canvasFrame");
  const artCanvas = document.getElementById("artCanvas");
  const cursorCanvas = document.getElementById("cursorCanvas");
  const peekCanvas = document.getElementById("peekCanvas");
  const splitDivider = document.getElementById("splitDivider");
  const splitHandle = splitDivider.querySelector(".split-handle");
  const emptyOverlay = document.getElementById("emptyOverlay");
  const canvasSizeBadge = document.getElementById("canvasSizeBadge");
  const focusModeBtn = document.getElementById("focusModeBtn");
  const focusModeLabel = document.getElementById("focusModeLabel");

  const floatingHud = document.getElementById("floatingHud");
  const hudPlayBtn = document.getElementById("hudPlayBtn");
  const hudRestartBtn = document.getElementById("hudRestartBtn");
  const hudProgress = document.getElementById("hudProgress");
  const hudDownloadBtn = document.getElementById("hudDownloadBtn");
  const hudSvgBtn = document.getElementById("hudSvgBtn");

  const artCtx = artCanvas.getContext("2d");
  const cursorCtx = cursorCanvas.getContext("2d");
  const peekCtx = peekCanvas.getContext("2d");

  const ZOOM_LEVELS = [1, 1.75, 2.5];

  // Application State
  const state = {
    sourceImage: null,
    style: "color",
    paper: "light",
    fitMode: "contain",
    inkPreset: "auto",
    customInkHex: customInkInput.value,
    paperGrain: true,
    opticalColor: true,
    invertTone: false,
    speed: Number(speedSlider.value),
    baseDotSize: Number(sizeSlider.value),
    densityLevel: Number(densitySlider.value),
    clarity: Number(claritySlider.value),
    workWidth: 0,
    workHeight: 0,
    dots: [],
    dotIndex: 0,
    isPlaying: false,
    isFocusMode: false,
    isCompareMode: false,
    splitRatio: 0.5,
    zoomIndex: 0,
    rafId: null,
    regenTimer: null,
    isRecording: false,
    recordCanceled: false,
    recorder: null,
    recordStream: null,
    recordChunks: [],
    recordFinishTimer: null,
    paperPatterns: {},
  };

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    themeToggleBtn.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
    );
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage restrictions
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      saved = null;
    }
    applyTheme(saved === "light" || saved === "dark" ? saved : "dark");
  }

  function getPaperColor() {
    return PAPER_COLORS[state.paper];
  }

  function hexToRgbStr(hex) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `${r},${g},${b}`;
  }

  function getInkRGB() {
    if (state.inkPreset === "custom") {
      return hexToRgbStr(state.customInkHex);
    }
    const preset = INK_PRESETS[state.inkPreset] || INK_PRESETS.auto;
    return preset[state.paper];
  }

  function getPaperPattern(ctx) {
    const key = state.paper;
    if (state.paperPatterns[key]) return state.paperPatterns[key];

    const tile = document.createElement("canvas");
    tile.width = 160;
    tile.height = 160;
    const tCtx = tile.getContext("2d");
    const imgData = tCtx.createImageData(160, 160);
    const buf = imgData.data;
    const isDark = key === "dark";

    for (let i = 0; i < buf.length; i += 4) {
      const grain = (Math.random() - 0.5) * 18;
      if (grain > 0) {
        buf[i] = isDark ? 255 : 245;
        buf[i + 1] = isDark ? 255 : 240;
        buf[i + 2] = isDark ? 255 : 230;
        buf[i + 3] = Math.round(grain * (isDark ? 0.55 : 0.7));
      } else {
        buf[i] = isDark ? 0 : 120;
        buf[i + 1] = isDark ? 0 : 112;
        buf[i + 2] = isDark ? 0 : 98;
        buf[i + 3] = Math.round(-grain * (isDark ? 0.7 : 0.45));
      }
    }
    tCtx.putImageData(imgData, 0, 0);

    // Subtle organic cotton fiber streaks
    tCtx.strokeStyle = isDark ? "rgba(255,255,255,0.02)" : "rgba(95,84,68,0.025)";
    tCtx.lineWidth = 1;
    for (let k = 0; k < 28; k++) {
      const sx = Math.random() * 160;
      const sy = Math.random() * 160;
      const ang = Math.random() * Math.PI * 2;
      const len = 8 + Math.random() * 18;
      tCtx.beginPath();
      tCtx.moveTo(sx, sy);
      tCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      tCtx.stroke();
    }

    const pattern = ctx.createPattern(tile, "repeat");
    state.paperPatterns[key] = pattern;
    return pattern;
  }

  function syncModeUI() {
    const isColor = state.style === "color";
    controlRail.classList.toggle("mode-color", isColor);
    controlRail.classList.toggle("mode-mono", !isColor);

    if (isColor) {
      styleHint.textContent = "Adaptive quadtree pointillism with optical color mix";
    } else if (state.style === "sketch") {
      styleHint.textContent = "Pure contour & feature lines — clean empty backdrop";
    } else if (state.paper === "dark" && !state.invertTone) {
      styleHint.textContent = "Chalk mode: lights become dots (try Invert or Sketch for portraits)";
    } else {
      styleHint.textContent = "Organic Poisson-disc halftone shading with crisp contours";
    }
  }

  function applyZoom() {
    const zoom = ZOOM_LEVELS[state.zoomIndex];
    zoomBtn.textContent = `${zoom}×`;
    zoomBtn.classList.toggle("is-active", zoom > 1);
    if (!state.workWidth || !state.workHeight) return;
    artCanvas.style.width = `${Math.round(state.workWidth * zoom)}px`;
    artCanvas.style.height = `${Math.round(state.workHeight * zoom)}px`;
  }

  function cycleZoom() {
    if (!state.sourceImage) return;
    state.zoomIndex = (state.zoomIndex + 1) % ZOOM_LEVELS.length;
    applyZoom();
  }

  function updateSliderOutputs() {
    speedValue.textContent = String(state.speed);
    sizeValue.textContent = `${state.baseDotSize} px`;
    densityValue.textContent = DENSITY_LABELS[state.densityLevel - 1];
    clarityValue.textContent = String(state.clarity);
  }

  function setControlsEnabled(enabled) {
    togglePlayBtn.disabled = !enabled;
    compareBtn.disabled = !enabled;
    zoomBtn.disabled = !enabled;
    downloadBtn.disabled = !enabled;
    downloadSvgBtn.disabled = !enabled;
    recordVideoBtn.disabled = !enabled || typeof MediaRecorder === "undefined";
    floatingHud.classList.toggle("has-image", enabled);
    if (!enabled) {
      restartBtn.disabled = true;
      finishBtn.disabled = true;
    }
  }

  function syncPlayButtons(label) {
    togglePlayBtn.textContent = label;
    hudPlayBtn.textContent = label;
  }

  function clearPenTip() {
    if (!state.workWidth || !state.workHeight) return;
    cursorCtx.clearRect(0, 0, state.workWidth, state.workHeight);
  }

  function drawPenTip(dot) {
    if (!dot) return;
    clearPenTip();
    const isDark = state.paper === "dark";
    cursorCtx.save();
    cursorCtx.beginPath();
    cursorCtx.arc(dot.x, dot.y, Math.max(4.5, dot.r + 3.2), 0, Math.PI * 2);
    cursorCtx.strokeStyle = isDark ? "rgba(110, 168, 255, 0.85)" : "rgba(37, 82, 208, 0.78)";
    cursorCtx.lineWidth = 1.5;
    cursorCtx.stroke();

    cursorCtx.beginPath();
    cursorCtx.arc(dot.x, dot.y, 1.8, 0, Math.PI * 2);
    cursorCtx.fillStyle = isDark ? "#ffffff" : "#2552d0";
    cursorCtx.fill();
    cursorCtx.restore();
  }

  function updateProgressUI() {
    const total = state.dots.length;
    const drawn = state.dotIndex;
    const pct = total > 0 ? Math.min(100, Math.round((drawn / total) * 100)) : 0;
    const isComplete = total > 0 && drawn >= total;

    dotCounter.textContent = `${drawn.toLocaleString()} / ${total.toLocaleString()}`;
    progressFill.style.width = `${pct}%`;
    progressBar.setAttribute("aria-valuenow", String(pct));
    hudProgress.textContent = `${pct}%`;

    if (state.sourceImage) {
      finishBtn.disabled = isComplete;
      restartBtn.disabled = drawn === 0 && !state.isPlaying;
    }

    if (state.isRecording) {
      recordVideoBtn.textContent = `Stop ${pct}%`;
    }

    if (!state.sourceImage) {
      statusText.textContent = "Waiting for an image";
    } else if (state.isRecording) {
      statusText.textContent = `Recording video (${pct}%)`;
    } else if (isComplete) {
      statusText.textContent = "Drawing complete";
    } else if (state.isPlaying) {
      statusText.textContent = `Dotting (${pct}%)`;
    } else {
      statusText.textContent = `Paused (${pct}%)`;
    }
  }

  function stopAnimation() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.isPlaying = false;
    clearPenTip();
    const done = state.dotIndex >= state.dots.length && state.dots.length > 0;
    syncPlayButtons(done ? "Replay" : "Resume");
  }

  function clearArtCanvas() {
    artCtx.save();
    artCtx.setTransform(1, 0, 0, 1, 0, 0);
    artCtx.fillStyle = getPaperColor();
    artCtx.fillRect(0, 0, artCanvas.width, artCanvas.height);
    if (state.paperGrain) {
      const pattern = getPaperPattern(artCtx);
      if (pattern) {
        artCtx.fillStyle = pattern;
        artCtx.fillRect(0, 0, artCanvas.width, artCanvas.height);
      }
    }
    artCtx.restore();
    clearPenTip();
  }

  function computeStageDimensions(srcWidth, srcHeight) {
    const viewRect = canvasViewport.getBoundingClientRect();
    const availW = Math.max(320, Math.min(MAX_WORK_DIM, Math.floor(viewRect.width - 8)));
    const availH = Math.max(260, Math.min(MAX_WORK_DIM, Math.floor(viewRect.height - 8)));

    if (state.fitMode === "cover") {
      return { width: availW, height: availH };
    }

    const scale = Math.min(availW / srcWidth, availH / srcHeight);
    return {
      width: Math.max(160, Math.round(srcWidth * scale)),
      height: Math.max(160, Math.round(srcHeight * scale)),
    };
  }

  function drawSourceOntoContext(ctx, img, targetW, targetH) {
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    if (state.fitMode === "cover") {
      const scale = Math.max(targetW / srcW, targetH / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
    } else {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }
  }

  function setupCanvases(img) {
    const { width, height } = computeStageDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height
    );
    state.workWidth = width;
    state.workHeight = height;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    artCanvas.width = Math.round(width * dpr);
    artCanvas.height = Math.round(height * dpr);
    applyZoom();
    artCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    cursorCanvas.width = Math.round(width * dpr);
    cursorCanvas.height = Math.round(height * dpr);
    cursorCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    peekCanvas.width = Math.round(width * dpr);
    peekCanvas.height = Math.round(height * dpr);
    peekCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    peekCtx.fillStyle = getPaperColor();
    peekCtx.fillRect(0, 0, width, height);
    drawSourceOntoContext(peekCtx, img, width, height);

    canvasFrame.classList.remove("is-empty");
    emptyOverlay.classList.add("hidden");
    canvasSizeBadge.textContent = `${width} × ${height} px`;
  }

  function buildIntegralImage(src, width, height) {
    const sat = new Float64Array((width + 1) * (height + 1));
    const stride = width + 1;
    for (let y = 0; y < height; y++) {
      let rowSum = 0;
      const srcRow = y * width;
      const satRow = (y + 1) * stride;
      const prevRow = y * stride;
      for (let x = 0; x < width; x++) {
        rowSum += src[srcRow + x];
        sat[satRow + x + 1] = sat[prevRow + x + 1] + rowSum;
      }
    }
    return sat;
  }

  function boxMeanFromSAT(sat, width, height, radius) {
    const out = new Float32Array(width * height);
    const stride = width + 1;
    for (let y = 0; y < height; y++) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(height, y + radius + 1);
      const rowOffset = y * width;
      const r0 = y0 * stride;
      const r1 = y1 * stride;
      for (let x = 0; x < width; x++) {
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(width, x + radius + 1);
        const area = (x1 - x0) * (y1 - y0);
        const sum = sat[r1 + x1] - sat[r0 + x1] - sat[r1 + x0] + sat[r0 + x0];
        out[rowOffset + x] = sum / area;
      }
    }
    return out;
  }

  function buildOuterBackgroundMask(data, width, height, rawEdge) {
    const total = width * height;
    const outerBg = new Uint8Array(total);
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    // Seed from perimeter pixels that sit on calm, low-edge areas
    function trySeed(x, y) {
      const idx = y * width + x;
      if (visited[idx] || data[idx * 4 + 3] < 24 || rawEdge[idx] > 0.08) return;
      visited[idx] = 1;
      outerBg[idx] = 1;
      queue[tail++] = idx;
    }

    for (let x = 0; x < width; x++) {
      trySeed(x, 0);
      trySeed(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      trySeed(0, y);
      trySeed(width - 1, y);
    }

    // Flood-fill inward across uniform backdrop; stop cleanly at subject contours
    const maxColorStep = 26;
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx / width) | 0;
      const p = idx * 4;
      const r0 = data[p];
      const g0 = data[p + 1];
      const b0 = data[p + 2];

      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x < width - 1 ? idx + 1 : -1,
        y > 0 ? idx - width : -1,
        y < height - 1 ? idx + width : -1,
      ];

      for (let k = 0; k < 4; k++) {
        const nIdx = neighbors[k];
        if (nIdx < 0 || visited[nIdx]) continue;
        visited[nIdx] = 1;

        if (rawEdge[nIdx] > 0.075) continue;
        const np = nIdx * 4;
        const dr = Math.abs(data[np] - r0);
        const dg = Math.abs(data[np + 1] - g0);
        const db = Math.abs(data[np + 2] - b0);
        if (dr + dg + db > maxColorStep) continue;

        outerBg[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }

    return outerBg;
  }

  function extractPixelAnalysis(img, width, height) {
    const offscreen = document.createElement("canvas");
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext("2d", { willReadFrequently: true });
    drawSourceOntoContext(offCtx, img, width, height);

    const { data } = offCtx.getImageData(0, 0, width, height);
    const totalPixels = width * height;
    const luma = new Float32Array(totalPixels);
    const toneLuma = new Float32Array(totalPixels);
    const rCh = new Float32Array(totalPixels);
    const gCh = new Float32Array(totalPixels);
    const bCh = new Float32Array(totalPixels);
    const rawEdge = new Float32Array(totalPixels);
    const edgeMap = new Float32Array(totalPixels);
    const sketchMap = new Float32Array(totalPixels);
    const detailMap = new Float32Array(totalPixels);

    for (let i = 0; i < totalPixels; i++) {
      const p = i * 4;
      const a = data[p + 3] / 255;
      const r = data[p] * a + 250 * (1 - a);
      const g = data[p + 1] * a + 250 * (1 - a);
      const b = data[p + 2] * a + 250 * (1 - a);
      rCh[i] = r / 255;
      gCh[i] = g / 255;
      bCh[i] = b / 255;
      luma[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }

    // Multi-scale integral blurs: r=2 denoise, r=7 DoG sketch, r=24 local clarity/tone shaping
    const satL = buildIntegralImage(luma, width, height);
    const blurSmall = boxMeanFromSAT(satL, width, height, 2);
    const blurSketch = boxMeanFromSAT(satL, width, height, 7);
    const blurTone = boxMeanFromSAT(satL, width, height, 24);

    // Color-aware + luminance Sobel so chromatic boundaries (red/skin/blue) stay sharp
    let maxGrad = 0.0001;
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const tl = blurSmall[idx - width - 1];
        const tc = blurSmall[idx - width];
        const tr = blurSmall[idx - width + 1];
        const ml = blurSmall[idx - 1];
        const mr = blurSmall[idx + 1];
        const bl = blurSmall[idx + width - 1];
        const bc = blurSmall[idx + width];
        const br = blurSmall[idx + width + 1];

        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const lumaMag = Math.hypot(gx, gy);

        const cGradR = Math.hypot(rCh[idx + 1] - rCh[idx - 1], rCh[idx + width] - rCh[idx - width]);
        const cGradG = Math.hypot(gCh[idx + 1] - gCh[idx - 1], gCh[idx + width] - gCh[idx - width]);
        const cGradB = Math.hypot(bCh[idx + 1] - bCh[idx - 1], bCh[idx + width] - bCh[idx - width]);
        const chromaMag = Math.max(cGradR, cGradG, cGradB) * 1.4;

        const mag = Math.max(lumaMag, chromaMag);
        rawEdge[idx] = mag;
        if (mag > maxGrad) maxGrad = mag;
      }
    }

    const clarity = state.clarity / 100;
    const edgeNorm = Math.max(0.26, maxGrad * 0.35);

    for (let i = 0; i < totalPixels; i++) {
      // Adaptive clarity + S-curve tone shaping brings out eyes, skin depth, and highlights
      const localBoost = (luma[i] - blurTone[i]) * (clarity * 0.72);
      let t = Math.min(1, Math.max(0, luma[i] + localBoost));
      const sCurve = t * t * (3 - 2 * t);
      t = t + (sCurve - t) * (clarity * 0.45);
      toneLuma[i] = t;

      const mag = rawEdge[i];
      const edge = mag > 0.052 ? Math.min(1, (mag - 0.052) / edgeNorm) : 0;
      edgeMap[i] = edge;

      const diff = blurSketch[i] - blurSmall[i];
      const darkFeature = diff > 0.017 ? Math.min(1, (diff - 0.017) * 9.2) : 0;
      const brightFeature = -diff > 0.021 ? Math.min(1, (-diff - 0.021) * 8.2) : 0;
      const sketch = Math.max(darkFeature, brightFeature);
      sketchMap[i] = sketch;

      const combined = Math.max(sketch, edge * 0.9);
      detailMap[i] = Math.min(1, combined * (0.82 + clarity * 0.48));
    }

    const outerBg = buildOuterBackgroundMask(data, width, height, rawEdge);

    return { data, luma: toneLuma, edgeMap, sketchMap, detailMap, outerBg };
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }

  // O(N) spatial-bucket nearest-neighbor chaining so the pen traces connected contours
  function chainDotsIntoPaths(dots, width, height, bucketSize = 16) {
    const n = dots.length;
    if (n <= 2) return dots;

    const cols = Math.max(1, Math.ceil(width / bucketSize));
    const rows = Math.max(1, Math.ceil(height / bucketSize));
    const buckets = new Array(cols * rows);

    for (let i = 0; i < n; i++) {
      const bx = Math.min(cols - 1, Math.max(0, (dots[i].x / bucketSize) | 0));
      const by = Math.min(rows - 1, Math.max(0, (dots[i].y / bucketSize) | 0));
      const bIdx = by * cols + bx;
      if (!buckets[bIdx]) buckets[bIdx] = [i];
      else buckets[bIdx].push(i);
    }

    const used = new Uint8Array(n);
    const ordered = new Array(n);
    let outIdx = 0;
    let scanPtr = 0;
    let cur = 0;

    while (outIdx < n) {
      used[cur] = 1;
      const d = dots[cur];
      ordered[outIdx++] = d;

      const bx = Math.min(cols - 1, Math.max(0, (d.x / bucketSize) | 0));
      const by = Math.min(rows - 1, Math.max(0, (d.y / bucketSize) | 0));

      let best = -1;
      let bestDist = Infinity;

      const minY = Math.max(0, by - 2);
      const maxY = Math.min(rows - 1, by + 2);
      const minX = Math.max(0, bx - 2);
      const maxX = Math.min(cols - 1, bx + 2);

      for (let yy = minY; yy <= maxY; yy++) {
        const rowOffset = yy * cols;
        for (let xx = minX; xx <= maxX; xx++) {
          const list = buckets[rowOffset + xx];
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const cand = list[k];
            if (used[cand]) continue;
            const dx = dots[cand].x - d.x;
            const dy = dots[cand].y - d.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < bestDist) {
              bestDist = distSq;
              best = cand;
            }
          }
        }
      }

      if (best !== -1) {
        cur = best;
      } else {
        while (scanPtr < n && used[scanPtr]) scanPtr++;
        if (scanPtr >= n) break;
        cur = scanPtr;
      }
    }

    return ordered;
  }

  function getCanvasScaleMetrics(width, height) {
    const areaRatio = (width * height) / (800 * 500);
    const scale = Math.max(0.88, Math.min(1.45, Math.sqrt(areaRatio)));
    const densitySpacing = DENSITY_SPACING_SCALES[state.densityLevel - 1];
    return {
      dotBase: state.baseDotSize * scale,
      densitySpacing,
    };
  }

  // Non-overlapping contour/feature sampler using a spatial occupancy grid
  function sampleDetailDots(width, height, analysis, options) {
    const { data, detailMap, outerBg } = analysis;
    const { spacing, minDetail, skipOuterBg = false, radiusFn, colorFn } = options;

    const cellSize = Math.max(1.6, spacing);
    const cols = Math.ceil(width / cellSize);
    const rows = Math.ceil(height / cellSize);
    const occupied = new Uint8Array(cols * rows);

    const primary = [];
    const secondary = [];

    const scanStep = width * height > 900000 ? 2 : 1;
    for (let y = 1; y < height - 1; y += scanStep) {
      const rowOffset = y * width;
      for (let x = 1; x < width - 1; x += scanStep) {
        const idx = rowOffset + x;
        if (data[idx * 4 + 3] < 24) continue;
        if (skipOuterBg && outerBg[idx]) continue;

        const d = detailMap[idx];
        if (d < minDetail) continue;

        const bucket = d >= 0.42 ? primary : secondary;
        bucket.push({ x, y, idx, d });
      }
    }

    shuffleArray(primary);
    shuffleArray(secondary);

    const primaryOut = [];
    const secondaryOut = [];

    function placeItems(items, targetArr) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const cx = Math.min(cols - 1, (item.x / cellSize) | 0);
        const cy = Math.min(rows - 1, (item.y / cellSize) | 0);
        const cellIdx = cy * cols + cx;
        if (occupied[cellIdx]) continue;

        occupied[cellIdx] = 1;
        const jx = Math.min(width - 1, Math.max(0, item.x + (Math.random() - 0.5) * cellSize * 0.42));
        const jy = Math.min(height - 1, Math.max(0, item.y + (Math.random() - 0.5) * cellSize * 0.42));

        targetArr.push({
          x: jx,
          y: jy,
          r: radiusFn(item.d, item.idx),
          c: colorFn(item.d, item.idx),
        });
      }
    }

    placeItems(primary, primaryOut);
    placeItems(secondary, secondaryOut);

    return chainDotsIntoPaths(primaryOut, width, height, 14).concat(
      chainDotsIntoPaths(secondaryOut, width, height, 16)
    );
  }

  // Organic Variable-Radius Poisson-Disc Sampler (eliminates hex/square grid rows)
  function sampleOrganicPoissonDots(width, height, options) {
    const { minSpacing, maxSpacing, maxDots, attemptsLimit, evaluateCandidate } = options;
    const cellSize = Math.max(2.2, maxSpacing * 0.72);
    const cols = Math.max(1, Math.ceil(width / cellSize));
    const rows = Math.max(1, Math.ceil(height / cellSize));
    const grid = new Array(cols * rows);
    const dots = [];

    let attempts = 0;
    while (dots.length < maxDots && attempts < attemptsLimit) {
      attempts++;
      const x = Math.random() * (width - 1);
      const y = Math.random() * (height - 1);
      const idx = (y | 0) * width + (x | 0);

      const cand = evaluateCandidate(idx, x, y);
      if (!cand) continue;

      const localDist = Math.max(minSpacing, Math.min(maxSpacing, cand.spacing));
      const cx = Math.min(cols - 1, (x / cellSize) | 0);
      const cy = Math.min(rows - 1, (y / cellSize) | 0);

      let tooClose = false;
      const minY = Math.max(0, cy - 1);
      const maxY = Math.min(rows - 1, cy + 1);
      const minX = Math.max(0, cx - 1);
      const maxX = Math.min(cols - 1, cx + 1);

      for (let yy = minY; yy <= maxY && !tooClose; yy++) {
        const rowOff = yy * cols;
        for (let xx = minX; xx <= maxX; xx++) {
          const list = grid[rowOff + xx];
          if (!list) continue;
          for (let k = 0; k < list.length; k++) {
            const other = list[k];
            const minReq = (localDist + other.dist) * 0.5;
            const dx = x - other.x;
            const dy = y - other.y;
            if (dx * dx + dy * dy < minReq * minReq) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) break;
        }
      }

      if (tooClose) continue;

      const cellIdx = cy * cols + cx;
      if (!grid[cellIdx]) grid[cellIdx] = [{ x, y, dist: localDist }];
      else grid[cellIdx].push({ x, y, dist: localDist });

      dots.push({
        x,
        y,
        r: cand.r,
        c: cand.c,
      });
    }

    return dots;
  }

  function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v | 0;
  }

  function formatOpticalPigment(r, g, b, shift, alpha) {
    if (shift === 0) return `rgba(${r},${g},${b},${alpha})`;
    // Warm-cool Seurat split: positive shifts warm/bright, negative shifts cool/deep
    const nr = clampByte(r + shift * 1.15);
    const ng = clampByte(g + shift * 0.45);
    const nb = clampByte(b - shift * 0.95);
    return `rgba(${nr},${ng},${nb},${alpha})`;
  }

  function buildColorDots(width, height, analysis) {
    const { data, detailMap, outerBg } = analysis;
    const { dotBase, densitySpacing } = getCanvasScaleMetrics(width, height);
    const isDarkPaper = state.paper === "dark";
    const clarity = state.clarity / 100;

    // Adaptive Quadtree Importance Decomposition:
    // Large painterly dots in smooth regions; micro dots tightly packed in faces, eyes & edges
    const minQuad = Math.max(2.1, dotBase * 0.62 * densitySpacing);
    const maxQuad = Math.max(minQuad * 4, dotBase * 4.4 * densitySpacing);
    const spanThreshold = 50 - clarity * 18;
    const detailThreshold = 0.25 - clarity * 0.08;

    const stack = [];
    for (let y = 0; y < height; y += maxQuad) {
      for (let x = 0; x < width; x += maxQuad) {
        stack.push(x, y, maxQuad);
      }
    }

    const baseDots = [];
    const fineDots = [];

    while (stack.length > 0) {
      const size = stack.pop();
      const qy = stack.pop();
      const qx = stack.pop();

      const x0 = Math.max(0, qx | 0);
      const y0 = Math.max(0, qy | 0);
      const x1 = Math.min(width - 1, (qx + size - 1) | 0);
      const y1 = Math.min(height - 1, (qy + size - 1) | 0);
      const xm = Math.min(width - 1, ((x0 + x1) >> 1));
      const ym = Math.min(height - 1, ((y0 + y1) >> 1));

      const sampleCoords =
        size > minQuad * 2
          ? [
              [x0, y0], [x1, y0], [x0, y1], [x1, y1],
              [xm, ym], [xm, y0], [xm, y1], [x0, ym], [x1, ym],
            ]
          : [
              [x0, y0], [x1, y0], [x0, y1], [x1, y1], [xm, ym],
            ];

      let rMin = 255, rMax = 0;
      let gMin = 255, gMax = 0;
      let bMin = 255, bMax = 0;
      let maxDet = 0;
      let visibleCount = 0;

      for (let i = 0; i < sampleCoords.length; i++) {
        const sIdx = sampleCoords[i][1] * width + sampleCoords[i][0];
        const sp = sIdx * 4;
        if (data[sp + 3] < 24) continue;
        visibleCount++;
        const sr = data[sp];
        const sg = data[sp + 1];
        const sb = data[sp + 2];
        if (sr < rMin) rMin = sr;
        if (sr > rMax) rMax = sr;
        if (sg < gMin) gMin = sg;
        if (sg > gMax) gMax = sg;
        if (sb < bMin) bMin = sb;
        if (sb > bMax) bMax = sb;
        if (detailMap[sIdx] > maxDet) maxDet = detailMap[sIdx];
      }

      if (visibleCount === 0) continue;

      const colorSpan = (rMax - rMin) + (gMax - gMin) + (bMax - bMin);
      const shouldSplit =
        size > minQuad * 1.15 &&
        (colorSpan > spanThreshold || maxDet > detailThreshold);

      if (shouldSplit) {
        const half = size * 0.5;
        stack.push(qx, qy, half);
        stack.push(qx + half, qy, half);
        stack.push(qx, qy + half, half);
        stack.push(qx + half, qy + half, half);
        continue;
      }

      const cx = Math.min(width - 1, Math.max(0, qx + size * (0.35 + Math.random() * 0.3)));
      const cy = Math.min(height - 1, Math.max(0, qy + size * (0.35 + Math.random() * 0.3)));
      const cIdx = (cy | 0) * width + (cx | 0);
      const cp = cIdx * 4;
      if (data[cp + 3] < 24) continue;

      if (outerBg[cIdx] && detailMap[cIdx] < 0.12) {
        const paperMatch = isDarkPaper
          ? data[cp] < 36 && data[cp + 1] < 36 && data[cp + 2] < 40
          : data[cp] > 234 && data[cp + 1] > 232 && data[cp + 2] > 226;
        if (paperMatch) continue;
      }

      const rVal = data[cp];
      const gVal = data[cp + 1];
      const bVal = data[cp + 2];
      const rad = Math.max(0.95, size * (0.55 + Math.random() * 0.09));
      const isFine = size <= minQuad * 1.45;

      if (state.opticalColor && !isFine) {
        // Seurat optical shimmer: split broad pigment into subtle warm/cool micro-dots
        if (size > minQuad * 2.5) {
          const subR = rad * 0.66;
          const off = rad * 0.36;
          baseDots.push({
            x: cx - off,
            y: cy - off * 0.5,
            r: subR,
            c: formatOpticalPigment(rVal, gVal, bVal, 15, 0.88),
          });
          baseDots.push({
            x: cx + off,
            y: cy + off * 0.5,
            r: subR,
            c: formatOpticalPigment(rVal, gVal, bVal, -15, 0.88),
          });
        } else {
          const shift = Math.random() < 0.5 ? 12 : -12;
          baseDots.push({
            x: cx,
            y: cy,
            r: rad,
            c: formatOpticalPigment(rVal, gVal, bVal, shift, 0.9),
          });
        }
      } else {
        const target = isFine ? fineDots : baseDots;
        target.push({
          x: cx,
          y: cy,
          r: rad,
          c: `rgba(${rVal},${gVal},${bVal},${isFine ? 0.96 : 0.93})`,
        });
      }
    }

    const chainedBase = chainDotsIntoPaths(baseDots, width, height, Math.max(16, minQuad * 3));
    const chainedFine = chainDotsIntoPaths(fineDots, width, height, Math.max(12, minQuad * 2.5));

    // Final crisp contour pass along eyes, eyelashes, lips, and edges
    const detailPass = sampleDetailDots(width, height, analysis, {
      spacing: Math.max(1.7, dotBase * 0.48 * densitySpacing),
      minDetail: 0.22,
      skipOuterBg: true,
      radiusFn: (d) => Math.max(0.8, dotBase * (0.16 + d * 0.13)),
      colorFn: (_d, idx) => {
        const p = idx * 4;
        return `rgb(${data[p]},${data[p + 1]},${data[p + 2]})`;
      },
    });

    return chainedBase.concat(chainedFine, detailPass);
  }

  function buildSketchDots(width, height, analysis) {
    const { data, luma, detailMap, outerBg } = analysis;
    const { dotBase, densitySpacing } = getCanvasScaleMetrics(width, height);
    const isDarkPaper = state.paper === "dark";
    const mapBright = state.invertTone ? !isDarkPaper : isDarkPaper;
    const inkRGB = getInkRGB();

    // Layer 1: High-precision contour & feature lines traced smoothly
    const featureDots = sampleDetailDots(width, height, analysis, {
      spacing: Math.max(1.7, dotBase * 0.52 * densitySpacing),
      minDetail: 0.19,
      skipOuterBg: true,
      radiusFn: (d) => Math.max(0.75, Math.min(2.1, dotBase * (0.14 + d * 0.19))),
      colorFn: (d) => `rgba(${inkRGB},${(0.66 + d * 0.34).toFixed(2)})`,
    });

    // Layer 2: Organic Poisson-disc form shading ONLY inside the subject (zero grid, zero background snow)
    const minSp = Math.max(2.1, dotBase * 0.72 * densitySpacing);
    const maxSp = minSp * 2.6;
    const area = width * height;
    const maxFormDots = Math.min(24000, Math.round((area / (minSp * minSp)) * 0.28));

    const formDots = sampleOrganicPoissonDots(width, height, {
      minSpacing: minSp,
      maxSpacing: maxSp,
      maxDots: maxFormDots,
      attemptsLimit: Math.min(180000, maxFormDots * 7),
      evaluateCandidate: (idx) => {
        if (data[idx * 4 + 3] < 24 || outerBg[idx]) return null;

        const tone = mapBright ? luma[idx] : 1 - luma[idx];
        const nearDetail = detailMap[idx] > 0.1;
        if (tone < 0.62 && !(nearDetail && tone > 0.38)) return null;

        const strength = Math.pow(tone, 1.45);
        if (Math.random() > 0.25 + strength * 0.75) return null;

        const spacing = maxSp - strength * (maxSp - minSp);
        const r = Math.max(0.7, Math.min(1.85, dotBase * (0.11 + strength * 0.18)));
        const alpha = (0.72 + strength * 0.24).toFixed(2);
        return { spacing, r, c: `rgba(${inkRGB},${alpha})` };
      },
    });

    const chainedForm = chainDotsIntoPaths(formDots, width, height, Math.max(14, minSp * 3));
    return featureDots.concat(chainedForm);
  }

  function buildStippleDots(width, height, analysis) {
    const { data, luma, detailMap, outerBg } = analysis;
    const { dotBase, densitySpacing } = getCanvasScaleMetrics(width, height);
    const isDarkPaper = state.paper === "dark";
    const mapBright = state.invertTone ? !isDarkPaper : isDarkPaper;
    const inkRGB = getInkRGB();

    // Layer 1: Crisp detail dots so facial features, eyes, and outlines never blur
    const detailDots = sampleDetailDots(width, height, analysis, {
      spacing: Math.max(1.8, dotBase * 0.54 * densitySpacing),
      minDetail: 0.22,
      skipOuterBg: true,
      radiusFn: (d) => Math.max(0.75, Math.min(2.05, dotBase * (0.14 + d * 0.18))),
      colorFn: (d) => `rgba(${inkRGB},${(0.7 + d * 0.3).toFixed(2)})`,
    });

    // Layer 2: Organic variable-radius Poisson-disc tonal stippling (zero grid artifacts!)
    const minSp = Math.max(1.9, dotBase * 0.65 * densitySpacing);
    const maxSp = minSp * 3.2;
    const area = width * height;
    const maxToneDots = Math.min(34000, Math.round((area / (minSp * minSp)) * 0.38));

    const toneDots = sampleOrganicPoissonDots(width, height, {
      minSpacing: minSp,
      maxSpacing: maxSp,
      maxDots: maxToneDots,
      attemptsLimit: Math.min(220000, maxToneDots * 7),
      evaluateCandidate: (idx) => {
        if (data[idx * 4 + 3] < 24) return null;
        if (outerBg[idx] && detailMap[idx] < 0.14) return null;

        const rawTone = mapBright ? luma[idx] : 1 - luma[idx];
        if (rawTone < 0.16 && detailMap[idx] < 0.18) return null;

        const tone = Math.pow(rawTone, 1.32);
        if (Math.random() > 0.2 + tone * 0.8) return null;

        const spacing = maxSp - tone * (maxSp - minSp);
        const r = Math.max(0.65, Math.min(2.35, dotBase * (0.1 + tone * 0.32)));
        const alpha = (0.76 + tone * 0.2).toFixed(2);
        return { spacing, r, c: `rgba(${inkRGB},${alpha})` };
      },
    });

    const chainedTone = chainDotsIntoPaths(toneDots, width, height, Math.max(14, minSp * 3));
    return detailDots.concat(chainedTone);
  }

  function generateAndStart() {
    if (!state.sourceImage) return;

    if (state.isRecording) stopVideoRecording(true);
    stopAnimation();
    setupCanvases(state.sourceImage);
    clearArtCanvas();

    const analysis = extractPixelAnalysis(state.sourceImage, state.workWidth, state.workHeight);
    if (state.style === "color") {
      state.dots = buildColorDots(state.workWidth, state.workHeight, analysis);
    } else if (state.style === "sketch") {
      state.dots = buildSketchDots(state.workWidth, state.workHeight, analysis);
    } else {
      state.dots = buildStippleDots(state.workWidth, state.workHeight, analysis);
    }

    state.dotIndex = 0;
    setControlsEnabled(true);
    startAnimation();
  }

  function getDotsPerFrame() {
    const normalized = (state.speed - 1) / 99;
    const scaleBoost = Math.max(1, state.dots.length / 26000);
    return Math.max(3, Math.round((4 + Math.pow(normalized, 2.1) * 340) * scaleBoost));
  }

  function drawDotBatch(start, end) {
    for (let i = start; i < end; i++) {
      const d = state.dots[i];
      artCtx.beginPath();
      artCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      artCtx.fillStyle = d.c;
      artCtx.fill();
    }
  }

  function renderStep() {
    if (!state.isPlaying) return;

    const batch = getDotsPerFrame();
    const end = Math.min(state.dots.length, state.dotIndex + batch);
    drawDotBatch(state.dotIndex, end);

    state.dotIndex = end;
    updateProgressUI();

    if (state.dotIndex < state.dots.length) {
      drawPenTip(state.dots[end - 1]);
      state.rafId = requestAnimationFrame(renderStep);
    } else {
      clearPenTip();
      state.isPlaying = false;
      state.rafId = null;
      syncPlayButtons("Replay");
      updateProgressUI();

      if (state.isRecording) {
        state.recordFinishTimer = setTimeout(() => {
          stopVideoRecording(false);
        }, 450);
      }
    }
  }

  function startAnimation() {
    if (!state.sourceImage || state.dots.length === 0) return;

    if (state.dotIndex >= state.dots.length) {
      clearArtCanvas();
      state.dotIndex = 0;
    }

    state.isPlaying = true;
    syncPlayButtons("Pause");
    updateProgressUI();

    if (state.rafId === null) {
      state.rafId = requestAnimationFrame(renderStep);
    }
  }

  function finishDrawingNow() {
    if (!state.sourceImage || state.dots.length === 0) return;
    if (state.isRecording) stopVideoRecording(true);
    stopAnimation();
    if (state.dotIndex < state.dots.length) {
      drawDotBatch(state.dotIndex, state.dots.length);
      state.dotIndex = state.dots.length;
    }
    syncPlayButtons("Replay");
    updateProgressUI();
  }

  function restartDrawing() {
    if (!state.sourceImage) return;
    if (state.isRecording) stopVideoRecording(true);
    clearArtCanvas();
    state.dotIndex = 0;
    startAnimation();
  }

  function toggleFocusMode() {
    state.isFocusMode = !state.isFocusMode;
    studioShell.classList.toggle("focus-mode", state.isFocusMode);
    focusModeBtn.classList.toggle("is-active", state.isFocusMode);
    focusModeLabel.textContent = state.isFocusMode ? "Exit" : "Full";

    if (state.sourceImage) {
      requestAnimationFrame(() => generateAndStart());
    }
  }

  function loadImageFromFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      statusText.textContent = "Please choose a valid image file (PNG, JPG, WebP).";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      state.sourceImage = img;
      uploadTitle.textContent = file.name;
      uploadHint.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
      generateAndStart();
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      statusText.textContent = "Could not decode that image. Try another file.";
    };

    img.src = objectUrl;
  }

  function loadSampleArtwork() {
    const sample = document.createElement("canvas");
    sample.width = 1280;
    sample.height = 720;
    const ctx = sample.getContext("2d");

    // Warm sunset sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 450);
    sky.addColorStop(0, "#1d3557");
    sky.addColorStop(0.5, "#e76f51");
    sky.addColorStop(1, "#f4a261");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1280, 450);

    // Sun disc
    ctx.beginPath();
    ctx.arc(900, 195, 86, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe699";
    ctx.fill();

    // Distant mountain ridge
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.lineTo(220, 235);
    ctx.lineTo(440, 365);
    ctx.lineTo(680, 195);
    ctx.lineTo(950, 355);
    ctx.lineTo(1280, 240);
    ctx.lineTo(1280, 460);
    ctx.lineTo(0, 460);
    ctx.closePath();
    ctx.fillStyle = "#3d405b";
    ctx.fill();

    // Foreground ridge
    ctx.beginPath();
    ctx.moveTo(0, 455);
    ctx.lineTo(310, 295);
    ctx.lineTo(590, 435);
    ctx.lineTo(865, 310);
    ctx.lineTo(1280, 445);
    ctx.lineTo(1280, 470);
    ctx.lineTo(0, 470);
    ctx.closePath();
    ctx.fillStyle = "#264653";
    ctx.fill();

    // Lake reflection
    const water = ctx.createLinearGradient(0, 455, 0, 720);
    water.addColorStop(0, "#2a9d8f");
    water.addColorStop(1, "#142f3d");
    ctx.fillStyle = water;
    ctx.fillRect(0, 455, 1280, 265);

    // Sun reflections on water
    ctx.fillStyle = "rgba(255, 230, 153, 0.72)";
    for (let i = 0; i < 9; i++) {
      const y = 475 + i * 24;
      const w = 135 - i * 11;
      ctx.fillRect(900 - w / 2 + Math.sin(i) * 10, y, w, 9);
    }

    // Sailboat silhouette + sails
    ctx.beginPath();
    ctx.moveTo(390, 540);
    ctx.lineTo(550, 540);
    ctx.lineTo(520, 572);
    ctx.lineTo(418, 572);
    ctx.closePath();
    ctx.fillStyle = "#16191d";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(468, 534);
    ctx.lineTo(468, 362);
    ctx.lineTo(548, 518);
    ctx.closePath();
    ctx.fillStyle = "#fdfcf9";
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(460, 534);
    ctx.lineTo(460, 404);
    ctx.lineTo(400, 524);
    ctx.closePath();
    ctx.fillStyle = "#e63946";
    ctx.fill();

    const img = new Image();
    img.onload = () => {
      state.sourceImage = img;
      uploadTitle.textContent = "sample-landscape.png";
      uploadHint.textContent = "1280 × 720 px (built-in)";
      generateAndStart();
    };
    img.src = sample.toDataURL("image/png");
  }

  function downloadArtwork() {
    if (!state.sourceImage) return;
    const link = document.createElement("a");
    link.download = `dotwork-${state.style}.png`;
    link.href = artCanvas.toDataURL("image/png");
    link.click();
  }

  function downloadSVG() {
    if (!state.sourceImage || state.dots.length === 0) return;

    const count = state.dotIndex > 0 ? state.dotIndex : state.dots.length;
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${state.workWidth} ${state.workHeight}" width="${state.workWidth}" height="${state.workHeight}">`,
      `<rect width="100%" height="100%" fill="${getPaperColor()}"/>`,
    ];

    for (let i = 0; i < count; i++) {
      const d = state.dots[i];
      parts.push(
        `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${d.r.toFixed(2)}" fill="${d.c}"/>`
      );
    }

    parts.push("</svg>");

    const blob = new Blob(parts, { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `dotwork-${state.style}.svg`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getSupportedVideoMime() {
    if (typeof MediaRecorder === "undefined") return "";
    const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
  }

  function stopVideoRecording(canceled = false) {
    if (state.recordFinishTimer) {
      clearTimeout(state.recordFinishTimer);
      state.recordFinishTimer = null;
    }

    state.recordCanceled = canceled;
    state.isRecording = false;
    recordVideoBtn.classList.remove("is-recording");
    recordVideoBtn.textContent = "WebM";

    if (state.recorder && state.recorder.state !== "inactive") {
      try {
        state.recorder.stop();
      } catch {
        // Ignore already-stopped state
      }
    }

    if (state.recordStream) {
      state.recordStream.getTracks().forEach((track) => track.stop());
      state.recordStream = null;
    }
    updateProgressUI();
  }

  function toggleVideoRecording() {
    if (!state.sourceImage || typeof MediaRecorder === "undefined" || !artCanvas.captureStream) {
      statusText.textContent = "Video recording is not supported in this browser.";
      return;
    }

    if (state.isRecording) {
      stopVideoRecording(false);
      return;
    }

    const mimeType = getSupportedVideoMime();
    try {
      const stream = artCanvas.captureStream(60);
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      state.recordChunks = [];
      state.recordStream = stream;
      state.recorder = recorder;
      state.recordCanceled = false;
      state.isRecording = true;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) state.recordChunks.push(e.data);
      };

      recorder.onstop = () => {
        if (!state.recordCanceled && state.recordChunks.length > 0) {
          const blob = new Blob(state.recordChunks, { type: mimeType || "video/webm" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.download = `dotwork-${state.style}.webm`;
          link.href = url;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
        }
        state.recordChunks = [];
        state.recorder = null;
      };

      recordVideoBtn.classList.add("is-recording");
      recorder.start(120);
      clearArtCanvas();
      state.dotIndex = 0;
      startAnimation();
    } catch {
      stopVideoRecording(true);
      statusText.textContent = "Could not start video recording.";
    }
  }

  function setSplitRatio(ratio) {
    const clamped = Math.min(1, Math.max(0, ratio));
    state.splitRatio = clamped;
    const pct = `${(clamped * 100).toFixed(2)}%`;
    canvasFrame.style.setProperty("--split", pct);
    splitHandle.setAttribute("aria-valuenow", String(Math.round(clamped * 100)));
  }

  function toggleCompareMode() {
    if (!state.sourceImage) return;
    state.isCompareMode = !state.isCompareMode;
    canvasFrame.classList.toggle("compare-active", state.isCompareMode);
    compareBtn.classList.toggle("is-active", state.isCompareMode);
    compareBtn.setAttribute("aria-pressed", String(state.isCompareMode));
    if (state.isCompareMode) setSplitRatio(state.splitRatio);
  }

  function scheduleRegenerate() {
    if (!state.sourceImage) return;
    if (state.regenTimer) clearTimeout(state.regenTimer);
    state.regenTimer = setTimeout(() => {
      state.regenTimer = null;
      generateAndStart();
    }, 150);
  }

  // Theme Toggle
  themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // Upload & Drag-and-Drop Events
  dropZone.addEventListener("click", (e) => {
    if (e.target.closest("#sampleBtn")) return;
    fileInput.click();
  });
  emptyUploadBtn.addEventListener("click", () => fileInput.click());

  dropZone.addEventListener("keydown", (e) => {
    if (e.target.closest("#sampleBtn")) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) loadImageFromFile(file);
    fileInput.value = "";
  });

  function wireDropTarget(target) {
    ["dragenter", "dragover"].forEach((evt) => {
      target.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        target.classList.add("drag-active");
      });
    });

    ["dragleave", "drop"].forEach((evt) => {
      target.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        target.classList.remove("drag-active");
      });
    });

    target.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) loadImageFromFile(file);
    });
  }

  wireDropTarget(dropZone);
  wireDropTarget(artboardStage);

  sampleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    loadSampleArtwork();
  });
  emptySampleBtn.addEventListener("click", loadSampleArtwork);

  // Style, Paper & Framing Toggles
  styleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextStyle = btn.dataset.style;
      if (nextStyle === state.style) return;
      state.style = nextStyle;
      styleButtons.forEach((b) => b.classList.toggle("active", b === btn));
      syncModeUI();
      if (state.sourceImage) generateAndStart();
    });
  });

  paperButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextPaper = btn.dataset.paper;
      if (nextPaper === state.paper) return;
      state.paper = nextPaper;
      paperButtons.forEach((b) => b.classList.toggle("active", b === btn));
      canvasFrame.classList.toggle("dark-paper", nextPaper === "dark");
      syncModeUI();
      if (state.sourceImage) generateAndStart();
    });
  });

  fitButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextFit = btn.dataset.fit;
      if (nextFit === state.fitMode) return;
      state.fitMode = nextFit;
      fitButtons.forEach((b) => b.classList.toggle("active", b === btn));
      if (state.sourceImage) generateAndStart();
    });
  });

  // Artist Ink Presets, Custom Ink, Grain, Optical & Invert
  function setActiveInkPreset(preset) {
    state.inkPreset = preset;
    inkButtons.forEach((b) => b.classList.toggle("active", b.dataset.ink === preset));
    customSwatchLabel.classList.toggle("active", preset === "custom");
  }

  inkButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextInk = btn.dataset.ink;
      if (nextInk === state.inkPreset) return;
      setActiveInkPreset(nextInk);
      if (state.sourceImage && state.style !== "color") generateAndStart();
    });
  });

  customInkInput.addEventListener("input", () => {
    state.customInkHex = customInkInput.value;
    setActiveInkPreset("custom");
    if (state.sourceImage && state.style !== "color") scheduleRegenerate();
  });

  grainToggleBtn.addEventListener("click", () => {
    state.paperGrain = !state.paperGrain;
    grainToggleBtn.classList.toggle("active", state.paperGrain);
    grainToggleBtn.setAttribute("aria-pressed", String(state.paperGrain));
    if (state.sourceImage) generateAndStart();
  });

  opticalToggleBtn.addEventListener("click", () => {
    state.opticalColor = !state.opticalColor;
    opticalToggleBtn.classList.toggle("active", state.opticalColor);
    opticalToggleBtn.setAttribute("aria-pressed", String(state.opticalColor));
    if (state.sourceImage && state.style === "color") generateAndStart();
  });

  invertToggleBtn.addEventListener("click", () => {
    state.invertTone = !state.invertTone;
    invertToggleBtn.classList.toggle("active", state.invertTone);
    invertToggleBtn.setAttribute("aria-pressed", String(state.invertTone));
    syncModeUI();
    if (state.sourceImage && state.style !== "color") generateAndStart();
  });

  // Sliders (smooth debounced live redraw)
  speedSlider.addEventListener("input", () => {
    state.speed = Number(speedSlider.value);
    updateSliderOutputs();
  });

  sizeSlider.addEventListener("input", () => {
    state.baseDotSize = Number(sizeSlider.value);
    updateSliderOutputs();
    scheduleRegenerate();
  });

  densitySlider.addEventListener("input", () => {
    state.densityLevel = Number(densitySlider.value);
    updateSliderOutputs();
    scheduleRegenerate();
  });

  claritySlider.addEventListener("input", () => {
    state.clarity = Number(claritySlider.value);
    updateSliderOutputs();
    scheduleRegenerate();
  });

  // Playback, Focus Mode, Zoom, Split Compare & Exports
  function handlePlayPause() {
    if (!state.sourceImage) return;
    if (state.isPlaying) {
      stopAnimation();
      updateProgressUI();
    } else {
      startAnimation();
    }
  }

  togglePlayBtn.addEventListener("click", handlePlayPause);
  hudPlayBtn.addEventListener("click", handlePlayPause);

  restartBtn.addEventListener("click", restartDrawing);
  hudRestartBtn.addEventListener("click", restartDrawing);

  compareBtn.addEventListener("click", toggleCompareMode);
  zoomBtn.addEventListener("click", cycleZoom);

  finishBtn.addEventListener("click", finishDrawingNow);
  downloadBtn.addEventListener("click", downloadArtwork);
  hudDownloadBtn.addEventListener("click", downloadArtwork);
  downloadSvgBtn.addEventListener("click", downloadSVG);
  hudSvgBtn.addEventListener("click", downloadSVG);
  recordVideoBtn.addEventListener("click", toggleVideoRecording);
  focusModeBtn.addEventListener("click", toggleFocusMode);

  // Draggable Split Divider Interaction
  let isDraggingSplit = false;
  function updateSplitFromPointer(clientX) {
    const rect = canvasFrame.getBoundingClientRect();
    if (rect.width <= 0) return;
    setSplitRatio((clientX - rect.left) / rect.width);
  }

  canvasFrame.addEventListener("pointerdown", (e) => {
    if (!state.isCompareMode) return;
    isDraggingSplit = true;
    canvasFrame.setPointerCapture(e.pointerId);
    updateSplitFromPointer(e.clientX);
  });

  canvasFrame.addEventListener("pointermove", (e) => {
    if (!isDraggingSplit) return;
    updateSplitFromPointer(e.clientX);
  });

  ["pointerup", "pointercancel"].forEach((evt) => {
    canvasFrame.addEventListener(evt, (e) => {
      if (!isDraggingSplit) return;
      isDraggingSplit = false;
      if (canvasFrame.hasPointerCapture(e.pointerId)) {
        canvasFrame.releasePointerCapture(e.pointerId);
      }
    });
  });

  splitHandle.addEventListener("keydown", (e) => {
    if (!state.isCompareMode) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSplitRatio(state.splitRatio - 0.03);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSplitRatio(state.splitRatio + 0.03);
    }
  });

  function showPeek() {
    if (!state.sourceImage || state.isCompareMode) return;
    peekCanvas.classList.add("visible");
  }

  function hidePeek() {
    peekCanvas.classList.remove("visible");
  }

  // Keyboard shortcuts: Space = Play/Pause, F = Full screen, Z = Zoom, C = Split, O = Peek
  window.addEventListener("keydown", (e) => {
    const tag = e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.key === " " && tag !== "BUTTON") {
      if (state.sourceImage) {
        e.preventDefault();
        handlePlayPause();
      }
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      toggleFocusMode();
    } else if (e.key === "z" || e.key === "Z") {
      e.preventDefault();
      cycleZoom();
    } else if (e.key === "c" || e.key === "C") {
      e.preventDefault();
      toggleCompareMode();
    } else if (e.key === "Escape" && state.isFocusMode) {
      toggleFocusMode();
    } else if ((e.key === "o" || e.key === "O") && state.sourceImage) {
      showPeek();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "o" || e.key === "O") hidePeek();
  });

  initTheme();
  syncModeUI();
  canvasFrame.classList.add("is-empty");
  updateSliderOutputs();
  updateProgressUI();
})();
