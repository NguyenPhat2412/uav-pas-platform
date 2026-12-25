'use client';

import {useState} from 'react';
import Link from 'next/link';
import {Cpu, Pencil, Plane, Plus} from 'lucide-react';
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
import {ProviderPilotsSection} from '@/components/marketplace/provider/ProviderPilotsSection';
import {ProviderStudioShell} from '@/components/marketplace/provider/ProviderStudioShell';
import {useMyProviderFleet, useMyProviderProfile, useProviderFleetActions} from '@/hooks/useMarketplace';
import {EQUIPMENT_CATEGORY_OPTIONS, extractActionableError, initialEquipmentForm, initialUavForm} from '@/forms/marketplace-forms';
import {displayLabel} from '@/lib/presentation';
import type {ProviderEquipmentCategory, ProviderUav} from '@/types/marketplace.types';

const INPUT_CLASS = 'h-10 w-full rounded-control border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-primary';

export default function ProviderFleetView() {
    const profileQuery = useMyProviderProfile();
    const profile = profileQuery.data;
    const fleetQuery = useMyProviderFleet(Boolean(profile));
    const {registerUav, updateUav, registerEquipment} = useProviderFleetActions();

    const [modalMode, setModalMode] = useState<'uav' | 'equipment' | null>(null);
    const [uavForm, setUavForm] = useState(initialUavForm);
    const [editingUavId, setEditingUavId] = useState<number | null>(null);
    const savingUav = registerUav.isPending || updateUav.isPending;
    const [eqForm, setEqForm] = useState(initialEquipmentForm);
    const [errorMsg, setErrorMsg] = useState('');

    const uavs = fleetQuery.data?.uavs ?? [];
    const equipment = fleetQuery.data?.equipment ?? [];

    const openModal = (mode: 'uav' | 'equipment') => {
        setErrorMsg('');
        setEditingUavId(null);
        if (mode === 'uav') setUavForm(initialUavForm());
        setModalMode(mode);
    };

    const openUavEditor = (uav: ProviderUav) => {
        setErrorMsg('');
        setEditingUavId(uav.id);
        setUavForm({
            model: uav.model,
            serialNumber: uav.serialNumber,
            manufacturer: uav.manufacturer,
            registrationNumber: uav.registrationNumber ?? '',
            maxTakeoffWeightKg: uav.maxTakeoffWeightKg ?? null,
        });
        setModalMode('uav');
    };

    const handleSaveUav = async (e: React.FormEvent) => {
        e.preventDefault();
        if (savingUav) return;
        setErrorMsg('');
        if (!uavForm.model.trim() || !uavForm.serialNumber.trim() || !uavForm.registrationNumber.trim() || !uavForm.maxTakeoffWeightKg) {
            setErrorMsg('Vui lòng nhập đầy đủ Model, Số Serial, Số đăng ký và Trọng lượng của tàu bay UAV.');
            return;
        }
        try {
            const payload = {
                model: uavForm.model.trim(),
                serialNumber: uavForm.serialNumber.trim(),
                manufacturer: uavForm.manufacturer.trim() || 'DJI Enterprise',
                registrationNumber: uavForm.registrationNumber.trim(),
                maxTakeoffWeightKg: uavForm.maxTakeoffWeightKg,
            };
            if (editingUavId != null) await updateUav.mutateAsync({id: editingUavId, payload});
            else await registerUav.mutateAsync(payload);
            setUavForm(initialUavForm());
            setModalMode(null);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể lưu tàu bay UAV (kiểm tra trùng số Serial).'));
        }
    };

    const handleCreateEquipment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (registerEquipment.isPending) return;
        setErrorMsg('');
        if (!eqForm.name.trim()) {
            setErrorMsg('Vui lòng nhập tên cảm biến hoặc phụ kiện.');
            return;
        }
        try {
            await registerEquipment.mutateAsync({
                ...eqForm,
                name: eqForm.name.trim(),
                serialNumber: eqForm.serialNumber?.trim() || undefined,
            });
            setEqForm(initialEquipmentForm());
            setModalMode(null);
        } catch (err) {
            setErrorMsg(extractActionableError(err, 'Không thể đăng ký thiết bị hoặc cảm biến.'));
        }
    };

    return (
        <ProviderStudioShell title="Đội bay UAV & Thiết bị chuyên dụng của Đối tác">
            {profileQuery.isError ? (
                <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-panel border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-danger" role="alert">
                    <span>{extractActionableError(profileQuery.error, 'Không thể tải dữ liệu đội bay đối tác.')}</span>
                    <Button type="button" variant="secondary" onClick={() => void profileQuery.refetch()}>Thử lại</Button>
                </div>
            ) : !profileQuery.isLoading && !profile ? (
                <div className="rounded-panel border border-border bg-surface-container-low p-6 text-center" role="status">
                    <p className="m-0 text-sm font-bold text-slate-900">Chưa khởi tạo Hồ sơ Đối tác</p>
                    <Link href="/customer/provider/onboarding" className="mt-3 inline-flex h-9 items-center justify-center rounded-control bg-primary px-4 text-xs font-bold text-primary-foreground">
                        Đăng ký Đối tác →
                    </Link>
                </div>
            ) : (
                <div className="mx-auto max-w-6xl space-y-6">
                    <ProviderPilotsSection enabled={Boolean(profile)}/>
                    <div className="grid grid-cols-1 gap-5">
                        <section className="overflow-hidden rounded-panel border border-slate-200 bg-white">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                                <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-slate-900">
                                    <Plane size={16} className="text-primary" aria-hidden="true"/>
                                    Tàu bay UAV ({uavs.length})
                                </h2>
                                <Button type="button" onClick={() => openModal('uav')} aria-label="Thêm tàu bay" title="Thêm tàu bay" className="h-8 w-8 p-0">
                                    <Plus size={15} aria-hidden="true"/>
                                </Button>
                            </div>

                            {uavs.length === 0 ? (
                                <p className="m-0 p-4 text-xs text-slate-500">Chưa có tàu bay UAV nào được đăng ký.</p>
                            ) : (
                                <SystemTable
                                    label="Tàu bay UAV"
                                    maxHeightClass="max-h-[calc(100dvh-16.25rem)]"
                                    className="rounded-none border-0"
                                >
                                    <SystemTableHead>
                                        <tr>
                                            <SystemTableTh>Model</SystemTableTh>
                                            <SystemTableTh>Số Serial</SystemTableTh>
                                            <SystemTableTh>Hãng</SystemTableTh>
                                            <SystemTableTh>Số đăng ký</SystemTableTh>
                                            <SystemTableTh>Trạng thái</SystemTableTh>
                                            <SystemTableTh align="right">Thao tác</SystemTableTh>
                                        </tr>
                                    </SystemTableHead>
                                    <SystemTableBody>
                                        {uavs.map(uav => (
                                            <SystemTableRow key={uav.id}>
                                                <SystemTableTd className="font-bold text-slate-900">{uav.model}</SystemTableTd>
                                                <SystemTableTd className="font-mono text-slate-600">{uav.serialNumber}</SystemTableTd>
                                                <SystemTableTd className="text-slate-500">{uav.manufacturer}</SystemTableTd>
                                                <SystemTableTd className={uav.registrationNumber && uav.maxTakeoffWeightKg != null ? 'text-slate-600' : 'font-semibold text-danger'}>
                                                    {uav.registrationNumber && uav.maxTakeoffWeightKg != null
                                                        ? `${uav.registrationNumber} · ${uav.maxTakeoffWeightKg} kg`
                                                        : 'Thiếu số đăng ký hoặc trọng lượng, chưa được bay'}
                                                </SystemTableTd>
                                                <SystemTableTd>
                                                    <span className="rounded-badge border border-slate-200 bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-bold text-slate-800">{displayLabel(uav.status)}</span>
                                                </SystemTableTd>
                                                <SystemTableTd align="right">
                                                    <Button type="button" variant="secondary" onClick={() => openUavEditor(uav)} aria-label={`Sửa ${uav.serialNumber}`} title="Sửa" className="h-8 w-8 p-0">
                                                        <Pencil size={14} aria-hidden="true"/>
                                                    </Button>
                                                </SystemTableTd>
                                            </SystemTableRow>
                                        ))}
                                    </SystemTableBody>
                                </SystemTable>
                            )}
                        </section>

                        <section className="overflow-hidden rounded-panel border border-slate-200 bg-white">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
                                <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-slate-900">
                                    <Cpu size={16} className="text-slate-700" aria-hidden="true"/>
                                    Cảm biến & Thiết bị ({equipment.length})
                                </h2>
                                <Button type="button" variant="secondary" onClick={() => openModal('equipment')} aria-label="Thêm thiết bị" title="Thêm thiết bị" className="h-8 w-8 p-0">
                                    <Plus size={15} aria-hidden="true"/>
                                </Button>
                            </div>

                            {equipment.length === 0 ? (
                                <p className="m-0 p-4 text-xs text-slate-500">Chưa có thiết bị hoặc phụ kiện nào.</p>
                            ) : (
                                <SystemTable
                                    label="Cảm biến & Thiết bị"
                                    maxHeightClass="max-h-[calc(100dvh-16.25rem)]"
                                    className="rounded-none border-0"
                                >
                                    <SystemTableHead>
                                        <tr>
                                            <SystemTableTh>Thiết bị</SystemTableTh>
                                            <SystemTableTh>Nhóm</SystemTableTh>
                                            <SystemTableTh align="right">Khả dụng</SystemTableTh>
                                        </tr>
                                    </SystemTableHead>
                                    <SystemTableBody>
                                        {equipment.map(eq => (
                                            <SystemTableRow key={eq.id}>
                                                <SystemTableTd className="font-bold text-slate-900">{eq.name}</SystemTableTd>
                                                <SystemTableTd className="text-slate-500">{EQUIPMENT_CATEGORY_OPTIONS.find(c => c.value === eq.type)?.label ?? eq.type}</SystemTableTd>
                                                <SystemTableTd align="right" className="font-semibold tabular-nums">{eq.availableQuantity}/{eq.quantity}</SystemTableTd>
                                            </SystemTableRow>
                                        ))}
                                    </SystemTableBody>
                                </SystemTable>
                            )}
                        </section>
                    </div>

                    <ModalDialog
                        open={modalMode === 'uav'}
                        onClose={() => { if (!savingUav) setModalMode(null); }}
                        title={editingUavId != null ? 'Sửa tàu bay UAV' : 'Thêm tàu bay UAV'}
                        maxWidth="sm"
                    >
                        <form onSubmit={handleSaveUav} className="space-y-3.5">
                            {errorMsg && <div className="rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-danger" role="alert">{errorMsg}</div>}
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Model tàu bay<RequiredMark/></span>
                                <input required aria-label="Model tàu bay UAV" className={INPUT_CLASS} value={uavForm.model} onChange={e => setUavForm(s => ({...s, model: e.target.value}))} placeholder="VD: Matrice 350"/>
                            </label>
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Số Serial<RequiredMark/></span>
                                <input required aria-label="Số Serial tàu bay UAV" className={INPUT_CLASS} value={uavForm.serialNumber} onChange={e => setUavForm(s => ({...s, serialNumber: e.target.value}))} placeholder="Số Serial"/>
                            </label>
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Hãng sản xuất<RequiredMark/></span>
                                <input required aria-label="Hãng sản xuất UAV" className={INPUT_CLASS} value={uavForm.manufacturer} onChange={e => setUavForm(s => ({...s, manufacturer: e.target.value}))} placeholder="Hãng SX"/>
                            </label>
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Số đăng ký<RequiredMark/></span>
                                <input required maxLength={40} aria-label="Số đăng ký tàu bay UAV" className={INPUT_CLASS} value={uavForm.registrationNumber} onChange={e => setUavForm(s => ({...s, registrationNumber: e.target.value}))} placeholder="Theo giấy chứng nhận đăng ký"/>
                            </label>
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Trọng lượng cất cánh tối đa (kg)<RequiredMark/></span>
                                <input required type="number" min="0.001" step="0.001" aria-label="Trọng lượng cất cánh tối đa (kg)" className={INPUT_CLASS} value={uavForm.maxTakeoffWeightKg ?? ''} onChange={e => setUavForm(s => ({...s, maxTakeoffWeightKg: e.target.value ? Number(e.target.value) : null}))}/>
                            </label>
                            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
                                <Button type="button" variant="secondary" disabled={savingUav} onClick={() => setModalMode(null)}>Huỷ</Button>
                                <Button type="submit" disabled={savingUav} aria-label="Lưu tàu bay UAV">Lưu tàu bay</Button>
                            </div>
                        </form>
                    </ModalDialog>

                    <ModalDialog
                        open={modalMode === 'equipment'}
                        onClose={() => { if (!registerEquipment.isPending) setModalMode(null); }}
                        title="Thêm cảm biến & thiết bị"
                        maxWidth="sm"
                    >
                        <form onSubmit={handleCreateEquipment} className="space-y-3.5">
                            {errorMsg && <div className="rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-danger" role="alert">{errorMsg}</div>}
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Tên cảm biến / phụ kiện<RequiredMark/></span>
                                <input required aria-label="Tên cảm biến hoặc phụ kiện" className={INPUT_CLASS} value={eqForm.name} onChange={e => setEqForm(s => ({...s, name: e.target.value}))} placeholder="VD: Zenmuse L2 LiDAR"/>
                            </label>
                            <label className="grid gap-1 text-xs font-bold text-slate-700">
                                <span>Nhóm thiết bị<RequiredMark/></span>
                                <select aria-label="Nhóm thiết bị" className={INPUT_CLASS} value={eqForm.type} onChange={e => setEqForm(s => ({...s, type: e.target.value as ProviderEquipmentCategory}))}>
                                    {EQUIPMENT_CATEGORY_OPTIONS.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    ))}
                                </select>
                            </label>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <label className="grid gap-1 text-xs font-bold text-slate-700">
                                    <span>Số Serial<OptionalMark/></span>
                                    <input aria-label="Số Serial thiết bị" className={INPUT_CLASS} value={eqForm.serialNumber ?? ''} onChange={e => setEqForm(s => ({...s, serialNumber: e.target.value}))} placeholder="Số Serial"/>
                                </label>
                                <label className="grid gap-1 text-xs font-bold text-slate-700">
                                    <span>Số lượng<RequiredMark/></span>
                                    <input type="number" min={1} aria-label="Số lượng thiết bị" className={INPUT_CLASS} value={eqForm.quantity} onChange={e => setEqForm(s => ({...s, quantity: Number(e.target.value)}))} placeholder="Số lượng"/>
                                </label>
                            </div>
                            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
                                <Button type="button" variant="secondary" disabled={registerEquipment.isPending} onClick={() => setModalMode(null)}>Huỷ</Button>
                                <Button type="submit" disabled={registerEquipment.isPending} aria-label="Thêm thiết bị hoặc cảm biến">Lưu thiết bị</Button>
                            </div>
                        </form>
                    </ModalDialog>
                </div>
            )}
        </ProviderStudioShell>
    );
}
