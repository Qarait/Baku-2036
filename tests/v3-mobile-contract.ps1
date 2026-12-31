$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
function Assert-True([bool]$condition, [string]$message) { if (-not $condition) { throw "FAIL: $message" } }
$html = [System.IO.File]::ReadAllText((Join-Path $root 'index.html'))
$css = [System.IO.File]::ReadAllText((Join-Path $root 'v3.css'))
$controls = [System.IO.File]::ReadAllText((Join-Path $root 'modules/interface.mjs'))
Assert-True ($html -match 'width=device-width') 'root must declare a responsive viewport'
Assert-True ($html -match 'id="layersToggle"[^>]*aria-expanded="false"') 'layers button must expose collapsed state'
Assert-True ($html -match 'id="layerMenu"[^>]*hidden') 'layer menu must start closed'
Assert-True ($css -match '@media\s*\(max-width:\s*520px\)') 'v3 CSS must have a 360px mobile rule'
Assert-True ($css -match 'flex-wrap:\s*nowrap') 'mobile toolbar must not wrap'
Assert-True ($css -match '\.info-panel\s*\{[^}]*position:\s*relative;') 'mobile info panel must stay in page flow'
Assert-True ($css -match '\.info-panel\s*\{[^}]*max-height:\s*none;[^}]*overflow:\s*visible;') 'mobile info panel must not create an inner scroll container'
Assert-True ($css -match 'safe-area-inset-top') 'mobile layout must protect the top safe area'
Assert-True ($css -match 'safe-area-inset-left') 'mobile layout must protect the left safe area'
Assert-True ($css -match 'safe-area-inset-right') 'mobile layout must protect the right safe area'
Assert-True ($css -match 'safe-area-inset-bottom') 'mobile layout must protect the bottom safe area'
Assert-True ($controls -match 'toggleLayerMenu') 'The interface must implement layer-menu behavior'
Assert-True ($controls -match 'Escape') 'The interface must support Escape for the layer menu'
Write-Output 'PASS: v3 mobile contract'
