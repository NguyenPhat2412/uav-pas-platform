import React, {useRef, useState} from 'react';
import {Image, Linking, Pressable, StyleSheet, View} from 'react-native';
import {ExternalLink, FileText, Trash2} from 'lucide-react-native';
import {AppText, useConfirmDestructive} from '@/components/ui';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {extractActionableError} from '@/shared/forms/marketplace-forms';
import {expiryState} from '@/shared/lib/credential-expiry';
import type {ProviderDocument} from '@/shared/types/marketplace.types';
import {colors, radius, spacing} from '@/styles/tokens';

const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp)(?:\?.*)?$/i;

/** One uploaded KYC document: thumbnail or file icon, status, reviewer note, open and (unless approved) delete. */
export function ProviderKycDocumentRow({
    doc,
    onGetDocumentDownloadUrl,
    onDeleteDocument,
}: {
    doc: ProviderDocument;
    onGetDocumentDownloadUrl: (docId: number) => Promise<{mediaId: number; url: string}>;
    onDeleteDocument: (docId: number) => void;
}) {
    const {t, formatDate} = useI18n();
    const expiry = expiryState(doc.expiresOn);
    const toast = useToast();
    const confirmDestructive = useConfirmDestructive();
    const [freshUrl, setFreshUrl] = useState<string | null>(null);
    const retriedThumbRef = useRef(false);

    const previewUrl = freshUrl || doc.downloadUrl || doc.fileUrl;
    const canOpen = Boolean(doc.mediaAssetId || previewUrl);
    const showThumb = Boolean(
        previewUrl && (doc.contentType ? doc.contentType.startsWith('image/') : IMAGE_EXT_RE.test(previewUrl)),
    );
    const displayName = doc.originalFileName || doc.title;
    const statusLabel = {
        PENDING: t('mobile.provider.docStatusPending'),
        APPROVED: t('mobile.provider.docStatusApproved'),
        REJECTED: t('mobile.provider.docStatusRejected'),
    }[doc.status] ?? doc.status;

    const openDocument = async () => {
        try {
            const targetUrl = doc.mediaAssetId ? (await onGetDocumentDownloadUrl(doc.id)).url : previewUrl;
            if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
                if (doc.mediaAssetId) setFreshUrl(targetUrl);
                await Linking.openURL(targetUrl);
            }
        } catch (err) {
            toast.show(extractActionableError(err, t('mobile.provider.saveError')), 'error');
        }
    };

    const retryThumbOnce = async () => {
        if (!doc.mediaAssetId || retriedThumbRef.current) return;
        retriedThumbRef.current = true;
        try {
            const res = await onGetDocumentDownloadUrl(doc.id);
            if (res?.url && /^https?:\/\//i.test(res.url)) setFreshUrl(res.url);
        } catch {
            // Retry at most once when cached signed thumbnail expires.
        }
    };

    return (
        <View style={styles.docItem}>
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
                ) : canOpen ? (
                    <View style={[styles.thumb, styles.fileIcon]}>
                        <FileText size={20} color={colors.muted} strokeWidth={1.5}/>
                    </View>
                ) : null}
                <View style={styles.flex}>
                    <View style={styles.titleRow}>
                        <AppText variant="small" style={styles.bold} numberOfLines={1}>
                            {displayName}
                        </AppText>
                        {canOpen ? <ExternalLink size={12} color={colors.muted} strokeWidth={1.5}/> : null}
                    </View>
                    <AppText variant="caption">
                        {statusLabel}
                        {doc.documentNumber ? ` · ${doc.documentNumber}` : ''}
                        {expiry ? ` · ${t(`mobile.provider.expiry.${expiry}`, {date: formatDate(doc.expiresOn!, {dateStyle: 'medium'})})}` : ''}
                    </AppText>
                    {doc.reviewerNote ? (
                        <AppText variant="caption" style={doc.status === 'REJECTED' ? styles.danger : undefined}>
                            {doc.status === 'REJECTED'
                                ? t('mobile.provider.docRejectReason', {note: doc.reviewerNote})
                                : t('mobile.provider.docReviewerNote', {note: doc.reviewerNote})}
                        </AppText>
                    ) : null}
                </View>
            </Pressable>
            {/* Approved documents are locked server-side (409 DOCUMENT_LOCKED). */}
            {doc.status !== 'APPROVED' ? (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.provider.deleteDocBtn')}
                    onPress={() =>
                        confirmDestructive(t('mobile.provider.deleteDocConfirmTitle'), doc.title, () =>
                            onDeleteDocument(doc.id),
                        )
                    }
                    style={({pressed}) => [styles.deleteBtn, pressed && styles.pressed]}>
                    <Trash2 size={16} color={colors.danger} strokeWidth={1.5}/>
                </Pressable>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    docMain: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
    titleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    bold: {fontWeight: '600', color: colors.text},
    danger: {color: colors.danger, fontWeight: '600'},
    thumb: {
        width: 44,
        height: 44,
        borderRadius: radius.control,
        backgroundColor: colors.canvas,
    },
    fileIcon: {alignItems: 'center', justifyContent: 'center'},
    docItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    deleteBtn: {
        width: 36,
        height: 36,
        borderRadius: radius.control,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pressed: {opacity: 0.65},
});
