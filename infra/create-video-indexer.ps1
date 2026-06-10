# =============================================================
#  Create Azure Video Indexer — standalone script
#  Run this if Video Indexer was not created by the main script.
#  Run: .\infra\create-video-indexer.ps1
# =============================================================

# Strip Pester to prevent keyword conflicts
$env:PSModulePath = ($env:PSModulePath -split ';' | Where-Object { $_ -notmatch 'Pester' }) -join ';'
Get-Module Pester | Remove-Module -Force -ErrorAction SilentlyContinue

$RG              = "testaibuilder-rg"
$LOCATION        = "eastus"
$STORAGE_ACCOUNT = "testaibuilder"
$VI_ACCOUNT      = "testaibuilder-vi"

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Creating Azure Video Indexer"
Write-Host "============================================" -ForegroundColor Cyan

# Step 1 - Register the resource provider (required before first use)
Write-Host ""
Write-Host "[1/3] Registering Microsoft.VideoIndexer provider..." -ForegroundColor Yellow
az provider register --namespace Microsoft.VideoIndexer --wait
Write-Host "Provider registered." -ForegroundColor Green

# Step 2 - Deploy Video Indexer via Bicep
Write-Host ""
Write-Host "[2/3] Deploying Video Indexer account..." -ForegroundColor Yellow
$BICEP_PATH = Join-Path $PSScriptRoot "videoindexer.bicep"

az deployment group create --resource-group $RG --template-file $BICEP_PATH --parameters storageAccountName=$STORAGE_ACCOUNT videoIndexerAccountName=$VI_ACCOUNT

if ($LASTEXITCODE -ne 0) {
    Write-Host "Bicep deployment failed." -ForegroundColor Red
    Write-Host ""
    Write-Host "Try creating via Azure Portal instead:" -ForegroundColor Yellow
    Write-Host "  1. Go to https://portal.azure.com"
    Write-Host "  2. Search for Video Indexer and click Create"
    Write-Host "  3. Resource Group: $RG"
    Write-Host "  4. Name: $VI_ACCOUNT"
    Write-Host "  5. Location: East US"
    Write-Host "  6. Storage Account: $STORAGE_ACCOUNT"
    exit 1
}

Write-Host "Video Indexer created." -ForegroundColor Green

# Get principal ID directly from the created resource
$VI_PRINCIPAL_ID = az resource show --resource-group $RG --name $VI_ACCOUNT --resource-type "Microsoft.VideoIndexer/accounts" --query identity.principalId -o tsv

# Step 3 - Assign Storage Blob Data Contributor role
Write-Host ""
Write-Host "[3/3] Assigning storage role to Video Indexer..." -ForegroundColor Yellow
$STORAGE_ID = az storage account show --name $STORAGE_ACCOUNT --resource-group $RG --query id -o tsv

az role assignment create --assignee $VI_PRINCIPAL_ID --role "Storage Blob Data Contributor" --scope $STORAGE_ID 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARNING] Role assignment failed - needs Owner role on subscription." -ForegroundColor Yellow
    Write-Host "  Fix in Portal:" -ForegroundColor Gray
    Write-Host "    Storage Account -> testaibuilder -> Access Control (IAM)" -ForegroundColor Gray
    Write-Host "    -> Add role assignment" -ForegroundColor Gray
    Write-Host "    -> Role: Storage Blob Data Contributor" -ForegroundColor Gray
    Write-Host "    -> Assign to: Managed Identity -> testaibuilder-vi" -ForegroundColor Gray
} else {
    Write-Host "Role assigned." -ForegroundColor Green
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Video Indexer ready: $VI_ACCOUNT"
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "Next step: link it at https://www.videoindexer.ai/" -ForegroundColor Cyan
Write-Host "  Sign in -> Connect to Azure -> select $VI_ACCOUNT in $RG"
Write-Host "  Then copy your Account ID, Location, and Subscription Key"
Write-Host "  and fill them into backend/.env"
