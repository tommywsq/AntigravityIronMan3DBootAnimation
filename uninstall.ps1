# Restores the original Antigravity shortcuts.
$root = $PSScriptRoot
$backup = Join-Path $root 'launcher\shortcut-backup'
$map = Join-Path $backup 'map.txt'
$agy = Join-Path $env:LOCALAPPDATA 'Programs\antigravity\Antigravity.exe'
$sh = New-Object -ComObject WScript.Shell
$restored = @{}
if (Test-Path $map) {
  Get-Content $map | ForEach-Object {
    $name, $dest = $_ -split '\|', 2
    $src = Join-Path $backup $name
    if ((Test-Path $src) -and -not $restored[$dest]) { Copy-Item $src $dest -Force; $restored[$dest] = $true; Write-Host "[RESTORED] $dest" }
  }
}
# any remaining launcher shortcuts -> point straight to Antigravity
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'))) {
  Get-ChildItem $dir -Filter *.lnk -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    $l = $sh.CreateShortcut($_.FullName)
    if ($l.Arguments -like '*launch.vbs*') {
      $l.TargetPath = $agy; $l.Arguments = ''; $l.IconLocation = "$agy,0"; $l.Save(); Write-Host "[RESET] $($_.FullName)"
    }
  }
}
Remove-Item $backup -Recurse -Force -ErrorAction SilentlyContinue
Write-Host 'Uninstalled.'
