# Push FULL project to https://github.com/ingfue/KPMG-AI-BUILDER.git
# Do NOT use GitHub's README-only boilerplate — your project is already complete.
# Run: powershell -ExecutionPolicy Bypass -File push-to-github.ps1

Set-Location $PSScriptRoot

Write-Host "=== 1. Verify .env is NOT pushed ===" -ForegroundColor Cyan
git check-ignore -v backend/.env
if (git ls-files backend/.env) {
    Write-Host "Removing backend/.env from git index..." -ForegroundColor Yellow
    git rm --cached backend/.env
    git commit -m "Remove .env from tracking"
}
Write-Host "OK" -ForegroundColor Green

Write-Host "`n=== 2. Set remote (ingfue/KPMG-AI-BUILDER) ===" -ForegroundColor Cyan
git remote remove origin 2>$null
git remote add origin https://github.com/ingfue/KPMG-AI-BUILDER.git
git branch -M main
git remote -v

Write-Host "`n=== 3. Stage all project files (not just README) ===" -ForegroundColor Cyan
git add -A
$staged = git diff --cached --name-only
if ($staged -match '\.env$') {
    Write-Host "ERROR: .env file staged! Aborting." -ForegroundColor Red
    exit 1
}
$count = (git ls-files | Measure-Object -Line).Lines
Write-Host "Tracked files: $count" -ForegroundColor Green

if (git diff --cached --quiet) {
    Write-Host "Nothing new to commit — pushing existing commits" -ForegroundColor Yellow
} else {
    git commit -m "AI Builder Video Evaluator — full project"
}

Write-Host "`n=== 4. Push (login: ingfue + Personal Access Token) ===" -ForegroundColor Cyan
git push -u origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host "`nDone: https://github.com/ingfue/KPMG-AI-BUILDER" -ForegroundColor Green
} else {
    Write-Host "`nFailed. Ensure empty repo exists at github.com/ingfue/KPMG-AI-BUILDER" -ForegroundColor Red
    Write-Host "Create at: https://github.com/new (no README, no .gitignore)" -ForegroundColor Yellow
}
