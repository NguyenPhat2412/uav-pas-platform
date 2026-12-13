import React, {useState} from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {ChevronDown, ChevronUp} from 'lucide-react-native';
import {AppText, Card, SectionTitle} from '@/components/ui';
import {missingRequiredTypes, requiredDocumentTypes} from '@/components/marketplace/provider/ProviderKycChecklist';
import {ProviderKycTypeRow, type KycDocumentActions} from '@/components/marketplace/provider/ProviderKycTypeRow';
import {useI18n} from '@/providers/I18nContext';
import {DOCUMENT_TYPE_OPTIONS} from '@/shared/forms/marketplace-forms';
import type {ProviderDocument, ProviderType} from '@/shared/types/marketplace.types';
import {colors, spacing} from '@/styles/tokens';

/** Step 2: one row per required document type, then the optional types in a collapsible section. */
export function ProviderKycDocumentsCard({providerType, documents, actions}: {
    providerType: ProviderType | undefined;
    documents: ProviderDocument[];
    actions: KycDocumentActions;
}) {
    const {t} = useI18n();
    const required = requiredDocumentTypes(providerType);
    const optional = DOCUMENT_TYPE_OPTIONS.map(opt => opt.value).filter(type => !required.includes(type));
    const [showOptional, setShowOptional] = useState(() =>
        documents.some(doc => optional.includes(doc.documentType)),
    );
    const done = required.length - missingRequiredTypes(providerType, documents).length;
    const Chevron = showOptional ? ChevronUp : ChevronDown;

    return (
        <Card>
            <SectionTitle title={t('mobile.provider.kycStepDocs')}/>
            <AppText variant="caption">
                {t('mobile.provider.requiredDocsProgress', {done, total: required.length})}
                {' · '}
                {t('mobile.provider.docFileHint')}
            </AppText>
            {required.map(type => (
                <ProviderKycTypeRow key={type} type={type} documents={documents} actions={actions}/>
            ))}

            <Pressable
                accessibilityRole="button"
                accessibilityState={{expanded: showOptional}}
                accessibilityLabel={t('mobile.provider.optionalDocsTitle')}
                onPress={() => setShowOptional(open => !open)}
                style={styles.toggle}>
                <AppText variant="small" style={styles.toggleText}>{t('mobile.provider.optionalDocsTitle')}</AppText>
                <Chevron size={18} color={colors.muted}/>
            </Pressable>
            {showOptional
                ? optional.map(type => (
                    <ProviderKycTypeRow key={type} type={type} documents={documents} actions={actions}/>
                ))
                : null}
        </Card>
    );
}

const styles = StyleSheet.create({
    toggle: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
    toggleText: {flex: 1, color: colors.text, fontWeight: '700'},
});
