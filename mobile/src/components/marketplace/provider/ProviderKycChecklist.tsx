import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, Badge, Card, SectionTitle} from '@/components/ui';
import {DOCUMENT_TYPE_OPTIONS} from '@/shared/forms/marketplace-forms';
import type {ProviderDocument, ProviderDocumentType, ProviderType} from '@/shared/types/marketplace.types';
import {colors, spacing} from '@/styles/tokens';

// Mirrors the backend's required lists (MarketplaceProviderOperations); REJECTED documents don't count.
const INDIVIDUAL_REQUIRED: ProviderDocumentType[] = [
    'IDENTITY_CARD', 'PILOT_CERTIFICATE', 'UAV_REGISTRATION', 'INSURANCE_POLICY', 'PLATFORM_FEE_AGREEMENT',
];
const COMPANY_REQUIRED: ProviderDocumentType[] = [
    'IDENTITY_CARD', 'BUSINESS_LICENSE', 'PILOT_CERTIFICATE', 'UAV_REGISTRATION', 'INSURANCE_POLICY',
    'PLATFORM_FEE_AGREEMENT', 'TAX_SETTLEMENT_DOSSIER',
];

export type KycItemState = 'APPROVED' | 'PENDING' | 'REJECTED' | 'MISSING';

export const KYC_STATE_STYLE: Record<KycItemState, {label: string; background: string; color: string}> = {
    APPROVED: {label: 'Đã duyệt', background: colors.slate900, color: colors.white},
    PENDING: {label: 'Chờ duyệt', background: colors.warningLight, color: colors.warning},
    REJECTED: {label: 'Bị từ chối', background: colors.dangerLight, color: colors.danger},
    MISSING: {label: 'Chưa nộp', background: colors.slateLight, color: colors.slateDark},
};

export function requiredDocumentTypes(providerType: ProviderType | undefined): ProviderDocumentType[] {
    return providerType === 'COMPANY' ? COMPANY_REQUIRED : INDIVIDUAL_REQUIRED;
}

export function documentState(type: ProviderDocumentType, documents: ProviderDocument[]): KycItemState {
    const statuses = documents.filter(doc => doc.documentType === type).map(doc => (doc.status || '').toUpperCase());
    if (statuses.includes('APPROVED') || statuses.includes('VERIFIED')) return 'APPROVED';
    if (statuses.includes('PENDING')) return 'PENDING';
    if (statuses.includes('REJECTED')) return 'REJECTED';
    return 'MISSING';
}

export function documentTypeLabel(type: ProviderDocumentType): string {
    return DOCUMENT_TYPE_OPTIONS.find(opt => opt.value === type)?.label ?? type;
}

/** Required types still lacking a non-rejected document; empty means the dossier can be submitted. */
export function missingRequiredTypes(providerType: ProviderType | undefined, documents: ProviderDocument[]): ProviderDocumentType[] {
    return requiredDocumentTypes(providerType).filter(type => {
        const state = documentState(type, documents);
        return state === 'MISSING' || state === 'REJECTED';
    });
}

export function ProviderKycChecklist({providerType, documents}: {
    providerType: ProviderType | undefined;
    documents: ProviderDocument[];
}) {
    const required = requiredDocumentTypes(providerType);
    const states = required.map(type => ({type, state: documentState(type, documents)}));
    const submitted = states.filter(item => item.state === 'APPROVED' || item.state === 'PENDING').length;

    return (
        <Card>
            <SectionTitle title={`Giấy tờ bắt buộc: ${submitted}/${required.length}`}/>
            <AppText variant="caption">
                {providerType === 'COMPANY' ? 'Doanh nghiệp / đội bay' : 'Kỹ sư cá nhân'} cần đủ các giấy tờ dưới đây trước khi gửi thẩm định.
            </AppText>
            {states.map(({type, state}) => {
                const style = KYC_STATE_STYLE[state];
                const label = documentTypeLabel(type);
                return (
                    <View key={type} style={styles.row} accessibilityLabel={`${label}: ${style.label}`}>
                        <AppText variant="small" style={styles.label} numberOfLines={2}>{label}</AppText>
                        <Badge label={style.label} background={style.background} color={style.color}/>
                    </View>
                );
            })}
        </Card>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    label: {flex: 1, color: colors.text},
});
