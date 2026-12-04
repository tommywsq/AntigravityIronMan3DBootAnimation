# Antigravity Iron-Man boot launcher (dual-monitor aware + seamless preload)
# 1) detects which monitor Antigravity opens on (reads Antigravity's window_state.json)
# 2) plays the 3D boot animation fullscreen & TopMost on that exact monitor
# 3) launches Antigravity immediately in the background behind the animation
# 4) closes the animation when done and reveals the already-loaded Antigravity window seamlessly
param(
  [switch]$Preview,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$AgyArgs
)

$ErrorActionPreference = 'SilentlyContinue'

# ---- settings ------------------------------------------------------------
$AntigravityExe = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
$MaxSeconds     = 16      # safety timeout for the animation window
$Mute           = $false  # $true = no sound
# 'auto'      = automatically match the monitor where Antigravity opens
# 'primary'   = always use primary monitor
# 'secondary' = always use first non-primary monitor
# 'cursor'    = monitor where the mouse cursor is
# '0', '1'... = specific monitor index
$Monitor        = 'auto'
# --------------------------------------------------------------------------

$root = Split-Path -Parent $PSScriptRoot
$html = Join-Path $root 'index.html'

function Start-Agy {
  if ($AgyArgs -and $AgyArgs.Count) { Start-Process -FilePath $AntigravityExe -ArgumentList $AgyArgs }
  else { Start-Process -FilePath $AntigravityExe }
}

# Antigravity already running -> no animation, just hand over (unless -Preview)
if (-not $Preview -and (Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue)) {
  Start-Agy
  exit
}

$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if (-not $browser -or -not (Test-Path $html)) {
  if (-not $Preview) { Start-Agy }
  exit
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public struct AGY_RECT { public int Left, Top, Right, Bottom; }

public static class AgyWin {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr val);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out AGY_RECT lpRect);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("user32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int maxCount);

  static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
  const uint SWP_NOSIZE = 0x0001;
  const uint SWP_NOMOVE = 0x0002;
  const uint SWP_NOACTIVATE = 0x0010;
  const uint SWP_SHOWWINDOW = 0x0040;
  const int SW_RESTORE = 9;
  const int SW_MAXIMIZE = 3;

  public static string GetTitle(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return "";
    var sb = new StringBuilder(256);
    GetWindowText(hWnd, sb, sb.Capacity);
    return sb.ToString();
  }

  public static IntPtr FindMainWindow(int[] pids, int minW, int minH) {
    var set = new HashSet<int>(pids);
    IntPtr best = IntPtr.Zero;
    long bestArea = 0;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      uint pid;
      GetWindowThreadProcessId(h, out pid);
      if (!set.Contains((int)pid)) return true;
      AGY_RECT r;
      if (!GetWindowRect(h, out r)) return true;
      int w = r.Right - r.Left, ht = r.Bottom - r.Top;
      if (w < minW || ht < minH) return true;
      long area = (long)w * ht;
      if (area > bestArea) { bestArea = area; best = h; }
      return true;
    }, IntPtr.Zero);
    return best;
  }

  public static void BringToFront(IntPtr hWnd) {
    if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
    if (IsIconic(hWnd)) ShowWindow(hWnd, SW_RESTORE);
    IntPtr fg = GetForegroundWindow();
    uint fgPid, targetPid;
    uint fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out fgPid) : 0;
    uint targetThread = GetWindowThreadProcessId(hWnd, out targetPid);
    uint curThread = GetCurrentThreadId();
    bool attFg = false, attTgt = false;
    try {
      if (fgThread != 0 && fgThread != curThread) attFg = AttachThreadInput(curThread, fgThread, true);
      if (targetThread != 0 && targetThread != curThread) attTgt = AttachThreadInput(curThread, targetThread, true);
      BringWindowToTop(hWnd);
      SetForegroundWindow(hWnd);
    } finally {
      if (attTgt) AttachThreadInput(curThread, targetThread, false);
      if (attFg) AttachThreadInput(curThread, fgThread, false);
    }
  }

  public static void PinTopMostBounds(IntPtr hWnd, int x, int y, int w, int h, bool activate) {
    if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
    if (IsIconic(hWnd)) ShowWindow(hWnd, SW_RESTORE);
    AGY_RECT r;
    if (GetWindowRect(hWnd, out r)) {
      bool wrongPos = Math.Abs(r.Left - x) > 8 || Math.Abs(r.Top - y) > 8 || Math.Abs((r.Right - r.Left) - w) > 8 || Math.Abs((r.Bottom - r.Top) - h) > 8;
      if (wrongPos && IsZoomed(hWnd)) ShowWindow(hWnd, SW_RESTORE);
    }
    uint flags = SWP_SHOWWINDOW | (activate ? 0u : SWP_NOACTIVATE);
    SetWindowPos(hWnd, HWND_TOPMOST, x, y, w, h, flags);
    if (activate) BringToFront(hWnd);
  }

  public static void KeepTopMost(IntPtr hWnd, int x, int y, int w, int h) {
    if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
    AGY_RECT r;
    if (GetWindowRect(hWnd, out r)) {
      bool wrongPos = Math.Abs(r.Left - x) > 8 || Math.Abs(r.Top - y) > 8 || Math.Abs((r.Right - r.Left) - w) > 8 || Math.Abs((r.Bottom - r.Top) - h) > 8;
      if (wrongPos) {
        if (IsZoomed(hWnd)) ShowWindow(hWnd, SW_RESTORE);
        SetWindowPos(hWnd, HWND_TOPMOST, x, y, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
        return;
      }
    }
    SetWindowPos(hWnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
  }

  public static int GetForegroundPid() {
    IntPtr fg = GetForegroundWindow();
    if (fg == IntPtr.Zero) return 0;
    uint pid;
    GetWindowThreadProcessId(fg, out pid);
    return (int)pid;
  }

  public static void MoveWindowToMonitor(IntPtr hWnd, int x, int y, int w, int h) {
    if (hWnd == IntPtr.Zero || !IsWindow(hWnd)) return;
    AGY_RECT r;
    if (!GetWindowRect(hWnd, out r)) return;
    int cx = (r.Left + r.Right) / 2, cy = (r.Top + r.Bottom) / 2;
    if (cx >= x && cx < x + w && cy >= y && cy < y + h) return;
    bool wasMax = IsZoomed(hWnd);
    if (wasMax || IsIconic(hWnd)) ShowWindow(hWnd, SW_RESTORE);
    int nw = Math.Min(Math.Max(r.Right - r.Left, 960), w);
    int nh = Math.Min(Math.Max(r.Bottom - r.Top, 640), h);
    int nx = x + (w - nw) / 2;
    int ny = y + (h - nh) / 2;
    SetWindowPos(hWnd, IntPtr.Zero, nx, ny, nw, nh, SWP_NOACTIVATE | SWP_SHOWWINDOW);
    if (wasMax) ShowWindow(hWnd, SW_MAXIMIZE);
  }
}
"@

# --- 1) Pick target monitor (match logical DIP coords first, then switch to Per-Monitor V2 physical bounds) ---
$chosenDevice = $null
if ($Monitor -eq 'auto') {
  $wsFile = Join-Path $env:APPDATA 'Antigravity\window_state.json'
  if (Test-Path $wsFile) {
    try {
      $ws = Get-Content $wsFile -Raw | ConvertFrom-Json
      if ($null -ne $ws.x -and $null -ne $ws.y) {
        $cx = [int]($ws.x + ([double]$ws.width) / 2)
        $cy = [int]($ws.y + ([double]$ws.height) / 2)
        $chosenDevice = ([System.Windows.Forms.Screen]::FromPoint([System.Drawing.Point]::new($cx, $cy))).DeviceName
      }
    } catch {}
  }
}

# Switch to Per-Monitor DPI Aware V2 for exact physical pixel positioning
[AgyWin]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
$screens = @([System.Windows.Forms.Screen]::AllScreens)

$targetScreen = $null
if ($Monitor -eq 'auto' -and $chosenDevice) {
  $targetScreen = $screens | Where-Object { $_.DeviceName -eq $chosenDevice } | Select-Object -First 1
} elseif ($Monitor -eq 'primary') {
  $targetScreen = [System.Windows.Forms.Screen]::PrimaryScreen
} elseif ($Monitor -eq 'secondary') {
  $targetScreen = $screens | Where-Object { -not $_.Primary } | Select-Object -First 1
} elseif ($Monitor -eq 'cursor') {
  $targetScreen = [System.Windows.Forms.Screen]::FromPoint([System.Windows.Forms.Cursor]::Position)
} elseif ($Monitor -match '^\d+$') {
  $idx = [int]$Monitor
  if ($idx -ge 0 -and $idx -lt $screens.Count) { $targetScreen = $screens[$idx] }
}
if (-not $targetScreen) { $targetScreen = [System.Windows.Forms.Screen]::PrimaryScreen }

$tx = $targetScreen.Bounds.X
$ty = $targetScreen.Bounds.Y
$tw = $targetScreen.Bounds.Width
$th = $targetScreen.Bounds.Height

# --- 2) Seed browser window placement to target monitor so kiosk opens directly on it ---
$profileDir = Join-Path $env:LOCALAPPDATA 'AgyBootAnimation\profile'
$defaultDir = Join-Path $profileDir 'Default'
New-Item -ItemType Directory -Force $defaultDir | Out-Null
$prefFile = Join-Path $defaultDir 'Preferences'
try {
  $pref = if (Test-Path $prefFile) { Get-Content $prefFile -Raw | ConvertFrom-Json } else { [pscustomobject]@{} }
  if (-not $pref) { $pref = [pscustomobject]@{} }
  if (-not $pref.PSObject.Properties['browser'] -or -not $pref.browser) {
    $pref | Add-Member -NotePropertyName 'browser' -NotePropertyValue ([pscustomobject]@{}) -Force
  }
  $placement = [pscustomobject]@{
    left             = $tx
    top              = $ty
    right            = $tx + $tw
    bottom           = $ty + $th
    maximized        = $false
    work_area_left   = $tx
    work_area_top    = $ty
    work_area_right  = $tx + $tw
    work_area_bottom = $ty + $th
  }
  $pref.browser | Add-Member -NotePropertyName 'window_placement' -NotePropertyValue $placement -Force
  $pref.browser | Add-Member -NotePropertyName 'window_placement_popup' -NotePropertyValue $placement -Force
  $json = $pref | ConvertTo-Json -Depth 16 -Compress
  [System.IO.File]::WriteAllText($prefFile, $json, [System.Text.UTF8Encoding]::new($false))
} catch {}

$url = ([System.Uri]$html).AbsoluteUri + '?auto=1'
if ($Mute) { $url += '&mute' }

$browserArgs = @(
  "--user-data-dir=`"$profileDir`"",
  "--app=$url",
  "--window-position=$tx,$ty",
  "--window-size=$tw,$th",
  '--kiosk',
  '--edge-kiosk-type=fullscreen',
  '--no-first-run',
  '--no-default-browser-check',
  '--autoplay-policy=no-user-gesture-required',
  '--disable-session-crashed-bubble',
  '--hide-crash-restore-bubble',
  '--disable-features=Translate,msEdgeSidebarV2,msHubApps,msImplicitSignin',
  '--disable-extensions',
  '--disable-background-networking',
  '--force-device-scale-factor=1'
)

function Get-AnimProcs {
  @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" |
    Where-Object { $_.CommandLine -like '*AgyBootAnimation*' })
}

# --- 3) Launch animation window and pin it fullscreen TopMost on target monitor ---
Start-Process -FilePath $browser -ArgumentList $browserArgs | Out-Null

$animHwnd = [IntPtr]::Zero
$findEnd = (Get-Date).AddSeconds(3.5)
while ((Get-Date) -lt $findEnd) {
  $ap = Get-AnimProcs
  if ($ap.Count -gt 0) {
    $animHwnd = [AgyWin]::FindMainWindow([int[]]$ap.ProcessId, 300, 200)
    if ($animHwnd -ne [IntPtr]::Zero) { break }
  }
  Start-Sleep -Milliseconds 50
}

if ($animHwnd -ne [IntPtr]::Zero) {
  [AgyWin]::PinTopMostBounds($animHwnd, $tx, $ty, $tw, $th, $true)
}

# --- 4) Preload Antigravity immediately in the background behind the TopMost animation ---
$agyStarted = $false
if (-not $Preview) {
  Start-Sleep -Milliseconds 250
  Start-Agy
  $agyStarted = $true
}

# --- 5) Monitor animation completion while keeping overlay pinned above Antigravity ---
$deadline = (Get-Date).AddSeconds($MaxSeconds)
$agyHwnd = [IntPtr]::Zero
$agyHandled = $false
$lastAgyCheck = [DateTime]::MinValue

while ((Get-Date) -lt $deadline) {
  if ($animHwnd -ne [IntPtr]::Zero) {
    if (-not [AgyWin]::IsWindow($animHwnd)) { break }
    if ([AgyWin]::GetTitle($animHwnd) -like '*AGY_BOOT_DONE*') { break }
  } else {
    $ap = Get-AnimProcs
    if ($ap.Count -eq 0) { break }
    $animHwnd = [AgyWin]::FindMainWindow([int[]]$ap.ProcessId, 300, 200)
    if ($animHwnd -ne [IntPtr]::Zero) {
      [AgyWin]::PinTopMostBounds($animHwnd, $tx, $ty, $tw, $th, $true)
    }
  }

  # Detect when Antigravity's main window appears behind the animation (every 250ms)
  if ($agyStarted -and -not $agyHandled -and ((Get-Date) - $lastAgyCheck).TotalMilliseconds -ge 250) {
    $lastAgyCheck = Get-Date
    $agyProcs = @(Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue)
    if ($agyProcs.Count -gt 0) {
      $found = [AgyWin]::FindMainWindow([int[]]$agyProcs.Id, 400, 300)
      if ($found -ne [IntPtr]::Zero) {
        $agyHwnd = $found
        $agyHandled = $true
        if ($Monitor -eq 'auto') {
          # Guarantee exact same monitor even if window_state.json was missing or outdated
          $actualScreen = [System.Windows.Forms.Screen]::FromHandle($agyHwnd)
          if ($actualScreen -and $actualScreen.DeviceName -ne $targetScreen.DeviceName) {
            $targetScreen = $actualScreen
            $tx = $targetScreen.Bounds.X
            $ty = $targetScreen.Bounds.Y
            $tw = $targetScreen.Bounds.Width
            $th = $targetScreen.Bounds.Height
          }
        } else {
          [AgyWin]::MoveWindowToMonitor($agyHwnd, $tx, $ty, $tw, $th)
        }
        # Re-assert animation window on top + regain focus so Esc/Space skip keeps working
        if ($animHwnd -ne [IntPtr]::Zero) {
          [AgyWin]::PinTopMostBounds($animHwnd, $tx, $ty, $tw, $th, $true)
        }
      }
    }
  } elseif ($animHwnd -ne [IntPtr]::Zero) {
    [AgyWin]::KeepTopMost($animHwnd, $tx, $ty, $tw, $th)
    # If Antigravity grabbed keyboard focus while loading behind the overlay, reclaim it for Esc/Space skip
    if ($agyStarted -and $agyHwnd -ne [IntPtr]::Zero) {
      $fg = [AgyWin]::GetForegroundWindow()
      if ($fg -eq $agyHwnd) {
        [AgyWin]::BringToFront($animHwnd)
      }
    }
  }

  Start-Sleep -Milliseconds 80
}

# --- 6) Seamless reveal: dismiss overlay and immediately focus the already-loaded Antigravity ---
Get-AnimProcs | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

if ($agyStarted) {
  # If user skipped very early before Antigravity created its window, wait briefly to focus it
  if ($agyHwnd -eq [IntPtr]::Zero -or -not [AgyWin]::IsWindow($agyHwnd)) {
    $waitAgy = (Get-Date).AddSeconds(4)
    while ((Get-Date) -lt $waitAgy) {
      $agyProcs = @(Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue)
      if ($agyProcs.Count -gt 0) {
        $agyHwnd = [AgyWin]::FindMainWindow([int[]]$agyProcs.Id, 400, 300)
        if ($agyHwnd -ne [IntPtr]::Zero) { break }
      }
      Start-Sleep -Milliseconds 100
    }
  }
  if ($agyHwnd -ne [IntPtr]::Zero) {
    if ($Monitor -ne 'auto') {
      [AgyWin]::MoveWindowToMonitor($agyHwnd, $tx, $ty, $tw, $th)
    }
    [AgyWin]::BringToFront($agyHwnd)
  }
}
