'use client';

import {AdminPage} from '@/components/layout/AdminPage';
import {McpConnectionPanel} from '@/components/mcp/McpConnectionPanel';

export default function AdminMcpPage() {
    return (
        <AdminPage title="Kết nối MCP" permission="USER_MANAGE" activeResource="settings">
            <McpConnectionPanel portal="ADMIN"/>
        </AdminPage>
    );
}
