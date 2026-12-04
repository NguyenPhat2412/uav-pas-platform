import {describe, expect, it} from 'vitest';
import {
    acceptanceInput,
    completionInput,
    failureInput,
    handoverEvidence,
    missionFormErrorKey,
    resourceRedispatchInput,
    uavRedispatchInput,
} from '@/utils/mission-workflows';

describe('utils/mission-workflows', () => {
    it('builds error keys and trims acceptance, completion, failure, and redispatch inputs', () => {
        expect(missionFormErrorKey('invalidDate')).toBe('opsMissions.errors.invalidDate');
        expect(acceptanceInput(7)).toEqual({expectedVersion: 7});
        expect(completionInput('  Done  ', '  Good  ')).toEqual({completionNote: 'Done', equipmentCondition: 'Good'});
        expect(failureInput('  Motor fault  ', '   ')).toEqual({failureReason: 'Motor fault', notes: undefined});
        expect(uavRedispatchInput(5, '  Swap  ')).toEqual({expectedCurrentUavId: 5, reason: 'Swap'});
        expect(uavRedispatchInput(5, '  Swap  ', 8)).toEqual({expectedCurrentUavId: 5, replacementUavId: 8, reason: 'Swap'});
        expect(resourceRedispatchInput(3, null, '  Remove  ')).toEqual({expectedVersion: 3, replacementId: null, reason: 'Remove'});
    });

    it('requires confirmed non-deleted OUTPUT/DOCUMENT evidence only for inspection/recording/data missions', () => {
        const media = [
            {mediaRole: 'INPUT', media: {id: 1, confirmed: true}},
            {mediaRole: 'OUTPUT', media: {id: 2, confirmed: false}},
            {mediaRole: 'DOCUMENT', media: {id: 3, confirmed: true, deleted: true}},
        ];
        expect(handoverEvidence('AREA_INSPECTION', media)).toEqual({required: true, count: 0, satisfied: false});
        expect(handoverEvidence('UAV_RENTAL', media)).toEqual({required: false, count: 0, satisfied: true});
        expect(handoverEvidence('DATA_COLLECTION', [...media, {mediaRole: 'OUTPUT', media: {id: 4, confirmed: true}}])).toEqual({
            required: true,
            count: 1,
            satisfied: true,
        });
    });
});
