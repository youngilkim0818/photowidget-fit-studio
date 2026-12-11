// High-DPI HTML5 Canvas renderer for widgets, transparent wallpaper slicing,
// luminance/contrast analysis, and full phone blueprint export.

const imageCache = new Map();

export function loadImage(url) {
  if (!url) return Promise.resolve(null);
  if (imageCache.has(url)) return imageCache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

export function getWidgetDimensions(size, scale = 1) {
  // Exact proportional ratios matching the square-cell 4x6 grid:
  // 2x2: 142x142 (1 : 1)
  // 4x2: 294x142 (2.07 : 1)
  // 4x4: 294x294 (1 : 1)
  if (size === "4x2") return { width: Math.round(662 * scale), height: Math.round(320 * scale) };
  if (size === "4x4") return { width: Math.round(662 * scale), height: Math.round(662 * scale) };
  return { width: Math.round(320 * scale), height: Math.round(320 * scale) };
}

export function getSizeSpan(size) {
  if (size === "4x2") return { rows: 2, cols: 4 };
  if (size === "4x4") return { rows: 4, cols: 4 };
  return { rows: 2, cols: 2 };
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(ctx, img, dx, dy, dw, dh, zoom = 1, panX = 0, panY = 0) {
  if (!img || !img.width || !img.height) return;
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let drawW, drawH;
  if (imgRatio > boxRatio) {
    drawH = dh * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = dw * zoom;
    drawH = drawW / imgRatio;
  }
  const maxShiftX = Math.max(20, (drawW - dw) / 2 + dw * 0.25);
  const maxShiftY = Math.max(20, (drawH - dh) / 2 + dh * 0.25);
  const offsetX = dx + (dw - drawW) / 2 + (panX / 100) * maxShiftX;
  const offsetY = dy + (dh - drawH) / 2 + (panY / 100) * maxShiftY;

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

export function computeDdayLabel(targetDateStr) {
  if (!targetDateStr) return "D-DAY";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = targetDateStr.split("-").map(Number);
  if (parts.length !== 3 || !parts[0]) return "D-DAY";
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "D-DAY";
  if (diffDays > 0) return `D-${diffDays}`;
  return `D+${Math.abs(diffDays) + 1}`;
}

/**
 * Compute exact normalized slot bounding box [0..1] on the wallpaper for a grid cell rect.
 * Matches the phone simulator's CSS layout geometry so sliced transparent widgets align!
 */
export function getSlotWallpaperNormalizedRect(slotRow, slotCol, rows, cols, device = "iphone") {
  // Matches exact CSS pixel geometry of .phone-grid inside .phone-frame
  // iPhone inner: 322x694, grid: 294x446 centered horizontally, top ~50px
  // iPad inner: 496x386, grid: 224x312 centered horizontally, top ~44px
  const padX = device === "ipad" ? (496 - 224) / 2 / 496 : (322 - 294) / 2 / 322;
  const topY = device === "ipad" ? 44 / 386 : 50 / 694;
  const gridW = device === "ipad" ? 224 / 496 : 294 / 322;
  const gridH = device === "ipad" ? 312 / 386 : 446 / 694;
  const gapX = device === "ipad" ? 8 / 496 : 10 / 322;
  const gapY = device === "ipad" ? 8 / 386 : 10 / 694;

  const cellW = (gridW - gapX * 3) / 4;
  const cellH = (gridH - gapY * 5) / 6;

  const x = padX + slotCol * (cellW + gapX);
  const y = topY + slotRow * (cellH + gapY);
  const w = cols * cellW + (cols - 1) * gapX;
  const h = rows * cellH + (rows - 1) * gapY;

  return { x, y, w, h };
}

export async function renderWallpaperCanvas(wallpaperUrl, topDim = false, width = 900, height = 1950) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f8f9fa";
  ctx.fillRect(0, 0, width, height);

  const img = await loadImage(wallpaperUrl);
  if (img) {
    drawCoverImage(ctx, img, 0, 0, width, height, 1, 0, 0);
  }

  if (topDim) {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.24);
    grad.addColorStop(0, "rgba(15, 18, 32, 0.42)");
    grad.addColorStop(0.65, "rgba(15, 18, 32, 0.14)");
    grad.addColorStop(1, "rgba(15, 18, 32, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height * 0.24);
  }
  return canvas;
}

export async function analyzeWallpaper(wallpaperUrl, topDim = false) {
  const sampleCanvas = await renderWallpaperCanvas(wallpaperUrl, topDim, 90, 195);
  const ctx = sampleCanvas.getContext("2d");
  // Top 14% where status bar & lock screen clock sit
  const topData = ctx.getImageData(0, 0, 90, 28).data;
  let lumSum = 0;
  const pixels = topData.length / 4;
  for (let i = 0; i < topData.length; i += 4) {
    const r = topData[i];
    const g = topData[i + 1];
    const b = topData[i + 2];
    lumSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const topLuminance = lumSum / pixels; // 0..255

  // Overall average tint color for auto icon matching
  const fullData = ctx.getImageData(15, 40, 60, 110).data;
  let rSum = 0, gSum = 0, bSum = 0;
  const fullCount = fullData.length / 4;
  for (let i = 0; i < fullData.length; i += 4) {
    rSum += fullData[i];
    gSum += fullData[i + 1];
    bSum += fullData[i + 2];
  }
  let rAvg = Math.round(rSum / fullCount);
  let gAvg = Math.round(gSum / fullCount);
  let bAvg = Math.round(bSum / fullCount);
  // Boost saturation slightly so icons look lively, not muddy gray
  const avg = (rAvg + gAvg + bAvg) / 3;
  rAvg = Math.min(235, Math.max(55, Math.round(avg * 0.55 + rAvg * 0.65)));
  gAvg = Math.min(235, Math.max(55, Math.round(avg * 0.55 + gAvg * 0.65)));
  bAvg = Math.min(235, Math.max(55, Math.round(avg * 0.55 + bAvg * 0.65)));
  const toHex = (n) => n.toString(16).padStart(2, "0");
  const suggestedTint = `#${toHex(rAvg)}${toHex(gAvg)}${toHex(bAvg)}`;

  return {
    topLuminance,
    isBrightTop: topLuminance > 192,
    bodyLuminance: avg,
    isBodyDark: avg < 115,
    suggestedTint,
  };
}

/**
 * Render any widget onto a canvas and return the HTMLCanvasElement.
 * options: { sizeOverride, scale, placementContext: { wallpaperUrl, topDim, slotRow, slotCol, device } }
 */
export async function renderWidgetToCanvas(widget, options = {}) {
  const size = options.sizeOverride || widget.size || "2x2";
  const scale = options.scale || 1;
  const { width: W, height: H } = getWidgetDimensions(size, scale);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const fontStack = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif';

  if (widget.type === "transparent") {
    const pctx = options.placementContext;
    if (pctx && pctx.wallpaperUrl && typeof pctx.slotRow === "number") {
      const deviceRatio = pctx.device === "ipad" ? { w: 1200, h: 900 } : { w: 900, h: 1950 };
      const wpCanvas = await renderWallpaperCanvas(pctx.wallpaperUrl, pctx.topDim, deviceRatio.w, deviceRatio.h);
      const { rows, cols } = getSizeSpan(size);
      const norm = getSlotWallpaperNormalizedRect(pctx.slotRow, pctx.slotCol, rows, cols, pctx.device);
      ctx.drawImage(
        wpCanvas,
        norm.x * wpCanvas.width,
        norm.y * wpCanvas.height,
        norm.w * wpCanvas.width,
        norm.h * wpCanvas.height,
        0,
        0,
        W,
        H
      );
    } else {
      // Locker preview representation for transparent widget
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#eef2ff");
      grad.addColorStop(1, "#f8f0fc");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const step = Math.round(24 * scale);
      ctx.fillStyle = "rgba(140, 152, 190, 0.14)";
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          if (((x + y) / step) % 2 === 0) ctx.fillRect(x, y, step, step);
        }
      }
      ctx.strokeStyle = "rgba(116, 143, 252, 0.55)";
      ctx.lineWidth = 3 * scale;
      ctx.setLineDash([10 * scale, 8 * scale]);
      roundRectPath(ctx, 14 * scale, 14 * scale, W - 28 * scale, H - 28 * scale, 26 * scale);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#4c6ef5";
      ctx.font = `700 ${Math.round(22 * scale)}px ${fontStack}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🫧 투명 빈칸 위젯", W / 2, H / 2 - 12 * scale);
      ctx.fillStyle = "#748ffc";
      ctx.font = `500 ${Math.round(15 * scale)}px ${fontStack}`;
      ctx.fillText("폰에 올리면 배경과 똑같이 맞춰져요", W / 2, H / 2 + 18 * scale);
    }
    return canvas;
  }

  if (widget.type === "photo") {
    const bg = widget.bgColor || "#ffe6ef";
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const img = await loadImage(widget.photoUrl);
    const frame = widget.frame || "clean";

    if (frame === "polaroid") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      const pad = Math.round(20 * scale);
      const bottomPad = Math.round(62 * scale);
      if (img) {
        drawCoverImage(ctx, img, pad, pad, W - pad * 2, H - pad - bottomPad, widget.zoom || 1, widget.panX || 0, widget.panY || 0);
      }
      ctx.strokeStyle = "rgba(0,0,0,0.06)";
      ctx.lineWidth = 2 * scale;
      ctx.strokeRect(pad, pad, W - pad * 2, H - pad - bottomPad);

      ctx.fillStyle = "#495057";
      ctx.font = `700 ${Math.round(19 * scale)}px ${fontStack}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(widget.caption || widget.name || "my moment ♥", W / 2, H - bottomPad / 2 - 2 * scale);
    } else if (frame === "sticker") {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const pad = Math.round(18 * scale);
      ctx.save();
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 26 * scale);
      ctx.clip();
      if (img) {
        drawCoverImage(ctx, img, pad, pad, W - pad * 2, H - pad * 2, widget.zoom || 1, widget.panX || 0, widget.panY || 0);
      }
      ctx.restore();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 7 * scale;
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 26 * scale);
      ctx.stroke();

      // Cute masking tape on top
      ctx.save();
      ctx.translate(W / 2, pad + 3 * scale);
      ctx.rotate(-0.04);
      ctx.fillStyle = "rgba(255, 194, 217, 0.88)";
      roundRectPath(ctx, -46 * scale, -11 * scale, 92 * scale, 22 * scale, 5 * scale);
      ctx.fill();
      ctx.restore();
    } else if (frame === "rounded") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);
      const pad = Math.round(16 * scale);
      ctx.save();
      roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, 28 * scale);
      ctx.clip();
      if (img) {
        drawCoverImage(ctx, img, pad, pad, W - pad * 2, H - pad * 2, widget.zoom || 1, widget.panX || 0, widget.panY || 0);
      }
      ctx.restore();
    } else {
      if (img) {
        drawCoverImage(ctx, img, 0, 0, W, H, widget.zoom || 1, widget.panX || 0, widget.panY || 0);
      }
    }
    return canvas;
  }

  if (widget.type === "dday") {
    ctx.fillStyle = widget.bgColor || "#ff85b3";
    ctx.fillRect(0, 0, W, H);

    if (widget.photoUrl) {
      const img = await loadImage(widget.photoUrl);
      if (img) {
        drawCoverImage(ctx, img, 0, 0, W, H, widget.zoom || 1, widget.panX || 0, widget.panY || 0);
        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, "rgba(18, 18, 28, 0.18)");
        scrim.addColorStop(1, "rgba(18, 18, 28, 0.56)");
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      }
    }

    const fg = widget.textColor || "#ffffff";
    const ddayText = computeDdayLabel(widget.targetDate);
    const title = widget.title || "기념일";
    const dateLabel = (widget.targetDate || "2027-01-01").replace(/-/g, ".");

    if (size === "4x2") {
      ctx.fillStyle = fg;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.round(26 * scale)}px ${fontStack}`;
      ctx.fillText(title, 38 * scale, H * 0.36);

      ctx.globalAlpha = 0.82;
      ctx.font = `600 ${Math.round(18 * scale)}px ${fontStack}`;
      ctx.fillText(dateLabel, 38 * scale, H * 0.58);
      ctx.globalAlpha = 1;

      ctx.textAlign = "right";
      ctx.font = `900 ${Math.round(68 * scale)}px ${fontStack}`;
      ctx.fillText(ddayText, W - 38 * scale, H * 0.52);
    } else {
      ctx.fillStyle = fg;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `700 ${Math.round(22 * scale)}px ${fontStack}`;
      ctx.fillText(title, 28 * scale, 28 * scale);

      ctx.globalAlpha = 0.8;
      ctx.font = `600 ${Math.round(15 * scale)}px ${fontStack}`;
      ctx.fillText(dateLabel, 28 * scale, 58 * scale);
      ctx.globalAlpha = 1;

      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.font = `900 ${Math.round(54 * scale)}px ${fontStack}`;
      ctx.fillText(ddayText, W - 26 * scale, H - 24 * scale);
    }
    return canvas;
  }

  if (widget.type === "calendar") {
    const bg = widget.bgColor || "#fff8fb";
    const accent = widget.accentColor || "#ff5d9e";
    const fg = widget.textColor || "#343a40";
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth(); // 0-indexed
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const highlight = Number(widget.highlightDay) || now.getDate();
    const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const weekdays = ["S", "M", "T", "W", "T", "F", "S"];

    if (size === "4x2") {
      // Left side aesthetic month card, right side clean calendar grid
      ctx.fillStyle = accent;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `900 ${Math.round(44 * scale)}px ${fontStack}`;
      ctx.fillText(`${month + 1}`, 34 * scale, 30 * scale);

      ctx.font = `800 ${Math.round(18 * scale)}px ${fontStack}`;
      ctx.fillText(widget.title || monthNames[month], 36 * scale, 84 * scale);

      ctx.fillStyle = fg;
      ctx.globalAlpha = 0.65;
      ctx.font = `600 ${Math.round(14 * scale)}px ${fontStack}`;
      ctx.fillText(`${year}`, 36 * scale, 112 * scale);
      ctx.globalAlpha = 1;

      // Little heart sticker badge on bottom-left
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.14;
      roundRectPath(ctx, 32 * scale, H - 68 * scale, 150 * scale, 38 * scale, 19 * scale);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(14 * scale)}px ${fontStack}`;
      ctx.fillText(`♥ ${month + 1}월 ${highlight}일`, 48 * scale, H - 56 * scale);

      // Right grid
      const gx = 235 * scale;
      const gy = 34 * scale;
      const gw = W - gx - 28 * scale;
      const gh = H - 60 * scale;
      const colW = gw / 7;
      const rowH = gh / 7;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.round(13 * scale)}px ${fontStack}`;
      for (let c = 0; c < 7; c++) {
        ctx.fillStyle = c === 0 ? "#fa5252" : fg;
        ctx.globalAlpha = 0.6;
        ctx.fillText(weekdays[c], gx + colW * (c + 0.5), gy + rowH * 0.5);
      }
      ctx.globalAlpha = 1;

      ctx.font = `700 ${Math.round(15 * scale)}px ${fontStack}`;
      for (let d = 1; d <= daysInMonth; d++) {
        const idx = firstDay + d - 1;
        const r = Math.floor(idx / 7) + 1;
        const c = idx % 7;
        const cx = gx + colW * (c + 0.5);
        const cy = gy + rowH * (r + 0.55);

        if (d === highlight) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(cx, cy, 15 * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
        } else {
          ctx.fillStyle = c === 0 ? "#ff6b6b" : fg;
        }
        ctx.fillText(String(d), cx, cy);
      }
    } else {
      // Compact 2x2 or 4x4 square calendar
      const pad = 24 * scale;
      ctx.fillStyle = accent;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.font = `800 ${Math.round(20 * scale)}px ${fontStack}`;
      ctx.fillText(`${month + 1}월 ${monthNames[month]}`, pad, 20 * scale);

      const gx = pad;
      const gy = 56 * scale;
      const gw = W - pad * 2;
      const gh = H - gy - 16 * scale;
      const colW = gw / 7;
      const rowH = gh / 7;

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.round(12 * scale)}px ${fontStack}`;
      for (let c = 0; c < 7; c++) {
        ctx.fillStyle = c === 0 ? "#fa5252" : fg;
        ctx.globalAlpha = 0.55;
        ctx.fillText(weekdays[c], gx + colW * (c + 0.5), gy + rowH * 0.45);
      }
      ctx.globalAlpha = 1;

      ctx.font = `700 ${Math.round(13.5 * scale)}px ${fontStack}`;
      for (let d = 1; d <= daysInMonth; d++) {
        const idx = firstDay + d - 1;
        const r = Math.floor(idx / 7) + 1;
        const c = idx % 7;
        const cx = gx + colW * (c + 0.5);
        const cy = gy + rowH * (r + 0.5);
        if (d === highlight) {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(cx, cy, 13 * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
        } else {
          ctx.fillStyle = c === 0 ? "#ff6b6b" : fg;
        }
        ctx.fillText(String(d), cx, cy);
      }
    }
    return canvas;
  }

  if (widget.type === "memo") {
    const bg = widget.bgColor || "#fff9db";
    const accent = widget.accentColor || "#f59f00";
    const fg = widget.textColor || "#343a40";
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle ruled lines
    ctx.strokeStyle = "rgba(0, 0, 0, 0.055)";
    ctx.lineWidth = 1.5 * scale;
    const startY = 74 * scale;
    const lineGap = 38 * scale;
    for (let y = startY; y < H - 24 * scale; y += lineGap) {
      ctx.beginPath();
      ctx.moveTo(24 * scale, y);
      ctx.lineTo(W - 24 * scale, y);
      ctx.stroke();
    }

    // Top accent bar / pin
    ctx.fillStyle = accent;
    roundRectPath(ctx, 24 * scale, 22 * scale, 56 * scale, 10 * scale, 5 * scale);
    ctx.fill();

    ctx.fillStyle = fg;
    ctx.font = `700 ${Math.round(20 * scale)}px ${fontStack}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    const lines = (widget.memoText || "오늘 기억할 한 줄 메모 ✨").split("\n");
    const maxLines = Math.floor((H - 72 * scale) / lineGap) + 1;
    lines.slice(0, maxLines).forEach((line, idx) => {
      ctx.fillText(line.slice(0, 26), 26 * scale, 50 * scale + idx * lineGap);
    });
    return canvas;
  }

  return canvas;
}

/**
 * Render a clean shareable Blueprint PNG showing the decorated phone preview + numbered widget slot guide.
 */
export async function renderBlueprintCard(state) {
  const W = 1360;
  const H = 980;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const fontStack = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", -apple-system, sans-serif';

  // Soft studio background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#fdf2f8");
  bgGrad.addColorStop(0.5, "#f5f7ff");
  bgGrad.addColorStop(1, "#eef6ff");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Phone frame on left
  const px = 90;
  const py = 75;
  const pw = 390;
  const ph = 830;

  ctx.save();
  ctx.shadowColor = "rgba(35, 40, 85, 0.18)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = "#1d1f2b";
  roundRectPath(ctx, px - 14, py - 14, pw + 28, ph + 28, 58);
  ctx.fill();
  ctx.restore();

  // Phone wallpaper inside screen
  const wpCanvas = await renderWallpaperCanvas(state.wallpaperUrl, state.topDim, pw * 2, ph * 2);
  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, 46);
  ctx.clip();
  ctx.drawImage(wpCanvas, px, py, pw, ph);

  // Status bar
  ctx.fillStyle = state.clockTone === "dark" ? "#1f2430" : "#ffffff";
  ctx.font = `700 15px ${fontStack}`;
  ctx.textAlign = "left";
  ctx.fillText("9:41", px + 32, py + 34);
  ctx.textAlign = "right";
  ctx.fillText("5G  100%", px + pw - 28, py + 34);

  if (state.device === "iphone") {
    ctx.fillStyle = "#0b0c10";
    roundRectPath(ctx, px + pw / 2 - 52, py + 15, 104, 26, 13);
    ctx.fill();
  }

  // Draw placed widgets onto phone screen
  for (let i = 0; i < state.placed.length; i++) {
    const item = state.placed[i];
    const { rows, cols } = getSizeSpan(item.size);
    const norm = getSlotWallpaperNormalizedRect(item.slotRow, item.slotCol, rows, cols, "iphone");
    const wx = px + norm.x * pw;
    const wy = py + norm.y * ph;
    const ww = norm.w * pw;
    const wh = norm.h * ph;

    const wCanvas = await renderWidgetToCanvas(item.widget, {
      sizeOverride: item.size,
      scale: 1,
      placementContext: {
        wallpaperUrl: state.wallpaperUrl,
        topDim: state.topDim,
        slotRow: item.slotRow,
        slotCol: item.slotCol,
        device: "iphone",
      },
    });

    ctx.save();
    roundRectPath(ctx, wx, wy, ww, wh, 20);
    ctx.clip();
    ctx.drawImage(wCanvas, wx, wy, ww, wh);
    ctx.restore();

    // Number badge
    ctx.fillStyle = "#ff4d8d";
    ctx.beginPath();
    ctx.arc(wx + 18, wy + 18, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 13px ${fontStack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(i + 1), wx + 18, wy + 18);
  }

  // Dock bar at bottom
  ctx.fillStyle = "rgba(255,255,255,0.34)";
  roundRectPath(ctx, px + 22, py + ph - 92, pw - 44, 72, 26);
  ctx.fill();
  ctx.restore();

  // Right side Blueprint Card
  const rx = 550;
  const ry = 85;
  const rw = 730;
  const rh = 810;

  ctx.fillStyle = "#ffffff";
  roundRectPath(ctx, rx, ry, rw, rh, 32);
  ctx.fill();

  ctx.fillStyle = "#ff4d8d";
  ctx.font = `800 15px ${fontStack}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("PHOTOWIDGET FIT STUDIO · 내 폰꾸 완성 배치도", rx + 42, ry + 40);

  ctx.fillStyle = "#181b29";
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText("이 순서대로 내 폰에 올리면 1분 완성!", rx + 42, ry + 70);

  ctx.fillStyle = "#5c6378";
  ctx.font = `500 17px ${fontStack}`;
  ctx.fillText("함께 저장된 위젯 이미지는 기기 비율에 딱 맞게 크롭되어 사진이 잘리지 않습니다.", rx + 42, ry + 118);

  // List placed widgets
  let curY = ry + 172;
  if (state.placed.length === 0) {
    ctx.fillStyle = "#868e96";
    ctx.font = `600 18px ${fontStack}`;
    ctx.fillText("배치된 위젯이 없습니다. 배경화면만 깔끔하게 적용해 보세요!", rx + 42, curY);
    curY += 60;
  } else {
    state.placed.forEach((item, idx) => {
      ctx.fillStyle = "#f8f9ff";
      roundRectPath(ctx, rx + 42, curY, rw - 84, 74, 18);
      ctx.fill();

      ctx.fillStyle = "#ff4d8d";
      ctx.beginPath();
      ctx.arc(rx + 76, curY + 37, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 15px ${fontStack}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), rx + 76, curY + 37);

      const sizeKor = item.size === "4x2" ? "중간 가로형 (Medium 4×2)" : item.size === "4x4" ? "큰 정사각형 (Large 4×4)" : "작은 정사각형 (Small 2×2)";
      ctx.fillStyle = "#1e2235";
      ctx.font = `700 18px ${fontStack}`;
      ctx.textAlign = "left";
      ctx.fillText(`${item.widget.name || "내 위젯"}  —  ${sizeKor}`, rx + 108, curY + 28);

      ctx.fillStyle = "#6c748a";
      ctx.font = `500 14px ${fontStack}`;
      ctx.fillText(`위치: ${item.slotRow + 1}번째 줄 · ${item.slotCol + 1}번째 칸  |  파일: 0${idx + 2}_위젯_${idx + 1}_${item.size}.png`, rx + 108, curY + 51);

      curY += 88;
    });
  }

  // Bottom 3-step cheat sheet
  const guideY = Math.max(curY + 18, ry + 540);
  ctx.fillStyle = "#fff5f8";
  roundRectPath(ctx, rx + 42, guideY, rw - 84, 225, 22);
  ctx.fill();

  ctx.fillStyle = "#d6336c";
  ctx.font = `800 18px ${fontStack}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("💡 실패 제로 3단계 적용 가이드", rx + 66, guideY + 24);

  const steps = [
    "1. 저장한 [01_배경화면.png]을 먼저 내 휴대폰 홈/잠금 배경화면으로 설정해요.",
    "2. 포토위젯 앱을 열고 [PhotoWidget 앨범]에 방금 받은 위젯 이미지들을 각각 넣어요.",
    "3. 홈 화면 빈 곳을 2초 꾹 누르고 [+] → [포토위젯] 크기 선택 → 위젯을 꾹 눌러 앨범 지정!",
  ];
  ctx.fillStyle = "#343a40";
  ctx.font = `600 15.5px ${fontStack}`;
  steps.forEach((s, i) => {
    ctx.fillText(s, rx + 66, guideY + 68 + i * 44);
  });

  return canvas;
}
