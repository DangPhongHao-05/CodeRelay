package com.coderelay.backend.domain.room.service;

import com.coderelay.backend.domain.room.websocket.RoomWebSocketHandler;
import com.nimbusds.jose.util.JSONObjectUtils;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
@Service
public class RoomEventPublisher {

	RoomWebSocketHandler roomWebSocketHandler;

	public void publishRoomEvent(String roomCode, String eventType) {
		if (roomCode == null || roomCode.isBlank()) {
			return;
		}
		String normalizedCode = roomCode.trim().toUpperCase();
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "ROOM_UPDATED");
		payload.put("event", eventType);
		payload.put("room_code", normalizedCode);
		payload.put("timestamp", Instant.now().toString());
		dispatchAfterCommit(normalizedCode, JSONObjectUtils.toJSONString(payload));
	}

	public void publishLobbyEvent(String eventType, String roomCode) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("type", "LOBBY_UPDATED");
		payload.put("event", eventType);
		if (roomCode != null && !roomCode.isBlank()) {
			payload.put("room_code", roomCode.trim().toUpperCase());
		}
		payload.put("timestamp", Instant.now().toString());
		dispatchAfterCommit(RoomWebSocketHandler.LOBBY_CHANNEL, JSONObjectUtils.toJSONString(payload));
	}

	private void dispatchAfterCommit(String channel, String jsonPayload) {
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					roomWebSocketHandler.broadcastToChannel(channel, jsonPayload);
				}
			});
		} else {
			roomWebSocketHandler.broadcastToChannel(channel, jsonPayload);
		}
	}

}
