import {keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {billingKeys} from '@/shared/hooks/billing-query-keys';
import {queryKeys} from '@/shared/lib/query';
import {customerMissionService} from '@/api/customer-missions.api';
import {useOrderRealtimeSync} from '@/hooks/useOrders';
import {useAuth} from '@/providers/AuthContext';
import type {MissionInput, MissionStatus} from '@/shared/types/customer';
import type {
    MissionPermitUpsertInput,
    MissionReviewUpsertInput,
    SavedFlightSiteUpsertInput,
} from '@/shared/types/mission.types';
import type {OrderStatusGroup} from '@/shared/types/project.types';

/** Same cache keys as the web customer portal: ['session', userId, 'customer', ...]. */
function useCustomerKey() {
    const auth = useAuth();
    return {...auth, key: queryKeys.feature(auth.user?.id, 'customer')};
}

export function useSavedFlightSites() {
    const {key, can, permissionsReady} = useCustomerKey();
    return useQuery({
        queryKey: [...key, 'flight-sites'],
        queryFn: ({signal}) => customerMissionService.flightSites(signal),
        enabled: permissionsReady && can('MISSION_VIEW'),
    });
}

export function useMissionReview(id: number, enabled = true) {
    const {key, can, permissionsReady} = useCustomerKey();
    const valid = Number.isSafeInteger(id) && id > 0;
    return useQuery({
        queryKey: [...key, 'mission', id, 'review'],
        queryFn: ({signal}) => customerMissionService.getReview(id, signal),
        enabled: valid && enabled && permissionsReady && can('MISSION_VIEW'),
    });
}

export function useMissionTelemetryReplay(id: number, enabled = true) {
    const {key, can, permissionsReady} = useCustomerKey();
    const valid = Number.isSafeInteger(id) && id > 0;
    return useQuery({
        queryKey: [...key, 'mission', id, 'telemetry-replay'],
        queryFn: ({signal}) => customerMissionService.telemetryReplay(id, signal),
        enabled: valid && enabled && permissionsReady && can('MISSION_VIEW'),
    });
}

export function useMissionInspectionReport(id: number, enabled = true) {
    const {key, can, permissionsReady} = useCustomerKey();
    const valid = Number.isSafeInteger(id) && id > 0;
    return useQuery({
        queryKey: [...key, 'mission', id, 'inspection-report'],
        queryFn: ({signal}) => customerMissionService.inspectionReport(id, signal),
        enabled: valid && enabled && permissionsReady && can('MISSION_VIEW'),
    });
}

export function useServices() {
    const {key, can, permissionsReady} = useCustomerKey();
    return useQuery({
        queryKey: [...key, 'services'],
        queryFn: ({signal}) => customerMissionService.services(signal),
        enabled: permissionsReady && can('MISSION_VIEW'),
    });
}

/** The mission list, 20 at a time, loading the next page as the list scrolls. */
export function useMissionList(
    status?: MissionStatus,
    search = '',
    extra?: { projectId?: number; statusGroup?: OrderStatusGroup },
) {
    const {key, user, can, permissionsReady} = useCustomerKey();
    useOrderRealtimeSync();
    return useInfiniteQuery({
        queryKey: [...key, 'missions', 'infinite', {status, search, ...extra}],
        // "My orders": staff accounts may view every order, so the customer app asks for its own.
        queryFn: ({pageParam, signal}) =>
            customerMissionService.missions(pageParam, status, search, signal, {...extra, customerId: user?.id}),
        initialPageParam: 0,
        getNextPageParam: last => (last.page + 1 < last.totalPages ? last.page + 1 : undefined),
        placeholderData: keepPreviousData,
        enabled: permissionsReady && can('MISSION_VIEW'),
    });
}

export function useMissionDetail(id: number) {
    const {key, can, permissionsReady} = useCustomerKey();
    useOrderRealtimeSync({targetOrderId: id});
    const valid = Number.isSafeInteger(id) && id > 0;
    const detail = useQuery({
        queryKey: [...key, 'mission', id],
        queryFn: ({signal}) => customerMissionService.mission(id, signal),
        enabled: valid && permissionsReady && can('MISSION_VIEW'),
    });
    const accessible = detail.isSuccess;
    const timeline = useQuery({
        queryKey: [...key, 'mission', id, 'timeline'],
        queryFn: ({signal}) => customerMissionService.timeline(id, signal),
        enabled: accessible && can('MISSION_TIMELINE_VIEW'),
    });
    const media = useQuery({
        queryKey: [...key, 'mission', id, 'media'],
        queryFn: ({signal}) => customerMissionService.media(id, signal),
        enabled: accessible && can('MISSION_MEDIA_VIEW'),
    });
    return {detail, timeline, media};
}

export function useMissionActions() {
    const client = useQueryClient();
    const {key, user} = useCustomerKey();
    const opsKey = queryKeys.feature(user?.id, 'operations');
    const refresh = (id?: number) => Promise.all([
        client.invalidateQueries({queryKey: [...key, 'missions']}),
        id ? client.invalidateQueries({queryKey: [...key, 'mission', id]}) : undefined,
        client.invalidateQueries({queryKey: opsKey}),
        client.invalidateQueries({queryKey: billingKeys.customer(user?.id)}),
        client.invalidateQueries({queryKey: queryKeys.feature(user?.id, 'marketplace')}),
        client.invalidateQueries({queryKey: queryKeys.feature(user?.id, 'orders')}),
        client.invalidateQueries({queryKey: queryKeys.feature(user?.id, 'projects')}),
    ]);
    return {
        create: useMutation({mutationFn: (data: MissionInput) => customerMissionService.create(data), onSuccess: data => refresh(data.id), retry: false}),
        update: useMutation({
            mutationFn: ({id, data, expectedVersion}: { id: number; data: MissionInput; expectedVersion: number }) =>
                customerMissionService.update(id, data, expectedVersion),
            onSuccess: (_data, {id}) => refresh(id),
            onError: (err, {id}) => {
                if ((err as { status?: unknown } | null)?.status === 409) void refresh(id);
            },
            retry: false,
        }),
        submit: useMutation({mutationFn: (id: number) => customerMissionService.submit(id), onSettled: (_d, _e, id) => void refresh(id), retry: false}),
        cancel: useMutation({mutationFn: (id: number) => customerMissionService.cancel(id), onSettled: (_d, _e, id) => void refresh(id), retry: false}),
        clone: useMutation({
            mutationFn: (id: number) => customerMissionService.clone(id),
            onSuccess: data => refresh(data.id),
            retry: false,
        }),
        createFlightSite: useMutation({
            mutationFn: (data: SavedFlightSiteUpsertInput) => customerMissionService.createFlightSite(data),
            onSuccess: () => client.invalidateQueries({queryKey: [...key, 'flight-sites']}),
            retry: false,
        }),
        deleteFlightSite: useMutation({
            mutationFn: (id: number) => customerMissionService.deleteFlightSite(id),
            onSuccess: () => client.invalidateQueries({queryKey: [...key, 'flight-sites']}),
            retry: false,
        }),
        upsertReview: useMutation({
            mutationFn: ({id, data}: { id: number; data: MissionReviewUpsertInput }) =>
                customerMissionService.upsertReview(id, data),
            onSettled: (_d, _e, {id}) => {
                void refresh(id);
                void client.invalidateQueries({queryKey: [...key, 'mission', id, 'review']});
                void client.invalidateQueries({queryKey: [...key, 'mission', id, 'timeline']});
            },
            retry: false,
        }),
        upsertPermit: useMutation({
            mutationFn: ({id, data}: { id: number; data: MissionPermitUpsertInput }) =>
                customerMissionService.upsertPermit(id, data),
            onSettled: (_d, _e, {id}) => void refresh(id),
            retry: false,
        }),
        availability: useMutation({
            mutationFn: ({startTime, endTime}: { startTime: string; endTime: string }) => customerMissionService.availability(startTime, endTime),
            retry: false,
        }),
    };
}
