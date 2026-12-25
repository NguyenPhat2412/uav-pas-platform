'use client';

import {useState} from 'react';
import {Pencil, Plus, UserCheck} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {
    ModalDialog,
    OptionalMark,
    RequiredMark,
    SystemTable,
    SystemTableBody,
    SystemTableHead,
    SystemTableRow,
    SystemTableTd,
    SystemTableTh,
} from '@/components/ui';
import {extractActionableError} from '@/forms/marketplace-forms';
import {useProviderPilotActions, useProviderPilots} from '@/hooks/useMarketplace';
import {expiryState} from '@/lib/credential-expiry';
import {useAuth} from '@/providers/AuthContext';
import type {PilotLicenseClass, ProviderPilot} from '@/types/marketplace.types';

const INPUT_CLASS = 'h-10 w-full rounded-control border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-primary';
const LABEL_CLASS = 'grid gap-1 text-xs font-bold text-slate-700';
const EMPTY_FORM = {fullName: '', phone: '', email: '', licenseNumber: '', licenseClass: '', licenseExpiresOn: ''};
const EXPIRY_LABEL = {EXPIRED: 'Hết hạn', SOON: 'Sắp hết hạn', OK: 'Hạn đến'} as const;

function LicenseCell({pilot}: {pilot: ProviderPilot}) {
    const expiry = expiryState(pilot.licenseExpiresOn);
    if (!pilot.licenseClass || !expiry) {
        return <span className="font-semibold text-danger">Thiếu hạng hoặc ngày hết hạn, chưa được bay</span>;
    }
    return (
        <span className={expiry === 'OK' ? 'text-slate-600' : 'font-semibold text-danger'}>
            Hạng {pilot.licenseClass} · {EXPIRY_LABEL[expiry]} {pilot.licenseExpiresOn!.split('-').reverse().join('/')}
        </span>
    );
}

/** The fleet's pilots; the backend only lets a licensed, in-date pilot be assigned to a flight. */
export function ProviderPilotsSection({enabled}: {enabled: boolean}) {
    const {user} = useAuth();
    const pilots = useProviderPilots(enabled).data ?? [];
    const {createPilot, updatePilot} = useProviderPilotActions();
    const [editing, setEditing] = useState<ProviderPilot | 'new' | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [errorMsg, setErrorMsg] = useState('');
    const saving = createPilot.isPending || updatePilot.isPending;
    const set = (key: keyof typeof EMPTY_FORM, value: string) => setForm(prev => ({...prev, [key]: value}));

    const open = (pilot: ProviderPilot | 'new') => {
        setErrorMsg('');
        setEditing(pilot);
        setForm(pilot === 'new' ? EMPTY_FORM : {
            fullName: pilot.fullName,
            phone: pilot.phone ?? '',
            email: pilot.email ?? '',
            licenseNumber: pilot.licenseNumber ?? '',
            licenseClass: pilot.licenseClass ?? '',
            licenseExpiresOn: pilot.licenseExpiresOn ?? '',
        });
    };

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (saving || !editing) return;
        setErrorMsg('');
        const payload = {
            fullName: form.fullName.trim(),
            phone: form.phone.trim() || undefined,
            email: form.email.trim() || undefined,
            licenseNumber: form.licenseNumber.trim(),
            licenseClass: form.licenseClass as PilotLicenseClass,
            licenseExpiresOn: form.licenseExpiresOn,
        };
        try {
            if (editing === 'new') await createPilot.mutateAsync(payload);
            else await updatePilot.mutateAsync({id: editing.id, payload});
            setEditing(null);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể lưu phi công. Vui lòng thử lại.'));
        }
    };

    return (
        <section className="overflow-hidden rounded-panel border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <UserCheck size={16} className="text-primary" aria-hidden="true"/>
                    Phi công ({pilots.length})
                </h2>
                <Button type="button" onClick={() => open('new')} aria-label="Thêm phi công" title="Thêm phi công" className="h-8 w-8 p-0">
                    <Plus size={15} aria-hidden="true"/>
                </Button>
            </div>

            {pilots.length === 0 ? (
                <p className="m-0 p-4 text-xs text-slate-500">Chưa có phi công nào. Nếu bạn tự bay, hãy thêm chính mình.</p>
            ) : (
                <SystemTable label="Phi công" minWidthClass="min-w-[40rem]" className="rounded-none border-0">
                    <SystemTableHead>
                        <tr>
                            <SystemTableTh>Họ tên</SystemTableTh>
                            <SystemTableTh>Số giấy phép</SystemTableTh>
                            <SystemTableTh>Hạng và thời hạn</SystemTableTh>
                            <SystemTableTh align="right">Thao tác</SystemTableTh>
                        </tr>
                    </SystemTableHead>
                    <SystemTableBody>
                        {pilots.map(pilot => (
                            <SystemTableRow key={pilot.id}>
                                <SystemTableTd className="font-bold text-slate-900">{pilot.fullName}</SystemTableTd>
                                <SystemTableTd className="font-mono text-slate-600">{pilot.licenseNumber || '—'}</SystemTableTd>
                                <SystemTableTd><LicenseCell pilot={pilot}/></SystemTableTd>
                                <SystemTableTd align="right">
                                    <Button type="button" variant="secondary" onClick={() => open(pilot)} aria-label={`Sửa phi công ${pilot.fullName}`} title="Sửa" className="h-8 w-8 p-0">
                                        <Pencil size={14} aria-hidden="true"/>
                                    </Button>
                                </SystemTableTd>
                            </SystemTableRow>
                        ))}
                    </SystemTableBody>
                </SystemTable>
            )}

            <ModalDialog
                open={editing !== null}
                onClose={() => { if (!saving) setEditing(null); }}
                title={editing === 'new' ? 'Thêm phi công' : 'Sửa phi công'}
                maxWidth="sm"
            >
                <form onSubmit={save} className="space-y-3.5">
                    {errorMsg && <div className="rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-danger" role="alert">{errorMsg}</div>}
                    <label className={LABEL_CLASS}>
                        <span>Họ và tên<RequiredMark/></span>
                        <input required maxLength={160} className={INPUT_CLASS} value={form.fullName} onChange={e => set('fullName', e.target.value)}/>
                    </label>
                    <div className="grid gap-1">
                        <label className={LABEL_CLASS}>
                            <span>Email tài khoản<OptionalMark/></span>
                            <input type="email" disabled={editing !== 'new'} aria-describedby="pilot-email-hint" className={INPUT_CLASS} value={form.email} onChange={e => set('email', e.target.value)}/>
                        </label>
                        {editing === 'new' && (
                            <p id="pilot-email-hint" className="m-0 text-xs text-slate-500">
                                Bạn tự bay?{' '}
                                <button
                                    type="button"
                                    className="cursor-pointer font-semibold text-primary underline"
                                    onClick={() => setForm(prev => ({...prev, fullName: prev.fullName || user?.fullName || '', email: user?.email ?? ''}))}
                                >
                                    Dùng tài khoản của tôi
                                </button>
                            </p>
                        )}
                    </div>
                    <label className={LABEL_CLASS}>
                        <span>Số điện thoại<OptionalMark/></span>
                        <input maxLength={30} className={INPUT_CLASS} value={form.phone} onChange={e => set('phone', e.target.value)}/>
                    </label>
                    <label className={LABEL_CLASS}>
                        <span>Số giấy phép điều khiển UAV<RequiredMark/></span>
                        <input required maxLength={80} className={INPUT_CLASS} value={form.licenseNumber} onChange={e => set('licenseNumber', e.target.value)}/>
                    </label>
                    <label className={LABEL_CLASS}>
                        <span>Hạng giấy phép<RequiredMark/></span>
                        <select required className={INPUT_CLASS} value={form.licenseClass} onChange={e => set('licenseClass', e.target.value)}>
                            <option value="">Chọn hạng</option>
                            <option value="A">Hạng A: UAV dưới 2 kg, trong tầm nhìn</option>
                            <option value="B">Hạng B: UAV từ 2 kg, ngoài tầm nhìn hoặc bay lập trình sẵn</option>
                        </select>
                    </label>
                    <label className={LABEL_CLASS}>
                        <span>Ngày hết hạn giấy phép<RequiredMark/></span>
                        <input required type="date" className={INPUT_CLASS} value={form.licenseExpiresOn} onChange={e => set('licenseExpiresOn', e.target.value)}/>
                    </label>
                    <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
                        <Button type="button" variant="secondary" disabled={saving} onClick={() => setEditing(null)}>Huỷ</Button>
                        <Button type="submit" disabled={saving}>Lưu phi công</Button>
                    </div>
                </form>
            </ModalDialog>
        </section>
    );
}
