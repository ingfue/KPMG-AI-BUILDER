#!/usr/bin/env bash
set -euo pipefail

# =============================================================
#  AI Builder Video Evaluator — Azure Provisioning Script
#  Local dev setup: Blob + Table Storage + OpenAI + Video Indexer
#  No Key Vault, no Container Apps needed for local development.
#  Prerequisites: az login, correct subscription set
# =============================================================

# --- ONLY THIS ONE LINE NEEDS CHANGING ---
SUBSCRIPTION_ID="<your-subscription-id>"   # paste your Azure subscription ID here
# Run: az account list --output table   to find it

# All resources named testaibuilder — no need to change anything else
LOCATION="canadacentral"
RG="testaibuilder-rg"
STORAGE_ACCOUNT="testaibuilder"
VI_ACCOUNT="testaibuilder-vi"
OPENAI_ACCOUNT="testaibuilder-openai"

echo "============================================"
echo "  AI Builder Video Evaluator — Provisioning"
echo "  Subscription : $SUBSCRIPTION_ID"
echo "  Location     : $LOCATION"
echo "  Resource Group: $RG"
echo "============================================"

az account set --subscription "$SUBSCRIPTION_ID"

# --- 1. Resource Group ---
az group create \
  --name "$RG" \
  --location "$LOCATION" \
  --tags project=testaibuilder environment=local-dev

# --- 2. Storage Account (Blob containers + Table Storage tables) ---
echo ""
echo "Creating Storage Account..."
az storage account create \
  --name "$STORAGE_ACCOUNT" \
  --resource-group "$RG" \
  --location "$LOCATION" \
  --sku Standard_LRS \
  --kind StorageV2 \
  --min-tls-version TLS1_2 \
  --allow-blob-public-access false

STORAGE_CONN=$(az storage account show-connection-string \
  --name "$STORAGE_ACCOUNT" \
  --resource-group "$RG" \
  --query connectionString -o tsv)

# Blob containers
az storage container create --name "candidate-videos" \
  --account-name "$STORAGE_ACCOUNT" --auth-mode login
az storage container create --name "vi-insights" \
  --account-name "$STORAGE_ACCOUNT" --auth-mode login

# Table Storage tables (lives inside the same storage account — no extra cost)
az storage table create --name "Candidates" \
  --account-name "$STORAGE_ACCOUNT" --auth-mode login
az storage table create --name "Scores" \
  --account-name "$STORAGE_ACCOUNT" --auth-mode login
az storage table create --name "ReviewLog" \
  --account-name "$STORAGE_ACCOUNT" --auth-mode login

echo "Storage Account ready: $STORAGE_ACCOUNT"

# --- 3. Azure OpenAI ---
echo ""
echo "Creating Azure OpenAI..."
az cognitiveservices account create \
  --name "$OPENAI_ACCOUNT" \
  --resource-group "$RG" \
  --kind OpenAI \
  --sku S0 \
  --location "$LOCATION" \
  --yes

OPENAI_ENDPOINT=$(az cognitiveservices account show \
  --name "$OPENAI_ACCOUNT" \
  --resource-group "$RG" \
  --query properties.endpoint -o tsv)

OPENAI_KEY=$(az cognitiveservices account keys list \
  --name "$OPENAI_ACCOUNT" \
  --resource-group "$RG" \
  --query key1 -o tsv)

# Deploy GPT-4.1
az cognitiveservices account deployment create \
  --name "$OPENAI_ACCOUNT" \
  --resource-group "$RG" \
  --deployment-name "gpt-4.1" \
  --model-name "gpt-4.1" \
  --model-version "2025-04-14" \
  --model-format OpenAI \
  --sku-capacity 10 \
  --sku-name "Standard"

echo "Azure OpenAI ready: $OPENAI_ENDPOINT"

# --- 4. Azure Video Indexer (via Bicep) ---
echo ""
echo "Creating Azure Video Indexer..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
az deployment group create \
  --resource-group "$RG" \
  --template-file "${SCRIPT_DIR}/videoindexer.bicep" \
  --parameters \
    storageAccountName="$STORAGE_ACCOUNT" \
    videoIndexerAccountName="$VI_ACCOUNT"

echo "Video Indexer resource created: $VI_ACCOUNT"

# --- 5. Print .env values ---
echo ""
echo "============================================"
echo "  Provisioning Complete!"
echo "============================================"
echo "Resource Group  : $RG"
echo "Storage Account : $STORAGE_ACCOUNT"
echo "OpenAI Endpoint : $OPENAI_ENDPOINT"
echo "Video Indexer   : $VI_ACCOUNT"
echo ""
echo "--------------------------------------------"
echo "  Copy these into backend/.env"
echo "--------------------------------------------"
echo "AZURE_STORAGE_CONNECTION_STRING=$STORAGE_CONN"
echo "AZURE_OPENAI_ENDPOINT=$OPENAI_ENDPOINT"
echo "AZURE_OPENAI_KEY=$OPENAI_KEY"
echo "AZURE_OPENAI_DEPLOYMENT=gpt-4.1"
echo ""
echo "--------------------------------------------"
echo "  MANUAL STEP — Azure Video Indexer"
echo "--------------------------------------------"
echo "  1. Go to https://www.videoindexer.ai/"
echo "  2. Sign in and link ARM account: $VI_ACCOUNT (in $RG)"
echo "  3. Copy your Account ID and Location"
echo "  4. Go to https://api-portal.videoindexer.ai/ to get a subscription key"
echo "  5. Add these to backend/.env:"
echo "     VI_ACCOUNT_ID=<your-account-id>"
echo "     VI_LOCATION=<your-region or 'trial'>"
echo "     VI_SUBSCRIPTION_KEY=<your-key>"
echo ""
echo "Then run the app locally — see README.md"
