import type {InvoiceStatus} from '@/shared/types/customer';
import type {RealtimeNotificationPopupPayload} from '@/shared/types/notification.types';
import type {OrderStatusGroup} from '@/shared/types/project.types';
import type {PublicSupportThreadSession, SupportAdminSummary, SupportChatMessage, SupportThread} from '@/shared/types/support.types';

export type SupportThreadItem = SupportThread;
export type SupportMessageItem = SupportChatMessage;

export type RealtimeClientFrame =
    | { type: 'PING' }
    | { type: 'SUBSCRIBE_VISITOR'; visitorToken: string }
    | { type: 'VISITOR_TYPING'; visitorToken: string; typing: boolean }
    | { type: 'ADMIN_TYPING'; threadId: number; typing: boolean };

export type RealtimeServerFrame =
    | { type: 'CONNECTED'; timestamp: string; authenticated: boolean; adminSupport: boolean }
    | { type: 'PONG'; timestamp: string }
    | { type: 'SUBSCRIBED_VISITOR'; visitorToken: string; timestamp: string }
    | { type: 'SUPPORT_THREAD_UPDATED'; timestamp: string; session: PublicSupportThreadSession }
    | { type: 'SUPPORT_ADMIN_TYPING'; timestamp: string; threadId: number; senderName?: string; typing: boolean }
    | { type: 'SUPPORT_THREAD_DELETED'; timestamp: string; threadId: number; summary?: SupportAdminSummary }
    | { type: 'ADMIN_SUPPORT_UPDATED'; timestamp: string; thread: SupportThreadItem; messages?: SupportMessageItem[]; summary?: SupportAdminSummary }
    | { type: 'SUPPORT_SUMMARY_UPDATED'; timestamp: string; summary: SupportAdminSummary }
    | { type: 'SUPPORT_VISITOR_TYPING'; timestamp: string; threadId: number; senderName?: string; typing: boolean }
    | { type: 'INVOICE_UPDATED'; timestamp: string; invoiceId: number; invoiceCode: string; status: InvoiceStatus | string }
    | { type: 'ORDER_UPDATED'; timestamp?: string; missionId: number; orderId?: number; status: string; statusGroup?: OrderStatusGroup }
    | { type: 'NOTIFICATION_CREATED'; timestamp: string; notification: RealtimeNotificationPopupPayload; unreadCount: number; screenPopup?: boolean; desktopOs?: boolean }
    | { type: 'NOTIFICATION_UNREAD_SYNC'; timestamp: string; unreadCount: number };

export interface RealtimeSocketLike {
    readonly readyState: number;
    onopen: (() => void) | null;
    onmessage: ((event: { data?: unknown }) => void) | null;
    onerror: (() => void) | null;
    onclose: ((event?: { code?: number; reason?: string }) => void) | null;
    send(data: string): void;
    close(code?: number, reason?: string): void;
}

export type RealtimeSocketConstructor = new (url: string) => RealtimeSocketLike;

export interface RealtimeWsOptions {
    getBaseUrl: () => string;
    getAccessTokenSync?: () => string | null;
    getAccessTokenAsync?: () => Promise<string | null>;
    refreshAccessToken?: () => Promise<string | null>;
    onSessionRevoked?: () => void;
    getVisitorTokenAsync?: () => Promise<string | null>;
    getWebSocket?: () => RealtimeSocketConstructor | undefined;
    heartbeatMs?: number;
    backoffBaseMs?: number;
    backoffMaxMs?: number;
}
