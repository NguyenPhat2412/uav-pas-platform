'use client';

import {Mail, Plug, Send} from 'lucide-react';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {MailOtpConfigSection} from '@/components/infrastructure/data/MailOtpConfigSection';
import {OtpSupportMonitorSection} from '@/components/infrastructure/data/OtpSupportMonitorSection';
import {Facts, Panel, StatusBanner, type Tone} from '@/components/infrastructure/runtime/InfraUi';
import {Button} from '@/components/ui';
import {useEmailStatus, useMailOtpSettings, useSendTestEmail} from '@/hooks/useInfrastructure';
import {cn} from '@/lib/utils';
import {useI18n} from '@/providers/I18nContext';
import type {EmailStatus, MailConnectionCheck} from '@/types/infrastructure.types';

const connectionTone: Record<MailConnectionCheck['status'], Tone> = {
    UP: 'good',
    DOWN: 'bad',
    DISABLED: 'off',
    UNKNOWN: 'neutral',
};

export function EmailPanel() {
    const statusQuery = useEmailStatus();
    const settingsQuery = useMailOtpSettings();

    return (
        <div className="space-y-4">
            <QueryState query={statusQuery}>
                {statusQuery.data && <ConnectionOverview data={statusQuery.data}/>}
            </QueryState>

            <QueryState query={settingsQuery}>
                {settingsQuery.data && (
                    <MailOtpConfigSection
                        key={`${settingsQuery.data.updatedAt ?? 'init'}-${settingsQuery.data.passwordSource}-${settingsQuery.data.hasDatabaseOverride}`}
                        settings={settingsQuery.data}
                    />
                )}
            </QueryState>

            <OtpSupportMonitorSection/>
        </div>
    );
}

function ConnectionOverview({data}: { data: EmailStatus }) {
    const {t, formatDate} = useI18n();
    const yesNo = (value: boolean) => t(value ? 'adminInfra.common.yes' : 'adminInfra.common.no');
    const tone = data.enabled ? connectionTone[data.connection.status] ?? 'neutral' : 'off';

    return (
        <>
            <StatusBanner
                tone={tone}
                title={t(`adminInfra.email.connection.${data.enabled ? data.connection.status : 'DISABLED'}`)}
                checkedAt={data.connection.checkedAt ? formatDate(data.connection.checkedAt, {timeStyle: 'medium'}) : undefined}
            />
            <div className="grid gap-4 lg:grid-cols-2">
                <Panel id="mail-config" title={t('adminInfra.email.config')} icon={Mail}>
                    <Facts
                        rows={[
                            [t('adminInfra.email.enabled'), yesNo(data.enabled), !data.enabled],
                            [t('adminInfra.email.hostConfigured'), yesNo(data.hostConfigured), !data.hostConfigured],
                            [t('adminInfra.email.usernameConfigured'), yesNo(data.usernameConfigured)],
                            [t('adminInfra.email.port'), data.port ?? '—'],
                            [t('adminInfra.email.from'), data.fromAddress],
                        ]}
                    />
                </Panel>
                <Panel
                    id="mail-connection"
                    title={t('adminInfra.email.connectionTitle')}
                    icon={Plug}
                    tone={tone}
                    badge={t(`adminInfra.email.connectionStatus.${data.connection.status}`)}
                >
                    <Facts
                        rows={[
                            [
                                t('adminInfra.email.lastProbe'),
                                data.connection.checkedAt
                                    ? formatDate(data.connection.checkedAt, {dateStyle: 'medium', timeStyle: 'medium'})
                                    : '—',
                            ],
                            [t('adminInfra.common.error'), data.connection.errorClass ?? '—', !!data.connection.errorClass],
                        ]}
                    />
                </Panel>
            </div>
            <TestEmail data={data}/>
        </>
    );
}

function TestEmail({data}: { data: EmailStatus }) {
    const {t, formatDate} = useI18n();
    const mutation = useSendTestEmail();
    const result = mutation.data;
    const disabled = !data.enabled || !data.testRecipient || mutation.isPending;

    return (
        <Panel id="mail-test" title={t('adminInfra.email.testTitle')} icon={Send}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <span className="text-slate-600">
                    {data.testRecipient
                        ? t('adminInfra.email.testRecipient', {email: data.testRecipient})
                        : t('adminInfra.email.noRecipient')}
                </span>
                <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={disabled}
                    isLoading={mutation.isPending}
                    loadingText={t('adminInfra.email.sending')}
                    leftIcon={<Send size={13} aria-hidden="true"/>}
                    onClick={() => mutation.mutate()}
                >
                    {t('adminInfra.email.send')}
                </Button>
            </div>
            {result && (
                <p role="status" className={cn('m-0 px-4 pb-3 text-xs font-medium', result.success ? 'text-success' : 'text-danger')}>
                    {result.success
                        ? t('adminInfra.email.testSent', {
                              email: result.recipient,
                              time: formatDate(result.attemptedAt, {timeStyle: 'medium'}),
                          })
                        : t('adminInfra.email.testFailed', {error: result.errorClass ?? '—'})}
                </p>
            )}
            {mutation.error && (
                <div className="px-4 pb-3">
                    <ErrorNotice error={mutation.error}/>
                </div>
            )}
        </Panel>
    );
}
