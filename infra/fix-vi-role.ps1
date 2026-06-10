# =============================================================
#  Fix: Assign Storage Blob Data Contributor to Video Indexer
#  Run this if the main provision script skipped the role step.
#  Requires Owner role — ask your Azure admin if this fails too.
# =============================================================

# Strip Pester to prevent keyword conflicts
$env:PSModulePath = ($env:PSModulePath -split ';' | Where-Object { $_ -notmatch 'Pester' }) -join ';'
Get-Module Pester | Remove-Module -Force -ErrorAction SilentlyContinue

$RG              = "testaibuilder-rg"
$STORAGE_ACCOUNT = "testaibuilder"
$VI_ACCOUNT      = "testaibuilder-vi"

Write-Host "Getting Video Indexer principal ID..." -ForegroundColor Yellow
$VI_PRINCIPAL_ID = az resource show --resource-group $RG --name $VI_ACCOUNT --resource-type "Microsoft.VideoIndexer/accounts" --query identity.principalId -o tsv

$STORAGE_ID = az storage account show --name $STORAGE_ACCOUNT --resource-group $RG --query id -o tsv

Write-Host "Assigning Storage Blob Data Contributor..." -ForegroundColor Yellow
az role assignment create --assignee $VI_PRINCIPAL_ID --role "Storage Blob Data Contributor" --scope $STORAGE_ID

Write-Host "Done. Video Indexer can now access Blob Storage." -ForegroundColor Green
