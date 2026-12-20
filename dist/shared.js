// Clockly - Shared defaults, formatting, audio & HTML live wallpaper helpers
(function (global) {
  'use strict';

  const DEFAULT_SECTION_STYLE = {
    fontFamily: 'inherit',
    fontWeight: 'inherit',
    scale: 1.0,
    useCustomColor: false,
    color: '#ffffff',
    secondaryColor: '#cbd5e1',
    accentColor: '#3b82f6',
    shadow: 'inherit', // 'inherit' | 'on' | 'off'
    glass: 'inherit',  // 'inherit' | 'on' | 'off'
    cardBg: '#ffffff',
    cardOpacity: -1,   // -1 = inherit global
    cardBlur: -1,
    cardRadius: -1,
    cardBorderOpacity: -1,
    paddingScale: 1.0,
    opacity: 100
  };

  function makeDefaultSections() {
    const keys = ['clock', 'date', 'dual', 'stopwatch', 'pomodoro', 'countdown', 'alarm', 'bgm'];
    const out = {};
    keys.forEach(k => {
      out[k] = Object.assign({}, DEFAULT_SECTION_STYLE);
    });
    return out;
  }

  global.CLOCKLY_SECTION_KEYS = [
    { key: 'clock', label: 'Main Clock' },
    { key: 'date', label: 'Date & Weekday' },
    { key: 'dual', label: 'Dual Clock' },
    { key: 'stopwatch', label: 'Stopwatch' },
    { key: 'pomodoro', label: 'Pomodoro' },
    { key: 'countdown', label: 'Countdown' },
    { key: 'alarm', label: 'Alarm' },
    { key: 'bgm', label: 'BGM Player' }
  ];

  global.CLOCKLY_DEFAULT_SECTION = DEFAULT_SECTION_STYLE;

  global.CLOCKLY_DEFAULTS = {
    // System & UI Theme
    multiMonitor: false,
    uiThemeMode: 'system', // 'system' | 'light' | 'dark'
    uiAccentColor: '#3b82f6',
    uiCardRadius: 14,
    uiGlassIntensity: 90,
    uiDensity: 'comfortable', // 'comfortable' | 'compact'

    // Clock
    showClock: true,
    clockStyle: 'digital', // 'digital' or 'analog'
    hour12: true,
    showAmPm: true,
    showSeconds: true,
    clockScale: 1.0,
    globalScale: 1.0,

    // Date
    showDate: true,
    showWeekday: true,
    dateFormat: 'DD MMMM YYYY',

    // Dual Clock
    showDual: true,
    dualLabel: 'LONDON',
    dualTimezone: 'Europe/London',
    dualHour12: true,

    // Stopwatch
    showStopwatch: true,
    stopwatchGlass: true,

    // Pomodoro
    showPomodoro: true,
    pomodoroGlass: true,
    pomFocusDuration: 25,
    pomShortBreak: 5,
    pomLongBreak: 15,
    pomLongBreakInterval: 4,
    pomAutoCycle: true,
    pomSound: true,
    pomNotification: true,

    // Countdown
    showCountdown: false,
    cdMode: 'duration',
    cdHours: 0,
    cdMinutes: 10,
    cdSeconds: 0,
    cdTarget: '',
    cdTargetSetAt: 0,
    cdLabel: 'Countdown',
    cdSound: true,
    cdNotify: true,

    // Alarm
    showAlarm: false,
    alarmTime: '07:30',
    alarmLabel: 'Wake Up',
    alarmEnabled: false,
    alarmSound: true,
    alarmNotify: true,

    // Wallpaper & Live Wallpaper
    wpMode: 'none', // 'none' | 'image' | 'video' | 'html'
    wpImagePath: '',
    wpVideoPath: '',
    wpVideoVolume: 0,
    wpVideoSpeed: 1.0,
    wpHtmlSource: 'preset', // 'preset' | 'file' | 'inline'
    wpHtmlPreset: 'aurora', // 'aurora' | 'starfield' | 'matrix' | 'waves'
    wpHtmlFilePath: '',
    wpHtmlInline: '',
    wpHtmlInteractive: false,
    wpFit: 'cover', // 'cover' | 'contain' | 'fill'
    wpOpacity: 100,
    wpBlur: 0,
    wpBrightness: 100,
    wpDim: 15,
    wpPauseFullscreen: true,

    // Custom Text Widgets
    customTexts: [],

    // Sound, SFX & BGM
    sfxVolume: 75,
    hourlyChime: false,
    sfxProfiles: {
      alarm: { mode: 'builtin', tone: 'bell', customFile: '' },
      pomodoro: { mode: 'builtin', tone: 'chime', customFile: '' },
      countdown: { mode: 'builtin', tone: 'marimba', customFile: '' },
      hourly: { mode: 'builtin', tone: 'zen', customFile: '' }
    },
    bgmEnabled: false,
    showBgmCard: false,
    bgmGlass: true,
    bgmTracks: [],
    bgmCurrentIndex: 0,
    bgmPlaying: false,
    bgmVolume: 45,
    bgmLoopMode: 'all', // 'all' | 'one' | 'none'
    bgmShuffle: false,
    bgmPauseFullscreen: true,

    // Global Styling & Appearance
    theme: 'theme-minimal',
    fontFamily: 'Inter',
    customFont: '',
    fontWeight: '400',
    letterSpacing: '0',
    textColor: '#ffffff',
    accentColor: '#3b82f6',
    textOpacity: 100,
    textShadow: true,
    shadowBlur: 14,
    cardBgColor: '#ffffff',
    cardBlur: 16,
    cardOpacity: 8,
    cardRadius: 16,
    cardBorderOpacity: 18,

    // Per-Section Overrides
    sections: makeDefaultSections(),

    // Layout
    layoutPreset: 'center',
    positions: {}
  };

  function mergeSettings(raw) {
    const base = JSON.parse(JSON.stringify(global.CLOCKLY_DEFAULTS));
    if (!raw || typeof raw !== 'object') return base;
    Object.keys(base).forEach(k => {
      if (k === 'sections' && raw.sections && typeof raw.sections === 'object') {
        Object.keys(base.sections).forEach(sk => {
          if (raw.sections[sk] && typeof raw.sections[sk] === 'object') {
            base.sections[sk] = Object.assign({}, DEFAULT_SECTION_STYLE, raw.sections[sk]);
          }
        });
      } else if (k === 'sfxProfiles' && raw.sfxProfiles && typeof raw.sfxProfiles === 'object') {
        Object.keys(base.sfxProfiles).forEach(pk => {
          if (raw.sfxProfiles[pk] && typeof raw.sfxProfiles[pk] === 'object') {
            base.sfxProfiles[pk] = Object.assign({}, base.sfxProfiles[pk], raw.sfxProfiles[pk]);
          }
        });
      } else if (k in raw && raw[k] !== undefined) {
        base[k] = raw[k];
      }
    });
    if (!Array.isArray(base.customTexts)) base.customTexts = [];
    if (!Array.isArray(base.bgmTracks)) base.bgmTracks = [];
    if (!base.positions || typeof base.positions !== 'object') base.positions = {};
    return base;
  }

  let sharedAudioCtx = null;
  function getAudioCtx() {
    if (!sharedAudioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  }

  function mediaSrc(filePath) {
    if (!filePath || typeof filePath !== 'string') return '';
    const trimmed = filePath.trim();
    if (!trimmed) return '';
    if (/^(https?:|data:|blob:|asset:)/i.test(trimmed)) return trimmed;
    if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.convertFileSrc) {
      return window.__TAURI__.core.convertFileSrc(trimmed);
    }
    return 'file:///' + trimmed.replace(/\\/g, '/');
  }

  let activeSfxAudio = null;
  function stopActiveSfx() {
    if (activeSfxAudio) {
      try {
        activeSfxAudio.pause();
        activeSfxAudio.src = '';
      } catch (e) { /* ignore */ }
      activeSfxAudio = null;
    }
  }

  function playBuiltinTone(tone, volPct) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const vol = Math.max(0.01, Math.min(1, (volPct !== undefined ? volPct : 75) / 100));
    const now = ctx.currentTime;

    const playNote = (freq, start, dur, type, amp) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.linearRampToValueAtTime(amp * vol, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    };

    switch (tone) {
      case 'bell':
        [880, 1108.73, 880, 1108.73].forEach((f, i) => playNote(f, i * 0.22, 0.35, 'triangle', 0.32));
        break;
      case 'digital':
        [1046.5, 1046.5, 1318.5].forEach((f, i) => playNote(f, i * 0.16, 0.13, 'square', 0.14));
        break;
      case 'zen':
        playNote(432, 0, 1.8, 'sine', 0.32);
        playNote(648, 0.08, 1.5, 'sine', 0.16);
        break;
      case 'marimba':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playNote(f, i * 0.1, 0.45, 'triangle', 0.28));
        break;
      case 'pulse':
        [660, 880, 660, 880].forEach((f, i) => playNote(f, i * 0.18, 0.18, 'sawtooth', 0.14));
        break;
      case 'chime':
      default:
        [523.25, 659.25, 783.99].forEach((f, i) => playNote(f, i * 0.12, 1.15, 'sine', 0.28));
        break;
    }
  }

  function playSfx(profile, volPct) {
    const prof = profile || { mode: 'builtin', tone: 'chime', customFile: '' };
    const vol = Math.max(0, Math.min(1, (volPct !== undefined ? volPct : 75) / 100));
    if (prof.mode === 'custom' && prof.customFile) {
      stopActiveSfx();
      try {
        const audio = new Audio(mediaSrc(prof.customFile));
        audio.volume = vol;
        activeSfxAudio = audio;
        audio.play().catch(() => playBuiltinTone(prof.tone || 'chime', volPct));
        return;
      } catch (e) { /* fallback */ }
    }
    playBuiltinTone(prof.tone || 'chime', volPct);
  }

  function resolveThemeMode(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#ffffff').replace('#', '');
    if (clean.length === 3) {
      return [
        parseInt(clean[0] + clean[0], 16) || 255,
        parseInt(clean[1] + clean[1], 16) || 255,
        parseInt(clean[2] + clean[2], 16) || 255
      ];
    }
    if (clean.length === 6) {
      return [
        parseInt(clean.slice(0, 2), 16) || 0,
        parseInt(clean.slice(2, 4), 16) || 0,
        parseInt(clean.slice(4, 6), 16) || 0
      ];
    }
    return [255, 255, 255];
  }

  function getHtmlPresetSrcdoc(presetName) {
    const p = presetName || 'aurora';
    if (p === 'matrix') {
      return `<!DOCTYPE html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#030b07}canvas{display:block;width:100%;height:100%}</style></head><body><canvas id="c"></canvas><script>
      const c=document.getElementById('c'),x=c.getContext('2d');let w,h,cols,drops=[],paused=false;
      function resize(){w=c.width=innerWidth;h=c.height=innerHeight;cols=Math.floor(w/18);drops=Array(cols).fill(1);}
      resize();addEventListener('resize',resize);
      addEventListener('message',e=>{if(e.data&&e.data.type==='clockly-pause')paused=!!e.data.paused;});
      const chars='01CLOCKLYアイウエオカキクケコ';
      function draw(){if(!paused){x.fillStyle='rgba(3,11,7,0.08)';x.fillRect(0,0,w,h);x.fillStyle='#10b981';x.font='15px monospace';for(let i=0;i<drops.length;i++){const t=chars[Math.floor(Math.random()*chars.length)];x.fillText(t,i*18,drops[i]*18);if(drops[i]*18>h&&Math.random()>0.975)drops[i]=0;drops[i]++;}}setTimeout(()=>requestAnimationFrame(draw),paused?500:45);}draw();
      <\/script></body></html>`;
    }
    if (p === 'starfield') {
      return `<!DOCTYPE html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#050814}canvas{display:block;width:100%;height:100%}</style></head><body><canvas id="c"></canvas><script>
      const c=document.getElementById('c'),x=c.getContext('2d');let w,h,stars=[],paused=false;
      function resize(){w=c.width=innerWidth;h=c.height=innerHeight;stars=Array.from({length:180},()=>({x:(Math.random()-0.5)*w,y:(Math.random()-0.5)*h,z:Math.random()*w}));}
      resize();addEventListener('resize',resize);
      addEventListener('message',e=>{if(e.data&&e.data.type==='clockly-pause')paused=!!e.data.paused;});
      function draw(){if(!paused){x.fillStyle='rgba(5,8,20,0.35)';x.fillRect(0,0,w,h);const cx=w/2,cy=h/2;for(const s of stars){s.z-=2.4;if(s.z<=1){s.x=(Math.random()-0.5)*w;s.y=(Math.random()-0.5)*h;s.z=w;}const px=cx+s.x*(w/s.z)*0.35,py=cy+s.y*(w/s.z)*0.35,r=Math.max(0.5,(1-s.z/w)*2.6);x.fillStyle='rgba(191,219,254,'+(1-s.z/w)+')';x.beginPath();x.arc(px,py,r,0,Math.PI*2);x.fill();}}if(!paused)requestAnimationFrame(draw);else setTimeout(()=>requestAnimationFrame(draw),500);}draw();
      <\/script></body></html>`;
    }
    if (p === 'waves') {
      return `<!DOCTYPE html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#070b18}canvas{display:block;width:100%;height:100%}</style></head><body><canvas id="c"></canvas><script>
      const c=document.getElementById('c'),x=c.getContext('2d');let w,h,t=0,paused=false;
      function resize(){w=c.width=innerWidth;h=c.height=innerHeight;}resize();addEventListener('resize',resize);
      addEventListener('message',e=>{if(e.data&&e.data.type==='clockly-pause')paused=!!e.data.paused;});
      function draw(){if(!paused){t+=0.015;x.fillStyle='#070b18';x.fillRect(0,0,w,h);const cols=['rgba(59,130,246,0.22)','rgba(139,92,246,0.18)','rgba(6,182,212,0.16)'];for(let l=0;l<3;l++){x.beginPath();x.moveTo(0,h);for(let px=0;px<=w;px+=24){const py=h*0.58+Math.sin(px*0.004+t+l*1.4)*55+Math.cos(px*0.002-t*0.7)*30;x.lineTo(px,py);}x.lineTo(w,h);x.closePath();x.fillStyle=cols[l];x.fill();}}if(!paused)requestAnimationFrame(draw);else setTimeout(()=>requestAnimationFrame(draw),500);}draw();
      <\/script></body></html>`;
    }
    // Default: Aurora Gradient Mesh
    return `<!DOCTYPE html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:radial-gradient(circle at 20% 20%,#0f172a,#050814)}
    .blob{position:absolute;border-radius:50%;filter:blur(90px);opacity:0.58;mix-blend-mode:screen;animation:drift 18s ease-in-out infinite alternate}
    .b1{width:55vw;height:55vw;background:#2563eb;left:-10%;top:-15%}
    .b2{width:50vw;height:50vw;background:#7c3aed;right:-8%;top:10%;animation-duration:23s;animation-delay:-6s}
    .b3{width:48vw;height:48vw;background:#06b6d4;left:22%;bottom:-20%;animation-duration:20s;animation-delay:-11s}
    body.paused .blob{animation-play-state:paused}
    @keyframes drift{0%{transform:translate(0,0) scale(1)}100%{transform:translate(8vw,6vh) scale(1.18)}}
    </style></head><body><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><script>
    addEventListener('message',e=>{if(e.data&&e.data.type==='clockly-pause')document.body.classList.toggle('paused',!!e.data.paused);});
    <\/script></body></html>`;
  }

  global.CLOCKLY_UTILS = {
    mergeSettings,
    mediaSrc,
    playSfx,
    stopActiveSfx,
    resolveThemeMode,
    hexToRgb,
    getHtmlPresetSrcdoc,
    escapeHtml: function (str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    formatAlarmTime: function (hhmm, use12) {
      if (!hhmm || typeof hhmm !== 'string' || !hhmm.includes(':')) return '07:30';
      const parts = hhmm.split(':');
      let h = parseInt(parts[0], 10);
      const m = String(parseInt(parts[1], 10) || 0).padStart(2, '0');
      if (isNaN(h)) return '07:30';
      if (!use12) {
        return `${String(h).padStart(2, '0')}:${m}`;
      }
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
    }
  };
})(window);
