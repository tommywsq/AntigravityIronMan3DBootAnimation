# Points the Antigravity shortcuts (Desktop + Start Menu) at the boot-animation launcher.
# Originals are backed up and can be restored with uninstall.ps1.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$vbs = Join-Path $root 'launcher\launch.vbs'
$agy = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
$backup = Join-Path $root 'launcher\shortcut-backup'
New-Item -ItemType Directory -Force $backup | Out-Null

$sh = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$pinned = Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar'

# find every existing Antigravity shortcut
$targets = @()
foreach ($dir in @($desktop, $startMenu, $pinned)) {
  if (-not (Test-Path $dir)) { continue }
  Get-ChildItem $dir -Filter *.lnk -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    $l = $sh.CreateShortcut($_.FullName)
    if ($l.TargetPath -like '*\antigravity\Antigravity.exe' -or ($l.TargetPath -like '*wscript.exe' -and $l.Arguments -like '*launch.vbs*')) { $targets += $_.FullName }
  }
}
# always make sure there is a desktop + start menu entry
foreach ($p in @((Join-Path $desktop 'Antigravity.lnk'), (Join-Path $startMenu 'Antigravity.lnk'))) {
  if ($targets -notcontains $p) { $targets += $p }
}

$i = 0
foreach ($lnk in $targets) {
  if (Test-Path $lnk) {
    $old = $sh.CreateShortcut($lnk)
    if ($old.TargetPath -like '*\antigravity\Antigravity.exe') {
      $i++
      Copy-Item $lnk (Join-Path $backup ("{0}_{1}" -f $i, (Split-Path $lnk -Leaf))) -Force
      Add-Content (Join-Path $backup 'map.txt') ("{0}_{1}|{2}" -f $i, (Split-Path $lnk -Leaf), $lnk)
    }
  }
  $s = $sh.CreateShortcut($lnk)
  $s.TargetPath = "$env:WINDIR\System32\wscript.exe"
  $s.Arguments = "`"$vbs`""
  $s.WorkingDirectory = Split-Path $agy
  $s.IconLocation = "$agy,0"
  $s.Description = 'Antigravity (J.A.R.V.I.S. boot animation)'
  $s.Save()
  Write-Host "[OK] $lnk"
}
Write-Host ''
Write-Host 'Done. Launch Antigravity from the Desktop / Start Menu shortcut to see the boot animation.'
