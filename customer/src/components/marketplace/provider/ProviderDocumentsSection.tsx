'use client';

import {useEffect, useRef, useState} from 'react';
import {
    AlertCircle,
    CheckCircle2,
    CircleDashed,
    Clock,
    ExternalLink,
    FileText,
    Image as ImageIcon,
    Loader2,
    MessageSquareWarning,
    Paperclip,
    Plus,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import {Button} from '@/components/customer/CustomerUi';
import {OptionalMark, RequiredMark} from '@/components/ui';
import {
    computeCustomerRequiredDocStats,
    CUSTOMER_PROVIDER_DOC_RULES,
} from '@/components/marketplace/provider/ProviderKycReadinessCard';
import {
    DOCUMENT_TYPE_OPTIONS,
    extractActionableError,
} from '@/forms/marketplace-forms';
import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
    ProviderProfile,
    ProviderType,
} from '@/types/marketplace.types';

const INPUT_CLASS =
    'h-10 w-full rounded-control border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-primary';

export function ProviderDocumentsSection({
    profile,
    providerType,
    isAdding,
    onUploadFile,
    onDiscardUpload,
    onGetDocumentDownloadUrl,
    onAddDocument,
    onDeleteDocument,
    onError,
}: {
    profile: ProviderProfile | null;
    providerType: ProviderType;
    isAdding: boolean;
    onUploadFile: (file: File) => Promise<{mediaId: number}>;
    onDiscardUpload?: (mediaId: number) => Promise<void> | void;
    onGetDocumentDownloadUrl: (id: number) => Promise<{mediaId: number; url: string}>;
    onAddDocument: (input: ProviderDocumentInput) => Promise<unknown>;
    onDeleteDocument: (id: number) => void;
    onError: (msg: string) => void;
}) {
    const [docForm, setDocForm] = useState<ProviderDocumentInput>({
        documentType: 'PILOT_CERTIFICATE',
        title: '',
        documentNumber: '',
        fileUrl: '',
    });
    const [uploadingFile, setUploadingFile] = useState(false);
    const [uploadedFile, setUploadedFile] = useState<{
        mediaId: number;
        name: string;
        previewUrl?: string;
    } | null>(null);
    const [freshUrls, setFreshUrls] = useState<Record<number, string>>({});
    const retriedThumbsRef = useRef<Set<number>>(new Set());
    const previewUrlRef = useRef<string | undefined>(undefined);
    const pendingMediaIdRef = useRef<number | null>(null);
    const onDiscardUploadRef = useRef(onDiscardUpload);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        onDiscardUploadRef.current = onDiscardUpload;
    }, [onDiscardUpload]);

    useEffect(() => {
        previewUrlRef.current = uploadedFile?.previewUrl;
    }, [uploadedFile?.previewUrl]);

    useEffect(() => {
        return () => {
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
            if (pendingMediaIdRef.current != null) {
                const orphanId = pendingMediaIdRef.current;
                pendingMediaIdRef.current = null;
                void Promise.resolve(onDiscardUploadRef.current?.(orphanId)).catch(() => undefined);
            }
        };
    }, []);

    const openDocument = async (doc: ProviderDocument, fallbackHref: string | null) => {
        if (!doc.mediaAssetId) {
            if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
            return;
        }
        try {
            const res = await onGetDocumentDownloadUrl(doc.id);
            if (res?.url && /^https?:\/\//i.test(res.url)) {
                setFreshUrls(prev => ({...prev, [doc.id]: res.url}));
                window.open(res.url, '_blank', 'noopener,noreferrer');
                return;
            }
        } catch (err) {
            onError(extractActionableError(err, 'Không thể tải liên kết giấy tờ mới.'));
            return;
        }
        if (fallbackHref) window.open(fallbackHref, '_blank', 'noopener,noreferrer');
    };

    const retryThumbOnce = async (doc: ProviderDocument) => {
        if (!doc.mediaAssetId || retriedThumbsRef.current.has(doc.id)) return;
        retriedThumbsRef.current.add(doc.id);
        try {
            const res = await onGetDocumentDownloadUrl(doc.id);
            if (res?.url && /^https?:\/\//i.test(res.url)) {
                setFreshUrls(prev => ({...prev, [doc.id]: res.url}));
            }
        } catch {
            // Retry at most once; leave fallback thumbnail untouched if refresh fails.
        }
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!allowed.includes(file.type)) {
            onError('Chỉ chấp nhận ảnh JPG/PNG/WebP hoặc tệp PDF (tối đa 25 MB).');
            return;
        }
        if (file.size > 25_000_000) {
            onError('Tệp vượt quá 25 MB. Vui lòng nén ảnh hoặc PDF trước khi tải lên.');
            return;
        }
        onError('');
        setUploadingFile(true);
        try {
            const {mediaId} = await onUploadFile(file);
            if (uploadedFile?.previewUrl) URL.revokeObjectURL(uploadedFile.previewUrl);
            if (pendingMediaIdRef.current != null && pendingMediaIdRef.current !== mediaId) {
                void Promise.resolve(onDiscardUpload?.(pendingMediaIdRef.current)).catch(() => undefined);
            }
            const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
            pendingMediaIdRef.current = mediaId;
            setUploadedFile({mediaId, name: file.name, previewUrl});
            setDocForm(s => ({
                ...s,
                title: s.title.trim() ? s.title : file.name.replace(/\.[^.]+$/, ''),
                mediaAssetId: mediaId,
            }));
        } catch (err) {
            onError(extractActionableError(err, 'Không thể tải tệp lên kho lưu trữ. Hãy lưu thông tin đối tác trước.'));
        } finally {
            setUploadingFile(false);
        }
    };

    const clearUploadedFile = (discardRemote = true) => {
        if (uploadedFile?.previewUrl) URL.revokeObjectURL(uploadedFile.previewUrl);
        const orphanId = pendingMediaIdRef.current;
        pendingMediaIdRef.current = null;
        if (discardRemote && orphanId != null) {
            void Promise.resolve(onDiscardUpload?.(orphanId)).catch(() => undefined);
        }
        setUploadedFile(null);
        setDocForm(s => ({...s, mediaAssetId: undefined}));
    };

    const documents = profile?.documents ?? [];
    const docsByType = new Map<ProviderDocumentType, ProviderDocument[]>();
    for (const doc of documents) {
        const list = docsByType.get(doc.documentType) ?? [];
        list.push(doc);
        docsByType.set(doc.documentType, list);
    }

    const reqStats = computeCustomerRequiredDocStats(providerType, documents);
    const visibleRules = CUSTOMER_PROVIDER_DOC_RULES.filter(rule => {
        const level = providerType === 'COMPANY' ? rule.company : rule.individual;
        return level !== 'NOT_APPLICABLE' || (docsByType.get(rule.code)?.length ?? 0) > 0;
    });

    const labelForType = (code: ProviderDocumentType) =>
        DOCUMENT_TYPE_OPTIONS.find(d => d.value === code)?.label ?? code;

    const submitDoc = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!docForm.title.trim()) return;
        const trimmedUrl = docForm.fileUrl?.trim() || undefined;
        if (trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
            onError('Đường dẫn tệp chứng chỉ (nếu nhập) phải bắt đầu bằng http:// hoặc https://.');
            return;
        }
        if (!uploadedFile?.mediaId && !trimmedUrl) {
            onError('Vui lòng chọn tải tệp ảnh/PDF lên kho lưu trữ hoặc nhập đường dẫn minh chứng https://...');
            return;
        }
        onError('');
        try {
            await onAddDocument({
                ...docForm,
                title: docForm.title.trim(),
                documentNumber: docForm.documentNumber?.trim() || undefined,
                fileUrl: trimmedUrl,
                mediaAssetId: uploadedFile?.mediaId,
            });
            clearUploadedFile(false);
            setDocForm({documentType: 'PILOT_CERTIFICATE', title: '', documentNumber: '', fileUrl: ''});
        } catch (err) {
            onError(extractActionableError(err, 'Không thể đính kèm hồ sơ. Hãy lưu thông tin đối tác trước.'));
        }
    };

    return (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 className="m-0 text-base font-extrabold text-slate-900">
                        3. Bộ Hồ sơ Pháp lý, Phép bay & Phụ lục Đối soát
                    </h2>
                    <p className="m-0 mt-0.5 text-xs text-slate-500">
                        Danh mục giấy tờ tự động điều chỉnh theo loại hình{' '}
                        <strong className="text-slate-700">
                            {providerType === 'COMPANY' ? 'Doanh nghiệp / Pháp nhân' : 'Phi công / Chuyên gia cá nhân'}
                        </strong>
                        . Nhấn chọn một mục còn thiếu để điền nhanh biểu mẫu tải lên.
                    </p>
                </div>
                <span
                    className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                        reqStats.uploaded >= reqStats.total
                            ? 'bg-slate-900 text-white'
                            : 'bg-amber-50 text-amber-800'
                    }`}
                >
                    Đã nộp {reqStats.uploaded}/{reqStats.total} mục bắt buộc
                </span>
            </div>

            {/* Mandatory Document Checklist */}
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
                {visibleRules.map(rule => {
                    const level = providerType === 'COMPANY' ? rule.company : rule.individual;
                    const isRequired = level === 'REQUIRED';
                    const matched = docsByType.get(rule.code) ?? [];
                    const latest = matched[0];
                    const hasApproved = matched.some(d => d.status === 'APPROVED');
                    const hasRejected = matched.some(d => d.status === 'REJECTED');
                    const rejectedNote = matched.find(d => d.status === 'REJECTED' && d.reviewerNote)?.reviewerNote;

                    const statusBadge = hasApproved ? (
                        <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                            Hợp lệ
                        </span>
                    ) : hasRejected ? (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-danger">
                            Cần bổ sung
                        </span>
                    ) : latest ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            Chờ thẩm định
                        </span>
                    ) : (
                        <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                            Chưa nộp
                        </span>
                    );

                    return (
                        <div
                            key={rule.code}
                            className={`flex flex-col justify-between gap-2 rounded-xl border bg-white p-3 text-xs ${
                                hasRejected
                                    ? 'border-rose-300'
                                    : !latest && isRequired
                                      ? 'border-amber-200'
                                      : 'border-slate-200'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 items-start gap-2">
                                    {hasApproved ? (
                                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-slate-900" aria-hidden="true"/>
                                    ) : hasRejected ? (
                                        <AlertCircle size={15} className="mt-0.5 shrink-0 text-danger" aria-hidden="true"/>
                                    ) : latest ? (
                                        <Clock size={15} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true"/>
                                    ) : (
                                        <CircleDashed
                                            size={15}
                                            className={`mt-0.5 shrink-0 ${isRequired ? 'text-amber-600' : 'text-slate-400'}`}
                                            aria-hidden="true"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <div className="font-bold text-slate-900 leading-snug">
                                            {labelForType(rule.code)}
                                        </div>
                                        <span
                                            className={`mt-0.5 inline-block text-[10px] font-bold ${
                                                isRequired ? 'text-rose-700' : 'text-slate-500'
                                            }`}
                                        >
                                            {isRequired ? 'Bắt buộc' : 'Theo vùng bay / nhiệm vụ'}
                                        </span>
                                    </div>
                                </div>
                                <div className="shrink-0">{statusBadge}</div>
                            </div>

                            {rejectedNote && (
                                <p className="m-0 flex items-start gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-danger">
                                    <MessageSquareWarning size={12} className="mt-0.5 shrink-0" aria-hidden="true"/>
                                    <span>Phản hồi thẩm định: {rejectedNote}</span>
                                </p>
                            )}

                            {profile && (!latest || hasRejected) && (
                                <button
                                    type="button"
                                    onClick={() => setDocForm(s => ({...s, documentType: rule.code}))}
                                    className="inline-flex w-fit items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-800 transition-colors hover:border-primary hover:text-primary"
                                >
                                    <Upload size={11} aria-hidden="true"/>
                                    Chọn tải lên
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {profile && (
                <form onSubmit={submitDoc} className="space-y-3 rounded-xl bg-slate-50 p-4">
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-4">
                        <label className="grid gap-1 text-xs font-bold text-slate-700">
                            <span>Loại tài liệu<RequiredMark/></span>
                            <select
                                aria-label="Loại tài liệu pháp lý"
                                className={INPUT_CLASS}
                                value={docForm.documentType}
                                onChange={e => setDocForm(s => ({...s, documentType: e.target.value as ProviderDocumentType}))}
                            >
                                {DOCUMENT_TYPE_OPTIONS.map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </label>
                        <label className="grid gap-1 text-xs font-bold text-slate-700">
                            <span>Tên chứng chỉ / giấy phép<RequiredMark/></span>
                            <input
                                required
                                aria-label="Tên chứng chỉ hoặc giấy phép"
                                className={INPUT_CLASS}
                                value={docForm.title}
                                onChange={e => setDocForm(s => ({...s, title: e.target.value}))}
                                placeholder="VD: Bằng lái UAV hạng A"
                            />
                        </label>
                        <label className="grid gap-1 text-xs font-bold text-slate-700">
                            <span>Số hiệu hồ sơ<OptionalMark/></span>
                            <input
                                aria-label="Số hiệu hồ sơ"
                                className={INPUT_CLASS}
                                value={docForm.documentNumber ?? ''}
                                onChange={e => setDocForm(s => ({...s, documentNumber: e.target.value}))}
                                placeholder="Số hiệu hồ sơ"
                            />
                        </label>
                        <label className="grid gap-1 text-xs font-bold text-slate-700">
                            <span>Hoặc dán liên kết<OptionalMark/></span>
                            <input
                                type="url"
                                aria-label="Liên kết tài liệu minh chứng"
                                className={INPUT_CLASS}
                                value={docForm.fileUrl ?? ''}
                                onChange={e => setDocForm(s => ({...s, fileUrl: e.target.value}))}
                                placeholder="https://..."
                            />
                        </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-2.5">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={e => void handleFileSelect(e)}
                            className="hidden"
                        />
                        {uploadedFile ? (
                            <div className="flex min-w-0 items-center gap-2.5">
                                {uploadedFile.previewUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={uploadedFile.previewUrl}
                                        alt={uploadedFile.name}
                                        className="h-10 w-10 shrink-0 rounded-control border border-slate-200 object-cover"
                                    />
                                ) : (
                                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-uav-red-light text-primary">
                                        <Paperclip size={16} aria-hidden="true"/>
                                    </span>
                                )}
                                <div className="min-w-0 text-xs">
                                    <strong className="block truncate text-slate-900">{uploadedFile.name}</strong>
                                    <span className="text-[11px] text-slate-500">
                                        Đã lưu bảo mật trên kho R2/MinIO · #{uploadedFile.mediaId}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => clearUploadedFile(true)}
                                    aria-label="Gỡ tệp đã chọn"
                                    className="rounded-control p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                    <X size={14} aria-hidden="true"/>
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                    type="button"
                                    disabled={uploadingFile}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
                                >
                                    {uploadingFile ? (
                                        <Loader2 size={14} className="animate-spin" aria-hidden="true"/>
                                    ) : (
                                        <ImageIcon size={14} aria-hidden="true"/>
                                    )}
                                    {uploadingFile ? 'Đang tải lên kho R2/MinIO...' : 'Tải ảnh / PDF hồ sơ'}
                                </button>
                                <span className="text-[11px] text-slate-500">
                                    Hỗ trợ JPG, PNG, WebP, PDF (tối đa 25 MB) · Lưu riêng tư, chỉ Admin thẩm định mới mở được.
                                </span>
                            </div>
                        )}
                        <Button type="submit" disabled={isAdding || uploadingFile}>
                            <Plus size={14} className="mr-1 inline" aria-hidden="true"/>
                            Thêm hồ sơ
                        </Button>
                    </div>
                </form>
            )}

            {!profile ? (
                <p className="m-0 text-xs text-slate-500">Hãy lưu thông tin đối tác ở mục 1 trước khi đính kèm chứng chỉ.</p>
            ) : profile.documents.length === 0 ? (
                <p className="m-0 text-xs text-slate-500">Chưa có tài liệu đính kèm nào.</p>
            ) : (
                <ul className="m-0 list-none divide-y divide-slate-100 p-0">
                    {profile.documents.map(doc => {
                        const resolvedHref = freshUrls[doc.id] || doc.downloadUrl || doc.fileUrl;
                        const safeHref = resolvedHref && /^https?:\/\//i.test(resolvedHref) ? resolvedHref : null;
                        const canOpen = Boolean(doc.mediaAssetId || safeHref);
                        const isImageThumb = Boolean(safeHref && /\.(?:png|jpe?g|webp)(?:\?.*)?$/i.test(safeHref));
                        const isApproved = doc.status === 'APPROVED';
                        const statusLabel =
                            doc.status === 'APPROVED'
                                ? 'Hợp lệ'
                                : doc.status === 'REJECTED'
                                  ? 'Cần bổ sung'
                                  : 'Chờ thẩm định';
                        const statusClass =
                            doc.status === 'APPROVED'
                                ? 'bg-slate-900 text-white'
                                : doc.status === 'REJECTED'
                                  ? 'bg-rose-100 text-danger'
                                  : 'bg-amber-100 text-amber-800';
                        return (
                            <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                                <div className="flex items-center gap-2.5">
                                    {isImageThumb && safeHref ? (
                                        <button
                                            type="button"
                                            onClick={() => void openDocument(doc, safeHref)}
                                            aria-label={doc.title}
                                            className="shrink-0 cursor-pointer border-0 bg-transparent p-0"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={safeHref}
                                                alt={doc.title}
                                                onError={() => void retryThumbOnce(doc)}
                                                className="h-11 w-11 rounded-control border border-slate-200 object-cover"
                                            />
                                        </button>
                                    ) : (
                                        <FileText size={16} className="shrink-0 text-primary" aria-hidden="true"/>
                                    )}
                                    <div>
                                        <div>
                                            {canOpen ? (
                                                <button
                                                    type="button"
                                                    onClick={() => void openDocument(doc, safeHref)}
                                                    className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-bold text-slate-900 hover:text-primary"
                                                >
                                                    {doc.title}
                                                    <ExternalLink size={11} aria-hidden="true"/>
                                                </button>
                                            ) : (
                                                <strong className="font-bold text-slate-900">{doc.title}</strong>
                                            )}
                                            <span className="ml-2 text-slate-500">
                                                ({labelForType(doc.documentType)}
                                                {doc.documentNumber ? ` · Số: ${doc.documentNumber}` : ''})
                                            </span>
                                            {doc.mediaAssetId && (
                                                <span className="ml-1.5 rounded-badge bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                                    R2/MinIO
                                                </span>
                                            )}
                                        </div>
                                        {doc.reviewerNote && (
                                            <p className="m-0 mt-0.5 text-rose-700">Ghi chú thẩm định: {doc.reviewerNote}</p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${statusClass}`}>
                                        {statusLabel}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={isApproved}
                                        title={isApproved ? 'Giấy tờ đã được phê duyệt, không thể xoá' : undefined}
                                        onClick={() => onDeleteDocument(doc.id)}
                                        className="rounded-control p-1.5 text-slate-400 hover:bg-rose-50 hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                                        aria-label="Xoá tài liệu"
                                    >
                                        <Trash2 size={14} aria-hidden="true"/>
                                    </button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
