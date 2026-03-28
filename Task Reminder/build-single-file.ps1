$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$indexPath = Join-Path $root "index.html"
$stylesPath = Join-Path $root "styles.css"
$scriptPath = Join-Path $root "app.js"
$outPath = Join-Path $root "eventflow-single.html"

$html = Get-Content $indexPath -Raw
$styles = Get-Content $stylesPath -Raw
$script = Get-Content $scriptPath -Raw

$html = $html -replace '<link rel="stylesheet" href="styles\.css"\s*/?>', "<style>`n$styles`n</style>"
$html = $html -replace '<script src="app\.js"></script>', "<script>`n$script`n</script>"

Set-Content -Path $outPath -Value $html -Encoding UTF8

Write-Host "Created $outPath"
