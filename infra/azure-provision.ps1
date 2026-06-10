# =============================================================
#  AI Builder Video Evaluator — Azure Provisioning (PowerShell)
#  Run: .\infra\azure-provision.ps1
#  Prerequisites: Install Azure CLI from https://aka.ms/installazurecliwindows
# =============================================================

# Fix: strip Pester from module path so it can't intercept keywords
$env:PSModulePath = ($env:PSModulePath -split ';' | Where-Object { $_ -notmatch 'Pester' }) -join ';'
Get-Module Pester | Remove-Module -Force -ErrorAction SilentlyContinue

# Log in and detect subscription
az login
$SUBSCRIPTION_ID   = az account show --query id -o tsv
$SUBSCRIPTION_NAME = az account show --query name -o tsv

# Fixed resource names — nothing to configure
$LOCATION        = "eastus"
$RG              = "testaibuilder-rg"
$STORAGE_ACCOUNT = "testaibuilder"
$VI_ACCOUNT      = "testaibuilder-vi"
$OPENAI_ACCOUNT  = "testaibuilder-openai"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  AI Builder Video Evaluator — Provisioning"
Write-Host "  Subscription : $SUBSCRIPTION_NAME"
Write-Host "  Location     : $LOCATION"
Write-Host "  Resource Group: $RG"
Write-Host "============================================" -ForegroundColor Cyan

# 1 — Resource Group
Write-Host "`n[1/4] Creating Resource Group..." -ForegroundColor Yellow
az group create --name $RG --location $LOCATION --tags project=testaibuilder environment=local-dev
Write-Host "Done." -ForegroundColor Green

# 2 — Storage Account + Blob containers + Table Storage tables
Write-Host "`n[2/4] Creating Storage Account..." -ForegroundColor Yellow
az storage account create --name $STORAGE_ACCOUNT --resource-group $RG --location $LOCATION --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 --allow-blob-public-access false

$STORAGE_CONN = az storage account show-connection-string --name $STORAGE_ACCOUNT --resource-group $RG --query connectionString -o tsv

az storage container create --name "candidate-videos" --account-name $STORAGE_ACCOUNT --auth-mode login
az storage container create --name "vi-insights"      --account-name $STORAGE_ACCOUNT --auth-mode login

az storage table create --name "Candidates" --account-name $STORAGE_ACCOUNT --auth-mode login
az storage table create --name "Scores"     --account-name $STORAGE_ACCOUNT --auth-mode login
az storage table create --name "ReviewLog"  --account-name $STORAGE_ACCOUNT --auth-mode login
Write-Host "Done." -ForegroundColor Green

# 3 — Azure OpenAI + GPT-4.1 deployment
Write-Host "`n[3/4] Creating Azure OpenAI..." -ForegroundColor Yellow
az cognitiveservices account create --name $OPENAI_ACCOUNT --resource-group $RG --kind OpenAI --sku S0 --location $LOCATION --yes

$OPENAI_ENDPOINT = az cognitiveservices account show --name $OPENAI_ACCOUNT --resource-group $RG --query properties.endpoint -o tsv
$OPENAI_KEY      = az cognitiveservices account keys list --name $OPENAI_ACCOUNT --resource-group $RG --query key1 -o tsv

az cognitiveservices account deployment create --name $OPENAI_ACCOUNT --resource-group $RG --deployment-name "gpt-4.1" --model-name "gpt-4.1" --model-version "2025-04-14" --model-format OpenAI --sku-capacity 10 --sku-name "Standard"
Write-Host "Done." -ForegroundColor Green

# 4 — Azure Video Indexer via Bicep
Write-Host "`n[4/4] Creating Azure Video Indexer..." -ForegroundColor Yellow
$BICEP_PATH = Join-Path $PSScriptRoot "videoindexer.bicep"
$VI_DEPLOY = az deployment group create --resource-group $RG --template-file $BICEP_PATH --parameters storageAccountName=$STORAGE_ACCOUNT videoIndexerAccountName=$VI_ACCOUNT | ConvertFrom-Json
$VI_PRINCIPAL_ID = $VI_DEPLOY.properties.outputs.videoIndexerPrincipalId.value
Write-Host "Video Indexer created." -ForegroundColor Green

# Assign Storage Blob Data Contributor to Video Indexer's managed identity
# (requires Owner role — skipped with a warning if your account only has Contributor)
Write-Host "Assigning storage role to Video Indexer..." -ForegroundColor Yellow
$STORAGE_ID = az storage account show --name $STORAGE_ACCOUNT --resource-group $RG --query id -o tsv
$ROLE_RESULT = az role assignment create --assignee $VI_PRINCIPAL_ID --role "Storage Blob Data Contributor" --scope $STORAGE_ID 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARNING] Role assignment failed — your account may only have Contributor role." -ForegroundColor Yellow
    Write-Host "  Fix: ask your Azure admin to run:" -ForegroundColor Yellow
    Write-Host "  az role assignment create --assignee $VI_PRINCIPAL_ID --role 'Storage Blob Data Contributor' --scope $STORAGE_ID" -ForegroundColor Gray
    Write-Host "  Or assign it in Azure Portal: Storage Account -> Access Control (IAM) -> Add role assignment" -ForegroundColor Gray
} else {
    Write-Host "Role assigned." -ForegroundColor Green
}

# ── Auto-write backend\.env ──────────────────────────────────
$ENV_PATH = Join-Path $PSScriptRoot "..\backend\.env"
$ENV_CONTENT = @"
# Auto-generated by azure-provision.ps1
# Azure Storage (Blob + Table Storage)
AZURE_STORAGE_CONNECTION_STRING=$STORAGE_CONN

# Azure OpenAI
AZURE_OPENAI_ENDPOINT=$OPENAI_ENDPOINT
AZURE_OPENAI_KEY=$OPENAI_KEY
AZURE_OPENAI_DEPLOYMENT=gpt-4.1

# Azure Video Indexer — fill these in after the manual portal step below
VI_ACCOUNT_ID=
VI_LOCATION=
VI_SUBSCRIPTION_KEY=

# Frontend origin
CORS_ORIGINS=http://localhost:5173
"@

Set-Content -Path $ENV_PATH -Value $ENV_CONTENT -Encoding UTF8
Write-Host "`n.env written to: $ENV_PATH" -ForegroundColor Green

# ── Summary ──────────────────────────────────────────────────
Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Provisioning Complete!"
Write-Host "============================================" -ForegroundColor Green
Write-Host "Resource Group  : $RG"
Write-Host "Storage Account : $STORAGE_ACCOUNT"
Write-Host "OpenAI Endpoint : $OPENAI_ENDPOINT"
Write-Host "Video Indexer   : $VI_ACCOUNT"
Write-Host ""
Write-Host "backend\.env has been written automatically." -ForegroundColor Green
Write-Host ""
Write-Host "--------------------------------------------" -ForegroundColor Yellow
Write-Host "  ONE MANUAL STEP — Azure Video Indexer"
Write-Host "--------------------------------------------" -ForegroundColor Yellow
Write-Host "  1. Go to https://www.videoindexer.ai/"
Write-Host "  2. Sign in -> Connect to Azure -> link: $VI_ACCOUNT (in $RG)"
Write-Host "  3. Copy your Account ID and Location"
Write-Host "  4. Go to https://api-portal.videoindexer.ai/ -> Subscribe -> copy Subscription Key"
Write-Host "  5. Open backend\.env and fill in:"
Write-Host "       VI_ACCOUNT_ID=<paste here>"
Write-Host "       VI_LOCATION=<paste here>"
Write-Host "       VI_SUBSCRIPTION_KEY=<paste here>"
Write-Host ""
Write-Host "Then start the app — see README.md" -ForegroundColor Cyan
