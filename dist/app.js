// Clockly - High-Performance Wallpaper & Widget Engine
(function () {
  'use strict';

  const {
    mergeSettings,
    mediaSrc,
    playSfx,
    hexToRgb,
    getHtmlPresetSrcdoc,
    escapeHtml,
    formatAlarmTime
  } = window.CLOCKLY_UTILS;

  let settings = mergeSettings({});
  let isEditMode = false;
  let isFullscreenAppActive = false;

  // DOM Elements
  const stage = document.getElementById('stage');
  const editModeBanner = document.getElementById('editModeBanner');
  const btnExitEdit = document.getElementById('btnExitEdit');
  const btnOpenSettingsFromBanner = document.getElementById('btnOpenSettingsFromBanner');

  const wallpaperLayer = document.getElementById('wallpaperLayer');
  const wpImage = document.getElementById('wpImage');
  const wpVideo = document.getElementById('wpVideo');
  const wpFrame = document.getElementById('wpFrame');

  const widgetDate = document.getElementById('widgetDate');
  const dateText = document.getElementById('dateText');

  const widgetClock = document.getElementById('widgetClock');
  const digitalClock = document.getElementById('digitalClock');
  const clockHours = document.getElementById('clockHours');
  const clockMinutes = document.getElementById('clockMinutes');
  const clockSecondsWrapper = document.getElementById('clockSecondsWrapper');
  const clockSeconds = document.getElementById('clockSeconds');
  const clockAmPm = document.getElementById('clockAmPm');

  const analogClock = document.getElementById('analogClock');
  const dialTicks = document.getElementById('dialTicks');
  const hourHand = document.getElementById('hourHand');
  const minuteHand = document.getElementById('minuteHand');
  const secondHand = document.getElementById('secondHand');

  const widgetDual = document.getElementById('widgetDual');
  const dualLabel = document.getElementById('dualLabel');
  const dualTime = document.getElementById('dualTime');

  const widgetStopwatch = document.getElementById('widgetStopwatch');
  const swTime = document.getElementById('swTime');
  const swBtnStart = document.getElementById('swBtnStart');
  const swBtnLap = document.getElementById('swBtnLap');
  const swBtnReset = document.getElementById('swBtnReset');
  const swLapList = document.getElementById('swLapList');

  const widgetPomodoro = document.getElementById('widgetPomodoro');
  const pomModeTag = document.getElementById('pomModeTag');
  const pomSessionCount = document.getElementById('pomSessionCount');
  const pomTime = document.getElementById('pomTime');
  const pomProgressBar = document.getElementById('pomProgressBar');
  const pomBtnStart = document.getElementById('pomBtnStart');
  const pomBtnSkip = document.getElementById('pomBtnSkip');
  const pomBtnReset = document.getElementById('pomBtnReset');

  const widgetCountdown = document.getElementById('widgetCountdown');
  const cdTime = document.getElementById('cdTime');
  const cdLabelEl = document.getElementById('cdLabel');
  const cdSub = document.getElementById('cdSub');
  const cdProgressBar = document.getElementById('cdProgressBar');
  const cdHourglass = document.getElementById('cdHourglass');

  const widgetAlarm = document.getElementById('widgetAlarm');
  const alarmStatusBadge = document.getElementById('alarmStatusBadge');
  const alarmTimeDisplay = document.getElementById('alarmTimeDisplay');
  const alarmLabelDisplay = document.getElementById('alarmLabelDisplay');
  const alarmRingActions = document.getElementById('alarmRingActions');
  const alarmBtnDismiss = document.getElementById('alarmBtnDismiss');
  const alarmBtnSnooze = document.getElementById('alarmBtnSnooze');

  const widgetBgm = document.getElementById('widgetBgm');
  const bgmStatusBadge = document.getElementById('bgmStatusBadge');
  const bgmTrackTitle = document.getElementById('bgmTrackTitle');
  const bgmBtnPrev = document.getElementById('bgmBtnPrev');
  const bgmBtnPlay = document.getElementById('bgmBtnPlay');
  const bgmBtnNext = document.getElementById('bgmBtnNext');

  const customTextsMount = document.getElementById('customTextsMount');

  let bus = null;
  try { bus = new BroadcastChannel('clockly'); } catch (e) { /* unavailable */ }

  function tauriInvoke(cmd, args) {
    if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
      return window.__TAURI__.core.invoke(cmd, args);
    }
    return Promise.reject(new Error('no tauri'));
  }

  function tauriEmit(event, payload) {
    if (window.__TAURI__ && window.__TAURI__.event && window.__TAURI__.event.emit) {
      return window.__TAURI__.event.emit(event, payload);
    }
    return Promise.resolve();
  }

  function initAnalogDial() {
    dialTicks.innerHTML = '';
    for (let i = 0; i < 60; i++) {
      const angle = (i * 6) * Math.PI / 180;
      const isMajor = (i % 5 === 0);
      const r1 = isMajor ? 98 : 104;
      const r2 = 110;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', 120 + r1 * Math.sin(angle));
      line.setAttribute('y1', 120 - r1 * Math.cos(angle));
      line.setAttribute('x2', 120 + r2 * Math.sin(angle));
      line.setAttribute('y2', 120 - r2 * Math.cos(angle));
      if (isMajor) line.classList.add('major');
      dialTicks.appendChild(line);
    }
  }
  initAnalogDial();

  function showNotification(title, body) {
    if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
      tauriInvoke('show_notification', { title, body }).catch(() => {});
    } else if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }

  // ==================== WALLPAPER ENGINE ====================
  let currentWpSig = '';

  function syncWallpaperPlaybackState() {
    const pauseLive = isFullscreenAppActive && settings.wpPauseFullscreen !== false;
    if (settings.wpMode === 'video' && wpVideo.src) {
      if (pauseLive) wpVideo.pause();
      else wpVideo.play().catch(() => {});
    }
    if (settings.wpMode === 'html' && wpFrame.contentWindow) {
      try {
        wpFrame.contentWindow.postMessage({ type: 'clockly-pause', paused: pauseLive }, '*');
      } catch (e) { /* cross-origin local html */ }
    }
  }

  function applyWallpaper() {
    const mode = settings.wpMode || 'none';
    if (mode === 'none') {
      wallpaperLayer.classList.add('hidden');
      if (wpImage.getAttribute('src')) wpImage.removeAttribute('src');
      if (wpVideo.getAttribute('src')) {
        wpVideo.pause();
        wpVideo.removeAttribute('src');
        wpVideo.load();
      }
      if (wpFrame.getAttribute('src') || wpFrame.getAttribute('srcdoc')) {
        wpFrame.removeAttribute('src');
        wpFrame.removeAttribute('srcdoc');
      }
      wpImage.classList.add('hidden');
      wpVideo.classList.add('hidden');
      wpFrame.classList.add('hidden');
      currentWpSig = 'none';
      return;
    }

    wallpaperLayer.classList.remove('hidden');
    const blur = Number(settings.wpBlur || 0);
    const overscan = blur > 0 ? (1 + blur * 0.0025).toFixed(3) : '1';
    wallpaperLayer.style.setProperty('--wp-fit', settings.wpFit || 'cover');
    wallpaperLayer.style.setProperty('--wp-opacity', ((settings.wpOpacity !== undefined ? settings.wpOpacity : 100) / 100).toString());
    wallpaperLayer.style.setProperty('--wp-blur', `${blur}px`);
    wallpaperLayer.style.setProperty('--wp-brightness', ((settings.wpBrightness !== undefined ? settings.wpBrightness : 100) / 100).toString());
    wallpaperLayer.style.setProperty('--wp-dim', ((settings.wpDim !== undefined ? settings.wpDim : 15) / 100).toString());
    wallpaperLayer.style.setProperty('--wp-overscan', overscan);

    if (mode === 'image') {
      wpVideo.classList.add('hidden');
      wpFrame.classList.add('hidden');
      if (wpVideo.getAttribute('src')) { wpVideo.pause(); wpVideo.removeAttribute('src'); wpVideo.load(); }
      wpImage.classList.remove('hidden');
      const src = mediaSrc(settings.wpImagePath);
      if (currentWpSig !== `img:${src}`) {
        currentWpSig = `img:${src}`;
        if (src) wpImage.src = src;
        else wpImage.removeAttribute('src');
      }
    } else if (mode === 'video') {
      wpImage.classList.add('hidden');
      wpFrame.classList.add('hidden');
      if (wpImage.getAttribute('src')) wpImage.removeAttribute('src');
      wpVideo.classList.remove('hidden');
      const src = mediaSrc(settings.wpVideoPath);
      const vol = Math.max(0, Math.min(1, Number(settings.wpVideoVolume || 0) / 100));
      wpVideo.muted = vol === 0;
      wpVideo.volume = vol;
      wpVideo.playbackRate = Math.max(0.25, Math.min(2.0, Number(settings.wpVideoSpeed || 1)));
      if (currentWpSig !== `vid:${src}`) {
        currentWpSig = `vid:${src}`;
        if (src) {
          wpVideo.src = src;
          wpVideo.load();
        } else {
          wpVideo.removeAttribute('src');
          wpVideo.load();
        }
      }
      syncWallpaperPlaybackState();
    } else if (mode === 'html') {
      wpImage.classList.add('hidden');
      wpVideo.classList.add('hidden');
      if (wpVideo.getAttribute('src')) { wpVideo.pause(); wpVideo.removeAttribute('src'); wpVideo.load(); }
      wpFrame.classList.remove('hidden');

      const srcMode = settings.wpHtmlSource || 'preset';
      if (srcMode === 'file') {
        const fileSrc = mediaSrc(settings.wpHtmlFilePath);
        const sig = `htmlfile:${fileSrc}`;
        if (currentWpSig !== sig) {
          currentWpSig = sig;
          wpFrame.removeAttribute('srcdoc');
          if (fileSrc) wpFrame.src = fileSrc;
          else wpFrame.removeAttribute('src');
        }
      } else if (srcMode === 'inline') {
        const html = settings.wpHtmlInline || '<!DOCTYPE html><html><body style="background:#0b1120;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif"><h3>Paste HTML in Settings → Wallpaper</h3></body></html>';
        const sig = `htmlinline:${html.length}:${html.slice(0, 64)}:${html.slice(-64)}`;
        if (currentWpSig !== sig) {
          currentWpSig = sig;
          wpFrame.removeAttribute('src');
          wpFrame.srcdoc = html;
        }
      } else {
        const preset = settings.wpHtmlPreset || 'aurora';
        const sig = `htmlpreset:${preset}`;
        if (currentWpSig !== sig) {
          currentWpSig = sig;
          wpFrame.removeAttribute('src');
          wpFrame.srcdoc = getHtmlPresetSrcdoc(preset);
        }
      }
      syncWallpaperPlaybackState();
    }
  }

  // ==================== BGM MUSIC ENGINE ====================
  const bgmAudio = new Audio();
  bgmAudio.preload = 'metadata';
  let bgmIndex = 0;
  let bgmIsPlaying = false;
  let bgmPausedForFullscreen = false;

  function updateBgmUi() {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    const cur = tracks[bgmIndex];
    bgmTrackTitle.textContent = cur ? cur.name : 'No track loaded';
    bgmBtnPlay.textContent = bgmIsPlaying ? 'Pause' : 'Play';
    if (bgmIsPlaying) {
      bgmStatusBadge.textContent = 'PLAYING';
      bgmStatusBadge.className = 'card-badge';
    } else if (tracks.length > 0) {
      bgmStatusBadge.textContent = 'PAUSED';
      bgmStatusBadge.className = 'card-badge badge-dim';
    } else {
      bgmStatusBadge.textContent = 'IDLE';
      bgmStatusBadge.className = 'card-badge badge-dim';
    }
    const payload = { playing: bgmIsPlaying, index: bgmIndex, trackName: cur ? cur.name : '' };
    tauriEmit('bgm-state', payload);
    if (bus) bus.postMessage({ type: 'bgm-state', payload });
  }

  function bgmLoadIndex(idx, autoPlay) {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    if (tracks.length === 0) {
      bgmAudio.pause();
      bgmAudio.removeAttribute('src');
      bgmIsPlaying = false;
      bgmIndex = 0;
      updateBgmUi();
      return;
    }
    bgmIndex = ((idx % tracks.length) + tracks.length) % tracks.length;
    const src = mediaSrc(tracks[bgmIndex].path);
    if (bgmAudio.src !== src) {
      bgmAudio.src = src;
    }
    bgmAudio.volume = Math.max(0, Math.min(1, Number(settings.bgmVolume !== undefined ? settings.bgmVolume : 45) / 100));
    bgmAudio.loop = settings.bgmLoopMode === 'one';
    if (autoPlay) {
      bgmAudio.play().then(() => {
        bgmIsPlaying = true;
        updateBgmUi();
      }).catch(() => {
        bgmIsPlaying = false;
        updateBgmUi();
      });
    } else {
      updateBgmUi();
    }
  }

  function bgmPlay() {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    if (tracks.length === 0) return;
    if (!bgmAudio.src) {
      bgmLoadIndex(bgmIndex, true);
      return;
    }
    bgmAudio.volume = Math.max(0, Math.min(1, Number(settings.bgmVolume !== undefined ? settings.bgmVolume : 45) / 100));
    bgmAudio.loop = settings.bgmLoopMode === 'one';
    bgmAudio.play().then(() => {
      bgmIsPlaying = true;
      updateBgmUi();
    }).catch(() => {});
  }

  function bgmPause() {
    bgmAudio.pause();
    bgmIsPlaying = false;
    updateBgmUi();
  }

  function bgmNext() {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    if (tracks.length === 0) return;
    const nextIdx = settings.bgmShuffle && tracks.length > 1
      ? Math.floor(Math.random() * tracks.length)
      : (bgmIndex + 1) % tracks.length;
    bgmLoadIndex(nextIdx, true);
  }

  function bgmPrev() {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    if (tracks.length === 0) return;
    const prevIdx = (bgmIndex - 1 + tracks.length) % tracks.length;
    bgmLoadIndex(prevIdx, true);
  }

  bgmAudio.addEventListener('ended', () => {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    if (settings.bgmLoopMode === 'one') return;
    if (settings.bgmLoopMode === 'none' && bgmIndex >= tracks.length - 1) {
      bgmIsPlaying = false;
      updateBgmUi();
      return;
    }
    bgmNext();
  });

  bgmBtnPlay.addEventListener('click', () => { if (bgmIsPlaying) bgmPause(); else bgmPlay(); });
  bgmBtnNext.addEventListener('click', bgmNext);
  bgmBtnPrev.addEventListener('click', bgmPrev);

  function syncBgmSettings(isStartup) {
    const tracks = Array.isArray(settings.bgmTracks) ? settings.bgmTracks : [];
    bgmAudio.volume = Math.max(0, Math.min(1, Number(settings.bgmVolume !== undefined ? settings.bgmVolume : 45) / 100));
    bgmAudio.loop = settings.bgmLoopMode === 'one';
    if (!settings.bgmEnabled || tracks.length === 0) {
      if (bgmIsPlaying) bgmPause();
      updateBgmUi();
      return;
    }
    if (bgmIndex >= tracks.length) bgmIndex = 0;
    const curTrack = tracks[bgmIndex];
    const desiredSrc = curTrack ? mediaSrc(curTrack.path) : '';
    if (desiredSrc && bgmAudio.src !== desiredSrc) {
      bgmAudio.src = desiredSrc;
    }
    if (isStartup && settings.bgmPlaying && !bgmIsPlaying) {
      bgmPlay();
    } else {
      updateBgmUi();
    }
  }

  function handleBgmCommand(cmd) {
    if (!cmd) return;
    if (cmd.action === 'toggle') {
      if (!settings.bgmEnabled) settings.bgmEnabled = true;
      if (bgmIsPlaying) bgmPause(); else bgmPlay();
    } else if (cmd.action === 'play') {
      settings.bgmEnabled = true;
      if (typeof cmd.index === 'number') bgmLoadIndex(cmd.index, true);
      else bgmPlay();
    } else if (cmd.action === 'pause') {
      bgmPause();
    } else if (cmd.action === 'next') {
      bgmNext();
    } else if (cmd.action === 'prev') {
      bgmPrev();
    }
  }

  // ==================== DATE & ALARM ====================
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function formatDate(d, fmt, showWk) {
    const dayName = days[d.getDay()];
    const monthName = months[d.getMonth()];
    const dateNum = String(d.getDate()).padStart(2, '0');
    const monthNum = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    let res = '';
    switch (fmt) {
      case 'YYYY-MM-DD': res = `${year}-${monthNum}-${dateNum}`; break;
      case 'MM/DD/YYYY': res = `${monthNum}/${dateNum}/${year}`; break;
      case 'DD/MM/YYYY': res = `${dateNum}/${monthNum}/${year}`; break;
      case 'DD MMMM YYYY':
      default: res = `${dateNum} ${monthName.toUpperCase()} ${year}`; break;
    }
    return showWk ? `${dayName.toUpperCase()}, ${res}` : res;
  }

  let lastAlarmFiredKey = '';
  let lastHourlyKey = '';
  let alarmSnoozeUntil = 0;

  function triggerAlarm(label) {
    if (settings.alarmSound !== false) {
      playSfx(settings.sfxProfiles && settings.sfxProfiles.alarm, settings.sfxVolume);
    }
    if (settings.alarmNotify !== false) {
      showNotification('Clockly Alarm', label || 'Alarm ringing!');
    }
    widgetAlarm.classList.add('alarm-ringing');
    alarmRingActions.classList.remove('hidden');
  }

  function dismissAlarm() {
    alarmSnoozeUntil = 0;
    widgetAlarm.classList.remove('alarm-ringing');
    alarmRingActions.classList.add('hidden');
  }

  function snoozeAlarm() {
    alarmSnoozeUntil = Date.now() + 5 * 60 * 1000;
    widgetAlarm.classList.remove('alarm-ringing');
    alarmRingActions.classList.add('hidden');
  }

  alarmBtnDismiss.addEventListener('click', dismissAlarm);
  alarmBtnSnooze.addEventListener('click', snoozeAlarm);

  // ==================== CLOCK UPDATE ====================
  let lastMinute = -1;

  function updateClock() {
    const now = new Date();
    const curSec = now.getSeconds();
    const curMin = now.getMinutes();

    let h = now.getHours();
    const m = String(curMin).padStart(2, '0');
    const s = String(curSec).padStart(2, '0');
    let ampm = '';

    if (settings.hour12) {
      ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
    }
    const hStr = String(h).padStart(2, '0');

    if (clockHours.textContent !== hStr) clockHours.textContent = hStr;
    if (clockMinutes.textContent !== m) clockMinutes.textContent = m;
    if (clockSeconds.textContent !== s) clockSeconds.textContent = s;
    if (clockAmPm.textContent !== ampm) clockAmPm.textContent = ampm;

    if (settings.clockStyle === 'analog') {
      const ms = now.getMilliseconds();
      secondHand.setAttribute('transform', `rotate(${(curSec + ms / 1000) * 6} 120 120)`);
      minuteHand.setAttribute('transform', `rotate(${(curMin + curSec / 60) * 6} 120 120)`);
      hourHand.setAttribute('transform', `rotate(${((now.getHours() % 12) + curMin / 60) * 30} 120 120)`);
    }

    if (alarmSnoozeUntil > 0 && Date.now() >= alarmSnoozeUntil) {
      alarmSnoozeUntil = 0;
      triggerAlarm(`${settings.alarmLabel || 'Alarm'} (Snoozed)`);
    }

    if (curMin !== lastMinute) {
      lastMinute = curMin;
      const dStr = formatDate(now, settings.dateFormat, settings.showWeekday);
      if (dateText.textContent !== dStr) dateText.textContent = dStr;

      if (settings.showDual) {
        try {
          const dualFormatter = new Intl.DateTimeFormat('en-US', {
            timeZone: settings.dualTimezone || 'Europe/London',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: settings.dualHour12 ? 'h12' : 'h23'
          });
          const dTimeStr = dualFormatter.format(now);
          if (dualTime.textContent !== dTimeStr) dualTime.textContent = dTimeStr;
        } catch (e) {
          dualTime.textContent = '--:--';
        }
      }

      if (settings.alarmEnabled && settings.alarmTime) {
        const [aH, aM] = settings.alarmTime.split(':').map(Number);
        const minuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${aH}:${aM}`;
        if (now.getHours() === aH && curMin === aM && lastAlarmFiredKey !== minuteKey) {
          lastAlarmFiredKey = minuteKey;
          triggerAlarm(settings.alarmLabel || 'Alarm ringing!');
        }
      }

      if (settings.hourlyChime && curMin === 0) {
        const hKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
        if (lastHourlyKey !== hKey) {
          lastHourlyKey = hKey;
          playSfx(settings.sfxProfiles && settings.sfxProfiles.hourly, settings.sfxVolume);
        }
      }
    }
  }

  // ==================== STOPWATCH ====================
  let swRunning = false, swStartTime = 0, swElapsed = 0, swRafId = null, swTimeoutId = null, swLaps = [];

  function clearSwTimers() {
    if (swRafId !== null) { cancelAnimationFrame(swRafId); swRafId = null; }
    if (swTimeoutId !== null) { clearTimeout(swTimeoutId); swTimeoutId = null; }
  }

  function formatSw(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    const dec = Math.floor((ms % 1000) / 100);
    return `${m}:${s}.${dec}`;
  }

  function swTick() {
    swRafId = null; swTimeoutId = null;
    if (!swRunning) return;
    swTime.textContent = formatSw(Date.now() - swStartTime + swElapsed);
    if (!isFullscreenAppActive) swRafId = requestAnimationFrame(swTick);
    else swTimeoutId = setTimeout(swTick, 1000);
  }

  function swStart() {
    if (swRunning) return;
    swRunning = true; swStartTime = Date.now();
    swBtnStart.textContent = 'Pause'; swBtnLap.disabled = false;
    clearSwTimers();
    swRafId = requestAnimationFrame(swTick);
  }

  function swPause() {
    if (!swRunning) return;
    swRunning = false; clearSwTimers();
    swElapsed += Date.now() - swStartTime;
    swBtnStart.textContent = 'Start'; swBtnLap.disabled = true;
  }

  function swReset() {
    swRunning = false; clearSwTimers();
    swElapsed = 0; swStartTime = 0; swLaps = [];
    swTime.textContent = '00:00.0';
    swBtnStart.textContent = 'Start'; swBtnLap.disabled = true;
    swLapList.innerHTML = ''; swLapList.classList.add('hidden');
  }

  function swLap() {
    if (!swRunning) return;
    swLaps.unshift({ lap: swLaps.length + 1, time: formatSw(Date.now() - swStartTime + swElapsed) });
    if (swLaps.length === 0) { swLapList.classList.add('hidden'); return; }
    swLapList.classList.remove('hidden');
    swLapList.innerHTML = swLaps.slice(0, 5).map(l =>
      `<div class="sw-lap-item"><span>Lap ${escapeHtml(l.lap)}</span><span>${escapeHtml(l.time)}</span></div>`
    ).join('');
  }

  swBtnStart.addEventListener('click', () => { if (swRunning) swPause(); else swStart(); });
  swBtnLap.addEventListener('click', swLap);
  swBtnReset.addEventListener('click', swReset);

  // ==================== POMODORO ====================
  const POM_FOCUS = 'FOCUS', POM_SHORT_BREAK = 'SHORT BREAK', POM_LONG_BREAK = 'LONG BREAK';
  let pomState = POM_FOCUS, pomRunning = false, pomHasStarted = false;
  let pomRemaining = 25 * 60, pomTotal = 25 * 60, pomEndAt = 0, pomCycleCount = 1, pomTimerId = null;

  function pomDurationFor(state) {
    if (state === POM_SHORT_BREAK) return (settings.pomShortBreak || 5) * 60;
    if (state === POM_LONG_BREAK) return (settings.pomLongBreak || 15) * 60;
    return (settings.pomFocusDuration || 25) * 60;
  }

  function updatePomDisplay() {
    const remSec = pomRunning ? Math.max(0, Math.ceil((pomEndAt - Date.now()) / 1000)) : pomRemaining;
    const m = String(Math.floor(remSec / 60)).padStart(2, '0');
    const s = String(remSec % 60).padStart(2, '0');
    pomTime.textContent = `${m}:${s}`;
    pomModeTag.textContent = pomState;
    pomSessionCount.textContent = `Session #${pomCycleCount}`;
    const pct = pomTotal > 0 ? Math.max(0, Math.min(100, (remSec / pomTotal) * 100)) : 0;
    pomProgressBar.style.width = `${pct}%`;
  }

  function pomStart() {
    if (pomRunning) return;
    pomRunning = true; pomHasStarted = true;
    pomEndAt = Date.now() + pomRemaining * 1000;
    pomBtnStart.textContent = 'Pause';
    clearInterval(pomTimerId);
    pomTimerId = setInterval(pomTick, 250);
  }

  function pomPause() {
    if (!pomRunning) return;
    pomRemaining = Math.max(0, Math.ceil((pomEndAt - Date.now()) / 1000));
    pomRunning = false; pomBtnStart.textContent = 'Start';
    clearInterval(pomTimerId); pomTimerId = null;
  }

  function pomReset() { pomPause(); pomHasStarted = false; setPomState(POM_FOCUS); }

  function setPomState(newState) {
    pomState = newState;
    pomTotal = Math.max(1, pomDurationFor(newState));
    pomModeTag.className = newState === POM_FOCUS ? 'card-badge' : 'card-badge badge-dim';
    pomRemaining = pomTotal; pomHasStarted = false;
    updatePomDisplay();
  }

  function pomSyncConfigIfIdle() {
    if (!pomRunning && !pomHasStarted) {
      const nextTotal = Math.max(1, pomDurationFor(pomState));
      if (nextTotal !== pomTotal) { pomTotal = nextTotal; pomRemaining = nextTotal; }
    }
    updatePomDisplay();
  }

  function pomTick() {
    if (!pomRunning) return;
    const remSec = Math.max(0, Math.ceil((pomEndAt - Date.now()) / 1000));
    pomRemaining = remSec;
    if (remSec > 0) updatePomDisplay();
    else pomCompleted();
  }

  function pomCompleted() {
    pomPause();
    if (settings.pomSound) {
      playSfx(settings.sfxProfiles && settings.sfxProfiles.pomodoro, settings.sfxVolume);
    }
    if (pomState === POM_FOCUS) {
      if (settings.pomNotification) showNotification('Pomodoro Completed!', 'Great work! Time for a break.');
      const interval = Math.max(1, settings.pomLongBreakInterval || 4);
      setPomState(pomCycleCount % interval === 0 ? POM_LONG_BREAK : POM_SHORT_BREAK);
    } else {
      if (settings.pomNotification) showNotification('Break Ended!', 'Ready to focus again?');
      pomCycleCount++;
      setPomState(POM_FOCUS);
    }
    if (settings.pomAutoCycle) pomStart();
  }

  pomBtnStart.addEventListener('click', () => { if (pomRunning) pomPause(); else pomStart(); });
  pomBtnSkip.addEventListener('click', pomCompleted);
  pomBtnReset.addEventListener('click', pomReset);

  // ==================== COUNTDOWN ====================
  const CD_IDLE = 'idle', CD_RUN = 'running', CD_PAUSED = 'paused', CD_DONE = 'done';
  let cdState = CD_IDLE, cdEndAt = 0, cdLeftMs = 0, cdTotalMs = 1, cdTimerId = null, cdSig = '', cdSawPositive = false, cdFiredKey = '', cdReady = false;
  const pad2 = n => String(n).padStart(2, '0');

  function cdIsTarget() { return settings.cdMode === 'target'; }
  function cdTargetMs() { const t = settings.cdTarget ? new Date(settings.cdTarget).getTime() : NaN; return isNaN(t) ? 0 : t; }
  function cdConfigMs() { return ((settings.cdHours || 0) * 3600 + (settings.cdMinutes || 0) * 60 + (settings.cdSeconds || 0)) * 1000; }
  function cdRemaining() {
    if (cdIsTarget()) { const t = cdTargetMs(); return t ? Math.max(0, t - Date.now()) : 0; }
    if (cdState === CD_RUN) return Math.max(0, cdEndAt - Date.now());
    return cdLeftMs;
  }
  function cdFormat(totalSec) {
    const d = Math.floor(totalSec / 86400), h = Math.floor((totalSec % 86400) / 3600), m = Math.floor((totalSec % 3600) / 60), s = totalSec % 60;
    if (d > 0) return `${d}d ${pad2(h)}:${pad2(m)}:${pad2(s)}`;
    if (h > 0) return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
    return `${pad2(m)}:${pad2(s)}`;
  }

  function cdRender() {
    const target = cdIsTarget(), hasTarget = target && cdTargetMs() > 0, rem = cdRemaining();
    const finished = target ? (hasTarget && rem <= 0) : cdState === CD_DONE;
    const running = target ? rem > 0 : cdState === CD_RUN;
    cdTime.textContent = (target && !hasTarget) ? '--:--' : cdFormat(Math.ceil(rem / 1000));
    const p = cdTotalMs > 0 ? Math.max(0, Math.min(1, rem / cdTotalMs)) : 0;
    cdHourglass.style.setProperty('--p', finished ? 0 : (target && !hasTarget ? 1 : p));
    cdProgressBar.style.width = `${p * 100}%`;
    cdHourglass.classList.toggle('running', running && rem > 0);
    widgetCountdown.classList.toggle('done', finished);
    cdLabelEl.textContent = (settings.cdLabel || 'Countdown').toUpperCase();
    let sub = 'Ready';
    if (finished) sub = "Time's up!";
    else if (target) sub = hasTarget ? 'Until ' + new Date(cdTargetMs()).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Pick a date & time in Settings';
    else if (cdState === CD_RUN) sub = 'Counting down…';
    else if (cdState === CD_PAUSED) sub = 'Paused';
    if (cdSub.textContent !== sub) cdSub.textContent = sub;
  }

  function cdPersist() {
    if (!cdReady || cdIsTarget()) return;
    let rec;
    if (cdState === CD_RUN) rec = { sig: cdSig, state: 'running', endAt: cdEndAt, totalMs: cdTotalMs };
    else if (cdState === CD_PAUSED) rec = { sig: cdSig, state: 'paused', leftMs: cdLeftMs, totalMs: cdTotalMs };
    else if (cdState === CD_DONE) rec = { sig: cdSig, state: 'done', totalMs: cdTotalMs };
    else rec = { sig: cdSig, state: 'idle' };
    tauriInvoke('save_cd_state', { stateJson: JSON.stringify(rec) }).catch(() => {});
  }

  function cdRestore(saved) {
    if (!saved || cdIsTarget() || saved.sig !== cdSig) return;
    if (saved.totalMs > 0) cdTotalMs = saved.totalMs;
    if (saved.state === 'running' && saved.endAt > 0) {
      if (saved.endAt <= Date.now()) { cdState = CD_DONE; cdLeftMs = 0; }
      else { cdState = CD_RUN; cdEndAt = saved.endAt; }
    } else if (saved.state === 'paused' && saved.leftMs > 0) { cdState = CD_PAUSED; cdLeftMs = saved.leftMs; }
    else if (saved.state === 'done') { cdState = CD_DONE; cdLeftMs = 0; }
    else return;
    cdRender(); cdSyncTimer();
  }

  function cdLoadSaved() {
    tauriInvoke('load_cd_state')
      .then(str => { try { cdRestore(JSON.parse(str || '{}')); } catch (e) {} })
      .catch(() => {}).then(() => { cdReady = true; });
  }

  function cdFinished() {
    if (settings.cdSound !== false) {
      playSfx(settings.sfxProfiles && settings.sfxProfiles.countdown, settings.sfxVolume);
    }
    if (settings.cdNotify !== false) showNotification(`${settings.cdLabel || 'Countdown'} finished!`, "Time's up!");
  }

  function cdTick() {
    const rem = cdRemaining();
    if (cdIsTarget()) {
      if (rem > 0) cdSawPositive = true;
      else if (cdSawPositive && cdFiredKey !== settings.cdTarget) { cdFiredKey = settings.cdTarget; cdFinished(); }
    } else if (cdState === CD_RUN && rem <= 0) {
      cdState = CD_DONE; cdLeftMs = 0; cdPersist(); cdFinished();
    }
    cdRender(); cdSyncTimer();
  }

  function cdSyncTimer() {
    const needTimer = settings.showCountdown && ((cdIsTarget() && cdTargetMs() > Date.now()) || (!cdIsTarget() && cdState === CD_RUN));
    if (needTimer && !cdTimerId) cdTimerId = setInterval(cdTick, 250);
    else if (!needTimer && cdTimerId) { clearInterval(cdTimerId); cdTimerId = null; }
  }

  function cdResetState(flip) {
    cdState = CD_IDLE;
    if (cdIsTarget()) {
      const t = cdTargetMs(), base = settings.cdTargetSetAt || Date.now();
      cdTotalMs = Math.max(t - base, 1);
    } else { cdTotalMs = Math.max(cdConfigMs(), 1); cdLeftMs = cdConfigMs(); }
    cdRender(); cdSyncTimer(); cdPersist();
    if (flip) {
      cdHourglass.classList.remove('flipping'); void cdHourglass.getBoundingClientRect();
      cdHourglass.classList.add('flipping'); setTimeout(() => cdHourglass.classList.remove('flipping'), 850);
    }
  }

  function cdStart() {
    if (cdIsTarget() || cdState === CD_RUN) return;
    if (cdState === CD_DONE || cdLeftMs <= 0) cdResetState(false);
    if (cdLeftMs <= 0) return;
    cdState = CD_RUN; cdEndAt = Date.now() + cdLeftMs;
    cdRender(); cdSyncTimer(); cdPersist();
  }

  function cdPause() {
    if (cdState !== CD_RUN) return;
    cdLeftMs = Math.max(0, cdEndAt - Date.now()); cdState = CD_PAUSED;
    cdRender(); cdSyncTimer(); cdPersist();
  }

  function cdCommand(cmd) {
    if (cmd === 'start') cdStart(); else if (cmd === 'pause') cdPause(); else if (cmd === 'reset') cdResetState(true);
  }

  function cdApplyConfig() {
    const sig = [settings.cdMode, settings.cdHours, settings.cdMinutes, settings.cdSeconds, settings.cdTarget, settings.cdTargetSetAt].join('|');
    if (sig !== cdSig) { cdSig = sig; cdSawPositive = false; cdFiredKey = ''; cdResetState(false); }
    else { cdRender(); cdSyncTimer(); }
  }

  // ==================== PER-SECTION & CUSTOM TEXT STYLING ====================
  function applySectionOverrides(el, secKey, defaultGlassToggle) {
    if (!el) return;
    const sec = (settings.sections && settings.sections[secKey]) || {};
    const style = el.style;

    if (sec.fontFamily && sec.fontFamily !== 'inherit') {
      style.setProperty('--sec-font', `"${sec.fontFamily}", sans-serif`);
    } else {
      style.removeProperty('--sec-font');
    }
    if (sec.fontWeight && sec.fontWeight !== 'inherit') {
      style.setProperty('--sec-weight', sec.fontWeight);
    } else {
      style.removeProperty('--sec-weight');
    }
    const scale = sec.scale !== undefined ? Number(sec.scale) : 1;
    style.setProperty('--sec-scale', scale !== 1 ? String(scale) : '1');
    style.setProperty('--sec-opacity', String((sec.opacity !== undefined ? sec.opacity : 100) / 100));
    style.setProperty('--sec-pad', String(sec.paddingScale !== undefined ? sec.paddingScale : 1));

    if (sec.useCustomColor) {
      style.setProperty('--sec-color', sec.color || '#ffffff');
      style.setProperty('--sec-secondary', sec.secondaryColor || '#cbd5e1');
      style.setProperty('--sec-accent', sec.accentColor || '#3b82f6');
    } else {
      style.removeProperty('--sec-color');
      style.removeProperty('--sec-secondary');
      style.removeProperty('--sec-accent');
    }

    if (sec.shadow === 'on') {
      const b = settings.shadowBlur !== undefined ? settings.shadowBlur : 14;
      style.setProperty('--sec-shadow', `0 2px ${b}px rgba(0,0,0,0.7), 0 0 2px rgba(0,0,0,0.85)`);
    } else if (sec.shadow === 'off') {
      style.setProperty('--sec-shadow', 'none');
    } else {
      style.removeProperty('--sec-shadow');
    }

    const isCard = el.classList.contains('widget-card');
    let useGlass;
    if (sec.glass === 'on') useGlass = true;
    else if (sec.glass === 'off') useGlass = false;
    else useGlass = defaultGlassToggle;

    if (isCard) {
      el.classList.toggle('no-glass', !useGlass);
      el.classList.remove('has-glass');
    } else {
      el.classList.toggle('has-glass', !!useGlass);
    }

    if (sec.cardOpacity !== undefined && sec.cardOpacity >= 0) {
      const [r, g, b] = hexToRgb(sec.cardBg || settings.cardBgColor || '#ffffff');
      style.setProperty('--sec-card-bg', `rgba(${r}, ${g}, ${b}, ${sec.cardOpacity / 100})`);
    } else {
      style.removeProperty('--sec-card-bg');
    }

    if (sec.cardBlur !== undefined && sec.cardBlur >= 0) {
      style.setProperty('--sec-card-blur', `${sec.cardBlur}px`);
    } else {
      style.removeProperty('--sec-card-blur');
    }

    if (sec.cardRadius !== undefined && sec.cardRadius >= 0) {
      style.setProperty('--sec-card-radius', `${sec.cardRadius}px`);
    } else {
      style.removeProperty('--sec-card-radius');
    }

    if (sec.cardBorderOpacity !== undefined && sec.cardBorderOpacity >= 0) {
      const [r, g, b] = hexToRgb(sec.cardBg || settings.cardBgColor || '#ffffff');
      style.setProperty('--sec-card-border', `rgba(${r}, ${g}, ${b}, ${sec.cardBorderOpacity / 100})`);
    } else {
      style.removeProperty('--sec-card-border');
    }
  }

  function renderCustomTexts() {
    const list = Array.isArray(settings.customTexts) ? settings.customTexts : [];
    customTextsMount.innerHTML = '';

    list.forEach((item, idx) => {
      if (!item || item.enabled === false) return;
      const wid = document.createElement('div');
      const dataId = `custom-${item.id || idx}`;
      wid.className = 'widget widget-custom-text' + (item.glass ? ' has-glass' : '');
      wid.setAttribute('data-id', dataId);

      const ff = (item.fontFamily && item.fontFamily !== 'inherit') ? `"${item.fontFamily}", sans-serif` : 'var(--font-family)';
      wid.style.setProperty('--sec-font', ff);
      wid.style.setProperty('--sec-weight', String(item.fontWeight || '500'));
      wid.style.setProperty('--sec-opacity', String((item.opacity !== undefined ? item.opacity : 100) / 100));
      wid.style.textAlign = item.align || 'center';
      wid.style.alignItems = item.align === 'left' ? 'flex-start' : (item.align === 'right' ? 'flex-end' : 'center');

      if (item.shadow === false) {
        wid.style.setProperty('--sec-shadow', 'none');
      }
      if (item.glass) {
        const [r, g, b] = hexToRgb(item.glassBg || '#0f172a');
        wid.style.setProperty('--sec-card-bg', `rgba(${r}, ${g}, ${b}, ${(item.glassOpacity !== undefined ? item.glassOpacity : 28) / 100})`);
        wid.style.setProperty('--sec-card-blur', `${item.glassBlur !== undefined ? item.glassBlur : 16}px`);
        wid.style.setProperty('--sec-card-radius', `${item.glassRadius !== undefined ? item.glassRadius : 16}px`);
        wid.style.setProperty('--sec-card-border', `rgba(255, 255, 255, 0.2)`);
        wid.style.setProperty('--sec-pad', String((item.padding !== undefined ? item.padding : 16) / 16));
      }

      const handle = document.createElement('div');
      handle.className = 'drag-handle';
      handle.innerHTML = `<span class="drag-icon">⋮⋮</span> ${escapeHtml((item.eyebrow || item.text || 'Text').slice(0, 16))}`;
      wid.appendChild(handle);

      if (item.eyebrow) {
        const eye = document.createElement('div');
        eye.className = 'ct-eyebrow';
        eye.textContent = item.eyebrow;
        eye.style.color = item.color || '#ffffff';
        wid.appendChild(eye);
      }

      const body = document.createElement('div');
      body.className = 'ct-body' + (item.useGradient ? ' ct-gradient' : '');
      body.textContent = item.text || '';
      body.style.fontSize = `${Math.max(10, Number(item.fontSize || 22)) * (settings.globalScale || 1)}px`;
      body.style.letterSpacing = `${item.letterSpacing !== undefined ? item.letterSpacing : 0}px`;
      if (item.useGradient) {
        body.style.backgroundImage = `linear-gradient(135deg, ${item.color || '#ffffff'}, ${item.gradientTo || '#38bdf8'})`;
      } else {
        body.style.color = item.color || '#ffffff';
      }
      wid.appendChild(body);

      customTextsMount.appendChild(wid);
    });
  }

  // ==================== APPLY SETTINGS ====================
  function applySettings(isStartup) {
    widgetClock.classList.toggle('hidden', !settings.showClock);
    widgetDate.classList.toggle('hidden', !settings.showDate);
    widgetDual.classList.toggle('hidden', !settings.showDual);
    widgetStopwatch.classList.toggle('hidden', !settings.showStopwatch);
    widgetPomodoro.classList.toggle('hidden', !settings.showPomodoro);
    widgetCountdown.classList.toggle('hidden', !settings.showCountdown);
    widgetAlarm.classList.toggle('hidden', !settings.showAlarm);
    widgetBgm.classList.toggle('hidden', !settings.showBgmCard);

    if (settings.clockStyle === 'analog') {
      digitalClock.classList.add('hidden');
      analogClock.classList.remove('hidden');
    } else {
      digitalClock.classList.remove('hidden');
      analogClock.classList.add('hidden');
    }

    clockSecondsWrapper.classList.toggle('hidden', !settings.showSeconds);
    clockAmPm.classList.toggle('hidden', !settings.showAmPm || !settings.hour12);
    dualLabel.textContent = (settings.dualLabel || 'LONDON').toUpperCase();

    if (settings.alarmEnabled) {
      alarmStatusBadge.textContent = 'ON';
      alarmStatusBadge.className = 'card-badge';
    } else {
      alarmStatusBadge.textContent = 'OFF';
      alarmStatusBadge.className = 'card-badge badge-dim';
    }
    alarmTimeDisplay.textContent = formatAlarmTime(settings.alarmTime || '07:30', settings.hour12);
    alarmLabelDisplay.textContent = settings.alarmLabel || 'Alarm';

    // Body theme classes
    document.body.className = `${settings.theme || 'theme-minimal'} ${isEditMode ? 'edit-mode' : ''} ${settings.wpHtmlInteractive ? 'html-interactive' : ''}`.trim();

    const fontToUse = (settings.fontFamily === 'Custom' && settings.customFont)
      ? settings.customFont
      : (settings.fontFamily || 'Inter');

    document.documentElement.style.setProperty('--font-family', `"${fontToUse}", sans-serif`);
    document.documentElement.style.setProperty('--font-weight', settings.fontWeight || '400');
    document.documentElement.style.setProperty('--letter-spacing', `${settings.letterSpacing || 0}px`);
    document.documentElement.style.setProperty('--clock-scale', settings.clockScale || 1.0);
    document.documentElement.style.setProperty('--global-scale', settings.globalScale || 1.0);

    if (settings.textColor) document.documentElement.style.setProperty('--primary-color', settings.textColor);
    if (settings.accentColor) document.documentElement.style.setProperty('--accent-color', settings.accentColor);
    stage.style.opacity = (settings.textOpacity !== undefined ? settings.textOpacity : 100) / 100;

    if (settings.textShadow) {
      const b = settings.shadowBlur !== undefined ? settings.shadowBlur : 14;
      document.documentElement.style.setProperty('--text-shadow', `0 2px ${b}px rgba(0,0,0,0.7), 0 0 2px rgba(0,0,0,0.85)`);
    } else {
      document.documentElement.style.setProperty('--text-shadow', 'none');
    }

    const [cr, cg, cb] = hexToRgb(settings.cardBgColor || '#ffffff');
    const cardAlpha = (settings.cardOpacity !== undefined ? settings.cardOpacity : 8) / 100;
    const borderAlpha = (settings.cardBorderOpacity !== undefined ? settings.cardBorderOpacity : 18) / 100;
    document.documentElement.style.setProperty('--card-bg', `rgba(${cr}, ${cg}, ${cb}, ${cardAlpha})`);
    document.documentElement.style.setProperty('--card-border', `rgba(${cr}, ${cg}, ${cb}, ${borderAlpha})`);
    document.documentElement.style.setProperty('--card-blur', `${settings.cardBlur !== undefined ? settings.cardBlur : 16}px`);
    document.documentElement.style.setProperty('--card-radius', `${settings.cardRadius !== undefined ? settings.cardRadius : 16}px`);

    // Per-section styling
    applySectionOverrides(widgetClock, 'clock', false);
    applySectionOverrides(widgetDate, 'date', false);
    applySectionOverrides(widgetDual, 'dual', false);
    applySectionOverrides(widgetStopwatch, 'stopwatch', settings.stopwatchGlass !== false);
    applySectionOverrides(widgetPomodoro, 'pomodoro', settings.pomodoroGlass !== false);
    applySectionOverrides(widgetCountdown, 'countdown', true);
    applySectionOverrides(widgetAlarm, 'alarm', true);
    applySectionOverrides(widgetBgm, 'bgm', settings.bgmGlass !== false);

    // Render Custom Texts
    renderCustomTexts();

    // Wallpaper & BGM
    applyWallpaper();
    syncBgmSettings(!!isStartup);

    // Layout Presets & Custom Positions
    stage.className = `stage layout-${settings.layoutPreset || 'center'}`;
    document.querySelectorAll('.widget').forEach(w => {
      const id = w.getAttribute('data-id');
      const pos = settings.positions && settings.positions[id];
      if (pos && pos.left && pos.top) {
        w.style.position = 'absolute';
        w.style.left = pos.left;
        w.style.top = pos.top;
        w.style.setProperty('--w-tx', '-50%');
        w.style.setProperty('--w-ty', '-50%');
      } else {
        w.style.position = '';
        w.style.left = '';
        w.style.top = '';
        w.style.removeProperty('--w-tx');
        w.style.removeProperty('--w-ty');
      }
    });

    lastMinute = -1;
    updateClock();
    pomSyncConfigIfIdle();
    cdApplyConfig();
  }

  // ==================== DRAG & DROP (Event Delegation for dynamic custom texts too) ====================
  function initDragAndDrop() {
    let activeDrag = null, startX = 0, startY = 0, origLeft = 0, origTop = 0, halfW = 30, halfH = 30;

    stage.addEventListener('mousedown', e => {
      if (!isEditMode) return;
      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
      const w = e.target.closest('.widget');
      if (!w) return;

      activeDrag = w;
      w.classList.add('is-dragging');
      const rect = w.getBoundingClientRect();
      startX = e.clientX; startY = e.clientY;
      halfW = Math.min(rect.width / 2, window.innerWidth * 0.4);
      halfH = Math.min(rect.height / 2, window.innerHeight * 0.4);
      origLeft = rect.left + rect.width / 2;
      origTop = rect.top + rect.height / 2;
      e.preventDefault();
    });

    window.addEventListener('mousemove', e => {
      if (!activeDrag || !isEditMode) return;
      let newX = origLeft + (e.clientX - startX);
      let newY = origTop + (e.clientY - startY);
      const padX = Math.max(24, halfW), padY = Math.max(24, halfH);
      newX = Math.max(padX, Math.min(window.innerWidth - padX, newX));
      newY = Math.max(padY, Math.min(window.innerHeight - padY, newY));

      const leftPct = ((newX / window.innerWidth) * 100).toFixed(2) + '%';
      const topPct = ((newY / window.innerHeight) * 100).toFixed(2) + '%';

      activeDrag.style.position = 'absolute';
      activeDrag.style.left = leftPct;
      activeDrag.style.top = topPct;
      activeDrag.style.setProperty('--w-tx', '-50%');
      activeDrag.style.setProperty('--w-ty', '-50%');

      const id = activeDrag.getAttribute('data-id');
      if (!settings.positions) settings.positions = {};
      settings.positions[id] = { left: leftPct, top: topPct };
      settings.layoutPreset = 'custom';
    });

    window.addEventListener('mouseup', () => {
      if (activeDrag) {
        activeDrag.classList.remove('is-dragging');
        activeDrag = null;
        saveSettingsToBackend();
        const posPayload = { positions: settings.positions, layoutPreset: settings.layoutPreset };
        tauriEmit('positions-updated', posPayload);
        if (bus) bus.postMessage({ type: 'positions-updated', payload: posPayload });
      }
    });
  }
  initDragAndDrop();

  function setEditMode(active) {
    isEditMode = active;
    document.body.classList.toggle('edit-mode', active);
    document.body.classList.toggle('html-interactive', active && !!settings.wpHtmlInteractive);
    editModeBanner.classList.toggle('hidden', !active);
    tauriInvoke('set_interactive', { interactive: active }).catch(() => {});
  }

  btnExitEdit.addEventListener('click', () => setEditMode(false));
  btnOpenSettingsFromBanner.addEventListener('click', () => tauriInvoke('open_settings_window').catch(() => {}));

  function saveSettingsToBackend() {
    tauriInvoke('save_settings', { settingsJson: JSON.stringify(settings) }).catch(() => {});
  }

  function loadSettingsFromBackend() {
    if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
      tauriInvoke('load_settings')
        .then(jsonStr => {
          if (jsonStr && jsonStr !== '{}') {
            try {
              settings = mergeSettings(JSON.parse(jsonStr));
              applySettings(true);
            } catch (e) { console.error(e); }
          }
        })
        .catch(() => {})
        .then(cdLoadSaved);
    } else {
      cdReady = true;
    }
  }

  // Main Loop
  let mainLoopTimer = null, mainLoopRaf = null;
  function scheduleNextTick() {
    if (mainLoopTimer !== null) { clearTimeout(mainLoopTimer); mainLoopTimer = null; }
    if (mainLoopRaf !== null) { cancelAnimationFrame(mainLoopRaf); mainLoopRaf = null; }
    if (isFullscreenAppActive) {
      mainLoopTimer = setTimeout(tickLoop, 2000);
    } else if (settings.clockStyle === 'analog') {
      mainLoopRaf = requestAnimationFrame(tickLoop);
    } else {
      const delay = 1000 - new Date().getMilliseconds();
      mainLoopTimer = setTimeout(tickLoop, delay);
    }
  }

  function tickLoop() {
    mainLoopTimer = null; mainLoopRaf = null;
    updateClock();
    scheduleNextTick();
  }

  applySettings(false);
  loadSettingsFromBackend();
  tickLoop();

  if (window.__TAURI__ && window.__TAURI__.event && window.__TAURI__.event.listen) {
    window.__TAURI__.event.listen('settings-updated', event => {
      if (event.payload) {
        settings = mergeSettings(event.payload);
        applySettings(false);
        scheduleNextTick();
      }
    });
    window.__TAURI__.event.listen('cd-command', event => cdCommand(event.payload));
    window.__TAURI__.event.listen('bgm-command', event => handleBgmCommand(event.payload));
    window.__TAURI__.event.listen('test-alarm', () => triggerAlarm(`${settings.alarmLabel || 'Alarm'} (Test)`));
    window.__TAURI__.event.listen('test-sfx', event => {
      const p = event.payload || {};
      playSfx(p.profile, p.volume !== undefined ? p.volume : settings.sfxVolume);
    });
    window.__TAURI__.event.listen('set-edit-mode', event => setEditMode(!!event.payload));
    window.__TAURI__.event.listen('tray-sw-toggle', () => { if (swRunning) swPause(); else swStart(); });
    window.__TAURI__.event.listen('tray-pom-toggle', () => { if (pomRunning) pomPause(); else pomStart(); });
    window.__TAURI__.event.listen('tray-bgm-toggle', () => {
      if (bgmIsPlaying) bgmPause();
      else { settings.bgmEnabled = true; bgmPlay(); }
    });
    window.__TAURI__.event.listen('fullscreen-state-changed', event => {
      isFullscreenAppActive = !!event.payload;
      scheduleNextTick();
      syncWallpaperPlaybackState();
      if (settings.bgmPauseFullscreen !== false) {
        if (isFullscreenAppActive && bgmIsPlaying) {
          bgmPausedForFullscreen = true;
          bgmPause();
        } else if (!isFullscreenAppActive && bgmPausedForFullscreen) {
          bgmPausedForFullscreen = false;
          bgmPlay();
        }
      }
    });
  }

  if (bus) {
    bus.onmessage = e => {
      const msg = e.data;
      if (!msg) return;
      if (msg.type === 'settings' && msg.payload) {
        settings = mergeSettings(msg.payload);
        applySettings(false);
        scheduleNextTick();
      } else if (msg.type === 'cd-command') cdCommand(msg.payload);
      else if (msg.type === 'bgm-command') handleBgmCommand(msg.payload);
      else if (msg.type === 'test-alarm') triggerAlarm(`${settings.alarmLabel || 'Alarm'} (Test)`);
      else if (msg.type === 'test-sfx' && msg.payload) playSfx(msg.payload.profile, msg.payload.volume);
    };
  }

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && isEditMode) setEditMode(false);
  });
})();
