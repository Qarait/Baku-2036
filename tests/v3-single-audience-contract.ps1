$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
function Assert-True([bool]$condition, [string]$message) { if (-not $condition) { throw "FAIL: $message" } }
function Read-Text([string]$relativePath) { $path = Join-Path $root $relativePath; Assert-True (Test-Path -LiteralPath $path) "missing $relativePath"; return [System.IO.File]::ReadAllText($path) }
$html = Read-Text 'index.html'
$entry = Read-Text 'v3.js'
$loader = Read-Text 'modules/validation.mjs'
$preferences = Read-Text 'modules/preferences.mjs'
$simulation = Read-Text 'modules/simulation.mjs'
$modules = Get-ChildItem -LiteralPath (Join-Path $root 'modules') -Filter '*.mjs' -File -Recurse |
  ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }
$script = (@($entry) + $modules) -join [Environment]::NewLine
$v2Script = Read-Text 'v2/v2.js'
$zonesText = Read-Text 'data/zones.json'
$archive = Read-Text 'v1/index.html'
Assert-True ($html -match 'href="v3\.css"') 'root must load v3.css'
Assert-True ($html -match '<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="v3\.js(?:\?[^"]*)?")[^>]*>') 'root must load v3.js as a module'
Assert-True ($entry -match '\./modules/[^''"]+\.mjs') 'v3.js must load the atlas modules'
Assert-True ($loader -match 'data/zones\.json') 'The atlas must load canonical root zone data'
Assert-True ((Test-Path -LiteralPath (Join-Path $root 'data/zones.json')) -and -not (Test-Path -LiteralPath (Join-Path $root 'v2/data/zones.json'))) 'zone content must have one canonical live copy'
Assert-True ((Get-Content -Raw -LiteralPath (Join-Path $root 'v2/v2.js')) -match '\.\/data/zones\.json') 'developer snapshot must read root canonical data'
Assert-True ($html -match 'Show me \(1 minute\)') 'root must have the first-screen tour CTA'
Assert-True ($html -match 'id="layersToggle"') 'root must have a layers button'
Assert-True ($html -match 'id="layerMenu"') 'root must have a layer menu hook'
Assert-True ($html -match 'District borders') 'root must expose the plain district label'
Assert-True ($html -match 'Investment spots') 'root must expose the plain investment label'
Assert-True ($html -match 'Price changes by area') 'root must expose the plain heat label'
Assert-True ($html -match 'How sure is this\?') 'root must expose the plain evidence label'
Assert-True (($html + $script) -match 'Tap a circle to see what.s coming') 'root empty state must explain the primary circle interaction'
Assert-True (($html + $script) -match 'tap anywhere to find out where you are') 'root empty state must explain free-map identification'
Assert-True (($html + $script) -match 'That.s the sea') 'root must expose the sea label'
Assert-True (($html + $script) -match 'Nearest metro \(straight line') 'root must expose the straight-line metro wording'
Assert-True ($script -match '\u0130l\u00e7e s\u0131n\u0131rlar\u0131') 'The atlas must contain Turkish district wording'
Assert-True ($script -match 'Yat\u0131r\u0131m noktalar\u0131') 'The atlas must contain Turkish investment wording'
Assert-True ($archive -match 'Archived original') 'v1 must have an archive note'
Assert-True ($zonesText -match '"whitecity"' -and $zonesText -match '"lokbatan"') 'canonical zones file must contain representative zones'
Assert-True (-not ($script -match "\['whitecity'.*\['yasamal'")) 'The atlas must not contain the old hardcoded zone list'
Assert-True (-not ($v2Script -match 'const zones\s*=\s*\[\s*\[')) 'v2.js must not contain a duplicate zone seed list'
Assert-True (-not ($html -match '(?i)BAKU\s*2036\s*/\s*V[12]|data-first investment map')) 'root must not expose a versioned technical heading'
$hashBlock = [regex]::Match($preferences, '(?ms)^export function viewHash\([^)]*\)\s*\{.*?^\}').Value
Assert-True ($hashBlock -match 'state\.hashZone') 'hash serialization must preserve the requested zone before selection'
foreach ($token in @('SCENARIO_MODIFIERS', 'scenarioBreakdown')) {
  if ($simulation -notmatch [regex]::Escape($token)) { throw "Missing scenario calculation token: $token" }
}
foreach ($token in @('scenario-methodology', 'data-scenario-base', 'data-scenario-result')) {
  if ($script -notmatch [regex]::Escape($token)) { throw "Missing scenario transparency token: $token" }
}

$content = Get-Content -LiteralPath (Join-Path $root 'data\content.json') -Raw | ConvertFrom-Json
foreach ($lang in @('en', 'tr')) {
  foreach ($key in @('scenarioMethodTitle', 'scenarioMethodBody')) {
    if ([string]::IsNullOrWhiteSpace([string]$content.$lang.sections.sources.$key)) {
      throw "Missing $lang sources methodology key: $key"
    }
  }
}
Write-Output 'PASS: v3 single-audience contract'
