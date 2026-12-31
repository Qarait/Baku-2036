param(
  [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot)
)
$ErrorActionPreference = 'Stop'
$html = [System.IO.File]::ReadAllText((Join-Path $RepoRoot 'index.html'))
$controller = [System.IO.File]::ReadAllText((Join-Path $RepoRoot 'v3.js'))
$map = [System.IO.File]::ReadAllText((Join-Path $RepoRoot 'modules/map.mjs'))
$modules = Get-ChildItem -LiteralPath (Join-Path $RepoRoot 'modules') -Filter '*.mjs' -File -Recurse |
  ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }
function Assert-Contains([string]$Text, [string]$Needle, [string]$Message) { if ($Text -notlike "*$Needle*") { throw $Message } }
Assert-Contains $html 'id="v2Map"' 'MapLibre container is missing.'
Assert-Contains $html 'maplibre-gl' 'MapLibre runtime hook is missing.'
Assert-Contains $map 'pmtiles://' 'PMTiles protocol URL is missing.'
Assert-Contains $map 'baku-absheron.pmtiles' 'Cropped Baku/Absheron PMTiles asset is missing.'
Assert-Contains $map 'setData(' 'Geographic overlay sources are missing.'
Assert-Contains ((@($controller) + $modules) -join [Environment]::NewLine) 'identifyLocation' 'Geographic click-selection hook is missing.'
Write-Output 'Map migration contract passed.'
