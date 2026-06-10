param location string = resourceGroup().location
param storageAccountName string
param videoIndexerAccountName string

resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' existing = {
  name: storageAccountName
}

resource videoIndexer 'Microsoft.VideoIndexer/accounts@2024-01-01' = {
  name: videoIndexerAccountName
  location: location
  identity: { type: 'SystemAssigned' }
  properties: {
    storageServices: {
      resourceId: storageAccount.id
    }
  }
}

// Role assignment removed from Bicep — assigned separately via CLI
// (requires Owner or User Access Administrator on the subscription)

output videoIndexerName string = videoIndexer.name
output videoIndexerPrincipalId string = videoIndexer.identity.principalId
