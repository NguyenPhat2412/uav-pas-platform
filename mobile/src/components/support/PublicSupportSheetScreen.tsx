import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {usePathname, useRouter} from 'expo-router';
import {ChevronDown, ChevronRight, ChevronUp, Radio, RotateCcw, Send} from 'lucide-react-native';
import {AssistantMascot} from '@/components/assistant/AssistantMascot';
import {MobileSupportContactCard} from '@/components/support/MobileSupportContactCard';
import {SupportFaqCard} from '@/components/support/SupportFaqCard';
import {SupportMessageStatusRow} from '@/components/support/SupportMessageStatusRow';
import {
    AppText, Badge, Button, Card, ChipGroup, ErrorState, FieldLabel, LoadingState, ScaledText, Screen, SectionTitle, TextField,
} from '@/components/ui';
import {BrandGradientBox} from '@/components/ui/BrandGradientBox';
import {signInErrorText} from '@/forms/sign-in-flow';
import {useAssistantInfo} from '@/hooks/useAssistant';
import {usePublicSupportSession} from '@/hooks/usePublicSupportMobile';
import {useSupportOutboxMobile} from '@/hooks/useSupportOutboxMobile';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {useToast} from '@/providers/ToastContext';
import type {SupportChatMessage, SupportThreadStatus, SupportTopic} from '@/shared/types/support.types';
import {mergeMessagesWithOutbox, resolveSupportMessageReceipt, type ResolvedMessageReceipt} from '@/shared/utils/message-status';
import {formatSupportTime, formatSupportTopic, SUPPORT_TOPIC_OPTIONS} from '@/shared/utils/support-format';
import {cleanEntityName} from '@/utils/clean-text';
import {cardShadow, colors, font, radius, spacing} from '@/styles/tokens';

const TOPIC_CHIPS = SUPPORT_TOPIC_OPTIONS.map(option => ({value: option.value, label: option.label}));

function resolveStatusTone(status: SupportThreadStatus, t: (key: string) => string) {
    if (status === 'IN_PROGRESS') return {label: t('mobile.support.statusInProgress'), background: colors.primaryLight, color: colors.primary};
    if (status === 'RESOLVED') return {label: t('mobile.support.statusResolved'), background: colors.slateLight, color: colors.slateDark};
    return {label: t('mobile.support.statusOpen'), background: colors.primaryLight, color: colors.primary};
}

function SupportMessageBubble({message, youLabel, adminFallback, receipt, onRetry}: {
    message: SupportChatMessage;
    youLabel: string;
    adminFallback: string;
    receipt: ResolvedMessageReceipt | null;
    onRetry?: () => void;
}) {
    const isVisitor = message.senderRole === 'VISITOR';
    const senderLabel = isVisitor ? youLabel : message.senderName || adminFallback;
    return (
        <View style={[styles.bubbleWrap, isVisitor ? styles.bubbleWrapVisitor : styles.bubbleWrapAdmin]}>
            <ScaledText style={styles.bubbleMeta}>{senderLabel} · {formatSupportTime(message.createdAt)}</ScaledText>
            <View style={[styles.bubble, isVisitor ? styles.bubbleVisitor : styles.bubbleAdmin, message.deliveryStatus === 'sending' && styles.sendingBubble]}>
                <AppText selectable style={isVisitor ? styles.bubbleVisitorText : styles.bubbleAdminText}>{message.content}</AppText>
            </View>
            <SupportMessageStatusRow receipt={receipt} onRetry={onRetry}/>
        </View>
    );
}

/** Concise Customer Help Center & 2-way Live Support Chat (strict 60-30-10 palette). */
export function PublicSupportSheetScreen() {
    const {t, locale} = useI18n();
    const {status, user} = useAuth();
    const toast = useToast();
    const router = useRouter();
    const pathname = usePathname();
    const isCustomerSupport = pathname.startsWith('/customer');
    const isActiveRoute = pathname === '/customer/support' || pathname === '/support';
    const {
        hydrated, visitorToken, session, wsConnected, adminTyping, notifyVisitorTyping,
        isLoading, isError, error, refetch, startThread, sendMessage, resetSession,
    } = usePublicSupportSession(isActiveRoute);
    const assistantInfo = useAssistantInfo();
    const showAiEntry = isCustomerSupport && status === 'signed-in' && Boolean(assistantInfo.data?.enabled);

    const [refreshing, setRefreshing] = useState(false);
    const [topic, setTopic] = useState<SupportTopic>('GENERAL_SUPPORT');
    const [fullNameInput, setFullNameInput] = useState<string | null>(null);
    const [organization, setOrganization] = useState('');
    const [contactInput, setContactInput] = useState<string | null>(null);
    const [showContactFields, setShowContactFields] = useState(status !== 'signed-in');
    const [message, setMessage] = useState('');
    const [formError, setFormError] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    const [replyError, setReplyError] = useState<string | null>(null);

    const fullName = fullNameInput ?? cleanEntityName(user?.fullName || user?.username || '');
    const contactInfo = contactInput ?? (user?.email || user?.phoneNumber || '');
    const effectiveShowContactFields = showContactFields || !fullName.trim() || !contactInfo.trim();

    const handleStartInquiry = () => {
        if (!fullName.trim() || !contactInfo.trim() || !message.trim()) {
            const requiredMsg = t('mobile.support.validationRequired');
            setFormError(requiredMsg);
            toast.show(requiredMsg, 'error');
            return;
        }
        setFormError(null);
        startThread.mutate(
            {fullName: fullName.trim(), organization: organization.trim() || undefined, contactInfo: contactInfo.trim(), topic, source: 'LIVE_WIDGET', message: message.trim()},
            {
                onSuccess: created => {
                    setMessage('');
                    setFormError(null);
                    toast.show(t('mobile.support.startedToast', {code: created.code}), 'success');
                },
                onError: err => {
                    const text = signInErrorText(err, t);
                    setFormError(text);
                    toast.show(text, 'error');
                },
            },
        );
    };

    const {outbox, enqueue, retry, clearScope} = useSupportOutboxMobile(
        entry => sendMessage.mutateAsync(entry.content),
        err => {
            const text = signInErrorText(err, t);
            setReplyError(text);
            toast.show(text, 'error');
        },
    );

    const handleDraftChange = (value: string) => {
        setDraft(value);
        notifyVisitorTyping(value.trim().length > 0);
    };

    const handleSendReply = () => {
        const trimmed = draft.trim();
        if (!trimmed || !visitorToken) return;
        setReplyError(null);
        setDraft('');
        notifyVisitorTyping(false);
        enqueue({scopeKey: visitorToken, senderRole: 'VISITOR', senderName: session?.fullName || fullName || t('mobile.support.youSender'), content: trimmed});
    };

    const handleResetSession = async () => {
        notifyVisitorTyping(false);
        clearScope(visitorToken);
        setDraft('');
        setReplyError(null);
        await resetSession();
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await refetch();
        } finally {
            setRefreshing(false);
        }
    };

    const statusTone = session ? resolveStatusTone(session.status, t) : null;
    const mergedMessages = mergeMessagesWithOutbox(session?.messages ?? [], outbox, visitorToken);
    const ContactToggleIcon = showContactFields ? ChevronUp : ChevronDown;

    return (
        <Screen onRefresh={() => void handleRefresh()} refreshing={refreshing} contentStyle={styles.scrollClearance}>
            {showAiEntry && (
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('mobile.shop.aiSupportOpenBtn')}
                    onPress={() => router.push('/customer/assistant')}
                    style={({pressed}) => [pressed && styles.pressed]}>
                    <BrandGradientBox variant="brand" style={styles.aiCompact}>
                        <View style={styles.aiMascotBox}>
                            <AssistantMascot size={26}/>
                        </View>
                        <View style={styles.flex}>
                            <AppText variant="title" style={styles.aiTitle} numberOfLines={1}>
                                {t('mobile.shop.aiSupportCardTitle')}
                            </AppText>
                            <AppText variant="caption" style={styles.aiDesc} numberOfLines={1}>
                                {t('mobile.shop.aiSupportOpenBtn')}
                            </AppText>
                        </View>
                        <ChevronRight size={20} color={colors.white}/>
                    </BrandGradientBox>
                </Pressable>
            )}

            {!hydrated || (Boolean(visitorToken) && isLoading && !session) ? (
                <LoadingState/>
            ) : Boolean(visitorToken) && isError && !session ? (
                <ErrorState
                    message={signInErrorText(error, t)}
                    retryLabel={t('common.retry')}
                    onRetry={() => void refetch()}
                />
            ) : !session ? (
                <Card>
                    <SectionTitle title={t('mobile.support.startChatTitle')}/>
                    <View style={styles.topicSection}>
                        <FieldLabel label={t('mobile.support.topicLabel')} required/>
                        <ChipGroup<SupportTopic> value={topic} onChange={setTopic} options={TOPIC_CHIPS}/>
                    </View>

                    {status === 'signed-in' ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('mobile.support.contactInfoLabel')}
                            onPress={() => setShowContactFields(prev => !prev)}
                            style={({pressed}) => [styles.senderSummary, pressed && styles.pressed]}>
                            <AppText variant="caption" style={styles.flex} numberOfLines={1}>
                                {fullName} · {contactInfo}
                            </AppText>
                            <ContactToggleIcon size={15} color={colors.muted}/>
                        </Pressable>
                    ) : null}

                    {effectiveShowContactFields ? (
                        <>
                            <TextField label={t('mobile.support.fullNameLabel')} required placeholder={t('mobile.support.fullNamePlaceholder')}
                                       value={fullName} onChangeText={setFullNameInput} returnKeyType="next"/>
                            <TextField label={t('mobile.support.organizationLabel')} optional placeholder={t('mobile.support.organizationPlaceholder')}
                                       value={organization} onChangeText={setOrganization} returnKeyType="next"/>
                            <TextField label={t('mobile.support.contactInfoLabel')} required placeholder={t('mobile.support.contactInfoPlaceholder')}
                                       value={contactInfo} onChangeText={setContactInput} autoCapitalize="none" autoCorrect={false} returnKeyType="next"/>
                        </>
                    ) : null}

                    <TextField label={t('mobile.support.messageLabel')} required placeholder={t('mobile.support.messagePlaceholder')}
                               value={message} onChangeText={setMessage} multiline/>
                    {formError ? <AppText variant="small" style={styles.errorText}>{formError}</AppText> : null}
                    <Button label={t('mobile.support.startButton')} icon={Send} loading={startThread.isPending} onPress={handleStartInquiry}/>
                </Card>
            ) : (
                <>
                    <Card>
                        <View style={styles.sessionHeader}>
                            <AppText variant="title" style={styles.flex}>{t('mobile.support.sessionTitle', {code: session.code})}</AppText>
                            {statusTone ? <Badge label={statusTone.label} background={statusTone.background} color={statusTone.color}/> : null}
                        </View>
                        <View style={styles.sessionMeta}>
                            <Badge icon={Radio} label={wsConnected ? t('mobile.support.liveRealtime') : t('mobile.support.liveSyncing')}
                                   background={wsConnected ? colors.primaryLight : colors.slateLight} color={wsConnected ? colors.primary : colors.slateDark}/>
                            <Badge label={formatSupportTopic(session.topic)} background={colors.slateLight} color={colors.slateDark}/>
                            <AppText variant="caption" numberOfLines={1} style={styles.flex}>{session.contactInfo}</AppText>
                        </View>
                        <Button size="sm" label={t('mobile.support.newSessionButton')} tone="secondary" icon={RotateCcw} onPress={() => void handleResetSession()}/>
                    </Card>

                    <Card style={styles.threadCard}>
                        {mergedMessages.map((msg, idx) => (
                            <SupportMessageBubble
                                key={msg.clientKey ?? msg.id}
                                message={msg}
                                youLabel={t('mobile.support.youSender')}
                                adminFallback={t('mobile.support.adminSender')}
                                receipt={resolveSupportMessageReceipt(mergedMessages, idx, 'VISITOR', locale)}
                                onRetry={msg.clientKey ? () => retry(msg.clientKey!) : undefined}
                            />
                        ))}
                        {adminTyping ? (
                            <View style={styles.typingPill} accessibilityLiveRegion="polite">
                                <View style={styles.typingDot}/>
                                <ScaledText style={styles.typingText}>{t('mobile.support.adminTyping')}</ScaledText>
                            </View>
                        ) : null}
                    </Card>

                    <Card>
                        <TextField label={t('mobile.support.messageLabel')} required placeholder={t('mobile.support.replyPlaceholder')}
                                   value={draft} onChangeText={handleDraftChange} multiline error={replyError}/>
                        <Button label={t('mobile.support.sendButton')} icon={Send} disabled={!draft.trim()} onPress={handleSendReply}/>
                    </Card>
                </>
            )}

            <SupportFaqCard/>

            <MobileSupportContactCard/>
        </Screen>
    );
}

const styles = StyleSheet.create({
    flex: {flex: 1},
    scrollClearance: {paddingBottom: spacing.xxl},
    aiCompact: {flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.card, padding: spacing.md, ...cardShadow},
    aiMascotBox: {width: 42, height: 42, borderRadius: radius.control, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center'},
    aiTitle: {color: colors.white, fontWeight: '700', fontSize: 15},
    aiDesc: {color: colors.headerSubWhite, marginTop: 1},
    senderSummary: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.control, backgroundColor: colors.slateLight},
    topicSection: {gap: spacing.xs},
    errorText: {color: colors.danger},
    sessionHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm},
    sessionMeta: {flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm},
    threadCard: {gap: spacing.md, minHeight: 300},
    bubbleWrap: {maxWidth: '88%', gap: spacing.xs},
    bubbleWrapVisitor: {alignSelf: 'flex-end', alignItems: 'flex-end'},
    bubbleWrapAdmin: {alignSelf: 'flex-start', alignItems: 'flex-start'},
    bubbleMeta: {fontSize: font.caption, color: colors.muted},
    bubble: {borderRadius: radius.card, paddingHorizontal: spacing.md, paddingVertical: spacing.sm},
    sendingBubble: {opacity: 0.7},
    bubbleVisitor: {backgroundColor: colors.primary, borderBottomRightRadius: spacing.xs},
    bubbleAdmin: {backgroundColor: colors.slateLight, borderBottomLeftRadius: spacing.xs},
    bubbleVisitorText: {color: colors.white},
    bubbleAdminText: {color: colors.text},
    typingPill: {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.control, backgroundColor: colors.slateLight},
    typingDot: {width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary},
    typingText: {fontSize: font.caption, fontWeight: '600', color: colors.slateDark},
    pressed: {opacity: 0.78},
});
