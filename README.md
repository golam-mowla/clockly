# Clockly

> A fast, lightweight Windows desktop clock embedded seamlessly into your wallpaper. Built with **Tauri v2** + **Rust** backend and zero-framework HTML5 / CSS3 / JavaScript frontend.

<p align="center">
  <img src="assets/clockly-icon-preview.png" alt="Clockly App Icon Preview" width="760">
</p>

![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-blue?logo=windows)
![Backend](https://img.shields.io/badge/Backend-Rust%20%28Tauri%20v2%29-orange?logo=rust)
![Version](https://img.shields.io/badge/Version-1.2.1-indigo)
![Memory](https://img.shields.io/badge/Memory-%3C%2050%20MB%20idle-brightgreen)
![License](https://img.shields.io/badge/License-MIT-green)

---

## Overview

**Clockly** sits seamlessly behind your desktop icons and normal windows—embedded via Windows `WorkerW` desktop layering (with an automatic borderless `HWND_BOTTOM` fallback on Windows 11 24H2+ systems).

It is 100% click-through by default so desktop icons, selections, and right-click context menus work completely normally. Press <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>C</kbd> or open **Settings** from the system tray anytime to customize themes, alarms, or drag widgets anywhere on your monitor(s).

---

## Features

### Main Clock
- **Digital & Analog Styles**: Switch between crisp tabular digital digits and a smooth animated SVG analog dial.
- **12-Hour & 24-Hour Modes**: Toggle AM/PM tag, ticking seconds, calendar date, and weekday display.
- **Date Formats**: `DD MMMM YYYY`, `YYYY-MM-DD`, `MM/DD/YYYY`, and `DD/MM/YYYY`.

### Dual World Clock
- **Searchable Timezone Picker**: Live search across all world IANA timezones (`Intl.supportedValuesOf('timeZone')`) plus curated quick cities.
- **Custom Label & Format**: Custom city tag (`LONDON`, `DHAKA`, `TOKYO`, etc.) and independent 12h/24h toggle (`h23` midnight formatting).

### Stopwatch, Pomodoro, Countdown & Daily Alarm
- **Stopwatch**: Decisecond precision (`MM:SS.d`), Start/Pause/Reset, lap history, and optional frosted glass card.
- **Pomodoro Focus Timer**: Drift-free timestamp timer with Focus, Short Break, Long Break, configurable Long Break Interval, Auto-Cycle, Web Audio chimes, and native Windows Toast notifications.
- **Countdown Timer**: Duration or target Date & Time modes with atomic disk persistence (`countdown.json`) so long countdowns survive restarts and power cuts.
- **Daily Alarm**: Dedicated Settings tab with time picker, custom label, Windows Toast + sound alerts, 5-minute **Snooze**, **Dismiss**, and live test button.

### Appearance, Themes & Multi-Monitor
- **Bundled Offline Fonts**: `Inter`, `JetBrains Mono`, `Poppins`, `Orbitron`, `Playfair Display`, `Raleway`, plus any installed Windows system font.
- **Theme Presets**: Minimal White, Cyberpunk Neon, Warm Sunset, Dark Glass, Emerald Matrix, Nordic Ice, and Golden Luxury.
- **Fine-Grained Styling**: Text color, opacity (isolated from the Edit Mode banner), shadow blur, glass card blur, card opacity, corner radius, and independent clock/global scale sliders.
- **Multi-Monitor Span & Positioning**: Primary monitor or full virtual-desktop span across monitors, preset anchors, or free <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>C</kbd> drag-and-drop placement.

### System & Performance
- **Windows Startup Integration**: Automatic first-run HKCU Run registration with live tray & Settings sync.
- **Single Instance Enforcement**: Launching a second copy restores the Settings window instead of spawning duplicates.
- **Fullscreen Game/Video Throttling**: Automatically detects active fullscreen windows and throttles both digital and analog loops to save CPU & GPU.
- **Local AppData Storage**: Settings saved atomically to `%APPDATA%\Clockly\settings.json`, with one-click JSON export/import and zero network telemetry.

---

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Backend** | Rust + Tauri v2 | Small binary footprint, native performance, no Electron or Python runtime |
| **Desktop Layering** | Win32 API (`windows-sys`) & `dwmapi` | Progman `0x052C` WorkerW parenting, `HWND_BOTTOM` fallback, zero title bar/borders |
| **Notifications** | `tauri-plugin-notification` | Native Windows Action Center toast notifications |
| **Frontend** | Vanilla HTML5 / CSS3 / JS | Zero heavy frameworks, minimal DOM mutations, offline WOFF2 fonts |
| **Audio** | Web Audio API | Synthesized chimes and alerts without external audio assets |

---

## Build from Source

### Prerequisites (Windows 10 / 11)
1. **Rust** (1.90+): Install via [rustup.rs](https://rustup.rs/).
2. **Node.js & npm** (v18+): Required for Tauri CLI bundling (`msi` / `nsis`).
3. **WebView2 Runtime**: Pre-installed on Windows 10 (1809+) and Windows 11.
4. **C/C++ Toolchain**: Visual Studio Build Tools (MSVC x64) or MinGW-w64 / LLVM-MinGW.

### Commands

```bash
git clone https://github.com/golam-mowla/clockly.git
cd clockly
npm install
```

Build portable executable (`src-tauri/target/release/clockly.exe` + `WebView2Loader.dll`):
```bash
npm run build:portable
```
> **Note:** On MinGW/GNU builds, keep `WebView2Loader.dll` in the same folder as `clockly.exe` when distributing the portable build (the MSI and NSIS installers bundle it automatically).

Build full Windows installers (`.exe` NSIS setup + `.msi`):
```bash
npm run build
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>C</kbd> | Toggle Interactive / Edit Mode |
| <kbd>Esc</kbd> | Exit Edit Mode and return to click-through desktop |

---

## Documentation & License

- See [CHANGELOG.md](CHANGELOG.md) for full release history.
- Released under the [MIT License](LICENSE).
