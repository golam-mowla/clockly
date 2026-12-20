# Changelog

All notable changes to **Clockly** are documented in this file.

## [1.3.0] - 2026-12-20

### Added
- **Modern Fully Customizable Settings UI**: Redesigned sidebar + topbar interface with live **Light / Night / System** theme switching (syncs with Windows theme and titlebar), customizable UI accent color, corner radius, surface glass richness, and comfortable/compact density.
- **Wallpaper & Live Wallpaper Engine**: Render static images/GIFs, looping `.mp4`/`.webm` live videos, or interactive `.html` live wallpapers (local `.html` files, custom pasted HTML code, or built-in GPU-friendly canvas scenes: Aurora Mesh, Starfield, Waves, Matrix) with fit, blur, brightness, dim overlay, speed, and auto-pause in fullscreen games.
- **Custom Text Widgets**: Add unlimited draggable custom text blocks/quotes with eyebrow labels, font family, size, weight, alignment, gradient colors, shadows, and optional frosted glass cards.
- **Per-Section Customization**: Style every individual widget section (`Main Clock`, `Date`, `Dual Clock`, `Stopwatch`, `Pomodoro`, `Countdown`, `Alarm`, `BGM Player`) independently with its own font, weight, scale, colors, shadow, glass card toggle, tint, blur, radius, border, and padding.
- **Custom SFX & Ambient BGM Player**: Choose built-in tones or custom local `.mp3`/`.wav`/`.ogg` audio files for Alarm, Pomodoro, Countdown, and optional Hourly Chime; plus a full local BGM playlist engine with shuffle, loop modes, desktop mini-player card, tray Play/Pause shortcut, and fullscreen auto-pause.
- **New App Icon**: Updated to the new vibrant blue-gradient squircle with crisp white `C` clock glyph across `.ico`, bundle icons, tray, installer, and Settings UI.

## [1.2.1] - 2026-12-11

### Fixed
- **Permanent Top White/Blue Bar Fix**: Installed a `SetWindowSubclass` hook (`WM_NCCALCSIZE`, `WM_NCPAINT`, `WM_NCACTIVATE`, `WM_ERASEBKGND`, `WM_DWMCOMPOSITIONCHANGED`) before first window reveal so Windows / `DefWindowProcW` can never paint a 23px non-client caption bar during startup, Edit Mode toggle, focus changes, or `SWP_FRAMECHANGED`.
- **Window Creation & Style Hygiene**: Created the desktop overlay window hidden without `tao` fullscreen activation (`visible: false`, `fullscreen: false`), disabled DWM non-client rendering/transitions (`DWMWA_NCRENDERING_POLICY`, `DWMWA_TRANSITIONS_FORCEDISABLED`), and stripped `WS_EX_APPWINDOW` alongside caption/border style bits.

## [1.2.0] - 2026-12-09

### Added
- **New Brand Icon (Aurora Glass Ring)**: High-resolution transparent squircle icon across Windows `.ico` (`16x16`–`256x256`), system tray, installer, and Settings UI.
- **Native Windows Notifications (`show_notification`)**: Integrated `tauri-plugin-notification` for real Windows Action Center toast notifications on Pomodoro, Countdown, and Alarm completion.
- **Full Alarm Tab in Settings**: Configure daily alarm widget visibility, armed state, time (`HH:MM`), label, sound, notifications, and live test button, plus Snooze (5m) and Dismiss controls on the desktop card.
- **Searchable World Timezone Picker**: Live search box filtering all system-supported IANA world timezones (`Intl.supportedValuesOf('timeZone')`).
- **Multi-Monitor Span Mode**: Toggle between Primary Monitor and Virtual Desktop (all monitors) in Settings -> General, with automatic display/resolution change tracking.
- **Missing Appearance & Pomodoro Controls**: Added Text Shadow Blur, Glass Card Opacity, Glass Card Corner Radius, Pomodoro Frosted Glass toggle, and Long Break Interval controls.
- **Native Settings Export & Toast Feedback**: Reliable Downloads folder JSON export with in-app toast feedback and sanitized JSON import.
- **MIT `LICENSE` & `CHANGELOG.md`**: Standardized repository documentation and metadata aligned to `v1.2.0`.

### Fixed
- **Missed Alarm Bug**: Fixed alarm trigger condition (`curSec === 0`) so alarms reliably ring once per scheduled minute even under frame throttling or startup delays.
- **Dual Clock Midnight Formatting**: Forced `hourCycle: 'h23'` in 24-hour mode so midnight renders as `00:xx` instead of `24:xx`.
- **Analog Clock Fullscreen Throttling**: Paused `requestAnimationFrame` when a fullscreen game or video player is active.
- **Stopwatch Glass & Timer Cleanup**: Wired up `stopwatchGlass` / `pomodoroGlass` card transparency toggles and prevented overlapping RAF loops.
- **Pomodoro Accuracy & Live Config**: Switched Pomodoro countdown to timestamp-based timing (`pomEndAt`) and refreshed idle durations immediately on Settings change.
- **Edit Mode Banner Opacity**: Isolated `textOpacity` to `#stage` so the Edit Mode banner remains 100% legible at low clock opacity.
- **Tray & Settings Sync**: Converted tray dividers to native Windows separators, updated tray menu labels dynamically, synced autostart/interactive/drag-position changes across windows, and stopped `Ctrl+Alt+C` from opening Settings over the clock being dragged.
- **First-Run Autostart & Single Instance Restoration**: Enabled autostart once on first launch cleanly and ensured launching a second instance restores a hidden Settings window via `SW_SHOW`.
- **Desktop Watchdog Optimization**: Eliminated redundant 500ms DWM/Win32 redraw calls when window state has not drifted, while handling Explorer restarts and resolution changes.

## [1.1.3] - 2026-11-18
- Eliminated the Windows caption title bar / top white bar via empty window title, `WS_POPUP` enforcement, `resizable: false`, and DWM borderless attributes.

## [1.1.2] - 2026-11-18
- Applied `WEBVIEW2_DEFAULT_BACKGROUND_COLOR=0` and DWM corner/border suppression fixes.

## [1.1.1] - 2026-11-16
- Added atomic real-time Countdown state persistence across restarts/power cuts and embedded tray/About branding.

## [1.1.0] - 2026-11-15
- Rebranded to **Clockly** with custom visual identity and Explorer desktop persistence improvements.

## [1.0.0] - 2026-11-14
- Initial release of Wallpaper Clock (Tauri v2 + Rust).
