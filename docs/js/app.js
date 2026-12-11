import {
  SAMPLE_PHOTOS,
  WALLPAPER_PRESETS,
  THEME_TEMPLATES,
  DEFAULT_APPS,
  DOCK_APPS,
  REVIEW_EVIDENCE,
} from "./presets.js";
import {
  getSizeSpan,
  renderWallpaperCanvas,
  analyzeWallpaper,
  renderWidgetToCanvas,
  renderBlueprintCard,
  computeDdayLabel,
} from "./renderer.js";
import { createZipBlob, canvasToUint8Array, triggerDownload } from "./zip.js";

const STORAGE_KEY = "photowidget_fit_studio_v1";

function uid(prefix = "id") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildInitialLocker() {
  const list = [];
  for (const tpl of THEME_TEMPLATES.slice(0, 3)) {
    for (const p of tpl.placed) {
      list.push(structuredClone(p.widget));
    }
  }
  return list.slice(0, 6);
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.locker) && Array.isArray(parsed.placed)) {
        return parsed;
      }
    }
  } catch (_) {
    // ignore storage errors
  }

  const firstTheme = THEME_TEMPLATES[0];
  const wp = WALLPAPER_PRESETS.find((w) => w.id === firstTheme.wallpaperId) || WALLPAPER_PRESETS[0];
  return {
    activeThemeId: firstTheme.id,
    screenMode: "home", // "home" | "lock"
    device: "iphone",   // "iphone" | "galaxy" | "ipad"
    wallpaperId: wp.id,
    wallpaperUrl: wp.url,
    iconStyle: firstTheme.iconStyle || "tinted", // "tinted" | "default" | "minimal" | "none"
    autoIconTint: wp.iconTint || "#ff85b3",
    topDim: Boolean(firstTheme.topDim),
    clockTone: firstTheme.clockTone || "dark", // "dark" | "light"
    locker: buildInitialLocker(),
    placed: firstTheme.placed.map((p) => ({
      instanceId: uid("inst"),
      slotRow: p.slotRow,
      slotCol: p.slotCol,
      size: p.size,
      widget: structuredClone(p.widget),
    })),
  };
}

const state = loadInitialState();

// UI transient state
let selectedInstanceId = state.placed[0]?.instanceId || null;
let targetCell = null; // { row, col } when user taps an empty grid cell
let editingInstanceId = null; // non-null when editing a placed widget live in maker
let justAddedWidgetId = null;
let guideOs = "ios";
let dragPayload = null; // { source: 'locker'|'placed', widget?, instanceId?, size }

// Maker draft state
let makerDraft = {
  id: uid("w"),
  name: "리본 토끼 액자",
  type: "photo",
  size: "2x2",
  photoUrl: SAMPLE_PHOTOS[0].url,
  frame: "clean",
  caption: "my moment ♥",
  zoom: 1,
  panX: 0,
  panY: 0,
  title: "여름방학 ♥",
  targetDate: "2027-01-15",
  highlightDay: 25,
  memoText: "천천히 해도 괜찮아,\n오늘 할 일 하나씩! ✨",
  bgColor: "#ffe6ef",
  textColor: "#4a3540",
  accentColor: "#ff5d9e",
};

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    // quota exceeded on huge custom images — safe to ignore in session
  }
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
}

// Downscale user-uploaded file so canvas rendering & localStorage remain fast
function readImageFileResized(file, maxSide = 1280) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * ratio);
        const h = Math.round(img.height * ratio);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", 0.9));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ---------- GRID COLLISION & PLACEMENT HELPERS ----------

function rectsOverlap(r1, c1, rows1, cols1, r2, c2, rows2, cols2) {
  return !(c1 + cols1 <= c2 || c2 + cols2 <= c1 || r1 + rows1 <= r2 || r2 + rows2 <= r1);
}

function clampSlotForSize(row, col, size) {
  const { rows, cols } = getSizeSpan(size);
  return {
    row: Math.max(0, Math.min(6 - rows, row)),
    col: Math.max(0, Math.min(4 - cols, col)),
  };
}

function findFirstFreeSlot(size, ignoreInstanceId = null) {
  const { rows, cols } = getSizeSpan(size);
  const colStep = cols === 4 ? 4 : 2;
  // First try aligned 2-row/2-col positions so layout looks neat like real OS
  const candidateCoords = [];
  for (let r = 0; r <= 6 - rows; r += 2) {
    for (let c = 0; c <= 4 - cols; c += colStep) {
      candidateCoords.push({ row: r, col: c });
    }
  }
  for (let r = 0; r <= 6 - rows; r++) {
    for (let c = 0; c <= 4 - cols; c++) {
      candidateCoords.push({ row: r, col: c });
    }
  }

  for (const cand of candidateCoords) {
    const conflict = state.placed.some((p) => {
      if (p.instanceId === ignoreInstanceId) return false;
      const sp = getSizeSpan(p.size);
      return rectsOverlap(cand.row, cand.col, rows, cols, p.slotRow, p.slotCol, sp.rows, sp.cols);
    });
    if (!conflict) return cand;
  }
  return null;
}

function placeWidgetAt(widgetData, desiredRow, desiredCol, desiredSize, movingInstanceId = null) {
  const size = desiredSize || widgetData.size || "2x2";
  const clamped = clampSlotForSize(desiredRow, desiredCol, size);
  const { rows, cols } = getSizeSpan(size);

  const movingItem = movingInstanceId
    ? state.placed.find((p) => p.instanceId === movingInstanceId)
    : null;
  const oldPos = movingItem ? { row: movingItem.slotRow, col: movingItem.slotCol } : null;

  // Find overlapping existing widgets
  const overlapping = state.placed.filter((p) => {
    if (p.instanceId === movingInstanceId) return false;
    const sp = getSizeSpan(p.size);
    return rectsOverlap(clamped.row, clamped.col, rows, cols, p.slotRow, p.slotCol, sp.rows, sp.cols);
  });

  if (movingItem) {
    movingItem.slotRow = clamped.row;
    movingItem.slotCol = clamped.col;
    movingItem.size = size;
  } else {
    const newInst = {
      instanceId: uid("inst"),
      slotRow: clamped.row,
      slotCol: clamped.col,
      size,
      widget: structuredClone({ ...widgetData, size }),
    };
    state.placed.push(newInst);
    selectedInstanceId = newInst.instanceId;
  }

  // Relocate overlapping widgets cleanly (swap to oldPos if possible, else first free slot, else return to locker)
  let bumpedToLocker = 0;
  for (const ov of overlapping) {
    const ovSpan = getSizeSpan(ov.size);
    let relocated = false;
    if (oldPos) {
      const swapClamped = clampSlotForSize(oldPos.row, oldPos.col, ov.size);
      const swapConflict = state.placed.some((p) => {
        if (p.instanceId === ov.instanceId) return false;
        const sp = getSizeSpan(p.size);
        return rectsOverlap(swapClamped.row, swapClamped.col, ovSpan.rows, ovSpan.cols, p.slotRow, p.slotCol, sp.rows, sp.cols);
      });
      if (!swapConflict) {
        ov.slotRow = swapClamped.row;
        ov.slotCol = swapClamped.col;
        relocated = true;
      }
    }
    if (!relocated) {
      const free = findFirstFreeSlot(ov.size, ov.instanceId);
      if (free) {
        ov.slotRow = free.row;
        ov.slotCol = free.col;
      } else {
        state.placed = state.placed.filter((p) => p.instanceId !== ov.instanceId);
        bumpedToLocker++;
      }
    }
  }

  if (movingItem) {
    selectedInstanceId = movingItem.instanceId;
  }
  targetCell = null;
  state.screenMode = "home";
  persistState();
  renderAll();

  if (bumpedToLocker > 0) {
    showToast("자리가 꽉 차서 겹친 위젯을 보관함으로 안전하게 옮겼어요!");
  }
}

function autoPlaceWidgetFromLocker(widget) {
  const size = widget.size || "2x2";
  if (targetCell) {
    placeWidgetAt(widget, targetCell.row, targetCell.col, size);
    showToast(`'${widget.name}' 위젯을 선택한 칸에 올렸어요!`);
    return;
  }
  const free = findFirstFreeSlot(size);
  if (free) {
    placeWidgetAt(widget, free.row, free.col, size);
    showToast(`'${widget.name}' 위젯을 내 폰 화면에 올렸어요!`);
  } else {
    // Place at top-left, relocating existing
    placeWidgetAt(widget, 0, 0, size);
    showToast(`'${widget.name}' 위젯을 화면 상단에 교체 배치했어요!`);
  }
}

// ---------- MAKER RENDERING & SYNC ----------

function syncMakerFormVisibility() {
  const t = makerDraft.type;
  document.querySelectorAll("#makerTypeTabs .type-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.type === t);
  });
  document.querySelectorAll("#makerSizePills .size-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.size === makerDraft.size);
  });
  document.querySelectorAll("#makerFrameChips .chip-sm").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.frame === makerDraft.frame);
  });

  const showPhoto = t === "photo" || t === "dday";
  document.getElementById("groupPhoto").classList.toggle("hidden", !showPhoto);
  document.getElementById("makerDragHint").classList.toggle("hidden", !showPhoto);
  document.getElementById("groupFrame").classList.toggle("hidden", t !== "photo");
  document.getElementById("polaroidCaptionWrap").classList.toggle("hidden", !(t === "photo" && makerDraft.frame === "polaroid"));
  document.getElementById("groupDday").classList.toggle("hidden", t !== "dday");
  document.getElementById("groupCalendar").classList.toggle("hidden", t !== "calendar");
  document.getElementById("groupMemo").classList.toggle("hidden", t !== "memo");
  document.getElementById("groupTransparent").classList.toggle("hidden", t !== "transparent");
  document.getElementById("groupColors").classList.toggle("hidden", t === "transparent");
  document.getElementById("makerAccentWrap").classList.toggle("hidden", !(t === "calendar" || t === "memo"));

  document.getElementById("makerName").value = makerDraft.name || "";
  document.getElementById("makerZoom").value = Math.round((makerDraft.zoom || 1) * 100);
  document.getElementById("makerZoomVal").textContent = `${Math.round((makerDraft.zoom || 1) * 100)}%`;
  document.getElementById("makerPanX").value = makerDraft.panX || 0;
  document.getElementById("makerPanY").value = makerDraft.panY || 0;
  document.getElementById("makerCaption").value = makerDraft.caption || "";
  document.getElementById("makerDdayTitle").value = makerDraft.title || "";
  document.getElementById("makerDdayDate").value = makerDraft.targetDate || "2027-01-15";
  document.getElementById("makerCalTitle").value = makerDraft.title || "DECEMBER";
  document.getElementById("makerCalDay").value = makerDraft.highlightDay || 25;
  document.getElementById("makerMemoText").value = makerDraft.memoText || "";
  document.getElementById("makerBgColor").value = makerDraft.bgColor || "#ffe6ef";
  document.getElementById("makerTextColor").value = makerDraft.textColor || "#4a3540";
  document.getElementById("makerAccentColor").value = makerDraft.accentColor || "#ff5d9e";

  document.querySelectorAll("#samplePhotoGrid .sample-thumb").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.url === makerDraft.photoUrl);
  });
}

async function renderMakerPreview() {
  const targetCanvas = document.getElementById("makerPreviewCanvas");
  const rendered = await renderWidgetToCanvas(makerDraft, { scale: 0.75 });
  targetCanvas.width = rendered.width;
  targetCanvas.height = rendered.height;
  const ctx = targetCanvas.getContext("2d");
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(rendered, 0, 0);

  // If currently live-editing a placed widget on the phone screen, sync immediately!
  if (editingInstanceId) {
    const inst = state.placed.find((p) => p.instanceId === editingInstanceId);
    if (inst) {
      inst.widget = structuredClone(makerDraft);
      persistState();
      renderPhoneScreen();
    }
  }
}

function buildWidgetFromDraft() {
  const defaultNames = {
    photo: "나만의 사진 위젯",
    dday: makerDraft.title || "기념일 디데이",
    calendar: "미니 캘린더",
    memo: "한줄 메모장",
    transparent: "투명 빈칸 위젯",
  };
  return structuredClone({
    ...makerDraft,
    id: uid("w"),
    name: (makerDraft.name || "").trim() || defaultNames[makerDraft.type],
  });
}

// ---------- PHONE SIMULATOR RENDERING ----------

async function updateContrastDiagnostics() {
  const analysis = await analyzeWallpaper(state.wallpaperUrl, state.topDim);
  state.autoIconTint = analysis.suggestedTint;

  // Warn when white status bar text is active against a bright top background without topDim
  const alertEl = document.getElementById("contrastAlert");
  const needsWarning = analysis.isBrightTop && state.clockTone === "light" && !state.topDim;
  alertEl.classList.toggle("hidden", !needsWarning);
  return analysis;
}

async function renderPhoneScreen() {
  // Mode & Device tabs
  document.querySelectorAll("#screenModeTabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === state.screenMode);
  });
  document.querySelectorAll("#deviceTabs .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.device === state.device);
  });

  const frame = document.getElementById("phoneFrame");
  frame.className = `phone-frame device-${state.device}`;

  const wpEl = document.getElementById("phoneWallpaper");
  wpEl.style.backgroundImage = `url("${state.wallpaperUrl}")`;

  document.getElementById("phoneTopScrim").classList.toggle("hidden", !state.topDim);

  const effectiveLight = state.clockTone === "light" || state.topDim;
  const statusBar = document.getElementById("phoneStatusBar");
  statusBar.className = `phone-status-bar ${effectiveLight ? "tone-light" : "tone-dark"}`;
  document.getElementById("chkTopDim").checked = Boolean(state.topDim);
  document.getElementById("chkLightClock").checked = state.clockTone === "light";

  const analysis = await updateContrastDiagnostics();
  const bodyIconsLight = analysis.isBodyDark;

  const homeLayer = document.getElementById("homeScreenLayer");
  const lockLayer = document.getElementById("lockScreenLayer");
  homeLayer.classList.toggle("hidden", state.screenMode !== "home");
  lockLayer.classList.toggle("hidden", state.screenMode !== "lock");

  if (state.screenMode === "lock") {
    await renderLockScreen(effectiveLight);
    renderSelectedWidgetInspector();
    return;
  }

  // Build occupancy map of 6 rows x 4 cols
  const occupied = Array.from({ length: 6 }, () => Array(4).fill(false));
  for (const item of state.placed) {
    const { rows, cols } = getSizeSpan(item.size);
    for (let r = item.slotRow; r < Math.min(6, item.slotRow + rows); r++) {
      for (let c = item.slotCol; c < Math.min(4, item.slotCol + cols); c++) {
        occupied[r][c] = true;
      }
    }
  }

  const gridEl = document.getElementById("phoneGrid");
  gridEl.innerHTML = "";

  // Render placed widgets
  for (const item of state.placed) {
    const { rows, cols } = getSizeSpan(item.size);
    const wrap = document.createElement("div");
    wrap.className = "placed-widget";
    if (item.widget.type === "transparent") wrap.classList.add("is-transparent");
    if (item.instanceId === selectedInstanceId) wrap.classList.add("selected");
    wrap.style.gridRow = `${item.slotRow + 1} / span ${rows}`;
    wrap.style.gridColumn = `${item.slotCol + 1} / span ${cols}`;
    wrap.draggable = true;
    wrap.dataset.instanceId = item.instanceId;

    const wCanvas = await renderWidgetToCanvas(item.widget, {
      sizeOverride: item.size,
      scale: 0.75,
      placementContext: {
        wallpaperUrl: state.wallpaperUrl,
        topDim: state.topDim,
        slotRow: item.slotRow,
        slotCol: item.slotCol,
        device: state.device,
      },
    });
    wrap.appendChild(wCanvas);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "placed-quick-remove";
    removeBtn.title = "화면에서 빼기 (보관함에는 남아요)";
    removeBtn.textContent = "✕";
    removeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.placed = state.placed.filter((p) => p.instanceId !== item.instanceId);
      if (selectedInstanceId === item.instanceId) selectedInstanceId = null;
      if (editingInstanceId === item.instanceId) editingInstanceId = null;
      persistState();
      renderAll();
      showToast("화면에서 위젯을 뺐어요. (내 보관함에는 그대로 남아 있어요)");
    });
    wrap.appendChild(removeBtn);

    wrap.addEventListener("click", (e) => {
      e.stopPropagation();
      selectedInstanceId = item.instanceId;
      targetCell = null;
      renderPhoneScreen();
    });

    wrap.addEventListener("dragstart", (e) => {
      dragPayload = {
        source: "placed",
        instanceId: item.instanceId,
        size: item.size,
        widget: item.widget,
      };
      e.dataTransfer.effectAllowed = "move";
    });

    // Also allow dropping onto an already placed widget to swap/replace!
    wrap.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    });
    wrap.addEventListener("drop", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!dragPayload) return;
      if (dragPayload.source === "placed" && dragPayload.instanceId === item.instanceId) return;
      placeWidgetAt(
        dragPayload.widget,
        item.slotRow,
        item.slotCol,
        dragPayload.size,
        dragPayload.source === "placed" ? dragPayload.instanceId : null
      );
      dragPayload = null;
    });

    gridEl.appendChild(wrap);
  }

  // Render remaining unoccupied 1x1 cells as App Icons (or empty drop slots)
  let appIdx = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) {
      if (occupied[r][c]) continue;
      const cell = document.createElement("div");
      cell.className = "grid-cell";
      if (targetCell && targetCell.row === r && targetCell.col === c) {
        cell.classList.add("target-cell");
      }
      cell.style.gridRow = `${r + 1} / span 1`;
      cell.style.gridColumn = `${c + 1} / span 1`;
      cell.dataset.row = String(r);
      cell.dataset.col = String(c);

      if (state.iconStyle !== "none") {
        const app = DEFAULT_APPS[appIdx % DEFAULT_APPS.length];
        appIdx++;
        const iconBox = document.createElement("div");
        iconBox.className = "app-icon-box";
        iconBox.textContent = app.emoji;
        applyIconStyleToElement(iconBox, app.color);

        const label = document.createElement("span");
        label.className = `app-icon-label ${bodyIconsLight ? "tone-light" : "tone-dark"}`;
        label.textContent = app.name;

        cell.appendChild(iconBox);
        cell.appendChild(label);
      }

      cell.addEventListener("click", () => {
        selectedInstanceId = null;
        editingInstanceId = null;
        if (targetCell && targetCell.row === r && targetCell.col === c) {
          targetCell = null;
        } else {
          targetCell = { row: r, col: c };
          showToast(`${r + 1}행 ${c + 1}열 선택됨 — 보관함에서 '+ 폰에 올리기'를 누르면 여기에 놓여요!`);
        }
        renderPhoneScreen();
      });

      cell.addEventListener("dragover", (e) => {
        e.preventDefault();
        cell.classList.add("drop-highlight");
      });
      cell.addEventListener("dragleave", () => {
        cell.classList.remove("drop-highlight");
      });
      cell.addEventListener("drop", (e) => {
        e.preventDefault();
        cell.classList.remove("drop-highlight");
        if (!dragPayload) return;
        placeWidgetAt(
          dragPayload.widget,
          r,
          c,
          dragPayload.size,
          dragPayload.source === "placed" ? dragPayload.instanceId : null
        );
        dragPayload = null;
      });

      gridEl.appendChild(cell);
    }
  }

  // Render Dock
  const dockEl = document.getElementById("phoneDock");
  dockEl.innerHTML = "";
  for (const app of DOCK_APPS) {
    const box = document.createElement("div");
    box.className = "app-icon-box";
    box.textContent = app.emoji;
    applyIconStyleToElement(box, app.color);
    dockEl.appendChild(box);
  }

  renderSelectedWidgetInspector();
}

function applyIconStyleToElement(el, defaultColor) {
  if (state.iconStyle === "tinted") {
    el.style.background = `linear-gradient(145deg, #ffffff 0%, ${state.autoIconTint}38 100%)`;
    el.style.border = `1.5px solid ${state.autoIconTint}66`;
  } else if (state.iconStyle === "minimal") {
    el.style.background = "rgba(255, 255, 255, 0.26)";
    el.style.backdropFilter = "blur(12px)";
    el.style.border = "1px solid rgba(255, 255, 255, 0.48)";
  } else {
    el.style.background = `${defaultColor}26`;
    el.style.border = `1.5px solid ${defaultColor}55`;
  }
}

async function renderLockScreen(effectiveLight) {
  const header = document.getElementById("lockHeader");
  header.className = `lock-header ${effectiveLight ? "tone-light" : "tone-dark"}`;

  // Pick a D-Day widget if available for the inline top text
  const ddayWidget =
    state.placed.find((p) => p.widget.type === "dday")?.widget ||
    state.locker.find((w) => w.type === "dday");
  const inlineEl = document.getElementById("lockInlineWidget");
  if (ddayWidget) {
    inlineEl.textContent = `📅 12월 11일 금요일  ·  ${ddayWidget.title || "디데이"} ${computeDdayLabel(ddayWidget.targetDate)}`;
  } else {
    inlineEl.textContent = "📅 12월 11일 금요일  ·  ✨ 오늘도 행복한 하루";
  }

  const rowEl = document.getElementById("lockWidgetRow");
  rowEl.innerHTML = "";
  const candidates = [
    ...state.placed.map((p) => p.widget).filter((w) => w.type !== "transparent"),
    ...state.locker.filter((w) => w.type !== "transparent"),
  ].slice(0, 2);

  for (const w of candidates) {
    const card = document.createElement("div");
    card.className = "lock-widget-card";
    const c = await renderWidgetToCanvas(w, { sizeOverride: "4x2", scale: 0.42 });
    card.appendChild(c);
    rowEl.appendChild(card);
  }
}

function renderSelectedWidgetInspector() {
  const emptyEl = document.getElementById("selectedBarEmpty");
  const ctrlEl = document.getElementById("selectedBarControls");
  const inst = state.placed.find((p) => p.instanceId === selectedInstanceId);

  if (!inst || state.screenMode !== "home") {
    emptyEl.classList.remove("hidden");
    ctrlEl.classList.add("hidden");
    return;
  }

  emptyEl.classList.add("hidden");
  ctrlEl.classList.remove("hidden");
  document.getElementById("selWidgetName").textContent = inst.widget.name || "내 위젯";

  document.querySelectorAll("#selSizePills .size-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.size === inst.size);
  });
}

// ---------- MY LOCKER & RIGHT PANEL RENDERING ----------

async function renderLocker() {
  const grid = document.getElementById("lockerGrid");
  document.getElementById("lockerCountBadge").textContent = String(state.locker.length);
  grid.innerHTML = "";

  if (state.locker.length === 0) {
    const empty = document.createElement("div");
    empty.className = "selected-bar-empty";
    empty.style.gridColumn = "1 / -1";
    empty.textContent = "보관함이 비어 있어요. 왼쪽 STEP 1에서 위젯을 만들어 저장해 보세요!";
    grid.appendChild(empty);
    return;
  }

  for (const widget of state.locker) {
    const card = document.createElement("div");
    card.className = "locker-card";
    if (widget.id === justAddedWidgetId) card.classList.add("just-added");
    card.draggable = true;

    card.addEventListener("dragstart", (e) => {
      dragPayload = {
        source: "locker",
        widget: structuredClone(widget),
        size: widget.size || "2x2",
      };
      e.dataTransfer.effectAllowed = "copyMove";
    });

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "locker-thumb-wrap";
    const c = await renderWidgetToCanvas(widget, { scale: 0.45 });
    thumbWrap.appendChild(c);

    const tag = document.createElement("span");
    tag.className = "locker-size-tag";
    tag.textContent = widget.size || "2x2";
    thumbWrap.appendChild(tag);

    thumbWrap.addEventListener("click", () => {
      editingInstanceId = null;
      makerDraft = structuredClone(widget);
      syncMakerFormVisibility();
      renderMakerPreview();
      showToast(`'${widget.name}' 내용을 왼쪽 위젯 메이커로 불러왔어요.`);
    });

    const meta = document.createElement("div");
    meta.className = "locker-meta";

    const nameEl = document.createElement("span");
    nameEl.className = "locker-name";
    nameEl.textContent = widget.name || "내 위젯";

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "locker-del-btn";
    delBtn.title = "보관함에서 삭제";
    delBtn.textContent = "🗑";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.locker = state.locker.filter((w) => w.id !== widget.id);
      persistState();
      renderLocker();
    });

    meta.appendChild(nameEl);
    meta.appendChild(delBtn);

    const placeBtn = document.createElement("button");
    placeBtn.type = "button";
    placeBtn.className = "locker-place-btn";
    placeBtn.textContent = "+ 내 폰에 올리기";
    placeBtn.addEventListener("click", () => {
      autoPlaceWidgetFromLocker(widget);
    });

    card.appendChild(thumbWrap);
    card.appendChild(meta);
    card.appendChild(placeBtn);
    grid.appendChild(card);
  }
  justAddedWidgetId = null;
}

function renderWallpaperAndThemes() {
  const themeBar = document.getElementById("themePresetList");
  themeBar.innerHTML = "";
  for (const tpl of THEME_TEMPLATES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip ${state.activeThemeId === tpl.id ? "active" : ""}`;
    btn.textContent = tpl.name;
    btn.addEventListener("click", () => {
      const wp = WALLPAPER_PRESETS.find((w) => w.id === tpl.wallpaperId) || WALLPAPER_PRESETS[0];
      state.activeThemeId = tpl.id;
      state.wallpaperId = wp.id;
      state.wallpaperUrl = wp.url;
      state.iconStyle = tpl.iconStyle;
      state.topDim = Boolean(tpl.topDim);
      state.clockTone = tpl.clockTone || "dark";
      state.placed = tpl.placed.map((p) => ({
        instanceId: uid("inst"),
        slotRow: p.slotRow,
        slotCol: p.slotCol,
        size: p.size,
        widget: structuredClone(p.widget),
      }));
      // Ensure preset widgets also exist in locker so user can re-use them
      for (const p of tpl.placed) {
        if (!state.locker.some((w) => w.name === p.widget.name && w.type === p.widget.type)) {
          state.locker.unshift(structuredClone(p.widget));
        }
      }
      selectedInstanceId = state.placed[0]?.instanceId || null;
      editingInstanceId = null;
      persistState();
      renderAll();
      showToast(`'${tpl.name}' 테마를 내 폰 화면에 적용했어요!`);
    });
    themeBar.appendChild(btn);
  }

  const wpGrid = document.getElementById("wallpaperGrid");
  wpGrid.innerHTML = "";
  for (const wp of WALLPAPER_PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `wp-thumb ${state.wallpaperId === wp.id ? "active" : ""}`;
    btn.title = wp.label;
    btn.style.backgroundImage = `url("${wp.url}")`;
    btn.addEventListener("click", () => {
      state.activeThemeId = "";
      state.wallpaperId = wp.id;
      state.wallpaperUrl = wp.url;
      if (wp.id === "wp-pure-white-grid") {
        // Simulate default iOS white clock on bright wallpaper so user sees the readability check
        state.clockTone = "light";
        state.topDim = false;
      } else if (wp.id === "wp-midnight-star") {
        state.clockTone = "light";
        state.topDim = false;
      }
      persistState();
      renderAll();
    });
    wpGrid.appendChild(btn);
  }

  document.querySelectorAll("#iconStyleChips .chip-sm").forEach((b) => {
    b.classList.toggle("active", b.dataset.iconStyle === state.iconStyle);
  });
}

function renderSamplePhotos() {
  const grid = document.getElementById("samplePhotoGrid");
  grid.innerHTML = "";
  for (const sp of SAMPLE_PHOTOS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `sample-thumb ${makerDraft.photoUrl === sp.url ? "active" : ""}`;
    btn.dataset.url = sp.url;
    btn.title = sp.label;
    const img = document.createElement("img");
    img.src = sp.url;
    img.alt = sp.label;
    btn.appendChild(img);
    btn.addEventListener("click", () => {
      makerDraft.photoUrl = sp.url;
      if (!editingInstanceId && (!makerDraft.name || SAMPLE_PHOTOS.some((p) => `${p.label} 액자` === makerDraft.name))) {
        makerDraft.name = `${sp.label} 액자`;
      }
      syncMakerFormVisibility();
      renderMakerPreview();
    });
    grid.appendChild(btn);
  }
}

async function renderAll() {
  renderWallpaperAndThemes();
  await renderPhoneScreen();
  await renderLocker();
}

// ---------- EXPORT & BEGINNER GUIDE MODAL ----------

async function buildExportArtifacts() {
  const deviceRes = state.device === "ipad" ? { w: 1600, h: 1200 } : { w: 1170, h: 2535 };
  const wpCanvas = await renderWallpaperCanvas(state.wallpaperUrl, state.topDim, deviceRes.w, deviceRes.h);
  const blueprintCanvas = await renderBlueprintCard(state);

  const widgetItems = [];
  for (let i = 0; i < state.placed.length; i++) {
    const item = state.placed[i];
    const safeName = (item.widget.name || `위젯${i + 1}`).replace(/[^가-힣a-zA-Z0-9_-]/g, "_");
    const c = await renderWidgetToCanvas(item.widget, {
      sizeOverride: item.size,
      scale: 2, // High-DPI export (640x640 / 1360x640 / 1360x1400)
      placementContext: {
        wallpaperUrl: state.wallpaperUrl,
        topDim: state.topDim,
        slotRow: item.slotRow,
        slotCol: item.slotCol,
        device: state.device === "ipad" ? "ipad" : "iphone",
      },
    });
    widgetItems.push({
      index: i + 1,
      filename: `0${i + 2}_위젯${i + 1}_${safeName}_${item.size}.png`,
      label: `위젯 ${i + 1}: ${item.widget.name} (${item.size})`,
      size: item.size,
      slotRow: item.slotRow,
      slotCol: item.slotCol,
      canvas: c,
    });
  }

  return { wpCanvas, blueprintCanvas, widgetItems };
}

function renderDynamicGuide() {
  const wrap = document.getElementById("dynamicGuideSteps");
  document.querySelectorAll("#guideOsSwitch .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.os === guideOs);
  });

  const count = state.placed.length;
  const sizeSummary = state.placed
    .map((p, idx) => `${idx + 1}번(${p.size})`)
    .join(", ");

  const steps = guideOs === "ios"
    ? [
        {
          title: "1단계 · 배경화면 먼저 적용하기",
          desc: "다운로드한 [01_배경화면.png]를 사진첩에 저장한 뒤, iOS [설정 → 배경화면 → 새 배경화면 추가]에서 홈 화면 배경으로 지정하세요. (흐리게 효과를 끄면 투명 위젯이 더 감쪽같이 맞아요!)",
        },
        {
          title: `2단계 · 포토위젯 앱에 크롭된 위젯 사진 ${count}장 등록하기`,
          desc: count > 0
            ? `포토위젯 앱 하단 [위젯 → Photo]에 들어가 앨범을 만들고 방금 받은 위젯 이미지(${sizeSummary})를 각각 추가하세요. 이미 기기 비율대로 잘려 있어 앱 안에서 다시 자를 필요가 없습니다!`
            : "현재 배치된 위젯이 없습니다. 시뮬레이터에 위젯을 올리면 위젯별 맞춤 안내가 표시됩니다.",
        },
        {
          title: "3단계 · 홈 화면 꾹 누르고 [+] 버튼으로 올리기",
          desc: "홈 화면 빈 곳을 2초간 꾹 누른 뒤 왼쪽 위 [+] → [포토위젯] 검색 → 배치도에 적힌 크기(Small 2×2 / Medium 4×2 / Large 4×4)를 추가하고, 추가된 위젯을 꾹 눌러 [위젯 편집]에서 방금 만든 앨범을 선택하면 끝!",
        },
      ]
    : [
        {
          title: "1단계 · 갤럭시 홈 배경화면 적용하기",
          desc: "다운로드한 [01_배경화면.png]를 갤러리에서 열고 [더보기(⋮) → 배경화면으로 설정 → 홈 화면]을 선택하세요.",
        },
        {
          title: `2단계 · 포토위젯 앱에 위젯 이미지 ${count}장 저장하기`,
          desc: count > 0
            ? `포토위젯 앱에서 사진 위젯 앨범을 만들고 내려받은 이미지(${sizeSummary})를 등록하세요. 비율이 이미 맞춰져 있어 둥근 테두리에서도 얼굴이 잘리지 않아요.`
            : "현재 배치된 위젯이 없습니다. 시뮬레이터에 위젯을 올리면 위젯별 맞춤 안내가 표시됩니다.",
        },
        {
          title: "3단계 · 홈 화면 꼬집기(또는 꾹 누르기) → [위젯] 추가",
          desc: "갤럭시 홈 화면 빈 곳을 꾹 눌러 하단 [위젯 → 포토위젯]을 선택한 뒤 배치도와 같은 크기로 끌어다 놓고 앨범을 연결하면 완성입니다!",
        },
      ];

  wrap.innerHTML = steps
    .map(
      (s) => `
      <div class="guide-step-card">
        <strong>${s.title}</strong>
        <p>${s.desc}</p>
      </div>`
    )
    .join("");
}

async function openExportModal() {
  const modal = document.getElementById("exportModal");
  modal.classList.remove("hidden");
  guideOs = state.device === "galaxy" ? "android" : "ios";
  renderDynamicGuide();

  const { wpCanvas, blueprintCanvas, widgetItems } = await buildExportArtifacts();

  // Draw preview onto modal canvas
  const modalCanvas = document.getElementById("blueprintCanvas");
  modalCanvas.width = blueprintCanvas.width;
  modalCanvas.height = blueprintCanvas.height;
  modalCanvas.getContext("2d").drawImage(blueprintCanvas, 0, 0);

  // Populate individual file download buttons
  const listEl = document.getElementById("individualFileList");
  listEl.innerHTML = "";

  const wpBtn = document.createElement("button");
  wpBtn.type = "button";
  wpBtn.className = "btn-xs";
  wpBtn.textContent = "🖼️ 01_배경화면.png";
  wpBtn.addEventListener("click", () => {
    wpCanvas.toBlob((blob) => triggerDownload(blob, "01_배경화면_Wallpaper.png"), "image/png");
  });
  listEl.appendChild(wpBtn);

  for (const item of widgetItems) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-xs";
    b.textContent = `🧩 ${item.label}`;
    b.addEventListener("click", () => {
      item.canvas.toBlob((blob) => triggerDownload(blob, item.filename), "image/png");
    });
    listEl.appendChild(b);
  }
}

function renderReviewEvidenceModal() {
  const barsEl = document.getElementById("reviewChartBars");
  const maxCount = Math.max(...REVIEW_EVIDENCE.painClusters.map((c) => c.count));
  barsEl.innerHTML = REVIEW_EVIDENCE.painClusters
    .map(
      (c) => `
      <div class="review-bar-row">
        <span>${c.label}</span>
        <div class="review-bar-track">
          <div class="review-bar-fill" style="width:${Math.round((c.count / maxCount) * 100)}%"></div>
        </div>
        <span>${c.count}건</span>
      </div>`
    )
    .join("");

  const quotesEl = document.getElementById("reviewQuoteList");
  quotesEl.innerHTML = REVIEW_EVIDENCE.quotes
    .map(
      (q) => `
      <div class="quote-card">
        <div class="quote-meta">${q.meta}</div>
        <div class="quote-text">“${q.text}”</div>
      </div>`
    )
    .join("");
}

// ---------- EVENT LISTENERS ----------

function bindEvents() {
  // Maker type tabs
  document.querySelectorAll("#makerTypeTabs .type-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      makerDraft.type = btn.dataset.type;
      const defaultNames = {
        photo: "나만의 사진 위젯",
        dday: "여름방학 디데이",
        calendar: "12월 달력 위젯",
        memo: "오늘의 다짐 메모",
        transparent: "투명 빈칸 위젯",
      };
      if (!editingInstanceId) {
        makerDraft.name = defaultNames[makerDraft.type];
        if (makerDraft.type === "calendar") makerDraft.size = "4x2";
      }
      syncMakerFormVisibility();
      renderMakerPreview();
    });
  });

  // Maker size pills
  document.querySelectorAll("#makerSizePills .size-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      makerDraft.size = btn.dataset.size;
      syncMakerFormVisibility();
      renderMakerPreview();
    });
  });

  // Maker frame chips
  document.querySelectorAll("#makerFrameChips .chip-sm").forEach((btn) => {
    btn.addEventListener("click", () => {
      makerDraft.frame = btn.dataset.frame;
      syncMakerFormVisibility();
      renderMakerPreview();
    });
  });

  // Maker form inputs
  const bindInput = (id, fn) => {
    document.getElementById(id).addEventListener("input", (e) => {
      fn(e.target.value);
      renderMakerPreview();
    });
  };
  bindInput("makerName", (v) => (makerDraft.name = v));
  bindInput("makerZoom", (v) => {
    makerDraft.zoom = Number(v) / 100;
    document.getElementById("makerZoomVal").textContent = `${v}%`;
  });
  bindInput("makerPanX", (v) => (makerDraft.panX = Number(v)));
  bindInput("makerPanY", (v) => (makerDraft.panY = Number(v)));
  bindInput("makerCaption", (v) => (makerDraft.caption = v));
  bindInput("makerDdayTitle", (v) => (makerDraft.title = v));
  bindInput("makerDdayDate", (v) => (makerDraft.targetDate = v));
  bindInput("makerCalTitle", (v) => (makerDraft.title = v));
  bindInput("makerCalDay", (v) => (makerDraft.highlightDay = Number(v)));
  bindInput("makerMemoText", (v) => (makerDraft.memoText = v));
  bindInput("makerBgColor", (v) => (makerDraft.bgColor = v));
  bindInput("makerTextColor", (v) => (makerDraft.textColor = v));
  bindInput("makerAccentColor", (v) => (makerDraft.accentColor = v));

  document.getElementById("btnResetCrop").addEventListener("click", () => {
    makerDraft.zoom = 1;
    makerDraft.panX = 0;
    makerDraft.panY = 0;
    syncMakerFormVisibility();
    renderMakerPreview();
  });

  document.getElementById("btnClearDdayPhoto").addEventListener("click", () => {
    makerDraft.photoUrl = "";
    syncMakerFormVisibility();
    renderMakerPreview();
  });

  document.getElementById("btnResetMaker").addEventListener("click", () => {
    editingInstanceId = null;
    makerDraft = {
      id: uid("w"),
      name: "리본 토끼 액자",
      type: "photo",
      size: "2x2",
      photoUrl: SAMPLE_PHOTOS[0].url,
      frame: "clean",
      caption: "my moment ♥",
      zoom: 1,
      panX: 0,
      panY: 0,
      title: "여름방학 ♥",
      targetDate: "2027-01-15",
      highlightDay: 25,
      memoText: "천천히 해도 괜찮아,\n오늘 할 일 하나씩! ✨",
      bgColor: "#ffe6ef",
      textColor: "#4a3540",
      accentColor: "#ff5d9e",
    };
    syncMakerFormVisibility();
    renderMakerPreview();
    showToast("새 위젯 입력 상태로 초기화했어요.");
  });

  // Direct drag-to-pan on Maker Preview Canvas
  const previewCanvas = document.getElementById("makerPreviewCanvas");
  let isPanning = false;
  let panStart = { x: 0, y: 0, origX: 0, origY: 0 };
  previewCanvas.addEventListener("pointerdown", (e) => {
    if (!(makerDraft.type === "photo" || makerDraft.type === "dday")) return;
    isPanning = true;
    previewCanvas.setPointerCapture(e.pointerId);
    panStart = { x: e.clientX, y: e.clientY, origX: makerDraft.panX || 0, origY: makerDraft.panY || 0 };
  });
  previewCanvas.addEventListener("pointermove", (e) => {
    if (!isPanning) return;
    const dx = e.clientX - panStart.x;
    const dy = e.clientY - panStart.y;
    makerDraft.panX = Math.max(-100, Math.min(100, Math.round(panStart.origX + dx * 0.9)));
    makerDraft.panY = Math.max(-100, Math.min(100, Math.round(panStart.origY + dy * 0.9)));
    document.getElementById("makerPanX").value = makerDraft.panX;
    document.getElementById("makerPanY").value = makerDraft.panY;
    renderMakerPreview();
  });
  previewCanvas.addEventListener("pointerup", () => {
    isPanning = false;
  });

  // Upload user photo into Maker
  document.getElementById("makerPhotoUpload").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readImageFileResized(file, 1100);
    makerDraft.photoUrl = dataUrl;
    makerDraft.zoom = 1;
    makerDraft.panX = 0;
    makerDraft.panY = 0;
    if (!editingInstanceId) {
      makerDraft.name = file.name.replace(/\.[^.]+$/, "").slice(0, 18) || "내 사진 위젯";
    }
    syncMakerFormVisibility();
    renderMakerPreview();
    showToast("내 사진을 불러왔어요! 드래그해서 안 잘리게 위치를 맞춰보세요.");
    e.target.value = "";
  });

  // Save to Locker & Save + Place
  document.getElementById("btnSaveToLocker").addEventListener("click", () => {
    const w = buildWidgetFromDraft();
    state.locker.unshift(w);
    justAddedWidgetId = w.id;
    editingInstanceId = null;
    persistState();
    renderLocker();
    showToast(`📦 '${w.name}' 위젯을 내 보관함에 저장했어요!`);
  });

  document.getElementById("btnSaveAndPlace").addEventListener("click", () => {
    const w = buildWidgetFromDraft();
    state.locker.unshift(w);
    justAddedWidgetId = w.id;
    editingInstanceId = null;
    autoPlaceWidgetFromLocker(w);
  });

  // Screen mode & Device switches
  document.querySelectorAll("#screenModeTabs .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.screenMode = btn.dataset.mode;
      persistState();
      renderPhoneScreen();
    });
  });

  document.querySelectorAll("#deviceTabs .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.device = btn.dataset.device;
      persistState();
      renderPhoneScreen();
    });
  });

  // Contrast alert quick fixes
  document.getElementById("btnEnableTopDim").addEventListener("click", () => {
    state.topDim = true;
    state.clockTone = "light";
    persistState();
    renderPhoneScreen();
    showToast("배경 상단에 은은한 가독성 보정을 켰어요! (저장할 배경 파일에도 자동 반영됩니다)");
  });

  document.getElementById("btnToggleClockTone").addEventListener("click", () => {
    state.clockTone = "dark";
    state.topDim = false;
    persistState();
    renderPhoneScreen();
  });

  // Clear phone screen widgets (keep locker intact)
  document.getElementById("btnClearScreen").addEventListener("click", () => {
    state.placed = [];
    state.activeThemeId = "";
    selectedInstanceId = null;
    editingInstanceId = null;
    persistState();
    renderAll();
    showToast("폰 화면을 깔끔하게 비웠어요. 보관함에서 원하는 위젯만 골라 올려보세요!");
  });

  // Selected placed widget inspector actions
  document.querySelectorAll("#selSizePills .size-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inst = state.placed.find((p) => p.instanceId === selectedInstanceId);
      if (!inst) return;
      const newSize = btn.dataset.size;
      placeWidgetAt(inst.widget, inst.slotRow, inst.slotCol, newSize, inst.instanceId);
      showToast(`위젯 크기를 ${newSize}로 변경했어요!`);
    });
  });

  document.getElementById("btnEditPlacedInMaker").addEventListener("click", () => {
    const inst = state.placed.find((p) => p.instanceId === selectedInstanceId);
    if (!inst) return;
    editingInstanceId = inst.instanceId;
    makerDraft = structuredClone({ ...inst.widget, size: inst.size });
    syncMakerFormVisibility();
    renderMakerPreview();
    showToast("왼쪽 위젯 메이커에서 사진 위치나 문구를 바꾸면 폰 화면에도 실시간 반영돼요!");
  });

  document.getElementById("btnRemovePlaced").addEventListener("click", () => {
    if (!selectedInstanceId) return;
    state.placed = state.placed.filter((p) => p.instanceId !== selectedInstanceId);
    if (editingInstanceId === selectedInstanceId) editingInstanceId = null;
    selectedInstanceId = null;
    persistState();
    renderPhoneScreen();
    showToast("화면에서 위젯을 뺐어요. (보관함에는 그대로 있어요!)");
  });

  // Wallpaper upload & harmony toggles
  document.getElementById("wallpaperUpload").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readImageFileResized(file, 1400);
    state.activeThemeId = "";
    state.wallpaperId = "custom";
    state.wallpaperUrl = dataUrl;
    persistState();
    await renderAll();
    showToast("내 배경화면을 적용했어요! 시계 가독성과 아이콘 깔맞춤 색상을 자동 분석했습니다.");
    e.target.value = "";
  });

  document.querySelectorAll("#iconStyleChips .chip-sm").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.iconStyle = btn.dataset.iconStyle;
      persistState();
      renderAll();
    });
  });

  document.getElementById("chkTopDim").addEventListener("change", (e) => {
    state.topDim = e.target.checked;
    if (state.topDim) state.clockTone = "light";
    persistState();
    renderPhoneScreen();
  });

  document.getElementById("chkLightClock").addEventListener("change", (e) => {
    state.clockTone = e.target.checked ? "light" : "dark";
    persistState();
    renderPhoneScreen();
  });

  // Modals open/close
  document.getElementById("btnOpenExport").addEventListener("click", openExportModal);
  document.getElementById("btnBottomExport").addEventListener("click", openExportModal);
  document.getElementById("btnOpenReviews").addEventListener("click", () => {
    renderReviewEvidenceModal();
    document.getElementById("reviewModal").classList.remove("hidden");
  });

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.add("hidden");
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.classList.add("hidden");
    });
  });

  document.querySelectorAll("#guideOsSwitch .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      guideOs = btn.dataset.os;
      renderDynamicGuide();
    });
  });

  // Export Downloads (.ZIP and Blueprint .PNG)
  document.getElementById("btnDownloadBlueprint").addEventListener("click", async () => {
    const { blueprintCanvas } = await buildExportArtifacts();
    blueprintCanvas.toBlob((blob) => {
      triggerDownload(blob, "00_포토위젯_내폰꾸_완성배치도.png");
      showToast("📸 완성 배치도 카드를 이미지로 저장했어요!");
    }, "image/png");
  });

  document.getElementById("btnDownloadZip").addEventListener("click", async () => {
    const btn = document.getElementById("btnDownloadZip");
    const origText = btn.textContent;
    btn.textContent = "⏳ 고화질 이미지 생성 중...";
    btn.disabled = true;
    try {
      const { wpCanvas, blueprintCanvas, widgetItems } = await buildExportArtifacts();
      const files = [];

      files.push({
        name: "00_내_폰꾸_완성_배치도.png",
        data: await canvasToUint8Array(blueprintCanvas),
      });
      files.push({
        name: "01_배경화면_Wallpaper.png",
        data: await canvasToUint8Array(wpCanvas),
      });
      for (const item of widgetItems) {
        files.push({
          name: item.filename,
          data: await canvasToUint8Array(item.canvas),
        });
      }

      const guideText = [
        "=== 포토위젯 미리꾸미기 스튜디오 : 내 폰 적용 가이드 ===",
        "",
        "1. [01_배경화면_Wallpaper.png]를 먼저 휴대폰 홈/잠금 배경화면으로 설정해 주세요.",
        "2. 포토위젯(Photo Widget) 앱을 열고 [위젯 -> Photo]에서 앨범을 만들어 함께 들어있는 위젯 이미지들을 넣어주세요.",
        "   (모든 위젯 이미지는 선택하신 슬롯 크기 비율과 구도대로 정밀 크롭되어 있어 사진이 잘리지 않습니다!)",
        "3. 홈 화면 빈 곳을 2초간 꾹 누르고 [+] 버튼 -> [포토위젯]을 추가한 뒤, [00_내_폰꾸_완성_배치도.png]의 번호 위치대로 배치하면 1분 만에 완성됩니다!",
        "",
        ...widgetItems.map(
          (w) => `- ${w.filename} -> ${w.slotRow + 1}번째 줄 ${w.slotCol + 1}번째 칸 (${w.size})`
        ),
      ].join("\n");

      files.push({
        name: "적용_순서_가이드.txt",
        data: new TextEncoder().encode(guideText),
      });

      const zipBlob = createZipBlob(files);
      triggerDownload(zipBlob, "photowidget_내폰꾸_완성패키지.zip");
      showToast("📦 배경화면 + 규격 위젯 + 배치도 ZIP 패키지를 다운로드했어요!");
    } finally {
      btn.textContent = origText;
      btn.disabled = false;
    }
  });
}

// ---------- BOOTSTRAP ----------

async function init() {
  renderSamplePhotos();
  syncMakerFormVisibility();
  bindEvents();
  await renderMakerPreview();
  await renderAll();
}

init();
