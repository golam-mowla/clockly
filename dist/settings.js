// Clockly - Settings Window Logic
(function () {
  'use strict';

  const defaultSettings = window.CLOCKLY_DEFAULTS;
  let settings = Object.assign({}, defaultSettings);

  // Helper for Tauri IPC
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

  // Toast helper
  const settingsToast = document.getElementById('settingsToast');
  let toastTimer = null;
  function showToast(msg) {
    if (!settingsToast) return;
    settingsToast.textContent = msg;
    settingsToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => settingsToast.classList.remove('show'), 2600);
  }

  // Sidebar navigation
  const navItems = document.querySelectorAll('.nav-item');
  const tabPanes = document.querySelectorAll('.tab-pane');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tabId = item.getAttribute('data-tab');
      navItems.forEach(n => n.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));

      item.classList.add('active');
      const targetPane = document.getElementById(`tab-${tabId}`);
      if (targetPane) targetPane.classList.add('active');
    });
  });

  // UI Element References
  const sidebarVersion = document.getElementById('sidebarVersion');
  const aboutVersion = document.getElementById('aboutVersion');
  const desktopLayerBadge = document.getElementById('desktopLayerBadge');

  const chkAutostart = document.getElementById('chkAutostart');
  const chkClickThrough = document.getElementById('chkClickThrough');
  const chkMultiMonitor = document.getElementById('chkMultiMonitor');
  const appDataPathText = document.getElementById('appDataPathText');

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
  const btnCdHero = document.getElementById('btnCdHero');

  const chkShowAlarm = document.getElementById('chkShowAlarm');
  const chkAlarmEnabled = document.getElementById('chkAlarmEnabled');
  const inpAlarmTime = document.getElementById('inpAlarmTime');
  const txtAlarmLabel = document.getElementById('txtAlarmLabel');
  const chkAlarmSound = document.getElementById('chkAlarmSound');
  const chkAlarmNotify = document.getElementById('chkAlarmNotify');
  const btnTestAlarm = document.getElementById('btnTestAlarm');

  const selFontFamily = document.getElementById('selFontFamily');
  const rowCustomFont = document.getElementById('rowCustomFont');
  const txtCustomFont = document.getElementById('txtCustomFont');
  const selFontWeight = document.getElementById('selFontWeight');
  const rngLetterSpacing = document.getElementById('rngLetterSpacing');
  const valLetterSpacing = document.getElementById('valLetterSpacing');

  const colTextColor = document.getElementById('colTextColor');
  const colTextColorHex = document.getElementById('colTextColorHex');
  const rngTextOpacity = document.getElementById('rngTextOpacity');
  const valTextOpacity = document.getElementById('valTextOpacity');
  const chkTextShadow = document.getElementById('chkTextShadow');
  const rngShadowBlur = document.getElementById('rngShadowBlur');
  const valShadowBlur = document.getElementById('valShadowBlur');
  const rngCardBlur = document.getElementById('rngCardBlur');
  const valCardBlur = document.getElementById('valCardBlur');
  const rngCardOpacity = document.getElementById('rngCardOpacity');
  const valCardOpacity = document.getElementById('valCardOpacity');
  const rngCardRadius = document.getElementById('rngCardRadius');
  const valCardRadius = document.getElementById('valCardRadius');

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

  const themeCards = document.querySelectorAll('.theme-card');

  // Build searchable world timezone catalog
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
  let allTimezones = [];
  if (typeof Intl.supportedValuesOf === 'function') {
    try {
      const supported = Intl.supportedValuesOf('timeZone');
      const seen = new Set(curatedZones.map(z => z[0]));
      allTimezones = curatedZones.map(([id, label]) => ({ id, label }));
      supported.forEach(tz => {
        if (!seen.has(tz)) {
          allTimezones.push({ id: tz, label: tz.replace(/_/g, ' ') });
        }
      });
    } catch (e) {
      allTimezones = curatedZones.map(([id, label]) => ({ id, label }));
    }
  } else {
    allTimezones = curatedZones.map(([id, label]) => ({ id, label }));
  }

  function renderTimezoneOptions(filterQuery) {
    const q = (filterQuery || '').trim().toLowerCase();
    const curVal = settings.dualTimezone || 'Europe/London';
    const matches = q
      ? allTimezones.filter(tz => tz.id.toLowerCase().includes(q) || tz.label.toLowerCase().includes(q))
      : allTimezones;

    selDualTimezone.innerHTML = '';
    const list = matches.length > 0 ? matches : [{ id: curVal, label: curatedMap.get(curVal) || curVal }];
    list.forEach(tz => {
      const opt = document.createElement('option');
      opt.value = tz.id;
      opt.textContent = tz.label;
      selDualTimezone.appendChild(opt);
    });
    if (list.some(tz => tz.id === curVal)) {
      selDualTimezone.value = curVal;
    } else if (list.length > 0) {
      selDualTimezone.selectedIndex = 0;
    }
  }
  renderTimezoneOptions('');

  txtTzSearch.addEventListener('input', () => {
    renderTimezoneOptions(txtTzSearch.value);
    if (txtTzSearch.value.trim() && selDualTimezone.value && selDualTimezone.value !== settings.dualTimezone) {
      settings.dualTimezone = selDualTimezone.value;
      notifyChange();
    }
  });

  // Sync state to UI controls
  function populateUI() {
    chkMultiMonitor.checked = !!settings.multiMonitor;
    chkShowClock.checked = !!settings.showClock;

    btnStyleDigital.classList.toggle('active', settings.clockStyle === 'digital');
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

    chkShowDual.checked = !!settings.showDual;
    txtDualLabel.value = settings.dualLabel !== undefined ? settings.dualLabel : 'LONDON';
    renderTimezoneOptions(txtTzSearch.value);
    selDualTimezone.value = settings.dualTimezone || 'Europe/London';
    chkDualHour12.checked = !!settings.dualHour12;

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

    selFontFamily.value = settings.fontFamily || 'Inter';
    rowCustomFont.style.display = (selFontFamily.value === 'Custom') ? 'flex' : 'none';
    txtCustomFont.value = settings.customFont || '';

    selFontWeight.value = settings.fontWeight || '400';
    rngLetterSpacing.value = settings.letterSpacing || 0;
    valLetterSpacing.textContent = `${rngLetterSpacing.value}px`;

    colTextColor.value = settings.textColor || '#ffffff';
    colTextColorHex.textContent = colTextColor.value;

    rngTextOpacity.value = settings.textOpacity !== undefined ? settings.textOpacity : 100;
    valTextOpacity.textContent = `${rngTextOpacity.value}%`;

    chkTextShadow.checked = !!settings.textShadow;
    rngShadowBlur.value = settings.shadowBlur !== undefined ? settings.shadowBlur : 14;
    valShadowBlur.textContent = `${rngShadowBlur.value}px`;

    rngCardBlur.value = settings.cardBlur !== undefined ? settings.cardBlur : 16;
    valCardBlur.textContent = `${rngCardBlur.value}px`;

    rngCardOpacity.value = settings.cardOpacity !== undefined ? settings.cardOpacity : 8;
    valCardOpacity.textContent = `${rngCardOpacity.value}%`;

    rngCardRadius.value = settings.cardRadius !== undefined ? settings.cardRadius : 16;
    valCardRadius.textContent = `${rngCardRadius.value}px`;

    selLayoutPreset.value = settings.layoutPreset || 'center';
    rngGlobalScale.value = settings.globalScale || 1.0;
    valGlobalScale.textContent = `${Number(rngGlobalScale.value).toFixed(2)}x`;

    themeCards.forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-theme') === settings.theme);
    });
  }

  // Save & Broadcast changes
  function notifyChange() {
    emitTauri('settings-updated', settings);
    if (bus) bus.postMessage({ type: 'settings', payload: settings });
    invokeTauri('save_settings', { settingsJson: JSON.stringify(settings) }).catch(() => {});
  }

  // System & Clock Bindings
  chkMultiMonitor.addEventListener('change', () => {
    settings.multiMonitor = chkMultiMonitor.checked;
    invokeTauri('set_multi_monitor', { multi: settings.multiMonitor })
      .then(() => refreshSystemBadges())
      .catch(() => {});
    notifyChange();
  });

  chkShowClock.addEventListener('change', () => {
    settings.showClock = chkShowClock.checked;
    notifyChange();
  });

  btnStyleDigital.addEventListener('click', () => {
    settings.clockStyle = 'digital';
    btnStyleDigital.classList.add('active');
    btnStyleAnalog.classList.remove('active');
    notifyChange();
  });

  btnStyleAnalog.addEventListener('click', () => {
    settings.clockStyle = 'analog';
    btnStyleAnalog.classList.add('active');
    btnStyleDigital.classList.remove('active');
    notifyChange();
  });

  btnFmt12.addEventListener('click', () => {
    settings.hour12 = true;
    btnFmt12.classList.add('active');
    btnFmt24.classList.remove('active');
    notifyChange();
  });

  btnFmt24.addEventListener('click', () => {
    settings.hour12 = false;
    btnFmt24.classList.add('active');
    btnFmt12.classList.remove('active');
    notifyChange();
  });

  chkShowAmPm.addEventListener('change', () => {
    settings.showAmPm = chkShowAmPm.checked;
    notifyChange();
  });

  chkShowSeconds.addEventListener('change', () => {
    settings.showSeconds = chkShowSeconds.checked;
    notifyChange();
  });

  rngClockScale.addEventListener('input', () => {
    settings.clockScale = parseFloat(rngClockScale.value);
    valClockScale.textContent = `${settings.clockScale.toFixed(2)}x`;
    notifyChange();
  });

  chkShowDate.addEventListener('change', () => {
    settings.showDate = chkShowDate.checked;
    notifyChange();
  });

  chkShowWeekday.addEventListener('change', () => {
    settings.showWeekday = chkShowWeekday.checked;
    notifyChange();
  });

  selDateFormat.addEventListener('change', () => {
    settings.dateFormat = selDateFormat.value;
    notifyChange();
  });

  // Dual Clock
  chkShowDual.addEventListener('change', () => {
    settings.showDual = chkShowDual.checked;
    notifyChange();
  });

  txtDualLabel.addEventListener('input', () => {
    settings.dualLabel = txtDualLabel.value;
    notifyChange();
  });
  txtDualLabel.addEventListener('blur', () => {
    settings.dualLabel = txtDualLabel.value.trim() || 'LONDON';
    txtDualLabel.value = settings.dualLabel;
    notifyChange();
  });

  selDualTimezone.addEventListener('change', () => {
    settings.dualTimezone = selDualTimezone.value;
    notifyChange();
  });

  chkDualHour12.addEventListener('change', () => {
    settings.dualHour12 = chkDualHour12.checked;
    notifyChange();
  });

  // Stopwatch
  chkShowStopwatch.addEventListener('change', () => {
    settings.showStopwatch = chkShowStopwatch.checked;
    notifyChange();
  });

  chkStopwatchGlass.addEventListener('change', () => {
    settings.stopwatchGlass = chkStopwatchGlass.checked;
    notifyChange();
  });

  // Pomodoro
  chkShowPomodoro.addEventListener('change', () => {
    settings.showPomodoro = chkShowPomodoro.checked;
    notifyChange();
  });

  chkPomodoroGlass.addEventListener('change', () => {
    settings.pomodoroGlass = chkPomodoroGlass.checked;
    notifyChange();
  });

  function clampInt(v, min, max) {
    const n = parseInt(v, 10);
    return isNaN(n) ? min : Math.max(min, Math.min(max, n));
  }

  numPomFocus.addEventListener('change', () => {
    settings.pomFocusDuration = clampInt(numPomFocus.value, 1, 90);
    numPomFocus.value = settings.pomFocusDuration;
    notifyChange();
  });

  numPomShort.addEventListener('change', () => {
    settings.pomShortBreak = clampInt(numPomShort.value, 1, 30);
    numPomShort.value = settings.pomShortBreak;
    notifyChange();
  });

  numPomLong.addEventListener('change', () => {
    settings.pomLongBreak = clampInt(numPomLong.value, 1, 60);
    numPomLong.value = settings.pomLongBreak;
    notifyChange();
  });

  numPomInterval.addEventListener('change', () => {
    settings.pomLongBreakInterval = clampInt(numPomInterval.value, 2, 10);
    numPomInterval.value = settings.pomLongBreakInterval;
    notifyChange();
  });

  chkPomAutoCycle.addEventListener('change', () => {
    settings.pomAutoCycle = chkPomAutoCycle.checked;
    notifyChange();
  });

  chkPomSound.addEventListener('change', () => {
    settings.pomSound = chkPomSound.checked;
    notifyChange();
  });

  chkPomNotification.addEventListener('change', () => {
    settings.pomNotification = chkPomNotification.checked;
    notifyChange();
  });

  // Countdown
  const pad2 = n => String(n).padStart(2, '0');
  function updateCdTotalText() {
    const total = (settings.cdHours || 0) * 3600 + (settings.cdMinutes || 0) * 60 + (settings.cdSeconds || 0);
    cdTotalText.textContent = `${pad2(Math.floor(total / 3600))}:${pad2(Math.floor((total % 3600) / 60))}:${pad2(total % 60)}`;
  }

  function readCdDuration() {
    settings.cdHours = clampInt(numCdHours.value, 0, 999);
    settings.cdMinutes = clampInt(numCdMinutes.value, 0, 59);
    settings.cdSeconds = clampInt(numCdSeconds.value, 0, 59);
    updateCdTotalText();
    notifyChange();
  }

  function sendCdCommand(cmd) {
    emitTauri('cd-command', cmd);
    if (bus) bus.postMessage({ type: 'cd-command', payload: cmd });
  }

  chkShowCountdown.addEventListener('change', () => {
    settings.showCountdown = chkShowCountdown.checked;
    notifyChange();
  });

  txtCdLabel.addEventListener('input', () => {
    settings.cdLabel = txtCdLabel.value;
    notifyChange();
  });
  txtCdLabel.addEventListener('blur', () => {
    settings.cdLabel = txtCdLabel.value.trim() || 'Countdown';
    txtCdLabel.value = settings.cdLabel;
    notifyChange();
  });

  btnCdModeDur.addEventListener('click', () => {
    settings.cdMode = 'duration';
    populateUI();
    notifyChange();
  });

  btnCdModeTarget.addEventListener('click', () => {
    settings.cdMode = 'target';
    populateUI();
    notifyChange();
  });

  [numCdHours, numCdMinutes, numCdSeconds].forEach(el => el.addEventListener('change', () => {
    readCdDuration();
    populateUI();
  }));

  document.querySelectorAll('.cd-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const total = parseInt(chip.getAttribute('data-sec'), 10) || 0;
      settings.cdHours = Math.floor(total / 3600);
      settings.cdMinutes = Math.floor((total % 3600) / 60);
      settings.cdSeconds = total % 60;
      populateUI();
      notifyChange();
    });
  });

  inpCdTarget.addEventListener('change', () => {
    settings.cdTarget = inpCdTarget.value;
    settings.cdTargetSetAt = Date.now();
    notifyChange();
  });

  chkCdSound.addEventListener('change', () => {
    settings.cdSound = chkCdSound.checked;
    notifyChange();
  });

  chkCdNotify.addEventListener('change', () => {
    settings.cdNotify = chkCdNotify.checked;
    notifyChange();
  });

  btnCdStart.addEventListener('click', () => {
    if (!settings.showCountdown) {
      settings.showCountdown = true;
      chkShowCountdown.checked = true;
      notifyChange();
    }
    sendCdCommand('start');
  });
  btnCdPause.addEventListener('click', () => sendCdCommand('pause'));
  btnCdReset.addEventListener('click', () => sendCdCommand('reset'));

  // Interactive hourglass: flip + drain demo
  const heroSvg = btnCdHero.querySelector('.hg');
  let heroAnim = null;
  btnCdHero.addEventListener('click', () => {
    heroSvg.classList.remove('flipping');
    void heroSvg.getBoundingClientRect();
    heroSvg.classList.add('flipping');
    heroSvg.classList.add('running');
    cancelAnimationFrame(heroAnim);
    const t0 = performance.now();
    const dur = 3000;
    const step = now => {
      const k = Math.min(1, (now - t0 - 500) / dur);
      heroSvg.style.setProperty('--p', k < 0 ? 1 : 1 - k);
      if (now - t0 < dur + 500) {
        heroAnim = requestAnimationFrame(step);
      } else {
        heroSvg.classList.remove('running', 'flipping');
      }
    };
    heroSvg.style.setProperty('--p', 1);
    heroAnim = requestAnimationFrame(step);
  });

  // Alarm Bindings
  chkShowAlarm.addEventListener('change', () => {
    settings.showAlarm = chkShowAlarm.checked;
    notifyChange();
  });

  chkAlarmEnabled.addEventListener('change', () => {
    settings.alarmEnabled = chkAlarmEnabled.checked;
    notifyChange();
  });

  inpAlarmTime.addEventListener('change', () => {
    settings.alarmTime = inpAlarmTime.value || '07:30';
    notifyChange();
  });

  txtAlarmLabel.addEventListener('input', () => {
    settings.alarmLabel = txtAlarmLabel.value;
    notifyChange();
  });
  txtAlarmLabel.addEventListener('blur', () => {
    settings.alarmLabel = txtAlarmLabel.value.trim() || 'Wake Up';
    txtAlarmLabel.value = settings.alarmLabel;
    notifyChange();
  });

  chkAlarmSound.addEventListener('change', () => {
    settings.alarmSound = chkAlarmSound.checked;
    notifyChange();
  });

  chkAlarmNotify.addEventListener('change', () => {
    settings.alarmNotify = chkAlarmNotify.checked;
    notifyChange();
  });

  btnTestAlarm.addEventListener('click', () => {
    emitTauri('test-alarm', true);
    if (bus) bus.postMessage({ type: 'test-alarm' });
    showToast('Test alarm triggered');
  });

  // Appearance Bindings
  selFontFamily.addEventListener('change', () => {
    settings.fontFamily = selFontFamily.value;
    rowCustomFont.style.display = (settings.fontFamily === 'Custom') ? 'flex' : 'none';
    notifyChange();
  });

  txtCustomFont.addEventListener('input', () => {
    settings.customFont = txtCustomFont.value.trim();
    notifyChange();
  });

  selFontWeight.addEventListener('change', () => {
    settings.fontWeight = selFontWeight.value;
    notifyChange();
  });

  rngLetterSpacing.addEventListener('input', () => {
    settings.letterSpacing = rngLetterSpacing.value;
    valLetterSpacing.textContent = `${rngLetterSpacing.value}px`;
    notifyChange();
  });

  colTextColor.addEventListener('input', () => {
    settings.textColor = colTextColor.value;
    colTextColorHex.textContent = colTextColor.value;
    notifyChange();
  });

  rngTextOpacity.addEventListener('input', () => {
    settings.textOpacity = parseInt(rngTextOpacity.value, 10);
    valTextOpacity.textContent = `${settings.textOpacity}%`;
    notifyChange();
  });

  chkTextShadow.addEventListener('change', () => {
    settings.textShadow = chkTextShadow.checked;
    notifyChange();
  });

  rngShadowBlur.addEventListener('input', () => {
    settings.shadowBlur = parseInt(rngShadowBlur.value, 10);
    valShadowBlur.textContent = `${settings.shadowBlur}px`;
    notifyChange();
  });

  rngCardBlur.addEventListener('input', () => {
    settings.cardBlur = parseInt(rngCardBlur.value, 10);
    valCardBlur.textContent = `${settings.cardBlur}px`;
    notifyChange();
  });

  rngCardOpacity.addEventListener('input', () => {
    settings.cardOpacity = parseInt(rngCardOpacity.value, 10);
    valCardOpacity.textContent = `${settings.cardOpacity}%`;
    notifyChange();
  });

  rngCardRadius.addEventListener('input', () => {
    settings.cardRadius = parseInt(rngCardRadius.value, 10);
    valCardRadius.textContent = `${settings.cardRadius}px`;
    notifyChange();
  });

  selLayoutPreset.addEventListener('change', () => {
    settings.layoutPreset = selLayoutPreset.value;
    if (settings.layoutPreset !== 'custom') {
      settings.positions = {};
    }
    notifyChange();
  });

  rngGlobalScale.addEventListener('input', () => {
    settings.globalScale = parseFloat(rngGlobalScale.value);
    valGlobalScale.textContent = `${settings.globalScale.toFixed(2)}x`;
    notifyChange();
  });

  themeCards.forEach(c => {
    c.addEventListener('click', () => {
      themeCards.forEach(tc => tc.classList.remove('active'));
      c.classList.add('active');
      settings.theme = c.getAttribute('data-theme');
      notifyChange();
    });
  });

  btnResetPositions.addEventListener('click', () => {
    settings.positions = {};
    settings.layoutPreset = 'center';
    selLayoutPreset.value = 'center';
    notifyChange();
    showToast('Widget positions reset to center');
  });

  // Autostart Checkbox
  chkAutostart.addEventListener('change', () => {
    invokeTauri('set_autostart', { enable: chkAutostart.checked })
      .then(() => showToast(chkAutostart.checked ? 'Run at startup enabled' : 'Run at startup disabled'))
      .catch(() => {});
  });

  // Click-through Checkbox
  chkClickThrough.addEventListener('change', () => {
    const interactive = !chkClickThrough.checked;
    invokeTauri('set_interactive', { interactive }).catch(() => {});
    emitTauri('set-edit-mode', interactive);
  });

  // Edit Mode Launch
  function triggerEditMode() {
    invokeTauri('set_interactive', { interactive: true }).catch(() => {});
    emitTauri('set-edit-mode', true);
    invokeTauri('close_settings_window').catch(() => {});
  }
  btnLaunchEditMode.addEventListener('click', triggerEditMode);
  btnEnterEditMode.addEventListener('click', triggerEditMode);

  // Export JSON (uses native backend Downloads export with browser Blob fallback)
  btnExportSettings.addEventListener('click', () => {
    const json = JSON.stringify(settings, null, 2);
    invokeTauri('export_settings_file', { settingsJson: json })
      .then(savedPath => showToast(`Saved to ${savedPath}`))
      .catch(() => {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'clockly-settings.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('Settings exported');
      });
  });

  // Import JSON (filters to known keys so malformed payloads stay safe)
  btnImportSettings.addEventListener('click', () => {
    fileImportInput.click();
  });

  fileImportInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const raw = JSON.parse(ev.target.result);
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          throw new Error('Expected JSON object');
        }
        const clean = {};
        Object.keys(defaultSettings).forEach(k => {
          if (k in raw) clean[k] = raw[k];
        });
        settings = Object.assign({}, defaultSettings, clean);
        populateUI();
        notifyChange();
        showToast('Settings imported successfully');
      } catch (err) {
        showToast('Invalid JSON settings file');
      }
    };
    reader.readAsText(file);
    fileImportInput.value = '';
  });

  // Reset to Defaults
  btnResetSettings.addEventListener('click', () => {
    if (confirm('Are you sure you want to reset all settings to defaults?')) {
      settings = Object.assign({}, defaultSettings);
      populateUI();
      notifyChange();
      showToast('All settings reset to defaults');
    }
  });

  function refreshSystemBadges() {
    invokeTauri('get_autostart').then(enabled => {
      chkAutostart.checked = !!enabled;
    }).catch(() => {});

    invokeTauri('is_interactive').then(interactive => {
      chkClickThrough.checked = !interactive;
    }).catch(() => {});

    invokeTauri('get_desktop_layer_status').then(status => {
      if (status && desktopLayerBadge) desktopLayerBadge.textContent = status;
    }).catch(() => {});
  }

  // Load from Backend on Startup
  function init() {
    refreshSystemBadges();

    invokeTauri('get_app_version').then(ver => {
      if (ver) {
        if (sidebarVersion) sidebarVersion.textContent = `v${ver}`;
        if (aboutVersion) aboutVersion.textContent = `v${ver}`;
      }
    }).catch(() => {});

    invokeTauri('get_appdata_path').then(path => {
      if (path) appDataPathText.textContent = `${path}\\settings.json`;
    }).catch(() => {});

    invokeTauri('load_settings').then(jsonStr => {
      if (jsonStr && jsonStr !== '{}') {
        try {
          const loaded = JSON.parse(jsonStr);
          settings = Object.assign({}, defaultSettings, loaded);
        } catch (e) {
          console.error(e);
        }
      }
      populateUI();
    }).catch(() => {
      populateUI();
    });
  }

  // About tab: copy helpers
  function copyText(text, btn) {
    const done = () => {
      const old = btn.textContent;
      btn.textContent = 'Copied ✓';
      setTimeout(() => { btn.textContent = old; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {});
    }
  }
  const btnCopyRepo = document.getElementById('btnCopyRepo');
  const btnCopyDataPath = document.getElementById('btnCopyDataPath');
  btnCopyRepo.addEventListener('click', () => copyText(document.getElementById('aboutRepoUrl').textContent, btnCopyRepo));
  btnCopyDataPath.addEventListener('click', () => copyText(appDataPathText.textContent, btnCopyDataPath));

  init();

  // Keep Settings synchronized with Tray, Hotkey, and Desktop Drag actions
  if (window.__TAURI__ && window.__TAURI__.event && window.__TAURI__.event.listen) {
    window.__TAURI__.event.listen('autostart-changed', event => {
      chkAutostart.checked = !!event.payload;
    });
    window.__TAURI__.event.listen('interactive-changed', event => {
      chkClickThrough.checked = !event.payload;
    });
    window.__TAURI__.event.listen('positions-updated', event => {
      if (event.payload) {
        settings.positions = event.payload.positions || {};
        settings.layoutPreset = event.payload.layoutPreset || 'custom';
        selLayoutPreset.value = settings.layoutPreset;
      }
    });
  }
  if (bus) {
    bus.onmessage = e => {
      if (e.data && e.data.type === 'positions-updated' && e.data.payload) {
        settings.positions = e.data.payload.positions || {};
        settings.layoutPreset = e.data.payload.layoutPreset || 'custom';
        selLayoutPreset.value = settings.layoutPreset;
      }
    };
  }

  window.addEventListener('focus', () => {
    refreshSystemBadges();
    invokeTauri('load_settings').then(jsonStr => {
      if (jsonStr && jsonStr !== '{}') {
        try {
          settings = Object.assign({}, defaultSettings, JSON.parse(jsonStr));
          populateUI();
        } catch (e) { /* ignore */ }
      }
    }).catch(() => {});
  });

})();
