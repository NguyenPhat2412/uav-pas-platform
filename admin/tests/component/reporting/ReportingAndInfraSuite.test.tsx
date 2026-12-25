// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

vi.mock('next/link', () => ({
    default: ({href, children, ...rest}: {href: string; children: React.ReactNode} & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
        <a href={href} {...rest}>{children}</a>
    ),
}));

vi.mock('@/components/layout/AdminPage', () => ({
    AdminPage: ({children}: {children: React.ReactNode}) => <div data-testid="admin-page">{children}</div>,
}));

vi.mock('@/components/storage/pool/GoogleDrivePoolSection', () => ({
    GoogleDrivePoolSection: () => <div data-testid="drive-pool-stub" />,
}));

vi.mock('@/components/infrastructure/data/MailOtpConfigSection', () => ({
    MailOtpConfigSection: () => <div data-testid="mail-otp-config-stub" />,
}));

vi.mock('@/components/infrastructure/data/OtpSupportMonitorSection', () => ({
    OtpSupportMonitorSection: () => <div data-testid="otp-monitor-stub" />,
}));

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({
        locale: 'en',
        t: (key: string, params?: Record<string, string | number>) =>
            params ? `${key}:${Object.values(params).join(',')}` : key,
        formatDate: (v: string) => v || '—',
        formatNumber: (v: number) => String(v),
    }),
}));

vi.mock('@/providers/AuthContext', () => ({
    useAuth: () => ({
        user: {id: 1, username: 'admin', fullName: 'Admin Ops', email: 'admin@uav.vn', role: 'ADMIN'},
        permissionsReady: true,
        can: () => true,
        hasRole: () => true,
    }),
}));

import AdminReportsPage from '@/components/reporting/AdminReportsPanel';
import {MissionCharts} from '@/components/reporting/MissionCharts';
import {SlaLeaderboardAndReviews} from '@/components/reporting/SlaLeaderboardAndReviews';
import {EmailPanel} from '@/components/infrastructure/data/EmailPanel';
import {DeploymentPanel, tlsTone} from '@/components/infrastructure/runtime/DeploymentPanel';
import {BackupsPanel} from '@/components/infrastructure/runtime/BackupsPanel';
import {InfrastructureOverview} from '@/components/infrastructure/runtime/InfrastructureOverview';
import {DatabasePanel} from '@/components/infrastructure/data/DatabasePanel';
import {StoragePanel} from '@/components/infrastructure/data/StoragePanel';
import {formatBytes, formatDuration} from '@/components/infrastructure/runtime/InfraUi';

function jsonResp(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {'Content-Type': 'application/json'},
    });
}

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}, mutations: {retry: false}},
    });
    return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const nowIsoMonth = new Date().toISOString().slice(0, 7);

const SAMPLE_REPORT_METRICS = {
    totalFlightHours: 412.5,
    completedMissions: 120,
    totalMissions: 135,
    missionSuccessRate: 88.9,
    sarOperationsCount: 14,
    victimsRescuedCount: 22,
    activeUavCount: 16,
    maintenanceUavCount: 2,
    totalStationsCount: 5,
};

const SAMPLE_MISSIONS_PAGE = {
    content: [
        {id: 1, missionType: 'INSPECTION', status: 'COMPLETED', requestedDate: `${nowIsoMonth}-05T08:00:00Z`},
        {id: 2, missionType: 'INSPECTION', status: 'IN_PROGRESS', startTime: `${nowIsoMonth}-06T09:00:00Z`},
        {id: 3, missionType: 'SAR', status: 'FAILED', requestedDate: `${nowIsoMonth}-07T10:00:00Z`},
    ],
    totalElements: 50,
    totalPages: 2,
    number: 0,
    size: 20,
};

const SAMPLE_SLA = {
    avgConfirmationMinutes: 14.2,
    onTimeCompletionRate: 94.5,
    preflightComplianceRate: 98.0,
    avgCustomerRating: 4.8,
    acceptedDeliverablesCount: 18,
    totalReviewsCount: 20,
    overdueUavCount: 1,
    dueSoonUavCount: 1,
    operatorLeaderboard: [
        {
            operatorId: 10,
            fullName: 'Pilot Minh',
            username: 'pilot_minh',
            completedMissions: 32,
            totalFlightHours: 88.5,
            onTimeRate: 96,
            preflightComplianceRate: 100,
            avgRating: 4.9,
        },
        {
            operatorId: 11,
            fullName: 'Pilot Lan',
            username: 'pilot_lan',
            completedMissions: 12,
            totalFlightHours: 24.0,
            onTimeRate: 90,
            preflightComplianceRate: 92,
            avgRating: null,
        },
    ],
    recentReviews: [
        {
            reviewId: 1,
            missionId: 501,
            missionCode: 'MSN-501',
            missionTitle: 'Solar Survey',
            deliverablesAccepted: true,
            overallRating: 5,
            comment: 'Excellent precision',
            customerName: 'VietGrid',
            updatedAt: '2026-06-15T10:00:00Z',
        },
        {
            reviewId: 2,
            missionId: 502,
            missionCode: null,
            missionTitle: null,
            deliverablesAccepted: false,
            overallRating: 4,
            comment: null,
            customerName: null,
            updatedAt: null,
        },
    ],
    fleetMaintenanceRisks: [
        {
            uavId: 101,
            serialNumber: 'UAV-350-001',
            model: 'Matrice 350',
            stationName: 'Hanoi Hub',
            missionsSinceMaintenance: 18,
            flightHoursSinceMaintenance: 52.4,
            latestBatteryPct: 78,
            daysSinceMaintenance: 45,
            riskLevel: 'OVERDUE',
            riskScore: 91,
            recommendation: 'Replace rotor bearings',
            hasOpenRepairOrder: false,
        },
        {
            uavId: 102,
            serialNumber: 'UAV-600-002',
            model: 'Hexa SAR',
            stationName: null,
            missionsSinceMaintenance: 8,
            flightHoursSinceMaintenance: 19.0,
            latestBatteryPct: null,
            daysSinceMaintenance: null,
            riskLevel: 'DUE_SOON',
            riskScore: 68,
            recommendation: 'Inspect gimbal',
            hasOpenRepairOrder: true,
        },
        {
            uavId: 103,
            serialNumber: 'UAV-VTOL-003',
            model: 'VTOL Wing',
            stationName: 'Danang',
            missionsSinceMaintenance: 2,
            flightHoursSinceMaintenance: 4.0,
            latestBatteryPct: 95,
            daysSinceMaintenance: 5,
            riskLevel: 'NORMAL',
            riskScore: 15,
            recommendation: 'All clear',
            hasOpenRepairOrder: false,
        },
    ],
};

const SAMPLE_DEPLOYMENT = {
    version: '2.4.1',
    gitCommit: 'abc1234-dirty',
    buildTime: '2026-06-15T08:00:00Z',
    activeProfiles: ['prod', 'cloud'],
    javaVersion: '21.0.3',
    javaVendor: 'Eclipse Adoptium',
    startedAt: '2026-06-15T08:05:00Z',
    uptimeSeconds: 90120,
    timeZone: 'Asia/Ho_Chi_Minh',
    publicUrl: 'https://admin.uav.vn',
    serverTime: '2026-06-15T10:00:00Z',
    flywayVersion: 'V42',
    tls: {
        status: 'OK' as const,
        notAfter: '2026-12-31T00:00:00Z',
        daysLeft: 180,
        issuer: "Let's Encrypt",
        trusted: true,
        checkedAt: '2026-06-15T09:50:00Z',
        errorClass: null,
    },
    migrations: [
        {version: '41', description: 'add_sla_views', installedOn: '2026-06-01T00:00:00Z', executionTimeMs: 120, success: true},
        {version: '42', description: 'failed_idx', installedOn: '2026-06-10T00:00:00Z', executionTimeMs: null, success: false},
    ],
};

const SAMPLE_BACKUPS = {
    status: 'OK' as const,
    checkedAt: '2026-06-15T10:00:00Z',
    lastSuccessAt: '2026-06-15T02:00:00Z',
    hoursSinceLastSuccess: 8,
    staleAfterHours: 24,
    fileCount: 2,
    totalBytes: 2_500_000,
    offsiteTarget: 'r2://uav-backups',
    files: [
        {name: 'uav-2026-06-15.sql.gz', sizeBytes: 1_500_000, modifiedAt: '2026-06-15T02:00:00Z'},
        {name: 'uav-2026-06-14.sql.gz', sizeBytes: 1_000_000, modifiedAt: '2026-06-14T02:00:00Z'},
    ],
};

const SAMPLE_EMAIL_STATUS = {
    enabled: true,
    hostConfigured: true,
    usernameConfigured: true,
    port: 587,
    fromAddress: 'noreply@uav.vn',
    testRecipient: 'admin@uav.vn',
    testCooldownSeconds: 60,
    connection: {status: 'UP' as const, checkedAt: '2026-06-15T10:00:00Z', errorClass: null},
};

beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-xsrf';
    URL.createObjectURL = vi.fn(() => 'blob:test-csv');
    URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('Reporting Suite (AdminReportsPanel, MissionCharts, AdminSlaIntelligenceSection)', () => {
    it('renders reports page, exports CSV, hovers monthly chart and creates preventive repair order', async () => {
        let failExport = false;
        let failRepair = false;

        vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/export')) {
                if (failExport) return jsonResp({message: 'csv fail'}, 500);
                return new Response('col1,col2\n1,2', {status: 200, headers: {'Content-Type': 'text/csv'}});
            }
            if (url.includes('/sla-intelligence') || url.includes('/sla')) return jsonResp(SAMPLE_SLA);
            if (url.includes('/maintenance/orders') && method === 'POST') {
                if (failRepair) return jsonResp({message: 'Order error'}, 500);
                return jsonResp({id: 88, title: 'Preventive'}, 201);
            }
            if (url.includes('/missions')) return jsonResp(SAMPLE_MISSIONS_PAGE);
            if (url.includes('/reports') || url.includes('/operations')) return jsonResp(SAMPLE_REPORT_METRICS);
            return jsonResp({});
        });

        renderWithQuery(<AdminReportsPage />);

        await waitFor(() => {
            expect(screen.getByText('120 / 135')).toBeTruthy();
            expect(screen.getByText('Pilot Minh')).toBeTruthy();
            expect(screen.getByText('UAV-350-001')).toBeTruthy();
        });

        // Hover over a monthly chart bar to show tooltip
        const barContainers = screen.getByRole('img', {name: /admin\.charts\.monthlyAria/}).children;
        fireEvent.mouseEnter(barContainers[barContainers.length - 1]);
        expect(screen.getByRole('tooltip')).toBeTruthy();
        fireEvent.mouseLeave(barContainers[barContainers.length - 1]);

        // Export CSV (success then error)
        fireEvent.click(screen.getByRole('button', {name: /admin\.reports\.exportCsv/}));
        await waitFor(() => {
            expect(URL.createObjectURL).toHaveBeenCalled();
        });

        failExport = true;
        fireEvent.click(screen.getByRole('button', {name: /admin\.reports\.exportCsv/}));
        await waitFor(() => {
            expect(screen.getByText('admin.reports.exportError')).toBeTruthy();
        });

        // Create preventive maintenance order (success then error)
        const createOrderBtn = screen.getByRole('button', {name: 'capabilities.sla.createPreventiveOrder'});
        fireEvent.click(createOrderBtn);
        await waitFor(() => {
            expect(screen.getByText(/capabilities\.sla\.orderCreatedToast/)).toBeTruthy();
        });

        failRepair = true;
        fireEvent.click(screen.getByRole('button', {name: 'capabilities.sla.createPreventiveOrder'}));
        await waitFor(() => {
            expect(screen.getByText(/Hệ thống đang bận/)).toBeTruthy();
        });
    });

    it('renders empty and error states for MissionCharts and SlaLeaderboardAndReviews', async () => {
        vi.spyOn(global, 'fetch').mockResolvedValueOnce(jsonResp({message: 'err'}, 500));
        renderWithQuery(<MissionCharts />);
        await waitFor(() => {
            expect(screen.getByText('admin.charts.loadError')).toBeTruthy();
        });

        render(<SlaLeaderboardAndReviews operators={[]} reviews={[]} />);
        expect(screen.getByText('capabilities.sla.leaderboardEmpty')).toBeTruthy();
        expect(screen.getByText('capabilities.sla.recentReviewsEmpty')).toBeTruthy();
    });
});

describe('Infrastructure Panels Suite (Email, Deployment, Backups, Overview, Database, Storage, InfraUi)', () => {
    it('renders EmailPanel, triggers refresh and sends test email (success and failure)', async () => {
        let testSuccess = true;
        vi.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
            const url = String(input);
            const method = (init?.method ?? 'GET').toUpperCase();
            if (url.includes('/email/test') && method === 'POST') {
                return jsonResp({
                    success: testSuccess,
                    recipient: 'admin@uav.vn',
                    attemptedAt: '2026-06-15T10:01:00Z',
                    errorClass: testSuccess ? null : 'MailSendException',
                });
            }
            if (url.includes('/mail-otp') || url.includes('/otp')) {
                return jsonResp({updatedAt: '2026-06-15T10:00:00Z', passwordSource: 'ENV', hasDatabaseOverride: false});
            }
            return jsonResp(SAMPLE_EMAIL_STATUS);
        });

        renderWithQuery(<EmailPanel />);

        await waitFor(() => {
            expect(screen.getByText('noreply@uav.vn')).toBeTruthy();
        });

        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.email.send'}));
        await waitFor(() => {
            expect(screen.getByText(/adminInfra\.email\.testSent/)).toBeTruthy();
        });

        testSuccess = false;
        fireEvent.click(screen.getByRole('button', {name: 'adminInfra.email.send'}));
        await waitFor(() => {
            expect(screen.getByText(/adminInfra\.email\.testFailed/)).toBeTruthy();
        });
    });

    it('renders DeploymentPanel, BackupsPanel, InfrastructureOverview, DatabasePanel, StoragePanel and InfraUi helpers', async () => {
        // Test pure InfraUi & tlsTone helpers
        expect(tlsTone({...SAMPLE_DEPLOYMENT.tls, status: 'EXPIRED'})).toBe('bad');
        expect(tlsTone({...SAMPLE_DEPLOYMENT.tls, status: 'EXPIRING'})).toBe('warn');
        expect(tlsTone({...SAMPLE_DEPLOYMENT.tls, status: 'OK', trusted: false})).toBe('warn');
        expect(tlsTone({...SAMPLE_DEPLOYMENT.tls, status: 'OK', trusted: true})).toBe('good');
        expect(tlsTone({...SAMPLE_DEPLOYMENT.tls, status: 'UNKNOWN'})).toBe('neutral');
        expect(formatBytes(null, String)).toBe('—');
        expect(formatBytes(512, String)).toBe('512 B');
        expect(formatBytes(2048, String)).toContain('KB');
        expect(formatDuration(45, k => k)).toBe('adminInfra.common.durationHours');
        expect(formatDuration(3660, k => k)).toBe('adminInfra.common.durationHours');
        expect(formatDuration(90000, k => k)).toBe('adminInfra.common.durationDays');

        vi.spyOn(global, 'fetch').mockImplementation(async input => {
            const url = String(input);
            if (url.includes('/deployment')) return jsonResp(SAMPLE_DEPLOYMENT);
            if (url.includes('/backups')) return jsonResp(SAMPLE_BACKUPS);
            if (url.includes('/email')) return jsonResp(SAMPLE_EMAIL_STATUS);
            if (url.includes('/database')) {
                return jsonResp({
                    connections: {active: 8, idle: 4, idleInTransaction: 1, total: 92, max: 100},
                    pool: {active: 8, idle: 2, total: 10, maximumPoolSize: 20, threadsAwaiting: 1},
                    largestTables: [{name: 'missions', totalBytes: 5_242_880, rowEstimate: 12000}],
                });
            }
            if (url.includes('/storage')) {
                return jsonResp({
                    reachable: 'UP',
                    provider: 'CLOUDFLARE_R2',
                    objectCount: 340,
                    totalBytes: 10_485_760,
                    usageCheckedAt: '2026-06-15T10:00:00Z',
                    usageTruncated: true,
                    usageError: null,
                    media: {
                        confirmed: 200,
                        confirmedBytes: 8_000_000,
                        awaitingUpload: 2,
                        expiredUploads: 1,
                        purged: 50,
                        pendingCleanup: 3,
                        cleanupOverdue: 1,
                        cleanupRetrying: 1,
                    },
                });
            }
            return jsonResp({});
        });

        renderWithQuery(
            <>
                <DeploymentPanel />
                <BackupsPanel />
                <InfrastructureOverview />
                <DatabasePanel />
                <StoragePanel />
            </>,
        );

        await waitFor(() => {
            expect(screen.getByText('add_sla_views')).toBeTruthy();
            expect(screen.getByText('uav-2026-06-15.sql.gz')).toBeTruthy();
            expect(screen.getByText('missions')).toBeTruthy();
            expect(screen.getByText('CLOUDFLARE_R2')).toBeTruthy();
            expect(screen.getByText('adminInfra.overview.runbookTitle')).toBeTruthy();
        });
    });
});
