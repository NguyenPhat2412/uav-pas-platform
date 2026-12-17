'use client';

import {useEffect, useState, type FormEvent} from 'react';
import QRCode from 'qrcode';
import {CheckCircle2, Copy, KeyRound, Landmark, QrCode, Save, ShieldAlert, Webhook} from 'lucide-react';
import {ErrorNotice, QueryState} from '@/components/data/WorkspaceState';
import {Badge, Button, Input, Select} from '@/components/ui';
import {
    canSubmitPaymentGateway,
    generateWebhookApiKey,
    NAPAS_BANK_PRESETS,
    paymentGatewayDraftFromConfig,
    toPaymentGatewayPayload,
    validatePaymentGatewayDraft,
    type PaymentGatewayDraft,
} from '@/forms/payment-gateway-form';
import {usePaymentGatewayConfig, useUpdatePaymentGatewayConfig} from '@/hooks/useBillingAdmin';
import {useAuth} from '@/providers/AuthContext';
import {toast} from '@/providers/ToastContext';
import type {PaymentGatewayConfig} from '@/types/billing-admin.types';

export function PaymentGatewaySettingsSection({onSaved}: { onSaved?: () => void } = {}) {
    const {can, permissionsReady} = useAuth();
    const query = usePaymentGatewayConfig();
    if (!permissionsReady || !can('USER_MANAGE')) return null;

    return (
        <QueryState query={query}>
            {query.data && (
                <GatewayForm
                    key={`${query.data.bankBin}-${query.data.accountNumber}-${query.data.accountName}-${query.data.vatRate}-${query.data.providerEnabled}-${query.data.secretConfigured}`}
                    config={query.data}
                    onSaved={onSaved}
                />
            )}
        </QueryState>
    );
}

function GatewayForm({config, onSaved}: { config: PaymentGatewayConfig; onSaved?: () => void }) {
    const [draft, setDraft] = useState<PaymentGatewayDraft>(() => paymentGatewayDraftFromConfig(config));
    const [qrState, setQrState] = useState<{ payload: string; url: string } | null>(null);
    const save = useUpdatePaymentGatewayConfig({
        onSuccess: () => {
            toast.success('Đã lưu cấu hình tài khoản nhận VietQR & thuế suất GTGT.');
            onSaved?.();
        },
    });

    const samplePayload = config.sampleQrPayload;
    useEffect(() => {
        if (!samplePayload) return;
        let active = true;
        void QRCode.toDataURL(samplePayload, {errorCorrectionLevel: 'M', margin: 1, width: 200})
            .then(url => active && setQrState({payload: samplePayload, url}))
            .catch(() => active && setQrState(null));
        return () => {
            active = false;
        };
    }, [samplePayload]);

    const qrDataUrl = samplePayload && qrState?.payload === samplePayload ? qrState.url : null;

    const errors = validatePaymentGatewayDraft(draft);
    const canSubmit = canSubmitPaymentGateway(draft);
    const matchedPreset = NAPAS_BANK_PRESETS.find(item => item.bin === draft.bankBin.trim());
    const anyBankFilled = Boolean(draft.bankBin.trim() || draft.accountNumber.trim() || draft.accountName.trim());

    const handlePresetSelect = (bin: string) => {
        if (!bin) return;
        const preset = NAPAS_BANK_PRESETS.find(item => item.bin === bin);
        if (preset) {
            setDraft(prev => ({...prev, bankBin: preset.bin, bankName: preset.shortName}));
        }
    };

    const copyText = async (text: string, label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success(`Đã sao chép ${label}.`);
        } catch {
            toast.error('Không thể sao chép vào bộ nhớ tạm.');
        }
    };

    const copyEndpoint = (path: string, label: string) => {
        const origin = typeof window !== 'undefined'
            ? (process.env.NEXT_PUBLIC_API_URL || window.location.origin).replace(/\/+$/, '')
            : 'http://localhost:8080';
        return copyText(`${origin}${path}`, `URL ${label}`);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!canSubmit || save.isPending) return;
        save.mutate(toPaymentGatewayPayload(draft));
    };

    return (
        <form noValidate onSubmit={handleSubmit} aria-labelledby="payment-gateway-title"
              className="flex flex-col gap-4 rounded-panel border border-border bg-card p-4 sm:p-5">
            <header className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/70 pb-3">
                <h3 id="payment-gateway-title" className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Landmark size={16} className="text-primary" aria-hidden="true"/>
                    Thanh toán VietQR &amp; Webhook SePay
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={config.bankTransferConfigured ? 'success' : 'warning'} size="sm"
                           icon={config.bankTransferConfigured ? <CheckCircle2 size={12}/> : <ShieldAlert size={12}/>}>
                        {config.bankTransferConfigured ? 'VietQR sẵn sàng' : 'Chưa cấu hình'}
                    </Badge>
                    <Badge variant={config.webhookAutoReconcileReady ? 'success' : 'default'} size="sm"
                           icon={<Webhook size={12}/>}>
                        {config.webhookAutoReconcileReady ? 'SePay tự động' : 'Đối soát thủ công'}
                    </Badge>
                </div>
            </header>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_12.5rem]">
                <div className="flex flex-col gap-3.5">
                    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        <Select id="gateway-bank-preset" label="Ngân hàng NAPAS" optional
                                value={matchedPreset?.bin ?? ''}
                                onChange={e => handlePresetSelect(e.target.value)}>
                            <option value="">Chọn ngân hàng...</option>
                            {NAPAS_BANK_PRESETS.map(bank => (
                                <option key={bank.bin} value={bank.bin}>{bank.shortName} · {bank.bin}</option>
                            ))}
                        </Select>

                        <Input id="gateway-bank-bin" label="Mã BIN (6 số)" required={anyBankFilled} optional={!anyBankFilled}
                               placeholder="970436" maxLength={6} inputMode="numeric"
                               value={draft.bankBin} error={errors.bankBin}
                               onChange={e => setDraft(prev => ({...prev, bankBin: e.target.value.replace(/\D/g, '')}))}
                               className="font-mono"/>

                        <Input id="gateway-bank-name" label="Tên ngân hàng" optional
                               placeholder="Vietcombank" maxLength={120}
                               value={draft.bankName} error={errors.bankName}
                               onChange={e => setDraft(prev => ({...prev, bankName: e.target.value}))}/>

                        <Input id="gateway-account-number" label="Số tài khoản" required={anyBankFilled} optional={!anyBankFilled}
                               placeholder="0123456789" maxLength={19}
                               value={draft.accountNumber} error={errors.accountNumber}
                               onChange={e => setDraft(prev => ({...prev, accountNumber: e.target.value.replace(/\s+/g, '')}))}
                               className="font-mono"/>

                        <Input id="gateway-account-name" label="Chủ tài khoản" required={anyBankFilled} optional={!anyBankFilled}
                               placeholder="CONG TY UAV PAS" maxLength={120}
                               value={draft.accountName} error={errors.accountName}
                               onChange={e => setDraft(prev => ({...prev, accountName: e.target.value.toUpperCase()}))}
                               className="uppercase"/>

                        <Input id="gateway-vat-rate" label="VAT (%)" required
                               type="number" min={0} max={100} step={0.5} inputMode="decimal"
                               value={draft.vatPercent} error={errors.vatPercent}
                               onChange={e => setDraft(prev => ({...prev, vatPercent: e.target.value}))}
                               className="tabular-nums"/>
                    </div>

                    <div className="flex flex-col gap-3 rounded-control bg-slate-900/[0.03] p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-800">Tích hợp SePay Webhook (Đối soát tự động)</span>
                            <label htmlFor="gateway-provider-enabled" className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                                <input id="gateway-provider-enabled" type="checkbox"
                                       checked={Boolean(draft.providerEnabled)}
                                       onChange={e => setDraft(prev => ({...prev, providerEnabled: e.target.checked}))}
                                       className="h-4 w-4 accent-primary"/>
                                Bật đối soát tự động
                            </label>
                        </div>

                        <div className="flex max-w-xl items-end gap-2">
                            <div className="min-w-0 flex-1">
                                <Input id="gateway-ipn-secret" label="API Key xác thực SePay (≥ 32 ký tự)" optional
                                       placeholder={config.secretConfigured ? 'Đã lưu khóa bảo mật — để trống để giữ nguyên' : 'Nhập hoặc bấm tạo khóa rồi dán vào SePay'}
                                       maxLength={128} value={draft.ipnSecret ?? ''} error={errors.ipnSecret}
                                       onChange={e => setDraft(prev => ({...prev, ipnSecret: e.target.value}))}
                                       className="h-9 font-mono text-xs"/>
                            </div>
                            <Button type="button" variant="ghost" size="sm"
                                    onClick={() => setDraft(prev => ({...prev, ipnSecret: generateWebhookApiKey(), providerEnabled: true}))}
                                    aria-label="Tạo API Key ngẫu nhiên" title="Tạo API Key ngẫu nhiên"
                                    className="h-9 w-9 shrink-0 border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                                <KeyRound size={14}/>
                            </Button>
                            <Button type="button" variant="ghost" size="sm" disabled={!draft.ipnSecret?.trim()}
                                    onClick={() => draft.ipnSecret?.trim() && void copyText(draft.ipnSecret.trim(), 'API Key SePay')}
                                    aria-label="Sao chép API Key SePay" title="Sao chép API Key SePay"
                                    className="h-9 w-9 shrink-0 border-0 bg-transparent p-0 text-slate-500 hover:bg-slate-900/[0.05] hover:text-foreground">
                                <Copy size={14}/>
                            </Button>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                            <div className="flex items-center justify-between gap-2 rounded-control border border-slate-200 bg-white px-2.5 py-1.5">
                                <div className="min-w-0">
                                    <span className="block text-[0.6562rem] font-bold text-slate-500">SePay Banking Webhook</span>
                                    <code className="block truncate text-[0.7188rem] text-slate-800">{config.sepayWebhookPath}</code>
                                </div>
                                <Button type="button" variant="ghost" size="sm" onClick={() => void copyEndpoint(config.sepayWebhookPath, 'SePay Webhook')}
                                        aria-label="Sao chép URL SePay Webhook" className="h-7 w-7 shrink-0 p-0 text-slate-500 hover:text-primary">
                                    <Copy size={14}/>
                                </Button>
                            </div>
                            <div className="flex items-center justify-between gap-2 rounded-control border border-slate-200 bg-white px-2.5 py-1.5">
                                <div className="min-w-0">
                                    <span className="block text-[0.6562rem] font-bold text-slate-500">Payment Provider HMAC IPN</span>
                                    <code className="block truncate text-[0.7188rem] text-slate-800">{config.ipnWebhookPath}</code>
                                </div>
                                <Button type="button" variant="ghost" size="sm" onClick={() => void copyEndpoint(config.ipnWebhookPath, 'HMAC IPN')}
                                        aria-label="Sao chép URL HMAC IPN" className="h-7 w-7 shrink-0 p-0 text-slate-500 hover:text-primary">
                                    <Copy size={14}/>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col items-center justify-center gap-2 rounded-control bg-slate-900/[0.03] p-4 text-center">
                    {qrDataUrl ? (
                        // Generated VietQR data URL preview.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={qrDataUrl} alt="Mã VietQR mẫu" width={160} height={160} className="h-40 w-40 rounded-control border border-slate-200 bg-white p-2"/>
                    ) : (
                        <div className="flex h-40 w-40 flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-slate-300 bg-white p-3 text-slate-400">
                            <QrCode size={28}/>
                            <span className="text-[0.6875rem] leading-snug">Lưu BIN + Số TK + Chủ TK để xem trước mã VietQR</span>
                        </div>
                    )}
                    <span className="text-[0.6875rem] font-semibold text-slate-600">
                        {config.bankTransferConfigured ? `${config.bankName || config.bankBin} · ${config.accountNumber}` : 'Xem trước QR mẫu 100.000 ₫'}
                    </span>
                </div>
            </div>

            {save.error && <ErrorNotice error={save.error}/>}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <p className="m-0 text-xs text-slate-500">
                    Mọi thay đổi có hiệu lực ngay lập tức trên Cổng Khách hàng mà không cần khởi động lại máy chủ.
                </p>
                <Button type="submit" variant="primary" size="sm" isLoading={save.isPending} disabled={!canSubmit}
                        leftIcon={<Save size={14} aria-hidden="true"/>}>
                    Lưu cấu hình thanh toán
                </Button>
            </div>
        </form>
    );
}
