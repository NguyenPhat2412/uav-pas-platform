'use client';
import {Download, FileText, Film, Image as ImageIcon, Paperclip} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {useI18n} from '@/providers/I18nContext';
import {formatFileSize} from '@/lib/format';
import type {MissionMedia} from '@/types/customer';

// Handover results first, then raw flight data, documents and anything the customer supplied.
const GROUPS = [
    {key: 'OUTPUT', roles: ['OUTPUT']},
    {key: 'FLIGHT_DATA', roles: ['FLIGHT_DATA']},
    {key: 'DOCUMENT', roles: ['DOCUMENT']},
    {key: 'INPUT', roles: ['INPUT', 'OTHER']},
] as const;

function kind(contentType?: string) {
    if (contentType?.startsWith('image/')) return {icon: ImageIcon, key: 'image'};
    if (contentType?.startsWith('video/')) return {icon: Film, key: 'video'};
    if (contentType === 'application/pdf') return {icon: FileText, key: 'pdf'};
    return {icon: Paperclip, key: 'other'};
}

export function MissionFiles({items, downloading, onDownload}: {
    items: MissionMedia[];
    downloading: number | null;
    onDownload: (mediaId: number) => void;
}) {
    const {t, formatNumber, formatDate} = useI18n();
    const size = (bytes: number) => formatFileSize(bytes, formatNumber);
    const known: string[] = GROUPS.flatMap(group => [...group.roles]);
    const groups = GROUPS.map(group => ({
        ...group,
        // Unknown roles fall into the last group so nothing is hidden.
        files: items.filter(item => (group.roles as readonly string[]).includes(item.mediaRole)
            || (group.key === 'INPUT' && !known.includes(item.mediaRole))),
    })).filter(group => group.files.length);

    return <div className="grid gap-4">{groups.map(group => <section key={group.key} aria-labelledby={`files-${group.key}`}>
        <h3 id={`files-${group.key}`} className="m-0 mb-2 flex items-center justify-between text-sm font-bold text-foreground">
            {t(`files.groups.${group.key}`)}
            <span className="text-xs font-semibold text-muted">{t('missionDetail.fileCount', {count: group.files.length})}</span>
        </h3>
        <div className="max-h-[340px] overflow-auto rounded-control border border-border">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-border bg-slate-50 text-[11px] font-bold text-slate-500">
                    <tr>
                        <th className="px-3 py-2">{t('missions.titleColumn')}</th>
                        <th className="whitespace-nowrap px-3 py-2">{t('missions.time')}</th>
                        <th className="whitespace-nowrap px-3 py-2 text-right">{t('billingPage.actions')}</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {group.files.map(item => {
                        const type = kind(item.media.contentType);
                        const Icon = type.icon;
                        const dlLabel = downloading === item.media.id ? t('missionDetail.downloading') : t('missionDetail.download');
                        return <tr key={item.id} className="mission-file transition-colors hover:bg-slate-50">
                            <td className="max-w-[320px] px-3 py-2">
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="grid size-7 shrink-0 place-items-center rounded-control bg-background text-muted" aria-hidden="true"><Icon size={14}/></span>
                                    <div className="min-w-0">
                                        <span className="block truncate font-semibold text-foreground" title={item.media.originalName}>{item.media.originalName}</span>
                                        <span className="text-[11px] text-muted">{t(`files.kinds.${type.key}`)} · {size(item.media.size)}</span>
                                    </div>
                                </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-muted tabular-nums">
                                {item.createdAt ? formatDate(item.createdAt, {dateStyle: 'short'}) : '—'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-right">
                                <Button variant="secondary" disabled={downloading !== null}
                                        aria-label={dlLabel} title={dlLabel} className="h-8 w-8 p-0"
                                        onClick={() => onDownload(item.media.id)}>
                                    <Download size={14} aria-hidden="true"/>
                                </Button>
                            </td>
                        </tr>;
                    })}
                </tbody>
            </table>
        </div>
    </section>)}</div>;
}
