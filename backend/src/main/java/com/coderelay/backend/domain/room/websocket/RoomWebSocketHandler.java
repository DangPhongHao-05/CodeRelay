package com.coderelay.backend.domain.room.websocket;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
public class RoomWebSocketHandler extends TextWebSocketHandler {

	public static final String LOBBY_CHANNEL = "__LOBBY__";

	private final ConcurrentHashMap<String, Set<WebSocketSession>> sessionsByChannel = new ConcurrentHashMap<>();

	@Override
	public void afterConnectionEstablished(WebSocketSession session) {
		String channel = getChannel(session);
		if (channel == null) {
			closeQuietly(session);
			return;
		}
		sessionsByChannel
				.computeIfAbsent(channel, key -> ConcurrentHashMap.newKeySet())
				.add(session);
	}

	@Override
	protected void handleTextMessage(WebSocketSession session, TextMessage message) {
		String payload = message.getPayload();
		if (payload != null && payload.contains("PING")) {
			sendSafe(session, new TextMessage("{\"type\":\"PONG\"}"));
		}
	}

	@Override
	public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
		removeSession(session);
	}

	@Override
	public void handleTransportError(WebSocketSession session, Throwable exception) {
		log.debug("WebSocket transport error for session {}: {}", session.getId(), exception.getMessage());
		removeSession(session);
		closeQuietly(session);
	}

	public void broadcastToChannel(String channel, String jsonPayload) {
		if (channel == null || jsonPayload == null) {
			return;
		}
		Set<WebSocketSession> sessions = sessionsByChannel.get(channel);
		if (sessions == null || sessions.isEmpty()) {
			return;
		}

		TextMessage message = new TextMessage(jsonPayload);
		for (WebSocketSession session : sessions) {
			if (!session.isOpen()) {
				sessions.remove(session);
				continue;
			}
			if (!sendSafe(session, message)) {
				sessions.remove(session);
			}
		}

		if (sessions.isEmpty()) {
			sessionsByChannel.remove(channel, sessions);
		}
	}

	private boolean sendSafe(WebSocketSession session, TextMessage message) {
		try {
			synchronized (session) {
				if (!session.isOpen()) {
					return false;
				}
				session.sendMessage(message);
				return true;
			}
		} catch (IOException | IllegalStateException ex) {
			log.debug("Failed to send WebSocket message to session {}: {}", session.getId(), ex.getMessage());
			return false;
		}
	}

	private void removeSession(WebSocketSession session) {
		String channel = getChannel(session);
		if (channel == null) {
			return;
		}
		Set<WebSocketSession> sessions = sessionsByChannel.get(channel);
		if (sessions != null) {
			sessions.remove(session);
			if (sessions.isEmpty()) {
				sessionsByChannel.remove(channel, sessions);
			}
		}
	}

	private String getChannel(WebSocketSession session) {
		Object channel = session.getAttributes().get("channel");
		return channel instanceof String s && !s.isBlank() ? s : null;
	}

	private void closeQuietly(WebSocketSession session) {
		try {
			if (session.isOpen()) {
				session.close(CloseStatus.PROTOCOL_ERROR);
			}
		} catch (IOException ignored) {
			// Ignore close failure
		}
	}

}
