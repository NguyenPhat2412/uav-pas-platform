import {describe, expect, test} from 'vitest';
import {
    acceptanceInput,
    completionInput,
    failureInput,
    handoverEvidence,
    missionEventNote,
    missionFormErrorKey,
    reservationQuantity,
    resourceRedispatchInput,
    uavRedispatchInput,
} from '@/shared/utils/mission-workflows';

describe('shared/utils/mission-workflows', () => {
    test('shapes mission event notes, workflow payloads, and redispatch inputs', () => {
        expect(missionFormErrorKey('conflict')).toBe('opsMissions.errors.conflict');
        expect(missionEventNote('  windy  ')).toBe('windy');
        expect(acceptanceInput(4)).toEqual({expectedVersion: 4});
        expect(completionInput('  Done  ', '  Clean  ')).toEqual({completionNote: 'Done', equipmentCondition: 'Clean'});
        expect(completionInput('Done')).toEqual({completionNote: 'Done', equipmentCondition: ''});
        expect(failureInput('  Gust  ', '  Landed  ')).toEqual({failureReason: 'Gust', notes: 'Landed'});
        expect(failureInput('Gust', '   ')).toEqual({failureReason: 'Gust', notes: undefined});
        expect(reservationQuantity('3')).toBe(3);

        expect(uavRedispatchInput(10, '  Battery fault  ', 11)).toEqual({
            expectedCurrentUavId: 10,
            replacementUavId: 11,
            reason: 'Battery fault',
        });
        expect(uavRedispatchInput(10, '  Unassign  ')).toEqual({
            expectedCurrentUavId: 10,
            reason: 'Unassign',
        });
        expect(resourceRedispatchInput(2, null, '  Reassign  ')).toEqual({
            expectedVersion: 2,
            replacementId: null,
            reason: 'Reassign',
        });
    });

    test('handoverEvidence enforces confirmed non-deleted OUTPUT/DOCUMENT media for inspection/recording/data missions', () => {
        const mixedMedia = [
            {mediaRole: 'INPUT', media: {id: 1, confirmed: true}},
            {mediaRole: 'OUTPUT', media: {id: 2, confirmed: false}},
            {mediaRole: 'DOCUMENT', media: {id: 3, confirmed: true, deleted: true}},
        ];
        expect(handoverEvidence('AREA_INSPECTION', mixedMedia)).toEqual({required: true, count: 0, satisfied: false});
        expect(handoverEvidence('UAV_RENTAL', mixedMedia)).toEqual({required: false, count: 0, satisfied: true});

        const validMedia = [...mixedMedia, {mediaRole: 'OUTPUT', media: {id: 4, confirmed: true}}];
        expect(handoverEvidence('DATA_COLLECTION', validMedia)).toEqual({required: true, count: 1, satisfied: true});
    });
});
