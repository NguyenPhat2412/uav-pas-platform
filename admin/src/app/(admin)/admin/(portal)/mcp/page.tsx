'use client';

import {AdminPage} from '@/components/layout/AdminPage';
import {McpConnectionPanel} from '@/components/mcp/McpConnectionPanel';

export default function AdminMcpPage() {
    return (
        <AdminPage title="Kết nối MCP (Claude Desktop)" permission="USER_PERMISSION_MANAGE" activeResource="mcp">
            <McpConnectionPanel portal="ADMIN"/>
        </AdminPage>
    );
}
