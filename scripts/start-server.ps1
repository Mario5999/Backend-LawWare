$ErrorActionPreference = 'Stop'
$backend = Split-Path -Parent $PSScriptRoot
Set-Location $backend
& npm.cmd run dev
exit $LASTEXITCODE
