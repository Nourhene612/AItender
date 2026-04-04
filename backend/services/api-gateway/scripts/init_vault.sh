#!/bin/sh
#
# ==============================================================================
# init_vault.sh — Initialise HashiCorp Vault pour TenderAI
# ==============================================================================
#
# 🎯 This script enables the KV v2 secrets engine in Vault and verifies
#    the setup. It should be run ONCE after the first Vault startup.
#
# 📖 Usage:
#    docker exec -it tenderai-vault sh /scripts/init_vault.sh
#
# ⚠️  Prerequisites:
#    - Vault container must be running
#    - VAULT_ADDR and VAULT_TOKEN must be set in environment
#    - Script must be mounted inside the container
#
# ==============================================================================

set -e

echo "🔧 Initializing HashiCorp Vault for TenderAI..."
echo ""

# Verify Vault is unsealed
echo "✓ Checking Vault status..."
vault status || {
    echo "❌ Vault is not responding. Make sure the container is running."
    exit 1
}

echo ""
echo "✓ Enabling KV v2 Secrets Engine at path 'secret'..."

# Enable KV v2 secrets engine (idempotent — error if already exists is ignored)
vault secrets enable -path=secret kv-v2 2>/dev/null || {
    echo "ⓘ KV v2 secrets engine already enabled at 'secret'"
}

echo ""
echo "✓ Listing enabled secrets engines..."
vault secrets list

echo ""
echo "✅ Vault initialization complete!"
echo ""
echo "📝 Next steps:"
echo "   1. Create API keys in Vault with:"
echo "      vault kv put secret/tenderai/ed25519-keys \\"
echo "        private_key=@/path/to/private.pem \\"
echo "        public_key=@/path/to/public.pem"
echo ""
echo "   2. Verify you can read keys:"
echo "      vault kv get secret/tenderai/ed25519-keys"
echo ""
echo "🎯 For automatic key rotation, ensure VAULT_KEY_ROTATION_INTERVAL_DAYS"
echo "   is set in your .env file (default: 30 days)"
