import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {test} from 'vitest';
import * as apiMsgMod from '@/lib/api/messages';
import * as missionForm from '@/forms/mission-form';
import * as opsForm from '../../../../../operations/src/forms/operations-mission-form';

const hasSiblingPortals =
    existsSync(new URL('../../../../../customer/package.json', import.meta.url)) &&
    existsSync(new URL('../../../../../operations/package.json', import.meta.url));

test('airspace and permit error codes map across operations-mission-form, mission-form, and apiMessages', {skip: !hasSiblingPortals}, () => {
    for (const code of [
        'AIRSPACE_PROHIBITED_ZONE',
        'MISSION_PERMIT_REQUIRED',
        'MISSION_PERMIT_EXPIRED',
        'MISSION_PERMIT_ALTITUDE_EXCEEDED',
    ]) {
        assert.equal(opsForm.OPERATIONS_MISSION_ERROR_CODES.has(code), true, `${code} in operations form`);
        assert.deepEqual(opsForm.operationsMissionNotice({status: 400, code}, 'fallback'), {
            key: `opsMissions.apiErrors.${code}`,
        });
        const customerText = missionForm.missionFormError({status: 400, code});
        assert.equal(customerText.length > 10, true, `${code} customer message`);
        for (const locale of ['vi', 'en', 'ja']) {
            assert.ok(apiMsgMod.apiMessages[locale][code], `${code} in apiMessages.${locale}`);
        }
        assert.equal(apiMsgMod.apiMessageCodes[code], code);
    }
});
