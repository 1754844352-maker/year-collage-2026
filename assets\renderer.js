// High-DPI Canvas2D Scrapbook Calendar Collage Renderer
// Logical canvas size per card: 900 x 1200 (3:4 portrait)
window.YearCollage = window.YearCollage || {};

(function (YC) {
  const CARD_W = 900;
  const CARD_H = 1200;

  const imageCache = new Map();
  let grainCanvas = null;

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    const cached = imageCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached);
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        imageCache.set(src, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function getCachedImage(src) {
    const img = imageCache.get(src);
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  async function ensureTemplateImagesLoaded(tpl, state) {
    const urls = new Set();
    const bgState = getSlotState(state, tpl.id, "bg");
    urls.add(bgState.customSrc || YC.DEMO_PHOTOS[tpl.bgDemoKey]);
    for (const slot of tpl.slots) {
      const st = getSlotState(state, tpl.id, slot.id);
      urls.add(st.customSrc || YC.DEMO_PHOTOS[slot.demoKey]);
    }
    await Promise.all([...urls].map(loadImage));
  }

  async function ensureAllImagesLoaded(state) {
    const urls = new Set();
    for (const tpl of YC.TEMPLATES) {
      const bgState = getSlotState(state, tpl.id, "bg");
      urls.add(bgState.customSrc || YC.DEMO_PHOTOS[tpl.bgDemoKey]);
      for (const slot of tpl.slots) {
        const st = getSlotState(state, tpl.id, slot.id);
        urls.add(st.customSrc || YC.DEMO_PHOTOS[slot.demoKey]);
      }
    }
    await Promise.all([...urls].map(loadImage));
  }

  function getSlotState(state, cardId, slotId) {
    const cardData = (state && state.cards && state.cards[cardId]) || {};
    const slots = cardData.slots || {};
    const s = slots[slotId] || {};
    return {
      customSrc: s.customSrc || null,
      zoom: typeof s.zoom === "number" ? s.zoom : 1,
      offsetX: typeof s.offsetX === "number" ? s.offsetX : 0,
      offsetY: typeof s.offsetY === "number" ? s.offsetY : 0,
      filter: s.filter || "none"
    };
  }

  function getTextValue(state, tpl, key) {
    const customTexts = (state && state.cards && state.cards[tpl.id] && state.cards[tpl.id].texts) || {};
    if (typeof customTexts[key] === "string") return customTexts[key];
    const def = (tpl.textFields || []).find((f) => f.key === key);
    return def ? def.defaultValue : "";
  }

  function getHighlightDay(state, tpl, monthIndex) {
    const year = (state && state.year) || 2026;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const custom = state && state.cards && state.cards[tpl.id] && state.cards[tpl.id].highlightDays;
    const raw = (custom && custom[monthIndex] != null)
      ? custom[monthIndex]
      : (tpl.defaultHighlightDays && tpl.defaultHighlightDays[monthIndex]) || daysInMonth;
    return Math.max(1, Math.min(daysInMonth, Number(raw) || daysInMonth));
  }

  function getGrainPattern(ctx) {
    if (!grainCanvas) {
      grainCanvas = document.createElement("canvas");
      grainCanvas.width = 160;
      grainCanvas.height = 160;
      const gctx = grainCanvas.getContext("2d");
      const imgData = gctx.createImageData(160, 160);
      const d = imgData.data;
      let seed = 1337;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        const v = (seed & 255);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 28;
      }
      gctx.putImageData(imgData, 0, 0);
    }
    return ctx.createPattern(grainCanvas, "repeat");
  }

  // Geometry helpers
  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = typeof r === "number" ? { tl: r, tr: r, br: r, bl: r } : r;
    ctx.beginPath();
    ctx.moveTo(x + rad.tl, y);
    ctx.lineTo(x + w - rad.tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad.tr);
    ctx.lineTo(x + w, y + h - rad.br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad.br, y + h);
    ctx.lineTo(x + rad.bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad.bl);
    ctx.lineTo(x, y + rad.tl);
    ctx.quadraticCurveTo(x, y, x + rad.tl, y);
    ctx.closePath();
  }

  function archPath(ctx, x, y, w, h, bottomRadius) {
    const br = bottomRadius || 12;
    const archR = w / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + archR);
    ctx.arc(x + archR, y + archR, archR, Math.PI, 0, false);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + br, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - br);
    ctx.closePath();
  }

  function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  function drawHeart(ctx, cx, cy, size) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.35);
    ctx.bezierCurveTo(cx - size * 0.65, cy - size * 0.1, cx - size * 0.5, cy - size * 0.65, cx, cy - size * 0.25);
    ctx.bezierCurveTo(cx + size * 0.5, cy - size * 0.65, cx + size * 0.65, cy - size * 0.1, cx, cy + size * 0.35);
    ctx.closePath();
  }

  function drawCoverImage(ctx, img, dx, dy, dw, dh, slotState) {
    if (!img) {
      ctx.fillStyle = "#E9E3D9";
      ctx.fillRect(dx, dy, dw, dh);
      return;
    }
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;

    const zoom = Math.max(1, Math.min(3, (slotState && slotState.zoom) || 1));
    const baseScale = Math.max(dw / iw, dh / ih);
    const drawW = iw * baseScale * zoom;
    const drawH = ih * baseScale * zoom;
    const maxPanX = Math.max(0, (drawW - dw) / 2);
    const maxPanY = Math.max(0, (drawH - dh) / 2);
    const ox = Math.max(-1, Math.min(1, (slotState && slotState.offsetX) || 0));
    const oy = Math.max(-1, Math.min(1, (slotState && slotState.offsetY) || 0));

    const x = dx + (dw - drawW) / 2 + ox * maxPanX;
    const y = dy + (dh - drawH) / 2 + oy * maxPanY;

    const filterObj = YC.FILTERS.find((f) => f.id === (slotState && slotState.filter)) || YC.FILTERS[0];
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (filterObj.css && filterObj.css !== "none" && "filter" in ctx) {
      ctx.filter = filterObj.css;
    }
    ctx.drawImage(img, x, y, drawW, drawH);
    ctx.filter = "none";
    if (filterObj.tint) {
      ctx.fillStyle = filterObj.tint;
      ctx.fillRect(dx, dy, dw, dh);
    }
    ctx.restore();
  }

  // Real Calendar Renderer
  function drawCalendar(ctx, calSpec, year, highlightDay, accentColor) {
    const { x, y, w, h, rot, monthIndex, spiral } = calSpec;
    const monthName = YC.MONTH_NAMES_EN[monthIndex];
    const firstWeekday = new Date(year, monthIndex, 1).getDay();
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const compact = w < 560;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((rot || 0) * Math.PI / 180);
    ctx.translate(-w / 2, -h / 2);

    // Paper card drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(18, 16, 14, 0.24)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#FCFBF8";
    roundRectPath(ctx, 0, 0, w, h, compact ? 22 : 28);
    ctx.fill();
    ctx.restore();

    // Subtle crisp paper border
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 2;
    roundRectPath(ctx, 0, 0, w, h, compact ? 22 : 28);
    ctx.stroke();

    // Spiral binding holes & rings if spiral=true
    if (spiral) {
      const holeCount = 13;
      const startX = 32;
      const endX = w - 32;
      const step = (endX - startX) / (holeCount - 1);
      for (let i = 0; i < holeCount; i++) {
        const hx = startX + i * step;
        const hy = 18;
        ctx.fillStyle = "#3A3734";
        ctx.beginPath();
        ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
        ctx.fill();

        // Twin wire metallic ring
        ctx.save();
        ctx.strokeStyle = "#8C8882";
        ctx.lineWidth = 3.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(hx - 2.2, hy);
        ctx.bezierCurveTo(hx - 3.5, -18, hx + 3.5, -18, hx + 2.2, hy - 1);
        ctx.stroke();

        ctx.strokeStyle = "#EAE6DF";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(hx - 1.5, hy - 5);
        ctx.bezierCurveTo(hx - 2.5, -16, hx + 2, -16, hx + 1.5, hy - 5);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Header row (< 2026 + icons)
    const padX = compact ? 28 : 42;
    const topY = spiral ? 48 : (compact ? 32 : 40);
    ctx.fillStyle = "#2A2826";
    ctx.font = `500 ${compact ? 19 : 24}px "Segoe UI", "PingFang SC", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`<  ${year}`, padX, topY);

    // Minimal iOS top-right icons (calendar/list, search, plus)
    const iconY = topY;
    const iconRight = w - padX;
    ctx.save();
    ctx.strokeStyle = "#2A2826";
    ctx.lineWidth = compact ? 2.0 : 2.3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Plus icon
    const px = iconRight - 10;
    const ps = compact ? 7 : 9;
    ctx.beginPath();
    ctx.moveTo(px - ps, iconY);
    ctx.lineTo(px + ps, iconY);
    ctx.moveTo(px, iconY - ps);
    ctx.lineTo(px, iconY + ps);
    ctx.stroke();
    // Search icon
    const sx = px - (compact ? 36 : 48);
    const sr = compact ? 6.5 : 8;
    ctx.beginPath();
    ctx.arc(sx - 2, iconY - 2, sr, 0, Math.PI * 2);
    ctx.moveTo(sx + 3, iconY + 3);
    ctx.lineTo(sx + 8, iconY + 8);
    ctx.stroke();
    // List/Agenda icon
    const lx = sx - (compact ? 38 : 50);
    const lw = compact ? 15 : 18;
    const lh = compact ? 13 : 16;
    roundRectPath(ctx, lx - lw / 2, iconY - lh / 2, lw, lh, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lx - lw / 2 + 4, iconY - 2);
    ctx.lineTo(lx + lw / 2 - 4, iconY - 2);
    ctx.moveTo(lx - lw / 2 + 4, iconY + 3);
    ctx.lineTo(lx + lw / 2 - 6, iconY + 3);
    ctx.stroke();
    ctx.restore();

    // Month Name
    const monthY = topY + (compact ? 42 : 58);
    ctx.fillStyle = "#181716";
    ctx.font = `700 ${compact ? 36 : 48}px "Segoe UI", "Helvetica Neue", "PingFang SC", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(monthName, padX, monthY);

    // Weekday headers
    const weekY = monthY + (compact ? 44 : 58);
    const weekdays = ["S", "M", "T", "W", "T", "F", "S"];
    const gridW = w - padX * 2;
    const colW = gridW / 7;
    ctx.font = `600 ${compact ? 14 : 17}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    for (let c = 0; c < 7; c++) {
      ctx.fillStyle = (c === 0 || c === 6) ? "#9A9690" : "#5B5752";
      ctx.fillText(weekdays[c], padX + colW * (c + 0.5), weekY);
    }

    // Hairline divider
    const divY = weekY + (compact ? 18 : 24);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.08)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padX, divY);
    ctx.lineTo(w - padX, divY);
    ctx.stroke();

    // Days Grid
    const rows = Math.ceil((firstWeekday + totalDays) / 7);
    const gridTop = divY + (compact ? 26 : 36);
    const availH = h - gridTop - (compact ? 22 : 34);
    const rowH = Math.min(compact ? 56 : 86, availH / Math.max(rows, 5));

    ctx.font = `600 ${compact ? 20 : 26}px "Segoe UI", "PingFang SC", sans-serif`;
    for (let d = 1; d <= totalDays; d++) {
      const idx = firstWeekday + d - 1;
      const r = Math.floor(idx / 7);
      const c = idx % 7;
      const cx = padX + colW * (c + 0.5);
      const cy = gridTop + rowH * (r + 0.45);

      if (d === highlightDay) {
        const rad = compact ? 18 : 24;
        ctx.fillStyle = "#1E1D1B";
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText(String(d), cx, cy + 1);
      } else {
        ctx.fillStyle = (c === 0 || c === 6) ? "#8A857E" : "#22201E";
        ctx.fillText(String(d), cx, cy + 1);
      }
    }

    ctx.restore();
  }

  // Tactile Top Binder Clips & Tapes
  function drawTopClip(ctx, clipType, cx, cy, texts) {
    if (!clipType || clipType === "none_spiral") return;
    ctx.save();
    ctx.translate(cx, cy);

    if (clipType === "acrylic_blue") {
      // Frosted translucent pastel-blue acrylic clip + "Archive" masking tape
      ctx.save();
      ctx.shadowColor = "rgba(40, 68, 108, 0.25)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      const grad = ctx.createLinearGradient(0, -48, 0, 26);
      grad.addColorStop(0, "rgba(182, 214, 245, 0.90)");
      grad.addColorStop(1, "rgba(138, 184, 228, 0.88)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.quadraticCurveTo(0, -54, 26, -42);
      ctx.lineTo(44, 16);
      ctx.quadraticCurveTo(46, 26, 34, 26);
      ctx.lineTo(-34, 26);
      ctx.quadraticCurveTo(-46, 26, -44, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Clip punch hole & specular ridge
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.arc(0, -30, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-30, 14);
      ctx.lineTo(30, 14);
      ctx.stroke();

      // "Archive" semi-transparent tape across bottom of clip
      ctx.save();
      ctx.translate(0, 16);
      ctx.rotate(-0.04);
      ctx.fillStyle = "rgba(222, 234, 246, 0.85)";
      ctx.fillRect(-52, -13, 104, 26);
      ctx.fillStyle = "#5B7496";
      ctx.font = `italic 600 15px "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((texts && texts.archiveLabel) || "Archive", 0, 1);
      ctx.restore();
    } else if (clipType === "pink_wire") {
      // Metallic rose-pink binder clip with curved silver loops
      ctx.strokeStyle = "#C8B8BE";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(-10, -48, 16, Math.PI * 0.8, Math.PI * 2.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(10, -48, 16, Math.PI * 0.9, Math.PI * 2.2);
      ctx.stroke();

      ctx.save();
      ctx.shadowColor = "rgba(80, 20, 40, 0.25)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      const g = ctx.createLinearGradient(-40, -24, 40, 20);
      g.addColorStop(0, "#F2B8C8");
      g.addColorStop(1, "#D889A0");
      ctx.fillStyle = g;
      roundRectPath(ctx, -40, -22, 80, 40, 8);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(255,255,255,0.45)";
      roundRectPath(ctx, -34, -14, 68, 7, 3);
      ctx.fill();
    } else if (clipType === "polka_tape") {
      // Oval cream polka-dot washi tape
      ctx.save();
      ctx.rotate(-0.08);
      ctx.shadowColor = "rgba(0,0,0,0.16)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = "#F4EFE6";
      ctx.beginPath();
      ctx.ellipse(0, 0, 70, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.rotate(-0.08);
      ctx.beginPath();
      ctx.ellipse(0, 0, 68, 24, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#3A3733";
      const dots = [[-45,-8],[-25,6],[-5,-10],[15,8],[38,-6],[52,9],[-36,12],[0,10],[26,-11]];
      for (const [dx, dy] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (clipType === "wire_heart") {
      // Hand-bent metallic silver heart clip
      ctx.save();
      ctx.shadowColor = "rgba(18, 42, 70, 0.25)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;
      ctx.strokeStyle = "#DCE4EC";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      drawHeart(ctx, 0, -4, 42);
      ctx.stroke();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.6;
      drawHeart(ctx, -1, -5, 42);
      ctx.stroke();
      ctx.restore();
    } else if (clipType === "amber_tortoise") {
      // Warm tortoiseshell resin clip
      ctx.save();
      ctx.shadowColor = "rgba(40, 22, 10, 0.28)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      const g = ctx.createLinearGradient(-56, -28, 56, 20);
      g.addColorStop(0, "#B87842");
      g.addColorStop(0.5, "#7E4822");
      g.addColorStop(1, "#A66331");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-28, -32);
      ctx.quadraticCurveTo(0, -42, 28, -32);
      ctx.lineTo(58, 12);
      ctx.quadraticCurveTo(60, 22, 46, 22);
      ctx.lineTo(-46, 22);
      ctx.quadraticCurveTo(-60, 22, -58, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Tortoise blotches
      ctx.save();
      ctx.fillStyle = "rgba(42, 18, 6, 0.45)";
      [[-24, 4, 11], [12, -10, 9], [30, 8, 10], [-4, 10, 8]].forEach(([bx, by, br]) => {
        ctx.beginPath();
        ctx.ellipse(bx, by, br * 1.3, br * 0.8, 0.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "rgba(255, 232, 195, 0.35)";
      roundRectPath(ctx, -40, 10, 80, 5, 2.5);
      ctx.fill();
      ctx.restore();
    } else if (clipType === "plush_teddy") {
      // Cozy oatmeal fuzzy plush clip
      ctx.save();
      ctx.shadowColor = "rgba(35, 24, 14, 0.25)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = "#D6C4AD";
      roundRectPath(ctx, -56, -10, 112, 34, 16);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -16, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Boucle fluff bumps
      ctx.fillStyle = "#E4D5C1";
      for (let i = -48; i <= 48; i += 14) {
        ctx.beginPath();
        ctx.arc(i, 12, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#C3AE94";
      ctx.beginPath();
      ctx.arc(0, -16, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (clipType === "red_polka") {
      // Red polka-dot binder clip
      ctx.strokeStyle = "#DADCE0";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -40, 15, Math.PI, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.shadowColor = "rgba(60, 12, 16, 0.26)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = "#C42E3B";
      ctx.beginPath();
      ctx.moveTo(-24, -26);
      ctx.lineTo(24, -26);
      ctx.lineTo(54, 18);
      ctx.quadraticCurveTo(56, 26, 44, 26);
      ctx.lineTo(-44, 26);
      ctx.quadraticCurveTo(-56, 26, -54, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#FFFFFF";
      [[-24, 10], [-4, -4], [22, 12], [12, -16], [-18, -14], [38, 16], [-38, 16]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 4.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  function drawPinAccessory(ctx, pinType, w, h) {
    if (!pinType || pinType === "none") return;
    ctx.save();

    if (pinType === "paperclip") {
      ctx.translate(w * 0.42, -8);
      ctx.rotate(0.32);
      ctx.strokeStyle = "#B8BCC2";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.roundRect(-8, -22, 16, 44, 8);
      ctx.stroke();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(-6, 14);
      ctx.stroke();
    } else if (pinType.startsWith("tape_")) {
      const colorMap = {
        tape_blue: "rgba(172, 206, 238, 0.86)",
        tape_pink: "rgba(244, 198, 212, 0.86)",
        tape_green: "rgba(186, 222, 178, 0.86)",
        tape_dot: "rgba(240, 236, 224, 0.90)",
        tape_beige: "rgba(232, 218, 192, 0.88)",
        tape_yellow_grid: "rgba(248, 234, 168, 0.88)",
        tape_kraft: "rgba(216, 184, 142, 0.88)"
      };
      ctx.translate(0, -h / 2 + 2);
      ctx.rotate(-0.08);
      ctx.fillStyle = colorMap[pinType] || "rgba(238, 228, 202, 0.85)";
      ctx.fillRect(-38, -11, 76, 22);
      if (pinType === "tape_yellow_grid") {
        ctx.strokeStyle = "rgba(195, 168, 92, 0.45)";
        ctx.lineWidth = 1;
        for (let gx = -32; gx <= 32; gx += 10) {
          ctx.beginPath(); ctx.moveTo(gx, -11); ctx.lineTo(gx, 11); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(38, 0); ctx.stroke();
      } else if (pinType === "tape_dot") {
        ctx.fillStyle = "#5A544C";
        [-22, -6, 10, 24].forEach((dx) => {
          ctx.beginPath(); ctx.arc(dx, 0, 2.8, 0, Math.PI * 2); ctx.fill();
        });
      }
    } else if (pinType === "bow_red" || pinType === "bow_crimson") {
      ctx.translate(0, -h / 2 + 2);
      ctx.fillStyle = pinType === "bow_red" ? "#C82D3B" : "#9E2232";
      // Left & right ribbon loops
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-24, -18, -32, 10, 0, 4);
      ctx.bezierCurveTo(32, 10, 24, -18, 0, 0);
      ctx.fill();
      // Tails
      ctx.beginPath();
      ctx.moveTo(-4, 2); ctx.lineTo(-18, 22); ctx.lineTo(-8, 20); ctx.closePath();
      ctx.moveTo(4, 2); ctx.lineTo(18, 22); ctx.lineTo(8, 20); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#E44A58";
      ctx.beginPath(); ctx.arc(0, 1, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (pinType === "mini_blue_clip") {
      ctx.translate(0, -h / 2 - 4);
      ctx.fillStyle = "#B8D6F0";
      roundRectPath(ctx, -20, -14, 40, 22, 6);
      ctx.fill();
      ctx.strokeStyle = "#8BB4DA";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Tactile Photo Slot Renderer
  function drawPhotoSlot(ctx, slot, img, slotState, texts, isSelected, isHovered, showSelection) {
    const { x, y, w, h, rot, frameStyle, pinAccessory } = slot;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rot || 0) * Math.PI / 180);

    if (frameStyle === "camera_vintage") {
      // Vintage Silver Digital Camera wrapping around LCD slot (w x h)
      const bodyW = w + 76;
      const bodyH = h + 62;
      const bx = -bodyW / 2 - 14;
      const by = -bodyH / 2 - 4;

      // Top shutter button & dial
      ctx.fillStyle = "#B8BDC4";
      roundRectPath(ctx, bx + bodyW * 0.66, by - 10, 44, 14, 5);
      ctx.fill();
      ctx.fillStyle = "#DCE1E7";
      roundRectPath(ctx, bx + bodyW * 0.16, by - 7, 34, 10, 4);
      ctx.fill();

      // Main silver brushed chassis
      ctx.save();
      ctx.shadowColor = "rgba(18, 24, 38, 0.36)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 12;
      const camGrad = ctx.createLinearGradient(bx, by, bx + bodyW, by + bodyH);
      camGrad.addColorStop(0, "#EBEEF2");
      camGrad.addColorStop(0.45, "#C7CCD3");
      camGrad.addColorStop(1, "#9BA1AA");
      ctx.fillStyle = camGrad;
      roundRectPath(ctx, bx, by, bodyW, bodyH, 24);
      ctx.fill();
      ctx.restore();

      // Outer metallic highlight trim
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, bx + 2, by + 2, bodyW - 4, bodyH - 4, 22);
      ctx.stroke();

      // Right grip & control buttons
      const gripX = bx + bodyW - 46;
      ctx.fillStyle = "rgba(70, 74, 80, 0.18)";
      roundRectPath(ctx, gripX, by + 26, 32, bodyH - 52, 12);
      ctx.fill();
      ctx.fillStyle = "#5D6269";
      ctx.beginPath(); ctx.arc(gripX + 16, by + 54, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gripX + 16, by + 98, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#D4D9DF";
      ctx.beginPath(); ctx.arc(gripX + 16, by + 98, 5, 0, Math.PI * 2); ctx.fill();

      // Black screen bezel
      const sx = -w / 2 - 12;
      const sy = -h / 2;
      ctx.fillStyle = "#202327";
      roundRectPath(ctx, sx - 8, sy - 8, w + 16, h + 16, 10);
      ctx.fill();

      // Photo inside LCD
      ctx.save();
      roundRectPath(ctx, sx, sy, w, h, 5);
      ctx.clip();
      drawCoverImage(ctx, img, sx, sy, w, h, slotState);
      // Subtle glass screen reflection
      const gloss = ctx.createLinearGradient(sx, sy, sx + w * 0.65, sy + h);
      gloss.addColorStop(0, "rgba(255,255,255,0.16)");
      gloss.addColorStop(0.4, "rgba(255,255,255,0.03)");
      gloss.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gloss;
      ctx.fillRect(sx, sy, w, h);
      ctx.restore();

      // Left strap eyelet + cord + pastel pink 3D star charm + pearl!
      const lugX = bx - 4;
      const lugY = by + 52;
      ctx.strokeStyle = "#8B919A";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(lugX, lugY, 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "#5C4E48";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(lugX - 4, lugY + 6);
      ctx.bezierCurveTo(lugX - 24, lugY + 42, lugX - 18, lugY + 95, lugX - 6, lugY + 128);
      ctx.stroke();

      // Pearl bead
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.2)";
      ctx.shadowBlur = 6;
      const pearlG = ctx.createRadialGradient(lugX - 20, lugY + 50, 2, lugX - 16, lugY + 54, 11);
      pearlG.addColorStop(0, "#FFFFFF");
      pearlG.addColorStop(1, "#D8CFC9");
      ctx.fillStyle = pearlG;
      ctx.beginPath(); ctx.arc(lugX - 16, lugY + 54, 10, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Glossy pastel pink star charm
      ctx.save();
      ctx.translate(lugX - 8, lugY + 114);
      ctx.rotate(-0.2);
      ctx.shadowColor = "rgba(180, 60, 100, 0.28)";
      ctx.shadowBlur = 10;
      const starG = ctx.createLinearGradient(-22, -22, 22, 22);
      starG.addColorStop(0, "#FFD4E2");
      starG.addColorStop(1, "#EF8EA8");
      ctx.fillStyle = starG;
      drawStar(ctx, 0, 0, 5, 24, 11);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

    } else if (frameStyle === "film_cell") {
      // Photo aperture inside Nov film strip (backdrop draws strip + sprockets)
      ctx.save();
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 3);
      ctx.clip();
      drawCoverImage(ctx, img, -w / 2, -h / 2, w, h, slotState);
      ctx.restore();

    } else if (frameStyle === "wood_window") {
      // Sage-green carved wooden window frame
      const fw = w;
      const fh = h;
      ctx.save();
      ctx.shadowColor = "rgba(18, 32, 16, 0.30)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      const wg = ctx.createLinearGradient(-fw / 2, -fh / 2, fw / 2, fh / 2);
      wg.addColorStop(0, "#97BE78");
      wg.addColorStop(1, "#729855");
      ctx.fillStyle = wg;
      roundRectPath(ctx, -fw / 2, -fh / 2, fw, fh, 10);
      ctx.fill();
      ctx.restore();

      // Molded inner groove
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -fw / 2 + 8, -fh / 2 + 8, fw - 16, fh - 16, 6);
      ctx.stroke();

      // Mini header strip
      ctx.fillStyle = "rgba(255, 250, 236, 0.88)";
      roundRectPath(ctx, -fw / 2 + 28, -fh / 2 + 12, fw - 56, 22, 4);
      ctx.fill();
      ctx.fillStyle = "#4A6638";
      ctx.font = `italic 600 13px "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("thank my stars", 0, -fh / 2 + 23);

      // Inner white mat & photo
      const padX = 22;
      const padTop = 44;
      const padBot = 28;
      const iw = fw - padX * 2;
      const ih = fh - padTop - padBot;
      ctx.fillStyle = "#FAF8F2";
      ctx.fillRect(-iw / 2 - 4, -fh / 2 + padTop - 4, iw + 8, ih + 8);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-iw / 2, -fh / 2 + padTop, iw, ih);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -fh / 2 + padTop, iw, ih, slotState);
      ctx.restore();

    } else if (frameStyle === "red_gingham") {
      // Woven red & cream gingham plaid frame
      ctx.save();
      ctx.shadowColor = "rgba(40, 10, 18, 0.28)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      ctx.fillStyle = "#FBF5EE";
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.clip();
      const stripe = 16;
      ctx.fillStyle = "rgba(196, 46, 59, 0.45)";
      for (let gx = -w / 2; gx < w / 2; gx += stripe * 2) {
        ctx.fillRect(gx, -h / 2, stripe, h);
      }
      for (let gy = -h / 2; gy < h / 2; gy += stripe * 2) {
        ctx.fillRect(-w / 2, gy, w, stripe);
      }
      ctx.restore();

      const iw = w - 34;
      const ih = h - 42;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-iw / 2 - 4, -h / 2 + 16 - 4, iw + 8, ih + 8);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-iw / 2, -h / 2 + 16, iw, ih);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -h / 2 + 16, iw, ih, slotState);
      ctx.restore();

    } else if (frameStyle === "brown_check") {
      // Warm cocoa & cream checkered frame
      ctx.save();
      ctx.shadowColor = "rgba(38, 22, 10, 0.28)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = "#EFE2D1";
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.clip();
      const sq = 18;
      for (let gy = -h / 2, r = 0; gy < h / 2; gy += sq, r++) {
        for (let gx = -w / 2, c = 0; gx < w / 2; gx += sq, c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = "#9C6E4F";
            ctx.fillRect(gx, gy, sq, sq);
          }
        }
      }
      ctx.restore();

      const iw = w - 30;
      const ih = h - 46;
      ctx.fillStyle = "#FCF9F4";
      ctx.fillRect(-iw / 2 - 3, -h / 2 + 16 - 3, iw + 6, ih + 6);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-iw / 2, -h / 2 + 16, iw, ih);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -h / 2 + 16, iw, ih, slotState);
      ctx.restore();

    } else if (frameStyle === "red_polka") {
      ctx.save();
      ctx.shadowColor = "rgba(42, 10, 14, 0.28)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = "#C63742";
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 10);
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 10);
      ctx.clip();
      ctx.fillStyle = "#FFF8F2";
      for (let gy = -h / 2 + 12; gy < h / 2; gy += 28) {
        for (let gx = -w / 2 + 14; gx < w / 2; gx += 28) {
          ctx.beginPath();
          ctx.arc(gx + (Math.round(gy) % 2 === 0 ? 0 : 12), gy, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      const iw = w - 28;
      const ih = h - 48;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-iw / 2 - 4, -h / 2 + 14 - 4, iw + 8, ih + 8);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-iw / 2, -h / 2 + 14, iw, ih);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -h / 2 + 14, iw, ih, slotState);
      ctx.restore();

    } else if (frameStyle === "cloud_lace") {
      // Scalloped icy-blue cloud/lace Polaroid border
      ctx.save();
      ctx.shadowColor = "rgba(18, 36, 60, 0.26)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      ctx.fillStyle = "#DCEBF8";
      roundRectPath(ctx, -w / 2, -h / 2, w, h, 18);
      ctx.fill();
      // Scalloped edge bumps
      const step = 18;
      for (let sx = -w / 2 + 12; sx <= w / 2 - 12; sx += step) {
        ctx.beginPath(); ctx.arc(sx, -h / 2, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(sx, h / 2, 10, 0, Math.PI * 2); ctx.fill();
      }
      for (let sy = -h / 2 + 12; sy <= h / 2 - 12; sy += step) {
        ctx.beginPath(); ctx.arc(-w / 2, sy, 10, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(w / 2, sy, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      const iw = w - 34;
      const ih = h - 54;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, -iw / 2 - 4, -h / 2 + 16 - 4, iw + 8, ih + 8, 6);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.rect(-iw / 2, -h / 2 + 16, iw, ih);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -h / 2 + 16, iw, ih, slotState);
      ctx.restore();

    } else if (frameStyle === "arch_cutout") {
      // Creamy arched window cutout card
      ctx.save();
      ctx.shadowColor = "rgba(18, 42, 70, 0.24)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 9;
      ctx.fillStyle = "#FCFBF7";
      archPath(ctx, -w / 2, -h / 2, w, h, 14);
      ctx.fill();
      ctx.restore();

      const iw = w - 22;
      const ih = h - 24;
      ctx.save();
      archPath(ctx, -iw / 2, -ih / 2, iw, ih, 8);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -ih / 2, iw, ih, slotState);
      ctx.restore();

    } else if (frameStyle === "yellow_sticky_polaroid") {
      // Pastel yellow grid sticky note backing + crisp white Polaroid
      ctx.save();
      ctx.rotate(0.06);
      ctx.shadowColor = "rgba(30, 26, 14, 0.22)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#FFF4A8";
      roundRectPath(ctx, -w / 2 - 18, -h / 2 - 12, w + 48, h + 46, 6);
      ctx.fill();
      ctx.restore();

      // Grid lines on yellow sticky
      ctx.save();
      ctx.rotate(0.06);
      ctx.strokeStyle = "rgba(205, 186, 92, 0.35)";
      ctx.lineWidth = 1;
      for (let gx = -w / 2 - 8; gx < w / 2 + 24; gx += 18) {
        ctx.beginPath(); ctx.moveTo(gx, -h / 2 - 10); ctx.lineTo(gx, h / 2 + 32); ctx.stroke();
      }
      for (let gy = -h / 2; gy < h / 2 + 30; gy += 18) {
        ctx.beginPath(); ctx.moveTo(-w / 2 - 16, gy); ctx.lineTo(w / 2 + 28, gy); ctx.stroke();
      }
      // Handwritten sticky labels
      ctx.fillStyle = "#484438";
      ctx.font = `600 17px "Segoe Print", "STXingkai", cursive`;
      ctx.textAlign = "left";
      ctx.fillText(getTextFromArg(texts, "stickyNote", "Today is..."), -w / 2 + 2, h / 2 + 23);
      ctx.fillStyle = "#4E7BB8";
      ctx.font = `700 18px "Segoe Print", cursive`;
      ctx.fillText(getTextFromArg(texts, "tagText", "#2026"), w / 2 - 58, h / 2 + 23);
      ctx.restore();

      // Front Polaroid
      drawStandardPolaroid(ctx, w, h, img, slotState, "#FFFFFF");

    } else if (frameStyle === "kraft_note") {
      // Kraft paper backing + Polaroid + "Your Lucky Day!"
      ctx.save();
      ctx.shadowColor = "rgba(28, 18, 10, 0.25)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#DFC8A6";
      roundRectPath(ctx, -w / 2 - 8, -h / 2 - 8, w + 16, h + 46, 8);
      ctx.fill();
      ctx.restore();

      const iw = w - 22;
      const ih = h - 22;
      ctx.save();
      roundRectPath(ctx, -iw / 2, -h / 2 + 4, iw, ih, 4);
      ctx.clip();
      drawCoverImage(ctx, img, -iw / 2, -h / 2 + 4, iw, ih, slotState);
      ctx.restore();

      ctx.fillStyle = "#4E3A28";
      ctx.font = `600 17px "Segoe Print", "Kaiti SC", cursive`;
      ctx.textAlign = "center";
      ctx.fillText(getTextFromArg(texts, "luckyNote", "Your Lucky Day!"), 0, h / 2 + 18);

    } else {
      // Classic Polaroid, Pink Polaroid, Lavender Polaroid
      const bgMap = {
        pink_polaroid: "#F9D6DF",
        lavender_polaroid: "#DFD7F4",
        polaroid: "#FFFFFF"
      };
      drawStandardPolaroid(ctx, w, h, img, slotState, bgMap[frameStyle] || "#FFFFFF");
    }

    // Pin accessory
    drawPinAccessory(ctx, pinAccessory, w, h);

    // Interactive preview selection outline (never rendered in export!)
    if (showSelection && (isSelected || isHovered)) {
      ctx.save();
      ctx.strokeStyle = isSelected ? "#D94F30" : "rgba(217, 79, 48, 0.55)";
      ctx.lineWidth = isSelected ? 4 : 2.5;
      ctx.setLineDash(isSelected ? [] : [8, 6]);
      roundRectPath(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 8);
      ctx.stroke();

      if (isSelected) {
        ctx.fillStyle = "#D94F30";
        roundRectPath(ctx, -w / 2 - 4, -h / 2 - 34, Math.min(w + 8, 178), 26, 13);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `600 13px "Segoe UI", "PingFang SC", sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(slot.name.slice(0, 11), -w / 2 + 8, -h / 2 - 21);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function getTextFromArg(texts, key, fallback) {
    if (texts && typeof texts[key] === "string" && texts[key].length > 0) return texts[key];
    return fallback;
  }

  function drawStandardPolaroid(ctx, w, h, img, slotState, cardColor) {
    ctx.save();
    ctx.shadowColor = "rgba(18, 16, 14, 0.25)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 9;
    ctx.fillStyle = cardColor || "#FFFFFF";
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(0, 0, 0, 0.05)";
    ctx.lineWidth = 1;
    roundRectPath(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.stroke();

    const padSide = Math.round(w * 0.065);
    const padTop = Math.round(w * 0.065);
    const padBot = Math.round(h * 0.175);
    const iw = w - padSide * 2;
    const ih = h - padTop - padBot;

    ctx.save();
    ctx.beginPath();
    ctx.rect(-iw / 2, -h / 2 + padTop, iw, ih);
    ctx.clip();
    drawCoverImage(ctx, img, -iw / 2, -h / 2 + padTop, iw, ih, slotState);
    ctx.restore();

    // Subtle recessed inner hairline around photo
    ctx.strokeStyle = "rgba(0, 0, 0, 0.08)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-iw / 2, -h / 2 + padTop, iw, ih);
  }

  // Card-specific signature backdrops (drawn behind slots, over calendars)
  function drawPreSlotDecorations(ctx, tpl, texts) {
    const decs = tpl.decorations || [];

    if (decs.includes("yellow_polka_backing")) {
      // Card 5: Sunny yellow polka-dot scrapbook paper backing behind June & July photos
      ctx.save();
      ctx.translate(495, 650);
      ctx.rotate(-0.08);
      ctx.shadowColor = "rgba(18, 42, 70, 0.2)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#FBE284";
      roundRectPath(ctx, -185, -310, 370, 480, 12);
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = "#FFF9D8";
      for (let py = -300; py < 180; py += 36) {
        for (let px = -175; px < 190; px += 36) {
          ctx.beginPath();
          ctx.arc(px + ((Math.round(py / 36) % 2) ? 18 : 0), py, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    if (decs.includes("film_strip_nov_backdrop")) {
      // Card 8: Vertical 35mm film strip holding nov_film_1/2/3
      ctx.save();
      ctx.translate(223, 616);
      ctx.rotate(-6 * Math.PI / 180);
      ctx.shadowColor = "rgba(22, 16, 10, 0.34)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 10;
      ctx.fillStyle = "#EFE6D8";
      roundRectPath(ctx, -108, -304, 216, 618, 8);
      ctx.fill();
      ctx.restore();

      // Sprocket holes along both vertical edges
      ctx.save();
      ctx.translate(223, 616);
      ctx.rotate(-6 * Math.PI / 180);
      ctx.fillStyle = "#2E2822";
      for (let sy = -292; sy <= 284; sy += 24) {
        roundRectPath(ctx, -100, sy, 10, 14, 2.5); ctx.fill();
        roundRectPath(ctx, 90, sy, 10, 14, 2.5); ctx.fill();
      }
      // Subtle frame borders
      ctx.strokeStyle = "rgba(60, 48, 36, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-84, -274, 168, 168);
      ctx.strokeRect(-84, -91, 168, 168);
      ctx.strokeRect(-84, 92, 168, 168);

      // Footer script inside film strip
      ctx.fillStyle = "#5B4A3A";
      ctx.font = `italic 600 15px "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.fillText(texts.filmFooter || "Keep the moment", 0, 294);
      ctx.restore();
    }

    if (decs.includes("folder_tabs_3")) {
      // Card 6: Right-edge 3 colorful binder divider tabs (Daily, Holiday, Album)
      const tabs = [
        { y: 690, color: "#7AA4D8", label: "Daily" },
        { y: 765, color: "#F2C96B", label: "Holiday" },
        { y: 840, color: "#F08C99", label: "Album" }
      ];
      for (const tab of tabs) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.18)";
        ctx.shadowBlur = 10;
        ctx.fillStyle = tab.color;
        roundRectPath(ctx, 792, tab.y, 118, 54, { tl: 12, tr: 0, br: 0, bl: 12 });
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 16px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tab.label, 845, tab.y + 27);
        ctx.restore();
      }
    }
  }

  // Card-specific foreground stickers, widgets & hand-lettered captions
  function drawPostSlotDecorations(ctx, tpl, texts, state) {
    const decs = tpl.decorations || [];

    // Card 1: January
    if (decs.includes("puffy_stars_blue")) {
      const stars = [
        { x: 205, y: 124, r: 28, c: "#DDE8F6", rot: -0.2 },
        { x: 750, y: 128, r: 26, c: "#E8EFFA", rot: 0.25 },
        { x: 670, y: 878, r: 34, c: "#E8EFFA", rot: -0.15 }
      ];
      for (const s of stars) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.shadowColor = "rgba(35, 58, 92, 0.22)";
        ctx.shadowBlur = 12;
        const sg = ctx.createRadialGradient(-s.r * 0.2, -s.r * 0.2, 2, 0, 0, s.r);
        sg.addColorStop(0, "#FFFFFF");
        sg.addColorStop(1, s.c);
        ctx.fillStyle = sg;
        drawStar(ctx, 0, 0, 5, s.r, s.r * 0.52);
        ctx.fill();
        ctx.restore();
      }
    }

    if (decs.includes("top_right_bubble")) {
      ctx.save();
      ctx.translate(715, 76);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 88, 34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.font = `italic 500 17px "Segoe Print", "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.bubbleText || "snowy season", 0, 0);
      ctx.restore();
    }

    if (decs.includes("snowflakes")) {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      const flakes = [
        [90,180,3],[140,80,4],[820,240,3.5],[70,620,4],[835,720,3],[120,1040,4],[780,1060,3.5],[310,60,2.5],[600,45,3]
      ];
      for (const [fx, fy, fr] of flakes) {
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
      }
      // Bottom cursive caption
      ctx.shadowColor = "rgba(18, 32, 58, 0.45)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `italic 600 32px "Segoe Print", "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.fillText(texts.captionMain || "A Snowy Season", 450, 1085);
      ctx.restore();
    }

    // Card 2: February
    if (decs.includes("fav_pill")) {
      // Top-left handwritten "每个瞬间..."
      ctx.save();
      ctx.fillStyle = "#FFF7FA";
      ctx.shadowColor = "rgba(40, 10, 26, 0.45)";
      ctx.shadowBlur = 8;
      ctx.font = `600 28px "STXingkai", "STKaiti", "Segoe Print", cursive`;
      ctx.textAlign = "left";
      ctx.fillText(texts.captionMain || "每个瞬间...", 95, 84);
      ctx.restore();

      // Top-right "Add to favorites" pill
      ctx.save();
      ctx.translate(712, 134);
      ctx.shadowColor = "rgba(0,0,0,0.22)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#FFFFFF";
      roundRectPath(ctx, -108, -22, 216, 44, 22);
      ctx.fill();
      ctx.fillStyle = "#322A2D";
      ctx.font = `600 16px "Segoe UI", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.favText || "Add to favorites", -86, 1);
      ctx.fillStyle = "#E04A65";
      drawHeart(ctx, 80, 1, 16);
      ctx.fill();
      ctx.restore();
    }

    if (decs.includes("voice_memo_widget")) {
      // Bottom-left voice waveform widget
      ctx.save();
      ctx.translate(215, 962);
      ctx.shadowColor = "rgba(25, 10, 18, 0.25)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(255, 250, 252, 0.96)";
      roundRectPath(ctx, -155, -34, 310, 68, 34);
      ctx.fill();

      // Play triangle
      ctx.fillStyle = "#383034";
      ctx.beginPath();
      ctx.moveTo(-125, -11); ctx.lineTo(-105, 0); ctx.lineTo(-125, 11); ctx.closePath();
      ctx.fill();

      // Sound wave bars
      const bars = [8, 16, 26, 14, 22, 30, 18, 10, 24, 28, 14, 20, 12, 18, 8];
      for (let i = 0; i < bars.length; i++) {
        ctx.fillStyle = i < 9 ? "#D95F7A" : "#CBC2C6";
        roundRectPath(ctx, -88 + i * 11, -bars[i] / 2, 5, bars[i], 2.5);
        ctx.fill();
      }
      ctx.fillStyle = "#6F6468";
      ctx.font = `600 15px "Segoe UI", sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.voiceDuration || "0:12", 136, 1);

      // Tiny red heart badge on corner
      ctx.fillStyle = "#E04A65";
      drawHeart(ctx, 134, -30, 20);
      ctx.fill();
      ctx.restore();

      // Speech bubble sticker between photos
      ctx.save();
      ctx.translate(455, 594);
      ctx.rotate(-0.04);
      ctx.shadowColor = "rgba(0,0,0,0.18)";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#FFF8FA";
      roundRectPath(ctx, -84, -22, 168, 44, 22);
      ctx.fill();
      ctx.fillStyle = "#B83B56";
      ctx.font = `600 17px "STKaiti", "PingFang SC", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.bubbleText || "愿你永远开心", 0, 1);
      ctx.restore();
    }

    if (decs.includes("coffee_flower_stickers")) {
      // Cute flower sticker bottom-center
      ctx.save();
      ctx.translate(585, 955);
      ctx.fillStyle = "#F5A4BA";
      for (let a = 0; a < 6; a++) {
        const ang = (a * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 14, Math.sin(ang) * 14, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#FCE38A";
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Card 3: March
    if (decs.includes("music_note_wave")) {
      ctx.save();
      ctx.shadowColor = "rgba(18, 36, 18, 0.45)";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#FFFDF8";
      ctx.font = `600 28px "STKaiti", "STXingkai", "PingFang SC", serif`;
      ctx.textAlign = "right";
      ctx.fillText(texts.captionMain || "「收集春日碎片」", 830, 82);
      // Musical staff waves
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(620, 108);
      ctx.bezierCurveTo(680, 90, 740, 128, 820, 102);
      ctx.stroke();
      ctx.restore();
    }

    if (decs.includes("cat_doodle")) {
      // Minimalist cute hand-drawn cat face doodle peeking above wood window
      ctx.save();
      ctx.translate(328, 502);
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#33302C";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-26, 14);
      ctx.lineTo(-22, -14);
      ctx.lineTo(-8, -2);
      ctx.lineTo(8, -2);
      ctx.lineTo(22, -14);
      ctx.lineTo(26, 14);
      ctx.quadraticCurveTo(0, 24, -26, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Eyes & whiskers
      ctx.fillStyle = "#33302C";
      ctx.beginPath(); ctx.arc(-9, 6, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(9, 6, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 10, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (decs.includes("paw_diary_card")) {
      // Bottom-right cute paw diary card
      ctx.save();
      ctx.translate(585, 836);
      ctx.shadowColor = "rgba(18, 36, 18, 0.22)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      roundRectPath(ctx, -180, -68, 360, 136, 18);
      ctx.fill();

      // Header row with label & 4 paw/heart icons
      ctx.fillStyle = "#88A86C";
      roundRectPath(ctx, -158, -48, 86, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `600 13px "PingFang SC", "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.diaryLabel || "春日手帐", -115, -35);

      // Divider
      ctx.strokeStyle = "rgba(0,0,0,0.07)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-158, -10); ctx.lineTo(158, -10); ctx.stroke();

      // Diary text
      ctx.fillStyle = "#3E433B";
      ctx.font = `500 18px "STKaiti", "PingFang SC", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(texts.diaryNote || "风里有花香，日子慢慢发光", -155, 26);
      ctx.restore();
    }

    if (decs.includes("reaction_bar_5")) {
      // Bottom frosted glass 5-icon reaction pill
      ctx.save();
      ctx.translate(310, 1020);
      ctx.shadowColor = "rgba(0,0,0,0.22)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(248, 250, 245, 0.72)";
      roundRectPath(ctx, -205, -28, 410, 56, 28);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const colors = ["#E47284", "#F4B459", "#8EC375", "#76B4DC", "#B695D8"];
      for (let i = 0; i < 5; i++) {
        const ix = -140 + i * 70;
        ctx.fillStyle = colors[i];
        ctx.beginPath(); ctx.arc(ix, 0, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        if (i === 0) {
          drawHeart(ctx, ix, 1, 13); ctx.fill();
        } else {
          drawStar(ctx, ix, 0, 5, 8, 4); ctx.fill();
        }
      }
      ctx.restore();
    }

    // Card 4: April & May
    if (decs.includes("blue_ruled_slip")) {
      // Sky-blue ruled memo slip on left
      ctx.save();
      ctx.translate(160, 442);
      ctx.rotate(-0.07);
      ctx.shadowColor = "rgba(28, 18, 28, 0.22)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#CFE2F8";
      roundRectPath(ctx, -95, -82, 190, 164, 6);
      ctx.fill();
      // Ruled lines
      ctx.strokeStyle = "rgba(110, 148, 198, 0.45)";
      ctx.lineWidth = 1.2;
      for (let ly = -44; ly <= 64; ly += 28) {
        ctx.beginPath(); ctx.moveTo(-80, ly); ctx.lineTo(80, ly); ctx.stroke();
      }
      ctx.fillStyle = "#334866";
      ctx.font = `600 20px "STKaiti", "PingFang SC", cursive`;
      ctx.textAlign = "left";
      const lines = (texts.memoNote || "那样\n肆无忌惮的时光\n值得怀念").split("\n");
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, -76, -54 + idx * 32);
      });
      ctx.restore();
    }

    if (decs.includes("life_is_short_tape")) {
      ctx.save();
      ctx.translate(450, 1086);
      ctx.fillStyle = "#95BBE6";
      roundRectPath(ctx, -110, -20, 220, 40, 6);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 18px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.tapeBottom || "LIFE IS SHORT", 0, 1);
      ctx.restore();
    }

    // Card 5: June & July
    if (decs.includes("loading_battery")) {
      // "Loading 80%" battery pill top right
      ctx.save();
      ctx.translate(720, 298);
      ctx.shadowColor = "rgba(15, 42, 70, 0.2)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      roundRectPath(ctx, -78, -28, 156, 56, 14);
      ctx.fill();
      ctx.fillStyle = "#304860";
      ctx.font = `600 14px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(`${texts.loadingText || "Loading"} 80%`, 0, -10);
      // Battery bar
      ctx.strokeStyle = "#304860";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -56, 2, 104, 16, 4);
      ctx.stroke();
      ctx.fillStyle = "#6BB6E8";
      roundRectPath(ctx, -52, 5, 80, 10, 2);
      ctx.fill();
      ctx.fillStyle = "#304860";
      ctx.fillRect(50, 6, 5, 8);
      ctx.restore();
    }

    if (decs.includes("seagull_wave_doodles")) {
      // Bottom "plog" + wavy sea doodle + clock sticker
      ctx.save();
      ctx.fillStyle = "#FFFFFF";
      ctx.shadowColor = "rgba(18, 42, 70, 0.35)";
      ctx.shadowBlur = 8;
      ctx.font = `italic 700 28px "Segoe Print", cursive`;
      ctx.textAlign = "center";
      ctx.fillText(texts.captionMain || "plog", 500, 1085);

      ctx.font = `600 18px "Segoe Print", cursive`;
      ctx.fillStyle = "#FFF9D8";
      ctx.fillText(texts.waveLabel || "Summer Breeze", 280, 1085);

      // Round clock sticker bottom-right
      ctx.translate(755, 1020);
      ctx.fillStyle = "#FAF6EA";
      ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#7D8B99";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#384654";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -18); ctx.moveTo(0, 0); ctx.lineTo(14, 6); ctx.stroke();
      ctx.restore();
    }

    // Card 6: August & September
    if (decs.includes("dymo_tape")) {
      // Black embossed Dymo tape: HAVE A NICE DAY
      ctx.save();
      ctx.translate(152, 466);
      ctx.rotate(-0.08);
      ctx.shadowColor = "rgba(0,0,0,0.28)";
      ctx.shadowBlur = 8;
      const lines = ["HAVE", "A", "NICE", "DAY"];
      const customLines = (texts.dymoText || "HAVE A NICE DAY").split(/\s+/);
      const words = customLines.length >= 2 ? customLines.slice(0, 4) : lines;
      words.forEach((wText, idx) => {
        const yOff = idx * 32;
        const tw = Math.max(54, wText.length * 14 + 20);
        ctx.fillStyle = "#1E1D1B";
        roundRectPath(ctx, -tw / 2, yOff - 13, tw, 26, 3);
        ctx.fill();
        ctx.fillStyle = "#F5F2EB";
        ctx.font = `700 15px "Courier New", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(wText, 0, yOff + 1);
      });
      ctx.restore();

      // "GOOD DAY!" speech sticker top-right
      ctx.save();
      ctx.translate(772, 268);
      ctx.rotate(0.08);
      ctx.shadowColor = "rgba(0,0,0,0.18)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#FFFDF8";
      roundRectPath(ctx, -62, -38, 124, 76, 16);
      ctx.fill();
      ctx.fillStyle = "#483E36";
      ctx.font = `700 20px "Segoe Print", cursive`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const gLines = (texts.stickerGood || "GOOD\nDAY!").split("\n");
      gLines.forEach((gl, idx) => ctx.fillText(gl, 0, -12 + idx * 26));
      ctx.restore();
    }

    if (decs.includes("music_player_widget")) {
      // Bottom-right retro mini music player card
      const px = 678, py = 1022;
      ctx.save();
      ctx.translate(px, py);
      ctx.shadowColor = "rgba(25, 18, 12, 0.28)";
      ctx.shadowBlur = 20;
      ctx.fillStyle = "rgba(252, 250, 245, 0.96)";
      roundRectPath(ctx, -182, -88, 364, 176, 18);
      ctx.fill();

      // Mini album cover thumbnail (reuses sep_2 photo!)
      const sep2Slot = tpl.slots.find((s) => s.id === "sep_2");
      const sep2State = getSlotState(state, tpl.id, "sep_2");
      const albumImg = getCachedImage(sep2State.customSrc || (sep2Slot && YC.DEMO_PHOTOS[sep2Slot.demoKey]));
      ctx.save();
      roundRectPath(ctx, -162, -68, 72, 72, 10);
      ctx.clip();
      drawCoverImage(ctx, albumImg, -162, -68, 72, 72, sep2State);
      ctx.restore();

      // Track title & artist
      ctx.fillStyle = "#24211E";
      ctx.font = `700 21px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText((texts.songTitle || "去见九月风").slice(0, 12), -76, -42);
      ctx.fillStyle = "#7D766F";
      ctx.font = `500 14px "PingFang SC", "Segoe UI", sans-serif`;
      ctx.fillText((texts.songArtist || "夏日限定 · 单曲循环").slice(0, 18), -76, -14);

      // Progress bar
      ctx.fillStyle = "#E4DFD6";
      roundRectPath(ctx, -162, 20, 324, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = "#7E6BC4";
      roundRectPath(ctx, -162, 20, 205, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = "#5B4A9E";
      ctx.beginPath(); ctx.arc(43, 22.5, 6, 0, Math.PI * 2); ctx.fill();

      // Playback controls
      ctx.fillStyle = "#332E2A";
      // Prev
      ctx.beginPath(); ctx.moveTo(-48, 44); ctx.lineTo(-64, 54); ctx.lineTo(-48, 64); ctx.closePath(); ctx.fill();
      // Pause bars
      roundRectPath(ctx, -9, 41, 6, 26, 2); ctx.fill();
      roundRectPath(ctx, 3, 41, 6, 26, 2); ctx.fill();
      // Next
      ctx.beginPath(); ctx.moveTo(48, 44); ctx.lineTo(64, 54); ctx.lineTo(48, 64); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Card 7: October
    if (decs.includes("pink_daily_badge")) {
      // Top-right "Hello Autumn~" script
      ctx.save();
      ctx.fillStyle = "#FDF8EE";
      ctx.shadowColor = "rgba(28, 18, 8, 0.45)";
      ctx.shadowBlur = 8;
      ctx.font = `italic 600 28px "Segoe Print", "Georgia", serif`;
      ctx.textAlign = "right";
      ctx.fillText(texts.captionMain || "Hello Autumn~", 820, 96);
      ctx.restore();

      // Pink scalloped daily badge bottom-center
      ctx.save();
      ctx.translate(480, 940);
      ctx.rotate(-0.08);
      ctx.shadowColor = "rgba(40, 20, 14, 0.25)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#F59AAD";
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const ang = (i * Math.PI * 2) / 14;
        ctx.arc(Math.cos(ang) * 44, Math.sin(ang) * 44, 15, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#483C38";
      ctx.font = `700 20px "Segoe Print", cursive`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.badgeMain || "my daily", 0, -8);
      ctx.font = `600 15px "PingFang SC", sans-serif`;
      ctx.fillText(texts.badgeSub || "(日常)", 0, 16);
      ctx.restore();
    }

    if (decs.includes("star_divider")) {
      // Bottom starry divider + scattered autumn leaves
      ctx.save();
      ctx.strokeStyle = "rgba(255, 245, 225, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(220, 1080); ctx.lineTo(426, 1080);
      ctx.moveTo(474, 1080); ctx.lineTo(680, 1080);
      ctx.stroke();
      ctx.fillStyle = "#FFF5E0";
      drawStar(ctx, 450, 1080, 4, 11, 4);
      ctx.fill();

      // Maple leaf accents
      const leaves = [[115, 360, "#D97C3A", -0.4], [810, 620, "#E0A444", 0.5], [140, 995, "#C86232", 0.25]];
      for (const [lx, ly, lc, lr] of leaves) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(lr);
        ctx.fillStyle = lc;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Card 8: November
    if (decs.includes("coffee_bear_doodles")) {
      // Vertical "秋分" top-right
      ctx.save();
      ctx.fillStyle = "#FFF8EE";
      ctx.shadowColor = "rgba(20, 14, 8, 0.5)";
      ctx.shadowBlur = 10;
      ctx.font = `600 32px "STXingkai", "STKaiti", serif`;
      ctx.textAlign = "center";
      const chars = (texts.verticalTitle || "秋分").split("");
      chars.forEach((ch, idx) => ctx.fillText(ch, 780, 82 + idx * 38));
      ctx.restore();

      // Kraft scalloped tape "Have a nice day."
      ctx.save();
      ctx.translate(495, 290);
      ctx.rotate(-0.08);
      ctx.shadowColor = "rgba(0,0,0,0.2)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#D6B58B";
      roundRectPath(ctx, -96, -24, 192, 48, 22);
      ctx.fill();
      ctx.fillStyle = "#3F2F21";
      ctx.font = `italic 600 17px "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.kraftTapeText || "Have a nice day.", 0, 1);
      ctx.restore();

      // Cute coffee mug & bear stickers
      ctx.save();
      ctx.translate(685, 515);
      ctx.fillStyle = "#8C5A3C";
      roundRectPath(ctx, -20, -14, 40, 32, 8);
      ctx.fill();
      ctx.strokeStyle = "#8C5A3C";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(22, 2, 9, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.fillStyle = "#EAD6BD";
      ctx.beginPath(); ctx.ellipse(0, -14, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (decs.includes("warm_quote_footer")) {
      ctx.save();
      ctx.fillStyle = "#FFF8EE";
      ctx.shadowColor = "rgba(18, 12, 6, 0.55)";
      ctx.shadowBlur = 10;
      ctx.font = `500 22px "STKaiti", "PingFang SC", serif`;
      ctx.textAlign = "right";
      const qLines = (texts.captionMain || "愿你在奔赴未来的路上，\n依然拥有随时出发的勇气和温柔。").split("\n");
      qLines.forEach((ql, idx) => ctx.fillText(ql, 825, 1020 + idx * 34));
      ctx.restore();
    }

    // Card 9: December
    if (decs.includes("winter_bubble")) {
      ctx.save();
      ctx.translate(218, 104);
      ctx.rotate(-0.08);
      ctx.shadowColor = "rgba(0,0,0,0.22)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(0, 0, 74, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#B8343E";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 66, 40, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#2E2B29";
      ctx.font = `italic 700 22px "Segoe Print", "Georgia", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const bLines = (texts.bubbleText || "Hello\nWinter").split("\n");
      bLines.forEach((bl, idx) => ctx.fillText(bl, 0, -11 + idx * 24));
      ctx.restore();
    }

    if (decs.includes("yellow_bye_tape")) {
      ctx.save();
      ctx.translate(736, 88);
      ctx.rotate(0.06);
      ctx.shadowColor = "rgba(0,0,0,0.2)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#FBE284";
      roundRectPath(ctx, -96, -24, 192, 48, 8);
      ctx.fill();
      ctx.fillStyle = "#3E3422";
      ctx.font = `700 20px "Segoe Print", "PingFang SC", cursive`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(texts.byeTapeText || "2026, Bye ✨", 0, 1);
      ctx.restore();
    }

    if (decs.includes("winter_blocks")) {
      // 6 tilted vintage letter blocks spelling W-I-N-T-E-R
      const chars = ((texts.blocksText || "WINTER") + "      ").slice(0, 6).split("");
      const rots = [-0.14, 0.1, -0.08, 0.12, -0.1, 0.08];
      chars.forEach((ch, idx) => {
        const bx = 250 + idx * 78;
        const by = 1030 + (idx % 2 === 0 ? -4 : 6);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rots[idx]);
        ctx.shadowColor = "rgba(18, 10, 10, 0.35)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#FDF9F0";
        roundRectPath(ctx, -28, -28, 56, 56, 8);
        ctx.fill();
        ctx.strokeStyle = "#E0D5C5";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#2A2422";
        ctx.font = `800 30px "Georgia", serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(ch.toUpperCase(), 0, 2);
        ctx.restore();
      });
    }

    if (decs.includes("festive_confetti")) {
      const dots = [
        [120, 310, "#F5B841", 7], [790, 310, "#E04A65", 8], [100, 640, "#6BB6E8", 6],
        [820, 520, "#92C878", 7], [130, 960, "#E04A65", 7], [780, 965, "#F5B841", 8],
        [450, 58, "#FFFFFF", 5], [320, 1120, "#6BB6E8", 6], [620, 1120, "#E04A65", 6]
      ];
      ctx.save();
      for (const [cx, cy, cc, cr] of dots) {
        ctx.fillStyle = cc;
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function renderCard(ctx, cardId, state, options) {
    const opts = options || {};
    const tpl = YC.getTemplateById(cardId);
    const scale = opts.scale || 1;
    const year = (state && state.year) || 2026;
    const showSelection = !!opts.showSelection;
    const selectedSlotId = opts.selectedSlotId || null;
    const hoveredSlotId = opts.hoveredSlotId || null;
    const showStickers = state && state.showStickers !== undefined ? state.showStickers : true;
    const grainAmount = state && typeof state.grain === "number" ? state.grain : 0.25;

    // Collect text values
    const texts = {};
    for (const tf of tpl.textFields || []) {
      texts[tf.key] = getTextValue(state, tpl, tf.key);
    }

    ctx.save();
    ctx.scale(scale, scale);

    // 1. Background Photo
    const bgState = getSlotState(state, tpl.id, "bg");
    const bgSrc = bgState.customSrc || YC.DEMO_PHOTOS[tpl.bgDemoKey];
    const bgImg = getCachedImage(bgSrc);
    drawCoverImage(ctx, bgImg, 0, 0, CARD_W, CARD_H, bgState);

    // Subtle atmospheric overlay tint so white calendars & text pop clearly
    if (tpl.bgOverlayTint) {
      ctx.fillStyle = tpl.bgOverlayTint;
      ctx.fillRect(0, 0, CARD_W, CARD_H);
    }

    if (showSelection && (selectedSlotId === "bg" || hoveredSlotId === "bg")) {
      ctx.save();
      ctx.strokeStyle = selectedSlotId === "bg" ? "#D94F30" : "rgba(217, 79, 48, 0.5)";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, CARD_W - 8, CARD_H - 8);
      ctx.restore();
    }

    // 2. Calendars
    for (const calSpec of tpl.calendars) {
      const hDay = getHighlightDay(state, tpl, calSpec.monthIndex);
      drawCalendar(ctx, calSpec, year, hDay, tpl.accentColor);
    }

    // 3. Top Binder Clip / Tape
    if (showStickers) {
      drawTopClip(ctx, tpl.clipType, tpl.clipX, tpl.clipY, texts);
      drawPreSlotDecorations(ctx, tpl, texts);
    }

    // 4. Photo Slots
    for (const slot of tpl.slots) {
      const slotState = getSlotState(state, tpl.id, slot.id);
      const src = slotState.customSrc || YC.DEMO_PHOTOS[slot.demoKey];
      const img = getCachedImage(src);
      drawPhotoSlot(
        ctx,
        slot,
        img,
        slotState,
        texts,
        selectedSlotId === slot.id,
        hoveredSlotId === slot.id,
        showSelection
      );
    }

    // 5. Post-slot foreground stickers & text captions
    if (showStickers) {
      drawPostSlotDecorations(ctx, tpl, texts, state);
    }

    // 6. Subtle tactile film grain overlay
    if (grainAmount > 0) {
      const pat = getGrainPattern(ctx);
      if (pat) {
        ctx.save();
        ctx.globalAlpha = grainAmount;
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, CARD_W, CARD_H);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function renderMasterGrid(canvas, state, options) {
    const opts = options || {};
    const cellScale = opts.cellScale || 1; // 1 => 2700x3600; 1.2 => 3240x4320
    const gutter = typeof opts.gutter === "number" ? opts.gutter : (state && typeof state.gridGutter === "number" ? state.gridGutter : 0);
    const cw = Math.round(CARD_W * cellScale);
    const ch = Math.round(CARD_H * cellScale);
    const totalW = cw * 3 + gutter * 4;
    const totalH = ch * 3 + gutter * 4;

    canvas.width = totalW;
    canvas.height = totalH;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FAF7F2";
    ctx.fillRect(0, 0, totalW, totalH);

    YC.TEMPLATES.forEach((tpl, idx) => {
      const row = Math.floor(idx / 3);
      const col = idx % 3;
      const dx = gutter + col * (cw + gutter);
      const dy = gutter + row * (ch + gutter);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.beginPath();
      ctx.rect(0, 0, cw, ch);
      ctx.clip();
      renderCard(ctx, tpl.id, state, { scale: cellScale, showSelection: false });
      ctx.restore();
    });
  }

  function hitTestSlot(cardId, logicalX, logicalY) {
    const tpl = YC.getTemplateById(cardId);
    // Check slots in reverse draw order (topmost first)
    for (let i = tpl.slots.length - 1; i >= 0; i--) {
      const s = tpl.slots[i];
      const dx = logicalX - s.x;
      const dy = logicalY - s.y;
      const rad = -(s.rot || 0) * Math.PI / 180;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      const pad = s.frameStyle === "camera_vintage" ? 28 : 6;
      if (Math.abs(lx) <= s.w / 2 + pad && Math.abs(ly) <= s.h / 2 + pad) {
        return s.id;
      }
    }
    return "bg";
  }

  YC.Renderer = {
    CARD_W,
    CARD_H,
    loadImage,
    ensureTemplateImagesLoaded,
    ensureAllImagesLoaded,
    renderCard,
    renderMasterGrid,
    hitTestSlot,
    getSlotState,
    getHighlightDay
  };
})(window.YearCollage);
