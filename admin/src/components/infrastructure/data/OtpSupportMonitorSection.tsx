'use client';

import {useState} from 'react';
import {Ban, KeyRound, LifeBuoy, Search, Unlock} from 'lucide-react';
import {Pagination} from '@/components/data/Pagination';
import {QueryState} from '@/components/data/WorkspaceState';
import {Panel} from '@/components/infrastructure/runtime/InfraUi';
import {FilterSelect} from '@/components/shared/FilterSelect';
import {
    Alert,
    Badge,
    Button,
    Input,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {canSubmitOtpSupportEmail} from '@/forms/mail-otp-form';
import {
    useAdminOtpTokens,
    useClearOtpRateLimitSupport,
    useInvalidateOtpToken,
    useSendResetOtpSupport,
} from '@/hooks/useInfrastructure';
import {cn} from '@/lib/utils';
import {useI18n} from '@/providers/I18nContext';
import {toast} from '@/providers/ToastContext';
import type {AdminOtpToken} from '@/types/infrastructure.types';

const PURPOSE_OPTIONS = ['ALL', 'PASSWORD_RESET', 'REGISTER_VERIFY', 'LOGIN_2FA', 'ENABLE_2FA_EMAIL'] as const;
const STATUS_OPTIONS = ['ALL', 'ACTIVE', 'CONSUMED', 'LOCKED', 'EXPIRED'] as const;

function statusVariant(status: string): 'success' | 'default' | 'error' | 'outline' {
    if (status === 'ACTIVE') return 'success';
    if (status === 'LOCKED') return 'error';
    if (status === 'CONSUMED') return 'default';
    return 'outline';
}

export function OtpSupportMonitorSection() {
    const {t, formatDate} = useI18n();
    const [supportEmail, setSupportEmail] = useState('');
    const [supportNotice, setSupportNotice] = useState<string | null>(null);
    const [purpose, setPurpose] = useState<string>('ALL');
    const [status, setStatus] = useState<string>('ALL');
    const [q, setQ] = useState('');
    const [page, setPage] = useState(0);

    const tokensQuery = useAdminOtpTokens(page, {purpose, status, q});

    const sendReset = useSendResetOtpSupport({
        onSuccess: res => {
            setSupportNotice(res.message);
            toast.success(res.message);
        },
        onError: err => toast.error(err instanceof Error ? err.message : t('common.permissionError')),
    });

    const clearRateLimit = useClearOtpRateLimitSupport({
        onSuccess: res => {
            setSupportNotice(res.message);
            toast.success(res.message);
        },
        onError: err => toast.error(err instanceof Error ? err.message : t('common.permissionError')),
    });

    const invalidateToken = useInvalidateOtpToken({
        onSuccess: (_res, id) => {
            const row = tokensQuery.data?.content.find(item => item.id === id);
            toast.success(t('adminInfra.email.otpSupport.invalidatedToast', {email: row?.email ?? `#${id}`}));
        },
        onError: err => toast.error(err instanceof Error ? err.message : t('common.permissionError')),
    });

    const validEmail = canSubmitOtpSupportEmail(supportEmail);
    const formatShort = (val?: string | null) =>
        val ? formatDate(val, {dateStyle: 'short', timeStyle: 'short'}) : '—';

    const purposeLabel = (raw: string) =>
        PURPOSE_OPTIONS.includes(raw as (typeof PURPOSE_OPTIONS)[number])
            ? t(`adminInfra.email.otpSupport.purpose.${raw}`)
            : raw;

    const statusLabel = (raw: string) =>
        STATUS_OPTIONS.includes(raw as (typeof STATUS_OPTIONS)[number])
            ? t(`adminInfra.email.otpSupport.status.${raw}`)
            : raw;

    return (
        <Panel id="otp-support-monitor" title={t('adminInfra.email.otpSupport.title')} icon={LifeBuoy}>
            <div className="space-y-4 p-4">
                <div className="rounded-control border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
                        <div className="min-w-0 w-full max-w-md flex-1">
                            <Input
                                id="otp-support-email"
                                label={t('adminInfra.email.otpSupport.emailLabel')}
                                type="email"
                                inputMode="email"
                                required
                                placeholder={t('adminInfra.email.otpSupport.emailPlaceholder')}
                                value={supportEmail}
                                onChange={e => setSupportEmail(e.target.value)}
                                className="h-10 bg-white text-xs font-semibold"
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={!validEmail || clearRateLimit.isPending}
                                isLoading={sendReset.isPending}
                                loadingText={t('adminInfra.email.otpSupport.sendingResetButton')}
                                leftIcon={<KeyRound size={14} aria-hidden="true"/>}
                                onClick={() => sendReset.mutate(supportEmail)}
                                className="h-10"
                            >
                                {t('adminInfra.email.otpSupport.sendResetButton')}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={!validEmail || sendReset.isPending}
                                isLoading={clearRateLimit.isPending}
                                loadingText={t('adminInfra.email.otpSupport.clearingRateLimitButton')}
                                leftIcon={<Unlock size={14} aria-hidden="true"/>}
                                onClick={() => clearRateLimit.mutate(supportEmail)}
                                className="h-10 bg-white"
                            >
                                {t('adminInfra.email.otpSupport.clearRateLimitButton')}
                            </Button>
                        </div>
                    </div>
                    {supportNotice && (
                        <Alert variant="info" role="status" className="mt-3 py-2 text-xs">
                            {supportNotice}
                        </Alert>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <FilterSelect
                        label={t('adminInfra.email.otpSupport.filterPurposeLabel')}
                        value={purpose}
                        onChange={val => {
                            setPurpose(val);
                            setPage(0);
                        }}
                        options={PURPOSE_OPTIONS.map(key => ({
                            value: key,
                            label: t(`adminInfra.email.otpSupport.purpose.${key}`),
                        }))}
                    />
                    <FilterSelect
                        label={t('adminInfra.email.otpSupport.filterStatusLabel')}
                        value={status}
                        onChange={val => {
                            setStatus(val);
                            setPage(0);
                        }}
                        options={STATUS_OPTIONS.map(key => ({
                            value: key,
                            label: t(`adminInfra.email.otpSupport.status.${key}`),
                        }))}
                    />
                    <label className="relative min-w-[13.75rem] max-w-sm flex-1">
                        <span className="sr-only">{t('adminInfra.email.otpSupport.searchPlaceholder')}</span>
                        <Search size={14} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"/>
                        <input
                            id="otp-token-search"
                            type="search"
                            aria-label={t('adminInfra.email.otpSupport.searchPlaceholder')}
                            placeholder={t('adminInfra.email.otpSupport.searchPlaceholder')}
                            value={q}
                            onChange={e => {
                                setQ(e.target.value);
                                setPage(0);
                            }}
                            className="h-9 w-full rounded-control border-0 bg-slate-900/[0.04] pr-3 pl-8 text-xs text-foreground placeholder:text-slate-400 outline-none transition-colors hover:bg-slate-900/[0.06] focus:bg-white focus:ring-2 focus:ring-primary/15"
                        />
                    </label>
                </div>

                <QueryState query={tokensQuery}>
                    {tokensQuery.data && (
                        <SystemTable
                            label={t('adminInfra.email.otpSupport.tableAria')}
                            tabIndex={0}
                            minWidthClass="min-w-[47.5rem]"
                            maxHeightClass="max-h-[23.75rem]"
                            isEmpty={!tokensQuery.data.content.length}
                            empty={
                                <p className="m-0 rounded-panel border border-border bg-card px-4 py-8 text-center text-xs text-slate-500">
                                    {t('adminInfra.email.otpSupport.emptyTokens')}
                                </p>
                            }
                            footer={
                                tokensQuery.data.totalPages > 1 ? (
                                    <Pagination
                                        page={page}
                                        totalPages={tokensQuery.data.totalPages}
                                        total={tokensQuery.data.totalElements}
                                        onChange={setPage}
                                    />
                                ) : undefined
                            }
                        >
                            <SystemTableHead>
                                <tr>
                                    <SystemTableTh>{t('adminInfra.email.otpSupport.col.account')}</SystemTableTh>
                                    <SystemTableTh>{t('adminInfra.email.otpSupport.col.purpose')}</SystemTableTh>
                                    <SystemTableTh>{t('adminInfra.email.otpSupport.col.status')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminInfra.email.otpSupport.col.attempts')}</SystemTableTh>
                                    <SystemTableTh>{t('adminInfra.email.otpSupport.col.created')}</SystemTableTh>
                                    <SystemTableTh>{t('adminInfra.email.otpSupport.col.expires')}</SystemTableTh>
                                    <SystemTableTh align="right">{t('adminInfra.email.otpSupport.col.actions')}</SystemTableTh>
                                </tr>
                            </SystemTableHead>
                            <SystemTableBody>
                                {tokensQuery.data.content.map((token: AdminOtpToken) => (
                                    <SystemTableRow key={token.id}>
                                        <SystemTableTd>
                                            <span className="block font-semibold text-slate-900">{token.email}</span>
                                            {token.username && <span className="text-xs text-slate-500">@{token.username}</span>}
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <Badge variant="outline" size="sm">{purposeLabel(token.purpose)}</Badge>
                                        </SystemTableTd>
                                        <SystemTableTd>
                                            <Badge variant={statusVariant(token.status)} size="sm">{statusLabel(token.status)}</Badge>
                                        </SystemTableTd>
                                        <SystemTableTd align="right" className="font-mono tabular-nums text-slate-700">
                                            {token.attempts} / {token.maxAttempts}
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-500">
                                            {formatShort(token.createdAt)}
                                        </SystemTableTd>
                                        <SystemTableTd className="whitespace-nowrap tabular-nums text-slate-500">
                                            {formatShort(token.consumedAt ?? token.expiresAt)}
                                        </SystemTableTd>
                                        <SystemTableTd align="right">
                                            {token.status === 'ACTIVE' ? (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    isLoading={invalidateToken.isPending && invalidateToken.variables === token.id}
                                                    leftIcon={<Ban size={13} aria-hidden="true"/>}
                                                    aria-label={t('adminInfra.email.otpSupport.invalidateButton')}
                                                    title={t('adminInfra.email.otpSupport.invalidateButton')}
                                                    onClick={() => invalidateToken.mutate(token.id)}
                                                    className="h-7 w-7 shrink-0 justify-center border-0 bg-transparent px-0 text-danger hover:bg-rose-50"
                                                />
                                            ) : (
                                                <span className="text-xs text-slate-400">—</span>
                                            )}
                                        </SystemTableTd>
                                    </SystemTableRow>
                                ))}
                            </SystemTableBody>
                        </SystemTable>
                    )}
                </QueryState>
            </div>
        </Panel>
    );
}
