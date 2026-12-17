import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {
    AlertOctagon,
    AlertTriangle,
    CheckCircle2,
    Navigation,
    Play,
    ShieldCheck,
    XCircle,
} from 'lucide-react-native';
import {AppText, Button, Card, SectionTitle, TextField} from '@/components/ui';
import {canSubmitCompletion, canSubmitFailure, canSubmitReasonNote} from '@/forms/field-report-form';
import {useI18n} from '@/providers/I18nContext';
import {colors, spacing} from '@/styles/tokens';

export {OperationsRehearsalSimulationCard} from './OperationsRehearsalSimulationCard';

export function OperationsLifecycleActionsCard({
    controls,
    takeoffAllowed,
    evidence,
    confirmLoading,
    acceptLoading,
    readyLoading,
    startLoading,
    rejectLoading,
    conflictLoading,
    completeLoading,
    failLoading,
    forceFailLoading,
    cancelLoading = false,
    onConfirm,
    onAccept,
    onReady,
    onStart,
    onReject,
    onConflict,
    onComplete,
    onFail,
    onForceFail,
    onCancel,
}: {
    controls: {
        confirm: boolean;
        reject: boolean;
        accept: boolean;
        ready: boolean;
        start: boolean;
        complete: boolean;
        fail: boolean;
        forceFail: boolean;
        conflict: boolean;
        cancel?: boolean;
    };
    takeoffAllowed: boolean;
    evidence: { required: boolean; count: number; satisfied: boolean };
    confirmLoading: boolean;
    acceptLoading: boolean;
    readyLoading: boolean;
    startLoading: boolean;
    rejectLoading: boolean;
    conflictLoading: boolean;
    completeLoading: boolean;
    failLoading: boolean;
    forceFailLoading: boolean;
    cancelLoading?: boolean;
    onConfirm: () => void;
    onAccept: () => void;
    onReady: () => void;
    onStart: () => void;
    onReject: (reason: string, onDone: () => void) => void;
    onConflict: (note: string, onDone: () => void) => void;
    onComplete: (completionNote: string, equipmentCondition: string, onDone: () => void) => void;
    onFail: (failureReason: string, failureNotes: string, onDone: () => void) => void;
    onForceFail: (failureReason: string, failureNotes: string, onDone: () => void) => void;
    onCancel?: () => void;
}) {
    const {t} = useI18n();
    const [activeForm, setActiveForm] = useState<'none' | 'reject' | 'conflict' | 'complete' | 'fail' | 'forceFail'>('none');
    const [reasonText, setReasonText] = useState('');
    const [completionNote, setCompletionNote] = useState('');
    const [equipmentCondition, setEquipmentCondition] = useState('');
    const [failureReason, setFailureReason] = useState('');
    const [failureNotes, setFailureNotes] = useState('');

    return (
        <Card>
            <SectionTitle title={t('opsMissions.overview.quickActions.title')}/>

            <View style={styles.actions}>
                {controls.confirm && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.confirm')}
                        icon={CheckCircle2}
                        loading={confirmLoading}
                        onPress={onConfirm}
                        style={styles.actionBtn}
                    />
                )}
                {controls.accept && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.accept')}
                        icon={ShieldCheck}
                        loading={acceptLoading}
                        onPress={onAccept}
                        style={styles.actionBtn}
                    />
                )}
                {controls.ready && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.ready')}
                        icon={Navigation}
                        tone="secondary"
                        loading={readyLoading}
                        onPress={onReady}
                        style={styles.actionBtn}
                    />
                )}
                {controls.start && (
                    <Button
                        size="sm"
                        label={t('mobile.ops.actions.startFlight')}
                        icon={Play}
                        disabled={!takeoffAllowed}
                        loading={startLoading}
                        onPress={onStart}
                        style={styles.actionBtn}
                    />
                )}
                {controls.complete && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.complete')}
                        icon={CheckCircle2}
                        onPress={() => setActiveForm(activeForm === 'complete' ? 'none' : 'complete')}
                        style={styles.actionBtn}
                    />
                )}
                {controls.fail && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.fail')}
                        icon={AlertOctagon}
                        tone="danger"
                        onPress={() => setActiveForm(activeForm === 'fail' ? 'none' : 'fail')}
                        style={styles.actionBtn}
                    />
                )}
                {controls.forceFail && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.forceFail')}
                        icon={AlertOctagon}
                        tone="danger"
                        onPress={() => setActiveForm(activeForm === 'forceFail' ? 'none' : 'forceFail')}
                        style={styles.actionBtn}
                    />
                )}
                {controls.reject && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.reject')}
                        icon={XCircle}
                        tone="danger"
                        onPress={() => setActiveForm(activeForm === 'reject' ? 'none' : 'reject')}
                        style={styles.actionBtn}
                    />
                )}
                {controls.conflict && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.conflict')}
                        icon={AlertTriangle}
                        tone="ghost"
                        onPress={() => setActiveForm(activeForm === 'conflict' ? 'none' : 'conflict')}
                        style={styles.conflictBtn}
                    />
                )}
                {controls.cancel && onCancel && (
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.actions.cancel')}
                        icon={XCircle}
                        tone="ghost"
                        loading={cancelLoading}
                        onPress={onCancel}
                        style={styles.conflictBtn}
                    />
                )}
            </View>

            {activeForm === 'reject' && controls.reject && (
                <View style={styles.inlineForm}>
                    <TextField label={t('opsMissions.detail.note.reason')} required value={reasonText} onChangeText={setReasonText} multiline/>
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.confirm.reject.submit')}
                        tone="danger"
                        disabled={!canSubmitReasonNote(reasonText)}
                        loading={rejectLoading}
                        onPress={() => onReject(reasonText, () => { setReasonText(''); setActiveForm('none'); })}
                    />
                </View>
            )}

            {activeForm === 'conflict' && controls.conflict && (
                <View style={styles.inlineForm}>
                    <TextField label={t('opsMissions.detail.note.reason')} required value={reasonText} onChangeText={setReasonText} multiline/>
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.confirm.conflict.submit')}
                        disabled={!canSubmitReasonNote(reasonText)}
                        loading={conflictLoading}
                        onPress={() => onConflict(reasonText, () => { setReasonText(''); setActiveForm('none'); })}
                    />
                </View>
            )}

            {activeForm === 'complete' && controls.complete && (
                <View style={styles.inlineForm}>
                    <AppText variant="small">
                        {evidence.required
                            ? t('opsMissions.detail.complete.evidenceCount', {count: evidence.count})
                            : t('opsMissions.detail.complete.evidenceOptional')}
                    </AppText>
                    <TextField label={t('opsMissions.detail.note.result')} required value={completionNote} onChangeText={setCompletionNote} multiline/>
                    <TextField
                        label={t('opsMissions.detail.note.equipmentCondition')} required
                        hint={t('opsMissions.detail.note.equipmentConditionHint')}
                        value={equipmentCondition}
                        onChangeText={setEquipmentCondition}
                    />
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.confirm.complete.submit')}
                        icon={CheckCircle2}
                        disabled={!canSubmitCompletion(completionNote, equipmentCondition) || !evidence.satisfied}
                        loading={completeLoading}
                        onPress={() => onComplete(completionNote, equipmentCondition, () => {
                            setCompletionNote('');
                            setEquipmentCondition('');
                            setActiveForm('none');
                        })}
                    />
                </View>
            )}

            {activeForm === 'fail' && controls.fail && (
                <View style={styles.inlineForm}>
                    <TextField label={t('opsMissions.detail.note.failureReason')} required value={failureReason} onChangeText={setFailureReason}/>
                    <TextField label={t('opsMissions.detail.note.incident')} optional value={failureNotes} onChangeText={setFailureNotes} multiline/>
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.confirm.fail.submit')}
                        tone="danger"
                        disabled={!canSubmitFailure(failureReason, failureNotes)}
                        loading={failLoading}
                        onPress={() => onFail(failureReason, failureNotes, () => {
                            setFailureReason('');
                            setFailureNotes('');
                            setActiveForm('none');
                        })}
                    />
                </View>
            )}

            {activeForm === 'forceFail' && controls.forceFail && (
                <View style={styles.inlineForm}>
                    <AppText variant="small">{t('opsMissions.detail.forceFailWarning')}</AppText>
                    <TextField label={t('opsMissions.detail.note.failureReason')} required value={failureReason} onChangeText={setFailureReason}/>
                    <TextField label={t('opsMissions.detail.note.incident')} optional value={failureNotes} onChangeText={setFailureNotes} multiline/>
                    <Button
                        size="sm"
                        label={t('opsMissions.detail.confirm.forceFail.submit')}
                        tone="danger"
                        disabled={!canSubmitFailure(failureReason, failureNotes)}
                        loading={forceFailLoading}
                        onPress={() => onForceFail(failureReason, failureNotes, () => {
                            setFailureReason('');
                            setFailureNotes('');
                            setActiveForm('none');
                        })}
                    />
                </View>
            )}
        </Card>
    );
}

const styles = StyleSheet.create({
    actions: {flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap'},
    actionBtn: {flexGrow: 1, flexBasis: '45%', minWidth: 136},
    conflictBtn: {flexGrow: 1, flexBasis: '45%', minWidth: 136, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface},
    inlineForm: {
        gap: spacing.sm,
        paddingTop: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: colors.border,
    },
});
