'use client';

import {OperationsPage} from '@/components/layout/OperationsPage';
import {McpConnectionPanel} from '@/components/mcp/McpConnectionPanel';

export default function OperationsMcpPage() {
    return (
        <OperationsPage permission={null} activeResource="mcp">
            <McpConnectionPanel portal="OPERATIONS"/>
        </OperationsPage>
    );
}
