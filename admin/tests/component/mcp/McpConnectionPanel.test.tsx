// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

const service = vi.hoisted(() => ({
    workspace: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn(), getAdminConfig: vi.fn(), updateAdminConfig: vi.fn(), listAllAdminKeys: vi.fn(),
}));
vi.mock('@/api/mcp.api', () => ({mcpService: service}));
vi.mock('@/providers/AuthContext', () => ({useAuth: () => ({user: {id: 1}, isAuthenticated: true})}));
vi.mock('@/providers/I18nContext', () => ({useI18n: () => ({t: (key: string) => key, formatDate: (value: string) => value})}));

import {McpConnectionPanel} from '@/components/mcp/McpConnectionPanel';

const tool = (name: string, write = false) => ({name, write, description: '', portal: 'ALL', requiredPermission: ''});
const key = (over: object) => ({
    id: 1, name: 'Claude · 25/12', ownerUsername: 'admin', portal: 'ADMIN', keyPrefix: 'uav_mcp_ab', scopes: '', allowedTools: [],
    status: 'ACTIVE', createdAt: '', lastUsedAt: null, expiresAt: null, revokedAt: null, ...over,
});
const workspace = (over: object = {}) => ({
    endpointUrl: '', mcpEnabled: true, portalEnabled: true, portal: 'ADMIN',
    keys: [key({}), key({id: 2, name: 'Khoá cũ', status: 'EXPIRED', allowedTools: ['uav_list_uavs']}), key({id: 3, name: 'Đã thu hồi', status: 'REVOKED'})],
    availableTools: [tool('uav_get_whoami'), tool('uav_create_uav', true)], ...over,
});
const open = (portal: 'ADMIN' | 'OPERATIONS') => render(
    <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
        <McpConnectionPanel portal={portal}/>
    </QueryClientProvider>,
);

describe('McpConnectionPanel', () => {
    const writeText = vi.fn();
    beforeEach(() => {
        vi.clearAllMocks();
        Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText}});
        service.workspace.mockResolvedValue(workspace());
        service.getAdminConfig.mockResolvedValue({enabled: true, adminEnabled: true, operationsEnabled: true, disabledTools: ['uav_create_uav'], allTools: [tool('uav_get_whoami'), tool('uav_create_uav', true)]});
        service.listAllAdminKeys.mockResolvedValue([key({id: 9, name: 'Khoá điều hành', ownerUsername: 'ops_lead', portal: 'OPERATIONS'})]);
        service.updateAdminConfig.mockResolvedValue({});
        service.revokeKey.mockResolvedValue(key({status: 'REVOKED'}));
        service.createKey.mockResolvedValue({key: key({}), secret: 's', connectUrl: 'https://api.example/mcp/s'});
    });
    afterEach(cleanup);

    it('creates a link with only the chosen tools and does not claim a copy the browser refused', async () => {
        writeText.mockRejectedValueOnce(new Error('NotAllowedError')).mockResolvedValue(undefined);
        open('OPERATIONS');
        fireEvent.click(await screen.findByLabelText('Thêm tàu bay UAV'));
        fireEvent.click(screen.getByRole('button', {name: 'Kết nối MCP Claude'}));
        expect(await screen.findByText('https://api.example/mcp/s')).toBeTruthy();
        expect(service.createKey.mock.calls[0][0]).toMatchObject({portal: 'OPERATIONS', expiresInDays: 90, allowedTools: ['uav_get_whoami']});
        expect(screen.queryByText('Đã sao chép link')).toBeNull();
        fireEvent.click(screen.getByRole('button', {name: 'Sao chép link'}));
        expect(await screen.findByText('Đã sao chép link')).toBeTruthy();
        expect(service.getAdminConfig).not.toHaveBeenCalled();
    });

    it('blocks connecting with no tool chosen or while MCP is off, and shows why creating failed', async () => {
        service.createKey.mockRejectedValue(new Error('Bạn đã đạt giới hạn 10 khóa MCP'));
        const view = open('OPERATIONS');
        const connect = await screen.findByRole('button', {name: 'Kết nối MCP Claude'}) as HTMLButtonElement;
        await waitFor(() => expect(connect.disabled).toBe(false));
        fireEvent.click(screen.getByRole('button', {name: 'Bỏ chọn'}));
        expect(connect.disabled).toBe(true);
        fireEvent.click(screen.getByRole('button', {name: 'Chọn tất cả'}));
        fireEvent.click(connect);
        expect(await screen.findByText('Bạn đã đạt giới hạn 10 khóa MCP')).toBeTruthy();
        expect(service.createKey.mock.calls[0][0].allowedTools).toBeUndefined();
        view.unmount();

        service.workspace.mockResolvedValue(workspace({portalEnabled: false, keys: []}));
        open('OPERATIONS');
        expect(await screen.findByText('MCP hiện đang tắt cho cổng này.')).toBeTruthy();
        expect((screen.getByRole('button', {name: 'Kết nối MCP Claude'}) as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByText('Chưa có kết nối nào.')).toBeTruthy();
    });

    it('lets an admin switch portals and tools off, see every key and revoke one', async () => {
        open('ADMIN');
        fireEvent.click(await screen.findByLabelText('Cổng Vận hành'));
        await waitFor(() => expect(service.updateAdminConfig.mock.calls[0][0]).toMatchObject({enabled: true, adminEnabled: true, operationsEnabled: false}));
        fireEvent.click(screen.getByRole('button', {name: 'Cấu hình công cụ'}));
        const policy = screen.getByText('Bật / tắt công cụ MCP toàn hệ thống').parentElement!;
        await waitFor(() => expect((policy.querySelectorAll('button')[1] as HTMLButtonElement).disabled).toBe(false));
        fireEvent.click(policy.querySelectorAll('button')[1]);
        await waitFor(() => expect(service.updateAdminConfig.mock.calls[1][0].disabledTools).toEqual([]));

        expect(screen.queryByText('Đã thu hồi')).toBeNull();
        expect(screen.getAllByRole('button', {name: 'Thu hồi'})).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', {name: 'Thu hồi'}));
        await waitFor(() => expect(service.revokeKey).toHaveBeenCalledWith(1));
        fireEvent.click(screen.getByRole('button', {name: 'Tất cả'}));
        expect(await screen.findByText('ops_lead · OPERATIONS')).toBeTruthy();
    });
});
