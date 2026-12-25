import React, {useState} from 'react';
import {StyleSheet} from 'react-native';
import {usePathname} from 'expo-router';
import {RefreshCw, Save} from 'lucide-react-native';
import {AppText, Button, Card, ErrorState, LoadingState, Screen, SectionTitle, TextField} from '@/components/ui';
import {BankAccountsCard} from '@/components/profile/BankAccountsCard';
import {MobileBillingProfileCard, MobileSellerDossierCard} from '@/components/profile/MobileBillingProfileCard';
import {useBillingProfile, useProfile} from '@/hooks/useProfile';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import {profileError, type CustomerProfile, type ProfileErrors, type ProfileFields} from '@/shared/forms/profile-form';
import {colors} from '@/styles/tokens';

function ProfileForm({profile, onReload}: { profile: CustomerProfile; onReload: () => void }) {
    const {t} = useI18n();
    const toast = useToast();
    const {update} = useProfile();
    const [fields, setFields] = useState<ProfileFields>({fullName: profile.fullName ?? '', phoneNumber: profile.phoneNumber ?? ''});
    const [errors, setErrors] = useState<ProfileErrors>({});
    const [message, setMessage] = useState<{ text: string; conflict: boolean } | null>(null);

    const save = () => {
        setErrors({});
        setMessage(null);
        update.mutate({fields, revision: profile.revision}, {
            onSuccess: () => toast.show(t('profile.saved'), 'success'),
            onError: error => {
                const result = profileError(error, t);
                if (result.fields) setErrors(result.fields);
                if (result.kind === 'phone') setErrors({phoneNumber: result.message});
                else if (result.kind !== 'fields') setMessage({text: result.message, conflict: result.kind === 'conflict'});
            },
        });
    };

    return (
        <Card>
            <SectionTitle title={t('profile.personalInfo')}/>
            <TextField label={t('profile.fullName')} optional value={fields.fullName} onChangeText={fullName => setFields({...fields, fullName})} maxLength={100}
                       error={errors.fullName} autoComplete="name" textContentType="name"/>
            <TextField label={t('profile.phone')} required value={fields.phoneNumber} onChangeText={phoneNumber => setFields({...fields, phoneNumber})} maxLength={20}
                       error={errors.phoneNumber} keyboardType="phone-pad" autoComplete="tel"/>
            {message ? <AppText variant="small" style={styles.error}>{message.text}</AppText> : null}
            {message?.conflict && <Button label={t('profile.loadLatest')} icon={RefreshCw} tone="secondary" onPress={onReload}/>}
            <Button label={update.isPending ? t('profile.saving') : t('profile.saveChanges')} icon={Save} loading={update.isPending} onPress={save}/>
        </Card>
    );
}

export function ProfileScreen() {
    const {t} = useI18n();
    const {user} = useAuth();
    const pathname = usePathname();
    const {profile} = useProfile();
    const billing = useBillingProfile();
    const [pullRefreshing, setPullRefreshing] = useState(false);
    const isCustomerPortal = pathname.startsWith('/customer');
    if (profile.isPending) return <Screen><LoadingState label={t('profile.loading')}/></Screen>;
    if (!profile.data) return <Screen><ErrorState message={t('profile.loadError')} retryLabel={t('common.retry')} onRetry={() => void profile.refetch()}/></Screen>;
    const handleRefresh = async () => {
        setPullRefreshing(true);
        try {
            await Promise.all([profile.refetch(), billing.refetch()]);
        } finally {
            setPullRefreshing(false);
        }
    };
    return (
        <Screen
            refreshing={pullRefreshing}
            onRefresh={() => void handleRefresh()}
        >
            {/* Keyed by revision: loading the latest version replaces the draft. */}
            <ProfileForm key={profile.data.revision} profile={profile.data} onReload={() => void profile.refetch()}/>
            <MobileBillingProfileCard/>
            <BankAccountsCard/>
            {isCustomerPortal ? <MobileSellerDossierCard/> : null}
            <Card>
                <SectionTitle title={t('profile.accountInfo')}/>
                <AppText variant="caption">{t('profile.username')}</AppText>
                <AppText>{user?.username}</AppText>
                <AppText variant="caption">Email</AppText>
                <AppText>{user?.email}</AppText>
            </Card>
        </Screen>
    );
}

const styles = StyleSheet.create({
    error: {color: colors.danger},
    version: {textAlign: 'center'},
});
