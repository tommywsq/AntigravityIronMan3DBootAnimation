param([double[]]$Times = @(1.0, 2.6, 4.6, 5.9, 6.15, 7.0, 8.8))
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'shots'
New-Item -ItemType Directory -Force $out | Out-Null
$prof = Join-Path $env:TEMP 'agy-boot-headless'
$base = ([System.Uri](Join-Path $root 'index.html')).AbsoluteUri
foreach ($t in $Times) {
  $png = Join-Path $out ("frame_{0:00.00}.png" -f $t)
  $url = "$base`?t=$t&mute"
  $p = Start-Process -FilePath $edge -ArgumentList @('--headless=new', "--user-data-dir=$prof", '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1600,900', '--virtual-time-budget=1500', "--screenshot=$png", $url) -PassThru -Wait
  Write-Output "$t -> $png ($(Test-Path $png))"
}
