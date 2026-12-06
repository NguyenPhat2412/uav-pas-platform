package com.uav.platform.transport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.uav.platform.dto.record.RealtimeSessionPrincipal;
import com.uav.platform.dto.response.PublicSupportThreadSessionResponse;
import com.uav.platform.dto.response.SupportAdminSummaryResponse;
import com.uav.platform.dto.response.SupportThreadResponse;
import com.uav.platform.error.SystemException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

class SonarBranch2TransportSecurityTest {

    @AfterEach
    void clearTxSync() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    // ==================== PublicAddressPolicy ====================

    @Test
    void publicAddressPolicy_parseValidAndInvalidUrls() {
        URI https = PublicAddressPolicy.parse("  https://example.com/hook  ");
        assertThat(https.getHost()).isEqualTo("example.com");

        URI http = PublicAddressPolicy.parse("http://8.8.8.8:8080/cb");
        assertThat(http.getPort()).isEqualTo(8080);

        URI ipv6Public = PublicAddressPolicy.parse("https://[2606:4700:4700::1111]/hook");
        assertThat(ipv6Public.getHost()).isEqualTo("[2606:4700:4700::1111]");

        for (String bad :
                List.of(
                        "ftp://example.com/hook",
                        "https:///missing-host",
                        "https://user:pass@example.com/hook",
                        "https://example.com/hook#frag",
                        "https://example.com:0/hook",
                        "https://example.com:70000/hook",
                        "https://localhost/hook",
                        "https://intranet/hook",
                        "https://printer.local/hook",
                        "https://api.internal/hook",
                        "https://127.0.0.1/hook",
                        "https://[::1]/hook",
                        "not a uri")) {
            assertThatThrownBy(() -> PublicAddressPolicy.parse(bad))
                    .as("Expected rejection for %s", bad)
                    .isInstanceOf(SystemException.class);
        }
    }

    @Test
    void publicAddressPolicy_requirePublic_ipv4AllRanges() throws Exception {
        // Valid public IPv4
        PublicAddressPolicy.requirePublic(InetAddress.getByAddress(new byte[] {8, 8, 8, 8}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 100, 63, 0, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 100, (byte) 128, 0, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 169, (byte) 253, 0, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 172, 15, 0, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 172, 32, 0, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 192, 1, 0, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 192, 88, 98, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 198, 51, 99, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 203, 0, 112, 1}));
        PublicAddressPolicy.requirePublic(
                InetAddress.getByAddress(new byte[] {(byte) 203, 1, 113, 1}));

        // Rejected IPv4 ranges
        byte[][] blocked = {
            {0, 0, 0, 0},
            {(byte) 224, 0, 0, 1},
            {10, 0, 0, 1},
            {127, 0, 0, 1},
            {(byte) 100, 64, 0, 1},
            {(byte) 169, (byte) 254, 1, 1},
            {(byte) 172, 16, 0, 1},
            {(byte) 192, (byte) 168, 1, 1},
            {(byte) 192, 0, 2, 1},
            {(byte) 192, 88, 99, 1},
            {(byte) 198, 18, 0, 1},
            {(byte) 198, 19, 0, 1},
            {(byte) 198, 51, 100, 1},
            {(byte) 203, 0, 113, 1}
        };
        for (byte[] raw : blocked) {
            InetAddress addr = InetAddress.getByAddress(raw);
            assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(addr))
                    .isInstanceOf(UnknownHostException.class);
        }
    }

    @Test
    void publicAddressPolicy_requirePublic_ipv6AllRanges() throws Exception {
        // Valid public IPv6
        PublicAddressPolicy.requirePublic(InetAddress.getByName("2606:4700:4700::1111"));
        PublicAddressPolicy.requirePublic(InetAddress.getByName("2001:4860:4860::8888"));
        PublicAddressPolicy.requirePublic(InetAddress.getByName("2001:0db9::1"));
        PublicAddressPolicy.requirePublic(InetAddress.getByName("2003::1"));
        PublicAddressPolicy.requirePublic(InetAddress.getByName("3ffe::1"));

        // Rejected IPv6 ranges
        for (String bad :
                List.of(
                        "::",
                        "::1",
                        "fe80::1",
                        "fc00::1",
                        "ff02::1",
                        "2001:0000::1",
                        "2001:0100::1",
                        "2001:0db8::1",
                        "2002::1",
                        "3fff::1")) {
            InetAddress addr = InetAddress.getByName(bad);
            assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(addr))
                    .as("Expected IPv6 rejection for %s", bad)
                    .isInstanceOf(UnknownHostException.class);
        }
    }

    @Test
    void publicAddressPolicy_requirePublic_mockedSpecialAddressFlags() {
        InetAddress anyLocal = mock(InetAddress.class);
        when(anyLocal.getAddress()).thenReturn(new byte[] {8, 8, 8, 8});
        when(anyLocal.isAnyLocalAddress()).thenReturn(true);
        assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(anyLocal))
                .isInstanceOf(UnknownHostException.class);

        InetAddress loopback = mock(InetAddress.class);
        when(loopback.getAddress()).thenReturn(new byte[] {8, 8, 8, 8});
        when(loopback.isLoopbackAddress()).thenReturn(true);
        assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(loopback))
                .isInstanceOf(UnknownHostException.class);

        InetAddress linkLocal = mock(InetAddress.class);
        when(linkLocal.getAddress()).thenReturn(new byte[] {8, 8, 8, 8});
        when(linkLocal.isLinkLocalAddress()).thenReturn(true);
        assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(linkLocal))
                .isInstanceOf(UnknownHostException.class);

        InetAddress siteLocal = mock(InetAddress.class);
        when(siteLocal.getAddress()).thenReturn(new byte[] {8, 8, 8, 8});
        when(siteLocal.isSiteLocalAddress()).thenReturn(true);
        assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(siteLocal))
                .isInstanceOf(UnknownHostException.class);

        InetAddress multicast = mock(InetAddress.class);
        when(multicast.getAddress()).thenReturn(new byte[] {8, 8, 8, 8});
        when(multicast.isMulticastAddress()).thenReturn(true);
        assertThatThrownBy(() -> PublicAddressPolicy.requirePublic(multicast))
                .isInstanceOf(UnknownHostException.class);
    }

    // ==================== RealtimeEventBroadcaster ====================

    private WebSocketSession mockSession(String id, boolean open) {
        WebSocketSession s = mock(WebSocketSession.class);
        when(s.getId()).thenReturn(id);
        when(s.isOpen()).thenReturn(open);
        return s;
    }

    @Test
    void broadcaster_sessionLifecycleAndVisitorTokenLimits() {
        RealtimeEventBroadcaster b = new RealtimeEventBroadcaster();
        assertThat(b.findSlot(null)).isNull();
        b.unregister(null);
        assertThat(b.subscribeVisitorToken("missing", "tok")).isFalse();
        assertThat(b.hasActiveAdminSupportSubscriber()).isFalse();
        assertThat(b.hasActiveVisitorSubscriber(null)).isFalse();
        assertThat(b.hasActiveVisitorSubscriber("  ")).isFalse();

        WebSocketSession ws1 = mockSession("s1", true);
        RealtimeSessionPrincipal adminP =
                new RealtimeSessionPrincipal(1L, "admin", true, true, true, "  ");
        RealtimeEventBroadcaster.SessionSlot slot1 = b.register(ws1, adminP);
        assertThat(slot1.hasVisitorToken(null)).isFalse();
        assertThat(b.subscribeVisitorToken("s1", null)).isFalse();
        assertThat(b.subscribeVisitorToken("s1", "  ")).isFalse();

        for (int i = 1; i <= 6; i++) {
            assertThat(b.subscribeVisitorToken("s1", "v" + i)).isTrue();
        }
        // Re-adding existing token at cap succeeds; adding 7th fails
        assertThat(b.subscribeVisitorToken("s1", "v1")).isTrue();
        assertThat(b.subscribeVisitorToken("s1", "v7")).isFalse();

        assertThat(b.hasActiveAdminSupportSubscriber()).isTrue();
        assertThat(b.hasActiveVisitorSubscriber(" v1 ")).isTrue();
        assertThat(b.hasActiveVisitorSubscriber("unknown")).isFalse();

        // Closed session should not count as active subscriber
        WebSocketSession wsClosed = mockSession("s2", false);
        b.register(wsClosed, new RealtimeSessionPrincipal(2L, "cust", false, false, false, "vt2"));
        assertThat(b.hasActiveVisitorSubscriber("vt2")).isFalse();
        assertThat(b.activeSessionCount()).isEqualTo(2);

        b.unregister("s1");
        assertThat(b.hasActiveAdminSupportSubscriber()).isFalse();
        assertThat(b.activeSessionCount()).isEqualTo(1);
    }

    @Test
    void broadcaster_sendDirect_andBroadcastErrorHandling() throws Exception {
        RealtimeEventBroadcaster b = new RealtimeEventBroadcaster(new ObjectMapper());

        // Unregistered direct send
        WebSocketSession directWs = mockSession("direct", true);
        b.sendDirect(directWs, Map.of("type", "PING"));
        verify(directWs).sendMessage(any(TextMessage.class));

        // Registered direct send + closed session cleanup
        WebSocketSession closedWs = mockSession("closed", false);
        b.register(closedWs, new RealtimeSessionPrincipal(10L, "u10", true, true, true, "t10"));
        b.sendDirect(closedWs, Map.of("type", "PING"));
        assertThat(b.findSlot("closed")).isNull();

        // Faulted sendMessage removes session
        WebSocketSession failingWs = mockSession("fail", true);
        doThrow(new IOException("broken pipe")).when(failingWs).sendMessage(any());
        b.register(failingWs, new RealtimeSessionPrincipal(11L, "u11", true, true, true, "t11"));
        b.sendDirect(failingWs, Map.of("type", "PING"));
        assertThat(b.findSlot("fail")).isNull();

        // Serialization failure returns null -> sendFrame/broadcastMatching skip safely
        WebSocketSession goodWs = mockSession("good", true);
        b.register(goodWs, new RealtimeSessionPrincipal(12L, "u12", true, true, true, "t12"));
        Object unserializable =
                new Object() {
                    @SuppressWarnings("unused")
                    public Object getSelf() {
                        throw new RuntimeException("boom");
                    }
                };
        b.sendDirect(goodWs, Map.of("type", "BAD", "broken", unserializable));
        verify(goodWs, never()).sendMessage(any());

        // Broadcast matching when serialization fails
        b.publishNotificationCreated(12L, unserializable, 1L);
        verify(goodWs, never()).sendMessage(any());
    }

    @Test
    void broadcaster_allPublishMethodsAndBranches() throws Exception {
        RealtimeEventBroadcaster b = new RealtimeEventBroadcaster();

        WebSocketSession adminWs = mockSession("admin", true);
        b.register(adminWs, new RealtimeSessionPrincipal(1L, "admin", true, true, true, null));

        WebSocketSession visitorWs = mockSession("vis", true);
        b.register(
                visitorWs, new RealtimeSessionPrincipal(null, null, false, false, false, "vt-1"));

        WebSocketSession custWs = mockSession("cust", true);
        b.register(custWs, new RealtimeSessionPrincipal(2L, "cust", false, false, false, null));

        WebSocketSession provWs = mockSession("prov", true);
        b.register(provWs, new RealtimeSessionPrincipal(3L, "prov", false, false, false, null));

        WebSocketSession opWs = mockSession("op", true);
        b.register(opWs, new RealtimeSessionPrincipal(4L, "op", false, false, false, null));

        PublicSupportThreadSessionResponse visSession =
                new PublicSupportThreadSessionResponse(
                        10L,
                        "SUP-1",
                        "vt-1",
                        "A",
                        "Org",
                        "c",
                        "t",
                        "OPEN",
                        1,
                        LocalDateTime.now(),
                        LocalDateTime.now(),
                        List.of());
        SupportThreadResponse adminThread =
                new SupportThreadResponse(
                        10L,
                        "SUP-1",
                        "A",
                        "Org",
                        "c",
                        "t",
                        "WEB",
                        "OPEN",
                        1,
                        0,
                        "hi",
                        "VISITOR",
                        null,
                        1L,
                        LocalDateTime.now(),
                        LocalDateTime.now());
        SupportAdminSummaryResponse summary = new SupportAdminSummaryResponse(1, 1, 0, 0, 1, 1);

        // Support thread updated: with all non-null, and with null visitorSession & null summary &
        // blank token
        b.publishSupportThreadUpdated("vt-1", visSession, adminThread, summary);
        b.publishSupportThreadUpdated(" ", null, adminThread, null);
        b.publishSupportThreadUpdated(null, visSession, adminThread, null);

        // Summary updated: null (no-op) vs non-null
        b.publishSupportSummaryUpdated(null);
        b.publishSupportSummaryUpdated(summary);

        // Support thread deleted: blank/null token & null summary vs populated
        b.publishSupportThreadDeleted(10L, "vt-1", summary);
        b.publishSupportThreadDeleted(10L, " ", null);
        b.publishSupportThreadDeleted(10L, null, null);

        // Typing
        b.publishVisitorTyping(10L, "Visitor", true);
        b.publishAdminTyping(null, 10L, "admin", true);
        b.publishAdminTyping("  ", 10L, "admin", true);
        b.publishAdminTyping("vt-1", 10L, "admin", true);

        // Invoice updated: customerUserId null vs matched
        b.publishInvoiceUpdated(null, 99L, "INV-1", "PAID");
        b.publishInvoiceUpdated(2L, 99L, "INV-1", "PAID");

        // Notification created: null recipient vs valid
        b.publishNotificationCreated(null, Map.of("k", "v"), 0L);
        b.publishNotificationCreated(2L, Map.of("k", "v"), 3L);

        // Order updated: null missionId vs valid (hits visitor null uid, cust, prov, op, admin
        // marketplace)
        b.publishOrderUpdated(null, "READY", "ACTIVE", 2L, 3L, 4L);
        b.publishOrderUpdated(50L, "READY", "ACTIVE", 2L, 3L, 4L);

        // Transaction synchronization path
        TransactionSynchronizationManager.initSynchronization();
        b.publishSupportSummaryUpdated(summary);
        List<TransactionSynchronization> syncs =
                TransactionSynchronizationManager.getSynchronizations();
        assertThat(syncs).hasSize(1);
        syncs.get(0).afterCommit();
        TransactionSynchronizationManager.clearSynchronization();

        verify(adminWs, org.mockito.Mockito.atLeast(6)).sendMessage(any(TextMessage.class));
        verify(visitorWs, org.mockito.Mockito.atLeast(3)).sendMessage(any(TextMessage.class));
        verify(custWs, org.mockito.Mockito.atLeast(3)).sendMessage(any(TextMessage.class));
        verify(provWs, org.mockito.Mockito.atLeast(1)).sendMessage(any(TextMessage.class));
        verify(opWs, org.mockito.Mockito.atLeast(1)).sendMessage(any(TextMessage.class));
    }
}
