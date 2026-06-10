# =============================================================
#  AI Builder Video Evaluator — Delete All Azure Resources
#  Deletes the entire resource group and everything inside it.
#
#  WARNING: This is irreversible. All videos, insights, and
#  data stored in Azure will be permanently deleted.
# =============================================================

$RG = "testaibuilder-rg"

Write-Host ""
Write-Host "============================================" -ForegroundColor Red
Write-Host "  WARNING: This will permanently delete:"
Write-Host "    Resource Group : $RG"
Write-Host "    Storage Account: testaibuilder"
Write-Host "    OpenAI         : testaibuilder-openai"
Write-Host "    Video Indexer  : testaibuilder-vi"
Write-Host "    ALL data inside these resources"
Write-Host "============================================" -ForegroundColor Red
Write-Host ""

$confirm = Read-Host "Type 'yes' to confirm deletion"
if ($confirm -ne "yes") {
    Write-Host "Cancelled." -ForegroundColor Yellow
    exit 0
}

az login

Write-Host "`nDeleting resource group '$RG'..." -ForegroundColor Red
az group delete --name $RG --yes --no-wait

Write-Host ""
Write-Host "Deletion triggered. Resources are being removed in the background." -ForegroundColor Green
Write-Host "This usually takes 2-5 minutes to complete."
Write-Host ""
Write-Host "To check if it's gone, run:"
Write-Host "  az group show --name $RG --query properties.provisioningState"
