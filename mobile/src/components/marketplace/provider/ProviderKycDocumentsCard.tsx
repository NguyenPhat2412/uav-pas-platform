import React, {useEffect, useRef, useState} from 'react';
import {Image, Linking, Pressable, StyleSheet, View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ExternalLink, FileCheck2, ImagePlus, Plus, Trash2, X} from 'lucide-react-native';
import {AppText, Button, Card, EmptyState, SectionTitle, TextField} from '@/components/ui';
import {GlassSelectField, type GlassOption} from '@/components/ui/GlassSelect';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {DOCUMENT_TYPE_OPTIONS, extractActionableError} from '@/shared/forms/marketplace-forms';
import type {
    ProviderDocument,
    ProviderDocumentInput,
    ProviderDocumentType,
} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp)(?:\?.*)?$/i;

export function ProviderKycDocumentsCard({
    documents,
    isAdding,
    onUploadAsset,
    onDiscardUpload,
    onGetDocumentDownloadUrl,
    onAddDocument,
    onDeleteDocument,
}: {
    documents: ProviderDocument[];
    isAdding: boolean;
    onUploadAsset: (asset: {
        uri: string;
        fileName: string;
        mimeType?: string | null;
        fileSize?: number | null;
    }) => Promise<{mediaId: number}>;
    onDiscardUpload?: (mediaId: number) => Promise<void> | void;
    onGetDocumentDownloadUrl: (docId: number) => Promise<{mediaId: number; url: string}>;
    onAddDocument: (input: ProviderDocumentInput, onDone: () => void) => void;
    onDeleteDocument: (docId: number) => void;
}) {
    const {t} = useI18n();
    const toast = useToast();
    const [docType, setDocType] = useState<ProviderDocumentType>('PILOT_CERTIFICATE');
    const [docTitle, setDocTitle] = useState('');
    const [docNumber, setDocNumber] = useState('');
    const [docUrl, setDocUrl] = useState('');
    const [uploading, setUploading] = useState(false);
    const [freshUrls, setFreshUrls] = useState<Record<number, string>>({});
    const retriedThumbsRef = useRef<Set<number>>(new Set());
    const pendingMediaIdRef = useRef<number | null>(null);
    const onDiscardUploadRef = useRef(onDiscardUpload);
    const [uploadedAsset, setUploadedAsset] = useState<{
        mediaId: number;
        previewUri: string;
        fileName: string;
    } | null>(null);

    useEffect(() => {
        onDiscardUploadRef.current = onDiscardUpload;
    }, [onDiscardUpload]);

    useEffect(() => {
        return () => {
            if (pendingMediaIdRef.current != null) {
                const orphanId = pendingMediaIdRef.current;
                pendingMediaIdRef.current = null;
                void Promise.resolve(onDiscardUploadRef.current?.(orphanId)).catch(() => undefined);
            }
        };
    }, []);

    const docTypeOptions: GlassOption<ProviderDocumentType>[] = DOCUMENT_TYPE_OPTIONS.map(opt => ({
        value: opt.value,
        label: opt.label,
        icon: FileCheck2,
    }));

    const pickAndUploadPhoto = async () => {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
            toast.show('Cần cấp quyền thư viện ảnh để tải lên giấy tờ hồ sơ.', 'error');
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
            allowsEditing: false,
        });
        if (result.canceled || !result.assets?.[0]) return;
        const asset = result.assets[0];
        const fileName = asset.fileName || `kyc-${Date.now()}.jpg`;
        const mimeType = asset.mimeType || 'image/jpeg';
        setUploading(true);
        try {
            const uploaded = await onUploadAsset({
                uri: asset.uri,
                fileName,
                mimeType,
                fileSize: asset.fileSize,
            });
            if (pendingMediaIdRef.current != null && pendingMediaIdRef.current !== uploaded.mediaId) {
                void Promise.resolve(onDiscardUpload?.(pendingMediaIdRef.current)).catch(() => undefined);
            }
            pendingMediaIdRef.current = uploaded.mediaId;
            setUploadedAsset({mediaId: uploaded.mediaId, previewUri: asset.uri, fileName});
            if (!docTitle.trim()) {
                setDocTitle(fileName.replace(/\.[^.]+$/, ''));
            }
            toast.show('Đã tải ảnh hồ sơ lên kho lưu trữ bảo mật.', 'success');
        } catch (err) {
            toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
        } finally {
            setUploading(false);
        }
    };

    const handleAddDoc = () => {
        if (!docTitle.trim()) {
            toast.show(t('mobile.provider.docTitleRequired'), 'error');
            return;
        }
        const trimmedUrl = docUrl.trim();
        if (trimmedUrl && !/^https:\/\//i.test(trimmedUrl)) {
            toast.show(t('mobile.provider.httpsUrlRequired'), 'error');
            return;
        }
        if (!uploadedAsset && !trimmedUrl) {
            toast.show('Vui lòng tải ảnh giấy tờ hoặc dán liên kết https://...', 'error');
            return;
        }
        onAddDocument(
            {
                documentType: docType,
                title: docTitle.trim(),
                documentNumber: docNumber.trim() || undefined,
                fileUrl: trimmedUrl || undefined,
                mediaAssetId: uploadedAsset?.mediaId,
            },
            () => {
                pendingMediaIdRef.current = null;
                setDocTitle('');
                setDocNumber('');
                setDocUrl('');
                setUploadedAsset(null);
            },
        );
    };

    return (
        <Card>
            <SectionTitle title={t('mobile.provider.docsSectionTitle')}/>
            <GlassSelectField<ProviderDocumentType>
                label={t('mobile.provider.docTypeLabel')}
                required
                sheetTitle={t('mobile.provider.docTypeLabel')}
                value={docType}
                options={docTypeOptions}
                onChange={setDocType}
            />
            <TextField
                label={t('mobile.provider.docTitleLabel')}
                required
                value={docTitle}
                onChangeText={setDocTitle}
            />
            <TextField
                label={t('mobile.provider.docNumberLabel')}
                optional
                value={docNumber}
                onChangeText={setDocNumber}
            />

            {uploadedAsset ? (
                <View style={styles.uploadedPreview}>
                    <Image source={{uri: uploadedAsset.previewUri}} style={styles.thumb} resizeMode="cover"/>
                    <View style={styles.flex}>
                        <AppText variant="small" style={styles.bold} numberOfLines={1}>
                            {uploadedAsset.fileName}
                        </AppText>
                        <AppText variant="caption">Đã lưu kho R2/MinIO · #{uploadedAsset.mediaId}</AppText>
                    </View>
                    <Button
                        size="sm"
                        tone="ghost"
                        icon={X}
                        label={t('common.cancel')}
                        onPress={() => {
                            const orphanId = pendingMediaIdRef.current;
                            pendingMediaIdRef.current = null;
                            if (orphanId != null) {
                                void Promise.resolve(onDiscardUpload?.(orphanId)).catch(() => undefined);
                            }
                            setUploadedAsset(null);
                        }}
                    />
                </View>
            ) : (
                <Button
                    size="sm"
                    tone="secondary"
                    icon={ImagePlus}
                    loading={uploading}
                    label="Chọn ảnh giấy tờ (JPG/PNG)"
                    onPress={() => void pickAndUploadPhoto()}
                />
            )}

            <TextField
                label={t('mobile.provider.docUrlLabel')}
                optional
                placeholder="https://..."
                autoCapitalize="none"
                value={docUrl}
                onChangeText={setDocUrl}
            />
            <Button
                size="sm"
                icon={Plus}
                loading={isAdding}
                disabled={uploading}
                label={t('mobile.provider.addDocBtn')}
                onPress={handleAddDoc}
            />

            {!documents.length ? (
                <EmptyState icon={FileCheck2} message={t('mobile.provider.noDocsYet')}/>
            ) : (
                documents.map(doc => {
                    const previewUrl = freshUrls[doc.id] || doc.downloadUrl || doc.fileUrl;
                    const canOpen = Boolean(doc.mediaAssetId || previewUrl);
                    const showThumb = Boolean(previewUrl && IMAGE_EXT_RE.test(previewUrl));
                    const openDocument = async () => {
                        try {
                            const targetUrl = doc.mediaAssetId
                                ? (await onGetDocumentDownloadUrl(doc.id)).url
                                : previewUrl;
                            if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
                                if (doc.mediaAssetId) {
                                    setFreshUrls(prev => ({...prev, [doc.id]: targetUrl}));
                                }
                                await Linking.openURL(targetUrl);
                            }
                        } catch (err) {
                            toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
                        }
                    };
                    const retryThumbOnce = async () => {
                        if (!doc.mediaAssetId || retriedThumbsRef.current.has(doc.id)) return;
                        retriedThumbsRef.current.add(doc.id);
                        try {
                            const res = await onGetDocumentDownloadUrl(doc.id);
                            if (res?.url && /^https?:\/\//i.test(res.url)) {
                                setFreshUrls(prev => ({...prev, [doc.id]: res.url}));
                            }
                        } catch {
                            // Retry at most once when cached signed thumbnail expires.
                        }
                    };
                    return (
                        <View key={doc.id} style={styles.docItem}>
                            <Pressable
                                disabled={!canOpen}
                                onPress={() => void openDocument()}
                                accessibilityRole="button"
                                accessibilityLabel={doc.title}
                                style={styles.docMain}>
                                {showThumb && previewUrl ? (
                                    <Image
                                        source={{uri: previewUrl}}
                                        style={styles.thumb}
                                        resizeMode="cover"
                                        onError={() => void retryThumbOnce()}
                                    />
                                ) : null}
                                <View style={styles.flex}>
                                    <View style={styles.titleRow}>
                                        <AppText variant="small" style={styles.bold} numberOfLines={1}>
                                            {doc.title}
                                        </AppText>
                                        {canOpen ? <ExternalLink size={12} color={colors.muted}/> : null}
                                    </View>
                                    <AppText variant="caption">
                                        {doc.documentType} · {doc.status}
                                        {doc.mediaAssetId ? ' · R2/MinIO' : ''}
                                    </AppText>
                                </View>
                            </Pressable>
                            <Button
                                size="sm"
                                tone="ghost"
                                icon={Trash2}
                                label={t('mobile.provider.deleteDocBtn')}
                                onPress={() => onDeleteDocument(doc.id)}
                            />
                        </View>
                    );
                })
            )}
        </Card>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    docMain: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    titleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    bold: {fontWeight: '700', color: colors.text},
    uploadedPreview: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        padding: spacing.sm,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.canvas,
    },
    thumb: {
        width: 44,
        height: 44,
        borderRadius: radius.control,
        backgroundColor: colors.canvas,
    },
    docItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
});
