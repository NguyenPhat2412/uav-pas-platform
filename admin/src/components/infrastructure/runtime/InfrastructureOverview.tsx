'use client';

import Link from 'next/link';
import {Activity, Archive, ArrowRight, Database, HardDrive, Mail, Rocket, Terminal} from 'lucide-react';
import {useI18n} from '@/providers/I18nContext';
import {backupTone} from './BackupsPanel';
import {tlsTone} from './DeploymentPanel';
import {Panel, toneDotClass, type Tone} from './InfraUi';
import {cn} from '@/lib/utils';
import {useBackupStatus, useDeploymentInfo, useEmailStatus} from '@/hooks/useInfrastructure';

const runbook = ['restart', 'logs', 'restore', 'certbot', 'secrets', 'uptime'] as const;

export function InfrastructureOverview() {
    const {t} = useI18n();
    // Only the cheap, local checks load here; storage listing and DB stats load on their own pages.
    const deployment = useDeploymentInfo();
    const backups = useBackupStatus();
    const email = useEmailStatus();

    const cards: { key: string; href: string; icon: typeof Rocket; tone?: Tone; summary?: string }[] = [
        {
            key: 'deployment', href: '/admin/infrastructure/deployment', icon: Rocket,
            tone: deployment.data ? tlsTone(deployment.data.tls) : undefined,
            summary: deployment.data && t('adminInfra.overview.deploymentSummary', {
                version: deployment.data.version, commit: deployment.data.gitCommit,
                tls: t(`adminInfra.tls.status.${deployment.data.tls.status}`),
            }),
        },
        {
            key: 'backups', href: '/admin/infrastructure/backups', icon: Archive,
            tone: backups.data ? backupTone[backups.data.status] : undefined,
            summary: backups.data && t(`adminInfra.backups.status.${backups.data.status}`),
        },
        {key: 'storage', href: '/admin/infrastructure/storage', icon: HardDrive},
        {key: 'database', href: '/admin/infrastructure/database', icon: Database},
        {
            key: 'email', href: '/admin/infrastructure/email', icon: Mail,
            tone: email.data ? (email.data.enabled ? ({UP: 'good', DOWN: 'bad', DISABLED: 'off', UNKNOWN: 'neutral'} as const)[email.data.connection.status] : 'off') : undefined,
            summary: email.data && t(`adminInfra.email.connection.${email.data.enabled ? email.data.connection.status : 'DISABLED'}`),
        },
        {key: 'health', href: '/admin/system-health', icon: Activity},
    ];

    return (
        <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {cards.map(card => {
                    const Icon = card.icon;
                    return (
                        <Link
                            key={card.key}
                            href={card.href}
                            className="group flex items-center gap-3 rounded-panel border border-border bg-card px-4 py-3.5 transition-colors hover:border-slate-300 hover:bg-slate-50/70"
                        >
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-slate-100 text-slate-600 transition-colors group-hover:bg-primary/10 group-hover:text-primary" aria-hidden="true">
                                <Icon size={17}/>
                            </span>
                            <span className="min-w-0 flex-1">
                                <strong className="flex items-center gap-2 text-[0.8125rem] font-semibold text-slate-900">
                                    <span className="truncate">{t(`adminInfra.nav.${card.key}`)}</span>
                                    {card.tone && <span className={cn('h-2 w-2 shrink-0 rounded-full', toneDotClass(card.tone))} aria-hidden="true"/>}
                                </strong>
                                {card.summary && <span className="mt-0.5 block truncate text-xs text-slate-500">{card.summary}</span>}
                            </span>
                            <ArrowRight size={15} className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700" aria-hidden="true"/>
                        </Link>
                    );
                })}
            </div>

            <Panel id="runbook" title={t('adminInfra.overview.runbookTitle')} icon={Terminal}>
                <ul className="m-0 divide-y divide-slate-100 px-4">
                    {runbook.map(item => (
                        <li key={item} className="grid gap-1 py-2 text-xs sm:grid-cols-[12.5rem_minmax(0,1fr)]">
                            <strong className="font-semibold text-slate-800">{t(`adminInfra.overview.runbook.${item}.title`)}</strong>
                            <span className="text-slate-500">{t(`adminInfra.overview.runbook.${item}.how`)}</span>
                        </li>
                    ))}
                </ul>
            </Panel>
        </div>
    );
}
