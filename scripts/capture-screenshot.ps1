# Capture the largest visible Atlas window to a timestamped PNG and echo the path.
#
# Used to verify a build actually renders, and to send visual confirmation when
# working remotely. Falls back to a clear marker string rather than a silent
# empty file when there is nothing to capture.
#
#   pwsh -File scripts/capture-screenshot.ps1 [-OutDir <path>] [-ProcessName <name>]

param(
  [string]$OutDir = (Join-Path $PSScriptRoot "..\.screenshots"),
  [string]$ProcessName = "atlas-desktop"
)

Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class AtlasCap {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  // PrintWindow asks the window to render itself into a DC. Unlike
  // CopyFromScreen it does not capture whatever happens to be composited on
  // top, so a failed foreground-steal produces the right image instead of a
  // screenshot of some other application.
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  public struct RECT { public int Left, Top, Right, Bottom; }
  public static List<IntPtr> For(uint target) {
    var list = new List<IntPtr>();
    EnumWindows((h,l)=>{ uint pid; GetWindowThreadProcessId(h, out pid); if(pid==target && IsWindowVisible(h)){ list.Add(h);} return true; }, IntPtr.Zero);
    return list;
  }
}
"@

$proc = Get-Process $ProcessName -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $proc) { "NO_APP_RUNNING"; exit 1 }

# The webview spawns child windows; the largest visible one is the shell.
$best = $null; $bestArea = 0
foreach ($h in [AtlasCap]::For([uint32]$proc.Id)) {
  $r = New-Object AtlasCap+RECT
  [AtlasCap]::GetWindowRect($h, [ref]$r) | Out-Null
  $area = ($r.Right - $r.Left) * ($r.Bottom - $r.Top)
  if ($area -gt $bestArea) { $bestArea = $area; $best = $h }
}
if (-not $best) { "NO_VISIBLE_WINDOWS"; exit 1 }

[AtlasCap]::ShowWindow($best, 3) | Out-Null      # SW_MAXIMIZE
[AtlasCap]::SetForegroundWindow($best) | Out-Null
Start-Sleep -Milliseconds 900                     # let the compositor settle

$r = New-Object AtlasCap+RECT
[AtlasCap]::GetWindowRect($best, [ref]$r) | Out-Null
$w = $r.Right - $r.Left; $h = $r.Bottom - $r.Top

Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($bmp)

# PW_RENDERFULLCONTENT (2) is required for WebView2-backed windows; without it
# the webview area comes back blank.
$hdc = $g.GetHdc()
$printed = [AtlasCap]::PrintWindow($best, $hdc, 2)
$g.ReleaseHdc($hdc)

if (-not $printed) {
  # Fall back to a screen grab, but only when Atlas actually holds the
  # foreground — otherwise we would silently capture whatever is on top of it.
  if ([AtlasCap]::GetForegroundWindow() -ne $best) {
    $g.Dispose(); $bmp.Dispose()
    "CAPTURE_FAILED_WINDOW_OCCLUDED"; exit 1
  }
  $g.CopyFromScreen($r.Left, $r.Top, 0, 0, $bmp.Size)
}

if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force $OutDir | Out-Null }
$path = Join-Path $OutDir ("atlas-{0}.png" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
$bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
$path
