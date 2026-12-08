$ErrorActionPreference = 'Stop'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $python)) {
    throw '가상환경이 없습니다. python -m venv .venv 후 requirements.txt를 설치해 주세요.'
}
& $python (Join-Path $PSScriptRoot 'app.py')

