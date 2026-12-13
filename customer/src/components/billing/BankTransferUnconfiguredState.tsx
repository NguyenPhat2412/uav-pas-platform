'use client';

import {Landmark, MessageCircleMore, Settings} from 'lucide-react';
import {Badge, Button} from '@/components/ui';
import {openPublicSupportWidget} from '@/hooks/usePublicSupport';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import type {Invoice} from '@/types/customer';
import {buildInvoiceSupportPrompt} from '@/utils/invoice-print';
import {resolvePortalHref} from '@/utils/auth-entry';

export interface BankTransferUnconfiguredStateProps {
    invoiceId: number;
    invoice?: Invoice | null;
    onClose: () => void;
}

export function BankTransferUnconfiguredState({
    invoiceId,
    invoice,
    onClose,
}: BankTransferUnconfiguredStateProps) {
    const {t, formatCurrency} = useI18n();
    const {user} = useAuth();
    const isAdmin = user?.role === 'ROLE_ADMIN';
    const invoiceCode = invoice?.code ?? `#${invoiceId}`;
    const formattedAmount = invoice ? formatCurrency(invoice.amount) : 'theo hóa đơn';

    const handleContactAdmin = () => {
        const prompt = buildInvoiceSupportPrompt(invoiceCode, formattedAmount, false);
        onClose();
        openPublicSupportWidget({
            topic: 'PRICING_PLAN',
            prompt,
        });
    };

    return (
        <div className="flex flex-col items-start gap-4 p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-uav-red-light text-primary ring-1 ring-primary/20">
                    <Landmark size={20} aria-hidden="true" />
                </span>
                <div>
                    <Badge variant="outline" className="border-slate-300 bg-slate-50 font-semibold text-slate-800 normal-case tracking-normal">
                        {invoiceCode}
                    </Badge>
                </div>
                {invoice && (
                    <strong className="text-base font-extrabold tabular-nums text-slate-900">
                        {formattedAmount}
                    </strong>
                )}
            </div>

            <h3 className="m-0 text-base font-bold text-slate-900">
                {t('payment.notConfiguredTitle')}
            </h3>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<MessageCircleMore size={15} aria-hidden="true" />}
                    onClick={handleContactAdmin}
                >
                    {t('payment.contactAdminReconcile')}
                </Button>
                {isAdmin && (
                    <a
                        href={resolvePortalHref('/admin/billing/plans')}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-control border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                        <Settings size={14} aria-hidden="true" />
                        Cấu hình VietQR
                    </a>
                )}
                <Button type="button" variant="outline" size="sm" onClick={onClose}>
                    {t('payment.close')}
                </Button>
            </div>
        </div>
    );
}
