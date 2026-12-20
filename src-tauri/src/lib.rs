use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{
    menu::{MenuBuilder, MenuItem, MenuItemBuilder, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent, Wry,
};
use tauri_plugin_notification::NotificationExt;
use windows_sys::Win32::Foundation::{ERROR_ALREADY_EXISTS, GetLastError, HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows_sys::Win32::System::Registry::{
    RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegQueryValueExW, RegSetValueExW, HKEY,
    HKEY_CURRENT_USER, KEY_READ, KEY_WRITE, REG_SZ,
};
use windows_sys::Win32::System::Threading::CreateMutexW;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{RegisterHotKey, MOD_ALT, MOD_CONTROL};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    DispatchMessageW, EnumWindows, FindWindowExW, FindWindowW, GetClassNameW, GetForegroundWindow,
    GetMessageW, GetParent, GetSystemMetrics, GetWindowLongPtrW, GetWindowRect, IsIconic,
    IsWindow, IsWindowVisible, SendMessageTimeoutW, SetForegroundWindow, SetParent,
    SetWindowLongPtrW, SetWindowPos, SetWindowTextW, ShowWindow, TranslateMessage, GWL_EXSTYLE,
    GWL_STYLE, HWND_BOTTOM, MSG, SMTO_NORMAL, SM_CXSCREEN, SM_CXVIRTUALSCREEN, SM_CYSCREEN,
    SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SWP_FRAMECHANGED, SWP_NOACTIVATE,
    SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW, SW_RESTORE, SW_SHOW, WM_HOTKEY,
    WS_BORDER, WS_CAPTION, WS_CHILD, WS_DLGFRAME, WS_EX_CLIENTEDGE, WS_EX_DLGMODALFRAME,
    WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_STATICEDGE, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
    WS_EX_WINDOWEDGE, WS_MAXIMIZEBOX, WS_MINIMIZEBOX, WS_POPUP, WS_SYSMENU, WS_THICKFRAME,
};

static IS_INTERACTIVE: AtomicBool = AtomicBool::new(false);
static IS_CLOCK_VISIBLE: AtomicBool = AtomicBool::new(true);
static IS_WORKERW_EMBEDDED: AtomicBool = AtomicBool::new(false);
static MULTI_MONITOR: AtomicBool = AtomicBool::new(false);
static CLOCK_HWND: Mutex<Option<usize>> = Mutex::new(None);

struct TrayState {
    toggle_clock: MenuItem<Wry>,
    toggle_edit: MenuItem<Wry>,
    autostart: MenuItem<Wry>,
}

// Style bits that make Windows draw a title bar / border around the clock window
const DECORATION_BITS: isize = (WS_CAPTION
    | WS_THICKFRAME
    | WS_SYSMENU
    | WS_MINIMIZEBOX
    | WS_MAXIMIZEBOX
    | WS_BORDER
    | WS_DLGFRAME) as isize;

// Extended style bits that draw a frame / edge around the window
const DECORATION_EX_BITS: isize = (WS_EX_WINDOWEDGE
    | WS_EX_CLIENTEDGE
    | WS_EX_DLGMODALFRAME
    | WS_EX_STATICEDGE
    | WS_EX_APPWINDOW) as isize;

const WS_EX_APPWINDOW: u32 = 0x0004_0000;
const WM_ERASEBKGND: u32 = 0x0014;
const WM_NCDESTROY: u32 = 0x0082;
const WM_NCCALCSIZE: u32 = 0x0083;
const WM_NCPAINT: u32 = 0x0085;
const WM_NCACTIVATE: u32 = 0x0086;
const WM_DWMCOMPOSITIONCHANGED: u32 = 0x031E;
const CLOCK_SUBCLASS_ID: usize = 0x434C_4B31;

#[link(name = "comctl32")]
unsafe extern "system" {
    fn SetWindowSubclass(
        hwnd: HWND,
        pfn_subclass: Option<
            unsafe extern "system" fn(HWND, u32, WPARAM, LPARAM, usize, usize) -> LRESULT,
        >,
        u_id_subclass: usize,
        dw_ref_data: usize,
    ) -> i32;
    fn DefSubclassProc(hwnd: HWND, u_msg: u32, w_param: WPARAM, l_param: LPARAM) -> LRESULT;
    fn RemoveWindowSubclass(
        hwnd: HWND,
        pfn_subclass: Option<
            unsafe extern "system" fn(HWND, u32, WPARAM, LPARAM, usize, usize) -> LRESULT,
        >,
        u_id_subclass: usize,
    ) -> i32;
}

unsafe extern "system" fn clock_subclass_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    u_id_subclass: usize,
    _dw_ref_data: usize,
) -> LRESULT {
    match msg {
        // Claim zero non-client area and block DefWindowProcW from painting any caption or border
        WM_NCCALCSIZE | WM_NCPAINT => 0,
        WM_NCACTIVATE | WM_ERASEBKGND => 1,
        WM_DWMCOMPOSITIONCHANGED => {
            apply_dwm_borderless(hwnd);
            unsafe { DefSubclassProc(hwnd, msg, wparam, lparam) }
        }
        WM_NCDESTROY => unsafe {
            RemoveWindowSubclass(hwnd, Some(clock_subclass_proc), u_id_subclass);
            DefSubclassProc(hwnd, msg, wparam, lparam)
        },
        _ => unsafe { DefSubclassProc(hwnd, msg, wparam, lparam) },
    }
}

fn install_borderless_subclass(hwnd: HWND) {
    unsafe {
        SetWindowSubclass(hwnd, Some(clock_subclass_proc), CLOCK_SUBCLASS_ID, 0);
    }
}

#[repr(C)]
#[allow(non_snake_case)]
struct MARGINS {
    cxLeftWidth: i32,
    cxRightWidth: i32,
    cyTopHeight: i32,
    cyBottomHeight: i32,
}

#[link(name = "dwmapi")]
unsafe extern "system" {
    fn DwmExtendFrameIntoClientArea(hwnd: HWND, pMarInset: *const MARGINS) -> i32;
}

fn to_wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

/// Returns the target screen bounds `(x, y, width, height)` for primary or all monitors.
fn target_screen_rect() -> (i32, i32, i32, i32) {
    unsafe {
        if MULTI_MONITOR.load(Ordering::SeqCst) {
            let w = GetSystemMetrics(SM_CXVIRTUALSCREEN);
            let h = GetSystemMetrics(SM_CYVIRTUALSCREEN);
            if w > 0 && h > 0 {
                return (
                    GetSystemMetrics(SM_XVIRTUALSCREEN),
                    GetSystemMetrics(SM_YVIRTUALSCREEN),
                    w,
                    h,
                );
            }
        }
        (0, 0, GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN))
    }
}

/// Strips DWM borders, disables corner rounding/NC rendering, and extends the transparent glass frame.
fn apply_dwm_borderless(hwnd: HWND) {
    unsafe {
        // DWMWA_NCRENDERING_POLICY = 2, DWMNCRP_DISABLED = 1
        let ncrp_disabled: u32 = 1;
        windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute(
            hwnd,
            2,
            &ncrp_disabled as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );

        // DWMWA_TRANSITIONS_FORCEDISABLED = 3, TRUE = 1
        let disable_transitions: u32 = 1;
        windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute(
            hwnd,
            3,
            &disable_transitions as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );

        // DWMWA_WINDOW_CORNER_PREFERENCE = 33, DWMWCP_DONOTROUND = 1
        let do_not_round: u32 = 1;
        windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute(
            hwnd,
            33,
            &do_not_round as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );

        // DWMWA_BORDER_COLOR = 34, DWMWA_COLOR_NONE = 0xFFFFFFFE
        let color_none: u32 = 0xFFFFFFFE;
        windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute(
            hwnd,
            34,
            &color_none as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );

        // DWMWA_USE_IMMERSIVE_DARK_MODE = 20
        let dark_mode: u32 = 1;
        windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute(
            hwnd,
            20,
            &dark_mode as *const _ as *const std::ffi::c_void,
            std::mem::size_of::<u32>() as u32,
        );

        let margins = MARGINS {
            cxLeftWidth: -1,
            cxRightWidth: -1,
            cyTopHeight: -1,
            cyBottomHeight: -1,
        };
        DwmExtendFrameIntoClientArea(hwnd, &margins);
    }
}

/// Computes the desired window rect in parent/screen coordinates.
unsafe fn desired_window_rect(hwnd: HWND) -> (i32, i32, i32, i32) {
    let (sx, sy, sw, sh) = target_screen_rect();
    if IS_WORKERW_EMBEDDED.load(Ordering::SeqCst) {
        let parent = unsafe { GetParent(hwnd) };
        if !parent.is_null() {
            let mut pr: RECT = unsafe { std::mem::zeroed() };
            unsafe { GetWindowRect(parent, &mut pr) };
            return (sx - pr.left, sy - pr.top, sw, sh);
        }
    }
    (sx, sy, sw, sh)
}

/// Ensures the clock window remains borderless, properly sized, and layered on the desktop.
/// Only mutates Win32 state when drift, Explorer restart, or display changes are detected.
fn ensure_clock_window(hwnd: HWND) {
    if !IS_CLOCK_VISIBLE.load(Ordering::SeqCst) {
        return;
    }

    unsafe {
        // Re-embed if a previously embedded WorkerW parent died (e.g. Explorer restart)
        if IS_WORKERW_EMBEDDED.load(Ordering::SeqCst) {
            let parent = GetParent(hwnd);
            if parent.is_null() || IsWindow(parent) == 0 {
                embed_into_desktop(hwnd);
                let click_through = !IS_INTERACTIVE.load(Ordering::SeqCst);
                set_click_through(hwnd, click_through);
                return;
            }
        }

        // Restore if minimized (e.g., Win+D on HWND_BOTTOM fallback) without activating
        if IsIconic(hwnd) != 0 || IsWindowVisible(hwnd) == 0 {
            if !IS_WORKERW_EMBEDDED.load(Ordering::SeqCst) {
                set_bottom_most(hwnd);
            } else {
                ShowWindow(hwnd, SW_SHOW);
            }
        }

        let embedded = IS_WORKERW_EMBEDDED.load(Ordering::SeqCst);
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);

        let wrong_mode_bits = if embedded {
            (style & (WS_CHILD as isize) == 0) || (style & (WS_POPUP as isize) != 0)
        } else {
            (style & (WS_POPUP as isize) == 0) || (style & (WS_CHILD as isize) != 0)
        };

        let (dx, dy, dw, dh) = desired_window_rect(hwnd);
        let mut wr: RECT = std::mem::zeroed();
        GetWindowRect(hwnd, &mut wr);
        let (sx, sy, sw, sh) = target_screen_rect();
        let size_or_pos_changed =
            wr.left != sx || wr.top != sy || (wr.right - wr.left) != sw || (wr.bottom - wr.top) != sh;

        if style & DECORATION_BITS != 0
            || ex_style & DECORATION_EX_BITS != 0
            || wrong_mode_bits
            || size_or_pos_changed
        {
            SetWindowTextW(hwnd, to_wide("").as_ptr());
            let clean_style = if embedded {
                (style & !DECORATION_BITS & !(WS_POPUP as isize)) | (WS_CHILD as isize)
            } else {
                (style & !DECORATION_BITS & !(WS_CHILD as isize)) | (WS_POPUP as isize)
            };
            SetWindowLongPtrW(hwnd, GWL_STYLE, clean_style);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex_style & !DECORATION_EX_BITS);
            SetWindowPos(
                hwnd,
                if embedded { std::ptr::null_mut() } else { HWND_BOTTOM },
                dx,
                dy,
                dw,
                dh,
                if embedded {
                    SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
                } else {
                    SWP_NOACTIVATE | SWP_FRAMECHANGED
                },
            );
            apply_dwm_borderless(hwnd);
        }

        let resize_class = to_wide("TAURI_DRAG_RESIZE_BORDERS");
        let resize_border =
            FindWindowExW(hwnd, std::ptr::null_mut(), resize_class.as_ptr(), std::ptr::null());
        if !resize_border.is_null() && IsWindowVisible(resize_border) != 0 {
            ShowWindow(resize_border, 0);
        }
    }
}

/// Attempts to embed the clock window into the Windows WorkerW desktop layer;
/// falls back to top-level HWND_BOTTOM on Windows builds without a fullscreen WorkerW.
pub fn embed_into_desktop(hwnd: HWND) -> bool {
    unsafe {
        SetWindowTextW(hwnd, to_wide("").as_ptr());

        let progman = FindWindowW(to_wide("Progman").as_ptr(), std::ptr::null());
        if progman.is_null() {
            set_bottom_most(hwnd);
            return false;
        }

        let mut result: usize = 0;
        SendMessageTimeoutW(progman, 0x052C, 0, 0, SMTO_NORMAL, 1000, &mut result);

        struct SearchData {
            workerw: HWND,
            min_w: i32,
            min_h: i32,
        }
        let (_, _, sw, sh) = target_screen_rect();
        let mut data = SearchData {
            workerw: std::ptr::null_mut(),
            min_w: sw,
            min_h: sh,
        };

        unsafe extern "system" fn enum_windows_proc(top_hwnd: HWND, lparam: isize) -> i32 {
            unsafe {
                let data_ptr = &mut *(lparam as *mut SearchData);
                let def_view = FindWindowExW(
                    top_hwnd,
                    std::ptr::null_mut(),
                    to_wide("SHELLDLL_DefView").as_ptr(),
                    std::ptr::null(),
                );
                if !def_view.is_null() {
                    let workerw = FindWindowExW(
                        std::ptr::null_mut(),
                        top_hwnd,
                        to_wide("WorkerW").as_ptr(),
                        std::ptr::null(),
                    );
                    if !workerw.is_null() {
                        let mut rect: RECT = std::mem::zeroed();
                        GetWindowRect(workerw, &mut rect);
                        let w = rect.right - rect.left;
                        let h = rect.bottom - rect.top;
                        if w >= data_ptr.min_w && h >= data_ptr.min_h {
                            data_ptr.workerw = workerw;
                        }
                    }
                }
                1
            }
        }

        EnumWindows(Some(enum_windows_proc), &mut data as *mut SearchData as isize);

        if !data.workerw.is_null() {
            IS_WORKERW_EMBEDDED.store(true, Ordering::SeqCst);
            SetParent(hwnd, data.workerw);
            let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
            SetWindowLongPtrW(
                hwnd,
                GWL_STYLE,
                (style & !DECORATION_BITS & !(WS_POPUP as isize)) | (WS_CHILD as isize),
            );
            let (dx, dy, dw, dh) = desired_window_rect(hwnd);
            SetWindowPos(
                hwnd,
                std::ptr::null_mut(),
                dx,
                dy,
                dw,
                dh,
                SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            );
            apply_dwm_borderless(hwnd);
            true
        } else {
            set_bottom_most(hwnd);
            false
        }
    }
}

/// Fallback desktop placement: borderless popup pinned at HWND_BOTTOM.
pub fn set_bottom_most(hwnd: HWND) {
    unsafe {
        IS_WORKERW_EMBEDDED.store(false, Ordering::SeqCst);
        SetParent(hwnd, std::ptr::null_mut());
        SetWindowTextW(hwnd, to_wide("").as_ptr());
        let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        SetWindowLongPtrW(
            hwnd,
            GWL_STYLE,
            (style & !DECORATION_BITS & !(WS_CHILD as isize)) | (WS_POPUP as isize),
        );
        let (sx, sy, sw, sh) = target_screen_rect();
        SetWindowPos(
            hwnd,
            HWND_BOTTOM,
            sx,
            sy,
            sw,
            sh,
            SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW,
        );
        apply_dwm_borderless(hwnd);
    }
}

/// Switches the clock window between click-through and interactive edit mode.
pub fn set_click_through(hwnd: HWND, click_through: bool) {
    unsafe {
        let embedded = IS_WORKERW_EMBEDDED.load(Ordering::SeqCst);
        let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) & !DECORATION_EX_BITS;
        let base_ex = ex_style
            | (WS_EX_LAYERED as isize)
            | (WS_EX_TOOLWINDOW as isize)
            | (WS_EX_NOACTIVATE as isize);
        let new_style = if click_through {
            base_ex | (WS_EX_TRANSPARENT as isize)
        } else {
            base_ex & !(WS_EX_TRANSPARENT as isize)
        };
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style);

        let cur_style = GetWindowLongPtrW(hwnd, GWL_STYLE);
        let target_style = if embedded {
            (cur_style & !DECORATION_BITS & !(WS_POPUP as isize)) | (WS_CHILD as isize)
        } else {
            (cur_style & !DECORATION_BITS & !(WS_CHILD as isize)) | (WS_POPUP as isize)
        };
        SetWindowLongPtrW(hwnd, GWL_STYLE, target_style);
        apply_dwm_borderless(hwnd);
        SetWindowPos(
            hwnd,
            if embedded { std::ptr::null_mut() } else { HWND_BOTTOM },
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED,
        );
    }
}

fn check_fullscreen_active(clock_hwnd: usize) -> bool {
    unsafe {
        let fg = GetForegroundWindow();
        if fg.is_null() || fg as usize == clock_hwnd {
            return false;
        }

        let mut class_buf = [0u16; 128];
        let len = GetClassNameW(fg, class_buf.as_mut_ptr(), 128) as usize;
        let class_name = String::from_utf16_lossy(&class_buf[..len]);
        if class_name.starts_with("Progman")
            || class_name.starts_with("WorkerW")
            || class_name.starts_with("Shell_TrayWnd")
        {
            return false;
        }

        let mut rect: RECT = std::mem::zeroed();
        GetWindowRect(fg, &mut rect);
        let screen_w = GetSystemMetrics(SM_CXSCREEN);
        let screen_h = GetSystemMetrics(SM_CYSCREEN);

        rect.left <= 0 && rect.top <= 0 && rect.right >= screen_w && rect.bottom >= screen_h
    }
}

fn app_data_dir() -> Result<PathBuf, String> {
    let base = std::env::var("APPDATA")
        .map(PathBuf::from)
        .or_else(|_| {
            std::env::var("USERPROFILE").map(|u| PathBuf::from(u).join("AppData").join("Roaming"))
        })
        .map_err(|_| "Could not locate AppData directory".to_string())?;
    let dir = base.join("Clockly");
    if !dir.exists() {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }
    Ok(dir)
}

fn atomic_write_app_file(filename: &str, content: &str) -> Result<(), String> {
    let dir = app_data_dir()?;
    let tmp = dir.join(format!("{}.tmp", filename));
    std::fs::write(&tmp, content).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, dir.join(filename)).map_err(|e| e.to_string())
}

fn sync_tray_labels(app: &AppHandle) {
    if let Some(state) = app.try_state::<TrayState>() {
        let vis_label = if IS_CLOCK_VISIBLE.load(Ordering::SeqCst) {
            "Hide Clock"
        } else {
            "Show Clock"
        };
        let _ = state.toggle_clock.set_text(vis_label);

        let edit_label = if IS_INTERACTIVE.load(Ordering::SeqCst) {
            "Exit Edit Mode (Ctrl+Alt+C)"
        } else {
            "Edit Mode (Ctrl+Alt+C)"
        };
        let _ = state.toggle_edit.set_text(edit_label);

        let auto_label = if get_autostart() {
            "Run at Startup [Enabled]"
        } else {
            "Run at Startup [Disabled]"
        };
        let _ = state.autostart.set_text(auto_label);
    }
}

#[tauri::command]
fn get_autostart() -> bool {
    unsafe {
        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
        let val_name = to_wide("Clockly");
        let mut hkey: HKEY = std::ptr::null_mut();
        if RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_READ, &mut hkey) == 0 {
            let mut buf = [0u16; 512];
            let mut buf_size: u32 = (512 * std::mem::size_of::<u16>()) as u32;
            let status = RegQueryValueExW(
                hkey,
                val_name.as_ptr(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                buf.as_mut_ptr() as *mut u8,
                &mut buf_size,
            );
            RegCloseKey(hkey);
            status == 0
        } else {
            false
        }
    }
}

fn apply_autostart_registry(enable: bool) -> Result<(), String> {
    unsafe {
        let subkey = to_wide("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
        let val_name = to_wide("Clockly");
        let mut hkey: HKEY = std::ptr::null_mut();
        let res = RegOpenKeyExW(HKEY_CURRENT_USER, subkey.as_ptr(), 0, KEY_WRITE, &mut hkey);
        if res != 0 {
            return Err(format!("Failed to open registry key: {}", res));
        }

        let legacy_name = to_wide("WallpaperClock");
        let _ = RegDeleteValueW(hkey, legacy_name.as_ptr());

        if enable {
            let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
            let cmd = format!("\"{}\" --autostart", exe_path.to_string_lossy());
            let wide_cmd = to_wide(&cmd);
            let byte_len = (wide_cmd.len() * std::mem::size_of::<u16>()) as u32;
            let set_res = RegSetValueExW(
                hkey,
                val_name.as_ptr(),
                0,
                REG_SZ,
                wide_cmd.as_ptr() as *const u8,
                byte_len,
            );
            RegCloseKey(hkey);
            if set_res != 0 {
                return Err(format!("Failed to set registry value: {}", set_res));
            }
        } else {
            let _ = RegDeleteValueW(hkey, val_name.as_ptr());
            RegCloseKey(hkey);
        }
        Ok(())
    }
}

#[tauri::command]
fn set_autostart(app: AppHandle, enable: bool) -> Result<(), String> {
    apply_autostart_registry(enable)?;
    sync_tray_labels(&app);
    let _ = app.emit("autostart-changed", enable);
    Ok(())
}

#[tauri::command]
fn set_interactive(app: AppHandle, interactive: bool) -> Result<(), String> {
    IS_INTERACTIVE.store(interactive, Ordering::SeqCst);
    if let Ok(lock) = CLOCK_HWND.lock() {
        if let Some(h) = *lock {
            set_click_through(h as HWND, !interactive);
        }
    }
    sync_tray_labels(&app);
    let _ = app.emit("interactive-changed", interactive);
    Ok(())
}

#[tauri::command]
fn is_interactive() -> bool {
    IS_INTERACTIVE.load(Ordering::SeqCst)
}

#[tauri::command]
fn set_multi_monitor(multi: bool) -> Result<(), String> {
    let prev = MULTI_MONITOR.swap(multi, Ordering::SeqCst);
    if prev != multi {
        if let Ok(lock) = CLOCK_HWND.lock() {
            if let Some(h) = *lock {
                embed_into_desktop(h as HWND);
                let click_through = !IS_INTERACTIVE.load(Ordering::SeqCst);
                set_click_through(h as HWND, click_through);
            }
        }
    }
    Ok(())
}

#[tauri::command]
fn get_desktop_layer_status() -> String {
    if IS_WORKERW_EMBEDDED.load(Ordering::SeqCst) {
        "Active (WorkerW)".to_string()
    } else {
        "Active (Desktop Bottom)".to_string()
    }
}

#[tauri::command]
fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
fn show_notification(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_appdata_path() -> Result<String, String> {
    Ok(app_data_dir()?.to_string_lossy().to_string())
}

#[tauri::command]
fn load_settings() -> Result<String, String> {
    let dir = app_data_dir()?;
    let file = dir.join("settings.json");
    if file.exists() {
        std::fs::read_to_string(&file).map_err(|e| e.to_string())
    } else {
        // Migrate settings from the old "WallpaperClock" folder if present
        if let Some(parent) = dir.parent() {
            let legacy = parent.join("WallpaperClock").join("settings.json");
            if legacy.exists() {
                return std::fs::read_to_string(&legacy).map_err(|e| e.to_string());
            }
        }
        Ok("{}".to_string())
    }
}

#[tauri::command]
fn save_settings(settings_json: String) -> Result<(), String> {
    let parsed: serde_json::Value =
        serde_json::from_str(&settings_json).map_err(|e| format!("Invalid JSON: {}", e))?;
    if let Some(mm) = parsed.get("multiMonitor").and_then(|v| v.as_bool()) {
        let _ = set_multi_monitor(mm);
    }
    atomic_write_app_file("settings.json", &settings_json)
}

#[tauri::command]
fn export_settings_file(settings_json: String) -> Result<String, String> {
    let userprofile =
        std::env::var("USERPROFILE").map_err(|_| "Could not locate user profile".to_string())?;
    let downloads = PathBuf::from(&userprofile).join("Downloads");
    let target_dir = if downloads.exists() {
        downloads
    } else {
        PathBuf::from(userprofile)
    };
    let dest = target_dir.join("clockly-settings.json");
    std::fs::write(&dest, settings_json).map_err(|e| e.to_string())?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
fn load_cd_state() -> Result<String, String> {
    let file = app_data_dir()?.join("countdown.json");
    if file.exists() {
        std::fs::read_to_string(&file).map_err(|e| e.to_string())
    } else {
        Ok("{}".to_string())
    }
}

#[tauri::command]
fn save_cd_state(state_json: String) -> Result<(), String> {
    atomic_write_app_file("countdown.json", &state_json)
}

#[tauri::command]
fn open_settings_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn close_settings_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.hide();
    }
    Ok(())
}

#[tauri::command]
fn toggle_clock_window(app: AppHandle) -> Result<bool, String> {
    if let Some(win) = app.get_webview_window("main") {
        let next_vis = !IS_CLOCK_VISIBLE.load(Ordering::SeqCst);
        IS_CLOCK_VISIBLE.store(next_vis, Ordering::SeqCst);
        if next_vis {
            let _ = win.show();
            if let Ok(lock) = CLOCK_HWND.lock() {
                if let Some(h) = *lock {
                    ensure_clock_window(h as HWND);
                }
            }
        } else {
            let _ = win.hide();
        }
        sync_tray_labels(&app);
        Ok(next_vis)
    } else {
        Ok(false)
    }
}

#[tauri::command]
fn exit_app(app: AppHandle) {
    app.exit(0);
}

#[repr(C)]
#[allow(non_snake_case)]
struct OpenFileNameW {
    lStructSize: u32,
    hwndOwner: HWND,
    hInstance: isize,
    lpstrFilter: *const u16,
    lpstrCustomFilter: *mut u16,
    nMaxCustFilter: u32,
    nFilterIndex: u32,
    lpstrFile: *mut u16,
    nMaxFile: u32,
    lpstrFileTitle: *mut u16,
    nMaxFileTitle: u32,
    lpstrInitialDir: *const u16,
    lpstrTitle: *const u16,
    Flags: u32,
    nFileOffset: u16,
    nFileExtension: u16,
    lpstrDefExt: *const u16,
    lCustData: isize,
    lpfnHook: isize,
    lpTemplateName: *const u16,
    pvReserved: *mut std::ffi::c_void,
    dwReserved: u32,
    FlagsEx: u32,
}

#[link(name = "comdlg32")]
unsafe extern "system" {
    fn GetOpenFileNameW(lpofn: *mut OpenFileNameW) -> i32;
}

fn to_wide_filter(segments: &[&str]) -> Vec<u16> {
    let mut out = Vec::new();
    for seg in segments {
        out.extend(seg.encode_utf16());
        out.push(0);
    }
    out.push(0);
    out
}

fn parse_ofn_paths(buf: &[u16], allow_multi: bool) -> Vec<String> {
    if !allow_multi {
        let len = buf.iter().position(|&c| c == 0).unwrap_or(0);
        if len == 0 {
            return Vec::new();
        }
        return vec![String::from_utf16_lossy(&buf[..len])];
    }

    let mut parts: Vec<String> = Vec::new();
    let mut start = 0;
    for (i, &ch) in buf.iter().enumerate() {
        if ch == 0 {
            if i == start {
                break;
            }
            parts.push(String::from_utf16_lossy(&buf[start..i]));
            start = i + 1;
        }
    }
    if parts.len() <= 1 {
        return parts;
    }
    let dir = PathBuf::from(&parts[0]);
    parts[1..]
        .iter()
        .map(|name| dir.join(name).to_string_lossy().to_string())
        .collect()
}

#[tauri::command]
async fn pick_media_file(
    app: AppHandle,
    kind: String,
    allow_multi: Option<bool>,
) -> Result<Vec<String>, String> {
    let owner_hwnd = app
        .get_webview_window("settings")
        .and_then(|w| w.hwnd().ok())
        .map(|h| h.0 as usize)
        .unwrap_or(0);
    let multi = allow_multi.unwrap_or(false);

    tauri::async_runtime::spawn_blocking(move || {
        let (title_str, filter_segs): (&str, &[&str]) = match kind.as_str() {
            "image" => (
                "Select Wallpaper Image",
                &[
                    "Image Files (*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp)",
                    "*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp",
                    "All Files (*.*)",
                    "*.*",
                ],
            ),
            "video" => (
                "Select Live Video Wallpaper",
                &[
                    "Video Files (*.mp4;*.webm;*.mkv;*.mov)",
                    "*.mp4;*.webm;*.mkv;*.mov",
                    "All Files (*.*)",
                    "*.*",
                ],
            ),
            "html" => (
                "Select HTML Wallpaper File",
                &[
                    "HTML Files (*.html;*.htm)",
                    "*.html;*.htm",
                    "All Files (*.*)",
                    "*.*",
                ],
            ),
            "audio" => (
                "Select Audio / Music File",
                &[
                    "Audio Files (*.mp3;*.wav;*.ogg;*.m4a;*.flac;*.aac;*.opus)",
                    "*.mp3;*.wav;*.ogg;*.m4a;*.flac;*.aac;*.opus",
                    "All Files (*.*)",
                    "*.*",
                ],
            ),
            _ => ("Select File", &["All Files (*.*)", "*.*"]),
        };

        let filter = to_wide_filter(filter_segs);
        let title = to_wide(title_str);
        let mut file_buf = vec![0u16; 32768];

        // OFN_EXPLORER | OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR (+ OFN_ALLOWMULTISELECT)
        let mut flags: u32 = 0x0008_0000 | 0x0000_1000 | 0x0000_0800 | 0x0000_0008;
        if multi {
            flags |= 0x0000_0200;
        }

        let mut ofn = OpenFileNameW {
            lStructSize: std::mem::size_of::<OpenFileNameW>() as u32,
            hwndOwner: owner_hwnd as HWND,
            hInstance: 0,
            lpstrFilter: filter.as_ptr(),
            lpstrCustomFilter: std::ptr::null_mut(),
            nMaxCustFilter: 0,
            nFilterIndex: 1,
            lpstrFile: file_buf.as_mut_ptr(),
            nMaxFile: file_buf.len() as u32,
            lpstrFileTitle: std::ptr::null_mut(),
            nMaxFileTitle: 0,
            lpstrInitialDir: std::ptr::null(),
            lpstrTitle: title.as_ptr(),
            Flags: flags,
            nFileOffset: 0,
            nFileExtension: 0,
            lpstrDefExt: std::ptr::null(),
            lCustData: 0,
            lpfnHook: 0,
            lpTemplateName: std::ptr::null(),
            pvReserved: std::ptr::null_mut(),
            dwReserved: 0,
            FlagsEx: 0,
        };

        let ok = unsafe { GetOpenFileNameW(&mut ofn) };
        if ok != 0 {
            Ok(parse_ofn_paths(&file_buf, multi))
        } else {
            Ok(Vec::new())
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn save_custom_html_wallpaper(html_content: String) -> Result<String, String> {
    let file = app_data_dir()?.join("custom-wallpaper.html");
    atomic_write_app_file("custom-wallpaper.html", &html_content)?;
    Ok(file.to_string_lossy().to_string())
}

#[tauri::command]
fn set_settings_window_theme(app: AppHandle, dark: bool) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("settings") {
        if let Ok(hwnd_raw) = win.hwnd() {
            let val: u32 = if dark { 1 } else { 0 };
            unsafe {
                windows_sys::Win32::Graphics::Dwm::DwmSetWindowAttribute(
                    hwnd_raw.0 as HWND,
                    20,
                    &val as *const _ as *const std::ffi::c_void,
                    std::mem::size_of::<u32>() as u32,
                );
            }
        }
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // 1. Single instance check via Win32 named mutex
    unsafe {
        let mutex_name = to_wide("Clockly_SingleInstance_Mutex");
        let _mutex = CreateMutexW(std::ptr::null(), 1, mutex_name.as_ptr());
        if GetLastError() == ERROR_ALREADY_EXISTS {
            let settings_title = to_wide("Clockly - Settings");
            let existing_wnd = FindWindowW(std::ptr::null(), settings_title.as_ptr());
            if !existing_wnd.is_null() {
                ShowWindow(existing_wnd, SW_SHOW);
                ShowWindow(existing_wnd, SW_RESTORE);
                SetForegroundWindow(existing_wnd);
            }
            std::process::exit(0);
        }
    }

    // 2. Enable autostart once on very first run unless user already configured settings
    if let Ok(dir) = app_data_dir() {
        let marker = dir.join(".initialized");
        if !marker.exists() {
            if !dir.join("settings.json").exists() && !get_autostart() {
                let _ = apply_autostart_registry(true);
            }
            let _ = std::fs::write(&marker, "1");
        }
        // Pre-read multiMonitor preference before showing main clock window
        if let Ok(raw) = std::fs::read_to_string(dir.join("settings.json")) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
                if let Some(mm) = val.get("multiMonitor").and_then(|v| v.as_bool()) {
                    MULTI_MONITOR.store(mm, Ordering::SeqCst);
                }
            }
        }
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let handle = app.handle().clone();

            // Setup System Tray
            let show_settings_i =
                MenuItemBuilder::with_id("show_settings", "Open Settings").build(app)?;
            let toggle_clock_i =
                MenuItemBuilder::with_id("toggle_clock", "Hide Clock").build(app)?;
            let toggle_edit_i =
                MenuItemBuilder::with_id("toggle_edit", "Edit Mode (Ctrl+Alt+C)").build(app)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sw_toggle_i =
                MenuItemBuilder::with_id("sw_toggle", "Start/Pause Stopwatch").build(app)?;
            let pom_toggle_i =
                MenuItemBuilder::with_id("pom_toggle", "Start/Pause Pomodoro").build(app)?;
            let bgm_toggle_i =
                MenuItemBuilder::with_id("bgm_toggle", "Play / Pause BGM").build(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let autostart_label = if get_autostart() {
                "Run at Startup [Enabled]"
            } else {
                "Run at Startup [Disabled]"
            };
            let autostart_i =
                MenuItemBuilder::with_id("autostart", autostart_label).build(app)?;
            let sep3 = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItemBuilder::with_id("quit", "Quit Clockly").build(app)?;

            app.manage(TrayState {
                toggle_clock: toggle_clock_i.clone(),
                toggle_edit: toggle_edit_i.clone(),
                autostart: autostart_i.clone(),
            });

            let tray_menu = MenuBuilder::new(app)
                .items(&[
                    &show_settings_i,
                    &toggle_clock_i,
                    &toggle_edit_i,
                    &sep1,
                    &sw_toggle_i,
                    &pom_toggle_i,
                    &bgm_toggle_i,
                    &sep2,
                    &autostart_i,
                    &sep3,
                    &quit_i,
                ])
                .build()?;

            let mut tray_builder = TrayIconBuilder::new().tooltip("Clockly");
            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _tray = tray_builder
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app_h, event| match event.id.as_ref() {
                    "show_settings" => {
                        let _ = open_settings_window(app_h.clone());
                    }
                    "toggle_clock" => {
                        let _ = toggle_clock_window(app_h.clone());
                    }
                    "toggle_edit" => {
                        let next = !IS_INTERACTIVE.load(Ordering::SeqCst);
                        let _ = set_interactive(app_h.clone(), next);
                        let _ = app_h.emit("set-edit-mode", next);
                    }
                    "sw_toggle" => {
                        let _ = app_h.emit("tray-sw-toggle", ());
                    }
                    "pom_toggle" => {
                        let _ = app_h.emit("tray-pom-toggle", ());
                    }
                    "bgm_toggle" => {
                        let _ = app_h.emit("tray-bgm-toggle", ());
                    }
                    "autostart" => {
                        let next = !get_autostart();
                        let _ = set_autostart(app_h.clone(), next);
                    }
                    "quit" => {
                        app_h.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app_h = tray.app_handle();
                        let _ = open_settings_window(app_h.clone());
                    }
                })
                .build(app)?;

            // Main clock window setup
            if let Some(main_window) = app.get_webview_window("main") {
                if let Ok(hwnd_raw) = main_window.hwnd() {
                    let hwnd = hwnd_raw.0 as usize;
                    if let Ok(mut lock) = CLOCK_HWND.lock() {
                        *lock = Some(hwnd);
                    }
                    unsafe {
                        SetWindowTextW(hwnd as HWND, to_wide("").as_ptr());
                    }
                    install_borderless_subclass(hwnd as HWND);
                    embed_into_desktop(hwnd as HWND);
                    set_click_through(hwnd as HWND, true);
                    let _ = main_window.show();
                    set_click_through(hwnd as HWND, true);
                    ensure_clock_window(hwnd as HWND);
                }
                main_window.on_window_event(|event| match event {
                    WindowEvent::ScaleFactorChanged { .. }
                    | WindowEvent::ThemeChanged(_)
                    | WindowEvent::Focused(_) => {
                        let h = CLOCK_HWND.lock().ok().and_then(|l| *l).unwrap_or(0);
                        if h != 0 {
                            ensure_clock_window(h as HWND);
                        }
                    }
                    _ => {}
                });
            }

            // Settings window close interception: hide instead of destroy/exit
            if let Some(settings_window) = app.get_webview_window("settings") {
                let win_clone = settings_window.clone();
                settings_window.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                });
            }

            // Global Hotkey thread (Ctrl+Alt+C)
            let handle_hotkey = handle.clone();
            std::thread::spawn(move || unsafe {
                RegisterHotKey(
                    std::ptr::null_mut(),
                    1001,
                    (MOD_CONTROL | MOD_ALT) as u32,
                    0x43, // 'C'
                );
                let mut msg: MSG = std::mem::zeroed();
                while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                    if msg.message == WM_HOTKEY && msg.wParam == 1001 {
                        let next = !IS_INTERACTIVE.load(Ordering::SeqCst);
                        let _ = set_interactive(handle_hotkey.clone(), next);
                        let _ = handle_hotkey.emit("set-edit-mode", next);
                    }
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            });

            // Desktop integrity & fullscreen game detection loop
            let handle_fs = handle.clone();
            std::thread::spawn(move || {
                let mut was_fullscreen = false;
                let mut tick: u32 = 0;
                loop {
                    std::thread::sleep(std::time::Duration::from_millis(500));
                    tick = tick.wrapping_add(1);
                    let clock_h = CLOCK_HWND.lock().ok().and_then(|l| *l).unwrap_or(0);
                    if clock_h != 0 {
                        ensure_clock_window(clock_h as HWND);
                    }
                    if tick % 4 != 0 {
                        continue;
                    }
                    let is_fs = check_fullscreen_active(clock_h);
                    if is_fs != was_fullscreen {
                        was_fullscreen = is_fs;
                        let _ = handle_fs.emit("fullscreen-state-changed", is_fs);
                    }
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_autostart,
            set_autostart,
            set_interactive,
            is_interactive,
            set_multi_monitor,
            get_desktop_layer_status,
            get_app_version,
            show_notification,
            load_settings,
            save_settings,
            export_settings_file,
            get_appdata_path,
            open_settings_window,
            close_settings_window,
            toggle_clock_window,
            exit_app,
            load_cd_state,
            save_cd_state,
            pick_media_file,
            save_custom_html_wallpaper,
            set_settings_window_theme,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Clockly");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wide_string_null_terminated() {
        let wide = to_wide("Clockly");
        assert_eq!(wide.last().copied(), Some(0));
        assert_eq!(wide.len(), "Clockly".len() + 1);
    }

    #[test]
    fn empty_wide_string_is_single_null() {
        let wide = to_wide("");
        assert_eq!(wide, vec![0]);
    }

    #[test]
    fn version_matches_cargo_package() {
        assert_eq!(get_app_version(), env!("CARGO_PKG_VERSION"));
    }

    #[test]
    fn save_settings_rejects_invalid_json() {
        let res = save_settings("{not valid json".to_string());
        assert!(res.is_err());
    }
}
