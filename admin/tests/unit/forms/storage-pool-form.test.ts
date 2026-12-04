import {describe, expect, it} from 'vitest';
import {
    buildGoogleOAuthAuthorizeInput,
    buildStoragePolicyInput,
    buildStorageR2MigrationInput,
    clampDriveMaxUsagePercent,
    clampDrivePriorityWeight,
    clampStorageTieredMb,
    formatStorageRoutedModulesCsv,
    parseStorageRoutedModules,
    toggleStorageRouteTag,
    validateAndBuildDriveNodeCreateInput,
    validateAndBuildDriveNodeUpdateInput,
    validateGoogleOAuthConfigInput,
} from '@/forms/storage-pool-form';

describe('forms/storage-pool-form', () => {
    it('clamps tiered MB (1..100), priority weight (1..1000), and max usage percent (50..99)', () => {
        expect(clampStorageTieredMb('0')).toBe(5); // 0 is falsy -> fallback 5
        expect(clampStorageTieredMb('-5')).toBe(1);
        expect(clampStorageTieredMb('250')).toBe(100);
        expect(clampDrivePriorityWeight('0')).toBe(100);
        expect(clampDrivePriorityWeight('9999')).toBe(1000);
        expect(clampDriveMaxUsagePercent('10')).toBe(50);
        expect(clampDriveMaxUsagePercent('105')).toBe(99);
    });

    it('parses, formats, and toggles storage routed module tags with ALL semantics', () => {
        expect(parseStorageRoutedModules(null)).toEqual(['ALL']);
        expect(parseStorageRoutedModules(' , ')).toEqual(['ALL']);
        expect(parseStorageRoutedModules('video, training')).toEqual(['VIDEO', 'TRAINING']);
        expect(formatStorageRoutedModulesCsv([])).toBe('ALL');
        expect(formatStorageRoutedModulesCsv(['VIDEO', 'IMAGE'])).toBe('VIDEO,IMAGE');

        expect(toggleStorageRouteTag(['ALL'], 'VIDEO')).toEqual(['VIDEO']);
        expect(toggleStorageRouteTag(['VIDEO'], 'VIDEO')).toEqual(['ALL']);
        expect(toggleStorageRouteTag(['VIDEO', 'IMAGE'], 'ALL')).toEqual(['ALL']);
        expect(toggleStorageRouteTag(['VIDEO'], 'IMAGE')).toEqual(['VIDEO', 'IMAGE']);
    });

    it('builds storage policy, OAuth config/authorize, node create/update, and R2 migration payloads with validation', () => {
        expect(
            buildStoragePolicyInput({
                primaryBackend: 'HYBRID_TIERED',
                allocationStrategy: 'MOST_FREE_SPACE',
                fallbackToR2: true,
                tieredMb: '10',
            }),
        ).toEqual({
            primaryBackend: 'HYBRID_TIERED',
            allocationStrategy: 'MOST_FREE_SPACE',
            fallbackToR2: true,
            tieredSmallFileMaxBytes: 10 * 1024 * 1024,
        });

        expect(validateGoogleOAuthConfigInput({clientId: '  ', clientSecret: 'x'})).toEqual({
            ok: false,
            errorKey: 'oauthClientRequired',
        });
        expect(validateGoogleOAuthConfigInput({clientId: ' cid ', clientSecret: '  '})).toEqual({
            ok: true,
            data: {clientId: 'cid', clientSecret: undefined},
        });

        expect(
            buildGoogleOAuthAuthorizeInput({
                displayName: ' Drive 1 ',
                rootFolderId: '  ',
                priorityWeight: '50',
                maxUsagePercent: '85',
                selectedModules: ['VIDEO'],
                returnOrigin: 'https://admin.uav.vn',
            }),
        ).toEqual({
            displayName: 'Drive 1',
            rootFolderId: undefined,
            priorityWeight: 50,
            maxUsagePercent: 85,
            routedModules: 'VIDEO',
            returnOrigin: 'https://admin.uav.vn',
        });

        expect(
            validateAndBuildDriveNodeUpdateInput({
                displayName: ' ',
                enabled: true,
                priorityWeight: '100',
                maxUsagePercent: '90',
                selectedModules: ['ALL'],
                rootFolderId: '',
            }),
        ).toEqual({ok: false, errorKey: 'nameRequired'});

        expect(
            validateAndBuildDriveNodeUpdateInput({
                displayName: ' Drive A ',
                enabled: false,
                priorityWeight: '200',
                maxUsagePercent: '90',
                selectedModules: ['TRAINING'],
                rootFolderId: ' folder-1 ',
            }),
        ).toEqual({
            ok: true,
            data: {
                displayName: 'Drive A',
                enabled: false,
                priorityWeight: 200,
                maxUsagePercent: 90,
                routedModules: 'TRAINING',
                rootFolderId: 'folder-1',
            },
        });

        const baseCreate = {
            displayName: 'Node 1',
            rootFolderId: '',
            priorityWeight: '100',
            maxUsagePercent: '90',
            selectedModules: ['ALL'],
            manualClientId: ' cid ',
            manualClientSecret: '',
            refreshToken: '',
            serviceAccountJson: '',
        };
        expect(validateAndBuildDriveNodeCreateInput({...baseCreate, displayName: ' ', tab: 'oauth_manual'})).toEqual({
            ok: false,
            errorKey: 'nameRequired',
        });
        expect(validateAndBuildDriveNodeCreateInput({...baseCreate, tab: 'oauth_manual'})).toEqual({
            ok: false,
            errorKey: 'refreshTokenRequired',
        });
        expect(validateAndBuildDriveNodeCreateInput({...baseCreate, tab: 'oauth_manual', refreshToken: ' rt-1 '})).toMatchObject({
            ok: true,
            data: {authType: 'OAUTH2', refreshToken: 'rt-1', clientId: 'cid', clientSecret: undefined},
        });
        expect(validateAndBuildDriveNodeCreateInput({...baseCreate, tab: 'service_account'})).toEqual({
            ok: false,
            errorKey: 'saJsonRequired',
        });
        expect(
            validateAndBuildDriveNodeCreateInput({...baseCreate, tab: 'service_account', serviceAccountJson: '{"type":"sa"}'}),
        ).toMatchObject({
            ok: true,
            data: {authType: 'SERVICE_ACCOUNT', serviceAccountJson: '{"type":"sa"}'},
        });

        expect(buildStorageR2MigrationInput({batchSize: 500, deleteFromR2: true, targetNodeId: 'auto'})).toEqual({
            limit: 200,
            deleteSourceFromR2: true,
            targetNodeId: null,
        });
        expect(buildStorageR2MigrationInput({batchSize: 0, deleteFromR2: false, targetNodeId: '7'})).toEqual({
            limit: 25,
            deleteSourceFromR2: false,
            targetNodeId: 7,
        });
    });
});
