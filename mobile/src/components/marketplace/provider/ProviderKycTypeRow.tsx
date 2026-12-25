import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {FileUp, ImagePlus} from 'lucide-react-native';
import {AppText, Badge, Button, TextField} from '@/components/ui';
import {
    KYC_STATE_STYLE,
    documentState,
    documentTypeLabel,
} from '@/components/marketplace/provider/ProviderKycChecklist';
import {ExpiryDateField} from '@/components/marketplace/provider/ExpiryDateField';
import {ProviderKycDocumentRow} from '@/components/marketplace/provider/ProviderKycDocumentRow';
import {pickKycPdf, pickKycPhoto, type PickedKycFile} from '@/components/marketplace/provider/kycFilePicker';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError} from '@/shared/forms/marketplace-forms';
import {DOCUMENTS_WITH_EXPIRY, expiryState} from '@/shared/lib/credential-expiry';
import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
} from '@/shared/types/marketplace.types';
import {colors, spacing} from '@/styles/tokens';

// Types whose paper carries a number reviewers cross-check (matching web provider-kyc.ts).
const NUMBERED_TYPES: ProviderDocumentType[] = [
    'IDENTITY_CARD',
    'BUSINESS_LICENSE',
    'UAV_REGISTRATION',
    'PILOT_CERTIFICATE',
    'FLIGHT_OPERATION_PERMIT',
];

export type KycDocumentActions = {
    onUploadAsset: (asset: PickedKycFile) => Promise<{mediaId: number}>;
    onDiscardUpload?: (mediaId: number) => Promise<void> | void;
    onAddDocument: (input: ProviderDocumentInput) => Promise<unknown>;
    onGetDocumentDownloadUrl: (docId: number) => Promise<{mediaId: number; url: string}>;
    onDeleteDocument: (docId: number) => void;
};

/** One document type: status, uploaded files, and upload buttons that create the document straight away. */
export function ProviderKycTypeRow({type, documents, actions}: {
    type: ProviderDocumentType;
    documents: ProviderDocument[];
    actions: KycDocumentActions;
}) {
    const {t} = useI18n();
    const toast = useToast();
    const [number, setNumber] = useState('');
    const [expiresOn, setExpiresOn] = useState('');
    const [busy, setBusy] = useState(false);
    const label = documentTypeLabel(type);
    const docs = documents.filter(doc => doc.documentType === type);
    const state = documentState(type, documents);
    const style = KYC_STATE_STYLE[state];
    const rejected = state === 'REJECTED';
    const needsExpiry = DOCUMENTS_WITH_EXPIRY.has(type);
    // An approved paper is locked until 30 days before it ends, when its renewal may be sent in.
    const renewable = docs.some(doc => expiryState(doc.expiresOn) === 'SOON');

    const upload = async (pick: () => Promise<PickedKycFile | null>) => {
        if (needsExpiry && !expiresOn) {
            toast.show(t('mobile.provider.expiryRequired'), 'error');
            return;
        }
        let file: PickedKycFile | null;
        try {
            file = await pick();
        } catch (err) {
            toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
            return;
        }
        if (!file) return;
        setBusy(true);
        let mediaId: number | null = null;
        try {
            mediaId = (await actions.onUploadAsset(file)).mediaId;
            await actions.onAddDocument({
                documentType: type,
                title: label,
                documentNumber: number.trim() || undefined,
                expiresOn: expiresOn || undefined,
                mediaAssetId: mediaId,
            });
            setNumber('');
            setExpiresOn('');
            toast.show(t('mobile.provider.docUploadedToast', {label}), 'success');
        } catch (err) {
            // The stored file is useless without its document row: drop it instead of leaving an orphan.
            if (mediaId != null) void Promise.resolve(actions.onDiscardUpload?.(mediaId)).catch(() => undefined);
            toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <View style={styles.row} accessibilityLabel={`${label}: ${style.label}`}>
            <View style={styles.header}>
                <AppText variant="small" style={styles.label}>{label}</AppText>
                <Badge label={style.label} background={style.background} color={style.color}/>
            </View>
            {docs.map(doc => (
                <ProviderKycDocumentRow
                    key={doc.id}
                    doc={doc}
                    onGetDocumentDownloadUrl={actions.onGetDocumentDownloadUrl}
                    onDeleteDocument={actions.onDeleteDocument}
                />
            ))}
            {state !== 'APPROVED' || renewable ? (
                <>
                    {NUMBERED_TYPES.includes(type) ? (
                        <TextField
                            label={t('mobile.provider.docNumberLabel')}
                            optional
                            value={number}
                            onChangeText={setNumber}
                            maxLength={80}
                        />
                    ) : null}
                    {needsExpiry ? (
                        <ExpiryDateField label={t('mobile.provider.expiryLabel')} value={expiresOn} onChange={setExpiresOn}/>
                    ) : null}
                    <View style={styles.pickRow}>
                        <Button
                            size="sm"
                            tone="secondary"
                            icon={ImagePlus}
                            loading={busy}
                            style={styles.flex}
                            label={t(rejected ? 'mobile.provider.resubmitPhotoBtn' : 'mobile.provider.uploadPhotoBtn')}
                            onPress={() => void upload(pickKycPhoto)}
                        />
                        <Button
                            size="sm"
                            tone="secondary"
                            icon={FileUp}
                            disabled={busy}
                            style={styles.flex}
                            label={t(rejected ? 'mobile.provider.resubmitPdfBtn' : 'mobile.provider.pickPdfBtn')}
                            onPress={() => void upload(pickKycPdf)}
                        />
                    </View>
                </>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        gap: spacing.xs,
        paddingVertical: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    label: {flex: 1, color: colors.text, fontWeight: '600'},
    pickRow: {flexDirection: 'row', gap: spacing.sm},
    flex: {flex: 1},
});
