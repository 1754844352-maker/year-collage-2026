// Interactive Studio App: 9-Grid Showcase, Single-Card Editor, IndexedDB Autosave & Export
window.YearCollage = window.YearCollage || {};

(function (YC) {
  const DB_NAME = "YearCollageStudioDB";
  const DB_STORE = "projectState";
  const DB_KEY = "main_v1";

  const state = {
    year: 2026,
    exportScale: 1.5,
    exportFormat: "image/png",
    gridGutter: 0,
    grain: 0.25,
    showStickers: true,
    cards: {}
  };

  let viewMode = "grid"; // "grid" | "single"
  let activeCardId = "jan";
  let selectedSlotId = "jan_1";
  let hoveredSlotId = null;
  let pendingReplaceTarget = null; // { cardId, slotId }
  let pendingBatchTarget = null;   // cardId | "all"
  let saveTimer = null;
  let toastTimer = null;
  let dragState = null;
  let touchState = null;
  let lastExportPayload = null;

  const $ = (id) => document.getElementById(id);

  // IndexedDB Persistence
  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("No IndexedDB"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  async function loadSavedState() {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, "readonly");
        const req = tx.objectStore(DB_STORE).get(DB_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function persistStateNow() {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(JSON.parse(JSON.stringify(state)), DB_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = (e) => reject(e.target.error);
      });
      $("saveStatus").textContent = "已自动保存";
    } catch {
      $("saveStatus").textContent = "本地预览中";
    }
  }

  function scheduleSave() {
    $("saveStatus").textContent = "保存中...";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistStateNow, 350);
  }

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("is-hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("is-hidden"), 2600);
  }

  function ensureCardObj(cardId) {
    if (!state.cards[cardId]) state.cards[cardId] = {};
    if (!state.cards[cardId].slots) state.cards[cardId].slots = {};
    if (!state.cards[cardId].texts) state.cards[cardId].texts = {};
    if (!state.cards[cardId].highlightDays) state.cards[cardId].highlightDays = {};
    return state.cards[cardId];
  }

  function ensureSlotObj(cardId, slotId) {
    const c = ensureCardObj(cardId);
    if (!c.slots[slotId]) {
      c.slots[slotId] = { customSrc: null, zoom: 1, offsetX: 0, offsetY: 0, filter: "none" };
    }
    return c.slots[slotId];
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("读取图片失败"));
      reader.readAsDataURL(file);
    });
  }

  // Downscale huge mobile photos (>2400px) cleanly via offscreen canvas so IndexedDB stays fast & crisp
  async function compressImageDataUrl(dataUrl) {
    const img = await YC.Renderer.loadImage(dataUrl);
    if (!img) return dataUrl;
    const maxDim = 2000;
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (Math.max(w, h) <= maxDim) return dataUrl;
    const ratio = maxDim / Math.max(w, h);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL("image/jpeg", 0.92);
    await YC.Renderer.loadImage(compressed);
    return compressed;
  }

  async function replaceSlotWithFile(cardId, slotId, file) {
    if (!file || !file.type.startsWith("image/")) return false;
    const rawUrl = await readFileAsDataURL(file);
    const finalUrl = await compressImageDataUrl(rawUrl);
    const slotObj = ensureSlotObj(cardId, slotId);
    slotObj.customSrc = finalUrl;
    slotObj.zoom = 1;
    slotObj.offsetX = 0;
    slotObj.offsetY = 0;
    await YC.Renderer.loadImage(finalUrl);
    return true;
  }

  async function batchFillFiles(targetScope, fileList) {
    const imageFiles = [...fileList].filter((f) => f.type.startsWith("image/"));
    if (!imageFiles.length) {
      showToast("未检测到图片文件");
      return;
    }

    const targets = [];
    const cardsToScan = targetScope === "all"
      ? YC.TEMPLATES
      : [YC.getTemplateById(targetScope)];

    // Prefer empty (un-customized) foreground slots first, then overwrite in order
    const uncustom = [];
    const alreadyCustom = [];
    for (const tpl of cardsToScan) {
      for (const s of tpl.slots) {
        const st = YC.Renderer.getSlotState(state, tpl.id, s.id);
        if (!st.customSrc) uncustom.push({ cardId: tpl.id, slotId: s.id });
        else alreadyCustom.push({ cardId: tpl.id, slotId: s.id });
      }
    }
    targets.push(...uncustom, ...alreadyCustom);

    let count = 0;
    for (let i = 0; i < imageFiles.length && i < targets.length; i++) {
      const ok = await replaceSlotWithFile(targets[i].cardId, targets[i].slotId, imageFiles[i]);
      if (ok) count++;
    }

    scheduleSave();
    renderAllViews();
    showToast(`已成功导入 ${count} 张照片`);
  }

  function getProgressStats() {
    let customTotal = 0;
    let slotTotal = 0;
    for (const tpl of YC.TEMPLATES) {
      const allIds = ["bg", ...tpl.slots.map((s) => s.id)];
      slotTotal += allIds.length;
      for (const sid of allIds) {
        if (YC.Renderer.getSlotState(state, tpl.id, sid).customSrc) customTotal++;
      }
    }
    return { customTotal, slotTotal };
  }

  function getCardProgress(tpl) {
    const allIds = ["bg", ...tpl.slots.map((s) => s.id)];
    let done = 0;
    for (const sid of allIds) {
      if (YC.Renderer.getSlotState(state, tpl.id, sid).customSrc) done++;
    }
    return { done, total: allIds.length };
  }

  // Rendering
  function renderOverviewGrid() {
    const container = $("gridShowcase");
    if (container.children.length === 0) {
      YC.TEMPLATES.forEach((tpl) => {
        const card = document.createElement("div");
        card.className = "grid-card-item";
        card.dataset.cardId = tpl.id;

        const cvs = document.createElement("canvas");
        cvs.width = 450;
        cvs.height = 600;
        card.appendChild(cvs);

        const overlay = document.createElement("div");
        overlay.className = "grid-card-overlay";
        overlay.innerHTML = `<span class="grid-card-label">${tpl.shortTitle}</span><span class="grid-card-cta">精修此卡</span>`;
        card.appendChild(overlay);

        card.addEventListener("click", () => {
          openSingleCard(tpl.id);
        });

        card.addEventListener("dragover", (e) => {
          e.preventDefault();
          card.classList.add("is-dragover");
        });
        card.addEventListener("dragleave", () => {
          card.classList.remove("is-dragover");
        });
        card.addEventListener("drop", async (e) => {
          e.preventDefault();
          card.classList.remove("is-dragover");
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
            await batchFillFiles(tpl.id, e.dataTransfer.files);
          }
        });

        container.appendChild(card);
      });
    }

    YC.TEMPLATES.forEach((tpl) => {
      const cardEl = container.querySelector(`[data-card-id="${tpl.id}"]`);
      const cvs = cardEl.querySelector("canvas");
      const ctx = cvs.getContext("2d");
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      YC.Renderer.renderCard(ctx, tpl.id, state, { scale: 0.5, showSelection: false });
    });

    const stats = getProgressStats();
    $("totalProgressText").textContent = `已替换 ${stats.customTotal} / ${stats.slotTotal} 处照片`;
  }

  function renderFilmstrip() {
    const list = $("filmstripList");
    if (list.children.length === 0) {
      YC.TEMPLATES.forEach((tpl) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "thumb-btn";
        btn.dataset.cardId = tpl.id;
        btn.innerHTML = `
          <canvas width="225" height="300"></canvas>
          <div class="thumb-info">
            <span>${tpl.shortTitle.split("·")[1]?.trim() || tpl.shortTitle}</span>
            <span class="thumb-count" data-count-for="${tpl.id}"></span>
          </div>
        `;
        btn.addEventListener("click", () => {
          openSingleCard(tpl.id);
        });
        list.appendChild(btn);
      });
    }

    YC.TEMPLATES.forEach((tpl) => {
      const btn = list.querySelector(`[data-card-id="${tpl.id}"]`);
      btn.classList.toggle("is-active", tpl.id === activeCardId);
      const cvs = btn.querySelector("canvas");
      const ctx = cvs.getContext("2d");
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      YC.Renderer.renderCard(ctx, tpl.id, state, { scale: 0.25, showSelection: false });

      const prog = getCardProgress(tpl);
      const countEl = btn.querySelector(`[data-count-for="${tpl.id}"]`);
      countEl.textContent = `${prog.done}/${prog.total}`;
    });
  }

  function renderStudioCanvas() {
    const cvs = $("studioCanvas");
    const ctx = cvs.getContext("2d");
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    YC.Renderer.renderCard(ctx, activeCardId, state, {
      scale: 1.5,
      showSelection: true,
      selectedSlotId,
      hoveredSlotId
    });
  }

  function renderInspector() {
    const tpl = YC.getTemplateById(activeCardId);
    $("activeCardTitle").textContent = `${tpl.shortTitle} · ${tpl.cnTitle.split("·")[1]?.trim() || ""}`;

    // Toolbar sync
    const selectedMeta = selectedSlotId === "bg"
      ? { name: "背景氛围大图" }
      : tpl.slots.find((s) => s.id === selectedSlotId) || tpl.slots[0];
    $("selectedSlotLabel").textContent = `当前选中：${selectedMeta ? selectedMeta.name : "背景"}`;

    const selState = YC.Renderer.getSlotState(state, activeCardId, selectedSlotId);
    $("zoomSlider").value = selState.zoom.toFixed(2);
    $("zoomVal").textContent = `${selState.zoom.toFixed(2)}x`;

    // Slot List
    const slotListEl = $("slotList");
    slotListEl.innerHTML = "";

    const allSlots = [
      { id: "bg", name: "背景氛围大图", demoKey: tpl.bgDemoKey },
      ...tpl.slots
    ];

    for (const s of allSlots) {
      const st = YC.Renderer.getSlotState(state, activeCardId, s.id);
      const thumbSrc = st.customSrc || YC.DEMO_PHOTOS[s.demoKey];

      const row = document.createElement("div");
      row.className = "slot-row" + (selectedSlotId === s.id ? " is-selected" : "");
      row.innerHTML = `
        <img class="slot-thumb" src="${thumbSrc}" alt="${s.name}" />
        <div class="slot-info">
          <div class="slot-title">${s.name}</div>
          <div class="slot-sub ${st.customSrc ? "is-custom" : ""}">${st.customSrc ? "已替换为你的照片" : "示例图（点击替换）"}</div>
        </div>
        <div class="slot-row-actions">
          <button class="btn btn-secondary btn-sm" data-act="replace" type="button">换图</button>
        </div>
      `;

      row.addEventListener("click", (e) => {
        if (e.target.dataset.act === "replace") {
          triggerReplaceSlot(activeCardId, s.id);
          return;
        }
        selectedSlotId = s.id;
        renderStudioCanvas();
        renderInspector();
      });

      row.addEventListener("dragover", (e) => {
        e.preventDefault();
        row.classList.add("is-dragover");
      });
      row.addEventListener("dragleave", () => row.classList.remove("is-dragover"));
      row.addEventListener("drop", async (e) => {
        e.preventDefault();
        row.classList.remove("is-dragover");
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) {
          await replaceSlotWithFile(activeCardId, s.id, file);
          selectedSlotId = s.id;
          scheduleSave();
          renderAllViews();
          showToast(`已更新「${s.name}」`);
        }
      });

      slotListEl.appendChild(row);
    }

    // Filter Grid
    const filterGrid = $("filterGrid");
    filterGrid.innerHTML = "";
    for (const f of YC.FILTERS) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "filter-chip" + (selState.filter === f.id ? " is-active" : "");
      chip.textContent = f.label;
      chip.addEventListener("click", () => {
        const obj = ensureSlotObj(activeCardId, selectedSlotId);
        obj.filter = f.id;
        scheduleSave();
        renderAllViews();
      });
      filterGrid.appendChild(chip);
    }

    // Highlight Day List
    const dayListEl = $("highlightDayList");
    dayListEl.innerHTML = "";
    for (const mIdx of tpl.months) {
      const daysInMonth = new Date(state.year, mIdx + 1, 0).getDate();
      const curDay = YC.Renderer.getHighlightDay(state, tpl, mIdx);
      const lbl = document.createElement("label");
      lbl.className = "field-label";
      lbl.innerHTML = `
        <span>${YC.MONTH_NAMES_CN[mIdx]} (${YC.MONTH_NAMES_EN[mIdx]}) 标记日期 (1-${daysInMonth})</span>
        <input type="number" min="1" max="${daysInMonth}" value="${curDay}" />
      `;
      const input = lbl.querySelector("input");
      input.addEventListener("input", () => {
        const val = Math.max(1, Math.min(daysInMonth, parseInt(input.value, 10) || 1));
        const cardObj = ensureCardObj(activeCardId);
        cardObj.highlightDays[mIdx] = val;
        scheduleSave();
        renderAllViews();
      });
      dayListEl.appendChild(lbl);
    }

    // Text Fields List
    const textListEl = $("textFieldList");
    textListEl.innerHTML = "";
    const cardTexts = (state.cards[activeCardId] && state.cards[activeCardId].texts) || {};
    for (const tf of tpl.textFields || []) {
      const val = typeof cardTexts[tf.key] === "string" ? cardTexts[tf.key] : tf.defaultValue;
      const isMultiline = tf.defaultValue.includes("\n");
      const lbl = document.createElement("label");
      lbl.className = "field-label";
      lbl.innerHTML = `<span>${tf.label}</span>`;
      const control = document.createElement(isMultiline ? "textarea" : "input");
      if (!isMultiline) control.type = "text";
      control.value = val;
      control.addEventListener("input", () => {
        const cardObj = ensureCardObj(activeCardId);
        cardObj.texts[tf.key] = control.value;
        scheduleSave();
        renderStudioCanvas();
        renderFilmstrip();
        if (viewMode === "grid") renderOverviewGrid();
      });
      lbl.appendChild(control);
      textListEl.appendChild(lbl);
    }
  }

  function renderAllViews() {
    if (viewMode === "grid") {
      renderOverviewGrid();
    } else {
      renderFilmstrip();
      renderStudioCanvas();
      renderInspector();
    }
  }

  function setMode(mode) {
    viewMode = mode;
    $("btnModeGrid").classList.toggle("is-active", mode === "grid");
    $("btnModeSingle").classList.toggle("is-active", mode === "single");
    $("gridView").classList.toggle("is-hidden", mode !== "grid");
    $("singleView").classList.toggle("is-hidden", mode !== "single");
    renderAllViews();
  }

  function openSingleCard(cardId) {
    activeCardId = cardId;
    const tpl = YC.getTemplateById(cardId);
    selectedSlotId = tpl.slots[0] ? tpl.slots[0].id : "bg";
    setMode("single");
  }

  function triggerReplaceSlot(cardId, slotId) {
    pendingReplaceTarget = { cardId, slotId };
    $("singleFileInput").value = "";
    $("singleFileInput").click();
  }

  function triggerBatchImport(scope) {
    pendingBatchTarget = scope;
    $("batchFileInput").value = "";
    $("batchFileInput").click();
  }

  // Export Helpers
  function renderCardToBlob(cardId, scale, format) {
    const cvs = document.createElement("canvas");
    cvs.width = Math.round(YC.Renderer.CARD_W * scale);
    cvs.height = Math.round(YC.Renderer.CARD_H * scale);
    const ctx = cvs.getContext("2d");
    YC.Renderer.renderCard(ctx, cardId, state, { scale, showSelection: false });
    const ext = format === "image/jpeg" ? "jpg" : "png";
    const quality = format === "image/jpeg" ? 0.96 : undefined;
    const dataUrl = cvs.toDataURL(format, quality);
    return { dataUrl, ext };
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function openExportModal(title, dataUrl, filename) {
    lastExportPayload = { dataUrl, filename };
    $("exportModalTitle").textContent = title;
    $("exportPreviewImg").src = dataUrl;
    $("exportModal").classList.remove("is-hidden");
  }

  function closeExportModal() {
    $("exportModal").classList.add("is-hidden");
  }

  async function exportSingleCard() {
    await YC.Renderer.ensureTemplateImagesLoaded(YC.getTemplateById(activeCardId), state);
    const tpl = YC.getTemplateById(activeCardId);
    const { dataUrl, ext } = renderCardToBlob(activeCardId, state.exportScale, state.exportFormat);
    const fname = `${state.year}_${String(tpl.order).padStart(2, "0")}_${tpl.id}.${ext}`;
    openExportModal(`${tpl.shortTitle} · 高清成品`, dataUrl, fname);
    if (window.innerWidth > 880) {
      downloadDataUrl(dataUrl, fname);
    }
    showToast(`已生成 ${tpl.shortTitle}`);
  }

  async function exportMasterGrid() {
    showToast("正在生成高分辨率九宫格总图...");
    await YC.Renderer.ensureAllImagesLoaded(state);
    const cvs = document.createElement("canvas");
    const cellScale = Math.min(1.5, state.exportScale);
    YC.Renderer.renderMasterGrid(cvs, state, { cellScale, gutter: state.gridGutter });
    const ext = state.exportFormat === "image/jpeg" ? "jpg" : "png";
    const dataUrl = cvs.toDataURL(state.exportFormat, state.exportFormat === "image/jpeg" ? 0.96 : undefined);
    const fname = `${state.year}_年度总结九宫格总图.${ext}`;
    openExportModal(`${state.year} 年度总结 · 九宫格总图`, dataUrl, fname);
    if (window.innerWidth > 880) {
      downloadDataUrl(dataUrl, fname);
    }
    showToast("九宫格总图生成完成！");
  }

  async function exportAllZip() {
    showToast("正在打包全套 10 张高清拼图，请稍候...");
    await YC.Renderer.ensureAllImagesLoaded(state);
    const files = [];
    const ext = state.exportFormat === "image/jpeg" ? "jpg" : "png";

    // 1. Master 9-grid
    const masterCvs = document.createElement("canvas");
    YC.Renderer.renderMasterGrid(masterCvs, state, { cellScale: 1.2, gutter: state.gridGutter });
    const masterUrl = masterCvs.toDataURL(state.exportFormat, state.exportFormat === "image/jpeg" ? 0.95 : undefined);
    files.push({
      name: `00_${state.year}年度总结_九宫格总图.${ext}`,
      bytes: YC.ZipBuilder.dataUrlToUint8Array(masterUrl)
    });

    // 2. All 9 individual cards
    for (const tpl of YC.TEMPLATES) {
      const { dataUrl } = renderCardToBlob(tpl.id, state.exportScale, state.exportFormat);
      files.push({
        name: `${String(tpl.order).padStart(2, "0")}_${state.year}_${tpl.id}.${ext}`,
        bytes: YC.ZipBuilder.dataUrlToUint8Array(dataUrl)
      });
    }

    const zipBlob = YC.ZipBuilder.createZipBlob(files);
    downloadBlob(zipBlob, `${state.year}年度总结拼图_全套10张.zip`);
    showToast("ZIP 已打包！手机端如未弹出保存，请使用单张导出长按保存");
  }

  // Canvas Pointer Interactions (Select, Drag-Pan, Wheel-Zoom, Drop)
  function getLogicalCoords(e) {
    const cvs = $("studioCanvas");
    const rect = cvs.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * YC.Renderer.CARD_W;
    const y = ((e.clientY - rect.top) / rect.height) * YC.Renderer.CARD_H;
    return { x, y };
  }

  function bindEvents() {
    // Mode switch
    $("btnModeGrid").addEventListener("click", () => setMode("grid"));
    $("btnModeSingle").addEventListener("click", () => setMode("single"));

    // Year selector
    $("yearSelect").addEventListener("change", (e) => {
      state.year = parseInt(e.target.value, 10) || 2026;
      scheduleSave();
      renderAllViews();
    });

    // Topbar actions
    $("btnBatchImport").addEventListener("click", () => triggerBatchImport(viewMode === "grid" ? "all" : activeCardId));
    $("btnCardBatch").addEventListener("click", () => triggerBatchImport(activeCardId));
    $("btnExportCard").addEventListener("click", exportSingleCard);
    $("btnExportGrid").addEventListener("click", exportMasterGrid);
    $("btnExportZip").addEventListener("click", exportAllZip);

    // Hidden file inputs
    $("singleFileInput").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (file && pendingReplaceTarget) {
        await replaceSlotWithFile(pendingReplaceTarget.cardId, pendingReplaceTarget.slotId, file);
        selectedSlotId = pendingReplaceTarget.slotId;
        scheduleSave();
        renderAllViews();
        showToast("照片替换成功");
      }
    });

    $("batchFileInput").addEventListener("change", async (e) => {
      if (e.target.files && e.target.files.length) {
        await batchFillFiles(pendingBatchTarget || "all", e.target.files);
      }
    });

    // Slot toolbar
    $("btnReplaceSelected").addEventListener("click", () => triggerReplaceSlot(activeCardId, selectedSlotId));
    $("zoomSlider").addEventListener("input", (e) => {
      const obj = ensureSlotObj(activeCardId, selectedSlotId);
      obj.zoom = parseFloat(e.target.value) || 1;
      $("zoomVal").textContent = `${obj.zoom.toFixed(2)}x`;
      scheduleSave();
      renderStudioCanvas();
    });

    $("btnResetCrop").addEventListener("click", () => {
      const obj = ensureSlotObj(activeCardId, selectedSlotId);
      obj.zoom = 1;
      obj.offsetX = 0;
      obj.offsetY = 0;
      scheduleSave();
      renderStudioCanvas();
      renderInspector();
    });

    $("btnRestoreSlot").addEventListener("click", () => {
      const obj = ensureSlotObj(activeCardId, selectedSlotId);
      obj.customSrc = null;
      obj.zoom = 1;
      obj.offsetX = 0;
      obj.offsetY = 0;
      obj.filter = "none";
      scheduleSave();
      renderAllViews();
      showToast("已恢复示例照片");
    });

    // Filter bulk apply
    $("btnFilterCard").addEventListener("click", () => {
      const tpl = YC.getTemplateById(activeCardId);
      const activeFilter = YC.Renderer.getSlotState(state, activeCardId, selectedSlotId).filter;
      for (const sid of ["bg", ...tpl.slots.map((s) => s.id)]) {
        ensureSlotObj(activeCardId, sid).filter = activeFilter;
      }
      scheduleSave();
      renderAllViews();
      showToast("已将该滤镜应用到本卡全部照片");
    });

    $("btnFilterAll").addEventListener("click", () => {
      const activeFilter = YC.Renderer.getSlotState(state, activeCardId, selectedSlotId).filter;
      for (const tpl of YC.TEMPLATES) {
        for (const sid of ["bg", ...tpl.slots.map((s) => s.id)]) {
          ensureSlotObj(tpl.id, sid).filter = activeFilter;
        }
      }
      scheduleSave();
      renderAllViews();
      showToast("已将该滤镜应用到全套 9 张卡片");
    });

    // Inspector Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("is-active"));
        document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("is-active"));
        btn.classList.add("is-active");
        $(`tab-${btn.dataset.tab}`).classList.add("is-active");
      });
    });

    // Export & Style Controls
    $("exportScaleSelect").addEventListener("change", (e) => {
      state.exportScale = parseFloat(e.target.value) || 1.5;
      scheduleSave();
    });
    $("exportFormatSelect").addEventListener("change", (e) => {
      state.exportFormat = e.target.value;
      scheduleSave();
    });
    $("gridGutterSelect").addEventListener("change", (e) => {
      state.gridGutter = parseInt(e.target.value, 10) || 0;
      scheduleSave();
    });
    $("grainSlider").addEventListener("input", (e) => {
      state.grain = parseFloat(e.target.value) || 0;
      $("grainVal").textContent = `${Math.round(state.grain * 100)}%`;
      scheduleSave();
      renderStudioCanvas();
    });
    $("toggleStickers").addEventListener("change", (e) => {
      state.showStickers = !!e.target.checked;
      scheduleSave();
      renderAllViews();
    });

    $("btnResetCard").addEventListener("click", () => {
      delete state.cards[activeCardId];
      scheduleSave();
      renderAllViews();
      showToast("本卡已恢复默认示例");
    });

    $("btnResetAll").addEventListener("click", async () => {
      state.cards = {};
      state.year = 2026;
      $("yearSelect").value = "2026";
      clearTimeout(saveTimer);
      await persistStateNow();
      renderAllViews();
      showToast("全套模板已重置为默认示例");
    });

    // Canvas Mouse & Drop
    const cvs = $("studioCanvas");
    cvs.addEventListener("mousedown", (e) => {
      const pt = getLogicalCoords(e);
      const hitId = YC.Renderer.hitTestSlot(activeCardId, pt.x, pt.y);
      selectedSlotId = hitId;
      const curState = YC.Renderer.getSlotState(state, activeCardId, hitId);
      dragState = {
        slotId: hitId,
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: curState.offsetX,
        origOffsetY: curState.offsetY
      };
      renderStudioCanvas();
      renderInspector();
    });

    window.addEventListener("mousemove", (e) => {
      if (dragState) {
        const dx = (e.clientX - dragState.startX) / 140;
        const dy = (e.clientY - dragState.startY) / 140;
        const obj = ensureSlotObj(activeCardId, dragState.slotId);
        obj.offsetX = Math.max(-1, Math.min(1, dragState.origOffsetX + dx));
        obj.offsetY = Math.max(-1, Math.min(1, dragState.origOffsetY + dy));
        renderStudioCanvas();
      }
    });

    window.addEventListener("mouseup", () => {
      if (dragState) {
        dragState = null;
        scheduleSave();
      }
    });

    cvs.addEventListener("mousemove", (e) => {
      if (dragState) return;
      const pt = getLogicalCoords(e);
      const hitId = YC.Renderer.hitTestSlot(activeCardId, pt.x, pt.y);
      if (hitId !== hoveredSlotId) {
        hoveredSlotId = hitId;
        renderStudioCanvas();
      }
    });

    cvs.addEventListener("mouseleave", () => {
      if (hoveredSlotId !== null) {
        hoveredSlotId = null;
        renderStudioCanvas();
      }
    });

    cvs.addEventListener("dblclick", (e) => {
      const pt = getLogicalCoords(e);
      const hitId = YC.Renderer.hitTestSlot(activeCardId, pt.x, pt.y);
      selectedSlotId = hitId;
      triggerReplaceSlot(activeCardId, hitId);
    });

    cvs.addEventListener("wheel", (e) => {
      e.preventDefault();
      const obj = ensureSlotObj(activeCardId, selectedSlotId);
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      obj.zoom = Math.max(1, Math.min(2.5, +(obj.zoom + delta).toFixed(2)));
      $("zoomSlider").value = obj.zoom.toFixed(2);
      $("zoomVal").textContent = `${obj.zoom.toFixed(2)}x`;
      scheduleSave();
      renderStudioCanvas();
    }, { passive: false });

    const dropZone = $("canvasDropZone");
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      $("dropOverlay").classList.remove("is-hidden");
    });
    dropZone.addEventListener("dragleave", (e) => {
      if (e.target === dropZone || e.target === $("dropOverlay")) {
        $("dropOverlay").classList.add("is-hidden");
      }
    });
    dropZone.addEventListener("drop", async (e) => {
      e.preventDefault();
      $("dropOverlay").classList.add("is-hidden");
      const files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      if (files.length === 1) {
        const pt = getLogicalCoords(e);
        const hitId = YC.Renderer.hitTestSlot(activeCardId, pt.x, pt.y);
        await replaceSlotWithFile(activeCardId, hitId, files[0]);
        selectedSlotId = hitId;
        scheduleSave();
        renderAllViews();
        showToast("已精准替换该槽位照片");
      } else {
        await batchFillFiles(activeCardId, files);
      }
    });

    // Export modal controls
    $("btnCloseModal").addEventListener("click", closeExportModal);
    $("btnModalClose2").addEventListener("click", closeExportModal);
    $("exportModal").addEventListener("click", (e) => {
      if (e.target === $("exportModal")) closeExportModal();
    });
    $("btnModalDownload").addEventListener("click", () => {
      if (lastExportPayload) {
        downloadDataUrl(lastExportPayload.dataUrl, lastExportPayload.filename);
        showToast("已开始下载文件");
      }
    });

    // Mobile Touch Gestures (Tap select, 1-finger drag pan, 2-finger pinch zoom)
    const getTouchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    cvs.addEventListener("touchstart", (e) => {
      e.preventDefault();
      if (e.touches.length === 1) {
        const t = e.touches[0];
        const pt = getLogicalCoords(t);
        const hitId = YC.Renderer.hitTestSlot(activeCardId, pt.x, pt.y);
        selectedSlotId = hitId;
        const curState = YC.Renderer.getSlotState(state, activeCardId, hitId);
        touchState = {
          mode: "pan",
          slotId: hitId,
          startX: t.clientX,
          startY: t.clientY,
          origOffsetX: curState.offsetX,
          origOffsetY: curState.offsetY
        };
        renderStudioCanvas();
        renderInspector();
      } else if (e.touches.length >= 2) {
        const curState = YC.Renderer.getSlotState(state, activeCardId, selectedSlotId);
        touchState = {
          mode: "pinch",
          slotId: selectedSlotId,
          startDist: getTouchDist(e.touches[0], e.touches[1]),
          origZoom: curState.zoom
        };
      }
    }, { passive: false });

    cvs.addEventListener("touchmove", (e) => {
      if (!touchState) return;
      e.preventDefault();
      if (touchState.mode === "pan" && e.touches.length === 1) {
        const t = e.touches[0];
        const dx = (t.clientX - touchState.startX) / 140;
        const dy = (t.clientY - touchState.startY) / 140;
        const obj = ensureSlotObj(activeCardId, touchState.slotId);
        obj.offsetX = Math.max(-1, Math.min(1, touchState.origOffsetX + dx));
        obj.offsetY = Math.max(-1, Math.min(1, touchState.origOffsetY + dy));
        renderStudioCanvas();
      } else if (touchState.mode === "pinch" && e.touches.length >= 2) {
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        const ratio = dist / Math.max(1, touchState.startDist);
        const obj = ensureSlotObj(activeCardId, touchState.slotId);
        obj.zoom = Math.max(1, Math.min(2.5, +(touchState.origZoom * ratio).toFixed(2)));
        $("zoomSlider").value = obj.zoom.toFixed(2);
        $("zoomVal").textContent = `${obj.zoom.toFixed(2)}x`;
        renderStudioCanvas();
      }
    }, { passive: false });

    cvs.addEventListener("touchend", () => {
      if (touchState) {
        touchState = null;
        scheduleSave();
      }
    });
  }

  // Expose minimal API for automated QA & debugging
  YC.StudioApp = {
    getState: () => state,
    setMode,
    openSingleCard,
    renderCardToDataUrl: (cardId, scale) => renderCardToBlob(cardId, scale || 1.5, "image/png").dataUrl,
    renderMasterGridDataUrl: (cellScale) => {
      const cvs = document.createElement("canvas");
      YC.Renderer.renderMasterGrid(cvs, state, { cellScale: cellScale || 1, gutter: state.gridGutter });
      return cvs.toDataURL("image/png");
    },
    buildZipBytesArray: async () => {
      await YC.Renderer.ensureAllImagesLoaded(state);
      const files = [];
      const mCvs = document.createElement("canvas");
      YC.Renderer.renderMasterGrid(mCvs, state, { cellScale: 1, gutter: state.gridGutter });
      files.push({
        name: `00_${state.year}年度总结_九宫格总图.png`,
        bytes: YC.ZipBuilder.dataUrlToUint8Array(mCvs.toDataURL("image/png"))
      });
      for (const tpl of YC.TEMPLATES) {
        const { dataUrl } = renderCardToBlob(tpl.id, 1, "image/png");
        files.push({
          name: `${String(tpl.order).padStart(2, "0")}_${state.year}_${tpl.id}.png`,
          bytes: YC.ZipBuilder.dataUrlToUint8Array(dataUrl)
        });
      }
      const blob = YC.ZipBuilder.createZipBlob(files);
      const buf = await blob.arrayBuffer();
      return new Uint8Array(buf);
    }
  };

  async function init() {
    const saved = await loadSavedState();
    if (saved) {
      if (saved.year) state.year = saved.year;
      if (saved.exportScale) state.exportScale = saved.exportScale;
      if (saved.exportFormat) state.exportFormat = saved.exportFormat;
      if (typeof saved.gridGutter === "number") state.gridGutter = saved.gridGutter;
      if (typeof saved.grain === "number") state.grain = saved.grain;
      if (typeof saved.showStickers === "boolean") state.showStickers = saved.showStickers;
      if (saved.cards) state.cards = saved.cards;
    }

    $("yearSelect").value = String(state.year);
    $("exportScaleSelect").value = String(state.exportScale);
    $("exportFormatSelect").value = state.exportFormat;
    $("gridGutterSelect").value = String(state.gridGutter);
    $("grainSlider").value = String(state.grain);
    $("grainVal").textContent = `${Math.round(state.grain * 100)}%`;
    $("toggleStickers").checked = state.showStickers;

    await YC.Renderer.ensureAllImagesLoaded(state);
    bindEvents();
    renderOverviewGrid();
    $("saveStatus").textContent = saved ? "已恢复上次进度" : "已就绪";
    const loader = $("loadingOverlay");
    if (loader) loader.classList.add("is-hidden");
  }

  window.addEventListener("DOMContentLoaded", init);
})(window.YearCollage);
