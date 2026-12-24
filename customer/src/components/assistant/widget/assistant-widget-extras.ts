// Per-portal (not synced): what the shared AssistantWidget needs that differs by portal.
export {OPEN_SUPPORT_WIDGET_EVENT as OPEN_SUPPORT_DOCK_EVENT} from '@/hooks/usePublicSupport';

export function assistantDisplayName(raw: string): string {
    return raw;
}
