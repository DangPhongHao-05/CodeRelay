package com.coderelay.backend.config;

import com.coderelay.backend.common.constant.ClientConstant;
import com.coderelay.backend.domain.room.websocket.RoomWebSocketHandler;
import com.coderelay.backend.domain.room.websocket.RoomWebSocketHandshakeInterceptor;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@EnableWebSocket
@Configuration
public class WebSocketConfig implements WebSocketConfigurer {

	RoomWebSocketHandler roomWebSocketHandler;
	RoomWebSocketHandshakeInterceptor roomWebSocketHandshakeInterceptor;

	@Override
	public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
		registry.addHandler(roomWebSocketHandler, "/api/ws/rooms", "/api/ws/rooms/{code}")
				.addInterceptors(roomWebSocketHandshakeInterceptor)
				.setAllowedOriginPatterns(ClientConstant.ALLOWED_ORIGIN_PATTERNS.toArray(String[]::new));
	}

}
