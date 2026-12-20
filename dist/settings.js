// Clockly - Modern Settings Window Logic
(function () {
  'use strict';

  const {
    mergeSettings,
    playSfx,
    resolveThemeMode,
    escapeHtml
  } = window.CLOCKLY_UTILS;

  const SECTION_KEYS = window.CLOCKLY_SECTION_KEYS || [];
  const DEFAULT_SECTION = window.CLOCKLY_DEFAULT_SECTION || {};
  let settings = mergeSettings({});
  let selectedSectionKey = 'clock';
  let liveBgmState = { playing: false, index: 0, trackName: '' };

  function invokeTauri(cmd, args = {}) {
    if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
      return window.__TAURI__.core.invoke(cmd, args);
    }
    return Promise.reject(new Error('no tauri'));
  }

  let bus = null;
  try { bus = new BroadcastChannel('clockly'); } catch (e) { /* unavailable */ }

  function emitTauri(event, payload) {
    if (window.__TAURI__ && window.__TAURI__.event && window.__TAURI__.event.emit) {
      return window.__TAURI__.event.emit(event, payload);
    }
    return Promise.resolve();
  }

  function notifyChange() {
    emitTauri('settings-updated', settings);
    if (bus) bus.postMessage({ type: 'settings', payload: settings });
    invokeTauri('save_settings', { settingsJson: JSON.stringify(settings) }).catch(() => {});
  }

  const settingsToast = document.getElementById('settingsToast');
  let toastTimer = null;
  function showToast(msg) {
    if (!settingsToast) return;
    settingsToast.textContent = msg;
    settingsToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => settingsToast.classList.remove('show'), 2600);
  }

  // ==================== NAVIGATION ====================
  const navItems = document.querySelectorAll('.nav-item');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const topbarTitle = document.getElementById('topbarTitle');

  function activateTab(tabId) {
    navItems.forEach(n => {
      const match = n.getAttribute('data-tab') === tabId;
      n.classList.toggle('active', match);
      if (match && topbarTitle) {
        topbarTitle.textContent = n.getAttribute('data-title') || 'Settings';
      }
    });
    tabPanes.forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
  }

  navItems.forEach(item => {
    item.addEventListener('click', () => activateTab(item.getAttribute('data-tab')));
  });

  document.querySelectorAll('[data-jump-section]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedSectionKey = btn.getAttribute('data-jump-section') || 'clock';
      activateTab('appearance');
      renderSectionPills();
      renderSectionEditor();
      const editor = document.getElementById('sectionEditorCard');
      if (editor) editor.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  // ==================== UI THEME (LIGHT / NIGHT / SYSTEM) & DESIGN ====================
  function applyUiDesign() {
    const resolved = resolveThemeMode(settings.uiThemeMode || 'system');
    const isLight = resolved === 'light';
    document.body.classList.toggle('ui-theme-light', isLight);
    document.body.classList.toggle('ui-theme-dark', !isLight);
    document.body.classList.toggle('ui-compact', settings.uiDensity === 'compact');

    const accent = settings.uiAccentColor || '#3b82f6';
    const radius = settings.uiCardRadius !== undefined ? settings.uiCardRadius : 14;
    const glass = (settings.uiGlassIntensity !== undefined ? settings.uiGlassIntensity : 90) / 100;
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--ui-radius', `${radius}px`);
    document.documentElement.style.setProperty('--ui-radius-sm', `${Math.max(5, radius - 5)}px`);
    document.documentElement.style.setProperty('--ui-glass', String(glass));

    document.querySelectorAll('[data-ui-theme]').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-ui-theme') === (settings.uiThemeMode || 'system'));
    });
    document.querySelectorAll('[data-ui-accent]').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-ui-accent').toLowerCase() === accent.toLowerCase());
    });
    invokeTauri('set_settings_window_theme', { dark: !isLight }).catch(() => {});
  }

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', () => {
        if ((settings.uiThemeMode || 'system') === 'system') applyUiDesign();
      });
    }
  }

  document.querySelectorAll('[data-ui-theme]').forEach(btn => {
    btn.addEventListener('click', () => {
      settings.uiThemeMode = btn.getAttribute('data-ui-theme');
      applyUiDesign();
      notifyChange();
    });
  });

  document.querySelectorAll('[data-ui-accent]').forEach(btn => {
    btn.addEventListener('click', () => {
      settings.uiAccentColor = btn.getAttribute('data-ui-accent');
      colUiAccent.value = settings.uiAccentColor;
      applyUiDesign();
      notifyChange();
    });
  });

  // ==================== REFS ====================
  const sidebarVersion = document.getElementById('sidebarVersion');
  const aboutVersion = document.getElementById('aboutVersion');
  const desktopLayerBadge = document.getElementById('desktopLayerBadge');
  const chkAutostart = document.getElementById('chkAutostart');
  const chkClickThrough = document.getElementById('chkClickThrough');
  const chkMultiMonitor = document.getElementById('chkMultiMonitor');
  const appDataPathText = document.getElementById('appDataPathText');

  const colUiAccent = document.getElementById('colUiAccent');
  const btnDensityComfy = document.getElementById('btnDensityComfy');
  const btnDensityCompact = document.getElementById('btnDensityCompact');
  const rngUiRadius = document.getElementById('rngUiRadius');
  const valUiRadius = document.getElementById('valUiRadius');
  const rngUiGlass = document.getElementById('rngUiGlass');
  const valUiGlass = document.getElementById('valUiGlass');

  // Wallpaper refs
  const wpPanelImage = document.getElementById('wpPanelImage');
  const wpPanelVideo = document.getElementById('wpPanelVideo');
  const wpPanelHtml = document.getElementById('wpPanelHtml');
  const txtWpImagePath = document.getElementById('txtWpImagePath');
  const btnBrowseWpImage = document.getElementById('btnBrowseWpImage');
  const txtWpVideoPath = document.getElementById('txtWpVideoPath');
  const btnBrowseWpVideo = document.getElementById('btnBrowseWpVideo');
  const rngWpVideoVol = document.getElementById('rngWpVideoVol');
  const valWpVideoVol = document.getElementById('valWpVideoVol');
  const rngWpVideoSpeed = document.getElementById('rngWpVideoSpeed');
  const valWpVideoSpeed = document.getElementById('valWpVideoSpeed');
  const rowWpHtmlPreset = document.getElementById('rowWpHtmlPreset');
  const rowWpHtmlFile = document.getElementById('rowWpHtmlFile');
  const rowWpHtmlInline = document.getElementById('rowWpHtmlInline');
  const selWpHtmlPreset = document.getElementById('selWpHtmlPreset');
  const txtWpHtmlFile = document.getElementById('txtWpHtmlFile');
  const btnBrowseWpHtml = document.getElementById('btnBrowseWpHtml');
  const txtWpHtmlInline = document.getElementById('txtWpHtmlInline');
  const btnApplyInlineHtml = document.getElementById('btnApplyInlineHtml');
  const btnSaveInlineHtmlFile = document.getElementById('btnSaveInlineHtmlFile');
  const chkWpHtmlInteractive = document.getElementById('chkWpHtmlInteractive');
  const selWpFit = document.getElementById('selWpFit');
  const rngWpOpacity = document.getElementById('rngWpOpacity');
  const valWpOpacity = document.getElementById('valWpOpacity');
  const rngWpBlur = document.getElementById('rngWpBlur');
  const valWpBlur = document.getElementById('valWpBlur');
  const rngWpBrightness = document.getElementById('rngWpBrightness');
  const valWpBrightness = document.getElementById('valWpBrightness');
  const rngWpDim = document.getElementById('rngWpDim');
  const valWpDim = document.getElementById('valWpDim');
  const chkWpPauseFs = document.getElementById('chkWpPauseFs');

  // Custom Texts refs
  const btnAddCustomText = document.getElementById('btnAddCustomText');
  const customTextList = document.getElementById('customTextList');

  // Clock, Dual, Stopwatch, Pomodoro, Countdown, Alarm refs
  const chkShowClock = document.getElementById('chkShowClock');
  const btnStyleDigital = document.getElementById('btnStyleDigital');
  const btnStyleAnalog = document.getElementById('btnStyleAnalog');
  const btnFmt12 = document.getElementById('btnFmt12');
  const btnFmt24 = document.getElementById('btnFmt24');
  const chkShowAmPm = document.getElementById('chkShowAmPm');
  const chkShowSeconds = document.getElementById('chkShowSeconds');
  const rngClockScale = document.getElementById('rngClockScale');
  const valClockScale = document.getElementById('valClockScale');
  const chkShowDate = document.getElementById('chkShowDate');
  const chkShowWeekday = document.getElementById('chkShowWeekday');
  const selDateFormat = document.getElementById('selDateFormat');

  const chkShowDual = document.getElementById('chkShowDual');
  const txtDualLabel = document.getElementById('txtDualLabel');
  const txtTzSearch = document.getElementById('txtTzSearch');
  const selDualTimezone = document.getElementById('selDualTimezone');
  const chkDualHour12 = document.getElementById('chkDualHour12');

  const chkShowStopwatch = document.getElementById('chkShowStopwatch');
  const chkStopwatchGlass = document.getElementById('chkStopwatchGlass');

  const chkShowPomodoro = document.getElementById('chkShowPomodoro');
  const chkPomodoroGlass = document.getElementById('chkPomodoroGlass');
  const numPomFocus = document.getElementById('numPomFocus');
  const numPomShort = document.getElementById('numPomShort');
  const numPomLong = document.getElementById('numPomLong');
  const numPomInterval = document.getElementById('numPomInterval');
  const chkPomAutoCycle = document.getElementById('chkPomAutoCycle');
  const chkPomSound = document.getElementById('chkPomSound');
  const chkPomNotification = document.getElementById('chkPomNotification');

  const chkShowCountdown = document.getElementById('chkShowCountdown');
  const txtCdLabel = document.getElementById('txtCdLabel');
  const btnCdModeDur = document.getElementById('btnCdModeDur');
  const btnCdModeTarget = document.getElementById('btnCdModeTarget');
  const rowCdDuration = document.getElementById('rowCdDuration');
  const rowCdTarget = document.getElementById('rowCdTarget');
  const rowCdActions = document.getElementById('rowCdActions');
  const numCdHours = document.getElementById('numCdHours');
  const numCdMinutes = document.getElementById('numCdMinutes');
  const numCdSeconds = document.getElementById('numCdSeconds');
  const inpCdTarget = document.getElementById('inpCdTarget');
  const cdTotalText = document.getElementById('cdTotalText');
  const chkCdSound = document.getElementById('chkCdSound');
  const chkCdNotify = document.getElementById('chkCdNotify');
  const btnCdStart = document.getElementById('btnCdStart');
  const btnCdPause = document.getElementById('btnCdPause');
  const btnCdReset = document.getElementById('btnCdReset');

  const chkShowAlarm = document.getElementById('chkShowAlarm');
  const chkAlarmEnabled = document.getElementById('chkAlarmEnabled');
  const inpAlarmTime = document.getElementById('inpAlarmTime');
  const txtAlarmLabel = document.getElementById('txtAlarmLabel');
  const chkAlarmSound = document.getElementById('chkAlarmSound');
  const chkAlarmNotify = document.getElementById('chkAlarmNotify');
  const btnTestAlarm = document.getElementById('btnTestAlarm');

  // Audio & BGM refs
  const rngSfxVolume = document.getElementById('rngSfxVolume');
  const valSfxVolume = document.getElementById('valSfxVolume');
  const chkHourlyChime = document.getElementById('chkHourlyChime');
  const sfxProfilesMount = document.getElementById('sfxProfilesMount');
  const btnAddBgmTracks = document.getElementById('btnAddBgmTracks');
  const chkBgmEnabled = document.getElementById('chkBgmEnabled');
  const chkShowBgmCard = document.getElementById('chkShowBgmCard');
  const chkBgmGlass = document.getElementById('chkBgmGlass');
  const rngBgmVolume = document.getElementById('rngBgmVolume');
  const valBgmVolume = document.getElementById('valBgmVolume');
  const selBgmLoop = document.getElementById('selBgmLoop');
  const chkBgmShuffle = document.getElementById('chkBgmShuffle');
  const chkBgmPauseFs = document.getElementById('chkBgmPauseFs');
  const settingsBgmNowTitle = document.getElementById('settingsBgmNowTitle');
  const btnSettingsBgmPrev = document.getElementById('btnSettingsBgmPrev');
  const btnSettingsBgmPlay = document.getElementById('btnSettingsBgmPlay');
  const btnSettingsBgmNext = document.getElementById('btnSettingsBgmNext');
  const bgmTrackList = document.getElementById('bgmTrackList');

  // Appearance & Section Styler refs
  const selFontFamily = document.getElementById('selFontFamily');
  const rowCustomFont = document.getElementById('rowCustomFont');
  const txtCustomFont = document.getElementById('txtCustomFont');
  const selFontWeight = document.getElementById('selFontWeight');
  const rngLetterSpacing = document.getElementById('rngLetterSpacing');
  const valLetterSpacing = document.getElementById('valLetterSpacing');
  const colTextColor = document.getElementById('colTextColor');
  const colTextColorHex = document.getElementById('colTextColorHex');
  const colOverlayAccent = document.getElementById('colOverlayAccent');
  const colOverlayAccentHex = document.getElementById('colOverlayAccentHex');
  const rngTextOpacity = document.getElementById('rngTextOpacity');
  const valTextOpacity = document.getElementById('valTextOpacity');
  const chkTextShadow = document.getElementById('chkTextShadow');
  const rngShadowBlur = document.getElementById('rngShadowBlur');
  const valShadowBlur = document.getElementById('valShadowBlur');
  const colCardBg = document.getElementById('colCardBg');
  const colCardBgHex = document.getElementById('colCardBgHex');
  const rngCardBlur = document.getElementById('rngCardBlur');
  const valCardBlur = document.getElementById('valCardBlur');
  const rngCardOpacity = document.getElementById('rngCardOpacity');
  const valCardOpacity = document.getElementById('valCardOpacity');
  const rngCardBorderOp = document.getElementById('rngCardBorderOp');
  const valCardBorderOp = document.getElementById('valCardBorderOp');
  const rngCardRadius = document.getElementById('rngCardRadius');
  const valCardRadius = document.getElementById('valCardRadius');
  const sectionPickerBar = document.getElementById('sectionPickerBar');
  const sectionEditorCard = document.getElementById('sectionEditorCard');
  const themeCards = document.querySelectorAll('.theme-card');

  // Position & Backup
  const selLayoutPreset = document.getElementById('selLayoutPreset');
  const rngGlobalScale = document.getElementById('rngGlobalScale');
  const valGlobalScale = document.getElementById('valGlobalScale');
  const btnResetPositions = document.getElementById('btnResetPositions');
  const btnLaunchEditMode = document.getElementById('btnLaunchEditMode');
  const btnEnterEditMode = document.getElementById('btnEnterEditMode');
  const btnExportSettings = document.getElementById('btnExportSettings');
  const btnImportSettings = document.getElementById('btnImportSettings');
  const fileImportInput = document.getElementById('fileImportInput');
  const btnResetSettings = document.getElementById('btnResetSettings');

  // ==================== TIMEZONES ====================
  const curatedZones = [
    ['Europe/London', 'London (GMT / BST)'],
    ['Asia/Dhaka', 'Dhaka (UTC+6)'],
    ['America/New_York', 'New York (EST / EDT)'],
    ['America/Los_Angeles', 'Los Angeles / Pacific (PST / PDT)'],
    ['America/Chicago', 'Chicago / Central (CST / CDT)'],
    ['Asia/Tokyo', 'Tokyo (JST, UTC+9)'],
    ['Europe/Paris', 'Paris / Berlin (CET / CEST)'],
    ['Asia/Dubai', 'Dubai (GST, UTC+4)'],
    ['Asia/Singapore', 'Singapore (SGT, UTC+8)'],
    ['Australia/Sydney', 'Sydney (AEST / AEDT)'],
    ['UTC', 'UTC (Coordinated Universal Time)']
  ];
  const curatedMap = new Map(curatedZones);
  let allTimezones = curatedZones.map(([id, label]) => ({ id, label }));
  if (typeof Intl.supportedValuesOf === 'function') {
    try {
      const seen = new Set(curatedZones.map(z => z[0]));
      Intl.supportedValuesOf('timeZone').forEach(tz => {
        if (!seen.has(tz)) allTimezones.push({ id: tz, label: tz.replace(/_/g, ' ') });
      });
    } catch (e) { /* fallback */ }
  }

  function renderTimezoneOptions(filterQuery) {
    const q = (filterQuery || '').trim().toLowerCase();
    const curVal = settings.dualTimezone || 'Europe/London';
    const matches = q ? allTimezones.filter(tz => tz.id.toLowerCase().includes(q) || tz.label.toLowerCase().includes(q)) : allTimezones;
    selDualTimezone.innerHTML = '';
    const list = matches.length > 0 ? matches : [{ id: curVal, label: curatedMap.get(curVal) || curVal }];
    list.forEach(tz => {
      const opt = document.createElement('option');
      opt.value = tz.id; opt.textContent = tz.label;
      selDualTimezone.appendChild(opt);
    });
    if (list.some(tz => tz.id === curVal)) selDualTimezone.value = curVal;
    else if (list.length > 0) selDualTimezone.selectedIndex = 0;
  }
  renderTimezoneOptions('');
  txtTzSearch.addEventListener('input', () => {
    renderTimezoneOptions(txtTzSearch.value);
    if (txtTzSearch.value.trim() && selDualTimezone.value && selDualTimezone.value !== settings.dualTimezone) {
      settings.dualTimezone = selDualTimezone.value;
      notifyChange();
    }
  });

  // ==================== WALLPAPER HELPERS ====================
  function syncWallpaperPanels() {
    const mode = settings.wpMode || 'none';
    document.querySelectorAll('[data-wp-mode]').forEach(b => b.classList.toggle('active', b.getAttribute('data-wp-mode') === mode));
    wpPanelImage.classList.toggle('hidden', mode !== 'image');
    wpPanelVideo.classList.toggle('hidden', mode !== 'video');
    wpPanelHtml.classList.toggle('hidden', mode !== 'html');

    const hSrc = settings.wpHtmlSource || 'preset';
    document.querySelectorAll('[data-html-src]').forEach(b => b.classList.toggle('active', b.getAttribute('data-html-src') === hSrc));
    rowWpHtmlPreset.classList.toggle('hidden', hSrc !== 'preset');
    rowWpHtmlFile.classList.toggle('hidden', hSrc !== 'file');
    rowWpHtmlInline.classList.toggle('hidden', hSrc !== 'inline');
  }

  document.querySelectorAll('[data-wp-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      settings.wpMode = btn.getAttribute('data-wp-mode');
      syncWallpaperPanels();
      notifyChange();
    });
  });

  document.querySelectorAll('[data-html-src]').forEach(btn => {
    btn.addEventListener('click', () => {
      settings.wpHtmlSource = btn.getAttribute('data-html-src');
      syncWallpaperPanels();
      notifyChange();
    });
  });

  function browseSingleFile(kind, onSelect) {
    invokeTauri('pick_media_file', { kind, allowMulti: false })
      .then(paths => {
        if (Array.isArray(paths) && paths.length > 0 && paths[0]) onSelect(paths[0]);
      })
      .catch(() => showToast('File picker only works inside desktop app'));
  }

  btnBrowseWpImage.addEventListener('click', () => browseSingleFile('image', p => {
    settings.wpMode = 'image'; settings.wpImagePath = p; txtWpImagePath.value = p;
    syncWallpaperPanels(); notifyChange();
  }));
  btnBrowseWpVideo.addEventListener('click', () => browseSingleFile('video', p => {
    settings.wpMode = 'video'; settings.wpVideoPath = p; txtWpVideoPath.value = p;
    syncWallpaperPanels(); notifyChange();
  }));
  btnBrowseWpHtml.addEventListener('click', () => browseSingleFile('html', p => {
    settings.wpMode = 'html'; settings.wpHtmlSource = 'file'; settings.wpHtmlFilePath = p; txtWpHtmlFile.value = p;
    syncWallpaperPanels(); notifyChange();
  }));

  txtWpImagePath.addEventListener('change', () => { settings.wpImagePath = txtWpImagePath.value.trim(); notifyChange(); });
  txtWpVideoPath.addEventListener('change', () => { settings.wpVideoPath = txtWpVideoPath.value.trim(); notifyChange(); });
  txtWpHtmlFile.addEventListener('change', () => { settings.wpHtmlFilePath = txtWpHtmlFile.value.trim(); notifyChange(); });

  rngWpVideoVol.addEventListener('input', () => { settings.wpVideoVolume = parseInt(rngWpVideoVol.value, 10); valWpVideoVol.textContent = `${settings.wpVideoVolume}%`; notifyChange(); });
  rngWpVideoSpeed.addEventListener('input', () => { settings.wpVideoSpeed = parseFloat(rngWpVideoSpeed.value); valWpVideoSpeed.textContent = `${settings.wpVideoSpeed.toFixed(2)}x`; notifyChange(); });
  selWpHtmlPreset.addEventListener('change', () => { settings.wpHtmlPreset = selWpHtmlPreset.value; notifyChange(); });
  btnApplyInlineHtml.addEventListener('click', () => {
    settings.wpMode = 'html';
    settings.wpHtmlSource = 'inline';
    settings.wpHtmlInline = txtWpHtmlInline.value;
    syncWallpaperPanels();
    notifyChange();
    showToast('Custom HTML wallpaper applied');
  });
  btnSaveInlineHtmlFile.addEventListener('click', () => {
    invokeTauri('save_custom_html_wallpaper', { htmlContent: txtWpHtmlInline.value || '' })
      .then(path => {
        settings.wpMode = 'html'; settings.wpHtmlSource = 'file'; settings.wpHtmlFilePath = path; txtWpHtmlFile.value = path;
        syncWallpaperPanels(); notifyChange();
        showToast(`Saved HTML file to ${path}`);
      })
      .catch(() => showToast('Failed to save HTML file'));
  });
  chkWpHtmlInteractive.addEventListener('change', () => { settings.wpHtmlInteractive = chkWpHtmlInteractive.checked; notifyChange(); });
  selWpFit.addEventListener('change', () => { settings.wpFit = selWpFit.value; notifyChange(); });
  rngWpOpacity.addEventListener('input', () => { settings.wpOpacity = parseInt(rngWpOpacity.value, 10); valWpOpacity.textContent = `${settings.wpOpacity}%`; notifyChange(); });
  rngWpBlur.addEventListener('input', () => { settings.wpBlur = parseInt(rngWpBlur.value, 10); valWpBlur.textContent = `${settings.wpBlur}px`; notifyChange(); });
  rngWpBrightness.addEventListener('input', () => { settings.wpBrightness = parseInt(rngWpBrightness.value, 10); valWpBrightness.textContent = `${settings.wpBrightness}%`; notifyChange(); });
  rngWpDim.addEventListener('input', () => { settings.wpDim = parseInt(rngWpDim.value, 10); valWpDim.textContent = `${settings.wpDim}%`; notifyChange(); });
  chkWpPauseFs.addEventListener('change', () => { settings.wpPauseFullscreen = chkWpPauseFs.checked; notifyChange(); });

  // ==================== CUSTOM TEXT WIDGETS ====================
  const FONT_OPTIONS = [
    ['inherit', 'Inherit Global Font'],
    ['Inter', 'Inter'],
    ['JetBrains Mono', 'JetBrains Mono'],
    ['Poppins', 'Poppins'],
    ['Orbitron', 'Orbitron'],
    ['Playfair Display', 'Playfair Display'],
    ['Raleway', 'Raleway']
  ];

  function renderCustomTextList() {
    const list = Array.isArray(settings.customTexts) ? settings.customTexts : [];
    if (list.length === 0) {
      customTextList.innerHTML = `<div class="info-banner"><span>✍</span><span>No custom text widgets yet. Click <b>+ Add Text</b> above to place quotes, titles, or notes on your wallpaper.</span></div>`;
      return;
    }

    customTextList.innerHTML = list.map((item, idx) => {
      const fontOpts = FONT_OPTIONS.map(([val, lbl]) =>
        `<option value="${val}" ${(item.fontFamily || 'inherit') === val ? 'selected' : ''}>${lbl}</option>`
      ).join('');
      const weights = ['200', '300', '400', '500', '600', '700', '900'].map(w =>
        `<option value="${w}" ${String(item.fontWeight || '500') === w ? 'selected' : ''}>${w}</option>`
      ).join('');
      const aligns = ['left', 'center', 'right'].map(a =>
        `<option value="${a}" ${(item.align || 'center') === a ? 'selected' : ''}>${a.toUpperCase()}</option>`
      ).join('');

      return `
      <div class="dyn-card" data-ct-idx="${idx}">
        <div class="dyn-card-head">
          <span class="dyn-card-title">Text Widget #${idx + 1}</span>
          <div class="btn-group">
            <label class="toggle"><input type="checkbox" data-ct-field="enabled" ${item.enabled !== false ? 'checked' : ''}><span class="slider"></span></label>
            <button class="btn-danger" data-ct-del="${idx}">Delete</button>
          </div>
        </div>
        <div class="dyn-grid">
          <div class="dyn-field">
            <label>Eyebrow / Small Title</label>
            <input type="text" class="input-text" data-ct-field="eyebrow" value="${escapeHtml(item.eyebrow || '')}" placeholder="e.g. DAILY FOCUS">
          </div>
          <div class="dyn-field">
            <label>Alignment</label>
            <select class="select-box" data-ct-field="align">${aligns}</select>
          </div>
          <div class="dyn-field full">
            <label>Text Content</label>
            <textarea class="input-textarea" rows="2" data-ct-field="text">${escapeHtml(item.text || '')}</textarea>
          </div>
          <div class="dyn-field">
            <label>Font Family</label>
            <select class="select-box" data-ct-field="fontFamily">${fontOpts}</select>
          </div>
          <div class="dyn-field">
            <label>Font Weight</label>
            <select class="select-box" data-ct-field="fontWeight">${weights}</select>
          </div>
          <div class="dyn-field">
            <label>Font Size (${item.fontSize || 22}px)</label>
            <input type="range" min="12" max="120" step="1" data-ct-field="fontSize" value="${item.fontSize || 22}">
          </div>
          <div class="dyn-field">
            <label>Opacity (${item.opacity !== undefined ? item.opacity : 100}%)</label>
            <input type="range" min="20" max="100" step="5" data-ct-field="opacity" value="${item.opacity !== undefined ? item.opacity : 100}">
          </div>
          <div class="dyn-field">
            <label>Text Color &amp; Gradient</label>
            <div class="btn-group">
              <input type="color" class="input-color" data-ct-field="color" value="${item.color || '#ffffff'}">
              <label style="font-size:11px;display:flex;align-items:center;gap:4px"><input type="checkbox" data-ct-field="useGradient" ${item.useGradient ? 'checked' : ''}> Gradient</label>
              <input type="color" class="input-color" data-ct-field="gradientTo" value="${item.gradientTo || '#38bdf8'}">
            </div>
          </div>
          <div class="dyn-field">
            <label>Card &amp; Shadow</label>
            <div class="btn-group">
              <label style="font-size:11.5px;display:flex;align-items:center;gap:5px"><input type="checkbox" data-ct-field="shadow" ${item.shadow !== false ? 'checked' : ''}> Shadow</label>
              <label style="font-size:11.5px;display:flex;align-items:center;gap:5px"><input type="checkbox" data-ct-field="glass" ${item.glass ? 'checked' : ''}> Glass Card</label>
              <input type="color" class="input-color" data-ct-field="glassBg" value="${item.glassBg || '#0f172a'}" title="Glass Card Tint">
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  btnAddCustomText.addEventListener('click', () => {
    if (!Array.isArray(settings.customTexts)) settings.customTexts = [];
    settings.customTexts.push({
      id: 'txt_' + Date.now().toString(36),
      enabled: true,
      eyebrow: 'NOTE',
      text: 'Stay focused, stay calm.',
      fontFamily: 'inherit',
      fontSize: 22,
      fontWeight: '500',
      letterSpacing: 0.5,
      color: '#ffffff',
      useGradient: false,
      gradientTo: '#38bdf8',
      opacity: 100,
      align: 'center',
      shadow: true,
      glass: true,
      glassBg: '#0f172a',
      glassOpacity: 32,
      glassBlur: 16,
      glassRadius: 16,
      padding: 16
    });
    renderCustomTextList();
    notifyChange();
  });

  customTextList.addEventListener('click', e => {
    const delBtn = e.target.closest('[data-ct-del]');
    if (delBtn) {
      const idx = parseInt(delBtn.getAttribute('data-ct-del'), 10);
      const removed = settings.customTexts.splice(idx, 1)[0];
      if (removed && settings.positions) delete settings.positions[`custom-${removed.id}`];
      renderCustomTextList();
      notifyChange();
    }
  });

  customTextList.addEventListener('input', e => {
    const card = e.target.closest('[data-ct-idx]');
    if (!card) return;
    const idx = parseInt(card.getAttribute('data-ct-idx'), 10);
    const field = e.target.getAttribute('data-ct-field');
    if (!field || !settings.customTexts[idx]) return;
    let val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (['fontSize', 'opacity', 'letterSpacing'].includes(field)) val = Number(val);
    settings.customTexts[idx][field] = val;
    if (e.target.type === 'range') {
      const lbl = e.target.closest('.dyn-field').querySelector('label');
      if (lbl && field === 'fontSize') lbl.textContent = `Font Size (${val}px)`;
      if (lbl && field === 'opacity') lbl.textContent = `Opacity (${val}%)`;
    }
    notifyChange();
  });

  // ==================== SFX PROFILES & BGM PLAYLIST ====================
  const SFX_EVENTS = [
    { key: 'alarm', label: 'Alarm Alert SFX' },
    { key: 'pomodoro', label: 'Pomodoro Completion SFX' },
    { key: 'countdown', label: 'Countdown Finish SFX' },
    { key: 'hourly', label: 'Hourly Chime SFX' }
  ];
  const TONE_LIST = [
    ['chime', 'Soft Chime'],
    ['bell', 'Classic Bell'],
    ['marimba', 'Marimba Chord'],
    ['zen', 'Zen Gong'],
    ['digital', 'Digital Beep'],
    ['pulse', 'Alert Pulse']
  ];

  function renderSfxProfiles() {
    sfxProfilesMount.innerHTML = SFX_EVENTS.map(ev => {
      const prof = (settings.sfxProfiles && settings.sfxProfiles[ev.key]) || { mode: 'builtin', tone: 'chime', customFile: '' };
      const toneOpts = TONE_LIST.map(([v, l]) => `<option value="${v}" ${prof.tone === v ? 'selected' : ''}>${l}</option>`).join('');
      return `
      <div class="dyn-card" data-sfx-key="${ev.key}">
        <div class="dyn-card-head">
          <span class="dyn-card-title">${ev.label}</span>
          <div class="btn-group">
            <select class="select-box" style="min-width:130px" data-sfx-field="mode">
              <option value="builtin" ${prof.mode !== 'custom' ? 'selected' : ''}>Built-in Tone</option>
              <option value="custom" ${prof.mode === 'custom' ? 'selected' : ''}>Custom Audio File</option>
            </select>
            <button class="btn-secondary" data-sfx-test="${ev.key}">▶ Test</button>
          </div>
        </div>
        <div class="dyn-grid">
          <div class="dyn-field ${prof.mode === 'custom' ? 'hidden' : ''}">
            <label>Built-in Tone</label>
            <select class="select-box" data-sfx-field="tone">${toneOpts}</select>
          </div>
          <div class="dyn-field full ${prof.mode !== 'custom' ? 'hidden' : ''}">
            <label>Custom Audio File (.mp3 / .wav / .ogg)</label>
            <div class="path-picker">
              <input type="text" class="input-text" style="flex:1" data-sfx-field="customFile" value="${escapeHtml(prof.customFile || '')}" placeholder="Pick local audio file...">
              <button class="btn-primary" data-sfx-browse="${ev.key}">Browse Audio</button>
            </div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  sfxProfilesMount.addEventListener('click', e => {
    const testBtn = e.target.closest('[data-sfx-test]');
    if (testBtn) {
      const k = testBtn.getAttribute('data-sfx-test');
      const prof = settings.sfxProfiles && settings.sfxProfiles[k];
      playSfx(prof, settings.sfxVolume);
      return;
    }
    const browseBtn = e.target.closest('[data-sfx-browse]');
    if (browseBtn) {
      const k = browseBtn.getAttribute('data-sfx-browse');
      browseSingleFile('audio', path => {
        if (!settings.sfxProfiles) settings.sfxProfiles = {};
        settings.sfxProfiles[k] = Object.assign({}, settings.sfxProfiles[k], { mode: 'custom', customFile: path });
        renderSfxProfiles();
        notifyChange();
      });
    }
  });

  sfxProfilesMount.addEventListener('change', e => {
    const card = e.target.closest('[data-sfx-key]');
    if (!card) return;
    const k = card.getAttribute('data-sfx-key');
    const f = e.target.getAttribute('data-sfx-field');
    if (!f) return;
    if (!settings.sfxProfiles[k]) settings.sfxProfiles[k] = { mode: 'builtin', tone: 'chime', customFile: '' };
    settings.sfxProfiles[k][f] = e.target.value;
    if (f === 'mode') renderSfxProfiles();
    notifyChange();
  });

  function renderBgmTracks() {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    settingsBgmNowTitle.textContent = liveBgmState.trackName || (tracks[0] ? tracks[0].name : 'No tracks added');
    btnSettingsBgmPlay.textContent = liveBgmState.playing ? '⏸ Pause' : '▶ Play';

    if (tracks.length === 0) {
      bgmTrackList.innerHTML = `<div class="info-banner"><span>🎵</span><span>No music files added yet. Click <b>+ Add Music Files</b> to build your ambient wallpaper playlist.</span></div>`;
      return;
    }

    bgmTrackList.innerHTML = tracks.map((t, i) => `
      <div class="track-row ${liveBgmState.index === i && liveBgmState.playing ? 'playing' : ''}">
        <div class="track-meta">
          <span class="track-name">${escapeHtml(t.name)}</span>
          <span class="track-path">${escapeHtml(t.path)}</span>
        </div>
        <div class="btn-group">
          <button class="btn-secondary" data-bgm-play="${i}">▶ Play</button>
          <button class="btn-danger" data-bgm-del="${i}">Remove</button>
        </div>
      </div>`).join('');
  }

  function sendBgmCmd(payload) {
    emitTauri('bgm-command', payload);
    if (bus) bus.postMessage({ type: 'bgm-command', payload });
  }

  btnAddBgmTracks.addEventListener('click', () => {
    invokeTauri('pick_media_file', { kind: 'audio', allowMulti: true })
      .then(paths => {
        if (!Array.isArray(paths) || paths.length === 0) return;
        if (!Array.isArray(settings.bgmTracks)) settings.bgmTracks = [];
        paths.forEach(p => {
          const name = p.split(/[/\\]/).pop() || p;
          settings.bgmTracks.push({ id: 'tr_' + Math.random().toString(36).slice(2, 8), name, path: p });
        });
        settings.bgmEnabled = true;
        chkBgmEnabled.checked = true;
        renderBgmTracks();
        notifyChange();
        showToast(`Added ${paths.length} track(s)`);
      })
      .catch(() => showToast('File picker requires desktop app'));
  });

  bgmTrackList.addEventListener('click', e => {
    const playBtn = e.target.closest('[data-bgm-play]');
    if (playBtn) {
      const index = parseInt(playBtn.getAttribute('data-bgm-play'), 10);
      settings.bgmEnabled = true;
      chkBgmEnabled.checked = true;
      notifyChange();
      sendBgmCmd({ action: 'play', index });
      return;
    }
    const delBtn = e.target.closest('[data-bgm-del]');
    if (delBtn) {
      const index = parseInt(delBtn.getAttribute('data-bgm-del'), 10);
      settings.bgmTracks.splice(index, 1);
      renderBgmTracks();
      notifyChange();
    }
  });

  btnSettingsBgmPlay.addEventListener('click', () => sendBgmCmd({ action: 'toggle' }));
  btnSettingsBgmPrev.addEventListener('click', () => sendBgmCmd({ action: 'prev' }));
  btnSettingsBgmNext.addEventListener('click', () => sendBgmCmd({ action: 'next' }));

  rngSfxVolume.addEventListener('input', () => { settings.sfxVolume = parseInt(rngSfxVolume.value, 10); valSfxVolume.textContent = `${settings.sfxVolume}%`; notifyChange(); });
  chkHourlyChime.addEventListener('change', () => { settings.hourlyChime = chkHourlyChime.checked; notifyChange(); });
  chkBgmEnabled.addEventListener('change', () => { settings.bgmEnabled = chkBgmEnabled.checked; notifyChange(); });
  chkShowBgmCard.addEventListener('change', () => { settings.showBgmCard = chkShowBgmCard.checked; notifyChange(); });
  chkBgmGlass.addEventListener('change', () => { settings.bgmGlass = chkBgmGlass.checked; notifyChange(); });
  rngBgmVolume.addEventListener('input', () => { settings.bgmVolume = parseInt(rngBgmVolume.value, 10); valBgmVolume.textContent = `${settings.bgmVolume}%`; notifyChange(); });
  selBgmLoop.addEventListener('change', () => { settings.bgmLoopMode = selBgmLoop.value; notifyChange(); });
  chkBgmShuffle.addEventListener('change', () => { settings.bgmShuffle = chkBgmShuffle.checked; notifyChange(); });
  chkBgmPauseFs.addEventListener('change', () => { settings.bgmPauseFullscreen = chkBgmPauseFs.checked; notifyChange(); });

  // ==================== PER-SECTION CUSTOMIZER ====================
  function renderSectionPills() {
    sectionPickerBar.innerHTML = SECTION_KEYS.map(s =>
      `<button class="sec-pill ${selectedSectionKey === s.key ? 'active' : ''}" data-sec-pick="${s.key}">${s.label}</button>`
    ).join('');
  }

  function renderSectionEditor() {
    const sec = (settings.sections && settings.sections[selectedSectionKey]) || Object.assign({}, DEFAULT_SECTION);
    const meta = SECTION_KEYS.find(s => s.key === selectedSectionKey) || { label: selectedSectionKey };
    const fontOpts = FONT_OPTIONS.map(([val, lbl]) =>
      `<option value="${val}" ${(sec.fontFamily || 'inherit') === val ? 'selected' : ''}>${lbl}</option>`
    ).join('');
    const weightOpts = [['inherit', 'Inherit Global'], ['200', '200'], ['300', '300'], ['400', '400'], ['500', '500'], ['600', '600'], ['700', '700'], ['900', '900']].map(([v, l]) =>
      `<option value="${v}" ${String(sec.fontWeight || 'inherit') === v ? 'selected' : ''}>${l}</option>`
    ).join('');

    const opVal = sec.cardOpacity !== undefined ? sec.cardOpacity : -1;
    const blurVal = sec.cardBlur !== undefined ? sec.cardBlur : -1;
    const radVal = sec.cardRadius !== undefined ? sec.cardRadius : -1;
    const brdVal = sec.cardBorderOpacity !== undefined ? sec.cardBorderOpacity : -1;

    sectionEditorCard.innerHTML = `
      <div class="dyn-card-head">
        <span class="dyn-card-title">Styling: ${meta.label}</span>
        <button class="btn-secondary" id="btnResetSectionStyle">Reset Section</button>
      </div>
      <div class="dyn-grid">
        <div class="dyn-field">
          <label>Section Font</label>
          <select class="select-box" data-sec-field="fontFamily">${fontOpts}</select>
        </div>
        <div class="dyn-field">
          <label>Font Weight</label>
          <select class="select-box" data-sec-field="fontWeight">${weightOpts}</select>
        </div>
        <div class="dyn-field">
          <label>Section Scale (${Number(sec.scale || 1).toFixed(2)}x)</label>
          <input type="range" min="0.5" max="2.5" step="0.05" data-sec-field="scale" value="${sec.scale || 1}">
        </div>
        <div class="dyn-field">
          <label>Section Opacity (${sec.opacity !== undefined ? sec.opacity : 100}%)</label>
          <input type="range" min="20" max="100" step="5" data-sec-field="opacity" value="${sec.opacity !== undefined ? sec.opacity : 100}">
        </div>
        <div class="dyn-field">
          <label>Text Shadow</label>
          <select class="select-box" data-sec-field="shadow">
            <option value="inherit" ${sec.shadow === 'inherit' ? 'selected' : ''}>Inherit Global</option>
            <option value="on" ${sec.shadow === 'on' ? 'selected' : ''}>Force On</option>
            <option value="off" ${sec.shadow === 'off' ? 'selected' : ''}>Force Off</option>
          </select>
        </div>
        <div class="dyn-field">
          <label>Glass Card Surface</label>
          <select class="select-box" data-sec-field="glass">
            <option value="inherit" ${sec.glass === 'inherit' ? 'selected' : ''}>Inherit Widget Default</option>
            <option value="on" ${sec.glass === 'on' ? 'selected' : ''}>Enable Glass Card</option>
            <option value="off" ${sec.glass === 'off' ? 'selected' : ''}>No Card (Transparent)</option>
          </select>
        </div>
        <div class="dyn-field full">
          <label>Custom Section Colors</label>
          <div class="btn-group">
            <label style="font-size:12px;display:flex;align-items:center;gap:6px"><input type="checkbox" data-sec-field="useCustomColor" ${sec.useCustomColor ? 'checked' : ''}> Override Global Colors</label>
            <div class="color-picker-wrap"><input type="color" class="input-color" data-sec-field="color" value="${sec.color || '#ffffff'}"><span>Primary</span></div>
            <div class="color-picker-wrap"><input type="color" class="input-color" data-sec-field="secondaryColor" value="${sec.secondaryColor || '#cbd5e1'}"><span>Label</span></div>
            <div class="color-picker-wrap"><input type="color" class="input-color" data-sec-field="accentColor" value="${sec.accentColor || '#3b82f6'}"><span>Accent</span></div>
          </div>
        </div>
        <div class="dyn-field">
          <label>Card Tint &amp; Opacity (${opVal < 0 ? 'Inherit' : opVal + '%'})</label>
          <div class="btn-group">
            <input type="color" class="input-color" data-sec-field="cardBg" value="${sec.cardBg || '#ffffff'}">
            <input type="range" min="-2" max="85" step="1" data-sec-field="cardOpacity" value="${opVal}">
          </div>
        </div>
        <div class="dyn-field">
          <label>Card Blur (${blurVal < 0 ? 'Inherit' : blurVal + 'px'})</label>
          <input type="range" min="-1" max="40" step="1" data-sec-field="cardBlur" value="${blurVal}">
        </div>
        <div class="dyn-field">
          <label>Card Radius (${radVal < 0 ? 'Inherit' : radVal + 'px'})</label>
          <input type="range" min="-1" max="40" step="1" data-sec-field="cardRadius" value="${radVal}">
        </div>
        <div class="dyn-field">
          <label>Border Opacity (${brdVal < 0 ? 'Inherit' : brdVal + '%'}) &amp; Padding (${Number(sec.paddingScale || 1).toFixed(1)}x)</label>
          <div class="btn-group">
            <input type="range" style="width:90px" min="-1" max="80" step="1" data-sec-field="cardBorderOpacity" value="${brdVal}">
            <input type="range" style="width:90px" min="0.6" max="1.6" step="0.1" data-sec-field="paddingScale" value="${sec.paddingScale || 1}">
          </div>
        </div>
      </div>`;
  }

  sectionPickerBar.addEventListener('click', e => {
    const p = e.target.closest('[data-sec-pick]');
    if (!p) return;
    selectedSectionKey = p.getAttribute('data-sec-pick');
    renderSectionPills();
    renderSectionEditor();
  });

  sectionEditorCard.addEventListener('click', e => {
    if (e.target && e.target.id === 'btnResetSectionStyle') {
      settings.sections[selectedSectionKey] = Object.assign({}, DEFAULT_SECTION);
      renderSectionEditor();
      notifyChange();
      showToast('Section style reset to global defaults');
    }
  });

  sectionEditorCard.addEventListener('input', e => {
    const f = e.target.getAttribute('data-sec-field');
    if (!f) return;
    if (!settings.sections) settings.sections = {};
    if (!settings.sections[selectedSectionKey]) settings.sections[selectedSectionKey] = Object.assign({}, DEFAULT_SECTION);
    let val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (['scale', 'opacity', 'cardOpacity', 'cardBlur', 'cardRadius', 'cardBorderOpacity', 'paddingScale'].includes(f)) {
      val = Number(val);
    }
    settings.sections[selectedSectionKey][f] = val;

    if (e.target.type === 'range') {
      const lbl = e.target.closest('.dyn-field').querySelector('label');
      if (lbl) {
        if (f === 'scale') lbl.textContent = `Section Scale (${val.toFixed(2)}x)`;
        if (f === 'opacity') lbl.textContent = `Section Opacity (${val}%)`;
        if (f === 'cardOpacity') lbl.textContent = `Card Tint & Opacity (${val < 0 ? 'Inherit' : val + '%'})`;
        if (f === 'cardBlur') lbl.textContent = `Card Blur (${val < 0 ? 'Inherit' : val + 'px'})`;
        if (f === 'cardRadius') lbl.textContent = `Card Radius (${val < 0 ? 'Inherit' : val + 'px'})`;
      }
    }
    notifyChange();
  });

  // ==================== POPULATE UI ====================
  function updateCdTotalText() {
    const h = Math.max(0, parseInt(numCdHours.value, 10) || 0);
    const m = Math.max(0, Math.min(59, parseInt(numCdMinutes.value, 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt(numCdSeconds.value, 10) || 0));
    cdTotalText.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function populateUI() {
    applyUiDesign();
    colUiAccent.value = settings.uiAccentColor || '#3b82f6';
    btnDensityComfy.classList.toggle('active', settings.uiDensity !== 'compact');
    btnDensityCompact.classList.toggle('active', settings.uiDensity === 'compact');
    rngUiRadius.value = settings.uiCardRadius !== undefined ? settings.uiCardRadius : 14;
    valUiRadius.textContent = `${rngUiRadius.value}px`;
    rngUiGlass.value = settings.uiGlassIntensity !== undefined ? settings.uiGlassIntensity : 90;
    valUiGlass.textContent = `${rngUiGlass.value}%`;

    chkMultiMonitor.checked = !!settings.multiMonitor;

    // Wallpaper
    txtWpImagePath.value = settings.wpImagePath || '';
    txtWpVideoPath.value = settings.wpVideoPath || '';
    rngWpVideoVol.value = settings.wpVideoVolume || 0;
    valWpVideoVol.textContent = `${rngWpVideoVol.value}%`;
    rngWpVideoSpeed.value = settings.wpVideoSpeed || 1;
    valWpVideoSpeed.textContent = `${Number(rngWpVideoSpeed.value).toFixed(2)}x`;
    selWpHtmlPreset.value = settings.wpHtmlPreset || 'aurora';
    txtWpHtmlFile.value = settings.wpHtmlFilePath || '';
    txtWpHtmlInline.value = settings.wpHtmlInline || '';
    chkWpHtmlInteractive.checked = !!settings.wpHtmlInteractive;
    selWpFit.value = settings.wpFit || 'cover';
    rngWpOpacity.value = settings.wpOpacity !== undefined ? settings.wpOpacity : 100;
    valWpOpacity.textContent = `${rngWpOpacity.value}%`;
    rngWpBlur.value = settings.wpBlur || 0;
    valWpBlur.textContent = `${rngWpBlur.value}px`;
    rngWpBrightness.value = settings.wpBrightness !== undefined ? settings.wpBrightness : 100;
    valWpBrightness.textContent = `${rngWpBrightness.value}%`;
    rngWpDim.value = settings.wpDim !== undefined ? settings.wpDim : 15;
    valWpDim.textContent = `${rngWpDim.value}%`;
    chkWpPauseFs.checked = settings.wpPauseFullscreen !== false;
    syncWallpaperPanels();

    // Custom Texts
    renderCustomTextList();

    // Clock & Date
    chkShowClock.checked = !!settings.showClock;
    btnStyleDigital.classList.toggle('active', settings.clockStyle !== 'analog');
    btnStyleAnalog.classList.toggle('active', settings.clockStyle === 'analog');
    btnFmt12.classList.toggle('active', !!settings.hour12);
    btnFmt24.classList.toggle('active', !settings.hour12);
    chkShowAmPm.checked = !!settings.showAmPm;
    chkShowSeconds.checked = !!settings.showSeconds;
    rngClockScale.value = settings.clockScale || 1.0;
    valClockScale.textContent = `${Number(rngClockScale.value).toFixed(2)}x`;
    chkShowDate.checked = !!settings.showDate;
    chkShowWeekday.checked = !!settings.showWeekday;
    selDateFormat.value = settings.dateFormat || 'DD MMMM YYYY';

    // Dual
    chkShowDual.checked = !!settings.showDual;
    txtDualLabel.value = settings.dualLabel !== undefined ? settings.dualLabel : 'LONDON';
    renderTimezoneOptions(txtTzSearch.value);
    selDualTimezone.value = settings.dualTimezone || 'Europe/London';
    chkDualHour12.checked = !!settings.dualHour12;

    // Stopwatch & Pomodoro
    chkShowStopwatch.checked = !!settings.showStopwatch;
    chkStopwatchGlass.checked = settings.stopwatchGlass !== false;
    chkShowPomodoro.checked = !!settings.showPomodoro;
    chkPomodoroGlass.checked = settings.pomodoroGlass !== false;
    numPomFocus.value = settings.pomFocusDuration || 25;
    numPomShort.value = settings.pomShortBreak || 5;
    numPomLong.value = settings.pomLongBreak || 15;
    numPomInterval.value = settings.pomLongBreakInterval || 4;
    chkPomAutoCycle.checked = !!settings.pomAutoCycle;
    chkPomSound.checked = !!settings.pomSound;
    chkPomNotification.checked = !!settings.pomNotification;

    // Countdown
    chkShowCountdown.checked = !!settings.showCountdown;
    txtCdLabel.value = settings.cdLabel !== undefined ? settings.cdLabel : '';
    const isTarget = settings.cdMode === 'target';
    btnCdModeDur.classList.toggle('active', !isTarget);
    btnCdModeTarget.classList.toggle('active', isTarget);
    rowCdDuration.style.display = isTarget ? 'none' : 'flex';
    rowCdActions.style.display = isTarget ? 'none' : 'flex';
    rowCdTarget.style.display = isTarget ? 'flex' : 'none';
    numCdHours.value = settings.cdHours || 0;
    numCdMinutes.value = settings.cdMinutes || 0;
    numCdSeconds.value = settings.cdSeconds || 0;
    inpCdTarget.value = settings.cdTarget || '';
    chkCdSound.checked = settings.cdSound !== false;
    chkCdNotify.checked = settings.cdNotify !== false;
    updateCdTotalText();

    // Alarm
    chkShowAlarm.checked = !!settings.showAlarm;
    chkAlarmEnabled.checked = !!settings.alarmEnabled;
    inpAlarmTime.value = settings.alarmTime || '07:30';
    txtAlarmLabel.value = settings.alarmLabel !== undefined ? settings.alarmLabel : 'Wake Up';
    chkAlarmSound.checked = settings.alarmSound !== false;
    chkAlarmNotify.checked = settings.alarmNotify !== false;

    // Audio & BGM
    rngSfxVolume.value = settings.sfxVolume !== undefined ? settings.sfxVolume : 75;
    valSfxVolume.textContent = `${rngSfxVolume.value}%`;
    chkHourlyChime.checked = !!settings.hourlyChime;
    chkBgmEnabled.checked = !!settings.bgmEnabled;
    chkShowBgmCard.checked = !!settings.showBgmCard;
    chkBgmGlass.checked = settings.bgmGlass !== false;
    rngBgmVolume.value = settings.bgmVolume !== undefined ? settings.bgmVolume : 45;
    valBgmVolume.textContent = `${rngBgmVolume.value}%`;
    selBgmLoop.value = settings.bgmLoopMode || 'all';
    chkBgmShuffle.checked = !!settings.bgmShuffle;
    chkBgmPauseFs.checked = settings.bgmPauseFullscreen !== false;
    renderSfxProfiles();
    renderBgmTracks();

    // Appearance
    selFontFamily.value = settings.fontFamily || 'Inter';
    rowCustomFont.style.display = selFontFamily.value === 'Custom' ? 'flex' : 'none';
    txtCustomFont.value = settings.customFont || '';
    selFontWeight.value = settings.fontWeight || '400';
    rngLetterSpacing.value = settings.letterSpacing || 0;
    valLetterSpacing.textContent = `${rngLetterSpacing.value}px`;
    colTextColor.value = settings.textColor || '#ffffff';
    colTextColorHex.textContent = colTextColor.value;
    colOverlayAccent.value = settings.accentColor || '#3b82f6';
    colOverlayAccentHex.textContent = colOverlayAccent.value;
    rngTextOpacity.value = settings.textOpacity !== undefined ? settings.textOpacity : 100;
    valTextOpacity.textContent = `${rngTextOpacity.value}%`;
    chkTextShadow.checked = !!settings.textShadow;
    rngShadowBlur.value = settings.shadowBlur !== undefined ? settings.shadowBlur : 14;
    valShadowBlur.textContent = `${rngShadowBlur.value}px`;
    colCardBg.value = settings.cardBgColor || '#ffffff';
    colCardBgHex.textContent = colCardBg.value;
    rngCardBlur.value = settings.cardBlur !== undefined ? settings.cardBlur : 16;
    valCardBlur.textContent = `${rngCardBlur.value}px`;
    rngCardOpacity.value = settings.cardOpacity !== undefined ? settings.cardOpacity : 8;
    valCardOpacity.textContent = `${rngCardOpacity.value}%`;
    rngCardBorderOp.value = settings.cardBorderOpacity !== undefined ? settings.cardBorderOpacity : 18;
    valCardBorderOp.textContent = `${rngCardBorderOp.value}%`;
    rngCardRadius.value = settings.cardRadius !== undefined ? settings.cardRadius : 16;
    valCardRadius.textContent = `${rngCardRadius.value}px`;
    themeCards.forEach(c => c.classList.toggle('active', c.getAttribute('data-theme') === settings.theme));
    renderSectionPills();
    renderSectionEditor();

    // Layout
    selLayoutPreset.value = settings.layoutPreset || 'center';
    rngGlobalScale.value = settings.globalScale || 1.0;
    valGlobalScale.textContent = `${Number(rngGlobalScale.value).toFixed(2)}x`;
  }

  // ==================== STANDARD BINDINGS ====================
  colUiAccent.addEventListener('input', () => { settings.uiAccentColor = colUiAccent.value; applyUiDesign(); notifyChange(); });
  btnDensityComfy.addEventListener('click', () => { settings.uiDensity = 'comfortable'; btnDensityComfy.classList.add('active'); btnDensityCompact.classList.remove('active'); applyUiDesign(); notifyChange(); });
  btnDensityCompact.addEventListener('click', () => { settings.uiDensity = 'compact'; btnDensityCompact.classList.add('active'); btnDensityComfy.classList.remove('active'); applyUiDesign(); notifyChange(); });
  rngUiRadius.addEventListener('input', () => { settings.uiCardRadius = parseInt(rngUiRadius.value, 10); valUiRadius.textContent = `${settings.uiCardRadius}px`; applyUiDesign(); notifyChange(); });
  rngUiGlass.addEventListener('input', () => { settings.uiGlassIntensity = parseInt(rngUiGlass.value, 10); valUiGlass.textContent = `${settings.uiGlassIntensity}%`; applyUiDesign(); notifyChange(); });

  chkMultiMonitor.addEventListener('change', () => {
    settings.multiMonitor = chkMultiMonitor.checked;
    invokeTauri('set_multi_monitor', { multi: settings.multiMonitor }).then(() => refreshSystemBadges()).catch(() => {});
    notifyChange();
  });

  chkShowClock.addEventListener('change', () => { settings.showClock = chkShowClock.checked; notifyChange(); });
  btnStyleDigital.addEventListener('click', () => { settings.clockStyle = 'digital'; btnStyleDigital.classList.add('active'); btnStyleAnalog.classList.remove('active'); notifyChange(); });
  btnStyleAnalog.addEventListener('click', () => { settings.clockStyle = 'analog'; btnStyleAnalog.classList.add('active'); btnStyleDigital.classList.remove('active'); notifyChange(); });
  btnFmt12.addEventListener('click', () => { settings.hour12 = true; btnFmt12.classList.add('active'); btnFmt24.classList.remove('active'); notifyChange(); });
  btnFmt24.addEventListener('click', () => { settings.hour12 = false; btnFmt24.classList.add('active'); btnFmt12.classList.remove('active'); notifyChange(); });
  chkShowAmPm.addEventListener('change', () => { settings.showAmPm = chkShowAmPm.checked; notifyChange(); });
  chkShowSeconds.addEventListener('change', () => { settings.showSeconds = chkShowSeconds.checked; notifyChange(); });
  rngClockScale.addEventListener('input', () => { settings.clockScale = parseFloat(rngClockScale.value); valClockScale.textContent = `${settings.clockScale.toFixed(2)}x`; notifyChange(); });
  chkShowDate.addEventListener('change', () => { settings.showDate = chkShowDate.checked; notifyChange(); });
  chkShowWeekday.addEventListener('change', () => { settings.showWeekday = chkShowWeekday.checked; notifyChange(); });
  selDateFormat.addEventListener('change', () => { settings.dateFormat = selDateFormat.value; notifyChange(); });

  chkShowDual.addEventListener('change', () => { settings.showDual = chkShowDual.checked; notifyChange(); });
  txtDualLabel.addEventListener('input', () => { settings.dualLabel = txtDualLabel.value; notifyChange(); });
  txtDualLabel.addEventListener('blur', () => { settings.dualLabel = txtDualLabel.value.trim() || 'LONDON'; txtDualLabel.value = settings.dualLabel; notifyChange(); });
  selDualTimezone.addEventListener('change', () => { settings.dualTimezone = selDualTimezone.value; notifyChange(); });
  chkDualHour12.addEventListener('change', () => { settings.dualHour12 = chkDualHour12.checked; notifyChange(); });

  chkShowStopwatch.addEventListener('change', () => { settings.showStopwatch = chkShowStopwatch.checked; notifyChange(); });
  chkStopwatchGlass.addEventListener('change', () => { settings.stopwatchGlass = chkStopwatchGlass.checked; notifyChange(); });

  chkShowPomodoro.addEventListener('change', () => { settings.showPomodoro = chkShowPomodoro.checked; notifyChange(); });
  chkPomodoroGlass.addEventListener('change', () => { settings.pomodoroGlass = chkPomodoroGlass.checked; notifyChange(); });
  numPomFocus.addEventListener('change', () => { settings.pomFocusDuration = Math.max(1, parseInt(numPomFocus.value, 10) || 25); notifyChange(); });
  numPomShort.addEventListener('change', () => { settings.pomShortBreak = Math.max(1, parseInt(numPomShort.value, 10) || 5); notifyChange(); });
  numPomLong.addEventListener('change', () => { settings.pomLongBreak = Math.max(1, parseInt(numPomLong.value, 10) || 15); notifyChange(); });
  numPomInterval.addEventListener('change', () => { settings.pomLongBreakInterval = Math.max(1, parseInt(numPomInterval.value, 10) || 4); notifyChange(); });
  chkPomAutoCycle.addEventListener('change', () => { settings.pomAutoCycle = chkPomAutoCycle.checked; notifyChange(); });
  chkPomSound.addEventListener('change', () => { settings.pomSound = chkPomSound.checked; notifyChange(); });
  chkPomNotification.addEventListener('change', () => { settings.pomNotification = chkPomNotification.checked; notifyChange(); });

  // Countdown
  function sendCdCmd(cmd) {
    emitTauri('cd-command', cmd);
    if (bus) bus.postMessage({ type: 'cd-command', payload: cmd });
  }
  chkShowCountdown.addEventListener('change', () => { settings.showCountdown = chkShowCountdown.checked; notifyChange(); });
  txtCdLabel.addEventListener('input', () => { settings.cdLabel = txtCdLabel.value; notifyChange(); });
  function setCdMode(mode) {
    settings.cdMode = mode;
    const isTarget = mode === 'target';
    btnCdModeDur.classList.toggle('active', !isTarget);
    btnCdModeTarget.classList.toggle('active', isTarget);
    rowCdDuration.style.display = isTarget ? 'none' : 'flex';
    rowCdActions.style.display = isTarget ? 'none' : 'flex';
    rowCdTarget.style.display = isTarget ? 'flex' : 'none';
    notifyChange();
  }
  btnCdModeDur.addEventListener('click', () => setCdMode('duration'));
  btnCdModeTarget.addEventListener('click', () => setCdMode('target'));
  function onCdDurChange() {
    settings.cdHours = Math.max(0, Math.min(999, parseInt(numCdHours.value, 10) || 0));
    settings.cdMinutes = Math.max(0, Math.min(59, parseInt(numCdMinutes.value, 10) || 0));
    settings.cdSeconds = Math.max(0, Math.min(59, parseInt(numCdSeconds.value, 10) || 0));
    updateCdTotalText();
    notifyChange();
  }
  numCdHours.addEventListener('change', onCdDurChange);
  numCdMinutes.addEventListener('change', onCdDurChange);
  numCdSeconds.addEventListener('change', onCdDurChange);
  document.querySelectorAll('.cd-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = parseInt(btn.getAttribute('data-sec'), 10);
      numCdHours.value = Math.floor(sec / 3600);
      numCdMinutes.value = Math.floor((sec % 3600) / 60);
      numCdSeconds.value = sec % 60;
      onCdDurChange();
    });
  });
  inpCdTarget.addEventListener('change', () => { settings.cdTarget = inpCdTarget.value; settings.cdTargetSetAt = Date.now(); notifyChange(); });
  chkCdSound.addEventListener('change', () => { settings.cdSound = chkCdSound.checked; notifyChange(); });
  chkCdNotify.addEventListener('change', () => { settings.cdNotify = chkCdNotify.checked; notifyChange(); });
  btnCdStart.addEventListener('click', () => { settings.showCountdown = true; chkShowCountdown.checked = true; notifyChange(); sendCdCmd('start'); });
  btnCdPause.addEventListener('click', () => sendCdCmd('pause'));
  btnCdReset.addEventListener('click', () => sendCdCmd('reset'));

  // Alarm
  chkShowAlarm.addEventListener('change', () => { settings.showAlarm = chkShowAlarm.checked; notifyChange(); });
  chkAlarmEnabled.addEventListener('change', () => { settings.alarmEnabled = chkAlarmEnabled.checked; notifyChange(); });
  inpAlarmTime.addEventListener('change', () => { settings.alarmTime = inpAlarmTime.value || '07:30'; notifyChange(); });
  txtAlarmLabel.addEventListener('input', () => { settings.alarmLabel = txtAlarmLabel.value; notifyChange(); });
  chkAlarmSound.addEventListener('change', () => { settings.alarmSound = chkAlarmSound.checked; notifyChange(); });
  chkAlarmNotify.addEventListener('change', () => { settings.alarmNotify = chkAlarmNotify.checked; notifyChange(); });
  btnTestAlarm.addEventListener('click', () => {
    emitTauri('test-alarm', {});
    if (bus) bus.postMessage({ type: 'test-alarm' });
    showToast('Alarm test triggered');
  });

  // Appearance
  selFontFamily.addEventListener('change', () => { settings.fontFamily = selFontFamily.value; rowCustomFont.style.display = settings.fontFamily === 'Custom' ? 'flex' : 'none'; notifyChange(); });
  txtCustomFont.addEventListener('input', () => { settings.customFont = txtCustomFont.value.trim(); notifyChange(); });
  selFontWeight.addEventListener('change', () => { settings.fontWeight = selFontWeight.value; notifyChange(); });
  rngLetterSpacing.addEventListener('input', () => { settings.letterSpacing = rngLetterSpacing.value; valLetterSpacing.textContent = `${rngLetterSpacing.value}px`; notifyChange(); });
  colTextColor.addEventListener('input', () => { settings.textColor = colTextColor.value; colTextColorHex.textContent = colTextColor.value; notifyChange(); });
  colOverlayAccent.addEventListener('input', () => { settings.accentColor = colOverlayAccent.value; colOverlayAccentHex.textContent = colOverlayAccent.value; notifyChange(); });
  rngTextOpacity.addEventListener('input', () => { settings.textOpacity = parseInt(rngTextOpacity.value, 10); valTextOpacity.textContent = `${settings.textOpacity}%`; notifyChange(); });
  chkTextShadow.addEventListener('change', () => { settings.textShadow = chkTextShadow.checked; notifyChange(); });
  rngShadowBlur.addEventListener('input', () => { settings.shadowBlur = parseInt(rngShadowBlur.value, 10); valShadowBlur.textContent = `${settings.shadowBlur}px`; notifyChange(); });
  colCardBg.addEventListener('input', () => { settings.cardBgColor = colCardBg.value; colCardBgHex.textContent = colCardBg.value; notifyChange(); });
  rngCardBlur.addEventListener('input', () => { settings.cardBlur = parseInt(rngCardBlur.value, 10); valCardBlur.textContent = `${settings.cardBlur}px`; notifyChange(); });
  rngCardOpacity.addEventListener('input', () => { settings.cardOpacity = parseInt(rngCardOpacity.value, 10); valCardOpacity.textContent = `${settings.cardOpacity}%`; notifyChange(); });
  rngCardBorderOp.addEventListener('input', () => { settings.cardBorderOpacity = parseInt(rngCardBorderOp.value, 10); valCardBorderOp.textContent = `${settings.cardBorderOpacity}%`; notifyChange(); });
  rngCardRadius.addEventListener('input', () => { settings.cardRadius = parseInt(rngCardRadius.value, 10); valCardRadius.textContent = `${settings.cardRadius}px`; notifyChange(); });
  themeCards.forEach(c => c.addEventListener('click', () => {
    themeCards.forEach(tc => tc.classList.remove('active'));
    c.classList.add('active');
    settings.theme = c.getAttribute('data-theme');
    notifyChange();
  }));

  selLayoutPreset.addEventListener('change', () => {
    settings.layoutPreset = selLayoutPreset.value;
    if (settings.layoutPreset !== 'custom') settings.positions = {};
    notifyChange();
  });
  rngGlobalScale.addEventListener('input', () => { settings.globalScale = parseFloat(rngGlobalScale.value); valGlobalScale.textContent = `${settings.globalScale.toFixed(2)}x`; notifyChange(); });
  btnResetPositions.addEventListener('click', () => {
    settings.positions = {}; settings.layoutPreset = 'center'; selLayoutPreset.value = 'center';
    notifyChange(); showToast('Widget positions reset to center');
  });

  chkAutostart.addEventListener('change', () => {
    invokeTauri('set_autostart', { enable: chkAutostart.checked })
      .then(() => showToast(chkAutostart.checked ? 'Run at startup enabled' : 'Run at startup disabled'))
      .catch(() => {});
  });
  chkClickThrough.addEventListener('change', () => {
    const interactive = !chkClickThrough.checked;
    invokeTauri('set_interactive', { interactive }).catch(() => {});
    emitTauri('set-edit-mode', interactive);
  });

  function triggerEditMode() {
    invokeTauri('set_interactive', { interactive: true }).catch(() => {});
    emitTauri('set-edit-mode', true);
    invokeTauri('close_settings_window').catch(() => {});
  }
  btnLaunchEditMode.addEventListener('click', triggerEditMode);
  btnEnterEditMode.addEventListener('click', triggerEditMode);

  btnExportSettings.addEventListener('click', () => {
    const json = JSON.stringify(settings, null, 2);
    invokeTauri('export_settings_file', { settingsJson: json })
      .then(savedPath => showToast(`Saved to ${savedPath}`))
      .catch(() => {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = 'clockly-settings.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Settings exported');
      });
  });

  btnImportSettings.addEventListener('click', () => fileImportInput.click());
  fileImportInput.addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const raw = JSON.parse(ev.target.result);
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid');
        settings = mergeSettings(raw);
        populateUI(); notifyChange();
        showToast('Settings imported successfully');
      } catch (err) { showToast('Invalid JSON settings file'); }
    };
    reader.readAsText(file);
    fileImportInput.value = '';
  });

  btnResetSettings.addEventListener('click', () => {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
      settings = mergeSettings({});
      populateUI(); notifyChange();
      showToast('All settings reset to defaults');
    }
  });

  function refreshSystemBadges() {
    invokeTauri('get_autostart').then(e => { chkAutostart.checked = !!e; }).catch(() => {});
    invokeTauri('is_interactive').then(i => { chkClickThrough.checked = !i; }).catch(() => {});
    invokeTauri('get_desktop_layer_status').then(s => { if (s && desktopLayerBadge) desktopLayerBadge.textContent = s; }).catch(() => {});
  }

  function init() {
    refreshSystemBadges();
    invokeTauri('get_app_version').then(ver => {
      if (ver) {
        if (sidebarVersion) sidebarVersion.textContent = `v${ver}`;
        if (aboutVersion) aboutVersion.textContent = `v${ver}`;
      }
    }).catch(() => {});
    invokeTauri('get_appdata_path').then(path => { if (path) appDataPathText.textContent = `${path}\\settings.json`; }).catch(() => {});
    invokeTauri('load_settings').then(jsonStr => {
      if (jsonStr && jsonStr !== '{}') {
        try { settings = mergeSettings(JSON.parse(jsonStr)); } catch (e) {}
      }
      populateUI();
    }).catch(() => populateUI());
  }

  function copyText(text, btn) {
    const done = () => { const old = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(() => { btn.textContent = old; }, 1400); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(() => {});
  }
  const btnCopyRepo = document.getElementById('btnCopyRepo');
  const btnCopyDataPath = document.getElementById('btnCopyDataPath');
  btnCopyRepo.addEventListener('click', () => copyText(document.getElementById('aboutRepoUrl').textContent, btnCopyRepo));
  btnCopyDataPath.addEventListener('click', () => copyText(appDataPathText.textContent, btnCopyDataPath));

  init();

  if (window.__TAURI__ && window.__TAURI__.event && window.__TAURI__.event.listen) {
    window.__TAURI__.event.listen('autostart-changed', e => { chkAutostart.checked = !!e.payload; });
    window.__TAURI__.event.listen('interactive-changed', e => { chkClickThrough.checked = !e.payload; });
    window.__TAURI__.event.listen('positions-updated', e => {
      if (e.payload) {
        settings.positions = e.payload.positions || {};
        settings.layoutPreset = e.payload.layoutPreset || 'custom';
        selLayoutPreset.value = settings.layoutPreset;
      }
    });
    window.__TAURI__.event.listen('bgm-state', e => {
      if (e.payload) { liveBgmState = e.payload; renderBgmTracks(); }
    });
  }

  if (bus) {
    bus.onmessage = e => {
      if (!e.data) return;
      if (e.data.type === 'positions-updated' && e.data.payload) {
        settings.positions = e.data.payload.positions || {};
        settings.layoutPreset = e.data.payload.layoutPreset || 'custom';
        selLayoutPreset.value = settings.layoutPreset;
      } else if (e.data.type === 'bgm-state' && e.data.payload) {
        liveBgmState = e.data.payload;
        renderBgmTracks();
      }
    };
  }

  window.addEventListener('focus', () => {
    refreshSystemBadges();
    invokeTauri('load_settings').then(jsonStr => {
      if (jsonStr && jsonStr !== '{}') {
        try { settings = mergeSettings(JSON.parse(jsonStr)); populateUI(); } catch (e) {}
      }
    }).catch(() => {});
  });
})();
