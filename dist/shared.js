// Clockly - Shared defaults & formatting helpers
(function (global) {
  'use strict';

  global.CLOCKLY_DEFAULTS = {
    // System / Display
    multiMonitor: false,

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
    dateFormat: 'DD MMMM YYYY', // 'DD MMMM YYYY', 'YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY'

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
    cdMode: 'duration', // 'duration' or 'target'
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

    // Styling & Appearance
    theme: 'theme-minimal',
    fontFamily: 'Inter',
    customFont: '',
    fontWeight: '400',
    letterSpacing: '0',
    textColor: '#ffffff',
    textOpacity: 100,
    textShadow: true,
    shadowBlur: 14,
    cardBlur: 16,
    cardOpacity: 8,
    cardRadius: 16,

    // Layout
    layoutPreset: 'center', // 'center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'custom'
    positions: {}
  };

  global.CLOCKLY_UTILS = {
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
