import {describe, expect, it, vi} from 'vitest';
import {operationsAuditService} from '@/api/operations-audit.api';

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json'}});
}

describe('api/operations-audit.api', () => {
    it('requests paginated audit logs with page and fixed size=20 and propagates 403', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(json({content: [], totalElements: 0}))
            .mockResolvedValueOnce(json({content: [], totalElements: 0}))
            .mockResolvedValueOnce(json({message: 'Forbidden'}, 403));
        vi.stubGlobal('fetch', fetchMock);

        await operationsAuditService.listAudit();
        await operationsAuditService.listAudit(3);
        expect(String(fetchMock.mock.calls[0][0])).toBe('http://localhost:8080/api/v1/audit-logs?page=0&size=20');
        expect(String(fetchMock.mock.calls[1][0])).toBe('http://localhost:8080/api/v1/audit-logs?page=3&size=20');

        await expect(operationsAuditService.listAudit(0)).rejects.toMatchObject({status: 403});
    });
});
