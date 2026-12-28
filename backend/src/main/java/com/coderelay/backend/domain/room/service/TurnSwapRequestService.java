package com.coderelay.backend.domain.room.service;

import com.coderelay.backend.common.exception.entity.GlobalException;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class TurnSwapRequestService {

	private static final Duration REQUEST_TTL = Duration.ofMinutes(5);

	private final ConcurrentHashMap<Long, ConcurrentHashMap<String, PendingTurnSwap>> store = new ConcurrentHashMap<>();

	public record PendingTurnSwap(
			String id,
			Long roomId,
			Long teamId,
			Long requesterUserId,
			Long targetUserId,
			Instant createdAt
	) {
	}

	public Optional<PendingTurnSwap> findReversePending(Long roomId, Long requesterUserId, Long targetUserId) {
		ConcurrentHashMap<String, PendingTurnSwap> roomMap = store.get(roomId);
		if (roomMap == null) {
			return Optional.empty();
		}
		pruneExpired(roomMap);
		return roomMap.values().stream()
				.filter(req -> Objects.equals(req.requesterUserId(), targetUserId)
						&& Objects.equals(req.targetUserId(), requesterUserId))
				.findFirst();
	}

	public PendingTurnSwap createOrReplace(Long roomId, Long teamId, Long requesterUserId, Long targetUserId) {
		ConcurrentHashMap<String, PendingTurnSwap> roomMap = store.computeIfAbsent(roomId, k -> new ConcurrentHashMap<>());
		pruneExpired(roomMap);

		Optional<PendingTurnSwap> sameExisting = roomMap.values().stream()
				.filter(req -> Objects.equals(req.requesterUserId(), requesterUserId)
						&& Objects.equals(req.targetUserId(), targetUserId))
				.findFirst();
		if (sameExisting.isPresent()) {
			return sameExisting.get();
		}

		roomMap.entrySet().removeIf(entry -> Objects.equals(entry.getValue().requesterUserId(), requesterUserId));

		PendingTurnSwap created = new PendingTurnSwap(
				UUID.randomUUID().toString(),
				roomId,
				teamId,
				requesterUserId,
				targetUserId,
				Instant.now()
		);
		roomMap.put(created.id(), created);
		return created;
	}

	public PendingTurnSwap getOrThrow(Long roomId, String requestId) {
		ConcurrentHashMap<String, PendingTurnSwap> roomMap = store.get(roomId);
		if (roomMap != null) {
			pruneExpired(roomMap);
			PendingTurnSwap found = roomMap.get(requestId);
			if (found != null) {
				return found;
			}
		}
		throw new GlobalException(GlobalException.Type.NOT_FOUND, "Yêu cầu đổi vị trí không tồn tại hoặc đã hết hạn");
	}

	public void remove(Long roomId, String requestId) {
		ConcurrentHashMap<String, PendingTurnSwap> roomMap = store.get(roomId);
		if (roomMap == null) {
			return;
		}
		roomMap.remove(requestId);
		if (roomMap.isEmpty()) {
			store.remove(roomId, roomMap);
		}
	}

	public void clearForUser(Long roomId, Long userId) {
		ConcurrentHashMap<String, PendingTurnSwap> roomMap = store.get(roomId);
		if (roomMap == null) {
			return;
		}
		roomMap.entrySet().removeIf(entry ->
				Objects.equals(entry.getValue().requesterUserId(), userId)
						|| Objects.equals(entry.getValue().targetUserId(), userId));
		if (roomMap.isEmpty()) {
			store.remove(roomId, roomMap);
		}
	}

	public void clearForRoom(Long roomId) {
		store.remove(roomId);
	}

	public List<PendingTurnSwap> findForUser(Long roomId, Long userId) {
		ConcurrentHashMap<String, PendingTurnSwap> roomMap = store.get(roomId);
		if (roomMap == null) {
			return List.of();
		}
		pruneExpired(roomMap);
		return roomMap.values().stream()
				.filter(req -> Objects.equals(req.requesterUserId(), userId)
						|| Objects.equals(req.targetUserId(), userId))
				.sorted(Comparator.comparing(PendingTurnSwap::createdAt))
				.toList();
	}

	private void pruneExpired(ConcurrentHashMap<String, PendingTurnSwap> roomMap) {
		Instant cutoff = Instant.now().minus(REQUEST_TTL);
		roomMap.entrySet().removeIf(entry -> entry.getValue().createdAt().isBefore(cutoff));
	}

}
