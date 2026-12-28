package com.coderelay.backend.domain.room.websocket;

import com.coderelay.backend.domain.auth.internal.service.InvalidatedAccessTokenService;
import com.coderelay.backend.domain.auth.internal.service.JwtService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@Slf4j
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Component
public class RoomWebSocketHandshakeInterceptor implements HandshakeInterceptor {

	private static final String WS_ROOMS_PREFIX = "/api/ws/rooms";

	JwtService jwtService;
	InvalidatedAccessTokenService invalidatedAccessTokenService;

	@Override
	public boolean beforeHandshake(
			ServerHttpRequest request,
			ServerHttpResponse response,
			WebSocketHandler wsHandler,
			Map<String, Object> attributes
	) {
		URI uri = request.getURI();
		String channel = resolveChannel(uri.getPath());
		if (channel == null) {
			response.setStatusCode(HttpStatus.BAD_REQUEST);
			return false;
		}

		String token = extractQueryParam(uri.getRawQuery(), "token");
		if (token == null || token.isBlank()) {
			response.setStatusCode(HttpStatus.UNAUTHORIZED);
			return false;
		}

		try {
			Jwt jwt = jwtService.extractJwtFromAccessToken(token.trim());
			String jti = jwtService.extractJtiFromJwt(jwt);
			if (invalidatedAccessTokenService.isInvalidated(jti)) {
				response.setStatusCode(HttpStatus.UNAUTHORIZED);
				return false;
			}
			Long userId = jwtService.extractUserIdFromJwt(jwt);
			attributes.put("userId", userId);
			attributes.put("channel", channel);
			return true;
		} catch (JwtException | IllegalArgumentException ex) {
			log.debug("Rejected WebSocket handshake due to invalid token: {}", ex.getMessage());
			response.setStatusCode(HttpStatus.UNAUTHORIZED);
			return false;
		}
	}

	@Override
	public void afterHandshake(
			ServerHttpRequest request,
			ServerHttpResponse response,
			WebSocketHandler wsHandler,
			Exception exception
	) {
		// No-op
	}

	private String resolveChannel(String path) {
		if (path == null) {
			return null;
		}
		if (path.equals(WS_ROOMS_PREFIX) || path.equals(WS_ROOMS_PREFIX + "/")) {
			return RoomWebSocketHandler.LOBBY_CHANNEL;
		}
		if (path.startsWith(WS_ROOMS_PREFIX + "/")) {
			String code = path.substring((WS_ROOMS_PREFIX + "/").length()).trim();
			if (code.endsWith("/")) {
				code = code.substring(0, code.length() - 1).trim();
			}
			if (code.isEmpty() || code.contains("/")) {
				return null;
			}
			return code.toUpperCase();
		}
		return null;
	}

	private String extractQueryParam(String rawQuery, String name) {
		if (rawQuery == null || rawQuery.isBlank()) {
			return null;
		}
		String[] pairs = rawQuery.split("&");
		for (String pair : pairs) {
			int idx = pair.indexOf('=');
			if (idx <= 0) {
				continue;
			}
			String key = URLDecoder.decode(pair.substring(0, idx), StandardCharsets.UTF_8);
			if (name.equals(key)) {
				return URLDecoder.decode(pair.substring(idx + 1), StandardCharsets.UTF_8);
			}
		}
		return null;
	}

}
