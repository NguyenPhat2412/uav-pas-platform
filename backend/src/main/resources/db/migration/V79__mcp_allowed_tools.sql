-- Per-key selected MCP tool allowlist + system-wide MCP configuration switches.
ALTER TABLE mcp_api_keys
    ADD COLUMN IF NOT EXISTS allowed_tools TEXT;

INSERT INTO system_configurations (config_key, config_value, category, description, value_type, is_public)
VALUES
    ('mcp.enabled', 'true', 'INTEGRATION', 'Bật hoặc tắt máy chủ MCP cho toàn hệ thống UAV PAS', 'BOOLEAN', FALSE),
    ('mcp.admin.enabled', 'true', 'INTEGRATION', 'Cho phép kết nối MCP ở cổng Quản trị (Admin)', 'BOOLEAN', FALSE),
    ('mcp.operations.enabled', 'true', 'INTEGRATION', 'Cho phép kết nối MCP ở cổng Vận hành (Operations)', 'BOOLEAN', FALSE),
    ('mcp.disabled_tools', '', 'INTEGRATION', 'Danh sách công cụ MCP bị quản trị viên tạm tắt (phân cách bằng dấu phẩy)', 'STRING', FALSE)
ON CONFLICT (config_key) DO NOTHING;
