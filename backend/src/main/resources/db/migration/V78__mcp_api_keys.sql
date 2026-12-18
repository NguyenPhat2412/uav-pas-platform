-- Personal API keys for connecting MCP clients (Claude Desktop, etc.) to Admin & Operations portals.
-- Raw secrets (uav_mcp_...) are never stored; only SHA-256 hex digests and non-secret prefixes are persisted.
CREATE TABLE IF NOT EXISTS mcp_api_keys (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name         VARCHAR(120) NOT NULL,
    portal       VARCHAR(32)  NOT NULL,
    key_prefix   VARCHAR(20)  NOT NULL,
    key_hash     VARCHAR(64)  NOT NULL UNIQUE,
    scopes       TEXT         NOT NULL DEFAULT 'MCP_READ',
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP,
    expires_at   TIMESTAMP,
    revoked_at   TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_mcp_api_keys_user_id ON mcp_api_keys (user_id, created_at DESC);
