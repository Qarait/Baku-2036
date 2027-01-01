$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$controller = [System.IO.File]::ReadAllText((Join-Path $root 'v3.js'))
$controls = [System.IO.File]::ReadAllText((Join-Path $root 'modules/interface.mjs'))
$html = [System.IO.File]::ReadAllText((Join-Path $root 'index.html'))
function Assert-Contains([string]$Text, [string]$Needle, [string]$Message) { if ($Text -notlike "*$Needle*") { throw $Message } }
Assert-Contains $controller 'function setLanguage' 'Language switching function is missing.'
Assert-Contains $controller 'ui.renderLanguage(' 'Language switching does not refresh the interface.'
Assert-Contains $controls 'renderLanguage(' 'The language renderer is missing.'
Assert-Contains $controller 'ui.renderPanel()' 'Language switching does not rerender the selected panel.'
Assert-Contains $html 'id="langEn"' 'English language control is missing.'
Assert-Contains $html 'id="langTr"' 'Turkish language control is missing.'
Assert-Contains $html 'id="langAz"' 'Azerbaijani language control is missing.'
Write-Output 'Zone language-switch regression contract passed.'
