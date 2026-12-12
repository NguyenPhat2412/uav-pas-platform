package com.uav.platform.transport;

import com.uav.platform.config.ApiRoutes;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import java.net.URI;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Set;

/** Registers the authenticated/token-scoped WebSocket endpoint for support and billing updates. */
@Configuration
@EnableWebSocket
public class RealtimeWebSocketConfig implements WebSocketConfigurer {

    private final RealtimeWebSocketHandler handler;
    private final RealtimeHandshakeInterceptor handshakeInterceptor;
    private final String[] allowedOrigins;

    public RealtimeWebSocketConfig(
            RealtimeWebSocketHandler handler,
            RealtimeHandshakeInterceptor handshakeInterceptor,
            @Value("${app.cors.allowed-origins:http://localhost:3000}") String allowedOriginsCsv) {
        this.handler = handler;
        this.handshakeInterceptor = handshakeInterceptor;
        Set<String> origins = new LinkedHashSet<>();
        Arrays.stream(allowedOriginsCsv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .forEach(
                        origin -> {
                            origins.add(origin);
                            // Native iOS/Android WebSocket clients send Origin matching the API
                            // subdomain (e.g. https://api.uav.all1.vn) when connecting to wss://.
                            try {
                                URI uri = URI.create(origin);
                                String host = uri.getHost();
                                if (host != null
                                        && !host.startsWith("api.")
                                        && !"localhost".equalsIgnoreCase(host)
                                        && !"127.0.0.1".equals(host)) {
                                    String port = uri.getPort() > 0 ? ":" + uri.getPort() : "";
                                    origins.add(uri.getScheme() + "://api." + host + port);
                                }
                            } catch (IllegalArgumentException ignored) {
                                // Keep explicitly configured origin as-is.
                            }
                        });
        this.allowedOrigins = origins.toArray(String[]::new);
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, ApiRoutes.Realtime.ENDPOINT)
                .addInterceptors(handshakeInterceptor)
                .setAllowedOrigins(allowedOrigins);
    }
}
