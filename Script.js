// Global Sidebar Toggle Function
window.toggleSidebar = function() {
  document.body.classList.toggle('sidebar-collapsed');
};

// ============================================================================
// AMR MANAGEMENT SYSTEM - FULL-APP DASHBOARD & MASTER THEME MODULE
// ============================================================================
(() => {
  // Prevent duplicate execution if this script is loaded more than once
  if (window.__amrDashboardUnifiedLoaded) return;
  window.__amrDashboardUnifiedLoaded = true;

  // --------------------------------------------------------------------------
  // 1. CONSTANTS, STORAGE KEYS & THEME CONFIGURATION
  // --------------------------------------------------------------------------
  const STORAGE_KEY = 'amr_dash_transparent_boxes_v1';         // Persists Transparent Boxes checkbox state
  const COLOR_STORAGE_KEY = 'amr_master_text_icon_color_v1';    // Persists Master text & icon color hex
  const DEFAULT_MASTER_COLOR = '#ffffff';                     // Default color when Reset is clicked or no color is saved
  const DEFAULT_TRANSPARENT_BOXES = false;                    // Default box mode (solid cards)
  const COLOR_STYLE_ID = 'amr-master-color-override-style';     // Dynamic <style> tag ID for text & icon colors
  const BOX_STYLE_ID = 'amr-box-mode-override-style';           // Dynamic <style> tag ID for box transparency/borders
  const SOLID_ALPHA = 0.92;                                   // Opacity for KPI & subhead cards in solid mode
  const LEFT_BORDER_WIDTH = '5px';                              // Accent width on the left edge of dashboard boxes

  // Accent colors for each KPI card and subhead card
  const BOX_COLORS = {
    'kpi-expense':        '#16A34A',
    'kpi-subhead':        '#DC2626',
    'kpi-loans':          '#2563EB',
    'kpi-staff':          '#EA580C',
    'sub-settlement':     '#C026D3',
    'sub-nawaz':          '#F59E0B',
    'sub-umer':           '#0891B2',
    'sub-abubakar':       '#7C3AED',
    'sub-sadia_jabeen':   '#E11D48',
    'sub-rehana_andleed': '#DB2777',
    'sub-record_files':   '#CA8A04',
    'sub-pepsi':          '#0284C7',
    'sub-ledger':         '#D97706',
    'sub-reports':        '#B91C1C'
  };

  // Subhead definitions, target views, and keyword matchers used when grouping records
  const SUBHEADS = [
    { id: 'settlement',     label: 'Settlement',     sub: 'Bill & account settlements',      targetView: 'hr-ledger-view', keywords: ['settlement', 'settle'] },
    { id: 'nawaz',          label: 'Nawaz',          sub: 'Nawaz subhead & bills',           targetView: 'hr-ledger-view', keywords: ['nawaz'] },
    { id: 'umer',           label: 'Umer',           sub: 'Umer subhead & bills',            targetView: 'hr-ledger-view', keywords: ['umer', 'omar'] },
    { id: 'abubakar',       label: 'Abubakar',       sub: 'Abubakar subhead & bills',        targetView: 'hr-ledger-view', keywords: ['abubakar', 'abu bakar', 'abu-bakar'] },
    { id: 'sadia_jabeen',   label: 'Sadia Jabeen',   sub: 'Sadia Jabeen subhead & bills',    targetView: 'hr-ledger-view', keywords: ['sadia jabeen', 'sadia'] },
    { id: 'rehana_andleed', label: 'Rehana Andleed', sub: 'Rehana Andleed subhead & bills',  targetView: 'hr-ledger-view', keywords: ['rehana andleed', 'rehana', 'andleed'] },
    { id: 'record_files',   label: 'Record Files',   sub: 'Archive & record subhead',        targetView: 'hr-ledger-view', keywords: ['record files', 'record file', 'records', 'record'] },
    { id: 'pepsi',          label: 'Pepsi',          sub: 'Pepsi subhead & bills',           targetView: 'hr-ledger-view', keywords: ['pepsi'] },
    { id: 'ledger',         label: 'Ledger',         sub: 'Salary, loan & general ledgers',  targetView: 'hr-ledger-view', keywords: ['ledger', 'salary', 'loan'] },
    { id: 'reports',        label: 'Reports',        sub: 'Summaries & printable sheets',      targetView: 'salary-view',    keywords: ['report', 'reports', 'payroll'] }
  ].map((s) => ({ ...s, color: BOX_COLORS[`sub-${s.id}`] || '#38bdf8' }));

  // Runtime state flags for filtering, re-render queueing, and one-time console logging
  let activeFilter = 'all';
  let isRendering = false;
  let pendingRender = false;
  let hasLoggedBound = false;

  // --------------------------------------------------------------------------
  // 2. COLOR & FILTER HELPERS (HEX NORMALIZATION, RGBA & ICON TINTING)
  // --------------------------------------------------------------------------

  // Creates or moves a <style> tag to the end of <head> so overrides win cascade order
  function ensureStyleTag(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
    }
    (document.head || document.documentElement).appendChild(el);
    return el;
  }

  // Converts 3-digit or 6-digit hex strings into a normalized lowercase #rrggbb value
  function normalizeHexColor(val, fallback = DEFAULT_MASTER_COLOR) {
    const str = String(val || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(str)) return str.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(str)) {
      return `#${str[1]}${str[1]}${str[2]}${str[2]}${str[3]}${str[3]}`.toLowerCase();
    }
    return fallback;
  }

  // Breaks a hex color into { r, g, b } numbers
  function hexToRgb(hex) {
    const clean = normalizeHexColor(hex, DEFAULT_MASTER_COLOR).replace('#', '');
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  // Converts a hex color + alpha (0 to 1) into an rgba(...) string
  function hexToRgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Computes a CSS filter for <img> icons (such as img.panel-icon and img.menu-icon)
  // Forces #ffffff to bright white and uses calibrated presets for core colors
  function computeIconFilter(hex) {
    const clean = normalizeHexColor(hex, DEFAULT_MASTER_COLOR);

    // Pure white: force raster/icon <img> elements to white instead of leaving dark/colored pixels
    if (clean === '#ffffff') {
      return 'brightness(0) invert(1)';
    }

    const { r, g, b } = hexToRgb(clean);

    // Calibrated preset for reds so they do not drift into orange
    if (r > 165 && g < 95 && b < 95) {
      return 'brightness(0) saturate(100%) invert(18%) sepia(96%) saturate(6800%) hue-rotate(356deg) brightness(98%) contrast(106%)';
    }

    // Calibrated preset for greens
    if (g > 150 && r < 110 && b < 110) {
      return 'brightness(0) saturate(100%) invert(48%) sepia(79%) saturate(2476%) hue-rotate(86deg) brightness(96%) contrast(102%)';
    }

    // Calibrated preset for blues
    if (b > 155 && r < 110 && g < 140) {
      return 'brightness(0) saturate(100%) invert(26%) sepia(94%) saturate(3825%) hue-rotate(212deg) brightness(98%) contrast(102%)';
    }

    // Calibrated preset for yellows and golds
    if (r > 180 && g > 150 && b < 90) {
      return 'brightness(0) saturate(100%) invert(82%) sepia(65%) saturate(1800%) hue-rotate(358deg) brightness(102%) contrast(102%)';
    }

    // General fallback for other custom colors
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;

    let hue = 0;
    if (d !== 0) {
      if (max === r) hue = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) hue = ((b - r) / d + 2) * 60;
      else hue = ((r - g) / d + 4) * 60;
    }

    const adjustedHue = Math.round((hue + 345) % 360);
    const lightness = (max + min) / 2 / 255;
    const brightness = Math.max(0.55, Math.min(1.4, Number((0.65 + lightness * 0.65).toFixed(2))));
    const saturate = max === 0 ? 0 : Math.min(500, Math.round((d / max) * 420 + 180));

    return `brightness(0) saturate(100%) invert(24%) sepia(90%) saturate(${saturate}%) hue-rotate(${adjustedHue}deg) brightness(${brightness})`;
  }

  // --------------------------------------------------------------------------
  // 3. LOCALSTORAGE READ/WRITE & GLOBAL COLOR / BOX MODE APPLICATION
  // --------------------------------------------------------------------------

  function readSavedColor() {
    try {
      const saved = localStorage.getItem(COLOR_STORAGE_KEY);
      return saved ? normalizeHexColor(saved, DEFAULT_MASTER_COLOR) : DEFAULT_MASTER_COLOR;
    } catch (_) {
      return DEFAULT_MASTER_COLOR;
    }
  }

  function writeSavedColor(hex) {
    try {
      localStorage.setItem(COLOR_STORAGE_KEY, normalizeHexColor(hex, DEFAULT_MASTER_COLOR));
    } catch (_) {}
  }

  function getActiveMasterColor() {
    const picker = document.getElementById('amrMasterColorPicker');
    if (picker && picker.value) return normalizeHexColor(picker.value, DEFAULT_MASTER_COLOR);
    return readSavedColor();
  }

  // Keeps all #amrMasterColorPicker inputs in sync with the active color
  function syncColorInputs(textHex) {
    const t = normalizeHexColor(textHex, DEFAULT_MASTER_COLOR);
    document.querySelectorAll('#amrMasterColorPicker').forEach((picker) => {
      if (picker.value.toLowerCase() !== t) picker.value = t;
    });
  }

  // Builds global CSS rules for text, subhead view panels, headers, SVGs, and <img> icons
  function buildGlobalColorCss(cleanText) {
    const iconFilter = computeIconFilter(cleanText);

    return `
      :root {
        --amr-master-color: ${cleanText};
        --text-color: ${cleanText};
        --primary-text: ${cleanText};
        --icon-color: ${cleanText};
      }
      body,
      body *:not(input[type="color"]):not(canvas) {
        color: ${cleanText} !important;
      }
      body *::before:not(input[type="color"]),
      body *::after:not(input[type="color"]) {
        color: ${cleanText} !important;
      }
      .view-panel,
      .view-panel *:not(input[type="color"]):not(canvas),
      [id$="-view"],
      [id$="-view"] *:not(input[type="color"]):not(canvas),
      .subhead-panel,
      .subhead-panel *:not(input[type="color"]):not(canvas),
      .subheads-panel,
      .subheads-panel *:not(input[type="color"]):not(canvas),
      .sidebar,
      .left-sidebar,
      .side-nav,
      .nav-sidebar,
      aside,
      aside *:not(input[type="color"]):not(canvas),
      header,
      header *:not(input[type="color"]):not(canvas),
      .top-header,
      .top-header *:not(input[type="color"]):not(canvas),
      .master-header,
      .master-header *:not(input[type="color"]):not(canvas),
      .app-header,
      .app-header *:not(input[type="color"]):not(canvas),
      .topbar,
      .topbar *:not(input[type="color"]):not(canvas),
      .top-bar,
      .top-bar *:not(input[type="color"]):not(canvas),
      .navbar,
      .navbar *:not(input[type="color"]):not(canvas) {
        color: ${cleanText} !important;
      }
      i,
      i::before,
      i::after,
      [class*="icon"],
      [class*="icon"]::before,
      [class*="icon"]::after,
      .nav-icon,
      .menu-icon,
      .header-icon,
      .master-icon,
      svg,
      svg * {
        color: ${cleanText} !important;
      }
      svg:not([data-no-master-fill="true"]),
      svg:not([data-no-master-fill="true"]) * {
        fill: ${cleanText} !important;
      }
      svg[fill="none"],
      svg[fill="none"] path,
      svg[fill="none"] circle,
      svg[fill="none"] rect,
      svg[fill="none"] line,
      svg[fill="none"] polygon,
      svg[fill="none"] polyline,
      svg[fill="none"] ellipse {
        fill: none !important;
        stroke: ${cleanText} !important;
      }
      img.panel-icon:not([data-no-master-filter="true"]),
      img.menu-icon:not([data-no-master-filter="true"]),
      img[class*="icon"]:not([data-no-master-filter="true"]),
      .view-panel img:not([data-no-master-filter="true"]),
      [id$="-view"] img:not([data-no-master-filter="true"]),
      .subhead-panel img:not([data-no-master-filter="true"]),
      .subheads-panel img:not([data-no-master-filter="true"]),
      [class*="subhead"] img:not([data-no-master-filter="true"]),
      .master-head-content img:not([data-no-master-filter="true"]),
      [class*="master-head"] img:not([data-no-master-filter="true"]),
      header img.icon:not([data-no-master-filter="true"]),
      .icon-btn img:not([data-no-master-filter="true"]) {
        filter: ${iconFilter} !important;
      }
      [style*="-webkit-mask"],
      [style*="mask-image"],
      .icon-mask,
      .nav-icon-mask {
        background-color: ${cleanText} !important;
      }
      [style*="color"]:not(input[type="color"]),
      [style*="fill"]:not([data-no-master-fill="true"]) {
        color: var(--amr-master-color) !important;
      }
      input[type="color"] {
        color: initial !important;
      }
    `;
  }

  // Applies the selected color across the app, saves it if requested, and redraws canvas charts
  function applyGlobalThemeColors(textHex, shouldPersist = true, redrawCharts = true) {
    const cleanText = normalizeHexColor(textHex, DEFAULT_MASTER_COLOR);
    if (shouldPersist) writeSavedColor(cleanText);
    syncColorInputs(cleanText);

    const styleEl = ensureStyleTag(COLOR_STYLE_ID);
    styleEl.textContent = buildGlobalColorCss(cleanText);

    if (redrawCharts) {
      renderChartsOnly();
    }
  }

  function readSavedFlag() {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch (_) {
      return DEFAULT_TRANSPARENT_BOXES;
    }
  }

  function writeSavedFlag(flag) {
    try {
      localStorage.setItem(STORAGE_KEY, flag ? 'true' : 'false');
    } catch (_) {}
  }

  function syncCheckboxes(state) {
    document.querySelectorAll('#dashTransparentCheckbox').forEach((cb) => {
      if (cb.checked !== state) cb.checked = state;
    });
  }

  // Builds CSS rules that switch dashboard boxes and panels between solid and transparent modes
  function buildBoxModeCss(isTransparent) {
    const cardRules = Object.entries(BOX_COLORS)
      .map(([cls, hex]) => {
        if (isTransparent) {
          return `
            #dashboard-view .${cls} {
              background: transparent !important;
              background-color: transparent !important;
              background-image: none !important;
              border-left: ${LEFT_BORDER_WIDTH} solid ${hex} !important;
              border-top: 1px solid ${hexToRgba(hex, 0.35)} !important;
              border-right: 1px solid ${hexToRgba(hex, 0.35)} !important;
              border-bottom: 1px solid ${hexToRgba(hex, 0.35)} !important;
              backdrop-filter: none !important;
            }
          `;
        }
        return `
          #dashboard-view .${cls} {
            background: ${hexToRgba(hex, SOLID_ALPHA)} !important;
            background-color: ${hexToRgba(hex, SOLID_ALPHA)} !important;
            border-left: ${LEFT_BORDER_WIDTH} solid ${hex} !important;
            border-top: 1px solid ${hex} !important;
            border-right: 1px solid ${hex} !important;
            border-bottom: 1px solid ${hex} !important;
          }
        `;
      })
      .join('\n');

    if (isTransparent) {
      return `
        ${cardRules}
        #dashboard-view .dash-panel,
        #dashboard-view .dash-canvas,
        #dashboard-view .dash-activity-row {
          background: transparent !important;
          background-color: transparent !important;
          background-image: none !important;
          backdrop-filter: none !important;
        }
        #dashboard-view .dash-panel {
          border: 1px solid rgba(255, 255, 255, 0.22) !important;
        }
        #dashboard-view .dash-activity-row {
          border: 1px solid rgba(255, 255, 255, 0.16) !important;
        }
      `;
    }

    return `
      ${cardRules}
      #dashboard-view .dash-panel {
        background: rgba(30, 41, 59, 0.92) !important;
        background-color: rgba(30, 41, 59, 0.92) !important;
        border: 1px solid rgba(255, 255, 255, 0.22) !important;
      }
      #dashboard-view .dash-canvas {
        background: rgba(15, 23, 42, 0.85) !important;
        background-color: rgba(15, 23, 42, 0.85) !important;
      }
      #dashboard-view .dash-activity-row {
        background: rgba(15, 23, 42, 0.82) !important;
        background-color: rgba(15, 23, 42, 0.82) !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
      }
    `;
  }

  // Toggles dashboard box classes and injects the box-mode stylesheet
  function applyBoxMode(isTransparent) {
    const cb = document.getElementById('dashTransparentCheckbox');
    const state = typeof isTransparent === 'boolean' ? isTransparent : Boolean(cb?.checked);

    writeSavedFlag(state);
    syncCheckboxes(state);

    const dash = document.getElementById('dashboard-view');
    if (dash) {
      dash.classList.toggle('boxes-transparent', state);
      dash.classList.toggle('boxes-solid', !state);
    }

    const boxStyleEl = ensureStyleTag(BOX_STYLE_ID);
    boxStyleEl.textContent = buildBoxModeCss(state);
  }

  // --------------------------------------------------------------------------
  // 4. DATA COLLECTION, CHARTS & DASHBOARD RENDERING
  // --------------------------------------------------------------------------

  function safeParse(raw) {
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function toNum(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const n = parseFloat(String(v ?? '').replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  function esc(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  // Scans localStorage keys for financial/ledger entries and maps each item to a subhead
  function collectRecords() {
    const list = [];
    let keys = [];
    try {
      keys = Object.keys(localStorage).filter((k) => {
        const low = k.toLowerCase();
        return (
          low.includes('bill') ||
          low.includes('expense') ||
          low.includes('ledger') ||
          low.includes('loan') ||
          low.includes('salary') ||
          low.includes('settlement') ||
          low.includes('subhead') ||
          low.includes('record') ||
          low.includes('pepsi') ||
          low.includes('amr_')
        );
      });
    } catch (_) {
      return list;
    }

    keys.forEach((key) => {
      if (
        key === 'amr_hr_employees_v1' ||
        key === 'amr_hr_departments_v1' ||
        key === 'amr_hr_attendance_locked_v1' ||
        key === STORAGE_KEY ||
        key === COLOR_STORAGE_KEY
      ) {
        return;
      }

      const parsed = safeParse(localStorage.getItem(key));
      const rows = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
        ? Object.values(parsed)
        : [];

      rows.forEach((item) => {
        if (!item || typeof item !== 'object') return;
        const amt = Math.abs(
          toNum(item.amount ?? item.totalNet ?? item.netSalary ?? item.total ?? item.debit ?? item.value ?? 0)
        );
        if (!(amt > 0)) return;

        const title = String(
          item.title || item.subhead || item.category || item.remarks || item.employee || item.month || key
        ).trim();
        const account = String(
          item.account || item.bank || item.paymentAccount || item.department || 'General Account'
        ).trim();
        const date = String(item.date || item.lockedAt || item.month || '').trim();
        const text = `${key} ${title} ${account} ${item.subhead || ''} ${item.category || ''} ${item.remarks || ''} ${item.employee || ''}`.toLowerCase();
        const match = SUBHEADS.find((s) => s.keywords.some((kw) => text.includes(kw)));

        list.push({
          title,
          account,
          date,
          amount: amt,
          subheadId: match ? match.id : 'ledger',
          subheadLabel: match ? match.label : 'Ledger'
        });
      });
    });

    return list;
  }

  // Draws bar charts on <canvas> using the current active master color for axis/labels
  function drawChart(canvasId, labels, values, colors) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const masterColor = getActiveMasterColor();
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 185;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const padL = 14;
    const padR = 14;
    const padT = 20;
    const padB = 34;
    const plotW = Math.max(50, w - padL - padR);
    const plotH = Math.max(40, h - padT - padB);

    ctx.strokeStyle = hexToRgba(masterColor, 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    const maxVal = Math.max(1, ...values.map((v) => toNum(v)));
    const count = Math.max(1, labels.length);
    const slotW = plotW / count;
    const barW = Math.min(36, Math.max(10, slotW * 0.55));

    labels.forEach((lbl, idx) => {
      const val = toNum(values[idx]);
      const barH = Math.max(2, (val / maxVal) * (plotH - 10));
      const x = padL + idx * slotW + (slotW - barW) / 2;
      const y = padT + plotH - barH;

      ctx.fillStyle = colors[idx % colors.length] || '#38bdf8';
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0]);
      } else {
        ctx.rect(x, y, barW, barH);
      }
      ctx.fill();

      ctx.fillStyle = masterColor;
      ctx.font = '600 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(val > 0 ? val.toFixed(0) : '0', x + barW / 2, y - 4);

      ctx.fillStyle = masterColor;
      ctx.font = '9px sans-serif';
      const shortLbl = String(lbl).length > 9 ? `${String(lbl).slice(0, 8)}…` : String(lbl);
      ctx.fillText(shortLbl, x + barW / 2, padT + plotH + 13);
    });

    ctx.restore();
  }

  // Navigates to a matching sidebar item when opening a subhead card
  function jumpToLeftMenu(card) {
    if (!card) return false;
    const terms = [card.label, ...(card.keywords || [])].map((t) => String(t).toLowerCase());
    const sidebar =
      document.querySelector('.sidebar, .left-sidebar, .side-nav, .nav-sidebar, aside') || document;
    const els = Array.from(sidebar.querySelectorAll('a, button, [role="button"], li, .nav-item, .menu-item'));

    let best = null;
    let bestScore = -1;

    els.forEach((el) => {
      if (el.closest('#dashboard-view')) return;
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (!txt || txt.length > 75) return;
      let score = 0;
      terms.forEach((t) => {
        if (txt === t) score += 100;
        else if (txt.includes(t)) score += 50;
      });
      if (score > bestScore) {
        bestScore = score;
        best = el;
      }
    });

    if (!best) return false;
    const clickTarget = best.matches('a, button, [role="button"]')
      ? best
      : best.querySelector('a, button, [role="button"]') || best;
    clickTarget.click();
    return true;
  }

  // Opens a subhead view and reapplies the active global master color
  function openSubhead(card) {
    if (!card) return;
    activeFilter = card.id;
    window.dispatchEvent(new CustomEvent('amr_subhead_opened', { detail: card }));
    if (!jumpToLeftMenu(card) && card.targetView) {
      const target = document.getElementById(card.targetView);
      if (target) {
        document.querySelectorAll('.view-panel').forEach((p) => {
          p.classList.remove('active');
          p.style.display = 'none';
        });
        target.classList.add('active');
        target.style.display = 'block';
      }
    }
    applyGlobalThemeColors(readSavedColor(), false, false);
    requestRender();
  }

  // Redraws both dashboard canvases without rebuilding KPI cards or activity lists
  function renderChartsOnly() {
    const records = collectRecords();
    const subTotals = new Map(SUBHEADS.map((s) => [s.id, 0]));
    const accTotals = new Map();

    records.forEach((r) => {
      subTotals.set(r.subheadId, (subTotals.get(r.subheadId) || 0) + r.amount);
      accTotals.set(r.account, (accTotals.get(r.account) || 0) + r.amount);
    });

    const accArr = Array.from(accTotals.entries()).slice(0, 6);
    if (!accArr.length) accArr.push(['Cash', 0], ['Bank', 0], ['Loan', 0], ['Salary', 0]);

    drawChart(
      'dashAccountsCanvas',
      accArr.map(([k]) => k),
      accArr.map(([, v]) => v),
      ['#38bdf8', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#6366f1']
    );

    const chartSubs = SUBHEADS.filter((s) => s.id !== 'reports');
    drawChart(
      'dashSubheadsCanvas',
      chartSubs.map((s) => s.label),
      chartSubs.map((s) => subTotals.get(s.id) || 0),
      chartSubs.map((s) => s.color)
    );
  }

  // Renders KPIs, subhead cards, charts, and recent activity list
  function render() {
    if (isRendering) {
      pendingRender = true;
      return;
    }
    isRendering = true;

    try {
      const records = collectRecords();
      const employees = safeParse(localStorage.getItem('amr_hr_employees_v1')) || [];
      const savedDepts = safeParse(localStorage.getItem('amr_hr_departments_v1')) || [];
      const loans = safeParse(localStorage.getItem('amr_hr_loans_v1')) || [];

      const deptSet = new Set(
        (Array.isArray(savedDepts) ? savedDepts : []).map((d) => String(d).trim()).filter(Boolean)
      );
      if (Array.isArray(employees)) {
        employees.forEach((e) => e?.department && deptSet.add(String(e.department).trim()));
      }

      const subTotals = new Map(SUBHEADS.map((s) => [s.id, 0]));
      records.forEach((r) => {
        subTotals.set(r.subheadId, (subTotals.get(r.subheadId) || 0) + r.amount);
      });

      const totalExpense = records.reduce((s, r) => s + r.amount, 0);
      const totalLoans = Array.isArray(loans) ? loans.reduce((s, l) => s + toNum(l.amount), 0) : 0;

      let topSub = SUBHEADS[0];
      let topVal = -1;
      SUBHEADS.forEach((s) => {
        const v = subTotals.get(s.id) || 0;
        if (v > topVal) {
          topVal = v;
          topSub = s;
        }
      });

      setText('dashKpiExpense', totalExpense.toFixed(2));
      setText('dashKpiTopSubhead', topVal > 0 ? `${topSub.label} (${topVal.toFixed(0)})` : '-');
      setText('dashKpiLoans', totalLoans.toFixed(2));
      setText('dashKpiStaff', `${Array.isArray(employees) ? employees.length : 0} / ${deptSet.size}`);

      const grid = document.getElementById('dashSubheadsGrid');
      if (grid) {
        grid.innerHTML = SUBHEADS.map((card) => {
          const amt = subTotals.get(card.id) || 0;
          const sel = activeFilter === card.id ? ' is-selected' : '';
          return `
            <div class="dash-box dash-subhead-card sub-${card.id}${sel}" data-sub-id="${card.id}">
              <div class="dash-subhead-top">
                <span class="dash-subhead-name">${esc(card.label)}</span>
                <span class="dash-subhead-pill">Module</span>
              </div>
              <div class="dash-subhead-sub">${esc(card.sub)}</div>
              <div class="dash-subhead-foot">
                <span class="dash-subhead-amt">${amt.toFixed(2)}</span>
                <button type="button" class="dash-open-btn" data-open-id="${card.id}">Open →</button>
              </div>
            </div>`;
        }).join('');

        grid.querySelectorAll('.dash-subhead-card').forEach((cardEl) => {
          cardEl.addEventListener('click', (e) => {
            if (e.target.closest('.dash-open-btn')) return;
            const id = cardEl.getAttribute('data-sub-id');
            activeFilter = activeFilter === id ? 'all' : id;
            requestRender();
          });
        });

        grid.querySelectorAll('.dash-open-btn').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const card = SUBHEADS.find((s) => s.id === btn.getAttribute('data-open-id'));
            openSubhead(card);
          });
        });
      }

      renderChartsOnly();

      const activeCard = SUBHEADS.find((s) => s.id === activeFilter);
      setText('dashFilterBadge', activeCard ? `Filter: ${activeCard.label}` : 'All Subheads');

      const actEl = document.getElementById('dashActivityList');
      if (actEl) {
        const rows = records
          .filter((r) => activeFilter === 'all' || r.subheadId === activeFilter)
          .slice(-10)
          .reverse();

        if (!rows.length) {
          actEl.innerHTML = `<div class="dash-empty">No entries found for this selection.</div>`;
        } else {
          actEl.innerHTML = rows
            .map(
              (r) => `
              <div class="dash-activity-row">
                <div>
                  <div class="dash-activity-title">${esc(r.title)}</div>
                  <div class="dash-activity-meta">${esc(r.subheadLabel)} · ${esc(r.account)}${r.date ? ` · ${esc(r.date)}` : ''}</div>
                </div>
                <span class="dash-activity-amt">${r.amount.toFixed(2)}</span>
              </div>`
            )
            .join('');
        }
      }

      applyGlobalThemeColors(readSavedColor(), false, false);
      applyBoxMode(readSavedFlag());
    } finally {
      isRendering = false;
      if (pendingRender) {
        pendingRender = false;
        requestAnimationFrame(render);
      }
    }
  }

  function requestRender() {
    if (isRendering) {
      pendingRender = true;
      return;
    }
    render();
  }

  // --------------------------------------------------------------------------
  // 5. SELF-HEALING CONTROLS & EVENT LISTENERS
  // --------------------------------------------------------------------------

  // Recreates #amrMasterColorPicker, #amrResetColorBtn, or #dashTransparentCheckbox if missing
  function ensureControlElements() {
    const actions = document.querySelector('#dashboard-view .dash-actions');
    if (!actions) return {};

    let picker = document.getElementById('amrMasterColorPicker');
    if (!picker) {
      const stack = actions.querySelector('.dash-color-stack') || actions;
      const wrap = stack.querySelector('.dash-color-picker-btn') || stack;
      picker = document.createElement('input');
      picker.type = 'color';
      picker.id = 'amrMasterColorPicker';
      picker.value = readSavedColor();
      wrap.appendChild(picker);
    }

    let resetBtn = document.getElementById('amrResetColorBtn');
    if (!resetBtn) {
      const stack = actions.querySelector('.dash-color-stack') || actions;
      resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.id = 'amrResetColorBtn';
      resetBtn.className = 'dash-color-reset-btn';
      resetBtn.textContent = 'Reset';
      stack.appendChild(resetBtn);
    }

    let cb = document.getElementById('dashTransparentCheckbox');
    if (!cb) {
      const toggleLabel = actions.querySelector('.dash-toggle-label') || actions;
      cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = 'dashTransparentCheckbox';
      cb.className = 'dash-toggle-checkbox';
      cb.checked = readSavedFlag();
      toggleLabel.prepend(cb);
    }

    return { picker, resetBtn, cb };
  }

  // Attaches direct input/change/click handlers once per control element
  function wireDirectControls() {
    const { picker, resetBtn, cb } = ensureControlElements();

    if (picker && picker.dataset.amrBound !== '1') {
      picker.dataset.amrBound = '1';
      picker.value = readSavedColor();
      picker.addEventListener('input', (e) => applyGlobalThemeColors(e.target.value, true, true));
      picker.addEventListener('change', (e) => applyGlobalThemeColors(e.target.value, true, true));
    }

    if (resetBtn && resetBtn.dataset.amrBound !== '1') {
      resetBtn.dataset.amrBound = '1';
      resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        applyGlobalThemeColors(DEFAULT_MASTER_COLOR, true, true);
      });
    }

    if (cb && cb.dataset.amrBound !== '1') {
      cb.dataset.amrBound = '1';
      cb.checked = readSavedFlag();
      cb.addEventListener('change', (e) => applyBoxMode(Boolean(e.target.checked)));
    }

    if ((picker || resetBtn || cb) && !hasLoggedBound) {
      hasLoggedBound = true;
      console.log('[AMR Controls Bound]', {
        pickerFound: Boolean(picker),
        resetBtnFound: Boolean(resetBtn),
        checkboxFound: Boolean(cb)
      });
    }
  }

  // Capture-phase listeners ensure theme controls and view switches stay responsive
  function bindCaptureEvents() {
    document.addEventListener(
      'input',
      (e) => {
        if (e.target && e.target.id === 'amrMasterColorPicker') {
          applyGlobalThemeColors(e.target.value, true, true);
        }
      },
      true
    );

    document.addEventListener(
      'change',
      (e) => {
        const target = e.target;
        if (!target) return;
        if (target.id === 'amrMasterColorPicker') {
          applyGlobalThemeColors(target.value, true, true);
        } else if (target.id === 'dashTransparentCheckbox') {
          applyBoxMode(Boolean(target.checked));
        }
      },
      true
    );

    document.addEventListener(
      'click',
      (e) => {
        const target = e.target;
        if (!target) return;

        if (target.closest('#amrResetColorBtn')) {
          e.preventDefault();
          applyGlobalThemeColors(DEFAULT_MASTER_COLOR, true, true);
          return;
        }

        if (target.closest('#dashClearFilterBtn') || target.closest('#dashRefreshBtn')) {
          activeFilter = 'all';
          requestRender();
          return;
        }

        if (target.closest('a, button, [role="button"], .nav-item, .menu-item')) {
          requestAnimationFrame(() => {
            applyGlobalThemeColors(readSavedColor(), false, false);
          });
        }
      },
      true
    );
  }

  // --------------------------------------------------------------------------
  // 6. STARTUP INITIALIZATION & DOM WATCHERS
  // --------------------------------------------------------------------------
  function init() {
    bindCaptureEvents();
    wireDirectControls();
    applyGlobalThemeColors(readSavedColor(), false, false);
    applyBoxMode(readSavedFlag());
    requestRender();

    // Watch DOM changes so dynamically inserted elements or views receive controls & theme color
    const observer = new MutationObserver(() => {
      wireDirectControls();
      applyGlobalThemeColors(readSavedColor(), false, false);
    });
    if (document.body || document.documentElement) {
      observer.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true
      });
    }

    // Retry briefly on startup in case #dashboard-view mounts after initial script execution
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      wireDirectControls();
      applyGlobalThemeColors(readSavedColor(), false, false);
      if (
        document.getElementById('amrMasterColorPicker') &&
        document.getElementById('amrResetColorBtn') &&
        document.getElementById('dashTransparentCheckbox')
      ) {
        clearInterval(timer);
      } else if (attempts >= 40) {
        clearInterval(timer);
      }
    }, 250);

    // Redraw canvas charts when window resizes
    window.addEventListener('resize', () => {
      requestAnimationFrame(renderChartsOnly);
    });

    // Sync theme state if changed in another browser tab
    window.addEventListener('storage', () => {
      applyGlobalThemeColors(readSavedColor(), false, false);
      applyBoxMode(readSavedFlag());
      requestRender();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();







// ============================================================================
// AMR MANAGEMENT SYSTEM - GLOBAL PRINT UTILITIES MODULE
// ============================================================================

(function() {
  // 1. Print Bill / Section Ledger Report
  window.printBillSection = function(type) {
    const viewPanel = document.getElementById(`${type}-view`);
    if (!viewPanel) {
      alert("Print panel not found for view ID: " + type + "-view");
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Popup blocked! Please allow popups for printing in your browser.");
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>${type.toUpperCase()} Report - AMR Management System</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 30px; color: #000; background: #fff; }
            .print-header { text-align: center; margin-bottom: 25px; border-bottom: 2px solid #000; padding-bottom: 15px; }
            .print-header h1 { margin: 0; font-size: 22px; color: #0f172a; }
            .print-header p { margin: 5px 0 0; font-size: 13px; color: #555; }
            .meta-info { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 13px; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th, td { border: 1px solid #94a3b8; padding: 8px 12px; text-align: left; font-size: 12px; }
            th { background-color: #f1f5f9; color: #0f172a; }
            img { display: none; }
            .print-footer { margin-top: 60px; display: flex; justify-content: space-between; font-size: 12px; }
            .signature-box { border-top: 1px solid #000; width: 200px; text-align: center; padding-top: 5px; }
          </style>
        </head>
        <body>
          <div class="print-header">
            <h1>AMR MANAGEMENT SYSTEM</h1>
            <p>Utility & Financial Ledger</p>
          </div>

          <div class="meta-info">
            <span><strong>Report Type:</strong> ${type.toUpperCase()} Ledger</span>
            <span><strong>Date Generated:</strong> ${new Date().toLocaleDateString()}</span>
          </div>

          ${viewPanel.querySelector('table') ? viewPanel.querySelector('table').outerHTML : '<p>No data table available to print.</p>'}

          <div class="print-footer">
            <div class="signature-box">Prepared By (Muhammad Ahmed)</div>
            <div class="signature-box">Authorized Signature</div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  // 2. Print Tax Section Wrapper
  window.printTaxSection = function(personKey) {
    window.printBillSection(personKey);
  };

  // 3. Print Single Image / Receipt Voucher
  window.printBillImage = function(imageSrc) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Popup blocked! Please allow popups for printing in your browser.");
      return;
    }

    printWindow.document.write(`
      <html>
        <head>
          <title>Voucher Print - AMR Management System</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 20px; background: #fff; color: #000; }
            img { max-width: 100%; height: auto; border: 1px solid #ccc; border-radius: 4px; }
          </style>
        </head>
        <body>
          <img src="${imageSrc}" />
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 500);
  };

  // 4. DOM Ready Initialization
  window.addEventListener('DOMContentLoaded', () => {
    // Global print utilities successfully loaded and bound
  });
})();

 // ============================================================================
  // 3. HEADER POPUPS, SETTINGS & WALLPAPER CUSTOMIZATION
  // ============================================================================
  const userAvatarBtn = document.getElementById('userAvatarBtn');
  const userPopup = document.getElementById('userPopup');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsPopup = document.getElementById('settingsPopup');

  if (userAvatarBtn && userPopup) {
    userAvatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (settingsPopup) settingsPopup.classList.add('is-hidden');
      userPopup.classList.toggle('is-hidden');
    });
  }

  if (settingsBtn && settingsPopup) {
    settingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (userPopup) userPopup.classList.add('is-hidden');
      settingsPopup.classList.toggle('is-hidden');
    });
  }

  document.addEventListener('click', (e) => {
    if (userPopup && !userPopup.contains(e.target) && userAvatarBtn && !userAvatarBtn.contains(e.target)) {
      userPopup.classList.add('is-hidden');
    }
    if (settingsPopup && !settingsPopup.contains(e.target) && settingsBtn && !settingsBtn.contains(e.target)) {
      settingsPopup.classList.add('is-hidden');
    }
  });

  const wallpaperButtons = document.querySelectorAll('.wallpaper-option');
  const customWallpaperInput = document.getElementById('customWallpaperInput');
  
  function setWallpaper(imagePath) {
    document.body.style.backgroundImage = `url('${imagePath}')`;
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
    localStorage.setItem('amr_custom_wallpaper', imagePath);
  }

  const savedWallpaper = localStorage.getItem('amr_custom_wallpaper');
  if (savedWallpaper) setWallpaper(savedWallpaper);

  wallpaperButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const imgUrl = btn.getAttribute('data-img');
      if (imgUrl) {
        setWallpaper(imgUrl);
        if (settingsPopup) settingsPopup.classList.add('is-hidden');
      }
    });
  });

  if (customWallpaperInput) {
    customWallpaperInput.addEventListener('change', function(e) {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = function(event) {
          setWallpaper(event.target.result);
          if (settingsPopup) settingsPopup.classList.add('is-hidden');
        };
        reader.readAsDataURL(file);
      }
    });
  }

// ============================================================================
// 2. INITIALIZATION, AUTH, ROLES & ACCESS MANAGEMENT MODULE (COMPLETE)
// ============================================================================

(function () {
  const USERS_STORAGE_KEY = 'amr_users';
  const SESSION_INDEX_KEY = 'amr_current_user_index';

  const availablePermissions = [
    { id: "accounts-add accounts", label: "Accounts - Add Accounts" },
    { id: "accounts-security", label: "Accounts - Security" },
    { id: "accounts-user", label: "Accounts - User" },
    { id: "accounts-record files", label: "Accounts - Record Files" },
    { id: "bills-electricity", label: "Bills - Electricity" },
    { id: "bills-gas", label: "Bills - Gas" },
    { id: "bills-ptcl", label: "Bills - PTCL" },
    { id: "bills-internet", label: "Bills - Internet" },
    { id: "bills-pra", label: "Bills - PRA" },
    { id: "bills-water", label: "Bills - Water" },
    { id: "tax-nawaz", label: "Tax / Bills - Nawaz" },
    { id: "tax-umer", label: "Tax / Bills - Umer" },
    { id: "tax-abubakar", label: "Tax - Abubakar" },
    { id: "tax-rehana", label: "Tax - Rehana Andleeb" },
    { id: "tax-sadia", label: "Tax - Sadia Jabeen" },
    { id: "tax-iqbal", label: "Section - Bills - Allama Iqbal" },
    { id: "bill-cantt", label: "Section - Bills - Cantt" },
    { id: "bill-gohadpur", label: "Section - Bills - Gohadpur" },
    { id: "bill-home", label: "Section - Bills - Home" },
    { id: "bill-others", label: "Section - Bills - Others" },
    { id: "user-management", label: "User & Access Management" },
    { id: "bank-settlement", label: "Bank - Settlement" },
    { id: "bank-statement", label: "Bank - Statement" },
    { id: "inventories-pepsi", label: "Inventories - Pepsi" },
    { id: "inventories-raw material", label: "Inventories - Raw Material" },
    { id: "inventories-daily expense", label: "Inventories - Daily Expense" },
    { id: "hr-employees", label: "HR - Employees" },
    { id: "hr-attendance", label: "HR - Attendance" },
    { id: "hr-loan", label: "HR - Loan" },
    { id: "hr-Employee Ledger", label: "HR - Employee Ledger" },
    { id: "hr-Salary", label: "HR - Salary" },
    { id: "reports-reports", label: "Reports - Reports" },
    { id: "reports-ledger", label: "Reports - Ledger" },
    { id: "dashboard-view", label: "View - Dashboard" },
    { id: "add-accounts-view", label: "View - Add Accounts" },
    { id: "security-view", label: "View - Security" },
    { id: "user-view", label: "View - User" },
    { id: "record-file-view", label: "View - Record Files" },
    { id: "settlement-view", label: "View - Settlement" },
    { id: "statement-view", label: "View - Statement" },
    { id: "electricity-view", label: "View - Electricity" },
    { id: "gas-view", label: "View - Gas" },
    { id: "ptcl-view", label: "View - PTCL" },
    { id: "internet-view", label: "View - Internet" },
    { id: "pra-view", label: "View - PRA" },
    { id: "water-view", label: "View - Water" },
    { id: "Nawaz-view", label: "View - Nawaz" },
    { id: "Umer-view", label: "View - Umer" },
    { id: "Abubakar-view", label: "View - Abubakar" },
    { id: "Rehana-Andleeb-view", label: "View - Rehana Andleeb" },
    { id: "Sadia-Jabeen-view", label: "View - Sadia Jabeen" },
    { id: "Allama-iqbal-view", label: "View - Allama Iqbal" },
    { id: "Cantt-view", label: "View - Cantt" },
    { id: "Gohapur-view", label: "View - Gohadpur" },
    { id: "Home-view", label: "View - Home" },
    { id: "Other-view", label: "View - Others" },
    { id: "pepsi-view", label: "View - Pepsi" },
    { id: "raw-material-view", label: "View - Raw Material" },
    { id: "daily-expense-view", label: "View - Daily Expense" },
    { id: "employees-view", label: "View - Employees" },
    { id: "attendance-view", label: "View - Attendance" },
    { id: "loan-view", label: "View - Loan" },
    { id: "employee-ledger-view", label: "View - Employee Ledger" },
    { id: "salary-view", label: "View - Salary" },
    { id: "Reports-view", label: "View - Reports" },
    { id: "Ledger-view", label: "View - Ledger" }
  ];

  const allPermissionIds = availablePermissions.map((p) => p.id);

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeRole(role) {
    const r = String(role || '').trim().toLowerCase();
    if (r === 'administrator' || r === 'admin') return 'Administrator';
    if (r === 'manager') return 'Manager';
    if (r === 'viewer') return 'Viewer';
    return 'Administrator';
  }

  function isAdministrator(user) {
    return normalizeRole(user?.role) === 'Administrator';
  }

  function isViewer(user) {
    return normalizeRole(user?.role) === 'Viewer';
  }

  function loadAndNormalizeUsers() {
    let loaded = [];
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length > 0) {
        loaded = parsed;
      }
    } catch (err) {
      console.error('Failed to read users from localStorage:', err);
    }

    if (loaded.length === 0) {
      loaded = [
        {
          name: 'Muhammad Ahmed',
          email: 'ahmed@example.com',
          password: '',
          role: 'Administrator',
          permissions: ['*'],
          dataScope: 'all',
          active: true
        }
      ];
    }

    window.users = loaded.map((u) => {
      const role = normalizeRole(u.role);
      return {
        name: u.name || 'Unnamed User',
        email: u.email || '',
        password: u.password || '',
        role,
        permissions: Array.isArray(u.permissions)
          ? u.permissions
          : role === 'Administrator'
            ? ['*']
            : [],
        dataScope: u.dataScope || 'all',
        active: u.active !== false
      };
    });

    return window.users;
  }

  function saveUsers() {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(window.users || []));
  }

  function getActiveUserIndex() {
    const rawIdx = sessionStorage.getItem(SESSION_INDEX_KEY);
    const parsedIdx = rawIdx !== null ? parseInt(rawIdx, 10) : 0;
    if (!Array.isArray(window.users) || window.users.length === 0) return 0;
    if (Number.isNaN(parsedIdx) || parsedIdx < 0 || parsedIdx >= window.users.length) {
      return 0;
    }
    return parsedIdx;
  }

  function getActiveUser() {
    if (!Array.isArray(window.users) || window.users.length === 0) return null;
    const idx = getActiveUserIndex();
    const user = window.users[idx] || window.users[0];
    window.currentUser = user;
    return user;
  }

  // Other modules can check window.canModifyData() before allowing create/edit/delete
  window.canModifyData = function () {
    const user = getActiveUser();
    if (!user) return true;
    return !isViewer(user);
  };

  window.getGroupedSubheads = function () {
    return [
      { masterName: 'DASHBOARD', target: 'dashboard-view' },
      {
        masterName: 'ACCOUNTS',
        subheads: [
          { target: 'add-accounts-view', name: 'Add Accounts' },
          { target: 'security-view', name: 'Security' },
          { target: 'user-view', name: 'User' },
          { target: 'record-file-view', name: 'Record Files' }
        ]
      },
      {
        masterName: 'BANKS',
        subheads: [
          { target: 'settlement-view', name: 'Settlement' },
          { target: 'statement-view', name: 'Statement' }
        ]
      },
      {
        masterName: 'BILLS',
        subheads: [
          { target: 'electricity-view', name: 'Electricity' },
          { target: 'gas-view', name: 'Gas' },
          { target: 'ptcl-view', name: 'Ptcl' },
          { target: 'internet-view', name: 'Internet' },
          { target: 'pra-view', name: 'PRA' },
          { target: 'water-view', name: 'Water' }
        ]
      },
      {
        masterName: 'TAX',
        subheads: [
          { target: 'Nawaz-view', name: 'Nawaz' },
          { target: 'Umer-view', name: 'Umer' },
          { target: 'Abubakar-view', name: 'Abubakar' },
          { target: 'Rehana-Andleeb-view', name: 'Rehana Andleeb' },
          { target: 'Sadia-Jabeen-view', name: 'Sadia Jabeen' }
        ]
      },
      {
        masterName: 'SECTION BILLS',
        subheads: [
          { target: 'Allama-iqbal-view', name: 'Allama Iqbal' },
          { target: 'Cantt-view', name: 'Cantt' },
          { target: 'Gohapur-view', name: 'Gohadpur' },
          { target: 'Home-view', name: 'Home' },
          { target: 'Other-view', name: 'Others' }
        ]
      },
      {
        masterName: 'INVENTORIES',
        subheads: [
          { target: 'pepsi-view', name: 'Pepsi' },
          { target: 'raw-material-view', name: 'Raw Material' },
          { target: 'daily-expense-view', name: 'Daily Expense' }
        ]
      },
      {
        masterName: 'HR',
        subheads: [
          { target: 'employees-view', name: 'Employees' },
          { target: 'attendance-view', name: 'Attendance' },
          { target: 'loan-view', name: 'Loan' },
          { target: 'employee-ledger-view', name: 'Employee Ledger' },
          { target: 'salary-view', name: 'Salary' }
        ]
      },
      {
        masterName: 'REPORTS',
        subheads: [
          { target: 'Reports-view', name: 'Reports' },
          { target: 'Ledger-view', name: 'Ledger' }
        ]
      }
    ];
  };

  function getAllSubheadTargets() {
    const targets = [];
    window.getGroupedSubheads().forEach((g) => {
      if (g.target) targets.push(g.target);
      if (g.subheads) g.subheads.forEach((s) => targets.push(s.target));
    });
    return targets;
  }

  // Apply subhead visibility & Viewer read-only state without blocking Administrators
  window.applySubheadVisibility = function () {
    const user = getActiveUser();
    const admin = !user || isAdministrator(user);
    const viewer = Boolean(user && isViewer(user));
    const perms = Array.isArray(user?.permissions) ? user.permissions : [];
    const hasWildcard = perms.includes('*');

    document.querySelectorAll('.sub-links a').forEach((link) => {
      const target = link.getAttribute('data-target');
      if (!target) return;

      if (admin || hasWildcard) {
        link.style.display = '';
        return;
      }

      const allowed = perms.includes(target) || (viewer && target === 'user-view');
      link.style.display = allowed ? '' : 'none';
    });

    document.querySelectorAll('.sub-links').forEach((subList) => {
      if (admin || hasWildcard) {
        subList.style.display = '';
        return;
      }
      const links = Array.from(subList.querySelectorAll('a'));
      if (links.length === 0) return;
      const anyVisible = links.some((a) => a.style.display !== 'none');
      subList.style.display = anyVisible ? '' : 'none';
    });

    // Only disable form controls when active user is a Viewer
    document.querySelectorAll('.view-panel form').forEach((form) => {
      const inputs = form.querySelectorAll('input, select, textarea, button[type="submit"]');
      inputs.forEach((ctrl) => {
        ctrl.disabled = viewer;
      });
    });
  };

  // Switch active view panel without Access Denied popups
  window.switchView = function (targetId) {
    if (!targetId) return;

    const currentUser = getActiveUser();
    const allTargets = getAllSubheadTargets();

    if (currentUser && !isAdministrator(currentUser)) {
      const perms = Array.isArray(currentUser.permissions) ? currentUser.permissions : [];
      const hasWildcard = perms.includes('*');
      const isSubhead = allTargets.includes(targetId);
      const isViewerUserView = isViewer(currentUser) && targetId === 'user-view';
      if (!hasWildcard && isSubhead && !isViewerUserView && !perms.includes(targetId)) {
        return;
      }
    }

    const viewPanels = document.querySelectorAll('.view-panel');
    viewPanels.forEach((panel) => {
      panel.classList.remove('active');
      if (panel.id === targetId) panel.classList.add('active');
    });

    if (targetId === 'user-view') {
      window.renderUsers();
      window.populateEditUserDropdown();
    }
    if (targetId === 'security-view' && typeof window.populateUserDropdowns === 'function') {
      window.populateUserDropdowns();
    }

    window.applySubheadVisibility();
  };

  window.switchActiveUser = function (index) {
    if (!Array.isArray(window.users) || !window.users[index]) return;
    sessionStorage.setItem(SESSION_INDEX_KEY, String(index));
    window.currentUser = window.users[index];

    const viewer = isViewer(window.currentUser);
    document.querySelectorAll('input, select, textarea, button').forEach((el) => {
      if (!viewer) el.disabled = false;
    });

    window.applySubheadVisibility();
    window.renderUsers();
    window.populateEditUserDropdown();
  };

  window.forceAdminLogin = function (name = 'Muhammad Ahmed', email = 'ahmed@example.com') {
    const adminRecord = {
      name,
      email,
      password: '',
      role: 'Administrator',
      permissions: ['*'],
      dataScope: 'all',
      active: true
    };

    if (!Array.isArray(window.users)) {
      window.users = [];
    }

    let idx = window.users.findIndex(
      (u) =>
        String(u.role || '').toLowerCase() === 'administrator' ||
        String(u.role || '').toLowerCase() === 'admin'
    );

    if (idx === -1) {
      window.users.unshift(adminRecord);
      idx = 0;
    } else {
      window.users[idx] = {
        ...window.users[idx],
        ...adminRecord,
        role: 'Administrator',
        active: true
      };
    }

    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(window.users));
    sessionStorage.setItem(SESSION_INDEX_KEY, String(idx));
    window.currentUser = window.users[idx];

    document.querySelectorAll('input, select, textarea, button').forEach((el) => {
      el.disabled = false;
    });
    document.querySelectorAll('.sub-links a, .sub-links').forEach((el) => {
      el.style.display = '';
    });

    window.applySubheadVisibility();
    window.renderUsers();
    window.populateEditUserDropdown();
  };

  window.grantAllPermissionsToUser = function (userIdentifier) {
    if (!window.canModifyData()) {
      alert('Viewers can only view data and cannot modify permissions.');
      return;
    }
    if (!Array.isArray(window.users)) return;

    const target =
      typeof userIdentifier === 'number'
        ? window.users[userIdentifier]
        : window.users.find(
            (u) =>
              u.email?.toLowerCase() === String(userIdentifier).toLowerCase() ||
              u.name?.toLowerCase() === String(userIdentifier).toLowerCase()
          );

    if (!target) return;

    target.permissions = [...allPermissionIds];
    target.active = true;
    saveUsers();

    window.renderUsers();
    window.populateEditUserDropdown();
    window.applySubheadVisibility();
  };

  function renderPermissionCheckboxes(containerId, userPermissions = []) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const viewerMode = isViewer(getActiveUser());
    const hasWildcard = Array.isArray(userPermissions) && userPermissions.includes('*');
    container.innerHTML = '';
    container.style.display = 'grid';
    container.style.gridTemplateColumns = 'repeat(auto-fill, minmax(220px, 1fr))';
    container.style.gap = '10px';

    availablePermissions.forEach((perm) => {
      const isChecked =
        hasWildcard || (Array.isArray(userPermissions) && userPermissions.includes(perm.id))
          ? 'checked'
          : '';

      const wrapper = document.createElement('label');
      wrapper.style.display = 'flex';
      wrapper.style.alignItems = 'center';
      wrapper.style.gap = '8px';
      wrapper.style.color = '#cbd5e1';
      wrapper.style.fontSize = '13px';
      wrapper.style.cursor = viewerMode ? 'not-allowed' : 'pointer';

      wrapper.innerHTML = `
        <input type="checkbox" value="${escapeHtml(perm.id)}" ${isChecked} ${viewerMode ? 'disabled' : ''} style="accent-color: #4f46e5; width: 16px; height: 16px;">
        <span>${escapeHtml(perm.label)}</span>
      `;
      container.appendChild(wrapper);
    });
  }

  function getCheckedPermissions(containerSelector) {
    const checkboxes = document.querySelectorAll(`${containerSelector} input[type="checkbox"]:checked`);
    return Array.from(checkboxes).map((cb) => cb.value);
  }

  window.populateEditUserDropdown = function () {
    const select = document.getElementById('editPermUserSelect');
    if (!select) return;

    const previousValue = select.value;
    select.innerHTML = '<option value="">-- Select User to Edit --</option>';

    if (Array.isArray(window.users)) {
      window.users.forEach((u, index) => {
        const opt = document.createElement('option');
        opt.value = String(index);
        const statusLabel = u.active !== false ? 'Active' : 'Inactive';
        opt.textContent = `${u.name} (${normalizeRole(u.role)} - ${statusLabel})`;
        select.appendChild(opt);
      });
    }

    if (previousValue !== '' && window.users[previousValue]) {
      select.value = previousValue;
    }
  };

  window.toggleUserActiveStatus = function (index) {
    if (!window.canModifyData()) {
      alert('Viewers can only view data and cannot change user status.');
      return;
    }
    if (!Array.isArray(window.users) || !window.users[index]) return;
    window.users[index].active = window.users[index].active === false;
    saveUsers();
    window.renderUsers();
    window.populateEditUserDropdown();
  };

  window.deleteUserRecord = function (index) {
    if (!window.canModifyData()) {
      alert('Viewers can only view data and cannot delete users.');
      return;
    }
    if (!Array.isArray(window.users) || !window.users[index]) return;
    const userName = window.users[index].name || 'this user';
    if (!confirm(`Are you sure you want to delete ${userName}?`)) return;

    window.users.splice(index, 1);
    if (window.users.length === 0) {
      window.forceAdminLogin();
      return;
    }

    saveUsers();
    const activeIdx = getActiveUserIndex();
    if (activeIdx >= window.users.length) {
      sessionStorage.setItem(SESSION_INDEX_KEY, '0');
    }

    window.renderUsers();
    window.populateEditUserDropdown();
    window.applySubheadVisibility();

    const editSelect = document.getElementById('editPermUserSelect');
    if (editSelect && Number(editSelect.value) === index) {
      editSelect.value = '';
      renderPermissionCheckboxes('editUserPermissions', []);
    }
  };

  // Render valid table rows inside <tbody id="usersTableBody">
  window.renderUsers = function () {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;

    tbody.innerHTML = '';

    const activeUser = getActiveUser();
    const viewerMode = Boolean(activeUser && isViewer(activeUser));
    const activeSessionText = activeUser
      ? `${activeUser.name} (${normalizeRole(activeUser.role)})`
      : 'Administrator';

    const activeUsers = Array.isArray(window.users)
      ? window.users.filter((u) => u.active !== false)
      : [];

    const summaryRow = document.createElement('tr');
    summaryRow.innerHTML = `
      <td colspan="5" style="padding: 10px 8px; border-bottom: 1px solid rgba(255,255,255,0.12); font-size: 13px; color: #cbd5e1;">
        <div style="display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; align-items: center;">
          <span><strong>Active Users:</strong> ${activeUsers.length} of ${(window.users || []).length}</span>
          <span>
            <strong>Current Session:</strong> ${escapeHtml(activeSessionText)}${viewerMode ? ' (View Only)' : ''}
            <button
              type="button"
              onclick="window.forceAdminLogin()"
              style="margin-left: 8px; padding: 4px 10px; border-radius: 5px; border: 1px solid #4f46e5; background: #312e81; color: #e0e7ff; font-size: 11px; cursor: pointer;"
            >
              Force Admin Login
            </button>
          </span>
        </div>
      </td>
    `;
    tbody.appendChild(summaryRow);

    if (!Array.isArray(window.users) || window.users.length === 0) {
      const emptyRow = document.createElement('tr');
      emptyRow.innerHTML = `
        <td colspan="5" style="padding: 14px; color: #94a3b8; font-size: 13px;">
          No users found. Create a user using the form above to get started.
        </td>
      `;
      tbody.appendChild(emptyRow);
      return;
    }


    window.users.forEach((user, index) => {
      const isActive = user.active !== false;
      const role = normalizeRole(user.role);
      const perms = Array.isArray(user.permissions) ? user.permissions : [];

      const permissionsText =
        role === 'Administrator' || perms.includes('*')
          ? 'Full Access (Administrator)'
          : perms.length > 0
            ? perms.map((p) => escapeHtml(p)).join(', ')
            : 'None';

      const actionButtonsHtml = viewerMode
        ? `<button type="button" onclick="window.switchActiveUser(${index})" style="padding: 5px 10px; border-radius: 6px; border: 1px solid #3b82f6; background: #172554; color: #bfdbfe; font-size: 12px; cursor: pointer;">Login As</button>`
        : `<button type="button" onclick="window.grantAllPermissionsToUser(${index})" style="padding: 5px 10px; border-radius: 6px; border: 1px solid #15803d; background: #14532d; color: #dcfce7; font-size: 12px; cursor: pointer;">Grant All</button>
           <button type="button" onclick="window.switchActiveUser(${index})" style="padding: 5px 10px; border-radius: 6px; border: 1px solid #3b82f6; background: #172554; color: #bfdbfe; font-size: 12px; cursor: pointer;">Login As</button>
           <button type="button" onclick="window.toggleUserActiveStatus(${index})" style="padding: 5px 10px; border-radius: 6px; border: 1px solid #475569; background: #1e293b; color: #f8fafc; font-size: 12px; cursor: pointer;">${isActive ? 'Deactivate' : 'Activate'}</button>
           <button type="button" onclick="window.deleteUserRecord(${index})" style="padding: 5px 10px; border-radius: 6px; border: 1px solid #7f1d1d; background: #450a0a; color: #fecaca; font-size: 12px; cursor: pointer;">Delete</button>`;

      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid rgba(255,255,255,0.08)';
      row.style.opacity = isActive ? '1' : '0.75';
      row.innerHTML = `
        <td style="padding: 10px 8px; vertical-align: top;">
          <strong style="color: #f8fafc;">${escapeHtml(user.name)}</strong><br>
          <span style="font-size: 12px; color: #94a3b8;">${escapeHtml(user.email || '—')}</span>
        </td>
        <td style="padding: 10px 8px; vertical-align: top; font-size: 13px;">${escapeHtml(role)}</td>
        <td style="padding: 10px 8px; vertical-align: top; font-size: 13px;">${escapeHtml(user.dataScope || 'all')}</td>
        <td style="padding: 10px 8px; vertical-align: top; font-size: 12px; color: #cbd5e1; max-width: 320px; word-break: break-word;">${permissionsText}</td>
        <td style="padding: 10px 8px; vertical-align: top;">
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">${actionButtonsHtml}</div>
        </td>
      `;
      tbody.appendChild(row);
    });
  };

  function bindEvents() {
    const addUserForm = document.getElementById('addUserForm');
    if (addUserForm) {
      addUserForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!window.canModifyData()) {
          alert('Viewers can only view data and cannot add users.');
          return;
        }

        const name = document.getElementById('newUserName')?.value.trim() || '';
        const email = document.getElementById('newUserEmail')?.value.trim() || '';
        const password = document.getElementById('newUserPassword')?.value.trim() || '';
        const role = normalizeRole(document.getElementById('newUserRole')?.value || 'Administrator');
        const newUserScope = document.getElementById('newUserScope')?.value || 'all';
        const selectedPermissions =
          role === 'Administrator' ? ['*'] : getCheckedPermissions('#newUserPermissions');

        const newUserData = {
          name,
          email,
          password,
          role,
          permissions: selectedPermissions,
          dataScope: newUserScope,
          active: true
        };

        if (!Array.isArray(window.users)) window.users = [];
        window.users.push(newUserData);
        saveUsers();

        alert('New user created successfully!');
        addUserForm.reset();
        renderPermissionCheckboxes('newUserPermissions', []);
        window.renderUsers();
        window.populateEditUserDropdown();
      });
    }

    const editPermUserSelect = document.getElementById('editPermUserSelect');
    if (editPermUserSelect) {
      editPermUserSelect.addEventListener('change', (e) => {
        const selectedIndex = e.target.value;
        const editUserScope = document.getElementById('editUserScope');

        if (selectedIndex === '') {
          if (editUserScope) editUserScope.value = 'all';
          renderPermissionCheckboxes('editUserPermissions', []);
          return;
        }

        const user = Array.isArray(window.users) ? window.users[selectedIndex] : null;
        if (!user) return;

        if (editUserScope) {
          editUserScope.value = user.dataScope || 'all';
        }

        renderPermissionCheckboxes('editUserPermissions', user.permissions || []);
      });
    }

    const editPermissionsForm = document.getElementById('editPermissionsForm');
    if (editPermissionsForm) {
      editPermissionsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!window.canModifyData()) {
          alert('Viewers can only view data and cannot edit permissions.');
          return;
        }

        const targetUserIndex = document.getElementById('editPermUserSelect')?.value;
        if (targetUserIndex === '' || targetUserIndex === undefined) {
          alert('Please select a user to edit first.');
          return;
        }

        const chosenScope = document.getElementById('editUserScope')?.value || 'all';
        const updatedPermissions = getCheckedPermissions('#editUserPermissions');

        if (Array.isArray(window.users) && window.users[targetUserIndex]) {
          const targetUser = window.users[targetUserIndex];
          targetUser.permissions = isAdministrator(targetUser) ? ['*'] : updatedPermissions;
          targetUser.dataScope = chosenScope;

          saveUsers();
          alert('User permissions and view scope updated successfully!');
          window.renderUsers();
          window.populateEditUserDropdown();
          window.applySubheadVisibility();
        }
      });
    }

    document.addEventListener('click', function (e) {
      const masterHead = e.target.closest('.master-head');
      if (!masterHead) return;

      const directTarget = masterHead.getAttribute('data-target');
      if (directTarget) {
        window.switchView(directTarget);
        return;
      }

      const subheadId = masterHead.getAttribute('data-subhead');
      let subLinks = subheadId ? document.getElementById(subheadId) : null;

      if (!subLinks) {
        let nextEl = masterHead.nextElementSibling;
        while (nextEl && !nextEl.classList.contains('sub-links')) {
          nextEl = nextEl.nextElementSibling;
        }
        subLinks = nextEl;
      }

      if (!subLinks) return;

      const willOpen = subLinks.classList.contains('is-hidden');

      document.querySelectorAll('.sub-links').forEach((sl) => sl.classList.add('is-hidden'));
      document.querySelectorAll('.master-head').forEach((mh) => mh.classList.add('collapsed'));

      if (willOpen) {
        subLinks.classList.remove('is-hidden');
        masterHead.classList.remove('collapsed');
      }
    });

    const sidebarToggleBtn = document.getElementById('sidebarToggle');
    if (sidebarToggleBtn) {
      sidebarToggleBtn.addEventListener('click', () => {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) sidebar.classList.toggle('collapsed-sidebar');
      });
    }

    document.addEventListener('click', function (e) {
      const subLink = e.target.closest('.sub-links a');
      if (!subLink) return;

      e.preventDefault();
      e.stopPropagation();
      const targetId = subLink.getAttribute('data-target');
      if (targetId) {
        window.switchView(targetId);
      }
    });
  }

  function initModule() {
    loadAndNormalizeUsers();
    if (sessionStorage.getItem(SESSION_INDEX_KEY) === null) {
      sessionStorage.setItem(SESSION_INDEX_KEY, '0');
    }
    bindEvents();
    renderPermissionCheckboxes('newUserPermissions', []);
    window.populateEditUserDropdown();
    window.renderUsers();
    window.applySubheadVisibility();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initModule);
  } else {
    initModule();
  }
})();


(function () {
  if (window.__rawMaterialAccountWired) return;
  window.__rawMaterialAccountWired = true;

  const RAW_KEY = 'amr_raw_material_records';
  const LEDGER_KEY = 'amr_general_ledger';
  const ACCOUNT_KEYS = [
    'amr_accounts_v1',
    'amr_accounts',
    'amr_add_accounts_v1',
    'amr_add_accounts',
    'amr_custom_accounts',
    'amr_accounts_list',
    'amr_accounts_data',
    'amr_account_heads',
    'amr_ledgers'
  ];

  const todayStr = () => new Date().toISOString().split('T')[0];
  const num = (v, fb = 0) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : fb);
  const money = (n) =>
    Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const getList = (k) => {
    try {
      const d = JSON.parse(localStorage.getItem(k) || '[]');
      return Array.isArray(d) ? d : [];
    } catch {
      return [];
    }
  };

  const setList = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  function collectAccountHeads() {
    const map = new Map();

    const add = (raw) => {
      if (typeof raw !== 'string' && typeof raw !== 'number') return;
      const val = String(raw).replace(/\s+/g, ' ').trim();
      if (!val || val.length > 120) return;
      if (/^(?:--|select\b|choose\b|all accounts\b|none\b|action|actions|edit|delete)$/i.test(val)) {
        return;
      }
      const key = val.toLowerCase();
      if (!map.has(key)) map.set(key, val);
    };

    const walk = (node, depth = 0) => {
      if (!node || depth > 5) return;
      if (typeof node === 'string' || typeof node === 'number') {
        add(node);
        return;
      }
      if (Array.isArray(node)) {
        node.forEach((item) => walk(item, depth + 1));
        return;
      }
      if (typeof node === 'object') {
        [
          'name', 'accountName', 'account_name', 'accountTitle', 'account_title',
          'account', 'head', 'accountHead', 'account_head', 'title', 'label'
        ].forEach((k) => {
          if (k in node) add(node[k]);
        });
        ['accounts', 'items', 'data', 'list', 'heads'].forEach((k) => {
          if (Array.isArray(node[k])) node[k].forEach((child) => walk(child, depth + 1));
        });
      }
    };

    ACCOUNT_KEYS.forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) walk(JSON.parse(raw), 0);
      } catch {}
    });

    const accSection =
      document.getElementById('add-accounts-view') ||
      document.querySelector('[id*="add-account" i], [id*="addAccount" i], [id*="accounts" i]');

    accSection?.querySelectorAll('table tbody tr').forEach((tr) => {
      add(tr.cells?.[0]?.textContent);
    });

    accSection?.querySelectorAll('li, .account-item, .account-row, [data-account]').forEach((el) => {
      add(el.getAttribute?.('data-account'));
      const labelEl = el.querySelector('.account-name, [data-account-name], strong, b');
      add(labelEl ? labelEl.textContent : el.firstChild?.textContent);
    });

    return Array.from(map.values());
  }

  function populateRawAccountSelect(selectedAccount = '') {
    const sel = document.getElementById('modalRawAccount');
    if (!sel) return;

    const accounts = collectAccountHeads();
    const target = selectedAccount || sel.value;

    sel.innerHTML = '<option value="">-- Select Account Head --</option>';
    const seen = new Set();

    accounts.forEach((acc) => {
      const key = acc.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const opt = document.createElement('option');
      opt.value = acc;
      opt.textContent = acc;
      sel.appendChild(opt);
    });

    if (target) {
      const match = accounts.find((a) => a.toLowerCase() === String(target).toLowerCase());
      sel.value = match || '';
    }
  }

  window.openRawMaterialModal = function (rec = null) {
    const modal = document.getElementById('rawMaterialModal');
    const form = document.getElementById('rawMaterialForm');
    if (!modal || !form) return;

    form.reset();
    document.getElementById('editingRawId').value = rec ? rec.id : '';
    document.getElementById('rawModalTitle').textContent = rec
      ? 'Edit Raw Material Stock'
      : 'Add Raw Material Stock';
    document.getElementById('modalRawDate').value = rec?.date || todayStr();
    document.getElementById('modalRawName').value = rec?.name || '';
    document.getElementById('modalRawDesc').value = rec?.description || '';
    document.getElementById('modalRawQty').value = rec?.qty ?? '';
    document.getElementById('modalRawPrice').value = rec?.unitPrice ?? '';

    populateRawAccountSelect(rec?.account || rec?.accountHead || '');

    modal.style.setProperty('display', 'flex', 'important');
    modal.style.setProperty('z-index', '99999', 'important');
    setTimeout(() => document.getElementById('modalRawName')?.focus(), 20);
  };

  document.getElementById('rawMaterialForm')?.addEventListener(
    'submit',
    () => {
      const account = (document.getElementById('modalRawAccount')?.value || '').trim();
      const name = (document.getElementById('modalRawName')?.value || '').trim();
      const date = document.getElementById('modalRawDate')?.value || todayStr();
      const description = (document.getElementById('modalRawDesc')?.value || '').trim();
      const qty = num(document.getElementById('modalRawQty')?.value, NaN);
      const unitPrice = num(document.getElementById('modalRawPrice')?.value, NaN);
      const editId = (document.getElementById('editingRawId')?.value || '').trim();

      if (!name || Number.isNaN(qty) || qty <= 0 || Number.isNaN(unitPrice) || unitPrice < 0) {
        return;
      }

      const totalCost = qty * unitPrice;
      const records = getList(RAW_KEY);
      const idx = editId ? records.findIndex((r) => String(r.id) === editId) : -1;
      const id = idx >= 0 ? records[idx].id : `raw_${Date.now()}`;

      const updatedRec = {
        ...(idx >= 0 ? records[idx] : {}),
        id,
        date,
        name,
        account,
        accountHead: account || name,
        description,
        qty,
        unitPrice,
        totalCost
      };

      if (idx >= 0) records[idx] = updatedRec;
      else records.unshift(updatedRec);
      setList(RAW_KEY, records);

      const ledger = getList(LEDGER_KEY);
      const lIdx = ledger.findIndex((l) => String(l.referenceId) === String(id));
      const ledEntry = {
        id: `led_raw_${id}`,
        referenceId: id,
        date,
        source: 'Raw Material',
        subhead: account || name,
        account: account || name,
        description: description ? `${name} (${description})` : `${name} (${qty} @ ${money(unitPrice)})`,
        debit: totalCost,
        credit: 0,
        amount: totalCost
      };
      if (lIdx >= 0) ledger[lIdx] = ledEntry;
      else ledger.unshift(ledEntry);
      setList(LEDGER_KEY, ledger);

      if (typeof window.renderRawMaterialView === 'function') {
        window.renderRawMaterialView();
      }
    },
    true
  );

  populateRawAccountSelect();
  window.populateRawAccountSelect = populateRawAccountSelect;
})();


// ============================================================================
// AMR MANAGEMENT SYSTEM - SETTLEMENT MODULE (COMPLETE WITH VOUCHER ID)
// ============================================================================

(function () {
  if (!localStorage.getItem('amr_settlement_records')) {
    localStorage.setItem('amr_settlement_records', JSON.stringify([]));
  }

  function canModify() {
    return typeof window.canModifyData === 'function' ? window.canModifyData() : true;
  }

  function getLocalDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateSettlementVoucherCode(dateStr, existingRecords = []) {
    const cleanDate = String(dateStr || getLocalDateString()).replace(/[^0-9]/g, '').slice(0, 8) ||
      getLocalDateString().replace(/-/g, '');
    const prefix = `SET-${cleanDate}-`;
    const used = new Set(
      existingRecords
        .map(r => String(r?.voucherCode || r?.voucherNo || r?.voucher || '').trim())
        .filter(Boolean)
    );

    let maxSeq = 0;
    used.forEach(code => {
      if (code.startsWith(prefix)) {
        const tail = parseInt(code.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    for (let i = 1; i <= 9999; i++) {
      const seq = maxSeq + i;
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) return candidate;
    }

    return `${prefix}${Date.now().toString().slice(-4)}`;
  }

  function getSettlementRecordsNormalized() {
    let records = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('amr_settlement_records') || '[]');
      records = Array.isArray(parsed) ? parsed : [];
    } catch {
      records = [];
    }

    let changed = false;
    const seenCodes = new Set();

    const normalized = records.map((rec, idx) => {
      const copy = rec && typeof rec === 'object' ? { ...rec } : {};
      if (!copy.id) {
        copy.id = `set_${Date.now()}_${idx}`;
        changed = true;
      }

      let code = String(copy.voucherCode || copy.voucherNo || copy.voucher || '').trim();
      if (!code || seenCodes.has(code)) {
        code = generateSettlementVoucherCode(copy.date, [...records.slice(0, idx), { voucherCode: Array.from(seenCodes).join(',') }]);
        changed = true;
      }

      seenCodes.add(code);
      if (copy.voucherCode !== code || copy.voucherNo !== code || copy.voucher !== code) {
        copy.voucherCode = code;
        copy.voucherNo = code;
        copy.voucher = code;
        changed = true;
      }
      return copy;
    });

    if (changed) {
      try {
        localStorage.setItem('amr_settlement_records', JSON.stringify(normalized));
      } catch {
        // Ignore storage quota errors during read normalization
      }
    }

    return normalized;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      if (!file) return resolve('');
      if (!file.type || !file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 1200;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          resolve(canvas.toDataURL(mime, 0.82));
        };
        img.onerror = () => resolve(String(reader.result || ''));
        img.src = String(reader.result || '');
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  function saveSettlementRecordsSafe(records) {
    try {
      localStorage.setItem('amr_settlement_records', JSON.stringify(records));
      window.dispatchEvent(new CustomEvent('amr_settlement_updated', { detail: { records } }));
      return true;
    } catch (err) {
      alert('Storage limit reached while saving voucher image. Try a smaller image or clear old records.');
      return false;
    }
  }

  function fetchAccountNames() {
    try {
      const raw = localStorage.getItem('amr_accounts_list');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .map(acc => (typeof acc === 'object' && acc !== null ? (acc.name || acc.accountName) : acc))
            .filter(Boolean);
        }
      }
    } catch (e) {}
    return ['Continental (Askari)', 'AMFR (Askari)', 'Account Transfer (Askari)'];
  }

  window.populateAmrBankDropdowns = function () {
    const accountNames = fetchAccountNames();

    const modalBank = document.getElementById('amrModalBank');
    if (modalBank) {
      const currentVal = modalBank.value;
      modalBank.innerHTML = '';
      accountNames.forEach(name => {
        modalBank.innerHTML += `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`;
      });
      if (currentVal && accountNames.includes(currentVal)) {
        modalBank.value = currentVal;
      }
    }

    const filterBank = document.getElementById('settlementBankFilter');
    if (filterBank) {
      const currentVal = filterBank.value;
      const existingOptions = Array.from(filterBank.options).map(o => o.value);
      const merged = Array.from(new Set(['all', ...existingOptions, ...accountNames]));
      filterBank.innerHTML = '';
      merged.forEach(val => {
        const label = val === 'all' ? 'All Banks' : val;
        filterBank.innerHTML += `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`;
      });
      if (currentVal && merged.includes(currentVal)) {
        filterBank.value = currentVal;
      } else {
        filterBank.value = 'all';
      }
    }
  };

  window.openSettlementModal = function (editId = null) {
    if (!canModify()) {
      alert('Viewer accounts are view-only and cannot add or edit settlement records.');
      return;
    }

    const billModal = document.getElementById('amrBillModal');
    if (billModal) billModal.style.display = 'none';

    const modal = document.getElementById('amrSettlementModal');
    if (modal) modal.style.display = 'flex';
    window.populateAmrBankDropdowns();

    const form = document.getElementById('amrSettlementForm');
    if (!form) return;

    if (editId) {
      const records = getSettlementRecordsNormalized();
      const rec = records.find(r => r.id === editId);
      if (rec) {
        document.getElementById('amrModalDate').value = rec.date || getLocalDateString();
        document.getElementById('amrModalRefName').value = rec.refName || '';
        const bankSelect = document.getElementById('amrModalBank');
        if (bankSelect && rec.bankAccount && !Array.from(bankSelect.options).some(o => o.value === rec.bankAccount)) {
          bankSelect.innerHTML += `<option value="${escapeHtml(rec.bankAccount)}">${escapeHtml(rec.bankAccount)}</option>`;
        }
        if (bankSelect) bankSelect.value = rec.bankAccount || '';
        document.getElementById('amrModalAmount').value = rec.totalAmount || '';
        document.getElementById('amrModalDescription').value = rec.description && rec.description !== '-' ? rec.description : '';
        form.dataset.editId = editId;
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.textContent = 'Update Record';
      }
    } else {
      form.reset();
      delete form.dataset.editId;
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.textContent = 'Save Record';
      const dateInput = document.getElementById('amrModalDate');
      if (dateInput) dateInput.value = getLocalDateString();
    }
  };

  window.closeSettlementModal = function () {
    const modal = document.getElementById('amrSettlementModal');
    if (modal) modal.style.display = 'none';
    const billModal = document.getElementById('amrBillModal');
    if (billModal) billModal.style.display = 'none';
  };

  window.editSettlementComment = function (id) {
    if (!canModify()) {
      alert('Viewer accounts are view-only and cannot edit comments.');
      return;
    }

    const records = getSettlementRecordsNormalized();
    const idx = records.findIndex(r => r.id === id);
    if (idx === -1) return;

    const currentComment = records[idx].description && records[idx].description !== '-' ? records[idx].description : '';
    const updated = prompt('Edit comment for this settlement record:', currentComment);
    if (updated === null) return;

    const cleanComment = updated.trim() || '-';
    records[idx].description = cleanComment;
    if (!saveSettlementRecordsSafe(records)) return;

    const ledger = JSON.parse(localStorage.getItem('amr_general_ledger')) || [];
    const rec = records[idx];
    const vCode = rec.voucherCode || '';
    const bankCharges = Number(rec.bankCharges || 0);
    const govtTax = Number(rec.govtTax || 0);
    const netAmount = Number(rec.netAmount || 0);

    const updatedLedger = ledger.map(entry => {
      if (entry.id === id + '_net') {
        return {
          ...entry,
          sourceVoucher: vCode,
          description: `[${vCode}] Settlement: ${rec.refName} | ${cleanComment} (Net)`,
          credit: netAmount
        };
      }
      if (entry.id === id + '_charges') {
        return {
          ...entry,
          sourceVoucher: vCode,
          description: `[${vCode}] Bank Charges (1.16%) & Govt Tax (7.41%) for ${rec.refName} [Bank: ${rec.bankAccount}] | Note: ${cleanComment}`,
          debit: bankCharges + govtTax
        };
      }
      return entry;
    });
    localStorage.setItem('amr_general_ledger', JSON.stringify(updatedLedger));

    window.renderSettlementTable();
  };

  window.downloadSettlementVoucher = function (id) {
    const records = getSettlementRecordsNormalized();
    const rec = records.find(r => r.id === id);
    if (!rec) return;

    const fileName = rec.voucherImage && rec.voucherImage !== '-' ? rec.voucherImage : `${rec.voucherCode || id}.png`;

    if (rec.voucherDataUrl) {
      const link = document.createElement('a');
      link.href = rec.voucherDataUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    alert('No image file data was stored for this voucher record.');
  };

  window.printSettlementVoucher = function (id) {
    const records = getSettlementRecordsNormalized();
    const rec = records.find(r => r.id === id);
    if (!rec) return;

    const win = window.open('', '_blank', 'width=720,height=620');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print voucher.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Settlement Voucher - ${escapeHtml(rec.voucherCode)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
          .voucher { border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; max-width: 640px; margin: 0 auto; }
          .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 18px; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .lbl { color: #6b7280; font-weight: 600; }
          .net { font-size: 18px; font-weight: 700; color: #059669; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <div class="voucher">
          <div class="hdr">
            <div>
              <h2 style="margin:0;">AMR Management System</h2>
              <small>Settlement Voucher</small>
            </div>
            <div style="text-align:right;">
              <div><strong>Voucher ID:</strong> ${escapeHtml(rec.voucherCode)}</div>
              <div><strong>Date:</strong> ${escapeHtml(rec.date)}</div>
            </div>
          </div>
          <div class="row"><span class="lbl">Reference Name:</span><span>${escapeHtml(rec.refName)}</span></div>
          <div class="row"><span class="lbl">Bank Account:</span><span>${escapeHtml(rec.bankAccount)}</span></div>
          <div class="row"><span class="lbl">Total Amount:</span><span>${Number(rec.totalAmount || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Bank Charges (1.16%):</span><span>${Number(rec.bankCharges || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Govt Tax (7.41%):</span><span>${Number(rec.govtTax || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Net Amount:</span><span class="net">${Number(rec.netAmount || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Comment:</span><span>${escapeHtml(rec.description || '-')}</span></div>
          <div style="margin-top:22px;display:flex;justify-content:space-between;">
            <button onclick="window.print()">Print Voucher</button>
            <button onclick="window.close()">Close</button>
          </div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
  };

  function updateSummaryCards(tot, chg, tax, net) {
    if (document.getElementById('settlementTotalAmount')) document.getElementById('settlementTotalAmount').textContent = tot.toFixed(2);
    if (document.getElementById('settlementBankCharges')) document.getElementById('settlementBankCharges').textContent = chg.toFixed(2);
    if (document.getElementById('settlementGovtTax')) document.getElementById('settlementGovtTax').textContent = tax.toFixed(2);
    if (document.getElementById('settlementNet')) document.getElementById('settlementNet').textContent = net.toFixed(2);
  }

  function renderVoucherCell(rec) {
    const label = rec.voucherImage && rec.voucherImage !== '-' ? rec.voucherImage : '';
    if (!label && !rec.voucherDataUrl) {
      return `<span style="color: #64748b;">—</span>`;
    }

    const displayName = escapeHtml(label || 'Voucher');
    const downloadIconSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align: middle;">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
      </svg>
    `;

    return `
      <div style="display: inline-flex; align-items: center; gap: 6px;">
        <button
          type="button"
          onclick="downloadSettlementVoucher('${escapeHtml(rec.id)}')"
          title="Download ${displayName}"
          style="display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 6px; border: 1px solid rgba(56, 189, 248, 0.45); background: rgba(2, 132, 199, 0.22); color: #38bdf8; cursor: pointer;"
        >${downloadIconSvg}</button>
        <span style="color: #cbd5e1; font-size: 12px; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${displayName}">${displayName}</span>
      </div>
    `;
  }

  window.renderSettlementTable = function () {
    const tbody = document.getElementById('settlementTableBody');
    if (!tbody) return;

    const allowEdit = canModify();
    const records = getSettlementRecordsNormalized();
    const bankFilter = document.getElementById('settlementBankFilter')?.value || 'all';
    const tfFilter = document.getElementById('settlementTimeframeFilter')?.value || 'all';
    const yearFilter = document.getElementById('settlementYearFilter')?.value || 'all';
    const fromDate = document.getElementById('settlementDateFrom')?.value || '';
    const toDate = document.getElementById('settlementDateTo')?.value || '';

    const todayStr = getLocalDateString();

    const filtered = records.filter(r => {
      const matchBank = (bankFilter === 'all' || !bankFilter) || (r.bankAccount === bankFilter);
      let matchTime = true;
      let matchYear = true;

      if (r.date) {
        const cleanDate = String(r.date).trim();
        const recYear = cleanDate.split('-')[0];
        if (yearFilter !== 'all' && recYear !== yearFilter) matchYear = false;

        if (tfFilter === 'today') {
          matchTime = cleanDate === todayStr;
        } else if (tfFilter === 'this_week') {
          matchTime = (Math.abs(new Date() - new Date(cleanDate)) / (1000 * 60 * 60 * 24)) <= 7;
        } else if (tfFilter === 'this_month') {
          matchTime = cleanDate.split('-')[1] === String(new Date().getMonth() + 1).padStart(2, '0');
        } else if (tfFilter === 'custom') {
          if (fromDate && cleanDate < fromDate) matchTime = false;
          if (toDate && cleanDate > toDate) matchTime = false;
        }
      }
      return matchBank && matchTime && matchYear;
    });

    tbody.innerHTML = '';
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11" style="text-align: center; color: #64748b; padding: 25px;">No settlement records found.</td></tr>';
      updateSummaryCards(0, 0, 0, 0);
      return;
    }

    let tot = 0, chg = 0, tax = 0, net = 0;
    filtered.forEach(r => {
      tot += Number(r.totalAmount || 0);
      chg += Number(r.bankCharges || 0);
      tax += Number(r.govtTax || 0);
      net += Number(r.netAmount || 0);

      const voucherBadgeHtml = `<span style="display:inline-block;padding:3px 8px;border-radius:5px;background:rgba(59,130,246,0.16);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:12px;font-weight:600;white-space:nowrap;">${escapeHtml(r.voucherCode || '-')}</span>`;
      const commentText = r.description && r.description.trim() ? r.description : '-';
      const commentCellHtml = allowEdit
        ? `<div style="display: inline-flex; align-items: center; gap: 6px;">
             <span style="color: #cbd5e1; font-size: 13px;">${escapeHtml(commentText)}</span>
             <button type="button" onclick="editSettlementComment('${escapeHtml(r.id)}')" title="Edit Comment" style="background: rgba(234, 179, 8, 0.18); color: #fde047; border: 1px solid rgba(234, 179, 8, 0.4); padding: 2px 7px; border-radius: 4px; cursor: pointer; font-size: 11px;">Edit</button>
           </div>`
        : `<span style="color: #cbd5e1; font-size: 13px;">${escapeHtml(commentText)}</span>`;

      const actionCellHtml = allowEdit
        ? `<button type="button" onclick="printSettlementVoucher('${escapeHtml(r.id)}')" style="background: #0f766e; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Print</button>
           <button type="button" onclick="openSettlementModal('${escapeHtml(r.id)}')" style="background: #3b82f6; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Edit</button>
           <button type="button" onclick="deleteSettlementRecord('${escapeHtml(r.id)}')" style="background: #ef4444; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Delete</button>`
        : `<button type="button" onclick="printSettlementVoucher('${escapeHtml(r.id)}')" style="background: #0f766e; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Print</button>
           <span style="color: #94a3b8; font-size: 11px;">View Only</span>`;

      tbody.innerHTML += `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.08);">
          <td style="padding: 12px 10px;">${voucherBadgeHtml}</td>
          <td style="padding: 12px 10px; color: #94a3b8; white-space: nowrap;">${escapeHtml(r.date)}</td>
          <td style="padding: 12px 10px; font-weight: 500; color: #fff;">${escapeHtml(r.refName)}</td>
          <td style="padding: 12px 10px; color: #818cf8;">${escapeHtml(r.bankAccount)}</td>
          <td style="padding: 12px 10px; color: #fff; font-weight: 600;">${Number(r.totalAmount).toFixed(2)}</td>
          <td style="padding: 12px 10px; color: #f87171;">${Number(r.bankCharges).toFixed(2)}</td>
          <td style="padding: 12px 10px; color: #f87171;">${Number(r.govtTax).toFixed(2)}</td>
          <td style="padding: 12px 10px; color: #4ade80; font-weight: bold;">${Number(r.netAmount).toFixed(2)}</td>
          <td style="padding: 12px 10px;">${renderVoucherCell(r)}</td>
          <td style="padding: 12px 10px;">${commentCellHtml}</td>
          <td style="padding: 12px 10px; text-align: right; display: flex; gap: 6px; justify-content: flex-end;">${actionCellHtml}</td>
        </tr>
      `;
    });

    updateSummaryCards(tot, chg, tax, net);
  };

  window.deleteSettlementRecord = function (id) {
    if (!canModify()) {
      alert('Viewer accounts are view-only and cannot delete settlement records.');
      return;
    }

    if (confirm('Are you sure you want to delete this settlement record?')) {
      let records = getSettlementRecordsNormalized();
      records = records.filter(r => r.id !== id);
      if (!saveSettlementRecordsSafe(records)) return;

      let ledger = JSON.parse(localStorage.getItem('amr_general_ledger')) || [];
      ledger = ledger.filter(e => !String(e.id || '').startsWith(id));
      localStorage.setItem('amr_general_ledger', JSON.stringify(ledger));

      window.renderSettlementTable();
    }
  };

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('.open-add-bill-modal[data-bill-type="settlement"]');
    if (openBtn) {
      e.preventDefault();
      e.stopPropagation();
      window.openSettlementModal(null);
      return;
    }

    if (
      e.target.id === 'closeAmrModalBtn' ||
      e.target.id === 'cancelAmrModalBtn' ||
      e.target.id === 'amrSettlementModal'
    ) {
      window.closeSettlementModal();
    }
  });

  window.addEventListener('DOMContentLoaded', () => {
    window.populateAmrBankDropdowns();

    const tfFilter = document.getElementById('settlementTimeframeFilter');
    if (tfFilter) tfFilter.value = 'all';

    const yearFilter = document.getElementById('settlementYearFilter');
    if (yearFilter) yearFilter.value = 'all';

    window.renderSettlementTable();

    const dateInput = document.getElementById('amrModalDate');
    if (dateInput && !dateInput.value) {
      dateInput.value = getLocalDateString();
    }

    const billModalEl = document.getElementById('amrBillModal');
    if (billModalEl && typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(() => {
        const style = window.getComputedStyle(billModalEl);
        if (style.display !== 'none') {
          billModalEl.style.display = 'none';
          if (typeof window.openSettlementModal === 'function') {
            window.openSettlementModal();
          }
        }
      });
      observer.observe(billModalEl, { attributes: true, attributeFilter: ['style', 'class'] });
    }

    const settlementForm = document.getElementById('amrSettlementForm');
    if (settlementForm) {
      settlementForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (!canModify()) {
          alert('Viewer accounts are view-only and cannot save settlement records.');
          return;
        }

        const editId = settlementForm.dataset.editId;
        const date = document.getElementById('amrModalDate')?.value || getLocalDateString();
        const refName = document.getElementById('amrModalRefName')?.value.trim();
        const bankAccount = document.getElementById('amrModalBank')?.value;
        const totalAmount = parseFloat(document.getElementById('amrModalAmount')?.value) || 0;
        const description = document.getElementById('amrModalDescription')?.value.trim() || '-';
        const fileInput = document.getElementById('amrModalVoucher');

        if (!date || !refName || !bankAccount || totalAmount <= 0) {
          alert('Please fill out all required fields and select a valid bank account.');
          return;
        }

        const bankCharges = totalAmount * 0.0116; // 1.16%
        const govtTax = totalAmount * 0.0741;     // 7.41%
        const netAmount = totalAmount - (bankCharges + govtTax);

        const uploadedFile = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
        const voucherName = uploadedFile ? uploadedFile.name : '-';
        const voucherDataUrl = uploadedFile ? await readFileAsDataUrl(uploadedFile) : '';

        let records = getSettlementRecordsNormalized();
        let ledger = JSON.parse(localStorage.getItem('amr_general_ledger')) || [];

        const existingRecord = editId ? records.find(r => r.id === editId) : null;
        const finalVoucher = voucherName !== '-'
          ? voucherName
          : (existingRecord?.voucherImage || '-');
        const finalVoucherDataUrl = voucherDataUrl
          ? voucherDataUrl
          : (existingRecord?.voucherDataUrl || '');

        if (editId) {
          records = records.filter(r => r.id !== editId);
          ledger = ledger.filter(entry => !String(entry.id || '').startsWith(editId));
        }

        const recordId = editId || ('set_' + Date.now() + '_' + Math.floor(1000 + Math.random() * 9000));
        const voucherCode = existingRecord?.voucherCode || generateSettlementVoucherCode(date, records);

        const newRecord = {
          id: recordId,
          voucherCode,
          voucherNo: voucherCode,
          voucher: voucherCode,
          date,
          refName,
          bankAccount,
          totalAmount,
          bankCharges,
          govtTax,
          netAmount,
          description,
          voucherImage: finalVoucher,
          voucherDataUrl: finalVoucherDataUrl
        };

        records.push(newRecord);
        if (!saveSettlementRecordsSafe(records)) return;

        ledger.push({
          id: recordId + '_net',
          date,
          subhead: bankAccount,
          account: bankAccount,
          sourceVoucher: voucherCode,
          description: `[${voucherCode}] Settlement: ${refName} | ${description} (Net)`,
          debit: 0,
          credit: netAmount,
          category: 'settlement'
        });

        ledger.push({
          id: recordId + '_charges',
          date,
          subhead: 'Bank Charges',
          account: 'Bank Charges',
          bankSource: bankAccount,
          sourceVoucher: voucherCode,
          description: `[${voucherCode}] Bank Charges (1.16%) & Govt Tax (7.41%) for ${refName} [Bank: ${bankAccount}] | Note: ${description}`,
          debit: bankCharges + govtTax,
          credit: 0,
          category: 'bank_charges'
        });

        localStorage.setItem('amr_general_ledger', JSON.stringify(ledger));

        settlementForm.reset();
        delete settlementForm.dataset.editId;
        window.closeSettlementModal();
        window.renderSettlementTable();
        alert(
          editId
            ? `Settlement record updated (${voucherCode})!`
            : `Settlement record saved (${voucherCode}) and posted to ledgers successfully!`
        );
      });
    }

    const tfSelect = document.getElementById('settlementTimeframeFilter');
    const customRange = document.getElementById('settlementCustomDateRange');
    tfSelect?.addEventListener('change', () => {
      if (customRange) {
        customRange.style.display = tfSelect.value === 'custom' ? 'flex' : 'none';
      }
      window.renderSettlementTable();
    });

    ['settlementBankFilter', 'settlementYearFilter', 'settlementDateFrom', 'settlementDateTo'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', window.renderSettlementTable);
    });

    document.getElementById('resetSettlementFiltersBtn')?.addEventListener('click', () => {
      const tf = document.getElementById('settlementTimeframeFilter');
      const bank = document.getElementById('settlementBankFilter');
      const yr = document.getElementById('settlementYearFilter');
      const from = document.getElementById('settlementDateFrom');
      const to = document.getElementById('settlementDateTo');
      const range = document.getElementById('settlementCustomDateRange');
      if (tf) tf.value = 'all';
      if (bank) bank.value = 'all';
      if (yr) yr.value = 'all';
      if (from) from.value = '';
      if (to) to.value = '';
      if (range) range.style.display = 'none';
      window.renderSettlementTable();
    });
  });

  window.addEventListener('amr_accounts_updated', () => {
    window.populateAmrBankDropdowns();
  });
})();



// ============================================================================
// 7. BANK STATEMENT VIEW MANAGEMENT LOGIC (COMPLETE WITH VOUCHER ID)
// ============================================================================

(function () {
  if (!localStorage.getItem('amr_statement_records')) {
    localStorage.setItem('amr_statement_records', JSON.stringify([]));
  }

  function getLocalDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateStatementVoucherCode(dateStr, existingRecords = []) {
    const cleanDate =
      String(dateStr || getLocalDateString()).replace(/[^0-9]/g, '').slice(0, 8) ||
      getLocalDateString().replace(/-/g, '');
    const prefix = `STMT-${cleanDate}-`;
    const used = new Set(
      existingRecords
        .map(r => String(r?.voucherCode || r?.voucherNo || r?.voucher || '').trim())
        .filter(Boolean)
    );

    let maxSeq = 0;
    used.forEach(code => {
      if (code.startsWith(prefix)) {
        const tail = parseInt(code.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    for (let i = 1; i <= 9999; i++) {
      const seq = maxSeq + i;
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) return candidate;
    }

    return `${prefix}${Date.now().toString().slice(-4)}`;
  }

  function loadStatementRecordsNormalized() {
    let parsed = [];
    try {
      const raw = JSON.parse(localStorage.getItem('amr_statement_records') || '[]');
      parsed = Array.isArray(raw) ? raw : [];
    } catch {
      parsed = [];
    }

    let changed = false;
    const seenCodes = new Set();

    const normalized = parsed.map((rec, idx) => {
      const copy = rec && typeof rec === 'object' ? { ...rec } : {};
      if (!copy.id) {
        copy.id = `stmt_${Date.now()}_${idx}`;
        changed = true;
      }
      if (!copy.date) {
        copy.date = getLocalDateString();
        changed = true;
      }
      copy.amount = Number(copy.amount) || 0;

      let code = String(copy.voucherCode || copy.voucherNo || copy.voucher || '').trim();
      if (!code || seenCodes.has(code)) {
        code = generateStatementVoucherCode(copy.date, [
          ...parsed.slice(0, idx),
          ...Array.from(seenCodes).map(v => ({ voucherCode: v }))
        ]);
        changed = true;
      }

      seenCodes.add(code);
      if (copy.voucherCode !== code || copy.voucherNo !== code || copy.voucher !== code) {
        copy.voucherCode = code;
        copy.voucherNo = code;
        copy.voucher = code;
        changed = true;
      }

      return copy;
    });

    if (changed) {
      try {
        localStorage.setItem('amr_statement_records', JSON.stringify(normalized));
      } catch {
        // Ignore storage errors during read normalization
      }
    }

    return normalized;
  }

  let statementRecords = loadStatementRecordsNormalized();
  const statementModal = document.getElementById('statementModal');
  const statementForm = document.getElementById('statementForm');

  document.addEventListener('click', (e) => {
    if (e.target.closest('.open-statement-modal')) {
      if (statementModal) {
        statementModal.style.display = 'flex';
        const dateInput = document.getElementById('modalStatementDate');
        if (dateInput) dateInput.value = getLocalDateString();
      }
    }
  });

  const closeStatementModalBtn = document.getElementById('closeStatementModalBtn');
  if (closeStatementModalBtn) {
    closeStatementModalBtn.addEventListener('click', () => {
      if (statementModal) statementModal.style.display = 'none';
    });
  }

  if (statementForm) {
    statementForm.addEventListener('submit', (e) => {
      e.preventDefault();
      statementRecords = loadStatementRecordsNormalized();

      const bank = (document.getElementById('modalStatementBank')?.value || '').trim();
      const name = (document.getElementById('modalStatementName')?.value || '').trim();
      const date = document.getElementById('modalStatementDate')?.value || getLocalDateString();
      const amount = parseFloat(document.getElementById('modalStatementAmount')?.value) || 0;
      const fileInput = document.getElementById('modalStatementFile');
      const voucherCode = generateStatementVoucherCode(date, statementRecords);

      const record = {
        id: `stmt_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
        voucherCode,
        voucherNo: voucherCode,
        voucher: voucherCode,
        bank,
        name,
        date,
        amount,
        fileName: '',
        fileData: ''
      };

      if (fileInput && fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        record.fileName = file.name;
        const reader = new FileReader();
        reader.onload = function (event) {
          record.fileData = String(event.target?.result || '');
          saveStatementRecord(record);
        };
        reader.readAsDataURL(file);
      } else {
        saveStatementRecord(record);
      }
    });
  }

  function saveStatementRecord(record) {
    statementRecords.push(record);
    try {
      localStorage.setItem('amr_statement_records', JSON.stringify(statementRecords));
      window.dispatchEvent(new CustomEvent('amr_statement_updated', { detail: { records: statementRecords } }));
    } catch {
      alert('Storage limit reached while saving statement record. Try a smaller file or remove old records.');
      statementRecords.pop();
      return;
    }
    if (statementForm) statementForm.reset();
    if (statementModal) statementModal.style.display = 'none';
    renderStatementView();
  }

  window.deleteStatementRecord = function (id) {
    if (confirm('Are you sure you want to delete this statement record?')) {
      statementRecords = loadStatementRecordsNormalized().filter(s => s.id !== id);
      localStorage.setItem('amr_statement_records', JSON.stringify(statementRecords));
      window.dispatchEvent(new CustomEvent('amr_statement_updated', { detail: { records: statementRecords } }));
      renderStatementView();
    }
  };

  window.printStatementVoucher = function (id) {
    statementRecords = loadStatementRecordsNormalized();
    const rec = statementRecords.find(r => r.id === id);
    if (!rec) return;

    const win = window.open('', '_blank', 'width=700,height=560');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print voucher.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Bank Statement Voucher - ${escapeHtml(rec.voucherCode)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
          .voucher { border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; max-width: 620px; margin: 0 auto; }
          .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 18px; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .lbl { color: #6b7280; font-weight: 600; }
          .amt { font-size: 18px; font-weight: 700; color: #059669; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <div class="voucher">
          <div class="hdr">
            <div>
              <h2 style="margin:0;">AMR Management System</h2>
              <small>Bank Statement Voucher</small>
            </div>
            <div style="text-align:right;">
              <div><strong>Voucher ID:</strong> ${escapeHtml(rec.voucherCode)}</div>
              <div><strong>Date:</strong> ${escapeHtml(rec.date)}</div>
            </div>
          </div>
          <div class="row"><span class="lbl">Statement Name:</span><span>${escapeHtml(rec.name)}</span></div>
          <div class="row"><span class="lbl">Bank Account:</span><span>${escapeHtml(rec.bank)}</span></div>
          <div class="row"><span class="lbl">Amount:</span><span class="amt">${Number(rec.amount || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Attached File:</span><span>${escapeHtml(rec.fileName || 'No File')}</span></div>
          <div style="margin-top:22px;display:flex;justify-content:space-between;">
            <button onclick="window.print()">Print Voucher</button>
            <button onclick="window.close()">Close</button>
          </div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
  };

  function renderStatementView() {
    const tbody = document.getElementById('statementTableBody');
    if (!tbody) return;

    statementRecords = loadStatementRecordsNormalized();

    const bankFilter = document.getElementById('statementBankFilter')?.value || 'all';
    const tfFilter = document.getElementById('statementTimeframeFilter')?.value || 'all';
    const customContainer = document.getElementById('statementCustomDateRange');

    if (customContainer) {
      customContainer.style.display = tfFilter === 'custom' ? 'flex' : 'none';
    }

    const filteredRecords = statementRecords.filter(r => {
      const matchBank = bankFilter === 'all' || r.bank === bankFilter;
      let matchTime = true;

      if (tfFilter === 'custom' && r.date) {
        const fromVal = document.getElementById('statementDateFrom')?.value;
        const toVal = document.getElementById('statementDateTo')?.value;
        if (fromVal && toVal) {
          const recDate = new Date(r.date);
          recDate.setHours(0, 0, 0, 0);
          const fDate = new Date(fromVal);
          fDate.setHours(0, 0, 0, 0);
          const tDate = new Date(toVal);
          tDate.setHours(0, 0, 0, 0);
          matchTime = recDate >= fDate && recDate <= tDate;
        }
      }

      return matchBank && matchTime;
    });

    let totalAmount = 0;
    filteredRecords.forEach(r => {
      totalAmount += Number(r.amount) || 0;
    });

    if (document.getElementById('statementRecordCount')) {
      document.getElementById('statementRecordCount').textContent = String(filteredRecords.length);
    }
    if (document.getElementById('statementTotalAmount')) {
      document.getElementById('statementTotalAmount').textContent = totalAmount.toFixed(2);
    }

    tbody.innerHTML = '';
    if (filteredRecords.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7" style="text-align: center; color: #64748b; padding: 25px;">No statement records found.</td></tr>';
      return;
    }

    filteredRecords.forEach(r => {
      let fileAction = '<span style="color: #64748b; font-size: 12px;">No File</span>';
      if (r.fileData) {
        const safeName = escapeHtml(r.fileName || 'statement_file');
        const safeHref = escapeHtml(r.fileData);
        fileAction = `
          <div style="display: flex; gap: 8px; align-items: center;">
            <span style="font-size: 12px; color: #94a3b8; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${safeName}">${safeName}</span>
            <a href="${safeHref}" download="${safeName}" style="background: #0284c7; color: #fff; padding: 4px 8px; border-radius: 4px; text-decoration: none; font-size: 11px;">Download</a>
          </div>
        `;
      }

      const voucherBadgeHtml = `<span style="display:inline-block;padding:3px 8px;border-radius:5px;background:rgba(59,130,246,0.16);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:12px;font-weight:600;white-space:nowrap;">${escapeHtml(r.voucherCode || '-')}</span>`;

      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid rgba(255,255,255,0.1)';
      row.innerHTML = `
        <td style="padding: 12px 10px;">${voucherBadgeHtml}</td>
        <td style="padding: 12px 10px; color: #94a3b8; font-size: 12px; white-space: nowrap;">${escapeHtml(r.date)}</td>
        <td style="padding: 12px 10px; color: #fff; font-weight: 500;">${escapeHtml(r.name)}</td>
        <td style="padding: 12px 10px; color: #818cf8;">${escapeHtml(r.bank)}</td>
        <td style="padding: 12px 10px; color: #4ade80; font-weight: 600;">${Number(r.amount || 0).toFixed(2)}</td>
        <td style="padding: 12px 10px;">${fileAction}</td>
        <td style="padding: 12px 10px; text-align: right; white-space: nowrap;">
          <button type="button" onclick="printStatementVoucher('${escapeHtml(r.id)}')" style="background: #0f766e; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px; margin-right: 6px;">Print</button>
          <button type="button" onclick="deleteStatementRecord('${escapeHtml(r.id)}')" style="background: #ef4444; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px;">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  }

  window.renderStatementView = renderStatementView;

  ['statementBankFilter', 'statementTimeframeFilter', 'statementDateFrom', 'statementDateTo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', renderStatementView);
  });

  const resetStmtFiltersBtn = document.getElementById('resetStatementFiltersBtn');
  if (resetStmtFiltersBtn) {
    resetStmtFiltersBtn.addEventListener('click', () => {
      const bankEl = document.getElementById('statementBankFilter');
      const tfEl = document.getElementById('statementTimeframeFilter');
      const fromEl = document.getElementById('statementDateFrom');
      const toEl = document.getElementById('statementDateTo');
      if (bankEl) bankEl.value = 'all';
      if (tfEl) tfEl.value = 'all';
      if (fromEl) fromEl.value = '';
      if (toEl) toEl.value = '';
      renderStatementView();
    });
  }

  renderStatementView();
})();


// ============================================================================
// AMR MANAGEMENT SYSTEM - COMPLETE BILLS & LEDGER MODULE (6 ACCOUNTS + VOUCHER)
// ============================================================================
(() => {
  if (window.__amrBillsLedgerModuleLoaded) return;
  window.__amrBillsLedgerModuleLoaded = true;

  const BILL_SUBHEADS = ['electricity', 'gas', 'ptcl', 'internet', 'pra', 'water'];

  const CANDIDATE_ACCOUNT_KEYS = [
    'amr_add_accounts_v1',
    'amr_add_accounts',
    'amr_accounts_list',
    'amr_accounts_v1',
    'amr_accounts',
    'amr_bank_accounts_v1',
    'amr_bank_accounts',
    'bankAccounts',
    'accounts'
  ];

  let currentActiveBillType = 'electricity';

  const SUBHEAD_LABELS = {
    electricity: 'Electricity',
    gas: 'Gas',
    ptcl: 'PTCL',
    internet: 'Internet',
    pra: 'PRA',
    water: 'Water'
  };

  function getLocalDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function toISODate(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function todayStr() {
    return toISODate(new Date()) || getLocalDateString();
  }

  function currentMonthName() {
    return new Date().toLocaleString('en-US', { month: 'long' });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readBills(type) {
    try {
      const data = JSON.parse(localStorage.getItem(`amr_${type}_bills`));
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function writeBills(type, list) {
    localStorage.setItem(`amr_${type}_bills`, JSON.stringify(list));
  }

  function readLedger() {
    try {
      const data = JSON.parse(localStorage.getItem('amr_general_ledger'));
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function writeLedger(entries) {
    localStorage.setItem('amr_general_ledger', JSON.stringify(entries));
  }

  // Uses the same YYYYMMDD-0001 sequence logic as generateStatementVoucherCode / generateSettlementVoucherCode
  function generateBillVoucherCode(dateStr, existingRecords = []) {
    const cleanDate =
      String(dateStr || getLocalDateString()).replace(/[^0-9]/g, '').slice(0, 8) ||
      getLocalDateString().replace(/-/g, '');
    const rawPrefix = String(window.AMR_BILL_VOUCHER_PREFIX || 'BILL').trim().toUpperCase();
    const prefix = `${rawPrefix}-${cleanDate}-`;

    const allExisting = [
      ...existingRecords,
      ...BILL_SUBHEADS.flatMap((sub) => readBills(sub)),
      ...readLedger()
    ];

    const used = new Set(
      allExisting
        .map((r) => String(r?.voucherCode || r?.voucherNo || r?.voucher || r?.sourceVoucher || '').trim())
        .filter(Boolean)
    );

    let maxSeq = 0;
    used.forEach((code) => {
      if (code.startsWith(prefix)) {
        const tail = parseInt(code.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    for (let i = 1; i <= 9999; i += 1) {
      const seq = maxSeq + i;
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) return candidate;
    }

    return `${prefix}${Date.now().toString().slice(-4)}`;
  }

  function renderVoucherBadge(voucherCode) {
    return `<span style="display:inline-block;padding:3px 8px;border-radius:5px;background:rgba(59,130,246,0.16);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:12px;font-weight:600;white-space:nowrap;">${escapeHtml(voucherCode || '-')}</span>`;
  }

  function extractAccountLabel(item) {
    if (typeof item === 'string') return item.trim();
    if (!item || typeof item !== 'object') return '';
    const label = String(
      item.accountName ??
        item.account_name ??
        item.title ??
        item.name ??
        item.account ??
        item.bankName ??
        item.bank ??
        ''
    ).trim();
    const num = String(
      item.accountNumber ??
        item.account_number ??
        item.accNo ??
        item.number ??
        ''
    ).trim();
    if (label && num && !label.includes(num)) {
      return `${label} (${num})`;
    }
    return label || num;
  }

  function readAccountsFromKey(key) {
    if (!key) return [];
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);

      if (Array.isArray(parsed)) {
        return parsed.map(extractAccountLabel).filter(Boolean);
      }
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.accounts)) {
          return parsed.accounts.map(extractAccountLabel).filter(Boolean);
        }
        if (Array.isArray(parsed.items)) {
          return parsed.items.map(extractAccountLabel).filter(Boolean);
        }
      }
      return [];
    } catch {
      return [];
    }
  }

  function getConfiguredAccounts() {
    const cleanList = (arr) => {
      const out = [];
      const seen = new Set();
      arr.forEach((raw) => {
        const clean = String(raw || '').trim();
        if (!clean) return;
        const lower = clean.toLowerCase();
        if (
          lower === 'select account' ||
          lower === '-- select account --' ||
          lower === 'all' ||
          lower === 'all accounts' ||
          lower === 'default account'
        ) {
          return;
        }
        if (!seen.has(lower)) {
          seen.add(lower);
          out.push(clean);
        }
      });
      return out;
    };

    if (window.AMR_ADD_ACCOUNTS_KEY) {
      const explicit = cleanList(readAccountsFromKey(window.AMR_ADD_ACCOUNTS_KEY));
      if (explicit.length > 0) return explicit;
    }

    const allKeyNames = new Set(CANDIDATE_ACCOUNT_KEYS);
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (
        k &&
        k !== 'amr_general_ledger' &&
        k !== 'amr_statement_records' &&
        k !== 'amr_settlement_records' &&
        !k.endsWith('_bills') &&
        /account/i.test(k) &&
        !/settlement|loan|employee|salary|attendance|department/i.test(k)
      ) {
        allKeyNames.add(k);
      }
    }

    let bestList = [];
    allKeyNames.forEach((key) => {
      const list = cleanList(readAccountsFromKey(key));
      if (list.length > bestList.length) {
        bestList = list;
      }
    });

    return bestList;
  }

  let isPopulatingAccounts = false;

  function populateBillAccountDropdown(selectedValue = '') {
    const select =
      document.getElementById('billAccountInput') ||
      document.getElementById('modalBillAccount');
    if (!select || isPopulatingAccounts) return;

    isPopulatingAccounts = true;
    try {
      const accounts = getConfiguredAccounts();
      const prev = selectedValue || select.value;

      select.innerHTML =
        `<option value="">-- Select Account --</option>` +
        accounts
          .map((acc) => `<option value="${escapeHtml(acc)}">${escapeHtml(acc)}</option>`)
          .join('');

      if (prev && accounts.includes(prev)) {
        select.value = prev;
      } else if (accounts.length === 1) {
        select.value = accounts[0];
      }
    } finally {
      isPopulatingAccounts = false;
    }
  }

  function watchAccountDropdownAgainstOverwrite() {
    const select =
      document.getElementById('billAccountInput') ||
      document.getElementById('modalBillAccount');
    if (!select || select.dataset.accountGuardBound === 'true') return;
    select.dataset.accountGuardBound = 'true';

    const observer = new MutationObserver(() => {
      if (isPopulatingAccounts) return;
      const expectedCount = getConfiguredAccounts().length + 1;
      if (expectedCount > 1 && select.options.length !== expectedCount) {
        populateBillAccountDropdown();
      }
    });

    observer.observe(select, { childList: true });
  }

  function getBillModalElement() {
    return document.getElementById('addBillModal') || document.getElementById('amrBillModal');
  }

  function getBillFormElement() {
    return document.getElementById('globalAddBillForm') || document.getElementById('amrBillForm');
  }

  function openBillModalForType(rawType) {
    const type = String(rawType || '').trim().toLowerCase();
    if (!BILL_SUBHEADS.includes(type)) return;

    currentActiveBillType = type;
    const modal = getBillModalElement();
    if (!modal) {
      alert('Bill modal (#addBillModal) was not found in HTML.');
      return;
    }

    const hiddenType = document.getElementById('modalBillType');
    if (hiddenType) hiddenType.value = type;

    const titleEl =
      document.getElementById('modalTitle') ||
      document.getElementById('billModalTitle');
    if (titleEl) {
      titleEl.textContent = `Add ${SUBHEAD_LABELS[type]} Bill Record`;
    }

    const dateInput =
      document.getElementById('billDateInput') ||
      document.getElementById('modalBillDate');
    if (dateInput && !dateInput.value) {
      dateInput.value = todayStr();
    }

    const monthInput =
      document.getElementById('billMonthInput') ||
      document.getElementById('modalBillMonth');
    if (monthInput && !monthInput.value) {
      monthInput.value = currentMonthName();
    }

    populateBillAccountDropdown();
    watchAccountDropdownAgainstOverwrite();

    const rangeGroup = document.getElementById('modalCustomDateRangeGroup');
    if (rangeGroup) rangeGroup.style.display = 'none';

    const singleDateGroup = document.getElementById('singleDateGroup');
    if (singleDateGroup) singleDateGroup.style.display = 'block';

    modal.style.display = 'flex';
  }

  function closeBillModal() {
    const modal = getBillModalElement();
    const form = getBillFormElement();
    if (form) form.reset();
    if (modal) modal.style.display = 'none';
  }

  function postToLedgerSubhead(entry) {
    const ledgerEntries = readLedger().filter((item) => item?.id !== entry.id);
    ledgerEntries.push(entry);
    writeLedger(ledgerEntries);
    window.dispatchEvent(new CustomEvent('amr_ledger_updated', { detail: { entry } }));
  }

  function saveBillRecord(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();

    const hiddenType = document.getElementById('modalBillType')?.value?.trim().toLowerCase();
    const type = BILL_SUBHEADS.includes(hiddenType)
      ? hiddenType
      : BILL_SUBHEADS.includes(currentActiveBillType)
      ? currentActiveBillType
      : 'electricity';

    const billName =
      (
        document.getElementById('billNameInput')?.value ||
        document.getElementById('modalBillName')?.value ||
        ''
      ).trim() || `${SUBHEAD_LABELS[type]} Bill`;

    const account =
      (
        document.getElementById('billAccountInput')?.value ||
        document.getElementById('modalBillAccount')?.value ||
        ''
      ).trim() || 'Default Account';

    const month =
      document.getElementById('billMonthInput')?.value ||
      document.getElementById('modalBillMonth')?.value ||
      currentMonthName();

    const customDate =
      toISODate(
        document.getElementById('billDateInput')?.value ||
          document.getElementById('modalBillDate')?.value
      ) || todayStr();

    const totalAmount =
      parseFloat(
        document.getElementById('billTotalInput')?.value ??
          document.getElementById('modalBillAmount')?.value ??
          '0'
      ) || 0;

    const gst =
      parseFloat(
        document.getElementById('billGstInput')?.value ??
          document.getElementById('modalBillGst')?.value ??
          '0'
      ) || 0;

    const holdingTax =
      parseFloat(
        document.getElementById('billHoldingInput')?.value ??
          document.getElementById('modalBillHoldingTax')?.value ??
          '0'
      ) || 0;

    const fileInput =
      document.getElementById('billImageInput') ||
      document.getElementById('modalBillFile');

    if (!(totalAmount > 0)) {
      alert('Please enter a valid total amount greater than 0.');
      return;
    }

    const netAmount = totalAmount - (gst + holdingTax);
    const records = readBills(type);
    const recordId = `bill_${type}_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const voucherCode = generateBillVoucherCode(customDate, records);

    const newRecord = {
      id: recordId,
      voucherCode,
      voucherNo: voucherCode,
      voucher: voucherCode,
      subhead: type,
      billName,
      account,
      month,
      customDate,
      date: customDate,
      totalAmount,
      gst,
      holdingTax,
      netAmount,
      fileName: '',
      fileData: ''
    };

    const finalizeSave = () => {
      records.push(newRecord);
      writeBills(type, records);

      postToLedgerSubhead({
        id: recordId,
        voucherCode,
        voucherNo: voucherCode,
        voucher: voucherCode,
        sourceVoucher: voucherCode,
        date: customDate,
        subhead: `${SUBHEAD_LABELS[type]} Expense`,
        account,
        description: `[${voucherCode}] ${billName} | ${account} (Month: ${month || '-'})`,
        debit: netAmount,
        credit: 0,
        category: type
      });

      closeBillModal();
      renderBillTableDirect(type);
      alert(`${SUBHEAD_LABELS[type]} bill (${voucherCode}) saved under ${account} and posted to ledger!`);
    };

    if (fileInput && fileInput.files && fileInput.files[0]) {
      const file = fileInput.files[0];
      newRecord.fileName = file.name;
      const reader = new FileReader();
      reader.onload = (evt) => {
        newRecord.fileData = typeof evt.target?.result === 'string' ? evt.target.result : '';
        finalizeSave();
      };
      reader.onerror = () => finalizeSave();
      reader.readAsDataURL(file);
    } else {
      finalizeSave();
    }
  }

  function updateCards(type, total, gst, holding, net) {
    const tEl = document.getElementById(`${type}TotalBill`);
    const gEl = document.getElementById(`${type}Gst`);
    const hEl = document.getElementById(`${type}Holding`);
    const nEl = document.getElementById(`${type}Net`);

    if (tEl) tEl.textContent = Number(total || 0).toFixed(2);
    if (gEl) gEl.textContent = Number(gst || 0).toFixed(2);
    if (hEl) hEl.textContent = Number(holding || 0).toFixed(2);
    if (nEl) nEl.textContent = Number(net || 0).toFixed(2);
  }

  function getFilteredBillsForType(type) {
    const allRecords = readBills(type);
    const timeframe = document.getElementById(`${type}TimeframeFilter`)?.value || 'all';
    const fromDate = toISODate(document.getElementById(`${type}DateFrom`)?.value || '');
    const toDate = toISODate(document.getElementById(`${type}DateTo`)?.value || '');

    if (timeframe !== 'custom' && !fromDate && !toDate) {
      return allRecords;
    }

    return allRecords.filter((rec) => {
      const recDate = toISODate(rec.customDate || rec.date);
      if (!recDate) return true;
      if (fromDate && recDate < fromDate) return false;
      if (toDate && recDate > toDate) return false;
      return true;
    });
  }

  function renderBillTableDirect(rawType) {
    const type = String(rawType || '').trim().toLowerCase();
    const tbody = document.getElementById(`${type}TableBody`);
    if (!tbody) return;

    const records = getFilteredBillsForType(type);
    tbody.innerHTML = '';

    if (records.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: #94a3b8; padding: 20px;">No ${escapeHtml(SUBHEAD_LABELS[type] || type)} bills recorded yet.</td></tr>`;
      updateCards(type, 0, 0, 0, 0);
      return;
    }

    let sumTotal = 0;
    let sumGst = 0;
    let sumHolding = 0;
    let sumNet = 0;

    records.forEach((r, idx) => {
      const total = Number(r.totalAmount || 0);
      const gst = Number(r.gst || 0);
      const holding = Number(r.holdingTax || 0);
      const net = Number(r.netAmount ?? total);
      const vch =
        r.voucherCode ||
        r.voucherNo ||
        r.voucher ||
        generateBillVoucherCode(r.customDate || r.date, records.slice(0, idx));

      sumTotal += total;
      sumGst += gst;
      sumHolding += holding;
      sumNet += net;

      let fileHtml = '<span style="color: #64748b; font-size: 11px;">No Image</span>';
      if (r.fileData) {
        fileHtml = `<a href="${r.fileData}" download="${escapeHtml(r.fileName || `${type}-receipt`)}" style="background: #0284c7; color: #fff; padding: 3px 8px; border-radius: 4px; text-decoration: none; font-size: 11px;">⬇️ View</a>`;
      }

      tbody.innerHTML += `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
          <td style="padding: 10px;">${renderVoucherBadge(vch)}</td>
          <td style="padding: 10px; color: #fff; font-weight: 500;">${escapeHtml(r.billName || '')}</td>
          <td style="padding: 10px; color: #94a3b8;">${escapeHtml(r.month || r.customDate || '-')}</td>
          <td style="padding: 10px; color: #fff; font-weight: 600;">${total.toFixed(2)}</td>
          <td style="padding: 10px; color: #f87171;">${gst.toFixed(2)}</td>
          <td style="padding: 10px; color: #f87171;">${holding.toFixed(2)}</td>
          <td style="padding: 10px; color: #4ade80; font-weight: bold;">${net.toFixed(2)}</td>
          <td style="padding: 10px;">${fileHtml}</td>
          <td style="padding: 10px; text-align: right;">
            <button type="button" onclick="deleteBillDirect('${type}', '${escapeHtml(r.id)}')" style="background: #ef4444; color: white; border: none; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Delete</button>
          </td>
        </tr>
      `;
    });

    updateCards(type, sumTotal, sumGst, sumHolding, sumNet);
  }

  function deleteBillDirect(rawType, id) {
    const type = String(rawType || '').trim().toLowerCase();
    if (!BILL_SUBHEADS.includes(type)) return;
    if (!confirm('Are you sure you want to delete this bill?')) return;

    const updatedBills = readBills(type).filter((r) => r.id !== id);
    writeBills(type, updatedBills);

    const updatedLedger = readLedger().filter((entry) => entry?.id !== id);
    writeLedger(updatedLedger);

    renderBillTableDirect(type);
    window.dispatchEvent(new CustomEvent('amr_ledger_updated', { detail: { deletedId: id, type } }));
  }

  function printBillSection(rawType) {
    const type = String(rawType || '').trim().toLowerCase();
    if (!BILL_SUBHEADS.includes(type)) return;
    const label = SUBHEAD_LABELS[type];
    const records = getFilteredBillsForType(type);

    const rowsHtml = records
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(r.voucherCode || r.voucherNo || r.voucher || '-')}</td>
          <td>${escapeHtml(r.billName || '')}</td>
          <td>${escapeHtml(r.month || r.customDate || '-')}</td>
          <td>${Number(r.totalAmount || 0).toFixed(2)}</td>
          <td>${Number(r.gst || 0).toFixed(2)}</td>
          <td>${Number(r.holdingTax || 0).toFixed(2)}</td>
          <td>${Number(r.netAmount ?? r.totalAmount ?? 0).toFixed(2)}</td>
          <td>${escapeHtml(r.fileName || 'No Image')}</td>
        </tr>`
      )
      .join('');

    const win = window.open('', '_blank', 'width=900,height=620');
    if (!win) return;
    win.document.write(`
      <html><head><title>${escapeHtml(label)} Bills Report</title>
      <style>
        body{font-family:Arial,sans-serif;padding:24px;color:#111;}
        table{width:100%;border-collapse:collapse;margin-top:16px;}
        th,td{border:1px solid #ccc;padding:8px;text-align:left;font-size:12px;}
      </style></head><body>
      <h2>${escapeHtml(label)} Bills Report</h2>
      <table>
        <thead>
          <tr><th>Voucher ID</th><th>Bill Name</th><th>Month</th><th>Total Amount</th><th>GST</th><th>Holding Tax</th><th>Net Amount</th><th>Receipt Image</th></tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="8">No records found.</td></tr>'}</tbody>
      </table>
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  }

  function bindSubheadFilters() {
    BILL_SUBHEADS.forEach((type) => {
      const tfSelect = document.getElementById(`${type}TimeframeFilter`);
      const rangeBox = document.getElementById(`${type}CustomDateRange`);
      const fromInput = document.getElementById(`${type}DateFrom`);
      const toInput = document.getElementById(`${type}DateTo`);
      const resetBtn = document.getElementById(`reset${SUBHEAD_LABELS[type]}FiltersBtn`);

      if (tfSelect && tfSelect.dataset.billFilterBound !== 'true') {
        tfSelect.dataset.billFilterBound = 'true';
        tfSelect.addEventListener('change', () => {
          if (rangeBox) {
            rangeBox.style.display = tfSelect.value === 'custom' ? 'flex' : 'none';
          }
          renderBillTableDirect(type);
        });
      }

      [fromInput, toInput].forEach((input) => {
        if (input && input.dataset.billDateBound !== 'true') {
          input.dataset.billDateBound = 'true';
          input.addEventListener('change', () => renderBillTableDirect(type));
        }
      });

      if (resetBtn && resetBtn.dataset.billResetBound !== 'true') {
        resetBtn.dataset.billResetBound = 'true';
        resetBtn.addEventListener('click', () => {
          if (tfSelect) tfSelect.value = 'all';
          if (rangeBox) rangeBox.style.display = 'none';
          if (fromInput) fromInput.value = '';
          if (toInput) toInput.value = '';
          renderBillTableDirect(type);
        });
      }
    });
  }

  document.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest('.open-add-bill-modal');
      if (!btn) return;
      const type = String(btn.getAttribute('data-bill-type') || '').trim().toLowerCase();
      if (!BILL_SUBHEADS.includes(type)) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      openBillModalForType(type);
    },
    true
  );

  function initBillsModule() {
    populateBillAccountDropdown();
    watchAccountDropdownAgainstOverwrite();

    const form = getBillFormElement();
    if (form && form.dataset.billSubmitBound !== 'true') {
      form.dataset.billSubmitBound = 'true';
      form.addEventListener('submit', saveBillRecord);
    }

    const saveBtn = document.getElementById('saveBillBtn');
    if (saveBtn && saveBtn.dataset.billSaveClickBound !== 'true') {
      saveBtn.dataset.billSaveClickBound = 'true';
      saveBtn.addEventListener('click', saveBillRecord);
    }

    const cancelBtn = document.getElementById('closeModalBtn');
    if (cancelBtn && cancelBtn.dataset.billCloseBound !== 'true') {
      cancelBtn.dataset.billCloseBound = 'true';
      cancelBtn.addEventListener('click', closeBillModal);
    }

    bindSubheadFilters();
    BILL_SUBHEADS.forEach((type) => renderBillTableDirect(type));
  }

  window.closeBillModal = closeBillModal;
  window.saveBillRecord = saveBillRecord;
  window.renderBillTableDirect = renderBillTableDirect;
  window.deleteBillDirect = deleteBillDirect;
  window.printBillSection = printBillSection;
  window.populateBillAccountDropdown = populateBillAccountDropdown;

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initBillsModule);
  } else {
    initBillsModule();
  }
})();

 
// ============================================================================
// AMR MANAGEMENT SYSTEM - COMPLETE RAW MATERIAL LEDGER MODULE
// ============================================================================
(() => {
  if (window.__amrRawMaterialModuleLoaded) return;
  window.__amrRawMaterialModuleLoaded = true;

  const STORAGE_KEYS = [
    'amr_raw_material_records',
    'amr_raw_material_ledger',
    'amr_raw_materials_v1',
    'amr_raw_materials'
  ];

  const PRIMARY_ADD_ACCOUNT_KEYS = [
    'amr_add_accounts_v1',
    'amr_add_accounts',
    'amr_accounts_list',
    'amr_accounts_v1',
    'amr_accounts'
  ];

  const SECONDARY_ACCOUNT_KEYS = [
    'amr_bank_accounts_v1',
    'amr_bank_accounts',
    'bankAccounts',
    'accounts'
  ];

  const MODAL_SELECTORS = [
    '#rawMaterialModal',
    '#addRawMaterialModal',
    '#rmModal',
    '#addMaterialModal',
    '#materialModal',
    '#rawModal',
    '#addRawModal',
    '#rawMaterialStockModal',
    '#addRawMaterialStockModal'
  ];

  const OPEN_BUTTON_SELECTORS = [
    '.open-raw-modal',
    '#openRawMaterialModalBtn',
    '#openRawMaterialModal',
    '#addRawMaterialBtn',
    '#addMaterialBtn',
    '.open-raw-material-modal',
    '.open-add-material-modal',
    '.open-add-bill-modal[data-bill-type="raw_material"]',
    '.open-add-bill-modal[data-bill-type="raw-material"]',
    '.open-add-bill-modal[data-bill-type="material"]'
  ];

  const CLOSE_BUTTON_SELECTORS = [
    '#closeRawMaterialModalBtn',
    '#cancelRawMaterialModalBtn',
    '#closeRmModalBtn',
    '#cancelRmModalBtn',
    '#closeMaterialModalBtn',
    '#cancelMaterialModalBtn',
    '#closeRawModalBtn',
    '#cancelRawModalBtn',
    '.close-raw-modal',
    '.cancel-raw-modal',
    '[data-dismiss="modal"]',
    '[data-bs-dismiss="modal"]'
  ];

  function getLocalDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function toISODate(val) {
    if (!val) return '';
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getStorageKey() {
    if (window.AMR_RAW_MATERIAL_STORAGE_KEY) return window.AMR_RAW_MATERIAL_STORAGE_KEY;
    for (const k of STORAGE_KEYS) {
      if (localStorage.getItem(k)) return k;
    }
    return 'amr_raw_material_records';
  }

  function readRawMaterials() {
    const key = getStorageKey();
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeRawMaterials(records) {
    const key = getStorageKey();
    localStorage.setItem(key, JSON.stringify(records));
    window.dispatchEvent(new CustomEvent('amr_raw_material_updated', { detail: { records } }));
  }

  function readLedger() {
    try {
      const parsed = JSON.parse(localStorage.getItem('amr_general_ledger') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeLedger(entries) {
    localStorage.setItem('amr_general_ledger', JSON.stringify(entries));
  }

  function generateRawMaterialVoucherCode(dateStr, existingRecords = []) {
    const cleanDate =
      String(dateStr || getLocalDateString()).replace(/[^0-9]/g, '').slice(0, 8) ||
      getLocalDateString().replace(/-/g, '');
    const rawPrefix = String(window.AMR_RM_VOUCHER_PREFIX || 'RM').trim().toUpperCase();
    const prefix = `${rawPrefix}-${cleanDate}-`;

    const allExisting = [...existingRecords, ...readRawMaterials(), ...readLedger()];
    const used = new Set(
      allExisting
        .map((r) => String(r?.voucherCode || r?.voucherNo || r?.voucher || r?.sourceVoucher || '').trim())
        .filter(Boolean)
    );

    let maxSeq = 0;
    used.forEach((code) => {
      if (code.startsWith(prefix)) {
        const tail = parseInt(code.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    for (let i = 1; i <= 9999; i += 1) {
      const seq = maxSeq + i;
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) return candidate;
    }

    return `${prefix}${Date.now().toString().slice(-4)}`;
  }

  function renderVoucherBadge(voucherCode) {
    return `<span style="display:inline-block;padding:3px 8px;border-radius:5px;background:rgba(59,130,246,0.16);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:12px;font-weight:600;white-space:nowrap;">${escapeHtml(voucherCode || '-')}</span>`;
  }

  function isPlaceholderOptionLabel(label) {
    const lower = String(label || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!lower) return true;

    const blockedExact = new Set([
      'select account',
      '-- select account --',
      'select account head',
      '-- select account head --',
      'no accounts added yet.',
      'no accounts added yet',
      'all',
      'all accounts'
    ]);
    if (blockedExact.has(lower)) return true;

    return /no accounts added/i.test(lower);
  }

  // Deduplicates variants such as "Continental Askari" vs "Continental (Askari)"
  // while preserving a single "Account Transfer" entry.
  function normalizeAccountDedupKey(label) {
    const cleaned = String(label || '')
      .replace(/[()[\]]/g, ' ')
      .replace(/\s*[-–—|]\s*/g, ' ')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');

    if (/^account\s*transfer(\s+.*)?$/i.test(cleaned)) {
      return 'account transfer';
    }

    return cleaned.replace(/\b(askari|bank|account|head)\b/gi, ' ').trim().replace(/\s+/g, ' ');
  }

  function cleanAccountList(arr) {
    const out = [];
    const seenKeys = new Set();

    (Array.isArray(arr) ? arr : []).forEach((raw) => {
      const clean = String(raw || '').replace(/\s+/g, ' ').trim();
      if (isPlaceholderOptionLabel(clean)) return;

      const dedupKey = normalizeAccountDedupKey(clean) || clean.toLowerCase();
      if (seenKeys.has(dedupKey)) return;

      seenKeys.add(dedupKey);
      out.push(dedupKey === 'account transfer' ? 'Account Transfer' : clean);
    });

    return out;
  }

  function extractAccountLabel(item) {
    if (typeof item === 'string') return item.trim();
    if (!item || typeof item !== 'object') return '';

    const label = String(
      item.accountName ??
        item.account_name ??
        item.title ??
        item.name ??
        item.account ??
        item.bankName ??
        item.bank ??
        ''
    ).trim();

    const num = String(
      item.accountNumber ??
        item.account_number ??
        item.accNo ??
        item.number ??
        ''
    ).trim();

    if (!label && !num) return '';
    if (label && num && !label.includes(num)) {
      return `${label} (${num})`;
    }
    return label || num;
  }

  function readAccountsFromKey(key) {
    if (!key) return [];
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(extractAccountLabel).filter(Boolean);
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.accounts)) return parsed.accounts.map(extractAccountLabel).filter(Boolean);
        if (Array.isArray(parsed.items)) return parsed.items.map(extractAccountLabel).filter(Boolean);
      }
      return [];
    } catch {
      return [];
    }
  }

  function getConfiguredAccounts() {
    if (window.AMR_ADD_ACCOUNTS_KEY) {
      const explicit = cleanAccountList(readAccountsFromKey(window.AMR_ADD_ACCOUNTS_KEY));
      if (explicit.length > 0) return explicit;
    }

    for (const key of PRIMARY_ADD_ACCOUNT_KEYS) {
      const list = cleanAccountList(readAccountsFromKey(key));
      if (list.length > 0) return list;
    }

    for (const key of SECONDARY_ACCOUNT_KEYS) {
      const list = cleanAccountList(readAccountsFromKey(key));
      if (list.length > 0) return list;
    }

    return [];
  }

  function getRawMaterialAccountSelect() {
    return (
      document.getElementById('modalRawAccount') ||
      document.getElementById('rawMaterialAccountInput') ||
      document.getElementById('modalRawMaterialAccount') ||
      document.getElementById('rmAccountInput') ||
      document.getElementById('materialAccountInput')
    );
  }

  function sanitizeAndSyncRawMaterialAccountDropdown(selectedValue = '') {
    const select = getRawMaterialAccountSelect();
    if (!select) return;

    const configured = getConfiguredAccounts();
    const existingOptionTexts = [...(select.options || [])].map((opt) =>
      String(opt.value || opt.textContent || '').trim()
    );
    const sourceList = cleanAccountList([...configured, ...existingOptionTexts]);
    const prev = selectedValue || select.value;

    const nextHtml =
      `<option value="">-- Select Account Head --</option>` +
      sourceList.map((acc) => `<option value="${escapeHtml(acc)}">${escapeHtml(acc)}</option>`).join('');

    if (select.innerHTML !== nextHtml) {
      select.innerHTML = nextHtml;
    }

    if (prev && sourceList.includes(prev)) {
      select.value = prev;
    } else if (sourceList.length === 1) {
      select.value = sourceList[0];
    }
  }

  function getRawMaterialModal() {
    for (const sel of MODAL_SELECTORS) {
      const el = document.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function getRawMaterialForm() {
    return (
      document.getElementById('rawMaterialForm') ||
      document.getElementById('addRawMaterialForm') ||
      document.getElementById('rmForm') ||
      document.getElementById('addMaterialForm') ||
      document.getElementById('materialForm')
    );
  }

  function findRawModalInput(candidates = [], fallbackRegex = null, indexFallback = -1) {
    for (const id of candidates) {
      const el = document.getElementById(id);
      if (el) return el;
    }

    const modal = getRawMaterialModal() || getRawMaterialForm() || document;
    const inputs = [...modal.querySelectorAll('input, select, textarea')];

    for (const el of inputs) {
      const idLower = String(el.id || '').toLowerCase();
      const nameLower = String(el.name || '').toLowerCase();
      const phLower = String(el.placeholder || '').toLowerCase();
      const labelText = String(el.closest('div, label')?.textContent || '').toLowerCase();

      if (
        candidates.some((c) => {
          const cl = c.toLowerCase();
          return idLower === cl || nameLower === cl;
        })
      ) {
        return el;
      }

      if (
        fallbackRegex &&
        (fallbackRegex.test(idLower) ||
          fallbackRegex.test(nameLower) ||
          fallbackRegex.test(phLower) ||
          fallbackRegex.test(labelText))
      ) {
        return el;
      }
    }

    if (indexFallback >= 0) {
      const numInputs = [...modal.querySelectorAll('input[type="number"], input[inputmode="decimal"]')];
      if (numInputs[indexFallback]) return numInputs[indexFallback];
    }

    return null;
  }

  function parsePositiveNumber(rawVal) {
    if (rawVal === undefined || rawVal === null) return NaN;
    const cleaned = String(rawVal).replace(/,/g, '').trim();
    if (!cleaned) return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function openRawMaterialModal() {
    const modal = getRawMaterialModal();
    sanitizeAndSyncRawMaterialAccountDropdown();

    const dateEl = findRawModalInput(
      [
        'rawMaterialDateInput',
        'modalRawMaterialDate',
        'modalRawDate',
        'rmDateInput',
        'materialDateInput'
      ],
      /\bdate\b/i
    );
    if (dateEl && !dateEl.value) {
      dateEl.value = getLocalDateString();
    }

    if (!modal) {
      alert('Raw material modal was not found on the page.');
      return;
    }

    modal.classList.remove('hidden', 'hide', 'd-none');
    modal.classList.add('open', 'active', 'show');
    modal.style.display = 'flex';
  }

  function closeRawMaterialModal() {
    const modal = getRawMaterialModal();
    const form = getRawMaterialForm();
    if (form) form.reset();
    if (modal) {
      modal.classList.remove('open', 'active', 'show');
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  }

  function matchesOpenMaterialButton(target) {
    if (!target || typeof target.closest !== 'function') return false;
    for (const sel of OPEN_BUTTON_SELECTORS) {
      if (target.closest(sel)) return true;
    }
    return false;
  }

  function matchesCloseMaterialButton(target) {
    if (!target || typeof target.closest !== 'function') return false;
    for (const sel of CLOSE_BUTTON_SELECTORS) {
      if (target.closest(sel)) return true;
    }

    const modal = getRawMaterialModal();
    if (!modal || !modal.contains(target)) return false;

    const btn = target.closest('button, [role="button"], a, span');
    if (!btn) return false;

    const text = (btn.textContent || '').trim().toLowerCase();
    const id = (btn.id || '').toLowerCase();
    const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
    const onclickAttr = (btn.getAttribute('onclick') || '').toLowerCase();

    if (
      text === 'cancel' ||
      text === 'close' ||
      text === '×' ||
      text === 'x' ||
      /cancel|close/i.test(id) ||
      /cancel|close/i.test(aria) ||
      /close.*modal|cancel.*modal/i.test(onclickAttr)
    ) {
      return true;
    }

    return false;
  }

  function getRawMaterialTableBody() {
    return (
      document.getElementById('rawMaterialTableBody') ||
      document.getElementById('rawMaterialLedgerBody') ||
      document.getElementById('rmTableBody') ||
      document.getElementById('materialTableBody')
    );
  }

  function computeRowMetrics(rec) {
    const qtyRaw = rec.quantity ?? rec.qty;
    const priceRaw = rec.unitPrice ?? rec.unit_price ?? rec.rate;
    const totalRaw = rec.totalCost ?? rec.total_cost ?? rec.totalAmount ?? rec.amount ?? rec.debit;

    const hasQty = qtyRaw !== undefined && qtyRaw !== null && String(qtyRaw).trim() !== '';
    const hasPrice = priceRaw !== undefined && priceRaw !== null && String(priceRaw).trim() !== '';
    const hasTotal = totalRaw !== undefined && totalRaw !== null && String(totalRaw).trim() !== '';

    const qty = hasQty
      ? Number(qtyRaw) || 0
      : hasTotal && hasPrice && Number(priceRaw) > 0
      ? Number(totalRaw) / Number(priceRaw)
      : 1;
    const unitPrice = hasPrice
      ? Number(priceRaw) || 0
      : hasTotal && qty > 0
      ? Number(totalRaw) / qty
      : 0;
    const totalCost = hasTotal ? Number(totalRaw) || 0 : qty * unitPrice;

    return { qty, unitPrice, totalCost };
  }

  function updateRawMaterialSummaryCards(entriesCount, totalQtySum, totalValuationSum) {
    const countEl = document.getElementById('rawTotalEntries');
    if (countEl) countEl.textContent = String(Number(entriesCount || 0));

    const qtyIds = ['rawTotalQty', 'rawMaterialTotalQty', 'rmTotalQty'];
    qtyIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(Number(totalQtySum || 0));
    });

    const valIds = [
      'rawTotalValuation',
      'rawMaterialTotalCost',
      'rawMaterialTotalAmount',
      'rmTotalCost',
      'rmTotalAmount',
      'totalRawMaterialCost'
    ];
    valIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = Number(totalValuationSum || 0).toFixed(2);
    });
  }

  function populateRawMaterialItemFilter(records) {
    const select = document.getElementById('rawMaterialSelectFilter');
    if (!select) return;
    const prev = select.value || 'all';
    const names = Array.from(
      new Set(
        records
          .map((r) => String(r.name || r.rawMaterialName || r.materialName || '').trim())
          .filter(Boolean)
      )
    );
    const nextHtml =
      `<option value="all">All Raw Materials (Summary)</option>` +
      names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
    if (select.innerHTML !== nextHtml) {
      select.innerHTML = nextHtml;
    }
    if (prev && (prev === 'all' || names.includes(prev))) {
      select.value = prev;
    } else {
      select.value = 'all';
    }
  }

  function getFilteredRawMaterials(allRecords) {
    const itemFilter = document.getElementById('rawMaterialSelectFilter')?.value || 'all';
    const tfFilter = document.getElementById('rawTimeframeFilter')?.value || 'all';
    const fromDate = toISODate(document.getElementById('rawDateFrom')?.value || '');
    const toDate = toISODate(document.getElementById('rawDateTo')?.value || '');

    return allRecords.filter((rec) => {
      const recName = String(rec.name || rec.rawMaterialName || rec.materialName || '').trim();
      if (itemFilter !== 'all' && recName !== itemFilter) return false;

      if (tfFilter === 'custom' || fromDate || toDate) {
        const recDate = toISODate(rec.date);
        if (recDate) {
          if (fromDate && recDate < fromDate) return false;
          if (toDate && recDate > toDate) return false;
        }
      }
      return true;
    });
  }

  function postRawMaterialToLedger(entry) {
    const ledger = readLedger().filter((item) => item?.id !== entry.id);
    ledger.push(entry);
    writeLedger(ledger);
    window.dispatchEvent(new CustomEvent('amr_ledger_updated', { detail: { entry } }));
  }

  function saveRawMaterialRecord(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();

    const nameEl = findRawModalInput(
      [
        'rawMaterialNameInput',
        'modalRawMaterialName',
        'modalRawName',
        'modalRawMaterial',
        'rmNameInput',
        'materialNameInput'
      ],
      /\b(material\s*name|raw\s*material|item\s*name|product\s*name)\b/i
    );

    const descEl = findRawModalInput(
      [
        'rawMaterialDescriptionInput',
        'modalRawMaterialDescription',
        'modalRawDesc',
        'modalRawDescription',
        'rmDescriptionInput',
        'rawMaterialDescInput'
      ],
      /\b(description|desc|remarks|notes|details)\b/i
    );

    const dateEl = findRawModalInput(
      [
        'rawMaterialDateInput',
        'modalRawMaterialDate',
        'modalRawDate',
        'rmDateInput',
        'materialDateInput'
      ],
      /\bdate\b/i
    );

    const qtyEl = findRawModalInput(
      [
        'rawMaterialQtyInput',
        'modalRawMaterialQty',
        'modalRawQty',
        'modalRawQuantity',
        'rmQtyInput',
        'rawQty'
      ],
      /\b(qty|quantity)\b/i,
      0
    );

    const priceEl = findRawModalInput(
      [
        'rawMaterialUnitPriceInput',
        'modalRawMaterialUnitPrice',
        'modalRawUnitPrice',
        'modalRawPrice',
        'modalRawRate',
        'rmUnitPriceInput'
      ],
      /\b(unit\s*price|price|rate)\b/i,
      1
    );

    const totalEl = findRawModalInput(
      [
        'rawMaterialTotalInput',
        'modalRawMaterialTotal',
        'modalRawTotal',
        'modalRawCost',
        'modalRawTotalCost',
        'rawMaterialAmountInput',
        'modalRawMaterialAmount',
        'rmTotalInput'
      ],
      /\b(total\s*cost|total|amount|cost)\b/i,
      2
    );

    const name = String(nameEl?.value || '').trim();
    const description = String(descEl?.value || '').trim() || '-';
    const account = (getRawMaterialAccountSelect()?.value || '').trim() || 'Default Account';
    const date = toISODate(dateEl?.value) || getLocalDateString();

    const parsedQty = parsePositiveNumber(qtyEl?.value);
    const parsedPrice = parsePositiveNumber(priceEl?.value);
    const parsedTotal = parsePositiveNumber(totalEl?.value);

    const hasQty = Number.isFinite(parsedQty) && parsedQty > 0;
    const hasPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;
    const hasTotal = Number.isFinite(parsedTotal) && parsedTotal > 0;

    let quantity = 0;
    let unitPrice = 0;
    let totalCost = 0;

    if (hasQty && hasPrice && hasTotal) {
      quantity = parsedQty;
      unitPrice = parsedPrice;
      totalCost = parsedTotal;
    } else if (hasQty && hasPrice) {
      quantity = parsedQty;
      unitPrice = parsedPrice;
      totalCost = quantity * unitPrice;
    } else if (hasQty && hasTotal) {
      quantity = parsedQty;
      totalCost = parsedTotal;
      unitPrice = totalCost / quantity;
    } else if (hasPrice && hasTotal) {
      unitPrice = parsedPrice;
      totalCost = parsedTotal;
      quantity = totalCost / unitPrice;
    } else if (hasTotal) {
      quantity = 1;
      totalCost = parsedTotal;
      unitPrice = totalCost;
    } else if (hasQty) {
      quantity = parsedQty;
      unitPrice = 0;
      totalCost = 0;
    } else if (hasPrice) {
      quantity = 1;
      unitPrice = parsedPrice;
      totalCost = unitPrice;
    }

    if (!name) {
      alert('Please enter a raw material name.');
      return;
    }

    if (!(totalCost > 0)) {
      alert('Please enter a valid quantity, unit price, or total cost greater than 0.');
      return;
    }

    const records = readRawMaterials();
    const recordId = `rm_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const voucherCode = generateRawMaterialVoucherCode(date, records);

    const newRecord = {
      id: recordId,
      voucherCode,
      voucherNo: voucherCode,
      voucher: voucherCode,
      date,
      name,
      rawMaterialName: name,
      description,
      account,
      quantity,
      unitPrice,
      totalCost,
      amount: totalCost
    };

    records.push(newRecord);
    writeRawMaterials(records);

    postRawMaterialToLedger({
      id: recordId,
      voucherCode,
      voucherNo: voucherCode,
      voucher: voucherCode,
      sourceVoucher: voucherCode,
      date,
      subhead: 'Raw Material',
      account,
      description: `[${voucherCode}] ${name} (${description}) · Qty: ${quantity} × ${unitPrice.toFixed(2)}`,
      debit: totalCost,
      credit: 0,
      category: 'raw_material'
    });

    closeRawMaterialModal();
    renderRawMaterialLedger();
  }

  function deleteRawMaterialRecord(id) {
    if (!confirm('Are you sure you want to delete this raw material record?')) return;
    const updated = readRawMaterials().filter((r) => r.id !== id);
    writeRawMaterials(updated);

    const updatedLedger = readLedger().filter((entry) => entry?.id !== id);
    writeLedger(updatedLedger);

    renderRawMaterialLedger();
    window.dispatchEvent(new CustomEvent('amr_ledger_updated', { detail: { deletedId: id, category: 'raw_material' } }));
  }

  function renderRawMaterialLedger() {
    const allRecords = readRawMaterials();
    populateRawMaterialItemFilter(allRecords);

    const tbody = getRawMaterialTableBody();
    if (!tbody) return;

    const records = getFilteredRawMaterials(allRecords);
    tbody.innerHTML = '';

    if (records.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="8" style="text-align: center; color: #94a3b8; padding: 20px;">No raw material records found.</td></tr>';
      updateRawMaterialSummaryCards(0, 0, 0);
      return;
    }

    let sumTotalCost = 0;
    let sumQty = 0;

    records.forEach((r, idx) => {
      const displayName = r.name || r.rawMaterialName || r.materialName || '';
      const desc = r.description && String(r.description).trim() ? String(r.description).trim() : '-';
      const vch =
        r.voucherCode ||
        r.voucherNo ||
        r.voucher ||
        generateRawMaterialVoucherCode(r.date, records.slice(0, idx));
      const { qty, unitPrice, totalCost } = computeRowMetrics(r);

      sumTotalCost += totalCost;
      sumQty += qty;

      tbody.innerHTML += `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.08);">
          <td style="padding: 10px;">${renderVoucherBadge(vch)}</td>
          <td style="padding: 10px; color: #94a3b8; white-space: nowrap;">${escapeHtml(r.date || '-')}</td>
          <td style="padding: 10px; color: #fff; font-weight: 500;">${escapeHtml(displayName)}</td>
          <td style="padding: 10px; color: #cbd5e1;">${escapeHtml(desc)}</td>
          <td style="padding: 10px; color: #fff;">${escapeHtml(String(qty))}</td>
          <td style="padding: 10px; color: #fff;">${unitPrice.toFixed(2)}</td>
          <td style="padding: 10px; color: #4ade80; font-weight: 600;">${totalCost.toFixed(2)}</td>
          <td style="padding: 10px; text-align: right;">
            <button type="button" onclick="deleteRawMaterialRecord('${escapeHtml(r.id)}')" style="background: #ef4444; color: white; border: none; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Delete</button>
          </td>
        </tr>
      `;
    });

    updateRawMaterialSummaryCards(records.length, sumQty, sumTotalCost);
  }

  function exportRawMaterialData(format = 'csv') {
    const records = getFilteredRawMaterials(readRawMaterials());
    const headers = [
      'Voucher ID',
      'Date',
      'Raw Material Name',
      'Description',
      'Quantity',
      'Unit Price',
      'Total Cost'
    ];

    const rows = records.map((r, idx) => {
      const displayName = r.name || r.rawMaterialName || r.materialName || '';
      const desc = r.description && String(r.description).trim() ? String(r.description).trim() : '-';
      const vch =
        r.voucherCode ||
        r.voucherNo ||
        r.voucher ||
        generateRawMaterialVoucherCode(r.date, records.slice(0, idx));
      const { qty, unitPrice, totalCost } = computeRowMetrics(r);
      return [vch, r.date || '-', displayName, desc, qty, unitPrice.toFixed(2), totalCost.toFixed(2)];
    });

    const csvEscape = (cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`;
    const csvContent = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');

    const isExcel = String(format).toLowerCase() === 'excel';
    const mimeType = isExcel ? 'application/vnd.ms-excel;charset=utf-8;' : 'text/csv;charset=utf-8;';
    const ext = isExcel ? 'xls' : 'csv';

    const blob = new Blob([csvContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `raw-material-ledger-${getLocalDateString()}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function bindRawMaterialFilters() {
    const tfSelect = document.getElementById('rawTimeframeFilter');
    const rangeBox = document.getElementById('rawCustomDateRange');
    const itemSelect = document.getElementById('rawMaterialSelectFilter');
    const fromInput = document.getElementById('rawDateFrom');
    const toInput = document.getElementById('rawDateTo');
    const resetBtn = document.getElementById('resetRawFiltersBtn');

    if (tfSelect && tfSelect.dataset.rmFilterBound !== 'true') {
      tfSelect.dataset.rmFilterBound = 'true';
      tfSelect.addEventListener('change', () => {
        if (rangeBox) {
          rangeBox.style.display = tfSelect.value === 'custom' ? 'flex' : 'none';
        }
        renderRawMaterialLedger();
      });
    }

    [itemSelect, fromInput, toInput].forEach((el) => {
      if (el && el.dataset.rmChangeBound !== 'true') {
        el.dataset.rmChangeBound = 'true';
        el.addEventListener('change', renderRawMaterialLedger);
      }
    });

    if (resetBtn && resetBtn.dataset.rmResetBound !== 'true') {
      resetBtn.dataset.rmResetBound = 'true';
      resetBtn.addEventListener('click', () => {
        if (itemSelect) itemSelect.value = 'all';
        if (tfSelect) tfSelect.value = 'all';
        if (rangeBox) rangeBox.style.display = 'none';
        if (fromInput) fromInput.value = '';
        if (toInput) toInput.value = '';
        renderRawMaterialLedger();
      });
    }
  }

  document.addEventListener('click', (e) => {
    if (matchesOpenMaterialButton(e.target)) {
      e.preventDefault();
      openRawMaterialModal();
      return;
    }

    if (matchesCloseMaterialButton(e.target)) {
      e.preventDefault();
      closeRawMaterialModal();
      return;
    }

    const modal = getRawMaterialModal();
    if (modal && e.target === modal) {
      closeRawMaterialModal();
    }
  });

  function initRawMaterialModule() {
    sanitizeAndSyncRawMaterialAccountDropdown();
    bindRawMaterialFilters();

    const form = getRawMaterialForm();
    if (form && form.dataset.rmSubmitBound !== 'true') {
      form.dataset.rmSubmitBound = 'true';
      form.addEventListener('submit', saveRawMaterialRecord);
    }

    const saveBtn =
      document.getElementById('saveRawMaterialBtn') ||
      document.getElementById('saveRmBtn') ||
      document.getElementById('saveMaterialBtn');
    if (saveBtn && saveBtn.dataset.rmSaveBound !== 'true') {
      saveBtn.dataset.rmSaveBound = 'true';
      saveBtn.addEventListener('click', saveRawMaterialRecord);
    }

    renderRawMaterialLedger();
  }

  window.openRawMaterialModal = openRawMaterialModal;
  window.closeRawMaterialModal = closeRawMaterialModal;
  window.saveRawMaterialRecord = saveRawMaterialRecord;
  window.deleteRawMaterialRecord = deleteRawMaterialRecord;
  window.renderRawMaterialLedger = renderRawMaterialLedger;
  window.populateRawMaterialAccountDropdown = sanitizeAndSyncRawMaterialAccountDropdown;
  window.exportRawMaterialData = exportRawMaterialData;

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initRawMaterialModule);
  } else {
    initRawMaterialModule();
  }
})();


  // ============================================================================
// 8. PEPSI & BEVERAGE INVENTORY MANAGEMENT LOGIC (COMPLETE WITH VOUCHER ID)
// ============================================================================

(function () {
  if (!localStorage.getItem('amr_pepsi_records')) {
    localStorage.setItem('amr_pepsi_records', JSON.stringify([]));
  }

  function getLocalDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generatePepsiVoucherCode(dateStr, existingRecords = []) {
    const cleanDate =
      String(dateStr || getLocalDateString()).replace(/[^0-9]/g, '').slice(0, 8) ||
      getLocalDateString().replace(/-/g, '');
    const prefix = `PEP-${cleanDate}-`;
    const used = new Set(
      existingRecords
        .map(r => String(r?.voucherCode || r?.voucherNo || r?.voucher || '').trim())
        .filter(Boolean)
    );

    let maxSeq = 0;
    used.forEach(code => {
      if (code.startsWith(prefix)) {
        const tail = parseInt(code.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    for (let i = 1; i <= 9999; i++) {
      const seq = maxSeq + i;
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) return candidate;
    }

    return `${prefix}${Date.now().toString().slice(-4)}`;
  }

  function loadPepsiRecordsNormalized() {
    let parsed = [];
    try {
      const raw = JSON.parse(localStorage.getItem('amr_pepsi_records') || '[]');
      parsed = Array.isArray(raw) ? raw : [];
    } catch {
      parsed = [];
    }

    let changed = false;
    const seenCodes = new Set();

    const normalized = parsed.map((rec, idx) => {
      const copy = rec && typeof rec === 'object' ? { ...rec } : {};
      if (!copy.id) {
        copy.id = `pepsi_${Date.now()}_${idx}`;
        changed = true;
      }
      if (!copy.date) {
        copy.date = getLocalDateString();
        changed = true;
      }
      copy.qty = Number(copy.qty) || 0;
      copy.unitPrice = Number(copy.unitPrice) || 0;
      copy.totalAmount = Number.isFinite(Number(copy.totalAmount))
        ? Number(copy.totalAmount)
        : copy.qty * copy.unitPrice;

      let code = String(copy.voucherCode || copy.voucherNo || copy.voucher || '').trim();
      if (!code || seenCodes.has(code)) {
        code = generatePepsiVoucherCode(copy.date, [
          ...parsed.slice(0, idx),
          ...Array.from(seenCodes).map(v => ({ voucherCode: v }))
        ]);
        changed = true;
      }

      seenCodes.add(code);
      if (copy.voucherCode !== code || copy.voucherNo !== code || copy.voucher !== code) {
        copy.voucherCode = code;
        copy.voucherNo = code;
        copy.voucher = code;
        changed = true;
      }

      return copy;
    });

    if (changed) {
      try {
        localStorage.setItem('amr_pepsi_records', JSON.stringify(normalized));
      } catch {
        // Ignore storage errors during read normalization
      }
    }

    return normalized;
  }

  let pepsiRecords = loadPepsiRecordsNormalized();
  const pepsiModal = document.getElementById('pepsiModal');
  const pepsiForm = document.getElementById('pepsiForm');

  document.addEventListener('click', (e) => {
    if (e.target.closest('.open-pepsi-modal')) {
      if (pepsiModal) {
        pepsiModal.style.display = 'flex';
        const dateInput = document.getElementById('modalPepsiDate');
        if (dateInput) dateInput.value = getLocalDateString();
      }
    }
  });

  const closePepsiModalBtn = document.getElementById('closePepsiModalBtn');
  if (closePepsiModalBtn) {
    closePepsiModalBtn.addEventListener('click', () => {
      if (pepsiModal) pepsiModal.style.display = 'none';
    });
  }

  if (pepsiForm) {
    pepsiForm.addEventListener('submit', (e) => {
      e.preventDefault();
      pepsiRecords = loadPepsiRecordsNormalized();

      const category = (document.getElementById('modalPepsiCategory')?.value || '').trim();
      const name = (document.getElementById('modalPepsiName')?.value || '').trim();
      const date = document.getElementById('modalPepsiDate')?.value || getLocalDateString();
      const qty = parseInt(document.getElementById('modalPepsiQty')?.value, 10) || 0;
      const unitPrice = parseFloat(document.getElementById('modalPepsiPrice')?.value) || 0;
      const totalAmount = qty * unitPrice;
      const voucherCode = generatePepsiVoucherCode(date, pepsiRecords);

      const record = {
        id: `pepsi_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
        voucherCode,
        voucherNo: voucherCode,
        voucher: voucherCode,
        category,
        name,
        date,
        qty,
        unitPrice,
        totalAmount
      };

      pepsiRecords.push(record);
      try {
        localStorage.setItem('amr_pepsi_records', JSON.stringify(pepsiRecords));
        window.dispatchEvent(new CustomEvent('amr_pepsi_updated', { detail: { records: pepsiRecords } }));
      } catch {
        alert('Storage limit reached while saving Pepsi record. Clear old entries and try again.');
        pepsiRecords.pop();
        return;
      }

      pepsiForm.reset();
      if (pepsiModal) pepsiModal.style.display = 'none';
      renderPepsiView();
    });
  }

  window.deletePepsiRecord = function (id) {
    if (confirm('Are you sure you want to delete this stock entry?')) {
      pepsiRecords = loadPepsiRecordsNormalized().filter(p => p.id !== id);
      localStorage.setItem('amr_pepsi_records', JSON.stringify(pepsiRecords));
      window.dispatchEvent(new CustomEvent('amr_pepsi_updated', { detail: { records: pepsiRecords } }));
      renderPepsiView();
    }
  };

  window.printPepsiVoucher = function (id) {
    pepsiRecords = loadPepsiRecordsNormalized();
    const rec = pepsiRecords.find(r => r.id === id);
    if (!rec) return;

    const lineTax = (Number(rec.totalAmount) || 0) * 0.18;
    const lineNet = (Number(rec.totalAmount) || 0) - lineTax;

    const win = window.open('', '_blank', 'width=700,height=580');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print voucher.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Pepsi Inventory Voucher - ${escapeHtml(rec.voucherCode)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
          .voucher { border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; max-width: 620px; margin: 0 auto; }
          .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 18px; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .lbl { color: #6b7280; font-weight: 600; }
          .amt { font-size: 18px; font-weight: 700; color: #059669; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <div class="voucher">
          <div class="hdr">
            <div>
              <h2 style="margin:0;">AMR Management System</h2>
              <small>Pepsi & Beverage Stock Voucher</small>
            </div>
            <div style="text-align:right;">
              <div><strong>Voucher ID:</strong> ${escapeHtml(rec.voucherCode)}</div>
              <div><strong>Date:</strong> ${escapeHtml(rec.date)}</div>
            </div>
          </div>
          <div class="row"><span class="lbl">Item Name:</span><span>${escapeHtml(rec.name)}</span></div>
          <div class="row"><span class="lbl">Category / Size:</span><span>${escapeHtml(rec.category)}</span></div>
          <div class="row"><span class="lbl">Quantity:</span><span>${Number(rec.qty) || 0}</span></div>
          <div class="row"><span class="lbl">Unit Price:</span><span>${(Number(rec.unitPrice) || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Total Purchase:</span><span>${(Number(rec.totalAmount) || 0).toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Tax (18%):</span><span>${lineTax.toFixed(2)}</span></div>
          <div class="row"><span class="lbl">Net Amount:</span><span class="amt">${lineNet.toFixed(2)}</span></div>
          <div style="margin-top:22px;display:flex;justify-content:space-between;">
            <button onclick="window.print()">Print Voucher</button>
            <button onclick="window.close()">Close</button>
          </div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
  };

  function renderPepsiView() {
    const tbody = document.getElementById('pepsiTableBody');
    if (!tbody) return;

    pepsiRecords = loadPepsiRecordsNormalized();

    const categoryFilter = document.getElementById('pepsiCategoryFilter')?.value || 'all';
    const tfFilter = document.getElementById('pepsiTimeframeFilter')?.value || 'all';
    const customContainer = document.getElementById('pepsiCustomDateRange');

    if (customContainer) {
      customContainer.style.display = tfFilter === 'custom' ? 'flex' : 'none';
    }

    const filteredRecords = pepsiRecords.filter(r => {
      const matchCategory = categoryFilter === 'all' || r.category === categoryFilter;
      let matchTime = true;

      if (tfFilter === 'custom' && r.date) {
        const fromVal = document.getElementById('pepsiDateFrom')?.value;
        const toVal = document.getElementById('pepsiDateTo')?.value;
        if (fromVal && toVal) {
          const recDate = new Date(r.date);
          recDate.setHours(0, 0, 0, 0);
          const fDate = new Date(fromVal);
          fDate.setHours(0, 0, 0, 0);
          const tDate = new Date(toVal);
          tDate.setHours(0, 0, 0, 0);
          matchTime = recDate >= fDate && recDate <= tDate;
        }
      }
      return matchCategory && matchTime;
    });

    let totalPurchase = 0;
    let totalUnits = 0;
    const counts = {
      'Cold Drink - 2.25ml': 0,
      'Cold Drink - 1500ml': 0,
      'Cold Drink - 1000ml': 0,
      'Cold Drink - 500ml': 0,
      'Cold Drink - 250ml': 0,
      'Water - 1500ml': 0,
      'Water - 1000ml': 0,
      'Water - 500ml': 0,
      'Water - 250ml': 0
    };

    filteredRecords.forEach(r => {
      const lineTotal = Number(r.totalAmount) || (Number(r.qty) || 0) * (Number(r.unitPrice) || 0);
      const lineQty = Number(r.qty) || 0;
      totalPurchase += lineTotal;
      totalUnits += lineQty;
      if (Object.prototype.hasOwnProperty.call(counts, r.category)) {
        counts[r.category] += lineQty;
      }
    });

    const taxAmount = totalPurchase * 0.18;
    const netAmount = totalPurchase - taxAmount;

    if (document.getElementById('pepsiTotalPurchase')) {
      document.getElementById('pepsiTotalPurchase').textContent = totalPurchase.toFixed(2);
    }
    if (document.getElementById('pepsiTaxAmount')) {
      document.getElementById('pepsiTaxAmount').textContent = taxAmount.toFixed(2);
    }
    if (document.getElementById('pepsiNetAmount')) {
      document.getElementById('pepsiNetAmount').textContent = netAmount.toFixed(2);
    }
    if (document.getElementById('pepsiTotalUnits')) {
      document.getElementById('pepsiTotalUnits').textContent = String(totalUnits);
    }

    if (document.getElementById('count_225ml')) document.getElementById('count_225ml').textContent = String(counts['Cold Drink - 2.25ml']);
    if (document.getElementById('count_cd_1500ml')) document.getElementById('count_cd_1500ml').textContent = String(counts['Cold Drink - 1500ml']);
    if (document.getElementById('count_cd_1000ml')) document.getElementById('count_cd_1000ml').textContent = String(counts['Cold Drink - 1000ml']);
    if (document.getElementById('count_cd_500ml')) document.getElementById('count_cd_500ml').textContent = String(counts['Cold Drink - 500ml']);
    if (document.getElementById('count_cd_250ml')) document.getElementById('count_cd_250ml').textContent = String(counts['Cold Drink - 250ml']);
    if (document.getElementById('count_w_1500ml')) document.getElementById('count_w_1500ml').textContent = String(counts['Water - 1500ml']);
    if (document.getElementById('count_w_1000ml')) document.getElementById('count_w_1000ml').textContent = String(counts['Water - 1000ml']);
    if (document.getElementById('count_w_500ml')) document.getElementById('count_w_500ml').textContent = String(counts['Water - 500ml']);
    if (document.getElementById('count_w_250ml')) document.getElementById('count_w_250ml').textContent = String(counts['Water - 250ml']);

    tbody.innerHTML = '';
    if (filteredRecords.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="8" style="text-align: center; color: #64748b; padding: 25px;">No Pepsi inventory records found.</td></tr>';
      return;
    }

    filteredRecords.forEach(r => {
      const safeId = escapeHtml(r.id);
      const safeVoucher = escapeHtml(r.voucherCode || '-');
      const voucherBadgeHtml = `<span style="display:inline-block;padding:3px 8px;border-radius:5px;background:rgba(59,130,246,0.16);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:12px;font-weight:600;white-space:nowrap;">${safeVoucher}</span>`;

      const row = document.createElement('tr');
      row.style.borderBottom = '1px solid rgba(255,255,255,0.1)';
      row.innerHTML = `
        <td style="padding: 12px 10px;">${voucherBadgeHtml}</td>
        <td style="padding: 12px 10px; color: #94a3b8; font-size: 12px; white-space: nowrap;">${escapeHtml(r.date)}</td>
        <td style="padding: 12px 10px; color: #fff; font-weight: 500;">${escapeHtml(r.name)}</td>
        <td style="padding: 12px 10px; color: #818cf8;">${escapeHtml(r.category)}</td>
        <td style="padding: 12px 10px; color: #fff;">${Number(r.qty) || 0}</td>
        <td style="padding: 12px 10px; color: #cbd5e1;">${(Number(r.unitPrice) || 0).toFixed(2)}</td>
        <td style="padding: 12px 10px; color: #4ade80; font-weight: 600;">${(Number(r.totalAmount) || 0).toFixed(2)}</td>
        <td style="padding: 12px 10px; text-align: right; white-space: nowrap;">
          <button type="button" onclick="printPepsiVoucher('${safeId}')" style="background: #0f766e; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px; margin-right: 6px;">Print</button>
          <button type="button" onclick="deletePepsiRecord('${safeId}')" style="background: #ef4444; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px;">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  }

  window.renderPepsiView = renderPepsiView;

  ['pepsiCategoryFilter', 'pepsiTimeframeFilter', 'pepsiDateFrom', 'pepsiDateTo'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', renderPepsiView);
  });
  renderPepsiView();
})();



// ============================================================================
// AMR MANAGEMENT SYSTEM - COMPLETE UNIFIED Add ACCOUNTS & LEDGER MODULE
// ============================================================================

(function () {
  // --------------------------------------------------------------------------
  // 1. STORAGE KEYS, DEFAULTS & STATE
  // Edit here to change localStorage keys, default accounts, loan keys, or IDs.
  // --------------------------------------------------------------------------
  const ACCOUNTS_KEY = 'amr_accounts_list';
  const LEGACY_ACCOUNTS_KEY = 'amr_accounts_v1';
  const LEGACY_LEDGERS_KEY = 'amr_account_ledgers_v1';

  const DEDICATED_ACCOUNT_KEYS = [
    'amr_accounts_list',
    'amr_accounts',
    'amr_bank_accounts',
    'bank_accounts',
    'accounts'
  ];

  const FALLBACK_ACCOUNTS = [
    'Continental (Askari)',
    'AMFR (Askari)',
    'Account Transfer (Askari)',
    'Advance Loan Account'
  ];

  const GENERAL_LEDGER_KEY = 'amr_general_ledger';
  const EXPENSE_KEY = 'amr_daily_expense_records';
  const SETTLEMENT_KEY = 'amr_settlement_records';
  const RAW_MATERIAL_KEY = 'amr_raw_material_records';
  const HR_EXPENSE_KEY = 'amr_hr_expenses_v1';
  const ADVANCE_LOAN_PRIMARY_KEY = 'amr_hr_advance_loan_account_v1';

  const LOAN_KEYS = [
    'amr_hr_advance_loan_account_v1',
    'amr_advance_loan_account_v1',
    'amr_hr_loans_v1',
    'amr_hr_loan_ledger_v1',
    'amr_loans_v1',
    'amr_loans',
    'loans'
  ];

  const DEFAULT_ACCOUNTS = [
    { id: 'acc_1', name: 'Continental (Askari)', section: 'Bank Account', balance: 0 },
    { id: 'acc_2', name: 'AMFR (Askari)', section: 'Bank Account', balance: 0 },
    { id: 'acc_3', name: 'Account Transfer (Askari)', section: 'Bank Account', balance: 0 }
  ];

  const ACCOUNT_SELECT_IDS = [
    'ledgerAccountSelect',
    'ledgerSourceSelect',
    'ledgerSubheadSelect',
    'ledgerModuleSelect',
    'accountLedgerSelect',
    'ledgerBankSelect',
    'ledgerHeadSelect',
    'selectedAccount'
  ];

  const ENTRY_TYPE_SELECT_IDS = [
    'ledgerEntryTypeFilter',
    'ledgerTypeFilter',
    'entryTypeFilter',
    'ledgerCategoryFilter',
    'ledgerEntryTypeSelect'
  ];

  const ENTRY_TYPE_OPTIONS = [
    { value: 'all', label: 'All Entries' },
    { value: 'accounts', label: 'Accounts' },
    { value: 'settlement', label: 'Settlements' },
    { value: 'expense', label: 'Expenses / Bills' },
    { value: 'bank_charges', label: 'Bank Charges & Tax' },
    { value: 'advance_loan', label: 'Advance Loan' }
  ];

  let editingAccountId = null;
  let activeEditLedgerContext = null;
  let isRenderingAccountsTable = false;

  // --------------------------------------------------------------------------
  // 2. FORMATTING, NORMALIZATION & STORAGE HELPERS
  // Edit here to change number parsing, formatting, or account name matching.
  // --------------------------------------------------------------------------
  function todayISO() {
    return new Date().toISOString().split('T')[0];
  }

  function toNum(val, fallback = 0) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
    const cleaned = parseFloat(String(val ?? '').replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(cleaned) ? cleaned : fallback;
  }

  function formatSigned(num) {
    const n = toNum(num, 0);
    if (n < 0) return `-${Math.abs(n).toFixed(2)}`;
    return n.toFixed(2);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugify(name) {
    return String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  }

  function extractAccountName(val) {
    if (!val) return '';
    if (typeof val === 'string') return val.trim();
    if (typeof val === 'object') {
      return String(
        val.name ||
          val.accountName ||
          val.account_name ||
          val.subhead ||
          val.subheadName ||
          val.title ||
          val.label ||
          ''
      ).trim();
    }
    return '';
  }

  function normalizeAccountKey(val) {
    const raw = extractAccountName(val);
    if (!raw) return '';
    return raw
      .toLowerCase()
      .replace(/[()[\]{}]/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function isAdvanceLoanHead(name) {
    const key = normalizeAccountKey(name);
    return key.includes('advance loan') || key === 'loan' || key === 'loans';
  }

  function matchesAccount(candidate, targetName) {
    const cKey = normalizeAccountKey(candidate);
    const tKey = normalizeAccountKey(targetName);
    if (!cKey || !tKey) return false;
    if (cKey === tKey) return true;
    if (isAdvanceLoanHead(tKey) && isAdvanceLoanHead(cKey)) return true;
    return false;
  }

  function isAccountSubheadObject(item) {
    if (!item || typeof item !== 'object') return false;
    const typeVal = String(
      item.type ||
        item.category ||
        item.group ||
        item.headType ||
        item.subheadType ||
        item.module ||
        item.kind ||
        ''
    ).toLowerCase();

    return (
      typeVal.includes('account') ||
      typeVal.includes('bank') ||
      typeVal.includes('loan') ||
      Boolean(item.isAccount) ||
      Boolean(item.accountNumber) ||
      Boolean(item.iban)
    );
  }

  function readArray(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeArray(key, arr) {
    localStorage.setItem(key, JSON.stringify(Array.isArray(arr) ? arr : []));
  }

  function collectLoanKeys() {
    const keys = new Set(LOAN_KEYS);
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.toLowerCase().includes('loan')) keys.add(key);
      }
    } catch {}
    return Array.from(keys);
  }

  function emitSyncEvents(detail = {}) {
    window.dispatchEvent(new CustomEvent('amr_accounts_updated', { detail }));
    window.dispatchEvent(new CustomEvent('amr_ledger_updated', { detail }));
  }

  // --------------------------------------------------------------------------
  // 3. ACCOUNT STORE & ONE-TIME LEGACY MIGRATION
  // Edit here to change how accounts are stored or migrated from legacy keys.
  // --------------------------------------------------------------------------
  function normalizeAccountObject(item, idx = 0) {
    if (typeof item === 'string') {
      const name = item.trim();
      if (!name) return null;
      return {
        id: `acc_${slugify(name) || idx}`,
        name,
        section: isAdvanceLoanHead(name) ? 'Loan Account' : 'Bank Account',
        balance: 0
      };
    }
    if (item && typeof item === 'object') {
      const name = extractAccountName(item);
      if (!name) return null;
      return {
        id: String(item.id || `acc_${slugify(name) || idx}`),
        name,
        section: String(item.section || item.type || 'Bank Account').trim() || 'Bank Account',
        balance: toNum(item.balance ?? item.openingBalance ?? item.initialBalance, 0)
      };
    }
    return null;
  }

  function migrateLegacyDataOnce() {
    if (!localStorage.getItem(ACCOUNTS_KEY)) {
      const legacyAccRaw = localStorage.getItem(LEGACY_ACCOUNTS_KEY);
      if (legacyAccRaw) {
        try {
          const parsedLegacy = JSON.parse(legacyAccRaw);
          if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
            writeArray(ACCOUNTS_KEY, parsedLegacy.map(normalizeAccountObject).filter(Boolean));
          }
        } catch {}
      }
      if (!localStorage.getItem(ACCOUNTS_KEY)) {
        writeArray(ACCOUNTS_KEY, DEFAULT_ACCOUNTS);
      }
    }


    const legacyLedgerRaw = localStorage.getItem(LEGACY_LEDGERS_KEY);
    if (legacyLedgerRaw) {
      try {
        const legacyMap = JSON.parse(legacyLedgerRaw);
        if (legacyMap && typeof legacyMap === 'object' && !Array.isArray(legacyMap)) {
          const gl = readArray(GENERAL_LEDGER_KEY);
          const existingIds = new Set(gl.map((r) => String(r?.id || '')));

          Object.entries(legacyMap).forEach(([accName, rows]) => {
            if (!Array.isArray(rows)) return;
            rows.forEach((row, i) => {
              if (!row || typeof row !== 'object') return;
              const id = String(row.id || `leg_${slugify(accName)}_${i}`);
              if (existingIds.has(id)) return;
              existingIds.add(id);
              gl.push({
                id,
                date: String(row.date || todayISO()).slice(0, 10),
                voucher: String(row.voucher || row.voucherNo || '-'),
                sourceModule: String(row.source || 'Account Ledger'),
                account: accName,
                subhead: accName,
                category: 'accounts',
                description: String(row.description || row.title || row.remarks || 'Ledger Entry'),
                debit: Math.abs(toNum(row.debit ?? row.expense, 0)),
                credit: Math.abs(toNum(row.credit ?? row.deposit, 0))
              });
            });
          });

          writeArray(GENERAL_LEDGER_KEY, gl);
        }
      } catch {}
    }
  }

  window.getAmrAccounts = function () {
    const rawList = readArray(ACCOUNTS_KEY);
    const deduped = [];
    const seenKeys = new Set();

    rawList.forEach((item, idx) => {
      const acc = normalizeAccountObject(item, idx);
      if (!acc) return;
      const key = normalizeAccountKey(acc.name);
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      deduped.push(acc);
    });

    return deduped;
  };

  window.getAddAccountsList = function () {
    return window.getAmrAccounts().map((a) => a.name);
  };

  function saveAccountsList(accountsList) {
    const clean = (Array.isArray(accountsList) ? accountsList : [])
      .map(normalizeAccountObject)
      .filter(Boolean);
    writeArray(ACCOUNTS_KEY, clean);
    return clean;
  }

  function getAccountsSafe() {
    const names = [];
    let hasConfiguredAccounts = false;

    const addName = (val) => {
      const n = extractAccountName(val);
      if (n && !names.some((existing) => normalizeAccountKey(existing) === normalizeAccountKey(n))) {
        names.push(n);
      }
    };

    try {
      const fromFn = window.getAmrAccounts();
      if (Array.isArray(fromFn) && fromFn.length > 0) {
        hasConfiguredAccounts = true;
        fromFn.forEach(addName);
      }
    } catch {}

    DEDICATED_ACCOUNT_KEYS.forEach((key) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (Array.isArray(parsed) && parsed.length > 0) {
          hasConfiguredAccounts = true;
          parsed.forEach(addName);
        } else if (parsed && typeof parsed === 'object') {
          const list = Array.isArray(parsed.accounts)
            ? parsed.accounts
            : Array.isArray(parsed.list)
            ? parsed.list
            : [];
          if (list.length > 0) {
            hasConfiguredAccounts = true;
            list.forEach(addName);
          }
        }
      } catch {}
    });

    try {
      const subheads = JSON.parse(localStorage.getItem('amr_subheads') || '[]');
      if (Array.isArray(subheads)) {
        const accItems = subheads.filter(isAccountSubheadObject);
        if (accItems.length > 0) {
          hasConfiguredAccounts = true;
          accItems.forEach((item) =>
            addName(item.name || item.subhead || item.subheadName || item.accountName)
          );
        }
      } else if (subheads && typeof subheads === 'object' && Array.isArray(subheads.accounts)) {
        if (subheads.accounts.length > 0) {
          hasConfiguredAccounts = true;
          subheads.accounts.forEach(addName);
        }
      }
    } catch {}

    if (!hasConfiguredAccounts) {
      FALLBACK_ACCOUNTS.forEach(addName);
    }

    if (!names.some((n) => isAdvanceLoanHead(n))) {
      names.push('Advance Loan Account');
    }

    return names;
  }

  // --------------------------------------------------------------------------
  // 4. BALANCE, LEDGER & SALARY CALCULATION ENGINE
  // Edit here to change entry aggregation, running balances, posting entries,
  // or salary calculations.
  // --------------------------------------------------------------------------
  window.calculateNetSalary = function ({
    baseSalary = 0,
    daysBasis = 30,
    presentDays = 0,
    paidLeaves = 0,
    allowances = 0,
    bonus = 0,
    loanTotal = 0,
    hasAttendance = false
  } = {}) {
    const base = toNum(baseSalary, 0);
    const basis = Math.max(1, toNum(daysBasis, 30) || 30);
    const dailyRate = base / basis;
    const present = toNum(presentDays, 0);
    const leaves = toNum(paidLeaves, 0);
    const allow = toNum(allowances, 0);
    const bon = toNum(bonus, 0);
    const loan = toNum(loanTotal, 0);

    const earned = hasAttendance ? (present + leaves) * dailyRate : base + leaves * dailyRate;
    return earned + allow + bon - loan;
  };

  function getLoanAmount(item) {
    if (!item || typeof item !== 'object') return 0;
    return Math.abs(
      toNum(
        item.amount ?? item.loanAmount ?? item.loan_amount ?? item.advanceAmount ?? item.debit ?? 0,
        0
      )
    );
  }

  function normalizeLoanRecord(item, fallbackId, seqIndex = 0) {
    if (!item || typeof item !== 'object') return null;
    const amt = getLoanAmount(item);
    if (!(amt > 0) && !item.employee && !item.employeeName && !item.code && !item.empCode) {
      return null;
    }

    const code = String(item.code || item.empCode || item.employeeCode || '').trim();
    const employee = String(
      item.employee || item.employeeName || item.empName || item.name || ''
    ).trim();
    const department = String(item.department || item.dept || '').trim();
    const date = String(item.date || item.loanDate || item.createdAt || '-').slice(0, 10) || '-';
    const remarks = String(
      item.remarks || item.note || item.reason || item.description || 'Advance Loan'
    ).trim();
    const voucher = String(
      item.voucher || item.voucherNo || item.refNo || item.ref || code || `LN-${seqIndex + 1}`
    ).trim();

    return {
      id: String(item.id || fallbackId),
      seq: seqIndex,
      date,
      voucher,
      sourceModule: 'Advance Loan',
      account: 'Advance Loan Account',
      code,
      employee,
      department,
      amount: amt,
      remarks
    };
  }

  function readAdvanceLoanEntries() {
    const combined = [];
    const seen = new Set();

    const pushLoan = (raw, fallbackId) => {
      const norm = normalizeLoanRecord(raw, fallbackId, combined.length);
      if (!norm) return;
      const sig = `${norm.date}|${norm.code}|${norm.employee}|${norm.amount.toFixed(2)}|${norm.remarks}`;
      if (seen.has(norm.id) || seen.has(sig)) return;
      seen.add(norm.id);
      seen.add(sig);
      combined.push(norm);
    };

    collectLoanKeys().forEach((key) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (Array.isArray(parsed)) {
          parsed.forEach((item, idx) => pushLoan(item, `${key}_${idx}`));
        } else if (parsed && typeof parsed === 'object') {
          Object.entries(parsed).forEach(([objKey, val], idx) => {
            if (Array.isArray(val)) {
              val.forEach((item, i) => pushLoan(item, `${key}_${objKey}_${i}`));
            } else if (val && typeof val === 'object') {
              pushLoan({ id: val.id || objKey, ...val }, `${key}_${objKey}_${idx}`);
            }
          });
        }
      } catch {}
    });

    return combined;
  }

  function getAccountInitialBalance(accountName) {
    const targetKey = normalizeAccountKey(accountName);
    if (!targetKey) return 0;

    try {
      const list = window.getAmrAccounts();
      if (Array.isArray(list)) {
        const found = list.find((item) => normalizeAccountKey(item.name) === targetKey);
        if (found) {
          return toNum(found.balance ?? found.openingBalance ?? found.initialBalance, 0);
        }
      }
    } catch {}

    for (const key of DEDICATED_ACCOUNT_KEYS) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        const arr = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.accounts)
          ? parsed.accounts
          : [];
        const found = arr.find((item) => normalizeAccountKey(item) === targetKey);
        if (found && typeof found === 'object') {
          return toNum(found.balance ?? found.initialBalance ?? found.openingBalance, 0);
        }
      } catch {}
    }

    return 0;
  }

  function buildUnifiedEntriesForAccount(accountName) {
    const entries = [];
    const seenIds = new Set();

    const addEntry = (entry) => {
      const id = String(entry.id || '');
      if (id && seenIds.has(id)) return;
      if (id) seenIds.add(id);
      entries.push(entry);
    };

    // 1. General Ledger entries
    readArray(GENERAL_LEDGER_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const hit =
        matchesAccount(item.account, accountName) ||
        matchesAccount(item.subhead, accountName) ||
        matchesAccount(item.bankSource, accountName);
      if (!hit) return;

      const debit = Math.abs(toNum(item.debit, 0));
      const credit = Math.abs(toNum(item.credit, 0));
      const netDelta = credit - debit;
      const cat = String(item.category || item.entryType || 'accounts').toLowerCase();

      let mappedType = cat || 'accounts';
      let moduleLabel = String(item.sourceModule || item.source || 'General Ledger');
      if (cat.includes('charge') || cat.includes('tax')) {
        mappedType = 'bank_charges';
        moduleLabel = 'Bank Charges & Tax';
      } else if (cat.includes('loan')) {
        mappedType = 'advance_loan';
        moduleLabel = 'Advance Loan';
      } else if (cat.includes('settle')) {
        mappedType = 'settlement';
        moduleLabel = 'Settlements';
      } else if (cat.includes('exp')) {
        mappedType = 'expense';
        moduleLabel = 'Expenses / Bills';
      }

      addEntry({
        id: String(item.id || `gl_${idx}`),
        sourceId: String(item.sourceId || item.id || `gl_${idx}`),
        seq: entries.length,
        date: String(item.date || todayISO()).slice(0, 10),
        voucher: String(item.voucher || item.voucherNo || item.refNo || `GL-${idx + 1}`),
        sourceModule: moduleLabel,
        entryType: mappedType,
        account: String(item.account || item.subhead || accountName),
        description: String(item.description || item.title || item.remarks || 'Ledger Entry'),
        debit,
        credit,
        delta: netDelta,
        isPositive: netDelta >= 0
      });
    });

    // 2. Daily Expense records
    const expenses = Array.isArray(window.dailyExpenseRecords)
      ? window.dailyExpenseRecords
      : readArray(EXPENSE_KEY);

    expenses.forEach((rec, idx) => {
      if (!rec || typeof rec !== 'object') return;
      const id = String(rec.id || `exp_${idx}`);
      if (seenIds.has(id)) return;
      const hit =
        matchesAccount(rec.account, accountName) ||
        matchesAccount(rec.bankAccount, accountName) ||
        matchesAccount(rec.subhead, accountName);
      if (!hit) return;

      const amt = Math.abs(toNum(rec.amount, 0));
      const isCredit = String(rec.type || '').toLowerCase() === 'credit';
      addEntry({
        id,
        sourceId: String(rec.sourceId || id),
        seq: entries.length,
        date: String(rec.date || todayISO()).slice(0, 10),
        voucher: String(rec.voucher || rec.voucherNo || rec.refNo || `EXP-${idx + 1}`),
        sourceModule: isCredit ? 'Accounts' : 'Expenses / Bills',
        entryType: isCredit ? 'accounts' : 'expense',
        account: accountName,
        description: String(rec.description || rec.title || rec.refName || 'Daily Expense'),
        debit: isCredit ? 0 : amt,
        credit: isCredit ? amt : 0,
        delta: isCredit ? amt : -amt,
        isPositive: isCredit
      });
    });

    // 3. Settlement records
    readArray(SETTLEMENT_KEY).forEach((rec, idx) => {
      if (!rec || typeof rec !== 'object') return;
      if (!matchesAccount(rec.bankAccount, accountName)) return;

      const baseId = String(rec.id || `set_${idx}`);
      const netAmt = Math.abs(toNum(rec.netAmount, 0));
      const chargesAmt = Math.abs(toNum(rec.bankCharges) + toNum(rec.govtTax));
      const date = String(rec.date || todayISO()).slice(0, 10);
      const voucher = String(rec.voucher || rec.voucherNo || rec.refNo || rec.refName || `SET-${idx + 1}`);
      const desc = String(rec.description || rec.remarks || rec.refName || 'Settlement');

      if (netAmt > 0 && !seenIds.has(`${baseId}_net`) && !seenIds.has(baseId)) {
        addEntry({
          id: `${baseId}_net`,
          sourceId: baseId,
          seq: entries.length,
          date,
          voucher,
          sourceModule: 'Settlements',
          entryType: 'settlement',
          account: accountName,
          description: `${desc} (Net)`,
          debit: 0,
          credit: netAmt,
          delta: netAmt,
          isPositive: true
        });
      }

      if (chargesAmt > 0 && !seenIds.has(`${baseId}_charges`)) {
        addEntry({
          id: `${baseId}_charges`,
          sourceId: baseId,
          seq: entries.length,
          date,
          voucher,
          sourceModule: 'Bank Charges & Tax',
          entryType: 'bank_charges',
          account: accountName,
          description: `${desc} (Bank Charges & Tax)`,
          debit: chargesAmt,
          credit: 0,
          delta: -chargesAmt,
          isPositive: false
        });
      }
    });

    // 4. Raw Material records
    readArray(RAW_MATERIAL_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `rm_${idx}`);
      if (seenIds.has(id)) return;
      const hit =
        matchesAccount(item.account, accountName) || matchesAccount(item.subhead, accountName);
      if (!hit) return;

      const qty = toNum(item.qty, 0);
      const unitPrice = toNum(item.unitPrice, 0);
      const cost = Math.abs(toNum(item.totalCost, qty * unitPrice));
      addEntry({
        id,
        sourceId: String(item.sourceId || id),
        seq: entries.length,
        date: String(item.date || todayISO()).slice(0, 10),
        voucher: String(item.voucher || item.voucherNo || '-'),
        sourceModule: 'Raw Material',
        entryType: 'expense',
        account: accountName,
        description:
          item.description ||
          `Raw Material: ${item.name || 'Stock'} (${qty} @ ${unitPrice.toFixed(2)})`,
        debit: cost,
        credit: 0,
        delta: -cost,
        isPositive: false
      });
    });

    // 5. HR Salary / Payroll expenses
    readArray(HR_EXPENSE_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `hr_${idx}`);
      if (seenIds.has(id)) return;
      const hit =
        matchesAccount(item.account, accountName) || matchesAccount(item.subhead, accountName);
      if (!hit) return;

      const amt = Math.abs(toNum(item.amount, 0));
      addEntry({
        id,
        sourceId: String(item.sourceId || id),
        seq: entries.length,
        date: String(item.date || todayISO()).slice(0, 10),
        voucher: String(item.voucher || item.voucherNo || '-'),
        sourceModule: 'HR Payroll',
        entryType: 'expense',
        account: accountName,
        description: String(item.title || item.description || 'Salary Expense'),
        debit: amt,
        credit: 0,
        delta: -amt,
        isPositive: false
      });
    });

    // 6. Advance Loan entries for Advance Loan heads
    if (isAdvanceLoanHead(accountName)) {
      readAdvanceLoanEntries().forEach((loan) => {
        if (seenIds.has(loan.id)) return;
        const empPart = [loan.code, loan.employee].filter(Boolean).join(' - ') || 'Employee';
        const deptPart = loan.department ? ` [${loan.department}]` : '';
        const notePart = loan.remarks && loan.remarks !== '-' ? ` — ${loan.remarks}` : '';
        const amt = Math.abs(toNum(loan.amount, 0));

        addEntry({
          id: loan.id,
          sourceId: loan.id,
          seq: entries.length,
          date: loan.date && loan.date !== '-' ? loan.date : todayISO(),
          voucher: loan.voucher || loan.code || '-',
          sourceModule: 'Advance Loan',
          entryType: 'advance_loan',
          account: accountName,
          description: `Advance Loan: ${empPart}${deptPart}${notePart}`,
          debit: amt,
          credit: 0,
          delta: -amt,
          isPositive: false
        });
      });
    }

    entries.sort((a, b) => {
      const cmp = String(a.date).localeCompare(String(b.date));
      return cmp !== 0 ? cmp : a.seq - b.seq;
    });

    const openingBalance = getAccountInitialBalance(accountName);
    let runningBalance = openingBalance;
    let totalDebit = 0;
    let totalCredit = 0;

    const computedEntries = entries.map((row) => {
      totalDebit += row.debit;
      totalCredit += row.credit;
      runningBalance = runningBalance + row.credit - row.debit;
      return {
        ...row,
        balance: runningBalance
      };
    });

    return {
      accountName,
      openingBalance,
      entries: computedEntries,
      totalDebit,
      totalCredit,
      currentBalance: runningBalance
    };
  }

  window.getAmrAccountBalance = function (accountOrName) {
    const name =
      typeof accountOrName === 'object' && accountOrName !== null
        ? extractAccountName(accountOrName)
        : String(accountOrName || '').trim();
    if (!name) return 0;
    return buildUnifiedEntriesForAccount(name).currentBalance;
  };

  window.getAccountCurrentBalance = function (accountName) {
    return window.getAmrAccountBalance(accountName);
  };

  window.postAccountLedgerEntry = function ({
    accountName,
    date = todayISO(),
    voucher = '-',
    source = 'Account Ledger',
    entryType = 'accounts',
    description = 'Account Entry',
    debit = 0,
    credit = 0
  } = {}) {
    const cleanName = String(accountName || '').trim();
    if (!cleanName) return false;

    let accounts = window.getAmrAccounts();
    if (!accounts.some((a) => matchesAccount(a.name, cleanName))) {
      accounts.push({
        id: `acc_${slugify(cleanName) || Date.now()}`,
        name: cleanName,
        section: isAdvanceLoanHead(cleanName) ? 'Loan Account' : 'Bank Account',
        balance: 0
      });
      accounts = saveAccountsList(accounts);
    }

    const gl = readArray(GENERAL_LEDGER_KEY);
    gl.push({
      id: `gl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: String(date || todayISO()).slice(0, 10),
      voucher: String(voucher || '-'),
      sourceModule: String(source || 'Account Ledger'),
      account: cleanName,
      subhead: cleanName,
      category: String(entryType || 'accounts'),
      description: String(description || 'Account Entry'),
      debit: Math.abs(toNum(debit, 0)),
      credit: Math.abs(toNum(credit, 0))
    });
    writeArray(GENERAL_LEDGER_KEY, gl);

    refreshAllViews(accounts);
    emitSyncEvents({ accountName: cleanName });
    return true;
  };

  // --------------------------------------------------------------------------
  // 5. ENTRY EDITING & CASCADING DELETION
  // Edit here to change the Edit Ledger Entry modal, source updates, or
  // cascading deletion across modules.
  // --------------------------------------------------------------------------
  function buildRecordMatcher(targetId, meta = {}) {
    const cleanId = String(targetId || '').trim();
    const baseId = cleanId.replace(/_(net|charges)$/i, '');
    const ids = new Set([cleanId, baseId].filter(Boolean));
    const targetDate = String(meta.date || '').slice(0, 10);
    const targetVoucher = String(meta.voucher || '').trim().toLowerCase();
    const targetAmt = Math.abs(toNum(meta.amount ?? meta.debit ?? meta.credit, 0));
    const targetDesc = String(meta.description || '').trim().toLowerCase();

    return (rec, fallbackId, mapKey) => {
      if (!rec || typeof rec !== 'object') return false;
      const recId = String(rec.id || rec.sourceId || rec.refId || fallbackId || '');
      if (recId && ids.has(recId)) return true;
      if (mapKey && ids.has(String(mapKey))) return true;
      if (meta.sourceId && String(rec.sourceId || '') === String(meta.sourceId)) return true;

      const recDate = String(rec.date || rec.loanDate || rec.createdAt || '').slice(0, 10);
      const recVoucher = String(
        rec.voucher || rec.voucherNo || rec.refNo || rec.ref || rec.code || rec.empCode || ''
      )
        .trim()
        .toLowerCase();
      const recAmt = Math.abs(
        toNum(rec.amount ?? rec.loanAmount ?? rec.debit ?? rec.credit ?? rec.netAmount ?? 0, 0)
      );
      const recText = `${rec.employee || ''} ${rec.employeeName || ''} ${rec.remarks || ''} ${
        rec.description || ''
      }`.toLowerCase();

      const sameDate = !targetDate || recDate === targetDate;
      const sameAmt = !(targetAmt > 0) || Math.abs(recAmt - targetAmt) < 0.01;
      const textMatch =
        targetVoucher &&
        (recVoucher === targetVoucher || (targetDesc && recText.includes(targetDesc.slice(0, 16))));

      return Boolean(targetVoucher && sameDate && sameAmt && textMatch);
    };
  }

  function purgeFromContainer(parsed, matches) {
    if (Array.isArray(parsed)) {
      let changed = false;
      const value = parsed
        .map((item, idx) => {
          if (Array.isArray(item)) {
            return item.filter((sub, sIdx) => {
              const hit = matches(sub, `${idx}_${sIdx}`);
              if (hit) changed = true;
              return !hit;
            });
          }
          if (matches(item, idx)) {
            changed = true;
            return null;
          }
          return item;
        })
        .filter((item) => item !== null);
      return { value, changed };
    }

    if (parsed && typeof parsed === 'object') {
      let changed = false;
      const value = {};
      Object.entries(parsed).forEach(([k, v], idx) => {
        if (Array.isArray(v)) {
          value[k] = v.filter((sub, sIdx) => {
            const hit = matches(sub, `${k}_${sIdx}`);
            if (hit) changed = true;
            return !hit;
          });
        } else if (matches(v, `${k}_${idx}`, k)) {
          changed = true;
        } else {
          value[k] = v;
        }
      });
      return { value, changed };
    }

    return { value: parsed, changed: false };
  }

  window.purgeRelatedLedgerEntries = function (targetId, meta = {}) {
    const cleanId = String(targetId || '').trim();
    const matcher = buildRecordMatcher(cleanId, meta);

    [GENERAL_LEDGER_KEY, EXPENSE_KEY, SETTLEMENT_KEY, RAW_MATERIAL_KEY, HR_EXPENSE_KEY].forEach(
      (key) => {
        const filtered = readArray(key).filter((rec, idx) => !matcher(rec, `${key}_${idx}`));
        writeArray(key, filtered);
      }
    );

    if (Array.isArray(window.dailyExpenseRecords)) {
      window.dailyExpenseRecords = window.dailyExpenseRecords.filter(
        (rec, idx) => !matcher(rec, `exp_${idx}`)
      );
    }

    collectLoanKeys().forEach((key) => {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || 'null');
        if (!parsed) return;
        const { value, changed } = purgeFromContainer(parsed, matcher);
        if (changed) localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    });

    ['amrLoans', 'advanceLoans', 'loans', 'hrLoans'].forEach((winKey) => {
      if (!window[winKey]) return;
      const { value, changed } = purgeFromContainer(window[winKey], matcher);
      if (changed) window[winKey] = value;
    });

    ['renderLoans', 'renderAdvanceLoans', 'renderLoanTable', 'renderHR', 'renderEmployees'].forEach(
      (fnName) => {
        if (typeof window[fnName] === 'function') {
          try {
            window[fnName]();
          } catch {}
        }
      }
    );

    refreshAllViews();
    window.dispatchEvent(new CustomEvent('amr_loans_updated', { detail: { id: cleanId } }));
    emitSyncEvents({ id: cleanId });
  };

  function deleteLedgerEntryRow(entry) {
    if (!entry) return;
    const ok = confirm(
      `Delete this ledger entry?\n\n${entry.date} | ${entry.voucher} | ${entry.description}`
    );
    if (!ok) return;

    window.purgeRelatedLedgerEntries(entry.id, {
      entryType: entry.entryType,
      sourceId: entry.sourceId,
      date: entry.date,
      voucher: entry.voucher,
      amount: entry.debit || entry.credit || 0,
      debit: entry.debit || 0,
      credit: entry.credit || 0,
      description: entry.description || ''
    });
  }

  function updateLedgerEntryInSources(entry, updated, selectedAccount) {
    const cleanId = String(entry.id || '').trim();
    const baseId = cleanId.replace(/_(net|charges)$/i, '');
    const ids = new Set([cleanId, baseId].filter(Boolean));
    const matchesId = (rec, fallbackId) => {
      if (!rec || typeof rec !== 'object') return false;
      const recId = String(rec.id || rec.sourceId || rec.refId || fallbackId || '');
      return Boolean(recId && ids.has(recId));
    };

    let matchedStore = false;

    if (entry.entryType === 'advance_loan' || isAdvanceLoanHead(selectedAccount)) {
      const loanAmt = updated.debit > 0 ? updated.debit : updated.credit;
      collectLoanKeys().forEach((key) => {
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || 'null');
          if (!Array.isArray(parsed)) return;
          let changed = false;
          const next = parsed.map((item, idx) => {
            if (!matchesId(item, `${key}_${idx}`)) return item;
            changed = true;
            matchedStore = true;
            return {
              ...item,
              date: updated.date,
              voucher: updated.voucher,
              voucherNo: updated.voucher,
              amount: loanAmt,
              loanAmount: loanAmt,
              remarks: updated.description,
              description: updated.description
            };
          });
          if (changed) writeArray(key, next);
        } catch {}
      });
    }

    const expArr = readArray(EXPENSE_KEY);
    let expChanged = false;
    const nextExp = expArr.map((rec, idx) => {
      if (!matchesId(rec, `exp_${idx}`)) return rec;
      expChanged = true;
      matchedStore = true;
      const isCredit = updated.credit > 0 && !(updated.debit > 0);
      return {
        ...rec,
        date: updated.date,
        voucher: updated.voucher,
        description: updated.description,
        amount: isCredit ? updated.credit : updated.debit,
        type: isCredit ? 'credit' : 'debit'
      };
    });
    if (expChanged) {
      writeArray(EXPENSE_KEY, nextExp);
      if (Array.isArray(window.dailyExpenseRecords)) window.dailyExpenseRecords = nextExp;
    }

    const setArr = readArray(SETTLEMENT_KEY);
    let setChanged = false;
    const nextSet = setArr.map((rec, idx) => {
      if (!matchesId(rec, `set_${idx}`)) return rec;
      setChanged = true;
      matchedStore = true;
      const isCharges = cleanId.endsWith('_charges');
      return {
        ...rec,
        date: updated.date,
        voucher: updated.voucher,
        description: updated.description,
        netAmount: isCharges ? rec.netAmount : updated.credit || rec.netAmount,
        bankCharges: isCharges ? updated.debit : rec.bankCharges,
        govtTax: isCharges ? 0 : rec.govtTax
      };
    });
    if (setChanged) writeArray(SETTLEMENT_KEY, nextSet);

    const glArr = readArray(GENERAL_LEDGER_KEY);
    let glChanged = false;
    const nextGl = glArr.map((item, idx) => {
      if (!matchesId(item, `gl_${idx}`)) return item;
      glChanged = true;
      matchedStore = true;
      return {
        ...item,
        date: updated.date,
        voucher: updated.voucher,
        category: updated.entryType,
        description: updated.description,
        debit: updated.debit,
        credit: updated.credit
      };
    });

    if (glChanged) {
      writeArray(GENERAL_LEDGER_KEY, nextGl);
    } else if (!matchedStore) {
      nextGl.push({
        id: cleanId || `GL_${Date.now()}`,
        date: updated.date,
        voucher: updated.voucher,
        sourceModule: entry.sourceModule || 'Ledger Edit',
        account: selectedAccount,
        subhead: selectedAccount,
        category: updated.entryType,
        description: updated.description,
        debit: updated.debit,
        credit: updated.credit
      });
      writeArray(GENERAL_LEDGER_KEY, nextGl);
    }

    refreshAllViews();
    emitSyncEvents({ id: cleanId });
  }

  function ensureEditLedgerModal() {
    let modal = document.getElementById('amrEditLedgerEntryModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'amrEditLedgerEntryModal';
    modal.style.cssText =
      'display:none;position:fixed;inset:0;background:rgba(2,6,23,0.78);z-index:99999;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML = `
      <div style="background:#0f172a;border:1px solid rgba(255,255,255,0.16);border-radius:10px;width:100%;max-width:480px;padding:20px;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,0.65);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;font-size:17px;">Edit Ledger Entry</h3>
          <button type="button" id="amrCloseEditLedgerBtn" style="background:transparent;border:none;color:#94a3b8;font-size:22px;cursor:pointer;line-height:1;">&times;</button>
        </div>
        <form id="amrEditLedgerEntryForm" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Date</label>
            <input type="date" id="editLedgerDate" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Voucher / Ref</label>
            <input type="text" id="editLedgerVoucher" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Entry Type</label>
            <select id="editLedgerType" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
              ${ENTRY_TYPE_OPTIONS.filter((o) => o.value !== 'all')
                .map((o) => `<option value="${o.value}">${escapeHtml(o.label)}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Particulars / Description</label>
            <input type="text" id="editLedgerDesc" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div>
              <label style="display:block;font-size:12px;color:#f87171;margin-bottom:4px;">Debit (-)</label>
              <input type="number" step="any" min="0" id="editLedgerDebit" value="0" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
            </div>
            <div>
              <label style="display:block;font-size:12px;color:#4ade80;margin-bottom:4px;">Credit (+)</label>
              <input type="number" step="any" min="0" id="editLedgerCredit" value="0" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
            <button type="button" id="amrCancelEditLedgerBtn" style="background:#334155;color:#fff;border:none;padding:8px 14px;border-radius:6px;cursor:pointer;">Cancel</button>
            <button type="submit" style="background:#16a34a;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:600;">Update Entry</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      modal.style.display = 'none';
      activeEditLedgerContext = null;
    };

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    modal.querySelector('#amrCloseEditLedgerBtn')?.addEventListener('click', closeModal);
    modal.querySelector('#amrCancelEditLedgerBtn')?.addEventListener('click', closeModal);

    modal.querySelector('#amrEditLedgerEntryForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!activeEditLedgerContext) return;

      const date = modal.querySelector('#editLedgerDate')?.value || todayISO();
      const voucher =
        (modal.querySelector('#editLedgerVoucher')?.value || '').trim() ||
        activeEditLedgerContext.entry.voucher ||
        '-';
      const entryType =
        modal.querySelector('#editLedgerType')?.value ||
        activeEditLedgerContext.entry.entryType ||
        'accounts';
      const description = (modal.querySelector('#editLedgerDesc')?.value || '').trim();
      const debit = Math.abs(toNum(modal.querySelector('#editLedgerDebit')?.value, 0));
      const credit = Math.abs(toNum(modal.querySelector('#editLedgerCredit')?.value, 0));

      if (!description) {
        alert('Please enter Particulars / Description.');
        return;
      }

      updateLedgerEntryInSources(
        activeEditLedgerContext.entry,
        { date, voucher, entryType, description, debit, credit },
        activeEditLedgerContext.selectedAccount
      );
      closeModal();
    });

    return modal;
  }

  function openEditLedgerModal(entry, selectedAccount) {
    if (!entry) return;
    activeEditLedgerContext = { entry, selectedAccount };
    const modal = ensureEditLedgerModal();

    const dateEl = modal.querySelector('#editLedgerDate');
    const voucherEl = modal.querySelector('#editLedgerVoucher');
    const typeEl = modal.querySelector('#editLedgerType');
    const descEl = modal.querySelector('#editLedgerDesc');
    const debitEl = modal.querySelector('#editLedgerDebit');
    const creditEl = modal.querySelector('#editLedgerCredit');

    if (dateEl) dateEl.value = entry.date && entry.date !== '-' ? entry.date : todayISO();
    if (voucherEl) voucherEl.value = entry.voucher && entry.voucher !== '-' ? entry.voucher : '';
    if (typeEl) {
      typeEl.value = Array.from(typeEl.options).some((o) => o.value === entry.entryType)
        ? entry.entryType
        : 'accounts';
    }
    if (descEl) descEl.value = entry.description || '';
    if (debitEl) debitEl.value = Math.abs(toNum(entry.debit, 0)).toFixed(2);
    if (creditEl) creditEl.value = Math.abs(toNum(entry.credit, 0)).toFixed(2);

    modal.style.display = 'flex';
  }

  // --------------------------------------------------------------------------
  // 6. MANUAL ENTRY MODAL & PAYLOAD SAVING
  // Edit here to customize manual entry creation or existing modal bindings.
  // --------------------------------------------------------------------------
  function closeExistingModal(modal) {
    if (!modal) return;
    modal.classList.remove('active', 'show', 'open', 'visible');
    modal.style.display = 'none';
  }

  function findExistingManualModal() {
    const candidates = [
      document.getElementById('manualEntryModal'),
      document.getElementById('addManualEntryModal'),
      document.getElementById('manual-entry-modal'),
      document.getElementById('add-manual-entry-modal')
    ].filter(Boolean);

    if (candidates.length > 0) return candidates[0];

    const allModals = Array.from(
      document.querySelectorAll('[id*="manual" i], .modal, [role="dialog"]')
    );
    return (
      allModals.find((el) => {
        const txt = (el.textContent || '').toLowerCase();
        return txt.includes('manual entry') && el.querySelector('form, input, select, textarea');
      }) || null
    );
  }

  function getSelectedAccountValue() {
    const selects = findAccountSelects();
    for (const sel of selects) {
      if (sel.value) return sel.value;
    }
    return '';
  }

  function setSelectedAccountValue(accountName) {
    if (!accountName) return;
    findAccountSelects().forEach((sel) => {
      const match = Array.from(sel.options).find(
        (opt) => normalizeAccountKey(opt.value) === normalizeAccountKey(accountName)
      );
      if (match) sel.value = match.value;
    });
  }

  function saveManualEntryPayload({
    date,
    account,
    entryType,
    voucher,
    description,
    debit,
    credit
  }) {
    const cleanDate = date || todayISO();
    const cleanAccount =
      account || getSelectedAccountValue() || getAccountsSafe()[0] || 'Advance Loan Account';
    const cleanType = entryType || (isAdvanceLoanHead(cleanAccount) ? 'advance_loan' : 'accounts');
    const cleanVoucher = (voucher || '').trim() || `MAN-${Date.now().toString().slice(-4)}`;
    const cleanDesc = (description || '').trim();
    const cleanDebit = Math.abs(toNum(debit, 0));
    const cleanCredit = Math.abs(toNum(credit, 0));

    if (!cleanDesc) {
      alert('Please enter Particulars / Description.');
      return false;
    }
    if (!(cleanDebit > 0) && !(cleanCredit > 0)) {
      alert('Please enter a Debit (-) or Credit (+) amount greater than 0.');
      return false;
    }

    const entryId = `MAN_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const glEntries = readArray(GENERAL_LEDGER_KEY);

    glEntries.push({
      id: entryId,
      date: cleanDate,
      voucher: cleanVoucher,
      sourceModule: 'Manual Entry',
      account: cleanAccount,
      subhead: cleanAccount,
      category: cleanType,
      description: cleanDesc,
      debit: cleanDebit,
      credit: cleanCredit
    });
    writeArray(GENERAL_LEDGER_KEY, glEntries);

    if (isAdvanceLoanHead(cleanAccount) || cleanType === 'advance_loan') {
      const loanAmt = cleanDebit > 0 ? cleanDebit : cleanCredit;
      const advList = readArray(ADVANCE_LOAN_PRIMARY_KEY);
      advList.push({
        id: entryId,
        date: cleanDate,
        voucher: cleanVoucher,
        account: 'Advance Loan Account',
        code: cleanVoucher,
        employee: cleanDesc,
        department: 'Manual',
        amount: loanAmt,
        remarks: cleanDesc
      });
      writeArray(ADVANCE_LOAN_PRIMARY_KEY, advList);
    }

    setSelectedAccountValue(cleanAccount);
    refreshAllViews();
    emitSyncEvents({ id: entryId, accountName: cleanAccount });
    return true;
  }

  function bindExistingModalControls(modal) {
    if (!modal || modal.dataset.manualControlsBound) return;
    modal.dataset.manualControlsBound = '1';

    const form = modal.querySelector('form');

    const populateModalAccountSelect = () => {
      const accounts = getAccountsSafe();
      const currentSelected = getSelectedAccountValue();
      modal.querySelectorAll('select').forEach((sel) => {
        const idOrName = `${sel.id || ''} ${sel.name || ''}`.toLowerCase();
        if (idOrName.includes('type') || idOrName.includes('category')) return;
        if (
          sel.options.length <= 1 ||
          idOrName.includes('account') ||
          idOrName.includes('subhead') ||
          idOrName.includes('head')
        ) {
          const prev = sel.value;
          sel.innerHTML = accounts
            .map((acc) => `<option value="${escapeHtml(acc)}">${escapeHtml(acc)}</option>`)
            .join('');
          if (prev && accounts.includes(prev)) {
            sel.value = prev;
          } else if (currentSelected && accounts.includes(currentSelected)) {
            sel.value = currentSelected;
          }
        }
      });

      modal.querySelectorAll('input[type="date"]').forEach((inp) => {
        if (!inp.value) inp.value = todayISO();
      });
    };

    populateModalAccountSelect();

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeExistingModal(modal);
        return;
      }

      const btn = e.target.closest('button, [role="button"], a');
      if (!btn) return;

      const txt = (btn.textContent || '').trim().toLowerCase();
      const cls = (btn.className || '').toLowerCase();
      const aria = (btn.getAttribute('aria-label') || '').toLowerCase();
      const dataDismiss = btn.hasAttribute('data-dismiss') || btn.hasAttribute('data-bs-dismiss');

      const isCloseOrCancel =
        dataDismiss ||
        txt === '×' ||
        txt === 'x' ||
        txt === 'close' ||
        txt === 'cancel' ||
        cls.includes('close') ||
        cls.includes('cancel') ||
        aria.includes('close') ||
        aria.includes('cancel');

      if (isCloseOrCancel) {
        e.preventDefault();
        if (form) form.reset();
        closeExistingModal(modal);
        return;
      }

      const isSaveBtn =
        btn.type === 'submit' ||
        txt.includes('save') ||
        txt.includes('add entry') ||
        txt.includes('submit');

      if (isSaveBtn && !form) {
        e.preventDefault();
        const inputs = Array.from(modal.querySelectorAll('input, select, textarea'));
        const dateVal = inputs.find((i) => i.type === 'date')?.value || todayISO();
        const selects = Array.from(modal.querySelectorAll('select'));
        const accVal = selects[0]?.value || getSelectedAccountValue() || getAccountsSafe()[0];
        const typeVal = selects[1]?.value || 'accounts';
        const textInputs = inputs.filter((i) => i.type === 'text');
        const voucherVal = textInputs[0]?.value || '';
        const descVal = textInputs[textInputs.length - 1]?.value || '';
        const numInputs = inputs.filter((i) => i.type === 'number');
        const debitVal = numInputs[0]?.value || 0;
        const creditVal = numInputs[1]?.value || 0;

        const saved = saveManualEntryPayload({
          date: dateVal,
          account: accVal,
          entryType: typeVal,
          voucher: voucherVal,
          description: descVal,
          debit: debitVal,
          credit: creditVal
        });
        if (saved) {
          inputs.forEach((i) => {
            if (i.type !== 'date') i.value = i.type === 'number' ? '0' : '';
          });
          closeExistingModal(modal);
        }
      }
    });

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inputs = Array.from(form.querySelectorAll('input, select, textarea'));
        const dateVal = inputs.find((i) => i.type === 'date')?.value || todayISO();
        const selects = Array.from(form.querySelectorAll('select'));
        const accVal = selects[0]?.value || getSelectedAccountValue() || getAccountsSafe()[0];
        const typeVal = selects[1]?.value || 'accounts';
        const textInputs = inputs.filter((i) => i.type === 'text');
        const voucherVal = textInputs[0]?.value || '';
        const descVal = textInputs[textInputs.length - 1]?.value || '';
        const numInputs = inputs.filter((i) => i.type === 'number');
        const debitVal = numInputs[0]?.value || 0;
        const creditVal = numInputs[1]?.value || 0;

        const saved = saveManualEntryPayload({
          date: dateVal,
          account: accVal,
          entryType: typeVal,
          voucher: voucherVal,
          description: descVal,
          debit: debitVal,
          credit: creditVal
        });

        if (saved) {
          form.reset();
          closeExistingModal(modal);
        }
      });
    }
  }

  function ensureFallbackManualEntryModal() {
    let modal = document.getElementById('amrManualEntryModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'amrManualEntryModal';
    modal.style.cssText =
      'display:none;position:fixed;inset:0;background:rgba(2,6,23,0.78);z-index:99999;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML = `
      <div style="background:#0f172a;border:1px solid rgba(255,255,255,0.16);border-radius:10px;width:100%;max-width:480px;padding:20px;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,0.65);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;font-size:17px;">Add Manual Entry</h3>
          <button type="button" id="amrCloseManualEntryBtn" style="background:transparent;border:none;color:#94a3b8;font-size:22px;cursor:pointer;line-height:1;">&times;</button>
        </div>
        <form id="amrManualEntryForm" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Date</label>
            <input type="date" id="manualEntryDate" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Account / Head</label>
            <select id="manualEntryAccount" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;"></select>
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Entry Type</label>
            <select id="manualEntryType" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
              ${ENTRY_TYPE_OPTIONS.filter((o) => o.value !== 'all')
                .map((o) => `<option value="${o.value}">${escapeHtml(o.label)}</option>`)
                .join('')}
            </select>
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Voucher / Ref</label>
            <input type="text" id="manualEntryVoucher" placeholder="e.g. MAN-001" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Particulars / Description</label>
            <input type="text" id="manualEntryDesc" required placeholder="Enter description..." style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div>
              <label style="display:block;font-size:12px;color:#f87171;margin-bottom:4px;">Debit (-)</label>
              <input type="number" step="any" min="0" id="manualEntryDebit" value="0" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
            </div>
            <div>
              <label style="display:block;font-size:12px;color:#4ade80;margin-bottom:4px;">Credit (+)</label>
              <input type="number" step="any" min="0" id="manualEntryCredit" value="0" style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
            <button type="button" id="amrCancelManualEntryBtn" style="background:#334155;color:#fff;border:none;padding:8px 14px;border-radius:6px;cursor:pointer;">Cancel</button>
            <button type="submit" style="background:#2563eb;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:600;">Save Entry</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => closeExistingModal(modal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    modal.querySelector('#amrCloseManualEntryBtn')?.addEventListener('click', closeModal);
    modal.querySelector('#amrCancelManualEntryBtn')?.addEventListener('click', closeModal);

    modal.querySelector('#amrManualEntryForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const saved = saveManualEntryPayload({
        date: modal.querySelector('#manualEntryDate')?.value,
        account: modal.querySelector('#manualEntryAccount')?.value,
        entryType: modal.querySelector('#manualEntryType')?.value,
        voucher: modal.querySelector('#manualEntryVoucher')?.value,
        description: modal.querySelector('#manualEntryDesc')?.value,
        debit: modal.querySelector('#manualEntryDebit')?.value,
        credit: modal.querySelector('#manualEntryCredit')?.value
      });

      if (saved) {
        modal.querySelector('#amrManualEntryForm')?.reset();
        closeModal();
      }
    });

    return modal;
  }

  window.openManualEntryModal = function () {
    const existingModal = findExistingManualModal();
    if (existingModal) {
      bindExistingModalControls(existingModal);
      const accounts = getAccountsSafe();
      const currentSelected = getSelectedAccountValue();
      existingModal.querySelectorAll('select').forEach((sel) => {
        const idOrName = `${sel.id || ''} ${sel.name || ''}`.toLowerCase();
        if (idOrName.includes('type') || idOrName.includes('category')) return;
        if (
          sel.options.length <= 1 ||
          idOrName.includes('account') ||
          idOrName.includes('subhead') ||
          idOrName.includes('head')
        ) {
          sel.innerHTML = accounts
            .map((acc) => `<option value="${escapeHtml(acc)}">${escapeHtml(acc)}</option>`)
            .join('');
          if (currentSelected && accounts.includes(currentSelected)) {
            sel.value = currentSelected;
          }
        }
      });
      existingModal.querySelectorAll('input[type="date"]').forEach((inp) => {
        if (!inp.value) inp.value = todayISO();
      });
      existingModal.classList.add('active', 'show');
      existingModal.style.display = 'flex';
      return;
    }

    const modal = ensureFallbackManualEntryModal();
    const accounts = getAccountsSafe();
    const accSelect = modal.querySelector('#manualEntryAccount');
    const dateInput = modal.querySelector('#manualEntryDate');
    const currentSelectedAcc = getSelectedAccountValue();

    if (accSelect) {
      accSelect.innerHTML = accounts
        .map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`)
        .join('');
      if (currentSelectedAcc && accounts.includes(currentSelectedAcc)) {
        accSelect.value = currentSelectedAcc;
      }
    }

    if (dateInput && !dateInput.value) {
      dateInput.value = todayISO();
    }

    modal.style.display = 'flex';
  };


// ==========================================================================
// 0B. SUBHEAD RENDER BRIDGE FOR ADD ACCOUNTS VIEW (PRESERVES DESIGN)
// ==========================================================================
(function () {
  if (window.__amrSubheadBridgeInstalled) return;
  window.__amrSubheadBridgeInstalled = true;

  function esc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAccountsNow() {
    try {
      if (sessionStorage.getItem('__amr_wipe_accounts_flag') === '1') return [];
      const raw = localStorage.getItem('amr_accounts_list');
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return Array.isArray(window.amrAccounts) ? window.amrAccounts : [];
  }

  function bindDelegation(tbody) {
    if (!tbody || tbody.dataset.amr0BDelegated === '1') return;
    tbody.dataset.amr0BDelegated = '1';

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-amr-action][data-amr-id]');
      if (!btn) return;
      const action = btn.getAttribute('data-amr-action');
      const id = btn.getAttribute('data-amr-id');
      if (!id) return;

      if (action === 'edit' && typeof window.editAmrAccount === 'function') {
        window.editAmrAccount(id);
      } else if (action === 'delete' && typeof window.deleteAmrAccount === 'function') {
        window.deleteAmrAccount(id);
      }
    });
  }

  function paintStyledAccountsTable(accounts) {
    const host = document.getElementById('add-accounts-view') || document;
    const tbody =
      document.getElementById('accountsTableBody') ||
      host.querySelector('tbody[id*="account" i], tbody');
    if (!tbody) return;

    bindDelegation(tbody);

    if (!accounts.length) {
      tbody.innerHTML =
        '<tr><td colspan="4" style="padding:12px;text-align:center;color:#94a3b8;">No accounts added yet.</td></tr>';
      return;
    }

    tbody.innerHTML = accounts
      .map((acc) => {
        const name = typeof acc === 'string' ? acc : acc?.name || '';
        const section =
          typeof acc === 'object' ? (acc?.section || acc?.type || 'Bank Account') : 'Bank Account';
        const bal =
          typeof acc === 'object' ? Number(acc?.balance ?? acc?.openingBalance ?? 0) || 0 : 0;
        const id = typeof acc === 'object' ? (acc?.id || name) : name;

        return `
          <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
            <td style="padding:12px 10px;font-weight:500;color:#fff;">${esc(name)}</td>
            <td style="padding:12px 10px;color:#818cf8;">${esc(section)}</td>
            <td style="padding:12px 10px;color:#4ade80;font-weight:600;">${bal.toFixed(2)}</td>
            <td style="padding:12px 10px;text-align:right;white-space:nowrap;">
              <button type="button" data-amr-action="edit" data-amr-id="${esc(id)}" style="background:#2563eb;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;">Edit</button>
              <button type="button" data-amr-action="delete" data-amr-id="${esc(id)}" style="background:#ef4444;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:11px;">Delete</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  function renderSubheadAccounts() {
    const accounts = getAccountsNow();

    // Prefer the app's own renderer if it exists and isn't looping back into us
    if (
      typeof window.renderAccountsTable === 'function' &&
      !window.renderAccountsTable.__from0B
    ) {
      try {
        window.renderAccountsTable(accounts);
      } catch (_) {}
    } else {
      paintStyledAccountsTable(accounts);
    }

    if (typeof window.updateInitialBalanceHeader === 'function') {
      try { window.updateInitialBalanceHeader(accounts); } catch (_) {}
    }
  }

  window.renderSubheadAccounts = renderSubheadAccounts;

  window.addEventListener('amr_accounts_updated', renderSubheadAccounts);
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key.includes('account')) renderSubheadAccounts();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderSubheadAccounts);
  } else {
    renderSubheadAccounts();
  }
})();

// ==========================================================================
// 7A. ADD / EDIT / RENAME / DELETE ACCOUNTS & INITIAL BALANCE HEADER
// ==========================================================================
(function () {
  if (window.__amrSection7AInstalled) return;
  window.__amrSection7AInstalled = true;

  const PRIMARY_KEY = 'amr_accounts_list';
  const ACCOUNT_MIRROR_KEYS =
    window.__amrAccountMirrorKeys ||
    (window.__amrAccountMirrorKeys = Object.freeze([
      'amr_accounts_v1',
      'amr_add_accounts_v1',
      'amr_add_accounts'
    ]));

  const RAW_SET_LS = Storage.prototype.setItem;
  const RAW_REM_LS = Storage.prototype.removeItem;
  const RAW_SET_SS = sessionStorage.setItem.bind(sessionStorage);
  const RAW_REM_SS = sessionStorage.removeItem.bind(sessionStorage);

  window.__amrDeletingSingleAccount = Boolean(window.__amrDeletingSingleAccount);

  function setWipeFlag(active) {
    try {
      if (active) RAW_SET_SS('__amr_wipe_accounts_flag', '1');
      else RAW_REM_SS('__amr_wipe_accounts_flag');
    } catch (_) {}
  }

  function clearAccountMirrorKeys() {
    ACCOUNT_MIRROR_KEYS.forEach((k) => {
      try { RAW_REM_LS.call(localStorage, k); } catch (_) {}
    });
  }

  function normalizeAccountList(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    return raw
      .map((item, idx) => {
        if (typeof item === 'string') {
          const name = item.trim();
          if (!name) return null;
          let id = `acc_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'item'}_${idx}`;
          while (seen.has(id)) id = `${id}_d`;
          seen.add(id);
          return { id, name, section: 'Bank Account', balance: 0 };
        }
        if (item && typeof item === 'object') {
          const name = String(item.name || '').trim();
          if (!name) return null;
          let id =
            String(item.id || '').trim() ||
            `acc_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'item'}_${idx}`;
          while (seen.has(id)) id = `${id}_d`;
          seen.add(id);
          return {
            id,
            name,
            section: String(item.section || item.type || 'Bank Account').trim() || 'Bank Account',
            balance: Number(item.balance ?? item.openingBalance ?? 0) || 0
          };
        }
        return null;
      })
      .filter(Boolean);
  }

  function writeAccountsSafe(list) {
    const normalized = normalizeAccountList(list);
    setWipeFlag(normalized.length === 0);

    try {
      RAW_SET_LS.call(localStorage, PRIMARY_KEY, JSON.stringify(normalized));
      if (normalized.length === 0) {
        RAW_REM_SS('__amr_accounts_backup_json');
      } else {
        RAW_SET_SS('__amr_accounts_backup_json', JSON.stringify(normalized));
      }
    } catch (_) {}

    if (typeof window.syncAccountKeys === 'function') {
      try { window.syncAccountKeys(normalized); } catch (_) {}
    } else {
      const names = normalized.map((a) => a.name);
      ACCOUNT_MIRROR_KEYS.forEach((k) => {
        try {
          if (names.length) RAW_SET_LS.call(localStorage, k, JSON.stringify(names));
          else RAW_REM_LS.call(localStorage, k);
        } catch (_) {}
      });
    }

    if (typeof window.saveAccountsList === 'function' && !window.saveAccountsList.__7cGuard) {
      try {
        const res = window.saveAccountsList(normalized);
        if (Array.isArray(res)) {
          window.amrAccounts = normalizeAccountList(res);
          return window.amrAccounts;
        }
      } catch (_) {}
    }

    window.amrAccounts = normalized;
    return normalized;
  }

  function readAccountsSafe() {
    try {
      const raw = localStorage.getItem(PRIMARY_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return normalizeAccountList(parsed);
      }
    } catch (_) {}
    return [];
  }

  function notifyAccountChange(list, detail = {}) {
    const normalized = normalizeAccountList(list);
    if (typeof window.refreshAllAccountTargets === 'function') {
      try { window.refreshAllAccountTargets(normalized, { writePrimary: false, silent: true }); } catch (_) {}
    }
    if (typeof window.forceRepaintAccountsUI === 'function') {
      try { window.forceRepaintAccountsUI(normalized); } catch (_) {}
    } else if (typeof window.renderSubheadAccounts === 'function') {
      try { window.renderSubheadAccounts(); } catch (_) {}
    }
    if (typeof window.refreshAllViews === 'function') {
      try { window.refreshAllViews(normalized); } catch (_) {}
    }
    if (typeof window.emitSyncEvents === 'function') {
      try { window.emitSyncEvents(detail); } catch (_) {}
    }
    try {
      window.dispatchEvent(
        new CustomEvent('amr_accounts_updated', {
          detail: { accounts: normalized, ...detail }
        })
      );
    } catch (_) {}
  }

  // --- 7A.1 RENAME PROPAGATION ---
  function renameAccountInStores(oldName, newName) {
    if (
      !oldName ||
      !newName ||
      typeof window.normalizeAccountKey !== 'function' ||
      typeof window.matchesAccount !== 'function' ||
      typeof window.readArray !== 'function' ||
      typeof window.writeArray !== 'function' ||
      window.normalizeAccountKey(oldName) === window.normalizeAccountKey(newName)
    ) {
      return;
    }

    const updateFields = (item, fields) => {
      if (!item || typeof item !== 'object') return item;
      const copy = { ...item };
      let changed = false;
      fields.forEach((f) => {
        if (window.matchesAccount(copy[f], oldName)) {
          copy[f] = newName;
          changed = true;
        }
      });
      return changed ? copy : item;
    };

    const keyMaps = [
      [window.GENERAL_LEDGER_KEY, ['account', 'subhead', 'bankSource']],
      [window.EXPENSE_KEY, ['account', 'bankAccount', 'subhead']],
      [window.SETTLEMENT_KEY, ['bankAccount']],
      [window.RAW_MATERIAL_KEY, ['account', 'subhead']],
      [window.HR_EXPENSE_KEY, ['account', 'subhead']]
    ];

    keyMaps.forEach(([key, fields]) => {
      if (!key) return;
      window.writeArray(key, window.readArray(key).map((r) => updateFields(r, fields)));
    });

    if (Array.isArray(window.dailyExpenseRecords)) {
      window.dailyExpenseRecords = window.dailyExpenseRecords.map((r) =>
        updateFields(r, ['account', 'bankAccount', 'subhead'])
      );
    }
  }

  // --- 7A.2 EDIT ACCOUNT MODAL ---
  let editingAccountId = null;

  function ensureEditAccountModal() {
    let modal = document.getElementById('amrEditAccountModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'amrEditAccountModal';
    modal.style.cssText =
      'display:none;position:fixed;inset:0;background:rgba(2,6,23,0.78);z-index:99999;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML = `
      <div style="background:#0f172a;border:1px solid rgba(255,255,255,0.16);border-radius:10px;width:100%;max-width:440px;padding:20px;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,0.65);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;font-size:17px;">Edit Account / Head</h3>
          <button type="button" id="amrCloseEditAccountBtn" style="background:transparent;border:none;color:#94a3b8;font-size:22px;cursor:pointer;line-height:1;">&times;</button>
        </div>
        <form id="amrEditAccountForm" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Account / Head Name</label>
            <input type="text" id="editAccNameInput" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Section / Type</label>
            <input type="text" id="editAccSectionInput" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Initial Balance</label>
            <input type="number" step="any" id="editAccBalanceInput" required style="width:100%;padding:8px 10px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;">
            <button type="button" id="amrCancelEditAccountBtn" style="background:#334155;color:#fff;border:none;padding:8px 14px;border-radius:6px;cursor:pointer;">Cancel</button>
            <button type="submit" style="background:#2563eb;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:600;">Save Changes</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      modal.style.display = 'none';
      editingAccountId = null;
    };

    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    modal.querySelector('#amrCloseEditAccountBtn')?.addEventListener('click', closeModal);
    modal.querySelector('#amrCancelEditAccountBtn')?.addEventListener('click', closeModal);

    modal.querySelector('#amrEditAccountForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingAccountId) return;

      const name = (modal.querySelector('#editAccNameInput')?.value || '').trim();
      const section = (modal.querySelector('#editAccSectionInput')?.value || '').trim() || 'Bank Account';
      const balance = Number(modal.querySelector('#editAccBalanceInput')?.value ?? 0) || 0;
      if (!name) return alert('Please enter a valid account or head name.');

      const keyOf = (s) =>
        typeof window.normalizeAccountKey === 'function'
          ? window.normalizeAccountKey(s)
          : String(s || '').trim().toLowerCase();

      let accounts = readAccountsSafe();
      const duplicate = accounts.some(
        (acc) => acc.id !== editingAccountId && keyOf(acc.name) === keyOf(name)
      );
      if (duplicate) return alert('An account or head with this name already exists!');

      let oldName = '';
      accounts = accounts.map((acc) => {
        if (acc.id !== editingAccountId) return acc;
        oldName = acc.name;
        return { ...acc, name, section, balance };
      });

      const saved = writeAccountsSafe(accounts);
      if (oldName && keyOf(oldName) !== keyOf(name)) {
        renameAccountInStores(oldName, name);
      }

      closeModal();
      notifyAccountChange(saved, { accountName: name });
    });

    return modal;
  }

  // --- 7A.3 EDIT & DELETE SINGLE ACCOUNT ---
  window.editAmrAccount = function (idOrName) {
    const accounts = readAccountsSafe();
    const target = accounts.find(
      (acc) =>
        String(acc.id) === String(idOrName) ||
        (typeof window.matchesAccount === 'function'
          ? window.matchesAccount(acc.name, idOrName)
          : String(acc.name || '').toLowerCase() === String(idOrName || '').toLowerCase())
    );
    if (!target) return;

    editingAccountId = target.id;
    const modal = ensureEditAccountModal();
    modal.querySelector('#editAccNameInput').value = target.name || '';
    modal.querySelector('#editAccSectionInput').value = target.section || 'Bank Account';
    modal.querySelector('#editAccBalanceInput').value = String(Number(target.balance) || 0);
    modal.style.display = 'flex';
  };

  window.deleteAmrAccount = function (idOrName) {
    if (window.__amrDeletingSingleAccount) return;
    window.__amrDeletingSingleAccount = true;
    try {
      const accounts = readAccountsSafe();
      const target = accounts.find(
        (acc) =>
          String(acc.id) === String(idOrName) ||
          (typeof window.matchesAccount === 'function'
            ? window.matchesAccount(acc.name, idOrName)
            : String(acc.name || '').toLowerCase() === String(idOrName || '').toLowerCase())
      );
      if (!target) return;
      if (!confirm(`Are you sure you want to delete "${target.name}"?`)) return;

      const remaining = accounts.filter((acc) => acc.id !== target.id);
      const saved = writeAccountsSafe(remaining);
      if (!saved.length) clearAccountMirrorKeys();
      notifyAccountChange(saved, { deletedAccount: target.name });
    } finally {
      window.__amrDeletingSingleAccount = false;
    }
  };

  // --- 7A.4 INITIAL BALANCE HEADER ---
  function findInitialBalanceHeaders() {
    const matches = new Set();
    [
      'initialBalanceHeader', 'initialBalanceValue', 'initialBalanceDisplay',
      'accountsInitialBalance', 'accInitialBalance', 'totalInitialBalance', 'accountsTotalBalance'
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) matches.add(el);
    });

    const scope =
      document.getElementById('accountsTableBody')?.closest('section, .view, .tab-pane, .card, .panel, div') || document;

    scope.querySelectorAll('h1, h2, h3, h4, h5, h6, th, label, span, div, p').forEach((el) => {
      const id = (el.id || '').toLowerCase();
      const cls = (el.className || '').toString().toLowerCase();
      const txt = (el.textContent || '').trim().toLowerCase();
      if (
        id.includes('initialbalance') || id.includes('initial-balance') || id.includes('totalbalance') ||
        cls.includes('initial-balance') || cls.includes('initialbalance') ||
        (txt.includes('initial balance') && txt.length <= 80 && el.children.length <= 2)
      ) {
        matches.add(el);
      }
    });

    return Array.from(matches);
  }

  window.updateInitialBalanceHeader = function (accountsList) {
    const accounts = Array.isArray(accountsList) ? accountsList : readAccountsSafe();
    const totalBalance = accounts.reduce((sum, acc) => {
      if (typeof window.getAmrAccountBalance === 'function') {
        return sum + (Number(window.getAmrAccountBalance(acc)) || 0);
      }
      return sum + (Number(acc?.balance ?? acc?.openingBalance ?? 0) || 0);
    }, 0);

    const formatted =
      typeof window.formatSigned === 'function'
        ? window.formatSigned(totalBalance)
        : `${totalBalance < 0 ? '-' : ''}${Math.abs(totalBalance).toFixed(2)}`;

    findInitialBalanceHeaders().forEach((el) => {
      const target = el.querySelector(
        '[data-initial-balance], [data-total-balance], .initial-balance-amount, .balance-value, span:last-child, strong, b'
      );
      if (target && target !== el) target.textContent = formatted;
      else el.textContent = `Initial Balance: ${formatted}`;
      el.style.color = totalBalance < 0 ? '#f87171' : '#4ade80';
    });
  };

  // --- 7A.5 CLEAN ADD ACCOUNT FORM BIND (GUARDED WITHOUT CLONING) ---
  function setupAddAccountForm() {
    const form =
      document.getElementById('amrAddAccountForm') ||
      document.getElementById('addAccountForm') ||
      document.querySelector('#add-accounts-view form');
    if (!form || form.dataset.amrSection7ABound === '1') return;
    form.dataset.amrSection7ABound = '1';

    form.addEventListener('submit', (e) => {
      if (e.defaultPrevented) return;
      e.preventDefault();

      const nameInput =
        form.querySelector('#accNameInput, #accountNameInput, #amrAccountName, input[name="accountName"]') ||
        form.querySelector('input[type="text"]');
      const sectionInput = form.querySelector('#accSectionInput, select');
      const balanceInput =
        form.querySelector('#accBalanceInput, #openingBalanceInput, #accountOpeningBalance, input[type="number"]');

      const name = String(nameInput?.value || '').trim();
      const section = String(sectionInput?.value || 'Bank Account').trim() || 'Bank Account';
      const balance = Number(balanceInput?.value ?? 0) || 0;
      if (!name) return alert('Please enter a valid account name.');

      const keyOf = (s) =>
        typeof window.normalizeAccountKey === 'function'
          ? window.normalizeAccountKey(s)
          : String(s || '').trim().toLowerCase();
      const slug =
        typeof window.slugify === 'function'
          ? window.slugify(name)
          : name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

      const accounts = readAccountsSafe();
      if (accounts.some((acc) => keyOf(acc.name) === keyOf(name))) {
        return alert('An account with this name already exists!');
      }

      accounts.push({
        id: `acc_${slug || 'item'}_${Date.now().toString(36)}`,
        name,
        section,
        balance
      });
      const saved = writeAccountsSafe(accounts);

      form.reset();
      if (balanceInput) balanceInput.value = '0.00';

      notifyAccountChange(saved, { accountName: name });
    });
  }

  window.clearAccountMirrorKeys = clearAccountMirrorKeys;
  window.setupAddAccountForm = setupAddAccountForm;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupAddAccountForm);
  } else {
    setupAddAccountForm();
  }
})();

// ==========================================================================
// 7B. MASTER HEAD CASCADE DELETE + INSTANT UI REPAINT (COMPLETE SECTION)
// ==========================================================================
(() => {
  if (window.__amrSection7BLoaded) {
    if (typeof window.populateMasterHeadSelect === 'function') {
      window.populateMasterHeadSelect();
    }
    return;
  }
  window.__amrSection7BLoaded = true;

  const PRIMARY_ACCOUNTS_KEY = 'amr_accounts_list';
  const ACCOUNT_MIRROR_KEYS = [
    'amr_accounts_v1',
    'amr_add_accounts_v1',
    'amr_add_accounts'
  ];

  const STORAGE_KEYS_BY_HEAD = {
    ACCOUNTS: [
      PRIMARY_ACCOUNTS_KEY,
      ...ACCOUNT_MIRROR_KEYS,
      'amr_account_ledgers_v1'
    ],
    BANKS: ['amr_settlement_records', 'amr_statement_records'],
    INVENTORIES: ['amr_pepsi_records', 'amr_archive_files'],
    HR: [
      'amr_hr_employees_v1',
         'amr_hr_attendance_locked_v1',
      'amr_hr_departments_v1',
      'amr_hr_loans_v1',
      'amr_hr_loan_ledger_v1',
      'amr_hr_advance_loan_account_v1',
      'amr_hr_salary_adjustments_v1'
    ],
    REPORTS: [
      'amr_general_ledger',
      'amr_voucher_sequence_v1',
      'amr_voucher_counters_v1'
    ]
  };

  const MASTER_HEAD_ALIASES = {
    ACCOUNT: 'ACCOUNTS',
    ACCOUNTS: 'ACCOUNTS',
    BANK: 'BANKS',
    BANKS: 'BANKS',
    BANK_ACCOUNTS: 'BANKS',
    BILL: 'BILLS',
    BILLS: 'BILLS',
    TAX: 'TAX',
    TAXES: 'TAX',
    SECTION_BILLS: 'SECTION BILLS',
    SECTION_BILL: 'SECTION BILLS',
    INVENTORY: 'INVENTORIES',
    INVENTORIES: 'INVENTORIES',
    HR: 'HR',
    HR_RECORDS: 'HR',
    REPORT: 'REPORTS',
    REPORTS: 'REPORTS'
  };

  const DEFAULT_SPECS = {
    ACCOUNTS: { sections: ['Bank Account', 'Cash Account', 'Asset', 'Liability', 'Equity'], patterns: [] },
    BANKS: { sections: ['Banks', 'Bank Settlement'], patterns: [] },
    BILLS: { sections: ['Bills', 'Utility Bill'], patterns: [] },
    TAX: { sections: ['Tax'], patterns: [] },
    'SECTION BILLS': { sections: ['Section Bills'], patterns: [] },
    INVENTORIES: { sections: ['Inventory', 'Inventories'], patterns: [] },
    HR: { sections: ['HR'], patterns: [] },
    REPORTS: { sections: ['Reports'], patterns: [] }
  };

  const MASTER_HEAD_LABELS = {
    ACCOUNTS: 'Accounts (All)',
    BANKS: 'Banks',
    BILLS: 'Bills',
    TAX: 'Tax',
    'SECTION BILLS': 'Section Bills',
    INVENTORIES: 'Inventories',
    HR: 'HR',
    REPORTS: 'Reports'
  };

  function escHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSpecs() {
    const base =
      window.MASTER_HEAD_SPECS && typeof window.MASTER_HEAD_SPECS === 'object'
        ? window.MASTER_HEAD_SPECS
        : DEFAULT_SPECS;
    return { ...DEFAULT_SPECS, ...base };
  }

  function resolveMasterKey(rawValue) {
    const raw = String(rawValue || '').trim();
    if (!raw) return '';
    const norm = raw.toUpperCase().replace(/[\s-]+/g, '_');
    if (MASTER_HEAD_ALIASES[norm]) return MASTER_HEAD_ALIASES[norm];
    const upper = raw.toUpperCase();
    return Object.prototype.hasOwnProperty.call(getSpecs(), upper) ? upper : upper;
  }

  function safeParseArray(raw) {
    try {
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function populateMasterHeadSelect() {
    const select = document.getElementById('masterHeadDeleteSelect');
    if (!select) return;

    const specs = getSpecs();
    const keys = Object.keys(specs);
    const existingValues = new Set(Array.from(select.options).map((o) => resolveMasterKey(o.value)));

    if (!select.options.length) {
      const ph = document.createElement('option');
      ph.value = '';
      ph.textContent = 'Select Master Head';
      select.appendChild(ph);
    }

    keys.forEach((key) => {
      if (existingValues.has(key)) return;
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = MASTER_HEAD_LABELS[key] || key;
      select.appendChild(opt);
    });
  }

  function clearInMemoryStoresForMasterHead(masterKey) {
    const moduleArrays = {
      INVENTORIES: ['dailyExpenseRecords', 'rawMaterialRecords', 'pepsiRecords'],
      BANKS: ['settlementRecords', 'statementRecords'],
      BILLS: ['billRecords'],
      HR: ['hrEmployees', 'hrAttendanceRecords', 'hrLoanRecords'],
      REPORTS: ['generalLedgerRecords']
    };

    if (masterKey === 'ACCOUNTS') {
      ['amrAccounts', 'accountsList', ...(moduleArrays.REPORTS || [])].forEach((key) => {
        if (Array.isArray(window[key])) window[key] = [];
      });
      return;
    }

    (moduleArrays[masterKey] || []).forEach((key) => {
      if (Array.isArray(window[key])) window[key] = [];
    });
  }

  function clearStorageKeysForMasterHead(masterKey) {
    const setLS = Storage.prototype.setItem;
    const remLS = Storage.prototype.removeItem;

    const targetKeys =
      masterKey === 'ACCOUNTS'
        ? Array.from(new Set(Object.values(STORAGE_KEYS_BY_HEAD).flat()))
        : STORAGE_KEYS_BY_HEAD[masterKey] || [];

    targetKeys.forEach((key) => {
      try {
        if (key === PRIMARY_ACCOUNTS_KEY) {
          setLS.call(localStorage, key, '[]');
        } else {
          remLS.call(localStorage, key);
        }
      } catch (_) {}
    });
  }

  function bindAccountsTableDelegation(tbody) {
    if (!tbody || tbody.dataset.amr7BDelegated === '1') return;
    tbody.dataset.amr7BDelegated = '1';

    tbody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-amr-action][data-amr-id]');
      if (!btn) return;
      const action = btn.getAttribute('data-amr-action');
      const id = btn.getAttribute('data-amr-id');
      if (!id) return;

      if (action === 'edit' && typeof window.editAmrAccount === 'function') {
        window.editAmrAccount(id);
      } else if (action === 'delete' && typeof window.deleteAmrAccount === 'function') {
        window.deleteAmrAccount(id);
      }
    });
  }

  function forceRepaintAccountsUI(list) {
    const accounts = Array.isArray(list) ? list : [];
    const tbody = document.getElementById('accountsTableBody');

    if (tbody) {
      bindAccountsTableDelegation(tbody);

      if (!accounts.length) {
        tbody.innerHTML =
          '<tr><td colspan="4" style="padding:12px;text-align:center;color:#94a3b8;">No accounts added yet.</td></tr>';
      } else {
        tbody.innerHTML = accounts
          .map(
            (a) => `
          <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
            <td style="padding:12px 10px;font-weight:500;color:#fff;">${escHtml(a.name)}</td>
            <td style="padding:12px 10px;color:#818cf8;">${escHtml(a.section || a.type || 'Bank Account')}</td>
            <td style="padding:12px 10px;color:#4ade80;font-weight:600;">${(Number(a.balance ?? a.openingBalance ?? 0) || 0).toFixed(2)}</td>
            <td style="padding:12px 10px;text-align:right;white-space:nowrap;">
              <button type="button" data-amr-action="edit" data-amr-id="${escHtml(a.id)}" style="background:#2563eb;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;">Edit</button>
              <button type="button" data-amr-action="delete" data-amr-id="${escHtml(a.id)}" style="background:#ef4444;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:11px;">Delete</button>
            </td>
          </tr>`
          )
          .join('');
      }
    }

    if (typeof window.updateInitialBalanceHeader === 'function') {
      try {
        window.updateInitialBalanceHeader(accounts);
      } catch (_) {}
    }
  }

  function refreshAfterMasterHead(list, detail) {
    const accounts = Array.isArray(list) ? list : [];

    populateMasterHeadSelect();

    if (typeof window.refreshAllAccountTargets === 'function') {
      try {
        window.refreshAllAccountTargets(accounts, { writePrimary: false, silent: true });
      } catch (_) {}
    }
    if (typeof window.renderSubheadAccounts === 'function') {
      try {
        window.renderSubheadAccounts();
      } catch (_) {}
    }

    forceRepaintAccountsUI(accounts);

    if (typeof window.emitSyncEvents === 'function') {
      try {
        window.emitSyncEvents(detail);
      } catch (_) {}
    }
  }

  function captureHeadSnapshot(masterKey, currentAccounts) {
    const keys =
      masterKey === 'ACCOUNTS'
        ? Array.from(new Set(Object.values(STORAGE_KEYS_BY_HEAD).flat()))
        : STORAGE_KEYS_BY_HEAD[masterKey] || [];

    const snapshot = {};
    keys.forEach((k) => {
      try {
        const val = localStorage.getItem(k);
        if (val !== null) snapshot[k] = val;
      } catch (_) {}
    });

    return {
      id: 'mh_bak_' + Date.now(),
      masterKey,
      deletedAt: new Date().toISOString(),
      accounts: masterKey === 'ACCOUNTS' ? [...currentAccounts] : [],
      storageSnapshot: snapshot
    };
  }

  function deleteMasterHeadCascade() {
    const select = document.getElementById('masterHeadDeleteSelect');
    const masterKey = resolveMasterKey(select?.value);
    const specs = getSpecs();

    if (!masterKey || !specs[masterKey]) {
      alert('Please select a valid master head first.');
      return;
    }

    const isAllAccountsHead = masterKey === 'ACCOUNTS';
    const currentAccounts = safeParseArray(localStorage.getItem(PRIMARY_ACCOUNTS_KEY));

    if (!confirm(`Delete records for master head "${masterKey}"?`)) return;

    const backupEntry = captureHeadSnapshot(masterKey, currentAccounts);

    try {
      const setLS = Storage.prototype.setItem;
      const headBackups = safeParseArray(localStorage.getItem('amr_master_head_backups'));
      headBackups.unshift(backupEntry);
      setLS.call(localStorage, 'amr_master_head_backups', JSON.stringify(headBackups.slice(0, 25)));

      const deletedBackups = safeParseArray(localStorage.getItem('amr_deleted_master_backups_v1'));
      deletedBackups.unshift(backupEntry);
      setLS.call(localStorage, 'amr_deleted_master_backups_v1', JSON.stringify(deletedBackups.slice(0, 25)));
    } catch (_) {}

    if (isAllAccountsHead) {
      try {
        Storage.prototype.setItem.call(sessionStorage, '__amr_wipe_accounts_flag', '1');
        Storage.prototype.removeItem.call(sessionStorage, '__amr_accounts_backup_json');
      } catch (_) {}
    }

    clearInMemoryStoresForMasterHead(masterKey);
    clearStorageKeysForMasterHead(masterKey);

    if (isAllAccountsHead) {
      window.amrAccounts = [];
      refreshAfterMasterHead([], {
        action: 'master_head_deleted',
        masterKey,
        removedCount: currentAccounts.length
      });
    } else {
      window.amrAccounts = currentAccounts;
      refreshAfterMasterHead(currentAccounts, {
        action: 'master_head_deleted',
        masterKey,
        removedCount: 0
      });
    }

    if (select) select.value = '';
  }

  function hookDeleteModalOpeners() {
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest(
        '[data-open-delete-modal], [data-target*="delete" i], [id*="deleteRecord" i], [id*="deleteMaster" i]'
      );
      if (trigger) {
        setTimeout(populateMasterHeadSelect, 0);
      }
    });
  }

  window.resolveMasterKey = resolveMasterKey;
  window.populateMasterHeadSelect = populateMasterHeadSelect;
  window.clearInMemoryStoresForMasterHead = clearInMemoryStoresForMasterHead;
  window.clearStorageKeysForMasterHead = clearStorageKeysForMasterHead;
  window.forceRepaintAccountsUI = forceRepaintAccountsUI;
  window.refreshAfterMasterHead = refreshAfterMasterHead;
  window.deleteMasterHeadCascade = deleteMasterHeadCascade;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', populateMasterHeadSelect);
  } else {
    populateMasterHeadSelect();
  }
  window.addEventListener('load', populateMasterHeadSelect, { once: true });
  hookDeleteModalOpeners();
})();

 // ==========================================================================
// 7C. HARD PERSISTENCE & INSTANT REPAINT LOCK (COMPLETE SECTION)
// ==========================================================================
(() => {
  if (window.__amr7CLoaded) return;
  window.__amr7CLoaded = true;

  const KEY = 'amr_accounts_list';
  const MIRRORS = ['amr_accounts_v1', 'amr_add_accounts_v1', 'amr_add_accounts'];
  const WIPE_FLAG = '__amr_wipe_accounts_flag';
  const BACKUP_FLAG = '__amr_accounts_backup_json';

  const setLS = Storage.prototype.setItem;
  const remLS = Storage.prototype.removeItem;

  let repainting = false;
  let lastSavedJson = '';

  const parseList = (raw) => {
    try {
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  };

  const makeAccountId = (name, idx = 0) => {
    const slug = String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `acc_${slug || 'item'}_${Date.now().toString(36)}_${idx}`;
  };

  const normList = (arr) => {
    if (!Array.isArray(arr)) return [];
    const seenIds = new Set();

    return arr
      .map((item, idx) => {
        if (typeof item === 'string') {
          const name = item.trim();
          if (!name) return null;
          let id = makeAccountId(name, idx);
          while (seenIds.has(id)) id = `${id}_d`;
          seenIds.add(id);
          return { id, name, section: 'Bank Account', balance: 0 };
        }
        if (item && typeof item === 'object') {
          const name = String(item.name || '').trim();
          if (!name) return null;
          let id = String(item.id || '').trim() || makeAccountId(name, idx);
          while (seenIds.has(id)) id = `${id}_d`;
          seenIds.add(id);
          return {
            id,
            name,
            section: String(item.section || item.type || 'Bank Account').trim() || 'Bank Account',
            balance: Number(item.balance ?? item.openingBalance ?? 0) || 0
          };
        }
        return null;
      })
      .filter(Boolean);
  };

  const saveBackup = (list) => {
    try {
      const json = JSON.stringify(normList(list));
      setLS.call(sessionStorage, BACKUP_FLAG, json);
      lastSavedJson = json;
    } catch (_) {}
  };

  const readBackup = () => {
    try {
      return normList(parseList(sessionStorage.getItem(BACKUP_FLAG)));
    } catch (_) {
      return [];
    }
  };

  const isWipeFlagActive = () => {
    try {
      return sessionStorage.getItem(WIPE_FLAG) === '1';
    } catch (_) {
      return false;
    }
  };

  const setWipeFlag = (enabled) => {
    try {
      if (enabled) setLS.call(sessionStorage, WIPE_FLAG, '1');
      else remLS.call(sessionStorage, WIPE_FLAG);
    } catch (_) {}
  };

  const writeMirrors = (list) => {
    const names = list.map((a) => a.name).filter(Boolean);
    MIRRORS.forEach((mirrorKey) => {
      try {
        if (names.length) setLS.call(localStorage, mirrorKey, JSON.stringify(names));
        else remLS.call(localStorage, mirrorKey);
      } catch (_) {}
    });
  };

  const persistAccounts = (list, allowEmpty = false) => {
    const clean = normList(list);
    if (!clean.length && !allowEmpty) {
      const backup = readBackup();
      if (backup.length) return backup;
    }

    setWipeFlag(clean.length === 0 && allowEmpty);

    const json = JSON.stringify(clean);
    setLS.call(localStorage, KEY, json);
    lastSavedJson = json;

    if (clean.length > 0) saveBackup(clean);
    writeMirrors(clean);

    window.amrAccounts = clean;

    if (typeof window.saveAccountsList === 'function' && !window.saveAccountsList.__7cGuard) {
      try {
        window.saveAccountsList(clean);
      } catch (_) {}
    }

    return clean;
  };

  const readCurrentAccounts = () => {
    const primaryRaw = localStorage.getItem(KEY);
    const primaryList = normList(parseList(primaryRaw));
    if (primaryList.length) return primaryList;

    if (!isWipeFlagActive()) {
      const backup = readBackup();
      if (backup.length) {
        return persistAccounts(backup, false);
      }
    }
    return [];
  };

  const renderAccountsTableNow = () => {
    if (repainting) return;
    repainting = true;
    try {
      const list = readCurrentAccounts();
      window.amrAccounts = list;

      if (typeof window.forceRepaintAccountsUI === 'function') {
        window.forceRepaintAccountsUI(list);
      } else if (typeof window.updateInitialBalanceHeader === 'function') {
        try {
          window.updateInitialBalanceHeader(list);
        } catch (_) {}
      }

      if (typeof window.refreshAllAccountTargets === 'function') {
        try {
          window.refreshAllAccountTargets(list, { writePrimary: false, silent: true });
        } catch (_) {}
      }
    } finally {
      repainting = false;
    }
  };

  // Seed backup on boot if primary already has accounts
  const bootList = normList(parseList(localStorage.getItem(KEY)));
  if (bootList.length) {
    saveBackup(bootList);
    window.amrAccounts = bootList;
  }

  // Intercept Add Account submit for BOTH #amrAddAccountForm and #addAccountForm
  document.addEventListener(
    'submit',
    (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const isAddForm =
        form.id === 'amrAddAccountForm' ||
        form.id === 'addAccountForm' ||
        Boolean(form.closest('#add-accounts-view'));
      if (!isAddForm) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const nameInput =
        form.querySelector('#accNameInput, #accountNameInput, #amrAccountName, input[name="accountName"]') ||
        form.querySelector('input[type="text"]');
      const sectionInput = form.querySelector('#accSectionInput, select');
      const balanceInput =
        form.querySelector('#accBalanceInput, #openingBalanceInput, #accountOpeningBalance, input[type="number"]');

      const name = String(nameInput?.value || '').trim();
      const section = String(sectionInput?.value || 'Bank Account').trim() || 'Bank Account';
      const balance = Number(balanceInput?.value ?? 0) || 0;

      if (!name) {
        alert('Please enter a valid account name.');
        return;
      }

      const keyOf = (s) =>
        typeof window.normalizeAccountKey === 'function'
          ? window.normalizeAccountKey(s)
          : String(s || '').trim().toLowerCase();

      const list = readCurrentAccounts();
      if (list.some((a) => keyOf(a.name) === keyOf(name))) {
        alert('An account with this name already exists!');
        return;
      }

      list.push({
        id: makeAccountId(name, list.length),
        name,
        section,
        balance
      });

      const saved = persistAccounts(list, false);

      form.reset();
      if (balanceInput) balanceInput.value = '0.00';

      renderAccountsTableNow();
      window.dispatchEvent(
        new CustomEvent('amr_accounts_updated', {
          detail: { accounts: saved, __fromPatch: true }
        })
      );
    },
    true
  );

  // Wrap single-account delete if present so empty lists are explicitly allowed
  const wrapSingleDelete = () => {
    const orig = window.deleteAmrAccount;
    if (typeof orig !== 'function' || orig.__7cWrapped) return;

    const wrapped = function (idOrName, ...args) {
      const before = readCurrentAccounts();
      const out = orig.apply(this, [idOrName, ...args]);
      const after = normList(parseList(localStorage.getItem(KEY)));
      const allowEmpty = before.length === 1 && after.length === 0;
      persistAccounts(after, allowEmpty);
      renderAccountsTableNow();
      return out;
    };
    wrapped.__7cWrapped = true;
    window.deleteAmrAccount = wrapped;
  };

  // Wrap Master Head cascade delete so non-account heads never wipe accounts
  const wrapDelete = () => {
    const orig = window.deleteMasterHeadCascade;
    if (typeof orig !== 'function' || orig.__7cWrapped) return;

    const wrapped = function (...args) {
      const sel = document.getElementById('masterHeadDeleteSelect');
      const resolved =
        typeof window.resolveMasterKey === 'function'
          ? window.resolveMasterKey(sel?.value)
          : String(sel?.value || '').trim().toUpperCase();
      const isAll = resolved === 'ACCOUNTS' || resolved === 'ACCOUNT';

      const before = readCurrentAccounts();
      if (isAll) setWipeFlag(true);

      const out = orig.apply(this, args);
      const after = normList(parseList(localStorage.getItem(KEY)));

      if (!isAll && before.length > 0 && after.length === 0) {
        persistAccounts(before, false);
      } else {
        persistAccounts(after, isAll);
      }

      renderAccountsTableNow();
      return out;
    };
    wrapped.__7cWrapped = true;
    window.deleteMasterHeadCascade = wrapped;
  };

  // Keep external updates in sync without creating feedback loops
  window.addEventListener('amr_accounts_updated', (e) => {
    if (e?.detail?.__fromPatch || repainting) return;
    const incoming = Array.isArray(e?.detail?.accounts) ? normList(e.detail.accounts) : null;
    if (incoming && incoming.length) {
      const json = JSON.stringify(incoming);
      if (json !== lastSavedJson) {
        persistAccounts(incoming, false);
      }
    }
    renderAccountsTableNow();
  });

  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === KEY || MIRRORS.includes(e.key)) {
      renderAccountsTableNow();
    }
  });

  window.renderAccountsTableNow = renderAccountsTableNow;
  window.persistAmrAccounts = persistAccounts;

  ['DOMContentLoaded', 'load'].forEach((ev) => {
    window.addEventListener(ev, () => {
      wrapSingleDelete();
      wrapDelete();
      renderAccountsTableNow();
    });
  });

  wrapSingleDelete();
  wrapDelete();
  setTimeout(renderAccountsTableNow, 30);
})();

  // --------------------------------------------------------------------------
  // 8. TABLE ALIGNMENT, DROPDOWNS & VIEW RENDERING
  // Edit here to change header alignment, filter dropdowns, table rows,
  // dedicated loan tables, or per-account ledger cards.
  // --------------------------------------------------------------------------
  function getLedgerView() {
    return (
      document.getElementById('Ledger-view') ||
      document.getElementById('ledger-view') ||
      document.querySelector('[id*="ledger-view" i], [id*="ledgerView" i]') ||
      null
    );
  }

  function alignHeaderCellRight(th) {
    if (!th) return;
    th.style.setProperty('text-align', 'right', 'important');
    th.style.setProperty('white-space', 'nowrap', 'important');
    th.style.setProperty('padding', '12px 10px', 'important');
  }

  function alignLedgerTableHeaders() {
    const ledgerView = getLedgerView() || document;
    const tables = [];

    const mainTbody =
      ledgerView.querySelector('#ledgerTableBody') || document.getElementById('ledgerTableBody');
    if (mainTbody && mainTbody.closest('table')) {
      tables.push(mainTbody.closest('table'));
    }

    const loanTbody =
      document.getElementById('advanceLoanAccountTableBody') ||
      document.getElementById('advanceLoanTableBody') ||
      document.getElementById('loanAccountTableBody');
    if (loanTbody && loanTbody.closest('table')) {
      tables.push(loanTbody.closest('table'));
    }

    tables.forEach((table) => {
      const headers = Array.from(table.querySelectorAll('thead th'));
      if (!headers.length) return;

      const rbHeader = headers.find((th) =>
        (th.textContent || '').trim().toLowerCase().includes('running balance')
      );
      if (rbHeader) {
        alignHeaderCellRight(rbHeader);
        return;
      }

      if (headers.length >= 7) {
        alignHeaderCellRight(headers[6]);
      }
    });
  }

  function findSelectNearLabel(labelKeywords) {
    const found = [];
    const addSelect = (el) => {
      if (el && el.tagName === 'SELECT' && !found.includes(el)) {
        found.push(el);
      }
    };

    const ledgerRoot = getLedgerView() || document;

    ledgerRoot.querySelectorAll('label, div, span, p, th, td').forEach((el) => {
      const txt = (el.textContent || '').trim().toLowerCase();
      if (txt.length > 120) return;
      if (!labelKeywords.some((kw) => txt.includes(kw))) return;

      if (el.htmlFor) addSelect(document.getElementById(el.htmlFor));
      const container =
        el.closest('.form-group, .filter-group, .field, .col, div') || el.parentElement;
      if (container) container.querySelectorAll('select').forEach(addSelect);

      let next = el.nextElementSibling;
      while (next) {
        if (next.tagName === 'SELECT') {
          addSelect(next);
          break;
        }
        const nested = next.querySelector && next.querySelector('select');
        if (nested) {
          addSelect(nested);
          break;
        }
        next = next.nextElementSibling;
      }
    });

    return found;
  }

  function findAccountSelects() {
    const list = [];
    const add = (el) => {
      if (el && el.tagName === 'SELECT' && !list.includes(el)) list.push(el);
    };
    ACCOUNT_SELECT_IDS.forEach((id) => add(document.getElementById(id)));
    findSelectNearLabel([
      'account / module source',
      'account/module source',
      'select account',
      'account head',
      'subhead'
    ]).forEach(add);
    return list;
  }

  function findEntryTypeSelects() {
    const list = [];
    const add = (el) => {
      if (el && el.tagName === 'SELECT' && !list.includes(el)) list.push(el);
    };
    ENTRY_TYPE_SELECT_IDS.forEach((id) => add(document.getElementById(id)));
    findSelectNearLabel(['entry type', 'transaction type', 'record type']).forEach(add);
    return list;
  }

  window.populateLedgerEntryTypes = function () {
    findEntryTypeSelects().forEach((select) => {
      const prevVal = select.value;
      const existingCustom = Array.from(select.options)
        .filter(
          (opt) =>
            !ENTRY_TYPE_OPTIONS.some((std) => std.value === String(opt.value).toLowerCase())
        )
        .map((opt) => ({ value: opt.value, label: opt.textContent }));

      select.innerHTML = '';

      ENTRY_TYPE_OPTIONS.forEach((item) => {
        const opt = document.createElement('option');
        opt.value = item.value;
        opt.textContent = item.label;
        select.appendChild(opt);
      });

      existingCustom.forEach((custom) => {
        if (custom.value) {
          const opt = document.createElement('option');
          opt.value = custom.value;
          opt.textContent = custom.label;
          select.appendChild(opt);
        }
      });

      const validValues = Array.from(select.options).map((o) => o.value);
      select.value = prevVal && validValues.includes(prevVal) ? prevVal : 'all';
    });
  };

  window.populateLedgerAccounts = function () {
    const accountNames = getAccountsSafe();

    findAccountSelects().forEach((sel) => {
      const prevKey = normalizeAccountKey(sel.value);
      const hasAll = Array.from(sel.options).some((o) => o.value === 'all');
      const prefix = hasAll ? `<option value="all">All Accounts</option>` : '';
      sel.innerHTML =
        prefix +
        accountNames
          .map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`)
          .join('');

      if (prevKey === 'all' && hasAll) {
        sel.value = 'all';
      } else {
        const matched = Array.from(sel.options).find(
          (o) => normalizeAccountKey(o.value) === prevKey
        );
        sel.value = matched ? matched.value : hasAll ? 'all' : accountNames[0] || '';
      }
    });
  };

  function renderDedicatedAdvanceLoanTable() {
    const tbody =
      document.getElementById('advanceLoanAccountTableBody') ||
      document.getElementById('advanceLoanTableBody') ||
      document.getElementById('loanAccountTableBody');
    if (!tbody) return;

    alignLedgerTableHeaders();

    const entries = readAdvanceLoanEntries().sort((a, b) => {
      const dA = new Date(a.date).getTime() || 0;
      const dB = new Date(b.date).getTime() || 0;
      return dA !== dB ? dA - dB : a.seq - b.seq;
    });

    if (!entries.length) {
      tbody.innerHTML =
        '<tr><td colspan="8" style="padding:14px;text-align:center;color:#94a3b8;">No Advance Loan Account entries recorded yet.</td></tr>';
      return;
    }

    let running = getAccountInitialBalance('Advance Loan Account');
    tbody.innerHTML = '';

    entries.forEach((item) => {
      const amt = Math.abs(toNum(item.amount, 0));
      running -= amt;
      const empDesc = [item.code, item.employee].filter(Boolean).join(' - ') || 'Employee';
      const noteDesc =
        item.remarks && item.remarks !== '-' ? ` — ${escapeHtml(item.remarks)}` : '';

      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid rgba(255,255,255,0.06)';
      tr.innerHTML = `
        <td style="padding:8px;color:#94a3b8;">${escapeHtml(item.date)}</td>
        <td style="padding:8px;color:#cbd5e1;">${escapeHtml(item.voucher)}</td>
        <td style="padding:8px;color:#e2e8f0;">${escapeHtml(empDesc)}${noteDesc}</td>
        <td style="padding:8px;color:#94a3b8;">${escapeHtml(item.department || '-')}</td>
        <td style="padding:8px;color:#f87171;text-align:right;">${formatSigned(amt)}</td>
        <td style="padding:8px;color:#4ade80;text-align:right;">-</td>
        <td style="padding:8px;color:${
          running < 0 ? '#f87171' : '#fff'
        };text-align:right;font-weight:600;">${formatSigned(running)}</td>
        <td style="padding:8px;text-align:right;white-space:nowrap;"></td>
      `;

      const actionTd = tr.lastElementChild;
      const entryObj = {
        id: item.id,
        sourceId: item.id,
        date: item.date,
        voucher: item.voucher,
        entryType: 'advance_loan',
        description: `${empDesc}${item.remarks && item.remarks !== '-' ? ` — ${item.remarks}` : ''}`,
        debit: amt,
        credit: 0
      };

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.textContent = 'Edit';
      editBtn.style.cssText =
        'background:#2563eb;color:#fff;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;';
      editBtn.addEventListener('click', () =>
        openEditLedgerModal(entryObj, 'Advance Loan Account')
      );

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = 'Delete';
      delBtn.style.cssText =
        'background:#ef4444;color:#fff;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;';
      delBtn.addEventListener('click', () => deleteLedgerEntryRow(entryObj));

      actionTd.appendChild(editBtn);
      actionTd.appendChild(delBtn);
      tbody.appendChild(tr);
    });
  }

  window.renderAccountsTable = function (accountsList) {
    const accounts = Array.isArray(accountsList) ? accountsList : window.getAmrAccounts();
    window.updateInitialBalanceHeader(accounts);

    const tbody = document.getElementById('accountsTableBody');
    if (!tbody) return;

    isRenderingAccountsTable = true;
    tbody.innerHTML = '';

    if (!accounts.length) {
      tbody.innerHTML =
        '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:24px;">No accounts found.</td></tr>';
      isRenderingAccountsTable = false;
      return;
    }

    accounts.forEach((acc) => {
      const summary = buildUnifiedEntriesForAccount(acc.name);
      const initBal = toNum(acc.balance, 0);
      const initNote =
        initBal !== 0
          ? `<div style="font-size:11px;color:#94a3b8;">Initial: ${formatSigned(initBal)}</div>`
          : '';

      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid rgba(255,255,255,0.08)';
      tr.innerHTML = `
        <td style="padding:12px 10px;font-weight:500;color:#fff;">${escapeHtml(acc.name)}</td>
        <td style="padding:12px 10px;color:#818cf8;">${escapeHtml(acc.section || 'Bank Account')}</td>
        <td style="padding:12px 10px;color:${
          summary.currentBalance < 0 ? '#f87171' : '#4ade80'
        };font-weight:600;">${formatSigned(summary.currentBalance)}${initNote}</td>
        <td style="padding:12px 10px;text-align:right;white-space:nowrap;"></td>
      `;

      const actionTd = tr.lastElementChild;

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute('data-edit-amr-account', acc.id);
      editBtn.style.cssText =
        'background:#2563eb;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;';
      editBtn.addEventListener('click', () => window.editAmrAccount(acc.id));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.textContent = 'Delete';
      delBtn.style.cssText =
        'background:#ef4444;color:#fff;border:none;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:11px;';
      delBtn.addEventListener('click', () => window.deleteAmrAccount(acc.id));

      actionTd.appendChild(editBtn);
      actionTd.appendChild(delBtn);
      tbody.appendChild(tr);
    });

    isRenderingAccountsTable = false;
  };

  window.renderLedgerView = function () {
    window.populateLedgerEntryTypes();
    window.populateLedgerAccounts();
    alignLedgerTableHeaders();
    renderDedicatedAdvanceLoanTable();

    const ledgerView = getLedgerView();
    const accountNames = getAccountsSafe();
    const accountSelect = findAccountSelects()[0] || ledgerView?.querySelector('select') || null;
    const typeSelect = findEntryTypeSelects()[0] || null;

    const selectedAccountVal = accountSelect ? accountSelect.value : 'all';
    const selectedTypeVal = typeSelect
      ? String(typeSelect.value || 'all').trim().toLowerCase()
      : 'all';

    const targetAccountNames =
      !selectedAccountVal || selectedAccountVal === 'all'
        ? accountNames
        : accountNames.some((n) => matchesAccount(n, selectedAccountVal))
        ? accountNames.filter((n) => matchesAccount(n, selectedAccountVal))
        : [selectedAccountVal];

    const mainTbody =
      ledgerView?.querySelector('#ledgerTableBody') || document.getElementById('ledgerTableBody');
    if (mainTbody) {
      mainTbody.innerHTML = '';
      let hasRows = false;

      targetAccountNames.forEach((accName) => {
        const summary = buildUnifiedEntriesForAccount(accName);
        const rows = summary.entries.filter(
          (e) => selectedTypeVal === 'all' || String(e.entryType).toLowerCase() === selectedTypeVal
        );

        rows.forEach((entry) => {
          hasRows = true;
          const tr = document.createElement('tr');
          tr.style.borderBottom = '1px solid rgba(255,255,255,0.06)';
          tr.innerHTML = `
            <td style="padding:8px;color:#94a3b8;">${escapeHtml(entry.date)}</td>
            <td style="padding:8px;color:#cbd5e1;">${escapeHtml(entry.voucher)}</td>
            <td style="padding:8px;color:#cbd5e1;">${escapeHtml(accName)}</td>
            <td style="padding:8px;color:#e2e8f0;">${escapeHtml(entry.description)}</td>
            <td style="padding:8px;color:#f87171;text-align:right;">${
              entry.debit > 0 ? formatSigned(entry.debit) : '-'
            }</td>
            <td style="padding:8px;color:#4ade80;text-align:right;">${
              entry.credit > 0 ? formatSigned(entry.credit) : '-'
            }</td>
            <td style="padding:8px;color:#fff;text-align:right;font-weight:600;">${formatSigned(
              entry.balance
            )}</td>
            <td style="padding:8px;text-align:right;white-space:nowrap;"></td>
          `;

          const actionTd = tr.lastElementChild;

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.textContent = 'Edit';
          editBtn.style.cssText =
            'background:#2563eb;color:#fff;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;';
          editBtn.addEventListener('click', () => openEditLedgerModal(entry, accName));

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.textContent = 'Delete';
          delBtn.style.cssText =
            'background:#ef4444;color:#fff;border:none;padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;';
          delBtn.addEventListener('click', () => deleteLedgerEntryRow(entry));

          actionTd.appendChild(editBtn);
          actionTd.appendChild(delBtn);
          mainTbody.appendChild(tr);
        });
      });

      if (!hasRows) {
        mainTbody.innerHTML =
          '<tr><td colspan="8" style="padding:16px;text-align:center;color:#64748b;">No matching ledger entries found.</td></tr>';
      }
    }

    const cardHost =
      document.getElementById('accountLedgersContainer') ||
      document.getElementById('ledgerAccountsGrid') ||
      null;

    if (cardHost) {
      if (!targetAccountNames.length) {
        cardHost.innerHTML =
          '<div style="padding:16px;color:#94a3b8;text-align:center;">No accounts configured in Add Accounts.</div>';
        return;
      }

      cardHost.innerHTML = targetAccountNames
        .map((accName) => {
          const summary = buildUnifiedEntriesForAccount(accName);
          const rows = summary.entries.filter(
            (e) => selectedTypeVal === 'all' || String(e.entryType).toLowerCase() === selectedTypeVal
          );

          const rowsHtml = rows.length
            ? rows
                .map(
                  (r) => `
                  <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                    <td style="padding:8px;color:#94a3b8;">${escapeHtml(r.date)}</td>
                    <td style="padding:8px;color:#cbd5e1;">${escapeHtml(r.sourceModule)}</td>
                    <td style="padding:8px;color:#e2e8f0;">${escapeHtml(r.description)}</td>
                    <td style="padding:8px;color:#f87171;text-align:right;">${
                      r.debit > 0 ? formatSigned(r.debit) : '-'
                    }</td>
                    <td style="padding:8px;color:#4ade80;text-align:right;">${
                      r.credit > 0 ? formatSigned(r.credit) : '-'
                    }</td>
                    <td style="padding:8px;color:#fff;text-align:right;font-weight:600;">${formatSigned(
                      r.balance
                    )}</td>
                  </tr>`
                )
                .join('')
            : `<tr><td colspan="6" style="padding:12px;text-align:center;color:#64748b;">No ledger entries for ${escapeHtml(
                accName
              )}.</td></tr>`;

          return `
            <div data-account-ledger-card="${escapeHtml(
              accName
            )}" style="background:#1e293b;border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:16px;margin-top:16px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;border-bottom:1px solid rgba(255,255,255,0.08);padding-bottom:10px;margin-bottom:10px;">
                <div>
                  <h3 style="margin:0;color:#fff;font-size:16px;">${escapeHtml(accName)} Ledger</h3>
                  <span style="font-size:12px;color:#94a3b8;">Initial Balance: ${formatSigned(
                    summary.openingBalance
                  )}</span>
                </div>
                <div style="display:flex;gap:14px;font-size:13px;">
                  <span style="color:#f87171;">Debit: <strong>${formatSigned(
                    summary.totalDebit
                  )}</strong></span>
                  <span style="color:#4ade80;">Credit: <strong>${formatSigned(
                    summary.totalCredit
                  )}</strong></span>
                  <span style="color:${
                    summary.currentBalance < 0 ? '#f87171' : '#38bdf8'
                  };">Balance: <strong>${formatSigned(summary.currentBalance)}</strong></span>
                </div>
              </div>
              <div style="overflow-x:auto;">
                <table style="width:100%;border-collapse:collapse;font-size:13px;">
                  <thead>
                    <tr style="border-bottom:1px solid rgba(255,255,255,0.12);color:#94a3b8;text-align:left;">
                      <th style="padding:8px;">Date</th>
                      <th style="padding:8px;">Source</th>
                      <th style="padding:8px;">Description</th>
                      <th style="padding:8px;text-align:right;">Debit</th>
                      <th style="padding:8px;text-align:right;">Credit</th>
                      <th style="padding:8px;text-align:right;">Balance</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              </div>
            </div>`;
        })
        .join('');
    }
  };

  window.renderAccountsAndLedgerView = function (accountsList) {
    window.renderAccountsTable(accountsList);
    window.renderLedgerView();
    if (typeof window.syncExpenseAccountHeads === 'function') {
      window.syncExpenseAccountHeads();
    }
    if (typeof window.populateModalAccountHeadDropdown === 'function') {
      window.populateModalAccountHeadDropdown();
    }
  };

  function refreshAllViews(accountsList) {
    window.renderAccountsAndLedgerView(accountsList);
  }

  // --------------------------------------------------------------------------
  // 9. INITIALIZATION, OBSERVERS & EVENT SYNC
  // Edit here to change startup timing, table observers, or custom events.
  // --------------------------------------------------------------------------
  function observeAccountsTable() {
    const tbody = document.getElementById('accountsTableBody');
    if (!tbody || tbody.dataset.amrObserved === '1') return;
    tbody.dataset.amrObserved = '1';

    const observer = new MutationObserver(() => {
      if (isRenderingAccountsTable) return;
      window.updateInitialBalanceHeader();
    });

    observer.observe(tbody, { childList: true, subtree: true });
  }

  function bindFilterEvents() {
    const scope = getLedgerView() || document;
    if (scope.dataset.amrFiltersBound === '1') return;
    scope.dataset.amrFiltersBound = '1';

    scope.addEventListener('change', (e) => {
      if (e.target && e.target.tagName === 'SELECT') {
        window.renderLedgerView();
      }
    });
  }

  function initUnifiedModule() {
    migrateLegacyDataOnce();
    setupAddAccountForm();
    observeAccountsTable();
    bindFilterEvents();
    refreshAllViews();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initUnifiedModule);
  } else {
    initUnifiedModule();
  }

  [
    'amr_accounts_updated',
    'amr_ledger_updated',
    'amr_loans_updated',
    'amr_expenses_updated',
    'amr_settlements_updated',
    'amr_raw_material_updated',
    'amr_salary_locked',
    'storage'
  ].forEach((evtName) => {
    window.addEventListener(evtName, () => {
      setupAddAccountForm();
      observeAccountsTable();
      bindFilterEvents();
      refreshAllViews();
    });
  });
})();


// ============================================================================
// 10. UNIVERSAL TAX SUBHEADS MODULE (COMPLETE WITH VOUCHER ID)
// ============================================================================

(function () {
  const taxPersonsList = [
    'Nawaz',
    'Umer',
    'Abubakar',
    'Rehana-Andleeb',
    'Sadia-Jabeen',
    'Allamaiqbal',
    'Cantt',
    'Gohadpur',
    'Home',
    'Others'
  ];

  function getLocalDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizePersonKey(rawKey) {
    let key = String(rawKey || '').trim();
    if (key === 'Abuabakar') key = 'Abubakar';
    if (key === 'RehanaAndleeb') key = 'Rehana-Andleeb';
    return key || 'Nawaz';
  }

  function collectAllExistingVoucherCodes(allTaxRecords) {
    const codes = new Set();
    if (!allTaxRecords || typeof allTaxRecords !== 'object') return codes;
    Object.values(allTaxRecords).forEach(list => {
      if (!Array.isArray(list)) return;
      list.forEach(rec => {
        const code = String(rec?.voucherCode || rec?.voucherNo || rec?.voucher || '').trim();
        if (code) codes.add(code);
      });
    });
    return codes;
  }

  function generateTaxVoucherCode(dateStr, usedCodesSet) {
    const cleanDate =
      String(dateStr || getLocalDateString()).replace(/[^0-9]/g, '').slice(0, 8) ||
      getLocalDateString().replace(/-/g, '');
    const prefix = `TAX-${cleanDate}-`;
    const used = usedCodesSet instanceof Set ? usedCodesSet : new Set();

    let maxSeq = 0;
    used.forEach(code => {
      if (code.startsWith(prefix)) {
        const tail = parseInt(code.slice(prefix.length), 10);
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    for (let i = 1; i <= 9999; i++) {
      const seq = maxSeq + i;
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      if (!used.has(candidate)) {
        used.add(candidate);
        return candidate;
      }
    }

    const fallback = `${prefix}${Date.now().toString().slice(-4)}`;
    used.add(fallback);
    return fallback;
  }

  function loadTaxRecordsNormalized() {
    let allTaxRecords = {};
    try {
      const parsed = JSON.parse(localStorage.getItem('amr_tax_records') || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        allTaxRecords = parsed;
      }
    } catch {
      allTaxRecords = {};
    }

    let changed = false;
    const seenCodes = new Set();
    const out = {};

    Object.entries(allTaxRecords).forEach(([key, list]) => {
      const normKey = normalizePersonKey(key);
      if (!Array.isArray(list)) {
        out[normKey] = [];
        return;
      }

      out[normKey] = list.map((rec, idx) => {
        const copy = rec && typeof rec === 'object' ? { ...rec } : {};
        if (!copy.id) {
          copy.id = `tax_${Date.now()}_${idx}_${Math.floor(100 + Math.random() * 900)}`;
          changed = true;
        }
        if (!copy.date) {
          copy.date = getLocalDateString();
          changed = true;
        }
        copy.subhead = copy.subhead || normKey;

        let code = String(copy.voucherCode || copy.voucherNo || copy.voucher || '').trim();
        if (!code || seenCodes.has(code)) {
          code = generateTaxVoucherCode(copy.date, seenCodes);
          changed = true;
        } else {
          seenCodes.add(code);
        }

        if (copy.voucherCode !== code || copy.voucherNo !== code || copy.voucher !== code) {
          copy.voucherCode = code;
          copy.voucherNo = code;
          copy.voucher = code;
          changed = true;
        }

        return copy;
      });
    });

    if (changed) {
      try {
        localStorage.setItem('amr_tax_records', JSON.stringify(out));
      } catch {
        // Ignore storage errors during read normalization
      }
    }

    return out;
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.open-tax-modal');
    if (btn) {
      const personKey = normalizePersonKey(btn.getAttribute('data-tax-person'));

      const modalPersonKey = document.getElementById('taxModalPersonKey');
      if (modalPersonKey) modalPersonKey.value = personKey;

      const titleEl = document.getElementById('taxModalTitle');
      if (titleEl) titleEl.textContent = `Add Tax Bill - ${personKey.replace('-', ' ')}`;

      const form = document.getElementById('globalAddTaxForm');
      if (form) form.reset();
      if (modalPersonKey) modalPersonKey.value = personKey;

      const dateInput = document.getElementById('taxBillDate');
      if (dateInput) dateInput.value = getLocalDateString();

      const modal = document.getElementById('addTaxBillModal');
      if (modal) modal.style.display = 'flex';
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.id === 'closeTaxModalBtn' || e.target.closest('#closeTaxModalBtn')) {
      const modal = document.getElementById('addTaxBillModal');
      if (modal) modal.style.display = 'none';
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'saveTaxBillBtn') {
      e.preventDefault();

      const personKey = normalizePersonKey(document.getElementById('taxModalPersonKey')?.value || 'Nawaz');
      const name = (document.getElementById('taxBillName')?.value || '').trim();
      const reference = (document.getElementById('taxBillReference')?.value || '').trim();
      const date = document.getElementById('taxBillDate')?.value || '';
      const billType = (document.getElementById('taxBillTypeSelect')?.value || '').trim() || 'Income Tax';
      const comment = (document.getElementById('taxBillComment')?.value || '').trim();
      const imageInput = document.getElementById('taxBillImageInput');

      if (!name || !reference || !date) {
        alert('Please fill in Bill Name, Reference, and Date.');
        return;
      }

      const allTaxRecords = loadTaxRecordsNormalized();
      const usedCodes = collectAllExistingVoucherCodes(allTaxRecords);
      const voucherCode = generateTaxVoucherCode(date, usedCodes);

      const currentUserId = parseInt(sessionStorage.getItem('amr_current_user_index') || '0', 10);
      const currentUser =
        window.users && window.users[currentUserId] ? window.users[currentUserId] : { name: 'Administrator' };

      const recordData = {
        id: `tax_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
        voucherCode,
        voucherNo: voucherCode,
        voucher: voucherCode,
        subhead: personKey,
        name,
        reference,
        date,
        billType,
        comment,
        createdBy: currentUser.name,
        image: ''
      };

      const finalizeTaxSave = (imgData) => {
        recordData.image = imgData || '';
        if (!Array.isArray(allTaxRecords[personKey])) allTaxRecords[personKey] = [];
        allTaxRecords[personKey].push(recordData);

        try {
          localStorage.setItem('amr_tax_records', JSON.stringify(allTaxRecords));
          window.dispatchEvent(
            new CustomEvent('amr_tax_updated', { detail: { personKey, record: recordData } })
          );
        } catch {
          alert('Storage limit reached while saving tax bill. Try a smaller image or clear old entries.');
          return;
        }

        const modal = document.getElementById('addTaxBillModal');
        if (modal) modal.style.display = 'none';

        window.renderTaxView(personKey);
      };

      if (imageInput && imageInput.files && imageInput.files[0]) {
        const reader = new FileReader();
        reader.onload = (event) => finalizeTaxSave(String(event.target?.result || ''));
        reader.readAsDataURL(imageInput.files[0]);
      } else {
        finalizeTaxSave('');
      }
    }
  });

  window.printTaxVoucher = function (personKey, id) {
    const key = normalizePersonKey(personKey);
    const allTaxRecords = loadTaxRecordsNormalized();
    const rec = (allTaxRecords[key] || []).find(r => r.id === id);
    if (!rec) return;

    const win = window.open('', '_blank', 'width=720,height=600');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print voucher.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Tax Voucher - ${escapeHtml(rec.voucherCode)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
          .voucher { border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; max-width: 640px; margin: 0 auto; }
          .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 18px; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .lbl { color: #6b7280; font-weight: 600; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <div class="voucher">
          <div class="hdr">
            <div>
              <h2 style="margin:0;">AMR Management System</h2>
              <small>Tax Subhead Voucher</small>
            </div>
            <div style="text-align:right;">
              <div><strong>Voucher ID:</strong> ${escapeHtml(rec.voucherCode)}</div>
              <div><strong>Date:</strong> ${escapeHtml(rec.date)}</div>
            </div>
          </div>
          <div class="row"><span class="lbl">Subhead:</span><span>${escapeHtml(key.replace('-', ' '))}</span></div>
          <div class="row"><span class="lbl">Bill Name:</span><span>${escapeHtml(rec.name)}</span></div>
          <div class="row"><span class="lbl">Reference:</span><span>${escapeHtml(rec.reference)}</span></div>
          <div class="row"><span class="lbl">Tax / Bill Type:</span><span>${escapeHtml(rec.billType || '-')}</span></div>
          <div class="row"><span class="lbl">Entered By:</span><span>${escapeHtml(rec.createdBy || 'Administrator')}</span></div>
          <div class="row"><span class="lbl">Comment:</span><span>${escapeHtml(rec.comment || '-')}</span></div>
          <div style="margin-top:22px;display:flex;justify-content:space-between;">
            <button onclick="window.print()">Print Voucher</button>
            <button onclick="window.close()">Close</button>
          </div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
  };

  window.deleteTaxRecord = function (personKey, id) {
    const key = normalizePersonKey(personKey);
    const currentUserId = parseInt(sessionStorage.getItem('amr_current_user_index') || '0', 10);
    if (currentUserId !== 0) {
      alert('Access Denied: Only the primary administrator is allowed to delete records.');
      return;
    }

    if (confirm('Are you sure you want to delete this tax record?')) {
      const allTaxRecords = loadTaxRecordsNormalized();
      if (allTaxRecords[key]) {
        allTaxRecords[key] = allTaxRecords[key].filter(r => r.id !== id);
        localStorage.setItem('amr_tax_records', JSON.stringify(allTaxRecords));
        window.dispatchEvent(new CustomEvent('amr_tax_updated', { detail: { personKey: key } }));
        window.renderTaxView(key);
      }
    }
  };

  window.updateTaxComment = function (personKey, id, newComment) {
    const key = normalizePersonKey(personKey);
    const allTaxRecords = loadTaxRecordsNormalized();
    if (allTaxRecords[key]) {
      const rec = allTaxRecords[key].find(r => r.id === id);
      if (rec) {
        rec.comment = newComment;
        localStorage.setItem('amr_tax_records', JSON.stringify(allTaxRecords));
      }
    }
  };

  window.updateTaxBillType = function (personKey, id, newType) {
    const key = normalizePersonKey(personKey);
    const allTaxRecords = loadTaxRecordsNormalized();
    if (allTaxRecords[key]) {
      const rec = allTaxRecords[key].find(r => r.id === id);
      if (rec) {
        rec.billType = String(newType || '').trim();
        localStorage.setItem('amr_tax_records', JSON.stringify(allTaxRecords));
        window.renderTaxView(key);
      }
    }
  };

  window.renderTaxView = function (personKey) {
    const key = normalizePersonKey(personKey);
    const tbody = document.getElementById(`${key}TableBody`);
    if (!tbody) return;

    const activeElement = document.activeElement;
    const activeId = activeElement ? activeElement.id : null;
    const activeSelectionStart = activeElement ? activeElement.selectionStart : null;
    const activeSelectionEnd = activeElement ? activeElement.selectionEnd : null;

    const searchQuery = (document.getElementById(`${key}SearchInput`)?.value || '').toLowerCase();
    const tfFilter = document.getElementById(`${key}TimeframeFilter`)?.value || 'all';
    const customContainer = document.getElementById(`${key}CustomDateRange`);

    if (customContainer) {
      customContainer.style.display = tfFilter === 'custom' ? 'flex' : 'none';
    }

    const allTaxRecords = loadTaxRecordsNormalized();
    const records = allTaxRecords[key] || [];

    const filteredRecords = records.filter(r => {
      let matchTime = true;
      const recDate = r.date ? new Date(r.date) : null;
      if (recDate) recDate.setHours(0, 0, 0, 0);

      if (tfFilter === 'custom' && recDate) {
        const fromVal = document.getElementById(`${key}DateFrom`)?.value;
        const toVal = document.getElementById(`${key}DateTo`)?.value;
        if (fromVal) {
          const fDate = new Date(fromVal);
          fDate.setHours(0, 0, 0, 0);
          if (recDate < fDate) matchTime = false;
        }
        if (toVal) {
          const tDate = new Date(toVal);
          tDate.setHours(23, 59, 59, 999);
          if (recDate > tDate) matchTime = false;
        }
      }

      const vCode = String(r.voucherCode || r.voucherNo || '').toLowerCase();
      const matchSearch =
        !searchQuery ||
        vCode.includes(searchQuery) ||
        String(r.name || '').toLowerCase().includes(searchQuery) ||
        String(r.reference || '').toLowerCase().includes(searchQuery) ||
        (r.billType && String(r.billType).toLowerCase().includes(searchQuery)) ||
        (r.comment && String(r.comment).toLowerCase().includes(searchQuery));

      return matchTime && matchSearch;
    });

    let elecCount = 0;
    let gasCount = 0;
    let waterCount = 0;

    filteredRecords.forEach(r => {
      const typeLower = (r.billType || '').toLowerCase();
      if (typeLower.includes('electricity') || typeLower.includes('electric')) elecCount++;
      else if (typeLower.includes('gas')) gasCount++;
      else if (typeLower.includes('water')) waterCount++;
    });

    if (document.getElementById(`${key}TotalEntries`)) {
      document.getElementById(`${key}TotalEntries`).textContent = String(filteredRecords.length);
    }
    if (document.getElementById(`${key}ElectricityCount`)) {
      document.getElementById(`${key}ElectricityCount`).textContent = String(elecCount);
    }
    if (document.getElementById(`${key}GasCount`)) {
      document.getElementById(`${key}GasCount`).textContent = String(gasCount);
    }
    if (document.getElementById(`${key}WaterCount`)) {
      document.getElementById(`${key}WaterCount`).textContent = String(waterCount);
    }

    tbody.innerHTML = '';
    if (filteredRecords.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="9" style="text-align: center; color: #64748b; padding: 25px;">No tax records found.</td></tr>';
    } else {
      filteredRecords.forEach((r) => {
        const safeId = escapeHtml(r.id);
        const safeKey = escapeHtml(key);
        const safeVoucher = escapeHtml(r.voucherCode || '-');
        const imgThumb = r.image
          ? `<a href="javascript:void(0)" onclick="printBillImage('${escapeHtml(r.image)}')" style="color: #60a5fa; text-decoration: underline; font-size: 12px;">View Image</a>`
          : '<span style="color: #64748b; font-size: 12px;">No Image</span>';

        const voucherBadgeHtml = `<span style="display:inline-block;padding:3px 8px;border-radius:5px;background:rgba(59,130,246,0.16);border:1px solid rgba(96,165,250,0.35);color:#93c5fd;font-size:12px;font-weight:600;white-space:nowrap;">${safeVoucher}</span>`;

        const row = document.createElement('tr');
        row.style.borderBottom = '1px solid rgba(255,255,255,0.1)';
        row.innerHTML = `
          <td style="padding: 12px 10px;">${voucherBadgeHtml}</td>
          <td style="padding: 12px 10px; color: #fff; font-weight: 500;">${escapeHtml(r.name)}</td>
          <td style="padding: 12px 10px; color: #94a3b8;">${escapeHtml(r.reference)}</td>
          <td style="padding: 12px 10px; color: #94a3b8; font-size: 12px; white-space: nowrap;">${escapeHtml(r.date)}</td>
          <td style="padding: 12px 10px;">
            <input type="text" id="billtype_${safeId}" value="${escapeHtml(r.billType || '')}" onchange="updateTaxBillType('${safeKey}', '${safeId}', this.value)" placeholder="Type..." style="width: 100%; background: #0f172a; border: 1px solid rgba(255,255,255,0.2); color: #818cf8; padding: 6px 8px; border-radius: 4px; font-size: 12px;">
          </td>
          <td style="padding: 12px 10px;">${imgThumb}</td>
          <td style="padding: 12px 10px;">
            <textarea rows="1" id="comment_${safeId}" oninput="updateTaxComment('${safeKey}', '${safeId}', this.value)" placeholder="Add comment..." style="width: 100%; padding: 6px; background: #0f172a; border: 1px solid rgba(255,255,255,0.2); border-radius: 4px; color: #fff; font-size: 12px; resize: vertical;">${escapeHtml(r.comment || '')}</textarea>
          </td>
          <td style="padding: 12px 10px; text-align: right; white-space: nowrap;">
            <button type="button" onclick="printTaxVoucher('${safeKey}', '${safeId}')" style="background: #0f766e; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 12px; margin-right: 6px;">Print</button>
            <button type="button" onclick="deleteTaxRecord('${safeKey}', '${safeId}')" style="background: #ef4444; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px;">Delete</button>
          </td>
        `;
        tbody.appendChild(row);
      });
    }

    if (activeId && document.getElementById(activeId)) {
      const el = document.getElementById(activeId);
      el.focus();
      if (activeSelectionStart !== null && typeof el.setSelectionRange === 'function') {
        el.setSelectionRange(activeSelectionStart, activeSelectionEnd);
      }
    }
  };

  taxPersonsList.forEach(personKey => {
    ['SearchInput', 'TimeframeFilter', 'DateFrom', 'DateTo'].forEach(suffix => {
      const el = document.getElementById(`${personKey}${suffix}`);
      if (el) {
        el.addEventListener('input', () => window.renderTaxView(personKey));
        el.addEventListener('change', () => window.renderTaxView(personKey));
      }
    });

    const resetBtn = document.getElementById(`reset${personKey}FiltersBtn`);
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const search = document.getElementById(`${personKey}SearchInput`);
        const tf = document.getElementById(`${personKey}TimeframeFilter`);
        const df = document.getElementById(`${personKey}DateFrom`);
        const dt = document.getElementById(`${personKey}DateTo`);
        if (search) search.value = '';
        if (tf) tf.value = 'all';
        if (df) df.value = '';
        if (dt) dt.value = '';
        window.renderTaxView(personKey);
      });
    }

    window.renderTaxView(personKey);
  });

  if (typeof window.renderUsers === 'function') window.renderUsers();

  const dashboardView = document.getElementById('dashboard-view');
  if (dashboardView) {
    const unwantedElements = dashboardView.querySelectorAll('table, form, input, button:not(.icon-btn)');
    unwantedElements.forEach(el => el.remove());
  }
})();

 // <--- This closes your main document.addEventListener('DOMContentLoaded',)


// ============================================================================
// AMR MANAGEMENT SYSTEM - VOUCHER & UNIQUE ID CORE (SAFE STAMPING)
// ============================================================================
(() => {
  if (window.__amrVoucherCoreFixed) return;
  window.__amrVoucherCoreFixed = true;

  const COUNTER_KEY = 'amr_voucher_counters_v1';

  const ACCOUNT_HEAD_TOKENS = new Set([
    'account',
    'accounts',
    'bank',
    'banks',
    'cash',
    'capital',
    'equity',
    'asset',
    'assets',
    'liability',
    'liabilities',
    'advance loan account'
  ]);

  const PREFIX_BY_HEAD = {
    settlement: 'SET',
    statement: 'STM',
    pepsi: 'PEP',
    raw_material: 'RM',
    expense: 'EXP',
    bills: 'BIL',
    loan: 'LON',
    tax: 'TAX',
    ledger: 'LED'
  };

  const VOUCHER_TARGET_KEYS = {
    amr_settlement_records: { masterHead: 'settlement', subhead: 'Settlement' },
    amr_statement_records: { masterHead: 'statement', subhead: 'Bank Statement' },
    amr_pepsi_records: { masterHead: 'pepsi', subhead: 'Pepsi' },
    amr_raw_material_records: { masterHead: 'raw_material', subhead: 'Raw Material' },
    amr_daily_expense_records: { masterHead: 'expense', subhead: 'Daily Expense' },
    amr_bills_records: { masterHead: 'bills', subhead: 'All Bill' },
    amr_hr_loans_v1: { masterHead: 'loan', subhead: 'Loan' },
    amr_hr_loan_ledger_v1: { masterHead: 'loan', subhead: 'Loan' },
    amr_hr_advance_loan_account_v1: { masterHead: 'loan', subhead: 'Loan' },
    amr_tax_records: { masterHead: 'tax', subhead: 'Tax' },
    amr_general_ledger: { masterHead: 'ledger', subhead: 'Ledger' }
  };

  function toLocalISODate(dateInput) {
    if (!dateInput) {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    const str = String(dateInput).trim();
    const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];

    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return '';
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }

  function normalizeHead(val) {
    return String(val ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function isAccountMasterHead(headOrSubhead) {
    const norm = normalizeHead(headOrSubhead).replace(/_/g, ' ');
    return ACCOUNT_HEAD_TOKENS.has(norm);
  }

  function resolvePrefix(masterHead, subhead) {
    const mKey = normalizeHead(masterHead);
    if (PREFIX_BY_HEAD[mKey]) return PREFIX_BY_HEAD[mKey];

    const sKey = normalizeHead(subhead);
    if (sKey.includes('settlement')) return 'SET';
    if (sKey.includes('statement') || sKey.includes('bank')) return 'STM';
    if (sKey.includes('pepsi')) return 'PEP';
    if (sKey.includes('raw')) return 'RM';
    if (sKey.includes('expense')) return 'EXP';
    if (sKey.includes('bill')) return 'BIL';
    if (sKey.includes('loan')) return 'LON';
    if (sKey.includes('tax')) return 'TAX';
    if (sKey.includes('ledger')) return 'LED';

    const clean = (sKey || mKey || 'VCH').replace(/[^a-z]/gi, '').toUpperCase();
    return (clean.slice(0, 3) || 'VCH');
  }

  function readCounters(storageRef) {
    try {
      const raw = JSON.parse(storageRef.getItem(COUNTER_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  function nextSequenceNumber(prefix, ym, storageRef) {
    const bucket = `${prefix}_${ym.replace('-', '')}`;
    const counters = readCounters(storageRef);
    const nextNum = (Number(counters[bucket]) || 0) + 1;
    counters[bucket] = nextNum;
    storageRef.setItem(COUNTER_KEY, JSON.stringify(counters));
    return `${prefix}-${ym.replace('-', '')}-${String(nextNum).padStart(4, '0')}`;
  }

  function generateEntryId(masterHead) {
    const tag = (normalizeHead(masterHead).slice(0, 3) || 'ent');
    return `${tag}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function issueVoucherForEntry(opts = {}, storageRef = window.localStorage) {
    const masterHead = opts.masterHead || '';
    const subhead = opts.subhead || '';
    const dateISO = toLocalISODate(opts.date);
    const ym = dateISO.slice(0, 7);
    const existingId = String(opts.existingId || '').trim();
    const existingVoucher = String(opts.existingVoucher || '').trim();

    if (isAccountMasterHead(masterHead) || isAccountMasterHead(subhead)) {
      return {
        id: existingId || generateEntryId('acc'),
        voucherNo: '',
        voucherCode: ''
      };
    }

    const prefix = resolvePrefix(masterHead, subhead);
    const voucherCode = existingVoucher || nextSequenceNumber(prefix, ym, storageRef);

    return {
      id: existingId || generateEntryId(masterHead || subhead),
      voucherNo: voucherCode,
      voucherCode
    };
  }

  function stampArrayEntries(rawArray, masterHead, subhead, storageRef = window.localStorage) {
    if (!Array.isArray(rawArray)) return rawArray;
    const isAcc = isAccountMasterHead(masterHead);

    return rawArray.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item;

      const existingId = String(item.id || '').trim();
      const existingVoucher = String(
        item.voucherCode || item.voucherNo || item.voucher || ''
      ).trim();

      if (isAcc) {
        return {
          ...item,
          id: existingId || generateEntryId('acc'),
          voucherNo: '',
          voucherCode: ''
        };
      }

      if (existingId && existingVoucher) {
        return {
          ...item,
          id: existingId,
          voucherNo: item.voucherNo || existingVoucher,
          voucherCode: existingVoucher,
          voucher: item.voucher || existingVoucher
        };
      }

      const issued = issueVoucherForEntry(
        {
          masterHead,
          subhead: item.subhead || subhead,
          date: item.date || item.loanDate,
          existingId,
          existingVoucher
        },
        storageRef
      );

      const finalCode = existingVoucher || issued.voucherCode;
      return {
        ...item,
        id: existingId || issued.id,
        voucherNo: item.voucherNo || issued.voucherNo,
        voucherCode: finalCode,
        voucher: item.voucher || finalCode
      };
    });
  }

  function installInterceptor() {
    if (window.__amrVoucherInterceptorInstalled) return;
    window.__amrVoucherInterceptorInstalled = true;

    const originalSetItem = Storage.prototype.setItem;
    let guardActive = false;

    Storage.prototype.setItem = function (key, value) {
      if (this !== window.localStorage || guardActive) {
        return originalSetItem.call(this, key, value);
      }

      const target = VOUCHER_TARGET_KEYS[key];
      if (!target || typeof value !== 'string') {
        return originalSetItem.call(this, key, value);
      }

      guardActive = true;
      try {
        const parsed = JSON.parse(value);
        if (!Array.isArray(parsed)) {
          return originalSetItem.call(this, key, value);
        }
        const stamped = stampArrayEntries(parsed, target.masterHead, target.subhead, this);
        return originalSetItem.call(this, key, JSON.stringify(stamped));
      } catch {
        return originalSetItem.call(this, key, value);
      } finally {
        guardActive = false;
      }
    };
  }

  window.amrVoucher = {
    isAccountMasterHead,
    issueVoucherForEntry,
    stampArrayEntries,
    toLocalISODate
  };

  installInterceptor();
})();


// ============================================================================
// AMR MANAGEMENT SYSTEM - COMPLETE DAILY EXPENSE MODULE
// ============================================================================
(function () {
  if (window.__amrDailyExpenseCleanLoaded) return;
  window.__amrDailyExpenseCleanLoaded = true;

  const STORAGE_KEY = 'amr_daily_expense_records';
  const LEDGER_KEY = 'amr_general_ledger';
  const VIEW_ID = 'daily-expense-view';

  let stagedRows = [];

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getExpenseView() {
    return document.getElementById(VIEW_ID);
  }

  function todayISO() {
    return new Date().toISOString().split('T')[0];
  }

  function loadRecords() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      window.dailyExpenseRecords = Array.isArray(raw) ? raw : [];
    } catch {
      window.dailyExpenseRecords = [];
    }
    return window.dailyExpenseRecords;
  }

  function syncExpensesToGeneralLedger(records) {
    try {
      const existingLedger = JSON.parse(localStorage.getItem(LEDGER_KEY) || '[]');
      const ledgerList = Array.isArray(existingLedger) ? existingLedger : [];
      const nonExpenseEntries = ledgerList.filter((item) => item?.source !== 'Daily Expense');
      const prevByRef = new Map(
        ledgerList
          .filter((item) => item?.source === 'Daily Expense' && item?.referenceId)
          .map((item) => [String(item.referenceId), item])
      );

      const mappedExpenses = records.map((r) => {
        const amt = parseFloat(r.amount) || 0;
        const accName = r.account || r.category || 'Daily Expense';
        const expVoucher = String(r.voucherNo || r.voucherCode || r.voucher || '').trim();
        const prevLed = prevByRef.get(String(r.id));
        const ledId = prevLed?.id || `led_exp_${r.id}`;
        const ledIssued = window.amrVoucher
          ? window.amrVoucher.issueVoucherForEntry({
              masterHead: 'ledger',
              subhead: 'Ledger',
              date: r.date || todayISO(),
              existingId: ledId,
              existingVoucher: prevLed?.voucherNo || prevLed?.voucherCode || ''
            })
          : {
              id: ledId,
              voucherNo: `LED-${String(r.date || todayISO()).replace(/[^0-9]/g, '').slice(0, 8)}-0001`,
              voucherCode: `LED-${String(r.date || todayISO()).replace(/[^0-9]/g, '').slice(0, 8)}-0001`
            };

        return {
          id: ledIssued.id,
          referenceId: r.id,
          date: r.date || todayISO(),
          source: 'Daily Expense',
          subhead: 'Daily Expense',
          sourceVoucher: expVoucher,
          voucherNo: ledIssued.voucherNo,
          voucherCode: ledIssued.voucherCode,
          voucher: ledIssued.voucherCode,
          account: accName,
          description: expVoucher
            ? `[${expVoucher}] ${r.description || r.title || accName}`
            : r.description || r.title || accName,
          debit: amt,
          credit: 0,
          amount: amt
        };
      });

      localStorage.setItem(LEDGER_KEY, JSON.stringify([...mappedExpenses, ...nonExpenseEntries]));
    } catch (err) {
      console.error('Failed syncing expenses to general ledger:', err);
    }
  }

  function saveRecords() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(window.dailyExpenseRecords));
    syncExpensesToGeneralLedger(window.dailyExpenseRecords);

    window.dispatchEvent(
      new CustomEvent('amr_expenses_updated', {
        detail: { records: window.dailyExpenseRecords }
      })
    );
    window.dispatchEvent(new CustomEvent('amr_ledger_updated'));

    if (typeof window.renderLedgerView === 'function') {
      window.renderLedgerView();
    }
  }

  function getAccountHeadNames() {
    const names = [];
    const seenObjects = new WeakSet();

    const isNoiseLabel = (text) => {
      if (!text) return true;
      if (text.length < 2 || text.length > 80) return true;
      if (/^[\d\s.,\-+/()PKR$£€]+$/i.test(text)) return true;
      if (/^\d{4}-\d{2}-\d{2}/.test(text)) return true;
      if (
        /^(?:--|select\b|choose\b|all\b|none\b|action|actions|edit|delete|save|cancel|add\b|view\b|filter|reset|export|print|date|amount|debit|credit|balance|description|remarks|total|subtotal|status|account\s*head|subhead|account\s*name)/i.test(
          text
        )
      ) {
        return true;
      }
      return false;
    };

    const pushName = (val) => {
      if (typeof val !== 'string' && typeof val !== 'number') return;
      const clean = String(val).replace(/\s+/g, ' ').trim();
      if (isNoiseLabel(clean)) return;
      if (!names.some((n) => n.toLowerCase() === clean.toLowerCase())) {
        names.push(clean);
      }
    };

    const extractFromArrayOrObject = (node, depth = 0) => {
      if (!node || depth > 5) return;
      if (typeof node === 'string' || typeof node === 'number') {
        pushName(node);
        return;
      }
      if (Array.isArray(node)) {
        node.forEach((item) => extractFromArrayOrObject(item, depth + 1));
        return;
      }
      if (typeof node === 'object') {
        if (seenObjects.has(node)) return;
        seenObjects.add(node);

        [
          'name',
          'accountName',
          'account_name',
          'accountTitle',
          'account_title',
          'head',
          'accountHead',
          'account_head',
          'subhead',
          'subHead',
          'title',
          'label'
        ].forEach((prop) => {
          if (prop in node && typeof node[prop] !== 'object') {
            pushName(node[prop]);
          }
        });

        ['accounts', 'items', 'data', 'list', 'heads', 'subheads', 'subHeads'].forEach(
          (containerProp) => {
            if (Array.isArray(node[containerProp])) {
              node[containerProp].forEach((child) => extractFromArrayOrObject(child, depth + 1));
            }
          }
        );
      }
    };

    [
      window.amrAccounts,
      window.accountsList,
      window.customAccounts,
      window.accountHeads,
      window.subheadAccounts
    ].forEach((ref) => extractFromArrayOrObject(ref, 0));

    const dedicatedKeys = [
      'amr_accounts_v1',
      'amr_accounts',
      'amr_add_accounts_v1',
      'amr_add_accounts',
      'amr_custom_accounts',
      'amr_accounts_list',
      'amr_accounts_data',
      'amr_account_heads',
      'amr_subhead_accounts'
    ];

    dedicatedKeys.forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) extractFromArrayOrObject(JSON.parse(raw), 0);
      } catch {
        // Ignore malformed JSON
      }
    });

    if (!names.length) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || /ledger|expense|raw_material|bill|payroll|bank/i.test(key)) continue;
          if (/account|subhead|head/i.test(key)) {
            try {
              const parsed = JSON.parse(localStorage.getItem(key) || 'null');
              if (parsed) extractFromArrayOrObject(parsed, 0);
            } catch {
              // Ignore non-JSON values
            }
          }
        }
      } catch {
        // Ignore storage errors
      }
    }

    const addAccContainer =
      document.getElementById('add-accounts-view') ||
      document.querySelector('[data-subhead*="account" i], [id*="add-account" i], [id*="addAccount" i]');

    if (addAccContainer) {
      addAccContainer.querySelectorAll('[data-account-name], [data-account]').forEach((el) => {
        pushName(el.dataset?.accountName || el.getAttribute?.('data-account') || el.textContent);
      });

      addAccContainer.querySelectorAll('table tbody tr').forEach((tr) => {
        const firstCell = tr.cells?.[0]?.textContent?.trim();
        if (firstCell) pushName(firstCell);
      });
    }

    return names;
  }

  function populateSelectOptions(selectEl, heads, placeholderText) {
    if (!selectEl) return;
    const prevVal = selectEl.value;

    selectEl.innerHTML =
      `<option value="">${escapeHtml(placeholderText)}</option>` +
      heads
        .map((head) => `<option value="${escapeHtml(head)}">${escapeHtml(head)}</option>`)
        .join('');

    if (prevVal && heads.some((h) => h.toLowerCase() === prevVal.toLowerCase())) {
      const matched = heads.find((h) => h.toLowerCase() === prevVal.toLowerCase());
      selectEl.value = matched || '';
    } else {
      selectEl.value = '';
    }
  }

  window.syncExpenseAccountHeads = function () {
    const heads = getAccountHeadNames();
    populateSelectOptions(
      document.getElementById('inlineExpenseAccount'),
      heads,
      '-- Select Account Head --'
    );
    populateSelectOptions(
      document.getElementById('modalExpenseCategory'),
      heads,
      '-- Select Account Head --'
    );
    populateSelectOptions(
      document.getElementById('editExpenseCategory'),
      heads,
      '-- Select Account Head --'
    );
  };

  function updateStagedTotal() {
    const totalEl = document.getElementById('inlineStagedTotalDisplay');
    const total = stagedRows.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
    if (totalEl) {
      totalEl.textContent = total.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }
  }

  function renderStagedRows() {
    const tbody = document.getElementById('inlineStagedRowsBody');
    if (!tbody) return;

    if (!stagedRows.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" style="padding: 14px; text-align: center; color: #64748b;">No expense entries staged yet.</td>
        </tr>`;
      updateStagedTotal();
      return;
    }

    tbody.innerHTML = stagedRows
      .map(
        (row, index) => `
        <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
          <td style="padding: 8px; color: #818cf8; font-weight: 500;">${escapeHtml(row.account)}</td>
          <td style="padding: 8px; color: #e2e8f0;">${escapeHtml(row.description)}</td>
          <td style="padding: 8px; color: #4ade80; text-align: right; font-weight: 600;">${Number(row.amount).toFixed(2)}</td>
          <td style="padding: 8px; text-align: right;">
            <button type="button" data-remove-staged="${index}" style="background: #ef4444; color: #fff; border: none; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-size: 11px;">Remove</button>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-remove-staged]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.removeStaged);
        if (!Number.isNaN(idx) && idx >= 0 && idx < stagedRows.length) {
          stagedRows.splice(idx, 1);
          renderStagedRows();
        }
      });
    });

    updateStagedTotal();
  }

  function handleAddStagedRow() {
    const dateInput = document.getElementById('inlineExpenseDate');
    const accountSelect = document.getElementById('inlineExpenseAccount');
    const descInput = document.getElementById('inlineExpenseDesc');
    const amountInput = document.getElementById('inlineExpenseAmount');

    const date = dateInput?.value || todayISO();
    const account = accountSelect?.value.trim() || '';
    const description = descInput?.value.trim() || '';
    const amount = parseFloat(amountInput?.value);

    if (!account) {
      alert('Please select an Account Head.');
      accountSelect?.focus();
      return;
    }

    if (!description) {
      alert('Please enter a description.');
      descInput?.focus();
      return;
    }

    if (Number.isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount greater than 0.');
      amountInput?.focus();
      return;
    }

    const issued = window.amrVoucher
      ? window.amrVoucher.issueVoucherForEntry({
          masterHead: 'expense',
          subhead: 'Daily Expense',
          date
        })
      : {
          id: 'exp_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
          voucherNo: '',
          voucherCode: ''
        };

    stagedRows.push({
      id: issued.id,
      voucherNo: issued.voucherNo,
      voucherCode: issued.voucherCode,
      voucher: issued.voucherCode,
      date,
      account,
      category: account,
      title: description,
      description,
      amount
    });

    if (descInput) descInput.value = '';
    if (amountInput) amountInput.value = '';
    renderStagedRows();
    descInput?.focus();
  }

  function toggleSaveContainer() {
    const checkbox = document.getElementById('showSaveExpenseCheckbox');
    const container = document.getElementById('saveExpenseContainer');
    if (!checkbox || !container) return;
    container.style.display = checkbox.checked ? 'flex' : 'none';
  }

  function handleSaveAllStagedRows() {
    if (!stagedRows.length) {
      alert('No staged expense entries to save.');
      return;
    }

    const existing = loadRecords();
    const newEntries = stagedRows.map((row) => {
      const issued = window.amrVoucher
        ? window.amrVoucher.issueVoucherForEntry({
            masterHead: 'expense',
            subhead: 'Daily Expense',
            date: row.date || todayISO(),
            existingId: row.id,
            existingVoucher: row.voucherNo || row.voucherCode || row.voucher || ''
          })
        : {
            id: row.id,
            voucherNo: row.voucherNo || '',
            voucherCode: row.voucherCode || ''
          };

      return {
        id: issued.id,
        voucherNo: issued.voucherNo,
        voucherCode: issued.voucherCode,
        voucher: issued.voucherCode,
        date: row.date || todayISO(),
        title: row.description,
        description: row.description,
        category: row.account,
        account: row.account,
        paidTo: '-',
        paymentMode: 'Cash',
        amount: Number(row.amount) || 0,
        receiptImage: '',
        comment: ''
      };
    });

    window.dailyExpenseRecords = [...newEntries, ...existing];
    saveRecords();

    stagedRows = [];
    renderStagedRows();

    const checkbox = document.getElementById('showSaveExpenseCheckbox');
    if (checkbox) {
      checkbox.checked = false;
      toggleSaveContainer();
    }

    alert(`Saved ${newEntries.length} expense entry(s) to account ledgers.`);
  }

  window.renderDailyExpenseView = function () {
    window.syncExpenseAccountHeads();
    renderStagedRows();
    toggleSaveContainer();
  };

  ['amr_accounts_updated', 'accounts_updated', 'storage'].forEach((evtName) => {
    window.addEventListener(evtName, () => {
      window.syncExpenseAccountHeads();
    });
  });

  document.addEventListener('focusin', (e) => {
    if (
      e.target &&
      (e.target.id === 'inlineExpenseAccount' ||
        e.target.id === 'modalExpenseCategory' ||
        e.target.id === 'editExpenseCategory')
    ) {
      window.syncExpenseAccountHeads();
    }
  });

  function initDailyExpenseView() {
    const view = getExpenseView();
    loadRecords();

    const dateInput = document.getElementById('inlineExpenseDate');
    if (dateInput && !dateInput.value) {
      dateInput.value = todayISO();
    }

    window.syncExpenseAccountHeads();
    renderStagedRows();
    toggleSaveContainer();

    const addBtn = document.getElementById('inlineAddExpenseRowBtn');
    if (addBtn && addBtn.dataset.bound !== 'true') {
      addBtn.dataset.bound = 'true';
      addBtn.addEventListener('click', handleAddStagedRow);
    }

    const checkbox = document.getElementById('showSaveExpenseCheckbox');
    if (checkbox && checkbox.dataset.bound !== 'true') {
      checkbox.dataset.bound = 'true';
      checkbox.addEventListener('change', toggleSaveContainer);
    }

    const saveBtn = document.getElementById('inlineSaveAllBtn');
    if (saveBtn && saveBtn.dataset.bound !== 'true') {
      saveBtn.dataset.bound = 'true';
      saveBtn.addEventListener('click', handleSaveAllStagedRows);
    }

    if (view && view.dataset.accountSyncObserver !== 'true') {
      view.dataset.accountSyncObserver = 'true';
      const observer = new MutationObserver(() => {
        if (view.style.display !== 'none' && view.classList.contains('active')) {
          window.syncExpenseAccountHeads();
        }
      });
      observer.observe(view, { attributes: true, attributeFilter: ['class', 'style'] });
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initDailyExpenseView);
  } else {
    initDailyExpenseView();
  }
})();


// ============================================================================
// AMR MANAGEMENT SYSTEM - RECORD FILES & 12-MONTH ARCHIVE MODULE
// ============================================================================
(function () {
  if (!localStorage.getItem('amr_archive_files')) {
    const defaultFile = [{
      id: 'file_1',
      title: 'Main Utility & Tax Archive 2026',
      description: 'Central file for electricity, gas, and tax slips.',
      createdAt: new Date().toISOString().split('T')[0],
      splitters: [
        {
          id: 'split_1',
          name: 'Electricity Bills',
          months: {
            'January': { status: 'Uploaded', fileName: 'jan_elec.pdf', fileData: '' },
            'February': { status: 'Pending', fileName: '', fileData: '' },
            'March': { status: 'Pending', fileName: '', fileData: '' },
            'April': { status: 'Pending', fileName: '', fileData: '' },
            'May': { status: 'Pending', fileName: '', fileData: '' },
            'June': { status: 'Pending', fileName: '', fileData: '' },
            'July': { status: 'Pending', fileName: '', fileData: '' },
            'August': { status: 'Pending', fileName: '', fileData: '' },
            'September': { status: 'Pending', fileName: '', fileData: '' },
            'October': { status: 'Pending', fileName: '', fileData: '' },
            'November': { status: 'Pending', fileName: '', fileData: '' },
            'December': { status: 'Pending', fileName: '', fileData: '' }
          }
        }
      ]
    }];
    localStorage.setItem('amr_archive_files', JSON.stringify(defaultFile));
  }

  window.archiveFiles = JSON.parse(localStorage.getItem('amr_archive_files')) || [];
  window.activeFileId = null;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  function escapeArchiveHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.renderFilesGrid = function () {
    const grid = document.getElementById('filesContainerGrid');
    if (!grid) return;

    const searchQuery = (document.getElementById('fileSearchInput')?.value || '').toLowerCase();

    const filtered = window.archiveFiles.filter(f => {
      return (
        String(f.title || '').toLowerCase().includes(searchQuery) ||
        String(f.description || '').toLowerCase().includes(searchQuery)
      );
    });

    grid.innerHTML = '';
    if (filtered.length === 0) {
      grid.innerHTML =
        '<div style="grid-column: 1/-1; text-align: center; color: #64748b; padding: 30px;">No files found matching your search.</div>';
      return;
    }

    filtered.forEach(file => {
      const splittersCount = file.splitters ? file.splitters.length : 0;
      grid.innerHTML += `
        <div style="background: #1e293b; padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
              <h3 style="color: #fff; font-size: 16px; margin: 0; font-weight: 600;">${escapeArchiveHtml(file.title)}</h3>
              <button type="button" onclick="deleteArchiveFile('${escapeArchiveHtml(file.id)}')" style="background: transparent; border: none; color: #ef4444; cursor: pointer; font-size: 14px;" title="Delete File">🗑️</button>
            </div>
            <p style="color: #94a3b8; font-size: 13px; margin: 0 0 15px; line-height: 1.4;">${escapeArchiveHtml(file.description)}</p>
          </div>
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #cbd5e1; margin-bottom: 15px; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 10px;">
              <span>Splitters: <strong>${splittersCount}</strong></span>
              <span>Created: ${escapeArchiveHtml(file.createdAt)}</span>
            </div>
            <button type="button" onclick="openFileDetails('${escapeArchiveHtml(file.id)}')" style="width: 100%; background: #4f46e5; color: white; border: none; padding: 8px; border-radius: 4px; cursor: pointer; font-weight: 500; font-size: 13px;">Manage Splitters & Records</button>
          </div>
        </div>
      `;
    });
  };

  window.deleteArchiveFile = function (fileId) {
    if (confirm('Are you sure you want to delete this entire file and all its 12-month records?')) {
      window.archiveFiles = window.archiveFiles.filter(f => f.id !== fileId);
      localStorage.setItem('amr_archive_files', JSON.stringify(window.archiveFiles));
      if (window.activeFileId === fileId) {
        const panel = document.getElementById('fileDetailPanel');
        if (panel) panel.style.display = 'none';
        window.activeFileId = null;
      }
      window.renderFilesGrid();
    }
  };

  window.openFileDetails = function (fileId) {
    window.activeFileId = fileId;
    const file = window.archiveFiles.find(f => f.id === fileId);
    if (!file) return;

    const detailPanel = document.getElementById('fileDetailPanel');
    if (detailPanel) detailPanel.style.display = 'block';

    const titleEl = document.getElementById('activeFileTitle');
    const metaEl = document.getElementById('activeFileMeta');
    if (titleEl) titleEl.textContent = file.title;
    if (metaEl) metaEl.textContent = file.description;

    window.renderSplittersView();
    if (detailPanel) detailPanel.scrollIntoView({ behavior: 'smooth' });
  };

  window.renderSplittersView = function () {
    const container = document.getElementById('splittersListContainer');
    if (!container || !window.activeFileId) return;

    const file = window.archiveFiles.find(f => f.id === window.activeFileId);
    if (!file || !file.splitters || file.splitters.length === 0) {
      container.innerHTML =
        '<div style="text-align: center; color: #64748b; padding: 20px;">No splitters added yet. Add custom splitters above (e.g. Electricity, PTCL, Gas).</div>';
      return;
    }

    container.innerHTML = '';
    file.splitters.forEach((splitter, sIndex) => {
      let monthsHtml = '';
      monthNames.forEach(month => {
        const record = (splitter.months && splitter.months[month]) || { status: 'Pending', fileName: '', fileData: '' };
        const isUploaded = record.status === 'Uploaded';
        const badgeColor = isUploaded ? '#4ade80' : '#94a3b8';
        const badgeBg = isUploaded ? 'rgba(74, 222, 128, 0.1)' : 'rgba(255,255,255,0.05)';

        monthsHtml += `
          <div style="background: #0f172a; padding: 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; justify-content: space-between; gap: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-weight: 600; color: #fff; font-size: 13px;">${escapeArchiveHtml(month)}</span>
              <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; color: ${badgeColor}; background: ${badgeBg};">${escapeArchiveHtml(record.status)}</span>
            </div>
            <div style="font-size: 11px; color: #94a3b8; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeArchiveHtml(record.fileName || 'No file')}">
              ${escapeArchiveHtml(record.fileName || 'No scan attached')}
            </div>
            <div style="display: flex; gap: 5px; align-items: center; margin-top: auto;">
              <label style="flex: 1; background: #334155; color: #fff; text-align: center; padding: 4px 6px; border-radius: 4px; font-size: 11px; cursor: pointer;">
                📁 Upload <input type="file" onchange="uploadMonthRecord('${escapeArchiveHtml(splitter.id)}', '${escapeArchiveHtml(month)}', this)" style="display: none;" />
              </label>
              ${isUploaded && record.fileData ? `<a href="${record.fileData}" download="${escapeArchiveHtml(record.fileName)}" style="background: #0284c7; color: #fff; padding: 4px 6px; border-radius: 4px; text-decoration: none; font-size: 11px;" title="Download Scan">⬇️</a>` : ''}
            </div>
          </div>
        `;
      });

      container.innerHTML += `
        <div style="background: #1e293b; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 15px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
            <h4 style="color: #818cf8; font-size: 16px; margin: 0;">Splitter #${sIndex + 1}: ${escapeArchiveHtml(splitter.name)}</h4>
            <button type="button" onclick="deleteSplitter('${escapeArchiveHtml(splitter.id)}')" style="background: #ef4444; color: white; border: none; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 11px;">Delete Splitter</button>
          </div>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(135px, 1fr)); gap: 10px;">
            ${monthsHtml}
          </div>
        </div>
      `;
    });
  };

  window.deleteSplitter = function (splitterId) {
    if (confirm('Are you sure you want to delete this splitter and its 12-month records?')) {
      const file = window.archiveFiles.find(f => f.id === window.activeFileId);
      if (file) {
        file.splitters = file.splitters.filter(s => s.id !== splitterId);
        localStorage.setItem('amr_archive_files', JSON.stringify(window.archiveFiles));
        window.renderSplittersView();
      }
    }
  };

  window.uploadMonthRecord = function (splitterId, monthName, inputEl) {
    if (!inputEl.files || !inputEl.files[0]) return;
    const fileObj = inputEl.files[0];

    const reader = new FileReader();
    reader.onload = function (event) {
      const file = window.archiveFiles.find(f => f.id === window.activeFileId);
      if (!file) return;

      const splitter = file.splitters.find(s => s.id === splitterId);
      if (!splitter) return;

      splitter.months[monthName] = {
        status: 'Uploaded',
        fileName: fileObj.name,
        fileData: event.target.result
      };

      localStorage.setItem('amr_archive_files', JSON.stringify(window.archiveFiles));
      window.renderSplittersView();
      alert(`Scanned record for ${monthName} successfully uploaded!`);
    };
    reader.readAsDataURL(fileObj);
  };

  function initArchiveModule() {
    const createFileForm = document.getElementById('createFileForm');
    if (createFileForm && createFileForm.dataset.bound !== 'true') {
      createFileForm.dataset.bound = 'true';
      createFileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('modalFileTitle')?.value.trim();
        const description = document.getElementById('modalFileDesc')?.value.trim();

        if (!title) return;

        const newFile = {
          id: 'file_' + Date.now(),
          title,
          description: description || '-',
          createdAt: new Date().toISOString().split('T')[0],
          splitters: []
        };

        window.archiveFiles.push(newFile);
        localStorage.setItem('amr_archive_files', JSON.stringify(window.archiveFiles));

        createFileForm.reset();
        const modal = document.getElementById('createFileModal');
        if (modal) modal.style.display = 'none';
        window.renderFilesGrid();
        alert('New archive file created successfully!');
      });
    }

    const fileSearchInput = document.getElementById('fileSearchInput');
    if (fileSearchInput && fileSearchInput.dataset.bound !== 'true') {
      fileSearchInput.dataset.bound = 'true';
      fileSearchInput.addEventListener('input', window.renderFilesGrid);
    }

    window.renderFilesGrid();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('.open-create-file-modal')) {
      const modal = document.getElementById('createFileModal');
      if (modal) modal.style.display = 'flex';
    }
    if (e.target.id === 'closeCreateFileModalBtn' || e.target.closest('#closeCreateFileModalBtn')) {
      const modal = document.getElementById('createFileModal');
      if (modal) modal.style.display = 'none';
    }
    if (e.target.id === 'closeFileDetailBtn') {
      const detailPanel = document.getElementById('fileDetailPanel');
      if (detailPanel) detailPanel.style.display = 'none';
      window.activeFileId = null;
    }
    if (e.target.id === 'addSplitterBtn' || e.target.closest('#addSplitterBtn')) {
      const input = document.getElementById('newSplitterNameInput');
      if (!input || !window.activeFileId) return;
      const splitterName = input.value.trim();

      if (!splitterName) {
        alert('Please enter a splitter name.');
        return;
      }

      const file = window.archiveFiles.find(f => f.id === window.activeFileId);
      if (!file) return;

      if (!file.splitters) file.splitters = [];

      const monthsObj = {};
      monthNames.forEach(m => {
        monthsObj[m] = { status: 'Pending', fileName: '', fileData: '' };
      });

      file.splitters.push({
        id: 'split_' + Date.now(),
        name: splitterName,
        months: monthsObj
      });

      localStorage.setItem('amr_archive_files', JSON.stringify(window.archiveFiles));
      input.value = '';
      window.renderSplittersView();
    }
  });

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initArchiveModule);
  } else {
    initArchiveModule();
  }
})();


// ============================================================================
// AMR MANAGEMENT SYSTEM - COMPLETE HR, ATTENDANCE, LOANS & SALARY MODULE
// ============================================================================
(() => {
  if (window.__amrHrModuleV2Loaded) return;
  window.__amrHrModuleV2Loaded = true;

  const DEPT_KEY = 'amr_hr_departments_v1';
  const EMP_KEY = 'amr_hr_employees_v1';
  const ATT_KEY = 'amr_hr_attendance_locked_v1';
  const LOAN_KEY = 'amr_hr_loans_v1';
  const LOAN_LEDGER_KEY = 'amr_hr_loan_ledger_v1';
  const ADV_LOAN_ACC_KEY = 'amr_hr_advance_loan_account_v1';
  const LEAVE_KEY = 'amr_hr_paid_leaves_v1';
  const SAL_ADJ_KEY = 'amr_hr_salary_adjustments_v1';
  const SAL_LOCK_KEY = 'amr_hr_locked_salaries_v1';
  const SAL_LEDGER_KEY = 'amr_hr_salary_ledger_v1';
  const EXPENSE_KEY = 'amr_hr_expenses_v1';
  const DAILY_EXPENSE_KEY = 'amr_daily_expense_records';

  let pendingCnicFrontDataUrl = '';
  let pendingCnicBackDataUrl = '';

  const toLocalDate = (val) => {
    if (!val) return '';
    if (window.amrVoucher && typeof window.amrVoucher.toLocalISODate === 'function') {
      return window.amrVoucher.toLocalISODate(val);
    }
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return '';
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const todayISO = () => toLocalDate(new Date());
  const currentMonthYM = () => todayISO().slice(0, 7);
  const activeSalaryMonthKey = () =>
    document.getElementById('salLockMonthInput')?.value || currentMonthYM();

  const readArray = (key) => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  };

  const readMap = (key) => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch {
      return {};
    }
  };

  const writeStore = (key, value) => {
    localStorage.setItem(key, JSON.stringify(value));
  };

  const toNum = (val, fallback = 0) => {
    if (typeof val === 'number') return Number.isFinite(val) ? val : fallback;
    const cleaned = parseFloat(String(val ?? '').replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(cleaned) ? cleaned : fallback;
  };

  const formatSignedAmount = (val) => {
    const n = toNum(val, 0);
    if (n < 0) return `-${Math.abs(n).toFixed(2)}`;
    return n.toFixed(2);
  };

  const escapeHtml = (str = '') =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function notifyStoreChange(eventName, detail = {}) {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
  }

  function openPrintWindow(title, bodyHtml, width = 800, height = 600) {
    const win = window.open('', '_blank', `width=${width},height=${height}`);
    if (!win) return;
    win.document.write(`
      <html><head><title>${escapeHtml(title)}</title>
      <style>
        body{font-family:Arial,sans-serif;padding:24px;color:#111;}
        table{width:100%;border-collapse:collapse;margin-top:16px;}
        th,td{border:1px solid #ccc;padding:9px;text-align:left;font-size:12px;}
        img{max-width:60px;max-height:40px;object-fit:cover;}
      </style>
      </head><body>
      ${bodyHtml}
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  }

  function readFileAsDataUrl(fileInput, callback) {
    const file = fileInput?.files?.[0];
    if (!file) {
      callback('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => callback(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => callback('');
    reader.readAsDataURL(file);
  }

  function applyPanelVisibility(viewId) {
    if (!viewId) return;
    const normalizedId = String(viewId).startsWith('#') ? String(viewId).slice(1) : String(viewId);
    const panels = document.querySelectorAll('.view-panel');
    if (!panels.length) return;
    const target = document.getElementById(normalizedId);
    if (!target) return;

    panels.forEach((panel) => {
      const active = panel.id === normalizedId;
      panel.classList.toggle('active', active);
      panel.style.display = active ? 'block' : 'none';
    });
  }

  const prevSwitchView = window.switchView;
  window.switchView = function (targetId) {
    if (!targetId) return;
    const normalizedId = String(targetId).startsWith('#') ? String(targetId).slice(1) : String(targetId);
    applyPanelVisibility(normalizedId);
    if (typeof prevSwitchView === 'function') prevSwitchView(normalizedId);
    if (normalizedId === 'daily-expense-view' && typeof window.renderDailyExpenseView === 'function') {
      window.renderDailyExpenseView();
    }
    refreshAllHRViews();
  };

  function bindViewNavigation() {
    document.querySelectorAll('[data-view], [data-target], a[href^="#"]').forEach((el) => {
      if (el.dataset.hrNavBound === 'true') return;
      el.dataset.hrNavBound = 'true';
      el.addEventListener('click', (e) => {
        const rawTarget =
          el.dataset.view ||
          el.dataset.target ||
          (el.getAttribute('href') ? el.getAttribute('href').slice(1) : '');
        if (!rawTarget) return;
        const candidateId = rawTarget.endsWith('-view') ? rawTarget : `${rawTarget}-view`;
        const panel = document.getElementById(rawTarget) || document.getElementById(candidateId);
        if (panel && panel.classList.contains('view-panel')) {
          if (el.tagName === 'A') e.preventDefault();
          window.switchView(panel.id);
        }
      });
    });

    const attListBtn = document.getElementById('hrGoAttendanceListBtn');
    if (attListBtn && attListBtn.dataset.hrAttNavBound !== 'true') {
      attListBtn.dataset.hrAttNavBound = 'true';
      attListBtn.addEventListener('click', () => window.switchView('Attendence-list-view'));
    }
  }

  // =========================================================================
  // 1. DEPARTMENTS
  // =========================================================================

  function getDepartments() {
    const saved = readArray(DEPT_KEY);
    const fromEmployees = readArray(EMP_KEY)
      .map((emp) => (emp?.department || '').trim())
      .filter(Boolean);
    const merged = [...saved];
    fromEmployees.forEach((dept) => {
      if (!merged.some((d) => String(d).trim().toLowerCase() === dept.toLowerCase())) {
        merged.push(dept);
      }
    });
    return merged;
  }

  function renameDepartmentEverywhere(oldName, newName) {
    const cleanOld = String(oldName || '').trim();
    const cleanNew = String(newName || '').trim();
    if (!cleanOld || !cleanNew || cleanOld.toLowerCase() === cleanNew.toLowerCase()) return;

    const savedDepts = readArray(DEPT_KEY).map((d) =>
      String(d).trim().toLowerCase() === cleanOld.toLowerCase() ? cleanNew : d
    );
    if (!savedDepts.some((d) => String(d).trim().toLowerCase() === cleanNew.toLowerCase())) {
      savedDepts.push(cleanNew);
    }
    writeStore(DEPT_KEY, savedDepts);

    const updateDept = (items) =>
      items.map((item) =>
        item &&
        typeof item === 'object' &&
        String(item.department || '').trim().toLowerCase() === cleanOld.toLowerCase()
          ? { ...item, department: cleanNew }
          : item
      );

    [EMP_KEY, ATT_KEY, LOAN_KEY, LOAN_LEDGER_KEY, ADV_LOAN_ACC_KEY, SAL_LEDGER_KEY].forEach((k) =>
      writeStore(k, updateDept(readArray(k)))
    );
  }

  function editDepartmentName(oldName) {
    const currentName = String(oldName || '').trim();
    if (!currentName) return;
    const updatedRaw = prompt('Edit Department Name:', currentName);
    if (updatedRaw === null) return;
    const updatedName = updatedRaw.trim();
    if (!updatedName) return alert('Department name cannot be empty.');
    if (updatedName.toLowerCase() === currentName.toLowerCase()) return;
    if (getDepartments().some((d) => String(d).toLowerCase() === updatedName.toLowerCase())) {
      return alert('Another department with this name already exists.');
    }
    renameDepartmentEverywhere(currentName, updatedName);
    refreshAllHRViews();
  }

  function renderDepartmentsUI() {
    const depts = getDepartments();
    const listEl = document.getElementById('hrDepartmentsList');
    if (listEl) {
      listEl.innerHTML = depts.length
        ? depts
            .map(
              (dept) => `
              <span style="display:inline-flex;align-items:center;gap:8px;background:#0f172a;border:1px solid rgba(255,255,255,0.16);padding:6px 12px;border-radius:999px;font-size:12px;color:#e2e8f0;">
                <span>${escapeHtml(dept)}</span>
                <button type="button" data-edit-dept="${escapeHtml(dept)}" style="background:#2563eb;color:#fff;border:none;padding:2px 8px;border-radius:999px;cursor:pointer;font-size:11px;">Edit</button>
              </span>`
            )
            .join('')
        : `<span style="font-size:12px;color:#94a3b8;">No active departments yet.</span>`;

      listEl.querySelectorAll('[data-edit-dept]').forEach((btn) => {
        btn.addEventListener('click', () => editDepartmentName(btn.dataset.editDept));
      });
    }

    document.querySelectorAll('.hr-dept-select').forEach((select) => {
      const includeAll = select.dataset.includeAll === 'true';
      const isEmployeeFormSelect = select.id === 'empFormDeptSelect';
      const prevVal = select.value;
      const optionsList = [...depts];
      if (isEmployeeFormSelect && !optionsList.includes('General')) optionsList.unshift('General');
      const firstOption = includeAll
        ? `<option value="all">All Departments</option>`
        : `<option value="">-- Select Department --</option>`;
      select.innerHTML =
        firstOption +
        optionsList.map((dept) => `<option value="${escapeHtml(dept)}">${escapeHtml(dept)}</option>`).join('');
      if (prevVal && (optionsList.includes(prevVal) || (includeAll && prevVal === 'all'))) {
        select.value = prevVal;
      } else if (isEmployeeFormSelect) {
        select.value = optionsList[0] || 'General';
      } else {
        select.value = includeAll ? 'all' : '';
      }
    });
  }

  function handleAddDepartment(e) {
    e.preventDefault();
    const input = document.getElementById('hrNewDeptInput');
    const deptName = input?.value.trim() || '';
    if (!deptName) return;
    const currentSaved = readArray(DEPT_KEY);
    if (currentSaved.some((d) => String(d).toLowerCase() === deptName.toLowerCase())) {
      return alert('This department already exists.');
    }
    currentSaved.push(deptName);
    writeStore(DEPT_KEY, currentSaved);
    input.value = '';
    refreshAllHRViews();
  }

  function bindDepartmentEvents() {
    const form = document.getElementById('hrAddDepartmentForm');
    if (form && form.dataset.hrDeptBound !== 'true') {
      form.dataset.hrDeptBound = 'true';
      form.addEventListener('submit', handleAddDepartment);
    }
  }

  // =========================================================================
  // 2. EMPLOYEES
  // =========================================================================

  function getEmployees() {
    return readArray(EMP_KEY).filter((emp) => emp && typeof emp === 'object');
  }

  function getFilteredEmployees() {
    const search = (document.getElementById('empSearchInput')?.value || '').trim().toLowerCase();
    const deptFilter = (document.getElementById('empDeptFilter')?.value || 'all').trim();
    const dateFrom = toLocalDate(document.getElementById('empDateFrom')?.value || '');
    const dateTo = toLocalDate(document.getElementById('empDateTo')?.value || '');

    return getEmployees().filter((emp) => {
      const empDept = String(emp.department || '').trim();
      if (deptFilter.toLowerCase() !== 'all' && empDept.toLowerCase() !== deptFilter.toLowerCase()) {
        return false;
      }
      const joinISO = toLocalDate(emp.joiningDate);
      if (dateFrom && joinISO && joinISO < dateFrom) return false;
      if (dateTo && joinISO && joinISO > dateTo) return false;
      if (search) {
        const hay = `${emp.code || ''} ${emp.name || ''} ${emp.fatherName || ''} ${emp.designation || ''} ${empDept} ${emp.phone || ''} ${emp.cnic || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  }

  function resetCnicPreviews() {
    pendingCnicFrontDataUrl = '';
    pendingCnicBackDataUrl = '';
    ['empCnicFrontInput', 'empCnicBackInput'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    ['empCnicFrontPreview', 'empCnicBackPreview'].forEach((id) => {
      const img = document.getElementById(id);
      if (img) {
        img.src = '';
        img.style.display = 'none';
      }
    });
  }

  function openAddEmployeeModal() {
    renderDepartmentsUI();
    resetCnicPreviews();
    const modal = document.getElementById('addEmployeeModal');
    const joiningInput = document.getElementById('empJoiningInput');
    if (joiningInput && !joiningInput.value) joiningInput.value = todayISO();
    if (modal) modal.style.display = 'flex';
  }

  function closeAddEmployeeModal() {
    const modal = document.getElementById('addEmployeeModal');
    if (modal) modal.style.display = 'none';
    document.getElementById('hrAddEmployeeForm')?.reset();
    resetCnicPreviews();
  }

  function handleAddEmployee(e) {
    e.preventDefault();
    const code = document.getElementById('empCodeInput')?.value.trim();
    const department = document.getElementById('empFormDeptSelect')?.value.trim() || 'General';
    const name = document.getElementById('empNameInput')?.value.trim();
    const fatherName = document.getElementById('empFatherInput')?.value.trim() || '-';
    const designation = document.getElementById('empDesignationInput')?.value.trim();
    const salary = toNum(document.getElementById('empSalaryInput')?.value, 0);
    const joiningDate = toLocalDate(document.getElementById('empJoiningInput')?.value) || todayISO();
    const phone = document.getElementById('empPhoneInput')?.value.trim() || '-';
    const cnic = document.getElementById('empCnicInput')?.value.trim() || '-';

    if (!code || !department || !name || !designation) {
      return alert('Please fill Employee Code, Department, Full Name, and Designation.');
    }

    const employees = getEmployees();
    if (employees.some((emp) => String(emp.code || '').toLowerCase() === code.toLowerCase())) {
      return alert('An employee with this code already exists.');
    }

    employees.push({
      id: `EMP_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code,
      name,
      fatherName,
      designation,
      department,
      salary,
      joiningDate,
      phone,
      cnic,
      cnicFront: pendingCnicFrontDataUrl || '',
      cnicBack: pendingCnicBackDataUrl || ''
    });

    writeStore(EMP_KEY, employees);
    closeAddEmployeeModal();
    refreshAllHRViews();
  }

  function renderCnicPairCell(emp) {
    const frontHtml = emp.cnicFront
      ? `<a href="${emp.cnicFront}" target="_blank" rel="noopener noreferrer"><img src="${emp.cnicFront}" alt="CNIC Front" style="width:44px;height:28px;object-fit:cover;border-radius:4px;border:1px solid rgba(255,255,255,0.2);"></a>`
      : `<span style="color:#64748b;font-size:11px;">No Front</span>`;
    const backHtml = emp.cnicBack
      ? `<a href="${emp.cnicBack}" target="_blank" rel="noopener noreferrer"><img src="${emp.cnicBack}" alt="CNIC Back" style="width:44px;height:28px;object-fit:cover;border-radius:4px;border:1px solid rgba(255,255,255,0.2);"></a>`
      : `<span style="color:#64748b;font-size:11px;">No Back</span>`;
    return `<div style="display:flex;align-items:center;gap:6px;">${frontHtml}${backHtml}</div>`;
  }

  function syncSingleEmployeeLookup() {
    const select = document.getElementById('singleEmployeeSelect');
    const card = document.getElementById('singleEmployeeCard');
    if (!select || !card) return;

    const query = (document.getElementById('singleEmployeeSearchInput')?.value || '').trim().toLowerCase();
    const allEmployees = getEmployees();
    const matches = allEmployees.filter((emp) => {
      if (!query) return true;
      return `${emp.code || ''} ${emp.name || ''} ${emp.cnic || ''} ${emp.phone || ''} ${emp.department || ''}`.toLowerCase().includes(query);
    });

    const prevCode = select.value;
    select.innerHTML =
      `<option value="">-- Select an Employee --</option>` +
      matches
        .map(
          (emp) =>
            `<option value="${escapeHtml(emp.code)}">${escapeHtml(emp.code)} - ${escapeHtml(emp.name)} (${escapeHtml(emp.department)})</option>`
        )
        .join('');
    if (prevCode && matches.some((m) => m.code === prevCode)) select.value = prevCode;

    const selectedEmp = allEmployees.find((emp) => emp.code === select.value);
    if (!selectedEmp) {
      card.style.display = 'none';
      card.innerHTML = '';
      return;
    }

    card.style.display = 'block';
    card.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;font-size:13px;margin-bottom:12px;">
        <div><span style="color:#94a3b8;display:block;font-size:11px;">Code</span><strong>${escapeHtml(selectedEmp.code)}</strong></div>
        <div><span style="color:#94a3b8;display:block;font-size:11px;">Name</span><strong>${escapeHtml(selectedEmp.name)}</strong></div>
        <div><span style="color:#94a3b8;display:block;font-size:11px;">Department</span><strong>${escapeHtml(selectedEmp.department)}</strong></div>
        <div><span style="color:#94a3b8;display:block;font-size:11px;">Designation</span><strong>${escapeHtml(selectedEmp.designation)}</strong></div>
        <div><span style="color:#94a3b8;display:block;font-size:11px;">Base Salary</span><strong style="color:#4ade80;">${toNum(selectedEmp.salary).toFixed(2)}</strong></div>
        <div><span style="color:#94a3b8;display:block;font-size:11px;">CNIC</span><strong>${escapeHtml(selectedEmp.cnic)}</strong></div>
      </div>
    `;
  }

  function printSingleEmployee() {
    const code = document.getElementById('singleEmployeeSelect')?.value;
    const emp = getEmployees().find((e) => e.code === code);
    if (!emp) return alert('Please select an employee first.');
    openPrintWindow(
      `Employee Profile - ${emp.code}`,
      `<h2>Employee Profile</h2><table><tr><th>Code</th><td>${escapeHtml(emp.code)}</td></tr><tr><th>Name</th><td>${escapeHtml(emp.name)}</td></tr><tr><th>Department</th><td>${escapeHtml(emp.department)}</td></tr><tr><th>Base Salary</th><td>${toNum(emp.salary).toFixed(2)}</td></tr></table>`,
      700,
      500
    );
  }

  function renderEmployeesTable() {
    const tbody = document.getElementById('employeesTableBody');
    const countEl = document.getElementById('empTotalCount');
    const salEl = document.getElementById('empTotalSalary');
    if (!tbody) return;

    const rows = getFilteredEmployees();
    if (countEl) countEl.textContent = String(rows.length);
    if (salEl) salEl.textContent = rows.reduce((sum, emp) => sum + toNum(emp.salary, 0), 0).toFixed(2);

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="11" style="padding:14px;text-align:center;color:#94a3b8;">No employees found. Click "+ Add Employee" to add staff.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map(
        (emp) => `
        <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
          <td style="padding:10px;">${escapeHtml(emp.code)}</td>
          <td style="padding:10px;">${escapeHtml(emp.name)}</td>
          <td style="padding:10px;">${escapeHtml(emp.fatherName || '-')}</td>
          <td style="padding:10px;">${escapeHtml(emp.designation || '-')}</td>
          <td style="padding:10px;">${escapeHtml(emp.department || '-')}</td>
          <td style="padding:10px;">${toNum(emp.salary).toFixed(2)}</td>
          <td style="padding:10px;">${escapeHtml(toLocalDate(emp.joiningDate) || '-')}</td>
          <td style="padding:10px;">${escapeHtml(emp.phone || '-')}</td>
          <td style="padding:10px;">${escapeHtml(emp.cnic || '-')}</td>
          <td style="padding:10px;">${renderCnicPairCell(emp)}</td>
          <td style="padding:10px;text-align:right;color:#94a3b8;">Active</td>
        </tr>`
      )
      .join('');
  }

  // =========================================================================
  // 3. ATTENDANCE MARKING & SAVED ATTENDANCE LIST
  // =========================================================================

  function getSavedAttendance() {
    return readArray(ATT_KEY);
  }

  function getLockedRecordsForDate(dateStr) {
    const iso = toLocalDate(dateStr);
    if (!iso) return [];
    return getSavedAttendance().filter((rec) => toLocalDate(rec.date) === iso && rec.locked === true);
  }

  function updateAttendanceCounters(statusList) {
    let present = 0,
      absent = 0,
      half = 0;
    statusList.forEach((status) => {
      if (status === 'Present') present += 1;
      else if (status === 'Absent') absent += 1;
      else if (status === 'Half Day') half += 1;
    });
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setVal('attTotalStaffCount', statusList.length);
    setVal('attPresentCount', present);
    setVal('attAbsentCount', absent);
    setVal('attHalfCount', half);
  }

  function renderAttendanceMarkingView() {
    const tbody = document.getElementById('attendanceTableBody');
    const dateInput = document.getElementById('attSelectedDate');
    const saveBtn = document.getElementById('hrSaveAttendanceBtn');
    const banner = document.getElementById('attLockBanner');
    if (!tbody || !dateInput) return;

    const selectedDate = toLocalDate(dateInput.value);
    const deptFilter = document.getElementById('attDeptFilter')?.value || 'all';
    const search = (document.getElementById('attSearchInput')?.value || '').trim().toLowerCase();

    const lockedByCode = new Map(
      getLockedRecordsForDate(selectedDate).map((rec) => [rec.code, rec])
    );

    const employees = getEmployees().filter((emp) => {
      if (deptFilter !== 'all' && String(emp.department || '').toLowerCase() !== deptFilter.toLowerCase()) {
        return false;
      }
      if (search) {
        const hay = `${emp.code || ''} ${emp.name || ''} ${emp.department || ''} ${emp.designation || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const unsavedCount = employees.filter((emp) => !lockedByCode.has(emp.code)).length;
    const allSavedForShown = employees.length > 0 && unsavedCount === 0;

    if (saveBtn) {
      const cannotSave = !selectedDate || !employees.length || unsavedCount === 0;
      saveBtn.disabled = cannotSave;
      saveBtn.style.opacity = cannotSave ? '0.5' : '1';
      saveBtn.textContent = allSavedForShown ? '🔒 Attendance Saved' : `💾 Save Attendance (${unsavedCount})`;
    }

    if (banner) {
      banner.textContent = !selectedDate
        ? 'Select a date to mark or save attendance.'
        : allSavedForShown
        ? `Attendance for ${selectedDate} is saved for all shown staff.`
        : 'Mark Present, Absent, or Half Day and save attendance.';
    }

    if (!employees.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="padding:14px;text-align:center;color:#94a3b8;">No employees found for attendance.</td></tr>`;
      updateAttendanceCounters([]);
      return;
    }

    const statuses = [];
    tbody.innerHTML = employees
      .map((emp) => {
        const lockedRec = lockedByCode.get(emp.code);
        const isEmpLocked = Boolean(lockedRec);
        const status = lockedRec ? lockedRec.status : 'Present';
        const remarks = lockedRec ? lockedRec.remarks || '' : '';
        const disabledAttr = isEmpLocked ? 'disabled' : '';
        statuses.push(status);

        return `
          <tr data-emp-code="${escapeHtml(emp.code)}" data-emp-locked="${isEmpLocked ? 'true' : 'false'}" style="border-bottom:1px solid rgba(255,255,255,0.08);">
            <td style="padding:10px;">${escapeHtml(emp.code)}</td>
            <td style="padding:10px;">${escapeHtml(emp.name)}</td>
            <td style="padding:10px;">${escapeHtml(emp.department)}</td>
            <td style="padding:10px;">${escapeHtml(emp.designation)}</td>
            <td style="padding:10px;">
              <select class="att-status-select" ${disabledAttr} style="padding:6px 10px;background:#0f172a;border:1px solid rgba(255,255,255,0.2);border-radius:6px;color:#fff;">
                <option value="Present" ${status === 'Present' ? 'selected' : ''}>Present</option>
                <option value="Absent" ${status === 'Absent' ? 'selected' : ''}>Absent</option>
                <option value="Half Day" ${status === 'Half Day' ? 'selected' : ''}>Half Day</option>
              </select>
            </td>
            <td style="padding:10px;">
              <input type="text" class="att-remarks-input" value="${escapeHtml(remarks)}" placeholder="${isEmpLocked ? 'Saved' : 'Optional remarks...'}" ${disabledAttr} style="width:100%;padding:6px 10px;background:#0f172a;border:1px solid rgba(255,255,255,0.2);border-radius:6px;color:#fff;">
            </td>
          </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.att-status-select').forEach((sel) => {
      sel.addEventListener('change', () => {
        updateAttendanceCounters(Array.from(tbody.querySelectorAll('.att-status-select')).map((s) => s.value));
      });
    });

    updateAttendanceCounters(statuses);
  }

  function handleSaveAttendance() {
    const dateInput = document.getElementById('attSelectedDate');
    const tbody = document.getElementById('attendanceTableBody');
    if (!dateInput || !tbody) return;
    const dateStr = toLocalDate(dateInput.value);
    if (!dateStr) return alert('Please select an attendance date first.');

    const existing = getSavedAttendance();
    const alreadySavedCodes = new Set(
      existing.filter((rec) => toLocalDate(rec.date) === dateStr && rec.locked === true).map((rec) => rec.code)
    );

    const unsavedRows = Array.from(tbody.querySelectorAll('tr[data-emp-code]')).filter(
      (tr) => tr.dataset.empCode && tr.dataset.empLocked !== 'true' && !alreadySavedCodes.has(tr.dataset.empCode)
    );
    if (!unsavedRows.length) {
      return alert(`All shown employees already have attendance saved for ${dateStr}.`);
    }

    const empMap = new Map(getEmployees().map((e) => [e.code, e]));
    const batch = unsavedRows.map((tr) => {
      const code = tr.dataset.empCode;
      const emp = empMap.get(code) || {};
      return {
        id: `${dateStr}_${code}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        date: dateStr,
        code,
        employee: emp.name || tr.children[1]?.textContent.trim() || '',
        department: emp.department || tr.children[2]?.textContent.trim() || '',
        designation: emp.designation || tr.children[3]?.textContent.trim() || '',
        status: tr.querySelector('.att-status-select')?.value || 'Present',
        remarks: tr.querySelector('.att-remarks-input')?.value.trim() || '',
        locked: true
      };
    });

    writeStore(ATT_KEY, [...existing, ...batch]);
    refreshAllHRViews();
    alert(`Saved attendance for ${batch.length} employee(s) on ${dateStr}.`);
  }

  function editAttendanceRecordById(recId) {
    const records = getSavedAttendance();
    const idx = records.findIndex((r) => r.id === recId);
    if (idx === -1) return;
    const current = records[idx];
    const nextStatusRaw = prompt(
      `Update status for ${current.employee} (${current.date}) [Present, Absent, Half Day]:`,
      current.status
    );
    if (nextStatusRaw === null) return;
    const statusMap = {
      present: 'Present',
      p: 'Present',
      absent: 'Absent',
      a: 'Absent',
      'half day': 'Half Day',
      halfday: 'Half Day',
      h: 'Half Day'
    };
    const nextStatus = statusMap[nextStatusRaw.trim().toLowerCase()];
    if (!nextStatus) return alert('Invalid status. Enter Present, Absent, or Half Day.');
    const nextRemarksRaw = prompt('Update remarks:', current.remarks || '');
    records[idx] = {
      ...current,
      status: nextStatus,
      remarks: nextRemarksRaw === null ? current.remarks || '' : nextRemarksRaw.trim()
    };
    writeStore(ATT_KEY, records);
    refreshAllHRViews();
  }

  function deleteAttendanceRecordById(recId) {
    const records = getSavedAttendance();
    const target = records.find((r) => r.id === recId);
    if (!target) return;
    if (!confirm(`Delete attendance record for ${target.employee} (${target.code}) on ${target.date}?`)) return;
    writeStore(ATT_KEY, records.filter((r) => r.id !== recId));
    refreshAllHRViews();
  }

  function renderAttendanceListView() {
    const tbody = document.getElementById('attendanceListTableBody');
    if (!tbody) return;

    const fromDate = toLocalDate(document.getElementById('attListFrom')?.value || '');
    const toDate = toLocalDate(document.getElementById('attListTo')?.value || '');
    const deptFilter = document.getElementById('attListDeptFilter')?.value || 'all';
    const search = (document.getElementById('attListSearchInput')?.value || '').trim().toLowerCase();

    const records = getSavedAttendance().filter((rec) => {
      const recISO = toLocalDate(rec.date);
      if (fromDate && recISO && recISO < fromDate) return false;
      if (toDate && recISO && recISO > toDate) return false;
      if (deptFilter !== 'all' && String(rec.department || '').toLowerCase() !== deptFilter.toLowerCase()) {
        return false;
      }
      if (search) {
        const hay = `${rec.date || ''} ${rec.code || ''} ${rec.employee || ''} ${rec.department || ''} ${rec.status || ''} ${rec.remarks || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (!records.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="padding:14px;text-align:center;color:#94a3b8;">No saved attendance records found.</td></tr>`;
      return;
    }

    tbody.innerHTML = records
      .map(
        (rec) => `
        <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
          <td style="padding:10px;">${escapeHtml(toLocalDate(rec.date))}</td>
          <td style="padding:10px;">${escapeHtml(rec.code)}</td>
          <td style="padding:10px;">${escapeHtml(rec.employee)}</td>
          <td style="padding:10px;">${escapeHtml(rec.department)}</td>
          <td style="padding:10px;">${escapeHtml(rec.status)}</td>
          <td style="padding:10px;">${escapeHtml(rec.remarks || '-')}</td>
          <td style="padding:10px;text-align:right;white-space:nowrap;">
            <button type="button" data-edit-att="${escapeHtml(rec.id)}" style="background:#2563eb;color:#fff;border:none;padding:5px 10px;border-radius:4px;cursor:pointer;font-size:12px;margin-right:6px;">Edit</button>
            <button type="button" data-del-att="${escapeHtml(rec.id)}" style="background:#dc2626;color:#fff;border:none;padding:5px 10px;border-radius:4px;cursor:pointer;font-size:12px;">Delete</button>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-edit-att]').forEach((btn) =>
      btn.addEventListener('click', () => editAttendanceRecordById(btn.dataset.editAtt))
    );
    tbody.querySelectorAll('[data-del-att]').forEach((btn) =>
      btn.addEventListener('click', () => deleteAttendanceRecordById(btn.dataset.delAtt))
    );
  }

  // =========================================================================
  // 4. LOANS
  // =========================================================================

  function ensureLoanStoreIds(list, key) {
    let changed = false;
    const normalized = list.map((item, idx) => {
      if (!item || typeof item !== 'object') return item;
      const id = String(item.id || '').trim();
      const dateISO = toLocalDate(item.date || item.loanDate) || todayISO();
      if (id && dateISO === item.date) return item;
      changed = true;
      return { ...item, id: id || `${key}_id_${idx + 1}`, date: dateISO };
    });
    if (changed) writeStore(key, normalized);
    return normalized;
  }

  function getLoans() {
    return ensureLoanStoreIds(readArray(LOAN_KEY), LOAN_KEY);
  }

  function getLoanLedger() {
    return ensureLoanStoreIds(readArray(LOAN_LEDGER_KEY), LOAN_LEDGER_KEY);
  }

  function getAdvanceLoanAccount() {
    return ensureLoanStoreIds(readArray(ADV_LOAN_ACC_KEY), ADV_LOAN_ACC_KEY);
  }

  function writeLoanStores(loans, loanLedger, advanceLoanAccount) {
    writeStore(LOAN_KEY, loans);
    writeStore(LOAN_LEDGER_KEY, loanLedger);
    writeStore(ADV_LOAN_ACC_KEY, advanceLoanAccount);
    notifyStoreChange('amr_loans_updated', { loans, loanLedger, advanceLoanAccount });
  }

  function syncLoanEmployeeDropdown() {
    const deptSelect = document.getElementById('loanDeptSelect');
    const empSelect =
      document.getElementById('loanEmployeeSelect') ||
      document.getElementById('hrLoanEmployeeSelect');
    if (!empSelect) return;

    const selectedDept = deptSelect ? deptSelect.value : 'all';
    const prevCode = empSelect.value;
    const candidates = getEmployees().filter(
      (emp) => selectedDept === 'all' || String(emp.department || '').toLowerCase() === selectedDept.toLowerCase()
    );

    empSelect.innerHTML =
      `<option value="">-- Select Employee --</option>` +
      candidates
        .map(
          (emp) =>
            `<option value="${escapeHtml(emp.code)}">${escapeHtml(emp.code)} - ${escapeHtml(emp.name)} (${escapeHtml(emp.department)})</option>`
        )
        .join('');
    if (prevCode && candidates.some((c) => c.code === prevCode)) empSelect.value = prevCode;
  }

  function recordLoanEntry({ code, amount, date, remarks }) {
    const emp = getEmployees().find(
      (item) =>
        String(item.code || '').toLowerCase() === String(code).trim().toLowerCase() ||
        String(item.name || '').toLowerCase() === String(code).trim().toLowerCase()
    );
    if (!emp) return { ok: false, message: 'Selected employee not found.' };

    const numericAmount = toNum(amount, 0);
    if (!(numericAmount > 0)) return { ok: false, message: 'Please enter a valid loan amount greater than 0.' };

    const entryDate = toLocalDate(date) || todayISO();
    const note = (remarks || '').trim() || 'Advance Loan';
    const issued = window.amrVoucher
      ? window.amrVoucher.issueVoucherForEntry({ masterHead: 'loan', subhead: 'Loan', date: entryDate })
      : { id: `ln_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, voucherNo: '', voucherCode: '' };

    const entry = {
      id: issued.id,
      voucherNo: issued.voucherNo,
      voucherCode: issued.voucherCode,
      voucher: issued.voucherCode,
      date: entryDate,
      subhead: 'Loan',
      account: 'Advance Loan Account',
      code: emp.code,
      employee: emp.name,
      department: emp.department,
      amount: numericAmount,
      remarks: note
    };

    writeLoanStores(
      [...getLoans(), { ...entry }],
      [...getLoanLedger(), { ...entry }],
      [...getAdvanceLoanAccount(), { ...entry }]
    );

    return { ok: true, entry };
  }

  function handleAddLoan(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const empSelect =
      document.getElementById('loanEmployeeSelect') ||
      document.getElementById('hrLoanEmployeeSelect');
    const amountInput =
      document.getElementById('loanAmountInput') ||
      document.getElementById('hrLoanAmountInput');
    const dateInput =
      document.getElementById('loanDateInput') ||
      document.getElementById('hrLoanDateInput');
    const noteInput =
      document.getElementById('loanNoteInput') ||
      document.getElementById('hrLoanNoteInput') ||
      document.getElementById('loanRemarksInput');

    const res = recordLoanEntry({
      code: empSelect?.value || '',
      amount: amountInput?.value || '0',
      date: toLocalDate(dateInput?.value) || todayISO(),
      remarks: noteInput?.value || ''
    });
    if (!res.ok) return alert(res.message);

    (e?.target?.closest?.('form') || document.getElementById('hrLoanForm'))?.reset();
    if (dateInput) dateInput.value = todayISO();
    refreshAllHRViews();
  }

  function deleteLoanById(loanId) {
    writeLoanStores(
      getLoans().filter((item) => item.id !== loanId),
      getLoanLedger().filter((item) => item.id !== loanId),
      getAdvanceLoanAccount().filter((item) => item.id !== loanId)
    );
    refreshAllHRViews();
  }

  function printSingleLoanSlip(loanId) {
    const loan = getLoans().find((item) => item.id === loanId);
    if (!loan) return;
    const vCode = loan.voucherCode || loan.voucherNo || loan.voucher || loan.id;
    openPrintWindow(
      `Loan Slip - ${vCode}`,
      `<h2>Employee Loan Slip</h2><table><tr><th>Voucher ID</th><td>${escapeHtml(vCode)}</td></tr><tr><th>Date</th><td>${escapeHtml(toLocalDate(loan.date))}</td></tr><tr><th>Employee</th><td>${escapeHtml(loan.employee)} (${escapeHtml(loan.code)})</td></tr><tr><th>Amount</th><td>${toNum(loan.amount).toFixed(2)}</td></tr><tr><th>Remarks</th><td>${escapeHtml(loan.remarks || '-')}</td></tr></table>`,
      650,
      480
    );
  }

  function renderLoansView() {
    const tbody =
      document.getElementById('loansTableBody') ||
      document.getElementById('loanTableBody');
    if (!tbody) return;

    const loans = getLoans();
    if (!loans.length) {
      tbody.innerHTML = `<tr><td colspan="9" style="padding:14px;text-align:center;color:#94a3b8;">No loan entries recorded.</td></tr>`;
      return;
    }

    tbody.innerHTML = loans
      .map(
        (loan) => `
        <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
          <td style="padding:10px;color:#93c5fd;">${escapeHtml(loan.voucherCode || loan.voucherNo || loan.voucher || '-')}</td>
          <td style="padding:10px;">${escapeHtml(toLocalDate(loan.date))}</td>
          <td style="padding:10px;">${escapeHtml(loan.code)}</td>
          <td style="padding:10px;">${escapeHtml(loan.employee)}</td>
          <td style="padding:10px;">${escapeHtml(loan.department)}</td>
          <td style="padding:10px;color:#fb923c;">${toNum(loan.amount).toFixed(2)}</td>
          <td style="padding:10px;">${escapeHtml(loan.remarks || '-')}</td>
          <td style="padding:10px;"><button type="button" data-print-loan="${escapeHtml(loan.id)}" style="background:#334155;color:#fff;border:none;padding:5px 10px;border-radius:4px;cursor:pointer;font-size:12px;">🖨️ Slip</button></td>
          <td style="padding:10px;text-align:right;"><button type="button" data-del-loan="${escapeHtml(loan.id)}" style="background:#dc2626;color:#fff;border:none;padding:5px 10px;border-radius:4px;cursor:pointer;font-size:12px;">Delete</button></td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('[data-print-loan]').forEach((btn) =>
      btn.addEventListener('click', () => printSingleLoanSlip(btn.dataset.printLoan))
    );
    tbody.querySelectorAll('[data-del-loan]').forEach((btn) =>
      btn.addEventListener('click', () => deleteLoanById(btn.dataset.delLoan))
    );
  }

  // =========================================================================
  // 5. LIVE SALARY SHEET, MONTH-WISE LOCK, UNLOCK, RESET & LEDGER SUBHEAD
  // =========================================================================

  function getMonthScopedEntry(rawMap, monthYM, empCode) {
    if (!rawMap || typeof rawMap !== 'object') return undefined;
    if (monthYM && rawMap[monthYM] && typeof rawMap[monthYM] === 'object') {
      return rawMap[monthYM][empCode];
    }
    return rawMap[empCode];
  }

  function setMonthScopedEntry(storageKey, monthYM, empCode, nextValue) {
    const rawMap = readMap(storageKey);
    const targetMonth = monthYM || currentMonthYM();
    const monthBucket =
      rawMap[targetMonth] && typeof rawMap[targetMonth] === 'object' && !Array.isArray(rawMap[targetMonth])
        ? { ...rawMap[targetMonth] }
        : {};

    monthBucket[empCode] = nextValue;
    rawMap[targetMonth] = monthBucket;
    writeStore(storageKey, rawMap);
    return rawMap;
  }

  function getPaidLeaves() {
    return readMap(LEAVE_KEY);
  }

  function getSalaryAdjustments() {
    return readMap(SAL_ADJ_KEY);
  }

  function getLockedSalariesMap() {
    return readMap(SAL_LOCK_KEY);
  }

  function getSalaryLedger() {
    return readArray(SAL_LEDGER_KEY);
  }

  function isMonthSalaryLocked(monthYM) {
    if (!monthYM) return false;
    return Boolean(getLockedSalariesMap()[monthYM]);
  }

  function matchesSalaryFilters(row) {
    const search = (document.getElementById('salSearchInput')?.value || '').trim().toLowerCase();
    const deptFilter = document.getElementById('salDeptFilter')?.value || 'all';
    if (deptFilter !== 'all' && String(row.department || '').toLowerCase() !== deptFilter.toLowerCase()) {
      return false;
    }
    if (search) {
      const hay = `${row.code || ''} ${row.employee || ''} ${row.department || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  }

  function computeSalaryRowsForMonth(monthYM = '') {
    const effectiveMonth = monthYM || activeSalaryMonthKey();
    const dateFrom = toLocalDate(document.getElementById('salDateFrom')?.value || '');
    const dateTo = toLocalDate(document.getElementById('salDateTo')?.value || '');
    const daysBasis = Math.max(1, toNum(document.getElementById('salMonthDays')?.value, 30) || 30);

    const matchesSelectedPeriod = (rawDate) => {
      const iso = toLocalDate(rawDate);
      if (monthYM) {
        return Boolean(iso) && iso.startsWith(`${monthYM}-`);
      }
      if (dateFrom && iso && iso < dateFrom) return false;
      if (dateTo && iso && iso > dateTo) return false;
      return true;
    };

    const filteredAttendance = getSavedAttendance().filter((rec) =>
      matchesSelectedPeriod(rec?.date)
    );

    const filteredLoans = getLoans().filter((loan) =>
      matchesSelectedPeriod(loan?.date || loan?.loanDate)
    );

    const paidLeavesMap = getPaidLeaves();
    const adjMap = getSalaryAdjustments();

    return getEmployees()
      .map((emp) => {
        const empAtt = filteredAttendance.filter((a) => a.code === emp.code);
        let presentDays = 0;
        let absentDays = 0;

        empAtt.forEach((a) => {
          if (a.status === 'Present') presentDays += 1;
          else if (a.status === 'Half Day') presentDays += 0.5;
          else if (a.status === 'Absent') absentDays += 1;
        });

        const baseSalary = toNum(emp.salary, 0);
        const perHeadDay = baseSalary / daysBasis;
        const paidLeaves = toNum(getMonthScopedEntry(paidLeavesMap, effectiveMonth, emp.code), 0);
        const rawAdj = getMonthScopedEntry(adjMap, effectiveMonth, emp.code) || {};
        const allowances = toNum(rawAdj.allowances, 0);
        const bonus = toNum(rawAdj.bonus, 0);

        const loanTotal = filteredLoans
          .filter((l) => l.code === emp.code)
          .reduce((sum, l) => sum + toNum(l.amount ?? l.loanAmount, 0), 0);

        const earnedSalary = (presentDays + paidLeaves) * perHeadDay;
        const netSalary = earnedSalary + allowances + bonus - loanTotal;

        return {
          code: emp.code,
          employee: emp.name,
          department: emp.department,
          joiningDate: toLocalDate(emp.joiningDate) || '-',
          baseSalary,
          perHeadDay,
          presentDays,
          absentDays,
          paidLeaves,
          earnedSalary,
          allowances,
          bonus,
          loanTotal,
          netSalary
        };
      })
      .filter(matchesSalaryFilters);
  }

  function syncLockedSalaryToDailyExpenses(monthYM, expenseId, voucherCode, expenseDate, title, totalNet) {
    const existingDaily = readArray(DAILY_EXPENSE_KEY).filter((item) => item?.lockedMonth !== monthYM);

    const mirroredEntry = {
      id: expenseId,
      voucherNo: voucherCode,
      voucherCode,
      voucher: voucherCode,
      date: expenseDate,
      title,
      description: title,
      category: 'Salary',
      subhead: 'Daily Expense',
      account: 'Salary',
      paidTo: 'Employees',
      paymentMode: 'Bank / Cash',
      amount: totalNet,
      receiptImage: '',
      comment: `Auto-posted from locked salary sheet (${monthYM})`,
      lockedMonth: monthYM
    };

    const nextDaily = [mirroredEntry, ...existingDaily];
    writeStore(DAILY_EXPENSE_KEY, nextDaily);
    window.dailyExpenseRecords = nextDaily;
    notifyStoreChange('amr_expenses_updated', { records: nextDaily });

    if (typeof window.renderDailyExpenseView === 'function') {
      window.renderDailyExpenseView();
    }
  }

  function removeMonthSalaryArtifacts(monthYM) {
    if (!monthYM) return;

    const lockedMap = getLockedSalariesMap();
    if (lockedMap[monthYM]) {
      delete lockedMap[monthYM];
      writeStore(SAL_LOCK_KEY, lockedMap);
    }

    writeStore(
      SAL_LEDGER_KEY,
      getSalaryLedger().filter((item) => item?.month !== monthYM)
    );

    writeStore(
      EXPENSE_KEY,
      readArray(EXPENSE_KEY).filter((exp) => exp?.lockedMonth !== monthYM)
    );

    const nextDailyExpenses = readArray(DAILY_EXPENSE_KEY).filter(
      (exp) => exp?.lockedMonth !== monthYM
    );
    writeStore(DAILY_EXPENSE_KEY, nextDailyExpenses);
    window.dailyExpenseRecords = nextDailyExpenses;
    notifyStoreChange('amr_expenses_updated', { records: nextDailyExpenses });

    if (typeof window.renderDailyExpenseView === 'function') {
      window.renderDailyExpenseView();
    }
  }

  function handleLockMonthSalary() {
    const monthYM = activeSalaryMonthKey();
    if (!monthYM) {
      alert('Please select a month first.');
      return;
    }

    const lockedMap = getLockedSalariesMap();
    if (lockedMap[monthYM]) {
      alert(`Salary for ${monthYM} is already locked and posted to Expenses and Salary Ledger.`);
      return;
    }

    const rows = computeSalaryRowsForMonth(monthYM);
    if (!rows.length) {
      alert('No employee salary rows found to lock.');
      return;
    }

    const confirmed = confirm(
      `Lock salary for ${monthYM}? This will add the net salary expense and create entries in the Salary Ledger.`
    );
    if (!confirmed) return;

    const lockedAt = todayISO();
    const totalNet = rows.reduce((sum, r) => sum + toNum(r.netSalary, 0), 0);
    const expenseDate = `${monthYM}-28`;
    const expenseTitle = `Monthly Salary (${monthYM})`;
    const issuedExp = window.amrVoucher
      ? window.amrVoucher.issueVoucherForEntry({
          masterHead: 'expense',
          subhead: 'Daily Expense',
          date: expenseDate,
          existingId: `exp_sal_${monthYM}_${Date.now()}`
        })
      : {
          id: `exp_sal_${monthYM}_${Date.now()}`,
          voucherNo: '',
          voucherCode: ''
        };

    lockedMap[monthYM] = {
      month: monthYM,
      voucherNo: issuedExp.voucherNo,
      voucherCode: issuedExp.voucherCode,
      lockedAt,
      totalNet,
      rows
    };
    writeStore(SAL_LOCK_KEY, lockedMap);

    const expenses = readArray(EXPENSE_KEY);
    expenses.push({
      id: issuedExp.id,
      voucherNo: issuedExp.voucherNo,
      voucherCode: issuedExp.voucherCode,
      voucher: issuedExp.voucherCode,
      date: expenseDate,
      category: 'Salary',
      title: expenseTitle,
      amount: totalNet,
      lockedMonth: monthYM
    });
    writeStore(EXPENSE_KEY, expenses);

    syncLockedSalaryToDailyExpenses(
      monthYM,
      issuedExp.id,
      issuedExp.voucherCode,
      expenseDate,
      expenseTitle,
      totalNet
    );

    const ledger = getSalaryLedger().filter((item) => item.month !== monthYM);
    rows.forEach((r) => {
      ledger.push({
        id: `sal_led_${monthYM}_${r.code}`,
        voucherNo: issuedExp.voucherNo,
        voucherCode: issuedExp.voucherCode,
        month: monthYM,
        lockedAt,
        code: r.code,
        employee: r.employee,
        department: r.department,
        presentDays: r.presentDays,
        absentDays: r.absentDays,
        loanTotal: r.loanTotal,
        netSalary: r.netSalary
      });
    });
    writeStore(SAL_LEDGER_KEY, ledger);

    notifyStoreChange('amr_salary_locked', { monthYM, totalNet, voucherCode: issuedExp.voucherCode });
    refreshAllHRViews();
    alert(`Salary for ${monthYM} locked (${issuedExp.voucherCode || issuedExp.id}), added to Expenses, and recorded in Salary Ledger.`);
  }

  function handleUnlockMonthSalary() {
    const monthYM = activeSalaryMonthKey();
    if (!monthYM) {
      alert('Please select a month first.');
      return;
    }

    if (!isMonthSalaryLocked(monthYM)) {
      alert(`Salary for ${monthYM} is already unlocked.`);
      return;
    }

    const confirmed = confirm(
      `Unlock salary for ${monthYM}? This will remove its locked snapshot, delete its Salary Ledger rows, and remove its auto-posted salary expense so you can correct and re-lock.`
    );
    if (!confirmed) return;

    removeMonthSalaryArtifacts(monthYM);
    notifyStoreChange('amr_salary_unlocked', { monthYM });
    refreshAllHRViews();
    alert(`Salary for ${monthYM} is now unlocked for editing.`);
  }

  function handleResetMonthAdjustments() {
    const monthYM = activeSalaryMonthKey();
    if (!monthYM) {
      alert('Please select a month first.');
      return;
    }

    if (isMonthSalaryLocked(monthYM)) {
      alert(`Unlock ${monthYM} before resetting its paid leaves and salary adjustments.`);
      return;
    }

    const confirmed = confirm(
      `Reset all paid leaves, allowances, and bonuses for ${monthYM}? Attendance and loan records will remain intact.`
    );
    if (!confirmed) return;

    const leavesMap = getPaidLeaves();
    if (leavesMap[monthYM]) {
      delete leavesMap[monthYM];
      writeStore(LEAVE_KEY, leavesMap);
    }

    const adjMap = getSalaryAdjustments();
    if (adjMap[monthYM]) {
      delete adjMap[monthYM];
      writeStore(SAL_ADJ_KEY, adjMap);
    }

    notifyStoreChange('amr_salary_month_reset', { monthYM });
    refreshAllHRViews();
    alert(`Paid leaves and salary adjustments for ${monthYM} have been reset.`);
  }

  function handleAddPaidLeave() {
    const monthYM = activeSalaryMonthKey();
    if (isMonthSalaryLocked(monthYM)) {
      alert(`Salary for ${monthYM} is locked.`);
      return;
    }

    const code = prompt('Enter Employee Code for Paid Leave (e.g., EMP-001):')?.trim();
    if (!code) return;
    const emp = getEmployees().find((e) => String(e.code || '').toLowerCase() === code.toLowerCase());
    if (!emp) {
      alert('Employee code not found.');
      return;
    }
    const extraDays = toNum(
      prompt(`Add how many paid leave days for ${emp.name} (${emp.code}) in ${monthYM}?`, '1'),
      0
    );
    if (!(extraDays > 0)) return;

    const currentLeaves = toNum(getMonthScopedEntry(getPaidLeaves(), monthYM, emp.code), 0);
    setMonthScopedEntry(LEAVE_KEY, monthYM, emp.code, currentLeaves + extraDays);
    refreshAllHRViews();
  }

  function printEmployeePaySlip(code) {
    const monthYM = activeSalaryMonthKey();
    const lockedRecord = monthYM ? getLockedSalariesMap()[monthYM] : null;
    const row =
      (lockedRecord && lockedRecord.rows?.find((r) => r.code === code)) ||
      computeSalaryRowsForMonth(monthYM).find((r) => r.code === code);
    if (!row) return;

    const vCode = lockedRecord?.voucherCode || lockedRecord?.voucherNo || '';

    openPrintWindow(
      `Pay Slip - ${row.code}`,
      `
      <h2>Employee Salary Pay Slip</h2>
      ${vCode ? `<p><strong>Salary Voucher ID:</strong> ${escapeHtml(vCode)}</p>` : ''}
      <table>
        <tr><th>Code</th><td>${escapeHtml(row.code)}</td><th>Employee</th><td>${escapeHtml(row.employee)}</td></tr>
        <tr><th>Department</th><td>${escapeHtml(row.department)}</td><th>Base Salary</th><td>${toNum(row.baseSalary).toFixed(2)}</td></tr>
        <tr><th>Per Head (Day)</th><td>${toNum(row.perHeadDay).toFixed(2)}</td><th>Present Days</th><td>${row.presentDays}</td></tr>
        <tr><th>Absent Days</th><td>${row.absentDays}</td><th>Paid Leaves</th><td>${row.paidLeaves}</td></tr>
        <tr><th>Fix Allowances (+)</th><td>${toNum(row.allowances).toFixed(2)}</td><th>Bonus (+)</th><td>${toNum(row.bonus).toFixed(2)}</td></tr>
        <tr><th>Loan (-)</th><td>${toNum(row.loanTotal).toFixed(2)}</td><th>Net Salary</th><td><strong>${formatSignedAmount(row.netSalary)}</strong></td></tr>
      </table>
      `,
      680,
      580
    );
  }

  function findAdvanceLoanTargetBody() {
    const direct =
      document.getElementById('advanceLoanAccountTableBody') ||
      document.getElementById('advanceLoanTableBody') ||
      document.getElementById('loanAccountTableBody') ||
      document.querySelector('[data-ledger="advance-loan"] tbody') ||
      document.querySelector('[data-account="advance-loan"] tbody');
    if (direct) return direct;

    const scopes = Array.from(
      document.querySelectorAll('#departments-view, #ledger-view, .ledger-section, .view-panel')
    );
    for (const scope of scopes) {
      const candidates = Array.from(scope.querySelectorAll('h1, h2, h3, h4, h5, label, button, div, span'));
      const heading = candidates.find(
        (el) => el.children.length <= 2 && /advance\s*loan/i.test(el.textContent || '')
      );
      if (!heading) continue;

      const parentBox =
        heading.closest('section, article, .card, .panel, .box, [style*="border"]') || heading.parentElement;
      if (!parentBox) continue;

      const existingTbody = parentBox.querySelector('tbody');
      if (existingTbody) return existingTbody;

      const autoTable = document.createElement('table');
      autoTable.style.cssText = 'width:100%;border-collapse:collapse;text-align:left;color:#fff;font-size:12px;margin-top:10px;';
      autoTable.innerHTML = `
        <thead>
          <tr style="border-bottom:1px solid rgba(255,255,255,0.15);color:#94a3b8;">
            <th style="padding:8px;">Voucher</th>
            <th style="padding:8px;">Date</th>
            <th style="padding:8px;">Code</th>
            <th style="padding:8px;">Employee</th>
            <th style="padding:8px;">Department</th>
            <th style="padding:8px;">Amount</th>
            <th style="padding:8px;">Remarks</th>
          </tr>
        </thead>
        <tbody></tbody>
      `;
      parentBox.appendChild(autoTable);
      return autoTable.querySelector('tbody');
    }

    return null;
  }

  function renderEmployeeLoanSummaryRows(tbody, entries, emptyMessage) {
    if (!tbody) return;
    if (!entries.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="padding:14px;text-align:center;color:#94a3b8;">${escapeHtml(emptyMessage)}</td></tr>`;
      return;
    }

    tbody.innerHTML = entries
      .map(
        (item) => `
        <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
          <td style="padding:10px;color:#93c5fd;">${escapeHtml(item.voucherCode || item.voucherNo || item.voucher || '-')}</td>
          <td style="padding:10px;">${escapeHtml(item.date)}</td>
          <td style="padding:10px;">${escapeHtml(item.code)}</td>
          <td style="padding:10px;">${escapeHtml(item.employee)}</td>
          <td style="padding:10px;">${escapeHtml(item.department)}</td>
          <td style="padding:10px;color:#fb923c;font-weight:600;">${toNum(item.amount).toFixed(2)}</td>
          <td style="padding:10px;">${escapeHtml(item.remarks || '-')}</td>
        </tr>`
      )
      .join('');
  }

  function renderLedgerSubheadTables() {
    const salLedgerBody =
      document.getElementById('salaryLedgerTableBody') ||
      document.getElementById('departmentsTableBody');
    if (salLedgerBody) {
      const entries = getSalaryLedger();
      if (!entries.length) {
        salLedgerBody.innerHTML = `<tr><td colspan="10" style="padding:14px;text-align:center;color:#94a3b8;">No locked salary ledger entries yet. Lock a month in Salary to post here.</td></tr>`;
      } else {
        salLedgerBody.innerHTML = entries
          .map((item) => {
            const netVal = toNum(item.netSalary, 0);
            const netColor = netVal < 0 ? '#f87171' : '#4ade80';
            return `
            <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
              <td style="padding:10px;color:#93c5fd;">${escapeHtml(item.voucherCode || item.voucherNo || '-')}</td>
              <td style="padding:10px;">${escapeHtml(item.month)}</td>
              <td style="padding:10px;">${escapeHtml(item.lockedAt)}</td>
              <td style="padding:10px;">${escapeHtml(item.code)}</td>
              <td style="padding:10px;">${escapeHtml(item.employee)}</td>
              <td style="padding:10px;">${escapeHtml(item.department)}</td>
              <td style="padding:10px;color:#4ade80;">${toNum(item.presentDays)}</td>
              <td style="padding:10px;color:#f87171;">${toNum(item.absentDays)}</td>
              <td style="padding:10px;color:#fb923c;">${toNum(item.loanTotal).toFixed(2)}</td>
              <td style="padding:10px;color:${netColor};font-weight:600;">${formatSignedAmount(netVal)}</td>
            </tr>`;
          })
          .join('');
      }
    }

    renderEmployeeLoanSummaryRows(
      document.getElementById('loanLedgerTableBody') || document.getElementById('ledgerLoanTableBody'),
      getLoanLedger(),
      'No loan ledger entries recorded yet.'
    );

    renderEmployeeLoanSummaryRows(
      findAdvanceLoanTargetBody(),
      getAdvanceLoanAccount(),
      'No advance loan account entries recorded yet.'
    );
  }

  function renderSalaryAndLedgerViews() {
    const salBody = document.getElementById('salaryTableBody');
    const monthYM = activeSalaryMonthKey();
    const lockedMap = getLockedSalariesMap();
    const lockedEntry = monthYM ? lockedMap[monthYM] : null;
    const isLocked = Boolean(lockedEntry);

    const lockBtn = document.getElementById('hrLockMonthSalaryBtn');
    const unlockBtn = document.getElementById('hrUnlockMonthSalaryBtn');
    const resetBtn = document.getElementById('hrResetMonthSalaryBtn');
    const banner = document.getElementById('salMonthLockBanner');

    if (lockBtn) {
      lockBtn.disabled = isLocked;
      lockBtn.style.opacity = isLocked ? '0.6' : '1';
      lockBtn.style.cursor = isLocked ? 'not-allowed' : 'pointer';
      lockBtn.textContent = isLocked ? `🔒 ${monthYM} Locked` : '🔒 Lock Month Salary';
    }

    if (unlockBtn) {
      unlockBtn.disabled = !isLocked;
      unlockBtn.style.opacity = isLocked ? '1' : '0.5';
      unlockBtn.style.cursor = isLocked ? 'pointer' : 'not-allowed';
    }

    if (resetBtn) {
      resetBtn.disabled = isLocked;
      resetBtn.style.opacity = isLocked ? '0.5' : '1';
      resetBtn.style.cursor = isLocked ? 'not-allowed' : 'pointer';
    }

    if (banner) {
      const vText = lockedEntry?.voucherCode ? ` | Voucher: ${lockedEntry.voucherCode}` : '';
      banner.textContent = isLocked
        ? `Salary for ${monthYM} is locked (locked on ${lockedEntry.lockedAt}${vText}). Net salary is added to Expenses and recorded in the Salary Ledger.`
        : `Month ${monthYM} is unlocked. Click "Lock Month Salary" to lock, add to Expenses, and log in Salary Ledger.`;
    }

    const rows = isLocked && Array.isArray(lockedEntry.rows)
      ? lockedEntry.rows.filter(matchesSalaryFilters)
      : computeSalaryRowsForMonth(monthYM);

    let sumPresent = 0;
    let sumAbsent = 0;
    let sumPaidLeave = 0;
    let sumLoan = 0;
    let sumNet = 0;

    rows.forEach((r) => {
      sumPresent += toNum(r.presentDays, 0);
      sumAbsent += toNum(r.absentDays, 0);
      sumPaidLeave += toNum(r.paidLeaves, 0);
      sumLoan += toNum(r.loanTotal, 0);
      sumNet += toNum(r.netSalary, 0);
    });

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setText('salSumPresent', String(sumPresent));
    setText('salSumAbsent', String(sumAbsent));
    setText('salSumPaidLeave', String(sumPaidLeave));
    setText('salSumLoan', sumLoan.toFixed(2));
    setText('salSumNet', formatSignedAmount(sumNet));

    if (salBody) {
      if (!rows.length) {
        salBody.innerHTML = `<tr><td colspan="13" style="padding:14px;text-align:center;color:#94a3b8;">No salary records available.</td></tr>`;
      } else {
        const disabledAttr = isLocked ? 'disabled' : '';
        salBody.innerHTML = rows
          .map((r) => {
            const netVal = toNum(r.netSalary, 0);
            const netColor = netVal < 0 ? '#f87171' : '#4ade80';

            return `
            <tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
              <td style="padding:10px;">${escapeHtml(r.code)}</td>
              <td style="padding:10px;">${escapeHtml(r.employee)}</td>
              <td style="padding:10px;">${escapeHtml(r.department)}</td>
              <td style="padding:10px;">${toNum(r.baseSalary).toFixed(2)}</td>
              <td style="padding:10px;color:#38bdf8;">${toNum(r.perHeadDay).toFixed(2)}</td>
              <td style="padding:10px;color:#4ade80;">${toNum(r.presentDays)}</td>
              <td style="padding:10px;color:#f87171;">${toNum(r.absentDays)}</td>
              <td style="padding:10px;color:#c084fc;">${toNum(r.paidLeaves)}</td>
              <td style="padding:10px;"><input type="number" step="any" ${disabledAttr} data-adj-code="${escapeHtml(r.code)}" data-adj-field="allowances" value="${toNum(r.allowances)}" style="width:76px;padding:4px 6px;background:#0f172a;border:1px solid rgba(255,255,255,0.2);border-radius:4px;color:#fff;"></td>
              <td style="padding:10px;"><input type="number" step="any" ${disabledAttr} data-adj-code="${escapeHtml(r.code)}" data-adj-field="bonus" value="${toNum(r.bonus)}" style="width:76px;padding:4px 6px;background:#0f172a;border:1px solid rgba(255,255,255,0.2);border-radius:4px;color:#fff;"></td>
              <td style="padding:10px;color:#fb923c;">${toNum(r.loanTotal).toFixed(2)}</td>
              <td style="padding:10px;color:${netColor};font-weight:600;">${formatSignedAmount(netVal)}</td>
              <td style="padding:10px;text-align:right;"><button type="button" data-slip-code="${escapeHtml(r.code)}" style="background:#4f46e5;color:#fff;border:none;padding:5px 10px;border-radius:4px;cursor:pointer;font-size:12px;">Slip</button></td>
            </tr>`;
          })
          .join('');

        salBody.querySelectorAll('[data-adj-code]').forEach((input) => {
          input.addEventListener('change', () => {
            if (isMonthSalaryLocked(monthYM)) return;
            const code = input.dataset.adjCode;
            const field = input.dataset.adjField;
            const existingAdj = getMonthScopedEntry(getSalaryAdjustments(), monthYM, code) || {};
            const nextAdj = {
              allowances: toNum(existingAdj.allowances, 0),
              bonus: toNum(existingAdj.bonus, 0),
              [field]: toNum(input.value, 0)
            };
            setMonthScopedEntry(SAL_ADJ_KEY, monthYM, code, nextAdj);
            renderSalaryAndLedgerViews();
          });
        });

        salBody.querySelectorAll('[data-slip-code]').forEach((btn) => {
          btn.addEventListener('click', () => printEmployeePaySlip(btn.dataset.slipCode));
        });
      }
    }

    renderLedgerSubheadTables();
  }

  function refreshAllHRViews() {
    renderDepartmentsUI();
    renderEmployeesTable();
    syncSingleEmployeeLookup();
    syncLoanEmployeeDropdown();
    renderAttendanceMarkingView();
    renderAttendanceListView();
    renderLoansView();
    renderSalaryAndLedgerViews();
  }

  window.renderEmployeesTable = renderEmployeesTable;
  window.refreshAllHRViews = refreshAllHRViews;

  function printTableElement(tableId, docTitle) {
    const table = document.getElementById(tableId);
    if (!table) return;
    openPrintWindow(
      docTitle,
      `<h2>${escapeHtml(docTitle)}</h2>${table.outerHTML}`,
      900,
      650
    );
  }

  // =========================================================================
  // 6. INITIALIZATION & EVENT BINDINGS
  // =========================================================================

  function initHRModule() {
    const attDate = document.getElementById('attSelectedDate');
    if (attDate && !attDate.value) attDate.value = todayISO();

    const loanDate =
      document.getElementById('loanDateInput') ||
      document.getElementById('hrLoanDateInput');
    if (loanDate && !loanDate.value) loanDate.value = todayISO();

    const salMonthEl = document.getElementById('salLockMonthInput');
    if (salMonthEl && !salMonthEl.value) salMonthEl.value = currentMonthYM();

    bindViewNavigation();
    bindDepartmentEvents();

    document.querySelectorAll('#hrOpenAddEmployeeBtn, .open-add-employee-modal').forEach((btn) => {
      if (btn.dataset.hrAddEmpBound !== 'true') {
        btn.dataset.hrAddEmpBound = 'true';
        btn.addEventListener('click', openAddEmployeeModal);
      }
    });

    const closeEmpBtn = document.getElementById('closeAddEmployeeModalBtn');
    if (closeEmpBtn && closeEmpBtn.dataset.hrCloseEmpBound !== 'true') {
      closeEmpBtn.dataset.hrCloseEmpBound = 'true';
      closeEmpBtn.addEventListener('click', closeAddEmployeeModal);
    }

    const addEmpForm = document.getElementById('hrAddEmployeeForm');
    if (addEmpForm && addEmpForm.dataset.hrAddEmpFormBound !== 'true') {
      addEmpForm.dataset.hrAddEmpFormBound = 'true';
      addEmpForm.addEventListener('submit', handleAddEmployee);
    }

    const frontInput = document.getElementById('empCnicFrontInput');
    if (frontInput && frontInput.dataset.hrFrontBound !== 'true') {
      frontInput.dataset.hrFrontBound = 'true';
      frontInput.addEventListener('change', (e) => {
        readFileAsDataUrl(e.target, (dataUrl) => {
          pendingCnicFrontDataUrl = dataUrl;
          const img = document.getElementById('empCnicFrontPreview');
          if (img) {
            img.src = dataUrl;
            img.style.display = dataUrl ? 'block' : 'none';
          }
        });
      });
    }

    const backInput = document.getElementById('empCnicBackInput');
    if (backInput && backInput.dataset.hrBackBound !== 'true') {
      backInput.dataset.hrBackBound = 'true';
      backInput.addEventListener('change', (e) => {
        readFileAsDataUrl(e.target, (dataUrl) => {
          pendingCnicBackDataUrl = dataUrl;
          const img = document.getElementById('empCnicBackPreview');
          if (img) {
            img.src = dataUrl;
            img.style.display = dataUrl ? 'block' : 'none';
          }
        });
      });
    }

    document.getElementById('singleEmployeeSearchInput')?.addEventListener('input', syncSingleEmployeeLookup);
    document.getElementById('singleEmployeeSelect')?.addEventListener('change', syncSingleEmployeeLookup);
    document.getElementById('hrPrintSingleEmployeeBtn')?.addEventListener('click', printSingleEmployee);

    ['empSearchInput', 'empDeptFilter', 'empDateFrom', 'empDateTo'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderEmployeesTable);
      document.getElementById(id)?.addEventListener('change', renderEmployeesTable);
    });

    document.getElementById('empResetFiltersBtn')?.addEventListener('click', () => {
      ['empSearchInput', 'empDateFrom', 'empDateTo'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      const deptSel = document.getElementById('empDeptFilter');
      if (deptSel) deptSel.value = 'all';
      renderEmployeesTable();
    });

    const saveAttBtn = document.getElementById('hrSaveAttendanceBtn');
    if (saveAttBtn && saveAttBtn.dataset.hrSaveAttBound !== 'true') {
      saveAttBtn.dataset.hrSaveAttBound = 'true';
      saveAttBtn.addEventListener('click', handleSaveAttendance);
    }

    ['attSelectedDate', 'attDeptFilter', 'attSearchInput'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', renderAttendanceMarkingView);
      document.getElementById(id)?.addEventListener('input', renderAttendanceMarkingView);
    });

    ['attListFrom', 'attListTo', 'attListDeptFilter', 'attListSearchInput'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', renderAttendanceListView);
      document.getElementById(id)?.addEventListener('input', renderAttendanceListView);
    });

    document.getElementById('loanDeptSelect')?.addEventListener('change', syncLoanEmployeeDropdown);

    const loanForm = document.getElementById('hrLoanForm');
    if (loanForm && loanForm.dataset.hrLoanFormBound !== 'true') {
      loanForm.dataset.hrLoanFormBound = 'true';
      loanForm.addEventListener('submit', handleAddLoan);
    }

    const addLoanBtn = document.getElementById('hrAddLoanBtn');
    if (addLoanBtn && addLoanBtn.dataset.hrLoanBtnBound !== 'true') {
      addLoanBtn.dataset.hrLoanBtnBound = 'true';
      addLoanBtn.addEventListener('click', handleAddLoan);
    }

    const lockSalBtn = document.getElementById('hrLockMonthSalaryBtn');
    if (lockSalBtn && lockSalBtn.dataset.hrLockSalBound !== 'true') {
      lockSalBtn.dataset.hrLockSalBound = 'true';
      lockSalBtn.addEventListener('click', handleLockMonthSalary);
    }

    const unlockSalBtn = document.getElementById('hrUnlockMonthSalaryBtn');
    if (unlockSalBtn && unlockSalBtn.dataset.hrUnlockSalBound !== 'true') {
      unlockSalBtn.dataset.hrUnlockSalBound = 'true';
      unlockSalBtn.addEventListener('click', handleUnlockMonthSalary);
    }

    const resetSalBtn = document.getElementById('hrResetMonthSalaryBtn');
    if (resetSalBtn && resetSalBtn.dataset.hrResetSalBound !== 'true') {
      resetSalBtn.dataset.hrResetSalBound = 'true';
      resetSalBtn.addEventListener('click', handleResetMonthAdjustments);
    }

    document.getElementById('salLockMonthInput')?.addEventListener('change', renderSalaryAndLedgerViews);

    const paidLeaveBtn = document.getElementById('hrOpenPaidLeaveBtn');
    if (paidLeaveBtn && paidLeaveBtn.dataset.hrPaidLeaveBound !== 'true') {
      paidLeaveBtn.dataset.hrPaidLeaveBound = 'true';
      paidLeaveBtn.addEventListener('click', handleAddPaidLeave);
    }

    ['salSearchInput', 'salDeptFilter', 'salDateFrom', 'salDateTo', 'salMonthDays'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderSalaryAndLedgerViews);
      document.getElementById(id)?.addEventListener('change', renderSalaryAndLedgerViews);
    });

    document.getElementById('hrPrintEmployeesBtn')?.addEventListener('click', () =>
      printTableElement('employeesDataTable', 'Employees Directory')
    );
    document.getElementById('hrPrintAttendanceBtn')?.addEventListener('click', () =>
      printTableElement('attendanceMarkingTable', 'Daily Attendance')
    );
    document.getElementById('hrPrintAttendanceListBtn')?.addEventListener('click', () =>
      printTableElement('attendanceListDataTable', 'Saved Attendance List')
    );
    document.getElementById('hrPrintSalaryBtn')?.addEventListener('click', () =>
      printTableElement('salaryDataTable', 'Monthly Salary Sheet')
    );

    refreshAllHRViews();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initHRModule);
  } else {
    initHRModule();
  }
})();


// ============================================================================
// AMR MANAGEMENT SYSTEM - COMPLETE REPORTS SUBHEAD MODULE
// (ALL MASTER HEADS & SUBHEADS INCLUDING SETTLEMENT, STATEMENT, PEPSI, LOANS)
// ============================================================================
(function () {
  if (window.__amrReportsSubheadFullLoaded) return;
  window.__amrReportsSubheadFullLoaded = true;

  const EXPENSE_KEY = 'amr_daily_expense_records';
  const RAW_KEY = 'amr_raw_material_records';
  const BILLS_KEY = 'amr_bills_records';
  const SETTLEMENT_KEY = 'amr_settlement_records';
  const STATEMENT_KEY = 'amr_statement_records';
  const PEPSI_KEY = 'amr_pepsi_records';
  const TAX_KEY = 'amr_tax_records';
  const LEDGER_KEY = 'amr_general_ledger';
  const ACCOUNTS_KEY = 'amr_accounts_list';

  const LOAN_KEYS = [
    'amr_hr_advance_loan_account_v1',
    'amr_advance_loan_account_v1',
    'amr_hr_loans_v1',
    'amr_hr_loan_ledger_v1',
    'amr_loans_v1',
    'amr_loans',
    'loans'
  ];

  let editingEntryRef = null;
  let currentFilteredEntries = [];
  let isRenderingReports = false;

  function toAmount(val) {
    const n = parseFloat(String(val ?? 0).replace(/[^0-9.-]+/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  function formatMoney(val) {
    const n = toAmount(val);
    return n < 0 ? `-${Math.abs(n).toFixed(2)}` : n.toFixed(2);
  }

  function todayISO() {
    return new Date().toISOString().split('T')[0];
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readArray(key) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function writeArray(key, arr) {
    localStorage.setItem(key, JSON.stringify(Array.isArray(arr) ? arr : []));
  }

  function getConfiguredAccounts() {
    const names = [];
    const seen = new Set();

    const addName = (val) => {
      const clean = String(val ?? '').trim();
      if (!clean || /^(--|select|all\b)/i.test(clean)) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        names.push(clean);
      }
    };

    if (typeof window.getAmrAccounts === 'function') {
      const list = window.getAmrAccounts();
      if (Array.isArray(list)) {
        list.forEach((a) => addName(typeof a === 'string' ? a : a?.name));
      }
    }

    [
      ACCOUNTS_KEY,
      'amr_accounts_v1',
      'amr_accounts',
      'amr_add_accounts_v1',
      'amr_add_accounts',
      'amr_custom_accounts',
      'amr_account_heads'
    ].forEach((key) => {
      readArray(key).forEach((a) =>
        addName(
          typeof a === 'string'
            ? a
            : a?.name || a?.accountName || a?.account_name || a?.head || a?.title
        )
      );
    });

    return names;
  }

  function resolveVoucher(entryObj, subheadLabel, masterHead) {
    if (window.amrVoucher && window.amrVoucher.isAccountMasterHead(masterHead)) {
      return '';
    }
    const existing = String(
      entryObj?.voucherCode || entryObj?.voucherNo || entryObj?.voucher || ''
    ).trim();
    if (existing) return existing;

    if (window.amrVoucher && typeof window.amrVoucher.issueVoucherForEntry === 'function') {
      const issued = window.amrVoucher.issueVoucherForEntry({
        masterHead,
        subhead: subheadLabel,
        date: entryObj?.date || entryObj?.loanDate || todayISO(),
        existingId: entryObj?.id || ''
      });
      return issued.voucherCode || '';
    }
    return '';
  }

  // --------------------------------------------------------------------------
  // 1. AGGREGATE ENTRIES FROM ALL MASTER HEADS & SUBHEADS
  // --------------------------------------------------------------------------
  function collectAllSubheadEntries() {
    const unified = [];
    const seenRawIds = new Set();
    const seenLoanIds = new Set();

    // Settlement entries
    readArray(SETTLEMENT_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `set_${idx}`);
      const rawAmt = item.amount ?? item.netAmount ?? item.totalAmount ?? item.balance ?? 0;
      const numAmt = toAmount(rawAmt);
      const isCredit = String(item.type || '').toLowerCase() === 'credit' || numAmt < 0;
      const subhead = item.subhead ? `Settlement - ${item.subhead}` : 'Settlement';
      const date = String(item.date || todayISO()).slice(0, 10);
      const title = item.title || item.partyName || item.party || item.description || 'Settlement Entry';

      unified.push({
        uid: `settlement::${SETTLEMENT_KEY}::${id}`,
        sourceKey: SETTLEMENT_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'settlement'),
        subhead,
        date,
        account: String(item.account || item.accountHead || item.bankAccount || '').trim(),
        title,
        description: item.description || item.remarks || title,
        amount: Math.abs(numAmt),
        type: isCredit ? 'credit' : 'debit',
        rawItem: item
      });
    });

    // Bank Statement entries
    readArray(STATEMENT_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `stm_${idx}`);
      const debit = Math.abs(toAmount(item.debit));
      const credit = Math.abs(toAmount(item.credit));
      const signedAmt = toAmount(item.amount);
      const isCredit = credit > 0 && debit === 0 ? true : signedAmt > 0 && debit === 0;
      const amount = isCredit ? credit || Math.abs(signedAmt) : debit || Math.abs(signedAmt);
      const subhead = item.subhead ? `Bank Statement - ${item.subhead}` : 'Bank Statement';
      const date = String(item.date || todayISO()).slice(0, 10);
      const title = item.description || item.particulars || item.title || 'Bank Statement Entry';

      unified.push({
        uid: `statement::${STATEMENT_KEY}::${id}`,
        sourceKey: STATEMENT_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'statement'),
        subhead,
        date,
        account: String(item.account || item.bankName || item.bankAccount || '').trim(),
        title,
        description: item.description || item.remarks || title,
        amount,
        type: isCredit ? 'credit' : 'debit',
        rawItem: item
      });
    });

    // Pepsi inventory / ledger entries
    readArray(PEPSI_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `pep_${idx}`);
      const qty = toAmount(item.qty || item.quantity);
      const rate = toAmount(item.rate || item.unitPrice);
      const rawAmt = toAmount(item.totalAmount ?? item.totalCost ?? item.amount) || qty * rate;
      const isCredit = String(item.type || '').toLowerCase() === 'credit';
      const subhead = item.subhead ? `Pepsi - ${item.subhead}` : 'Pepsi';
      const date = String(item.date || todayISO()).slice(0, 10);
      const title = item.itemName || item.name || item.title || item.description || 'Pepsi Entry';

      unified.push({
        uid: `pepsi::${PEPSI_KEY}::${id}`,
        sourceKey: PEPSI_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'pepsi'),
        subhead,
        date,
        account: String(item.account || item.accountHead || '').trim(),
        title,
        description:
          item.description ||
          (qty && rate ? `${title} (${qty} x ${rate.toFixed(2)})` : title),
        amount: Math.abs(rawAmt),
        type: isCredit ? 'credit' : 'debit',
        rawItem: item
      });
    });

    // Raw Material entries
    readArray(RAW_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `raw_${idx}`);
      seenRawIds.add(id);
      const qty = toAmount(item.qty);
      const unitPrice = toAmount(item.unitPrice);
      const amount = Math.abs(toAmount(item.totalCost) || qty * unitPrice);
      const subhead = item.subhead ? `Raw Material - ${item.subhead}` : 'Raw Material';
      const date = String(item.date || todayISO()).slice(0, 10);

      unified.push({
        uid: `raw::${RAW_KEY}::${id}`,
        sourceKey: RAW_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'raw_material'),
        subhead,
        date,
        account: String(item.account || item.accountHead || '').trim(),
        title: item.name || 'Raw Material Stock',
        description:
          item.description ||
          `${item.name || 'Raw Material'} (${qty} x ${unitPrice.toFixed(2)})`,
        amount,
        type: 'debit',
        rawItem: item
      });
    });

    // Daily Expense entries
    readArray(EXPENSE_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `exp_${idx}`);
      const amount = Math.abs(toAmount(item.amount));
      const isCredit = String(item.type || '').toLowerCase() === 'credit';
      const acc = String(item.account || item.bankAccount || item.category || '').trim();
      const desc = String(item.description || item.title || 'Daily Expense').trim();
      const subhead = 'Daily Expense';
      const date = String(item.date || todayISO()).slice(0, 10);

      unified.push({
        uid: `exp::${EXPENSE_KEY}::${id}`,
        sourceKey: EXPENSE_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'expense'),
        subhead,
        date,
        account: acc,
        title: item.title || desc,
        description: desc,
        amount,
        type: isCredit ? 'credit' : 'debit',
        rawItem: item
      });
    });

    // Bills entries
    readArray(BILLS_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `bill_${idx}`);
      const amount = Math.abs(toAmount(item.amount));
      const subhead = item.subhead ? `Bill - ${item.subhead}` : 'All Bill';
      const date = String(item.date || todayISO()).slice(0, 10);

      unified.push({
        uid: `bill::${BILLS_KEY}::${id}`,
        sourceKey: BILLS_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'bills'),
        subhead,
        date,
        account: String(item.account || '').trim(),
        title: item.title || item.consumerNo || 'Bill Entry',
        description: item.notes || item.title || 'Bill Entry',
        amount,
        type: 'debit',
        rawItem: item
      });
    });

    // Tax entries
    readArray(TAX_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const id = String(item.id || `tax_${idx}`);
      const amount = Math.abs(toAmount(item.amount ?? item.taxAmount ?? item.totalAmount));
      const isCredit = String(item.type || '').toLowerCase() === 'credit';
      const subhead = item.subhead ? `Tax - ${item.subhead}` : 'Tax';
      const date = String(item.date || todayISO()).slice(0, 10);
      const title = item.title || item.taxType || item.description || 'Tax Entry';

      unified.push({
        uid: `tax::${TAX_KEY}::${id}`,
        sourceKey: TAX_KEY,
        recordId: id,
        voucherCode: resolveVoucher(item, subhead, 'tax'),
        subhead,
        date,
        account: String(item.account || item.accountHead || '').trim(),
        title,
        description: item.description || title,
        amount,
        type: isCredit ? 'credit' : 'debit',
        rawItem: item
      });
    });

    // Loan entries across known loan storage keys
    LOAN_KEYS.forEach((key) => {
      readArray(key).forEach((loan, idx) => {
        if (!loan || typeof loan !== 'object') return;
        const id = String(loan.id || `${key}_${idx}`);
        const dedupeKey = `${String(loan.voucherCode || loan.id || idx)}::${String(loan.code || '')}::${String(loan.date || '')}`;
        if (seenLoanIds.has(dedupeKey)) return;
        seenLoanIds.add(dedupeKey);

        const rawAmt =
          loan.amount ??
          loan.loanAmount ??
          loan.loan_amount ??
          loan.advanceAmount ??
          loan.totalAmount ??
          0;
        const amount = Math.abs(toAmount(rawAmt));
        const borrowerOrDesc =
          loan.employeeName ||
          loan.employee ||
          loan.borrower ||
          loan.name ||
          loan.description ||
          loan.remarks ||
          'Loan Entry';
        const accName = String(
          loan.account || loan.bankAccount || loan.subhead || 'Advance Loan'
        ).trim();
        const subhead = loan.subhead || 'Loan';
        const date = String(loan.date || loan.loanDate || todayISO()).slice(0, 10);

        unified.push({
          uid: `loan::${key}::${id}`,
          sourceKey: key,
          recordId: id,
          voucherCode: resolveVoucher(loan, subhead, 'loan'),
          subhead,
          date,
          account: accName,
          title: borrowerOrDesc,
          description:
            loan.description && loan.description !== borrowerOrDesc
              ? `${borrowerOrDesc} - ${loan.description}`
              : borrowerOrDesc,
          amount,
          type: String(loan.type || '').toLowerCase() === 'credit' ? 'credit' : 'debit',
          rawItem: loan
        });
      });
    });

    // General Ledger entries (skip auto-linked raw material and daily expense entries)
    readArray(LEDGER_KEY).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const src = String(item.source || '').trim();
      if (src === 'Daily Expense') return;

      const refId = String(item.referenceId || '');
      if (refId && seenRawIds.has(refId)) return;

      const id = String(item.id || `led_${idx}`);
      const debit = Math.abs(toAmount(item.debit));
      const credit = Math.abs(toAmount(item.credit));
      const isCredit = credit > 0 && debit === 0;
      const amount = isCredit ? credit : debit || Math.abs(toAmount(item.amount));
      const subhead = src || item.subhead || 'Ledger';
      const date = String(item.date || todayISO()).slice(0, 10);
      const isAccountHead = window.amrVoucher
        ? window.amrVoucher.isAccountMasterHead(item.masterHead) ||
          window.amrVoucher.isAccountMasterHead(subhead)
        : false;

      unified.push({
        uid: `led::${LEDGER_KEY}::${id}`,
        sourceKey: LEDGER_KEY,
        recordId: id,
        voucherCode: isAccountHead ? '' : resolveVoucher(item, subhead, 'ledger'),
        subhead,
        date,
        account: String(item.account || item.bankSource || '').trim(),
        title: item.description || 'Ledger Entry',
        description: item.description || 'Ledger Entry',
        amount,
        type: isCredit ? 'credit' : 'debit',
        rawItem: item
      });
    });

    unified.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return unified;
  }

  // --------------------------------------------------------------------------
  // 2. REPORTS VIEW BINDING & FILTERS
  // --------------------------------------------------------------------------
  function findReportsHost() {
    const byId =
      document.getElementById('Reports-view') ||
      document.getElementById('reports-view') ||
      document.getElementById('reportsSection') ||
      document.getElementById('reports') ||
      document.querySelector('[id*="report" i] section, [id*="report" i].view-panel, [id*="report" i]');

    if (byId) return byId;

    const panels = document.querySelectorAll('section, .view-panel, .tab-pane, .content-panel, main > div');
    for (const el of panels) {
      const heading = el.querySelector('h1, h2, h3, h4');
      if (heading && /\breports?\b/i.test(heading.textContent || '')) {
        return el;
      }
    }
    return null;
  }

  function ensureReportsUI() {
    const host = findReportsHost();
    if (!host) return null;

    if (!document.getElementById('amrReportsTableBody')) {
      let panel = document.getElementById('amrReportsSubheadPanel');
      if (!panel) {
        panel = document.createElement('div');
        panel.id = 'amrReportsSubheadPanel';
        panel.style.cssText = 'margin-top: 16px; color: #fff;';
        panel.innerHTML = `
          <div style="background: rgba(15, 23, 42, 0.7); padding: 14px; border-radius: 8px; margin-bottom: 16px; border: 1px solid rgba(255,255,255,0.12); display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end;">
            <div>
              <label for="amrRepAccountSelect" style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 4px;">Account Head</label>
              <select id="amrRepAccountSelect" style="padding: 8px 12px; background: #1e293b; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff; min-width: 180px;">
                <option value="all">All Accounts</option>
              </select>
            </div>

            <div>
              <label for="amrRepSubheadSelect" style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 4px;">Subhead</label>
              <select id="amrRepSubheadSelect" style="padding: 8px 12px; background: #1e293b; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff; min-width: 170px;">
                <option value="all">All Subheads</option>
              </select>
            </div>

            <div>
              <label for="amrRepDateRange" style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 4px;">Date Range</label>
              <select id="amrRepDateRange" style="padding: 8px 12px; background: #1e293b; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff;">
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="month">This Month</option>
                <option value="custom">Custom Range</option>
              </select>
            </div>

            <div id="amrRepCustomDates" style="display: none; gap: 10px;">
              <div>
                <label for="amrRepDateFrom" style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 4px;">From</label>
                <input type="date" id="amrRepDateFrom" style="padding: 7px 10px; background: #1e293b; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff;">
              </div>
              <div>
                <label for="amrRepDateTo" style="font-size: 12px; color: #94a3b8; display: block; margin-bottom: 4px;">To</label>
                <input type="date" id="amrRepDateTo" style="padding: 7px 10px; background: #1e293b; border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff;">
              </div>
            </div>

            <button type="button" id="amrRepResetBtn" style="background: rgba(255,255,255,0.1); color: #fff; border: 1px solid rgba(255,255,255,0.2); padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 12px;">Reset</button>
            <button type="button" id="amrRepPrintListBtn" style="background: #0284c7; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600;">Print Report</button>
          </div>

          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px;">
            <div style="background: rgba(255,255,255,0.05); padding: 12px 14px; border-radius: 8px;">
              <span style="font-size: 12px; color: #94a3b8;">Entries</span>
              <h3 id="amrRepCount" style="margin: 4px 0 0; font-size: 18px; color: #fff;">0</h3>
            </div>
            <div style="background: rgba(255,255,255,0.05); padding: 12px 14px; border-radius: 8px;">
              <span style="font-size: 12px; color: #94a3b8;">Total Debit / Expense</span>
              <h3 id="amrRepDebit" style="margin: 4px 0 0; font-size: 18px; color: #f87171;">0.00</h3>
            </div>
            <div style="background: rgba(255,255,255,0.05); padding: 12px 14px; border-radius: 8px;">
              <span style="font-size: 12px; color: #94a3b8;">Total Credit</span>
              <h3 id="amrRepCredit" style="margin: 4px 0 0; font-size: 18px; color: #4ade80;">0.00</h3>
            </div>
          </div>

          <div style="background: rgba(255,255,255,0.05); padding: 14px; border-radius: 8px; overflow-x: auto;">
            <table style="width: 100%; border-collapse: collapse; text-align: left; color: #fff;">
              <thead>
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.15);">
                  <th style="padding: 10px 8px;">Date</th>
                  <th style="padding: 10px 8px;">Voucher</th>
                  <th style="padding: 10px 8px;">Subhead</th>
                  <th style="padding: 10px 8px;">Account</th>
                  <th style="padding: 10px 8px;">Description</th>
                  <th style="padding: 10px 8px; text-align: right;">Amount</th>
                  <th style="padding: 10px 8px; text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody id="amrReportsTableBody"></tbody>
            </table>
          </div>
        `;
        host.appendChild(panel);
      }
    }

    if (!host.dataset.amrReportsBound) {
      host.dataset.amrReportsBound = '1';
      bindReportEvents(host);
    }

    return host;
  }

  function populateReportFilterDropdowns(allEntries) {
    const accSel = document.getElementById('amrRepAccountSelect');
    const subSel = document.getElementById('amrRepSubheadSelect');

    if (accSel) {
      const prevAcc = accSel.value;
      const accSet = new Set(getConfiguredAccounts());
      allEntries.forEach((e) => {
        if (e.account) accSet.add(e.account);
      });
      const sortedAccs = Array.from(accSet).sort((a, b) => a.localeCompare(b));

      accSel.innerHTML =
        '<option value="all">All Accounts</option>' +
        sortedAccs.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
      const matchedAcc = sortedAccs.find((a) => a.toLowerCase() === prevAcc.toLowerCase());
      accSel.value = matchedAcc || 'all';
    }

    if (subSel) {
      const prevSub = subSel.value;
      const subSet = new Set([
        'Settlement',
        'Bank Statement',
        'Pepsi',
        'Raw Material',
        'Daily Expense',
        'All Bill',
        'Loan',
        'Tax',
        'Ledger'
      ]);
      allEntries.forEach((e) => {
        if (e.subhead) subSet.add(e.subhead);
      });
      const sortedSubs = Array.from(subSet).sort((a, b) => a.localeCompare(b));

      subSel.innerHTML =
        '<option value="all">All Subheads</option>' +
        sortedSubs.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
      subSel.value = sortedSubs.includes(prevSub) ? prevSub : 'all';
    }
  }

  function filterReportEntries(allEntries) {
    const accVal = (document.getElementById('amrRepAccountSelect')?.value || 'all').toLowerCase();
    const subVal = (document.getElementById('amrRepSubheadSelect')?.value || 'all').toLowerCase();
    const rangeVal = document.getElementById('amrRepDateRange')?.value || 'all';
    const customBox = document.getElementById('amrRepCustomDates');

    if (customBox) {
      customBox.style.display = rangeVal === 'custom' ? 'flex' : 'none';
    }

    const nowStr = todayISO();
    const monthPrefix = nowStr.slice(0, 7);
    const fromStr = document.getElementById('amrRepDateFrom')?.value || '';
    const toStr = document.getElementById('amrRepDateTo')?.value || '';

    return allEntries.filter((entry) => {
      if (accVal !== 'all' && entry.account.toLowerCase() !== accVal) return false;
      if (subVal !== 'all' && entry.subhead.toLowerCase() !== subVal) return false;

      const d = String(entry.date || '').slice(0, 10);
      if (rangeVal === 'today') return d === nowStr;
      if (rangeVal === 'month') return d.startsWith(monthPrefix);
      if (rangeVal === 'custom') {
        if (fromStr && d < fromStr) return false;
        if (toStr && d > toStr) return false;
      }
      return true;
    });
  }

  function resyncDailyExpenseLedgerIfNeeded(sourceKey) {
    if (sourceKey !== EXPENSE_KEY) return;
    try {
      const expRecords = readArray(EXPENSE_KEY);
      const existingLedger = readArray(LEDGER_KEY);
      const nonExpense = existingLedger.filter((item) => item?.source !== 'Daily Expense');
      const prevByRef = new Map(
        existingLedger
          .filter((item) => item?.source === 'Daily Expense' && item?.referenceId)
          .map((item) => [String(item.referenceId), item])
      );

      const mapped = expRecords.map((r) => {
        const amt = Math.abs(toAmount(r.amount));
        const accName = r.account || r.category || 'Daily Expense';
        const expVoucher = String(r.voucherCode || r.voucherNo || r.voucher || '').trim();
        const prevLed = prevByRef.get(String(r.id));
        const ledId = prevLed?.id || `led_exp_${r.id}`;
        const ledIssued = window.amrVoucher
          ? window.amrVoucher.issueVoucherForEntry({
              masterHead: 'ledger',
              subhead: 'Ledger',
              date: r.date || todayISO(),
              existingId: ledId,
              existingVoucher: prevLed?.voucherCode || prevLed?.voucherNo || ''
            })
          : {
              id: ledId,
              voucherCode: prevLed?.voucherCode || ''
            };

        return {
          id: ledIssued.id,
          referenceId: r.id,
          date: r.date || todayISO(),
          source: 'Daily Expense',
          subhead: 'Daily Expense',
          sourceVoucher: expVoucher,
          voucherNo: ledIssued.voucherCode,
          voucherCode: ledIssued.voucherCode,
          voucher: ledIssued.voucherCode,
          account: accName,
          description: expVoucher
            ? `[${expVoucher}] ${r.description || r.title || accName}`
            : r.description || r.title || accName,
          debit: amt,
          credit: 0,
          amount: amt
        };
      });

      writeArray(LEDGER_KEY, [...mapped, ...nonExpense]);
    } catch {
      // Ignore sync errors
    }
  }

  // --------------------------------------------------------------------------
  // 3. EDIT, DELETE & PRINT VOUCHER / REPORT ACTIONS
  // --------------------------------------------------------------------------
  function ensureEditEntryModal() {
    let modal = document.getElementById('amrReportEditModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'amrReportEditModal';
    modal.style.cssText =
      'display:none;position:fixed;inset:0;background:rgba(2,6,23,0.8);z-index:99999;align-items:center;justify-content:center;padding:16px;';

    modal.innerHTML = `
      <div style="background:#0f172a;border:1px solid rgba(255,255,255,0.16);border-radius:10px;width:100%;max-width:440px;padding:20px;color:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;font-size:17px;">Edit Entry</h3>
          <button type="button" id="amrCloseRepEditBtn" style="background:transparent;border:none;color:#94a3b8;font-size:22px;cursor:pointer;">&times;</button>
        </div>
        <form id="amrReportEditForm" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Date</label>
            <input type="date" id="repEditDate" required style="width:100%;padding:8px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Account Head</label>
            <select id="repEditAccount" style="width:100%;padding:8px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;"></select>
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Description / Title</label>
            <input type="text" id="repEditDesc" required style="width:100%;padding:8px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div>
            <label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px;">Amount</label>
            <input type="number" step="0.01" min="0" id="repEditAmount" required style="width:100%;padding:8px;background:#1e293b;border:1px solid rgba(255,255,255,0.18);border-radius:6px;color:#fff;">
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
            <button type="button" id="amrCancelRepEditBtn" style="background:#334155;color:#fff;border:none;padding:8px 14px;border-radius:6px;cursor:pointer;">Cancel</button>
            <button type="submit" style="background:#2563eb;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-weight:600;">Update Entry</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => {
      modal.style.display = 'none';
      editingEntryRef = null;
    };

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    modal.querySelector('#amrCloseRepEditBtn')?.addEventListener('click', closeModal);
    modal.querySelector('#amrCancelRepEditBtn')?.addEventListener('click', closeModal);

    modal.querySelector('#amrReportEditForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingEntryRef) return;

      const nextDate = modal.querySelector('#repEditDate')?.value || todayISO();
      const nextAcc = (modal.querySelector('#repEditAccount')?.value || '').trim();
      const nextDesc = (modal.querySelector('#repEditDesc')?.value || '').trim();
      const nextAmt = Math.abs(toAmount(modal.querySelector('#repEditAmount')?.value));

      const { sourceKey, recordId } = editingEntryRef;
      const list = readArray(sourceKey);

      const updated = list.map((rec, idx) => {
        const id = String(rec?.id || `${sourceKey}_${idx}`);
        if (id !== recordId) return rec;

        if (sourceKey === RAW_KEY) {
          const qty = Math.max(1, toAmount(rec.qty) || 1);
          return {
            ...rec,
            date: nextDate,
            account: nextAcc,
            name: nextDesc || rec.name,
            description: nextDesc || rec.description,
            unitPrice: nextAmt / qty,
            totalCost: nextAmt
          };
        }

        if (sourceKey === PEPSI_KEY) {
          const qty = Math.max(1, toAmount(rec.qty || rec.quantity) || 1);
          return {
            ...rec,
            date: nextDate,
            account: nextAcc,
            itemName: nextDesc || rec.itemName,
            title: nextDesc || rec.title,
            description: nextDesc || rec.description,
            rate: nextAmt / qty,
            amount: nextAmt,
            totalAmount: nextAmt
          };
        }

        if (sourceKey === STATEMENT_KEY) {
          const wasCredit = toAmount(rec.credit) > 0 && toAmount(rec.debit) === 0;
          return {
            ...rec,
            date: nextDate,
            account: nextAcc,
            description: nextDesc,
            debit: wasCredit ? 0 : nextAmt,
            credit: wasCredit ? nextAmt : 0,
            amount: nextAmt
          };
        }

        if (sourceKey === LEDGER_KEY) {
          const isCredit = toAmount(rec.credit) > 0 && toAmount(rec.debit) === 0;
          return {
            ...rec,
            date: nextDate,
            account: nextAcc,
            subhead: nextAcc || rec.subhead,
            description: nextDesc,
            debit: isCredit ? 0 : nextAmt,
            credit: isCredit ? nextAmt : 0,
            amount: nextAmt
          };
        }

        if (LOAN_KEYS.includes(sourceKey)) {
          return {
            ...rec,
            date: nextDate,
            loanDate: nextDate,
            account: nextAcc,
            bankAccount: nextAcc,
            description: nextDesc,
            remarks: nextDesc,
            amount: nextAmt,
            loanAmount: nextAmt
          };
        }

        return {
          ...rec,
          date: nextDate,
          account: nextAcc,
          category: nextAcc || rec.category,
          bankAccount: nextAcc,
          title: nextDesc,
          description: nextDesc,
          amount: nextAmt
        };
      });

      writeArray(sourceKey, updated);

      if (sourceKey === RAW_KEY || sourceKey === BILLS_KEY) {
        const prefix = sourceKey === RAW_KEY ? 'led_raw_' : 'led_bill_';
        const ledList = readArray(LEDGER_KEY).map((l) => {
          if (l && (l.id === prefix + recordId || l.referenceId === recordId)) {
            return {
              ...l,
              date: nextDate,
              account: nextAcc,
              description: nextDesc,
              debit: nextAmt
            };
          }
          return l;
        });
        writeArray(LEDGER_KEY, ledList);
      } else if (sourceKey === EXPENSE_KEY) {
        resyncDailyExpenseLedgerIfNeeded(sourceKey);
      }

      closeModal();
      notifyAllModules();
    });

    return modal;
  }

  function openEditForEntry(entry) {
    editingEntryRef = { sourceKey: entry.sourceKey, recordId: entry.recordId };
    const modal = ensureEditEntryModal();
    const accSel = modal.querySelector('#repEditAccount');
    const accounts = getConfiguredAccounts();
    if (accSel) {
      accSel.innerHTML =
        '<option value="">-- None --</option>' +
        accounts.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
      accSel.value = entry.account || '';
    }

    modal.querySelector('#repEditDate').value = String(entry.date || todayISO()).slice(0, 10);
    modal.querySelector('#repEditDesc').value = entry.title || entry.description || '';
    modal.querySelector('#repEditAmount').value = toAmount(entry.amount).toFixed(2);
    modal.style.display = 'flex';
  }

  function deleteReportEntry(entry) {
    if (!confirm(`Delete "${entry.title}" (${entry.subhead})?`)) return;

    const list = readArray(entry.sourceKey);
    const filtered = list.filter(
      (rec, idx) => String(rec?.id || `${entry.sourceKey}_${idx}`) !== entry.recordId
    );
    writeArray(entry.sourceKey, filtered);

    if (entry.sourceKey === RAW_KEY || entry.sourceKey === BILLS_KEY) {
      const prefix = entry.sourceKey === RAW_KEY ? 'led_raw_' : 'led_bill_';
      const ledFiltered = readArray(LEDGER_KEY).filter(
        (l) => l && l.id !== prefix + entry.recordId && l.referenceId !== entry.recordId
      );
      writeArray(LEDGER_KEY, ledFiltered);
    } else if (entry.sourceKey === EXPENSE_KEY) {
      resyncDailyExpenseLedgerIfNeeded(entry.sourceKey);
    }

    notifyAllModules();
  }

  function printVoucherForEntry(entry) {
    const win = window.open('', '_blank', 'width=720,height=600');
    if (!win) {
      alert('Pop-up blocked. Please allow pop-ups to print voucher.');
      return;
    }

    const voucherLabel = entry.voucherCode || entry.recordId;

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Voucher - ${escapeHtml(voucherLabel)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 28px; color: #111827; }
          .voucher { border: 1px solid #d1d5db; border-radius: 8px; padding: 24px; max-width: 640px; margin: 0 auto; }
          .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #111827; padding-bottom: 12px; margin-bottom: 18px; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .lbl { color: #6b7280; font-weight: 600; }
          .amt { font-size: 18px; font-weight: 700; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <div class="voucher">
          <div class="hdr">
            <div>
              <h2 style="margin:0;">AMR Management System</h2>
              <small>Entry / Payment Voucher</small>
            </div>
            <div style="text-align:right;">
              <div><strong>Voucher ID:</strong> ${escapeHtml(voucherLabel)}</div>
              <div><strong>Entry ID:</strong> ${escapeHtml(entry.recordId)}</div>
              <div><strong>Date:</strong> ${escapeHtml(entry.date)}</div>
            </div>
          </div>
          <div class="row"><span class="lbl">Subhead:</span><span>${escapeHtml(entry.subhead)}</span></div>
          <div class="row"><span class="lbl">Account Head:</span><span>${escapeHtml(entry.account || 'N/A')}</span></div>
          <div class="row"><span class="lbl">Description:</span><span>${escapeHtml(entry.description)}</span></div>
          <div class="row"><span class="lbl">Entry Type:</span><span>${entry.type === 'credit' ? 'Credit' : 'Debit'}</span></div>
          <div class="row"><span class="lbl">Amount:</span><span class="amt">${formatMoney(entry.amount)}</span></div>
          <div style="margin-top:24px;display:flex;justify-content:space-between;">
            <button onclick="window.print()">Print Voucher</button>
            <button onclick="window.close()">Close</button>
          </div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
  }

  function printFilteredReport(entries) {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;

    const rowsHtml = entries
      .map(
        (e) => `
        <tr>
          <td>${escapeHtml(e.date)}</td>
          <td>${escapeHtml(e.voucherCode || '-')}</td>
          <td>${escapeHtml(e.subhead)}</td>
          <td>${escapeHtml(e.account || '-')}</td>
          <td>${escapeHtml(e.description)}</td>
          <td style="text-align:right;">${formatMoney(e.amount)}</td>
        </tr>`
      )
      .join('');

    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>AMR Subheads Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
          table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 13px; }
          th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; }
          th { background: #f3f4f6; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <h2>AMR Management System — Subheads Report</h2>
        <button onclick="window.print()">Print Report</button>
        <table>
          <thead>
            <tr><th>Date</th><th>Voucher</th><th>Subhead</th><th>Account</th><th>Description</th><th style="text-align:right;">Amount</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `);
    win.document.close();
  }

  // --------------------------------------------------------------------------
  // 4. RENDER & SYNC
  // --------------------------------------------------------------------------
  function renderReportsSubheadView() {
    if (isRenderingReports) return;
    isRenderingReports = true;

    try {
      const host = ensureReportsUI();
      if (!host) return;

      const allEntries = collectAllSubheadEntries();
      populateReportFilterDropdowns(allEntries);
      const filtered = filterReportEntries(allEntries);
      currentFilteredEntries = filtered;

      let totalDebit = 0;
      let totalCredit = 0;
      filtered.forEach((e) => {
        if (e.type === 'credit') totalCredit += e.amount;
        else totalDebit += e.amount;
      });

      const countEl = document.getElementById('amrRepCount');
      const debitEl = document.getElementById('amrRepDebit');
      const creditEl = document.getElementById('amrRepCredit');
      if (countEl) countEl.textContent = String(filtered.length);
      if (debitEl) debitEl.textContent = formatMoney(totalDebit);
      if (creditEl) creditEl.textContent = formatMoney(totalCredit);

      const tbody = document.getElementById('amrReportsTableBody');
      if (!tbody) return;

      if (!filtered.length) {
        tbody.innerHTML =
          '<tr><td colspan="7" style="padding:18px;text-align:center;color:#94a3b8;">No entries match the selected filters.</td></tr>';
        return;
      }

      tbody.innerHTML = '';
      filtered.forEach((entry) => {
        const tr = document.createElement('tr');
        tr.style.borderBottom = '1px solid rgba(255,255,255,0.08)';
        const amtColor = entry.type === 'credit' ? '#4ade80' : '#f87171';

        tr.innerHTML = `
          <td style="padding:10px 8px;color:#94a3b8;white-space:nowrap;">${escapeHtml(entry.date)}</td>
          <td style="padding:10px 8px;color:#93c5fd;font-weight:500;white-space:nowrap;">${escapeHtml(entry.voucherCode || '-')}</td>
          <td style="padding:10px 8px;color:#fff;font-weight:500;">${escapeHtml(entry.subhead)}</td>
          <td style="padding:10px 8px;color:#93c5fd;">${escapeHtml(entry.account || '-')}</td>
          <td style="padding:10px 8px;color:#e2e8f0;">${escapeHtml(entry.description)}</td>
          <td style="padding:10px 8px;color:${amtColor};font-weight:600;text-align:right;white-space:nowrap;">${formatMoney(entry.amount)}</td>
          <td style="padding:10px 8px;text-align:right;white-space:nowrap;"></td>
        `;

        const actCell = tr.lastElementChild;

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.textContent = 'Edit';
        editBtn.style.cssText =
          'background:#2563eb;color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;';
        editBtn.addEventListener('click', () => openEditForEntry(entry));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.textContent = 'Delete';
        delBtn.style.cssText =
          'background:#ef4444;color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;font-size:11px;margin-right:4px;';
        delBtn.addEventListener('click', () => deleteReportEntry(entry));

        const printBtn = document.createElement('button');
        printBtn.type = 'button';
        printBtn.textContent = 'Print Voucher';
        printBtn.style.cssText =
          'background:#0f766e;color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;font-size:11px;';
        printBtn.addEventListener('click', () => printVoucherForEntry(entry));

        actCell.appendChild(editBtn);
        actCell.appendChild(delBtn);
        actCell.appendChild(printBtn);
        tbody.appendChild(tr);
      });
    } finally {
      isRenderingReports = false;
    }
  }

  function bindReportEvents(host) {
    [
      'amrRepAccountSelect',
      'amrRepSubheadSelect',
      'amrRepDateRange',
      'amrRepDateFrom',
      'amrRepDateTo'
    ].forEach((id) => {
      const el = host.querySelector(`#${id}`) || document.getElementById(id);
      if (el) {
        el.addEventListener('change', renderReportsSubheadView);
      }
    });

    const resetBtn = host.querySelector('#amrRepResetBtn') || document.getElementById('amrRepResetBtn');
    resetBtn?.addEventListener('click', () => {
      const accSel = document.getElementById('amrRepAccountSelect');
      const subSel = document.getElementById('amrRepSubheadSelect');
      const rangeSel = document.getElementById('amrRepDateRange');
      const fromInp = document.getElementById('amrRepDateFrom');
      const toInp = document.getElementById('amrRepDateTo');
      const customBox = document.getElementById('amrRepCustomDates');

      if (accSel) accSel.value = 'all';
      if (subSel) subSel.value = 'all';
      if (rangeSel) rangeSel.value = 'all';
      if (fromInp) fromInp.value = '';
      if (toInp) toInp.value = '';
      if (customBox) customBox.style.display = 'none';

      renderReportsSubheadView();
    });

    const printBtn =
      host.querySelector('#amrRepPrintListBtn') || document.getElementById('amrRepPrintListBtn');
    printBtn?.addEventListener('click', () => {
      printFilteredReport(currentFilteredEntries);
    });
  }

  function notifyAllModules() {
    [
      'amr_accounts_updated',
      'amr_ledger_updated',
      'amr_expenses_updated',
      'amr_bills_updated',
      'amr_raw_material_updated',
      'amr_loans_updated',
      'amr_settlement_updated',
      'amr_statement_updated',
      'amr_pepsi_updated'
    ].forEach((evt) => window.dispatchEvent(new CustomEvent(evt)));

    [
      'renderAccountsTable',
      'renderRawMaterialView',
      'renderBillsTable',
      'renderExpensesTable',
      'renderLedgerView'
    ].forEach((fnName) => {
      if (typeof window[fnName] === 'function') {
        try {
          window[fnName]();
        } catch {
          // Ignore individual renderer errors
        }
      }
    });

    renderReportsSubheadView();
  }

  window.renderReportsSubheadView = renderReportsSubheadView;

  [
    'amr_accounts_updated',
    'amr_ledger_updated',
    'amr_expenses_updated',
    'amr_bills_updated',
    'amr_raw_material_updated',
    'amr_loans_updated',
    'amr_settlement_updated',
    'amr_statement_updated',
    'amr_pepsi_updated',
    'storage'
  ].forEach((evtName) => {
    window.addEventListener(evtName, renderReportsSubheadView);
  });

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('a, button, [role="tab"], .nav-item, .menu-item, .sidebar-btn');
    if (trigger && /\breports?\b/i.test(trigger.textContent || '')) {
      setTimeout(renderReportsSubheadView, 50);
    }
  });

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', renderReportsSubheadView);
  } else {
    renderReportsSubheadView();
  }
})();

// ============================================================================
// AMR MANAGEMENT SYSTEM - MASTER HEAD CASCADE DELETE & RECOVERY MODULE
// ============================================================================
(function () {
  if (window.__amrMasterHeadDeleteRecoveryLoaded) return;
  window.__amrMasterHeadDeleteRecoveryLoaded = true;

  const RECOVERY_KEY = 'amr_deleted_master_backups_v1';
  const MAX_BACKUPS = 25;

  const MASTER_HEAD_CONFIG = {
    ACCOUNTS: {
      label: 'ACCOUNTS',
      accountSections: ['Bank Account', 'Cash Account', 'Asset', 'Liability', 'Expense', 'Income', 'Accounts'],
      keyPatterns: ['amr_accounts', 'amr_add_accounts', 'amr_custom_accounts', 'amr_account_heads', 'amr_record_files', 'amr_files'],
      exactKeys: ['amr_users']
    },
    BANKS: {
      label: 'BANKS',
      accountSections: ['Bank Account'],
      keyPatterns: ['settlement', 'statement', 'bank'],
      exactKeys: []
    },
    BILLS: {
      label: 'BILLS',
      accountSections: ['Expense'],
      keyPatterns: ['electricity', 'gas', 'ptcl', 'internet', 'pra', 'water', 'bill'],
      exactKeys: []
    },
    TAX: {
      label: 'TAX',
      accountSections: [],
      keyPatterns: ['nawaz', 'umer', 'abubakar', 'rehana', 'sadia', 'tax'],
      exactKeys: []
    },
    'SECTION BILLS': {
      label: 'SECTION BILLS',
      accountSections: [],
      keyPatterns: ['allama', 'cantt', 'gohadpur', 'home', 'other', 'section'],
      exactKeys: []
    },
    INVENTORIES: {
      label: 'INVENTORIES',
      accountSections: [],
      keyPatterns: ['pepsi', 'raw_material', 'raw-material', 'daily_expense', 'daily-expense', 'inventory'],
      exactKeys: []
    },
    HR: {
      label: 'HR',
      accountSections: [],
      keyPatterns: ['amr_hr_', 'employee', 'attendance', 'attendence', 'loan', 'salary', 'department'],
      exactKeys: []
    },
    REPORTS: {
      label: 'REPORTS',
      accountSections: [],
      keyPatterns: ['report', 'ledger'],
      exactKeys: []
    }
  };

  const PROTECTED_KEYS = new Set([
    RECOVERY_KEY,
    'amr_dash_transparent_boxes_v1',
    'amr_master_text_icon_color_v1',
    'amr_custom_wallpaper'
  ]);

  function canModify() {
    return typeof window.canModifyData === 'function' ? window.canModifyData() : true;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeParseArray(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function getBackups() {
    return safeParseArray(RECOVERY_KEY);
  }

  function saveBackups(backups) {
    try {
      localStorage.setItem(RECOVERY_KEY, JSON.stringify(backups.slice(0, MAX_BACKUPS)));
    } catch (err) {
      console.error('Failed to save recovery backup:', err);
    }
  }

  function findMatchingStorageKeys(masterKey) {
    const cfg = MASTER_HEAD_CONFIG[masterKey];
    if (!cfg) return [];

    const allKeys = Object.keys(localStorage).filter((k) => !PROTECTED_KEYS.has(k));
    const matched = new Set(cfg.exactKeys.filter((k) => localStorage.getItem(k) !== null));

    allKeys.forEach((k) => {
      const low = k.toLowerCase();
      if (cfg.keyPatterns.some((pat) => low.includes(pat.toLowerCase()))) {
        matched.add(k);
      }
    });

    return Array.from(matched);
  }

  function pruneAccountsListForMasterHead(masterKey) {
    const cfg = MASTER_HEAD_CONFIG[masterKey];
    if (!cfg) return null;

    const raw = localStorage.getItem('amr_accounts_list');
    if (!raw) return null;

    try {
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return null;

      if (masterKey === 'ACCOUNTS') {
        localStorage.setItem('amr_accounts_list', JSON.stringify([]));
        return list;
      }

      if (!cfg.accountSections.length) return null;
      const sectionsLower = new Set(cfg.accountSections.map((s) => s.toLowerCase()));
      const removed = [];
      const kept = list.filter((acc) => {
        const sec = String(acc?.section || acc?.type || '').toLowerCase();
        if (sectionsLower.has(sec)) {
          removed.push(acc);
          return false;
        }
        return true;
      });

      if (removed.length > 0) {
        localStorage.setItem('amr_accounts_list', JSON.stringify(kept));
        return removed;
      }
    } catch {}
    return null;
  }

  function refreshDependentViews() {
    if (typeof window.renderAccountsTable === 'function') window.renderAccountsTable();
    if (typeof window.populateAmrBankDropdowns === 'function') window.populateAmrBankDropdowns();
    if (typeof window.populateRawAccountSelect === 'function') window.populateRawAccountSelect();
    if (typeof window.renderSettlementTable === 'function') window.renderSettlementTable();
    if (typeof window.renderStatementTable === 'function') window.renderStatementTable();
    if (typeof window.renderRawMaterialView === 'function') window.renderRawMaterialView();
    if (typeof window.renderUsers === 'function') window.renderUsers();
    if (typeof window.applySubheadVisibility === 'function') window.applySubheadVisibility();
    window.dispatchEvent(new CustomEvent('amr_accounts_updated'));
  }

  function updateReminderBanner(backup) {
    const banner = document.getElementById('deleteReminderBanner');
    const textEl = document.getElementById('deleteReminderText');
    if (!banner || !textEl) return;

    if (!backup) {
      banner.style.display = 'none';
      return;
    }

    const keyCount = Object.keys(backup.storageSnapshot || {}).length;
    textEl.innerHTML =
      `<strong>Reminder:</strong> Deleted <strong>${escapeHtml(backup.masterHead)}</strong> and its subhead records (${keyCount} storage key(s) backed up). Click <strong>Recover Last Deleted Data</strong> to restore everything as before.`;
    banner.style.display = 'flex';
  }

  window.renderRecoveryBin = function () {
    const backups = getBackups();
    const countEl = document.getElementById('recoverySnapshotCount');
    const tbody = document.getElementById('recoverySnapshotsBody');
    if (countEl) countEl.textContent = String(backups.length);
    if (!tbody) return;

    if (!backups.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="padding: 12px; text-align: center; color: #64748b;">No deleted data backups available.</td></tr>';
      return;
    }

    tbody.innerHTML = backups
      .map((b) => {
        const keys = Object.keys(b.storageSnapshot || {});
        return `
          <tr style="border-bottom: 1px solid rgba(255,255,255,0.08);">
            <td style="padding: 8px; color: #94a3b8; white-space: nowrap;">${escapeHtml(b.deletedAtLabel)}</td>
            <td style="padding: 8px; font-weight: 600; color: #fff;">${escapeHtml(b.masterHead)}</td>
            <td style="padding: 8px; color: #cbd5e1;">${keys.length} key(s)</td>
            <td style="padding: 8px; text-align: right;">
              <button type="button" data-recover-id="${escapeHtml(b.id)}" style="background: #16a34a; color: #fff; border: none; padding: 5px 12px; border-radius: 5px; cursor: pointer; font-weight: 600; font-size: 11px;">
                Recover
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  };

  window.recoverMasterHeadBackup = function (backupId) {
    if (!canModify()) {
      alert('Viewer accounts are view-only and cannot recover data.');
      return;
    }

    const backups = getBackups();
    const idx = backups.findIndex((b) => b.id === backupId);
    if (idx === -1) return;

    const backup = backups[idx];
    const snapshot = backup.storageSnapshot || {};

    Object.entries(snapshot).forEach(([key, value]) => {
      if (value === null || value === undefined) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, value);
      }
    });

    if (Array.isArray(backup.removedAccountEntries) && backup.removedAccountEntries.length > 0) {
      const currentList = safeParseArray('amr_accounts_list');
      const existingIds = new Set(currentList.map((a) => a?.id || JSON.stringify(a)));
      const merged = [...currentList];
      backup.removedAccountEntries.forEach((acc) => {
        const sig = acc?.id || JSON.stringify(acc);
        if (!existingIds.has(sig)) {
          existingIds.add(sig);
          merged.push(acc);
        }
      });
      localStorage.setItem('amr_accounts_list', JSON.stringify(merged));
    }

    backups.splice(idx, 1);
    saveBackups(backups);

    updateReminderBanner(backups[0] || null);
    window.renderRecoveryBin();
    refreshDependentViews();
    alert(`Recovered all data for "${backup.masterHead}" back to its previous state.`);
  };

  function deleteMasterHeadCascade() {
    if (!canModify()) {
      alert('Viewer accounts are view-only and cannot delete master head records.');
      return;
    }

    const select = document.getElementById('masterHeadDeleteSelect');
    const masterKey = select?.value || '';
    if (!masterKey || !MASTER_HEAD_CONFIG[masterKey]) {
      alert('Please select a master head first.');
      return;
    }

    const matchedKeys = findMatchingStorageKeys(masterKey);
    const confirmed = confirm(
      `WARNING: Delete all records in "${masterKey}" and all of its subheads (${matchedKeys.length} storage key(s))?\n\nA recovery backup will be created so you can restore it later.`
    );
    if (!confirmed) return;

    const storageSnapshot = {};
    if (localStorage.getItem('amr_accounts_list') !== null) {
      storageSnapshot.amr_accounts_list = localStorage.getItem('amr_accounts_list');
    }
    matchedKeys.forEach((key) => {
      storageSnapshot[key] = localStorage.getItem(key);
    });

    const removedAccountEntries = pruneAccountsListForMasterHead(masterKey);

    matchedKeys.forEach((key) => {
      if (key === 'amr_users') {
        // Keep a minimal admin fallback if needed, or remove after snapshot
        localStorage.removeItem(key);
      } else {
        localStorage.removeItem(key);
      }
    });

    const backup = {
      id: `bak_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      masterHead: masterKey,
      deletedAt: new Date().toISOString(),
      deletedAtLabel: new Date().toLocaleString(),
      storageSnapshot,
      removedAccountEntries
    };

    const backups = getBackups();
    backups.unshift(backup);
    saveBackups(backups);

    updateReminderBanner(backup);
    window.renderRecoveryBin();
    refreshDependentViews();
    alert(`Deleted "${masterKey}" and its subhead records. Reminder: Use "Recover Last Deleted Data" or the Recovery Bin to restore.`);
  }

  window.addEventListener('DOMContentLoaded', () => {
    const deleteBtn = document.getElementById('deleteMasterHeadRecordsBtn');
    const toggleBtn = document.getElementById('toggleRecoveryPanelBtn');
    const panel = document.getElementById('recoverySnapshotsPanel');
    const quickRecoverBtn = document.getElementById('quickRecoverLastBtn');
    const purgeBtn = document.getElementById('clearRecoverySnapshotsBtn');
    const tbody = document.getElementById('recoverySnapshotsBody');

    deleteBtn?.addEventListener('click', deleteMasterHeadCascade);

    toggleBtn?.addEventListener('click', () => {
      if (!panel) return;
      const isHidden = panel.style.display === 'none' || !panel.style.display;
      panel.style.display = isHidden ? 'block' : 'none';
      window.renderRecoveryBin();
    });

    quickRecoverBtn?.addEventListener('click', () => {
      const latest = getBackups()[0];
      if (latest) window.recoverMasterHeadBackup(latest.id);
    });

    purgeBtn?.addEventListener('click', () => {
      if (!confirm('Permanently purge all recovery backups? You will no longer be able to recover them.')) return;
      saveBackups([]);
      updateReminderBanner(null);
      window.renderRecoveryBin();
    });

    tbody?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-recover-id]');
      if (!btn) return;
      window.recoverMasterHeadBackup(btn.getAttribute('data-recover-id'));
    });

    const existingBackups = getBackups();
    if (existingBackups.length > 0) {
      updateReminderBanner(existingBackups[0]);
    }
    window.renderRecoveryBin();
  });
})();


// ==========================================================================
// 0. SYNC ADD ACCOUNTS VIEW & DROPDOWNS (NO SEEDING / NO DESTRUCTIVE WIPE)
// ==========================================================================
(function () {
  if (window.__amrAccountsPatchInstalled) return;
  window.__amrAccountsPatchInstalled = true;

  const PRIMARY_KEY = 'amr_accounts_list';
  const WIPE_FLAG = '__amr_wipe_accounts_flag';
  const MIRROR_KEYS =
    window.__amrPatchMirrorKeys ||
    (window.__amrPatchMirrorKeys = Object.freeze([
      'amr_accounts_v1',
      'amr_add_accounts_v1',
      'amr_add_accounts'
    ]));

  const RAW_SET_LS = Storage.prototype.setItem;
  const RAW_REM_LS = Storage.prototype.removeItem;

  function escHtml(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function defaultAccountId(name) {
    const slug = String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `acc_${slug || 'item'}`;
  }

  function normalizeAccountList(raw) {
    if (!Array.isArray(raw)) return [];
    const seenIds = new Set();

    return raw
      .map((item, idx) => {
        if (typeof item === 'string') {
          const name = item.trim();
          if (!name) return null;
          let id = defaultAccountId(name);
          if (seenIds.has(id)) id = `${id}_${idx + 1}`;
          seenIds.add(id);
          return { id, name, section: 'Bank Account', balance: 0 };
        }
        if (item && typeof item === 'object') {
          const name = String(item.name || '').trim();
          if (!name) return null;
          let id = String(item.id || '').trim() || defaultAccountId(name);
          if (seenIds.has(id)) id = `${id}_${idx + 1}`;
          seenIds.add(id);
          return {
            id,
            name,
            section: String(item.section || item.type || 'Bank Account').trim() || 'Bank Account',
            balance: Number(item.balance ?? item.openingBalance ?? 0) || 0
          };
        }
        return null;
      })
      .filter(Boolean);
  }

  function isWipeFlagActive() {
    try {
      return sessionStorage.getItem(WIPE_FLAG) === '1';
    } catch (_) {
      return false;
    }
  }

  function readAccountsSafe() {
    if (isWipeFlagActive()) return [];

    try {
      const rawPrimary = localStorage.getItem(PRIMARY_KEY);
      if (rawPrimary !== null) {
        const parsed = JSON.parse(rawPrimary);
        if (Array.isArray(parsed)) return normalizeAccountList(parsed);
      }
    } catch (_) {}

    for (const key of MIRROR_KEYS) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizeAccountList(parsed);
        }
      } catch (_) {}
    }
    return [];
  }

  function syncMirrorKeysOnly(accounts) {
    const normalized = isWipeFlagActive() ? [] : normalizeAccountList(accounts);
    const names = normalized.map((a) => a.name).filter(Boolean);

    try {
      MIRROR_KEYS.forEach((k) => {
        if (normalized.length === 0) RAW_REM_LS.call(localStorage, k);
        else RAW_SET_LS.call(localStorage, k, JSON.stringify(names));
      });
    } catch (_) {}
    return normalized;
  }

  function populateAccountSelects(list) {
    if (!Array.isArray(list)) return;
    const wipeActive = isWipeFlagActive();

    const selector = [
      'select[data-amr-accounts="true"]',
      '#billAccountSelect',
      '#billHeadSelect',
      '#accountSelect',
      '#bankAccountSelect'
    ].join(', ');

    document.querySelectorAll(selector).forEach((sel) => {
      if (sel.id === 'masterHeadDeleteSelect') return;

      const prev = sel.value;
      const rawPlaceholder = (sel.querySelector('option[value=""]')?.textContent || '').trim();
      const placeholder =
        !rawPlaceholder || /loading/i.test(rawPlaceholder) ? 'Select Account' : rawPlaceholder;

      if (
        list.length === 0 &&
        !wipeActive &&
        sel.dataset.amrPopulatedOnce !== '1' &&
        sel.options.length > 1 &&
        !/loading/i.test(sel.textContent)
      ) {
        return;
      }

      sel.innerHTML =
        `<option value="">${escHtml(placeholder)}</option>` +
        list
          .map((a) => `<option value="${escHtml(a.name)}">${escHtml(a.name)}</option>`)
          .join('');

      sel.dataset.amrPopulatedOnce = '1';
      if (prev && list.some((a) => a.name === prev)) sel.value = prev;
      else sel.value = '';
    });
  }

  function refreshAllAccountTargets(accounts, opts = {}) {
    installSwitchViewHook();

    const list = isWipeFlagActive()
      ? []
      : Array.isArray(accounts)
        ? normalizeAccountList(accounts)
        : readAccountsSafe();

    if (opts.writePrimary) {
      if (typeof window.saveAccountsList === 'function' && !window.saveAccountsList.__7cGuard) {
        try { window.saveAccountsList(list); } catch (_) {}
      } else {
        try {
          RAW_SET_LS.call(localStorage, PRIMARY_KEY, JSON.stringify(list));
        } catch (_) {}
      }
    }

    syncMirrorKeysOnly(list);

    if (typeof window.renderAccountsTable === 'function') {
      try { window.renderAccountsTable(list); } catch (_) {}
    }
    if (typeof window.renderAccountsAndLedgerView === 'function') {
      try { window.renderAccountsAndLedgerView(list); } catch (_) {}
    }
    if (typeof window.populateBillAccountDropdown === 'function') {
      try { window.populateBillAccountDropdown(list); } catch (_) {}
    }

    populateAccountSelects(list);

    if (!opts.silent) {
      window.dispatchEvent(
        new CustomEvent('amr_accounts_updated', {
          detail: { accounts: list, __fromPatch: true }
        })
      );
    }
  }

  function installSwitchViewHook() {
    const orig = window.switchView;
    if (typeof orig !== 'function' || orig.__amrPatchWrapped) return;

    const wrapped = function (viewId, ...args) {
      const res = orig.apply(this, [viewId, ...args]);
      const normalized = String(viewId || '').toLowerCase();
      if (normalized === 'add-accounts-view' || normalized === 'ledger-view') {
        refreshAllAccountTargets(undefined, { writePrimary: false, silent: true });
        if (typeof window.renderSubheadAccounts === 'function') {
          try { window.renderSubheadAccounts(); } catch (_) {}
        }
        if (typeof window.setupAddAccountForm === 'function') {
          try { window.setupAddAccountForm(); } catch (_) {}
        }
      }
      return res;
    };
    wrapped.__amrPatchWrapped = true;
    window.switchView = wrapped;
  }

  window.addEventListener('amr_accounts_updated', (e) => {
    if (e?.detail?.__fromPatch) return;
    const list = isWipeFlagActive()
      ? []
      : Array.isArray(e?.detail?.accounts)
        ? normalizeAccountList(e.detail.accounts)
        : readAccountsSafe();
    populateAccountSelects(list);
    if (typeof window.populateBillAccountDropdown === 'function') {
      try { window.populateBillAccountDropdown(list); } catch (_) {}
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key && e.key !== PRIMARY_KEY && !MIRROR_KEYS.includes(e.key)) return;
    const list = readAccountsSafe();
    populateAccountSelects(list);
    if (typeof window.populateBillAccountDropdown === 'function') {
      try { window.populateBillAccountDropdown(list); } catch (_) {}
    }
  });

  window.syncAccountKeys = syncMirrorKeysOnly;
  window.refreshAllAccountTargets = refreshAllAccountTargets;

  const init = () => {
    installSwitchViewHook();
    refreshAllAccountTargets(undefined, { writePrimary: false, silent: true });
    setTimeout(() => refreshAllAccountTargets(undefined, { writePrimary: false, silent: true }), 250);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('load', () => {
    installSwitchViewHook();
    refreshAllAccountTargets(undefined, { writePrimary: false, silent: true });
  }, { once: true });
})();