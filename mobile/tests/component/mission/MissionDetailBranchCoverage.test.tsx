import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, screen, waitFor} from '@testing-library/react';
import {Alert, Linking, Platform} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {MissionDetailScreen} from '@/components/mission/MissionDetailScreen';
import {CustomerHandoverReviewCard} from '@/components/mission/CustomerHandoverReviewCard';
import {MissionPermitCard, PermitStatusBadge} from '@/components/mission/MissionPermitCard';
import {renderWithProviders} from '../_setup/render';
import {loading, m, mutations, q} from '../_setup/query';
import {events, media, mission, review} from '../_setup/fixtures';
import {nav} from '../_setup/native-mocks';
import {authState, resetAuth} from '../_setup/auth-mock';
import {toast} from '../_setup/toast-mock';

const h = vi.hoisted(() => ({
    detail: {} as Record<string, unknown>,
    actions: {} as Record<string, ReturnType<typeof m>>,
    upload: {} as ReturnType<typeof m>,
    download: {} as ReturnType<typeof m>,
    reviewQuery: {} as Record<string, unknown>,
    airspace: undefined as Record<string, unknown> | undefined,
    datePickerOnChange: [] as Array<(e: unknown, d?: Date) => void>,
}));

vi.mock('@react-native-community/datetimepicker', () => ({
    default: ({onChange}: { onChange?: (e: unknown, d?: Date) => void }) => {
        const idx = h.datePickerOnChange.length;
        if (onChange) h.datePickerOnChange.push(onChange);
        return React.createElement('button', {
            type: 'button',
            'data-testid': 'date-picker',
            onClick: () =>
                onChange?.({}, new Date(idx % 2 === 0 ? '2026-12-20T08:00:00' : '2026-12-20T18:00:00')),
        });
    },
}));

vi.mock('@/providers/AuthContext', () => import('../_setup/auth-mock'));
vi.mock('@/providers/ToastContext', () => import('../_setup/toast-mock'));
vi.mock('@/hooks/useCustomerMissions', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {
        useMissionDetail: () => h.detail,
        useMissionActions: () => h.actions,
        useMissionReview: () => h.reviewQuery,
        useMissionTelemetryReplay: () => mkQ(undefined),
        useMissionInspectionReport: () => mkQ(undefined),
    };
});
vi.mock('@/hooks/useAirspace', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {useMissionAirspaceCheck: () => mkQ(h.airspace)};
});
vi.mock('@/hooks/useWeather', async () => {
    const {q: mkQ} = await import('../_setup/query');
    return {useMissionWeather: () => mkQ(undefined)};
});
vi.mock('@/hooks/useMissionUpload', () => ({
    useMissionUpload: () => h.upload,
    useMediaDownload: () => h.download,
}));

describe('MissionDetail, Review & Permit branch coverage', () => {
    beforeEach(() => {
        resetAuth();
        authState.user = {id: 1, username: 'customer1'};
        nav.params = {id: '42'};
        h.datePickerOnChange = [];
        h.actions = mutations({id: 99, code: 'MS-CLONE'}) as unknown as Record<string, ReturnType<typeof m>>;
        h.upload = m({media: {id: 77}});
        h.download = m({url: 'https://files.example/doc.pdf'});
        h.reviewQuery = q(review({reviewed: false, deliverablesAccepted: false}));
        h.airspace = {clear: false, blocked: false, requiresPermit: true, clearance: 'PERMIT_REQUIRED', violations: []};
        toast.show.mockClear();
        vi.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    });

    test('covers MissionDetailScreen past reschedule failure, camera permission denied, upload/download errors, ios maps, and loading/empty media & timeline', async () => {
        // 1) Past DRAFT mission: rescheduleAndSubmit fails (line 89), camera permission denied (lines 121-124), upload error (line 143), download error (line 149)
        h.actions.update = {...m(), mutateAsync: vi.fn().mockRejectedValueOnce(new Error('update failed'))};
        h.actions.clone = {...m(), isPending: true};
        h.upload = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onError?: (e: unknown) => void }) => {
                opts?.onError?.(new Error('upload err'));
                opts?.onError?.('non-error-obj');
            }),
        };
        h.download = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onError?: (e: unknown) => void }) => opts?.onError?.(new Error('dl'))),
        };
        vi.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
            buttons?.[0]?.onPress?.();
        });
        vi.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({granted: false} as never);
        vi.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
            canceled: false,
            assets: [{uri: 'file:///x.jpg', mimeType: undefined, fileName: undefined, fileSize: undefined}],
        } as never);

        const origOS = Platform.OS;
        Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});

        h.detail = {
            detail: q(
                mission({
                    status: 'DRAFT',
                    customerId: 1,
                    startTime: '2020-01-01T08:00:00',
                    locationName: '',
                    description: '',
                    permit: null,
                }),
            ),
            timeline: q([
                {...events()[0], note: undefined, description: undefined, createdAt: undefined},
            ]),
            media: q([media({createdAt: undefined})]),
        };

        const {unmount} = renderWithProviders(<MissionDetailScreen/>);
        for (const btn of screen.getAllByRole('button')) fireEvent.click(btn);
        await waitFor(() => expect(toast.show).toHaveBeenCalled());
        unmount();
        Object.defineProperty(Platform, 'OS', {value: origOS, configurable: true});

        // 2) DELIVERED mission with pending media/timeline, then empty media/timeline + marketplace review
        h.detail = {
            detail: q(mission({status: 'DELIVERED', customerId: 1, listingId: 5, permit: null})),
            timeline: loading(),
            media: loading(),
        };
        const {unmount: u2} = renderWithProviders(<MissionDetailScreen/>);
        u2();

        h.detail = {
            detail: q(mission({status: 'DELIVERED', customerId: 1, subscriptionId: 3, permit: null})),
            timeline: q([]),
            media: q([]),
        };
        renderWithProviders(<MissionDetailScreen/>);
    });

    test('covers CustomerHandoverReviewCard unreviewed, reviewed-unaccepted, locked-accepted, stars, checkbox, comment, success & error', async () => {
        h.actions.upsertReview = {
            ...m(),
            mutate: vi.fn((_v: unknown, opts?: { onSuccess?: () => void; onError?: (e: unknown) => void }) => {
                opts?.onSuccess?.();
                opts?.onError?.(new Error('review fail'));
            }),
        };

        // 1) Unreviewed marketplace mission -> click stars, toggle accept checkbox to false (dispute hint), enter comment, submit
        h.reviewQuery = q(undefined);
        const {unmount: u1} = renderWithProviders(<CustomerHandoverReviewCard missionId={42} isMarketplace={true}/>);
        const starButtons = screen.getAllByRole('button', {name: /\/5/});
        fireEvent.click(starButtons[3]); // overall 4
        fireEvent.click(starButtons[8]); // dataQuality 4
        fireEvent.click(starButtons[13]); // timeliness 4
        const cb = screen.getByRole('checkbox');
        fireEvent.click(cb); // false -> rejectDisputeHint
        fireEvent.change(screen.getByRole('textbox'), {target: {value: 'Cần bổ sung file orthomosaic'}});
        const allBtns1 = screen.getAllByRole('button');
        fireEvent.click(allBtns1[allBtns1.length - 1]);
        expect(h.actions.upsertReview.mutate).toHaveBeenCalled();
        expect(toast.show).toHaveBeenCalled();
        u1();

        // 2) Reviewed but NOT accepted, null sub-ratings & null comment -> fallback branches (lines 72-78)
        h.reviewQuery = q({
            reviewed: true,
            deliverablesAccepted: false,
            overallRating: null,
            dataQualityRating: null,
            timelinessRating: null,
            comment: null,
        });
        const {unmount: u2} = renderWithProviders(<CustomerHandoverReviewCard missionId={42} isMarketplace={false}/>);
        const allBtns2 = screen.getAllByRole('button');
        fireEvent.click(allBtns2[allBtns2.length - 1]);
        u2();

        // 3) Reviewed AND deliverablesAccepted=true -> lockedAccepted=true (lines 62, 77, 106-116, 152)
        h.reviewQuery = q({
            reviewed: true,
            deliverablesAccepted: true,
            overallRating: 5,
            dataQualityRating: 5,
            timelinessRating: 5,
            comment: 'Xuất sắc',
        });
        renderWithProviders(<CustomerHandoverReviewCard missionId={42} isMarketplace={true}/>);
        expect(screen.getByRole('checkbox').getAttribute('aria-disabled')).toBe('true');
    });

    test('covers MissionPermitCard all statuses, full edit form, date pickers, scan upload/chip, cancel, and verify approve & reject', () => {
        renderWithProviders(
            <>
                <PermitStatusBadge status="NOT_REQUIRED"/>
                <PermitStatusBadge status="PENDING"/>
                <PermitStatusBadge status="SUBMITTED"/>
                <PermitStatusBadge status="VERIFIED"/>
                <PermitStatusBadge status="REJECTED"/>
            </>,
        );

        const onUpsert = vi.fn((_d, done) => done());
        const onVerify = vi.fn((_d, done) => done());
        const onOpenScan = vi.fn();
        const onUploadScan = vi.fn(cb => cb?.(77));

        const mSubmitted = mission({
            status: 'CONFIRMED',
            customerId: 1,
            flightPlan: null,
            permit: {
                status: 'SUBMITTED',
                permitNumber: 'GP-2026-01',
                permitAuthority: 'BQP',
                validFrom: '2026-12-10T07:00:00',
                validUntil: '2026-12-10T18:00:00',
                maxAltitudeMeters: 120,
                permitMediaId: 999, // unmatched -> fallback #999 (line 146)
                verifiedBy: 'ops-admin',
                verifiedAt: '2026-12-09T12:00:00Z',
                note: 'Đã kiểm tra',
            } as never,
        });

        const {unmount} = renderWithProviders(
            <MissionPermitCard
                mission={mSubmitted}
                mediaItems={[media()]}
                allowVerify={true}
                onUpsert={onUpsert}
                onVerify={onVerify}
                onOpenScan={onOpenScan}
                onUploadScan={onUploadScan}
            />,
        );

        // Open scan
        fireEvent.click(screen.getByRole('button', {name: /xem bản scan giấy phép/i}));
        expect(onOpenScan).toHaveBeenCalledWith(999);

        // Approve & Reject verify (lines 302, 310)
        const verifyInput = screen.getByRole('textbox');
        fireEvent.change(verifyInput, {target: {value: 'Hợp lệ'}});
        fireEvent.click(screen.getByRole('button', {name: /xác nhận hợp lệ/i}));
        fireEvent.click(screen.getByRole('button', {name: /từ chối phép bay/i}));
        expect(onVerify).toHaveBeenCalledTimes(2);

        // Enter edit mode, update all fields, date pickers, scan chip, upload scan, and save (lines 226-285)
        fireEvent.click(screen.getByRole('button', {name: /cập nhật giấy phép bay/i}));
        const editInputs = screen.getAllByRole('textbox');
        fireEvent.change(editInputs[0], {target: {value: 'GP-2026-99'}});
        fireEvent.change(editInputs[1], {target: {value: 'Cục Tác Chiến'}});
        fireEvent.change(editInputs[2], {target: {value: '150'}});
        fireEvent.change(editInputs[3], {target: {value: 'Ghi chú mới'}});

        const pickers = screen.getAllByTestId('date-picker');
        pickers.forEach(p => fireEvent.click(p));

        // Upload scan button triggers callback updating permitMediaId (line 265)
        fireEvent.click(screen.getByRole('button', {name: /tải ảnh \/ bản scan lên/i}));
        expect(onUploadScan).toHaveBeenCalled();

        // Click chip option
        fireEvent.click(screen.getByText(/chưa đính kèm tệp/i));

        // Save permit
        fireEvent.click(screen.getByRole('button', {name: /lưu hồ sơ phép bay/i}));
        expect(onUpsert).toHaveBeenCalled();

        // Enter edit mode again and click Cancel (line 285)
        fireEvent.click(screen.getByRole('button', {name: /cập nhật giấy phép bay/i}));
        fireEvent.click(screen.getByRole('button', {name: /^hủy$/i}));
        unmount();

        // Empty permit without scan upload button (lines 129-130, 209, 214-215)
        renderWithProviders(
            <MissionPermitCard
                mission={mission({status: 'DRAFT', customerId: 1, permit: null, startTime: '', expectedEndTime: ''})}
                onUpsert={onUpsert}
            />,
        );
        fireEvent.click(screen.getByRole('button', {name: /khai báo giấy phép bay/i}));
    });
});
